import { WebSocketServer } from 'ws';
import http from 'http';
import dgram from 'dgram';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { PhilipsHueService } from './hue-service.js';
import { DmxSoundSwitchService } from './dmx-service.js';
import { PioneerDJService } from './pioneer-service.js';
import { TraktorService } from './traktor-service.js';
import { NowPlayingService } from './nowplaying-api.js';
import { WaveformService } from './waveform-service.js';
import { OBSService } from './obs-service.js';
import { BUTTService } from './butt-service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configuration
const PORT = process.env.STAGELINQ_PORT || 8080;
const isForceSim = process.argv.includes('--sim');

console.log('='.repeat(65));
console.log('  ⚡ DJ VFX STUDIO — UNIVERSAL MULTI-PLATFORM HARDWARE BRIDGE');
console.log('  🎧 Denon StageLinQ | 💿 Pioneer Pro DJ Link | 🎛️ Traktor Pro | 💡 Hue');
console.log('='.repeat(65));

// Initialize Universal Waveform Service (Denon Engine OS m.db + Pioneer Rekordbox + Fallback)
const waveformService = new WaveformService();

let lastTrackData = null;
let lastBpm = 126.0;
const BRIDGE_STATE_PATH = path.join(__dirname, 'bridge-state.json');
let lastActiveFX = 3; // Default to Scene 04 Hellfire Waveforms
let activeEcosystem = 'auto'; // 'auto', 'stagelinq', 'pioneer', 'traktor', 'link'
const globalSyncState = new Map();
const connectedDevices = new Map();
const deckStatuses = new Map([
    [1, { deck: 1, bpm: 0, play: false, artist: '', title: '', ecosystem: 'none', isHardware: false }],
    [2, { deck: 2, bpm: 0, play: false, artist: '', title: '', ecosystem: 'none', isHardware: false }],
    [3, { deck: 3, bpm: 0, play: false, artist: '', title: '', ecosystem: 'none', isHardware: false }],
    [4, { deck: 4, bpm: 0, play: false, artist: '', title: '', ecosystem: 'none', isHardware: false }]
]);
const lastDeckWaveforms = new Map();
const lastDeckLoadedTracks = new Map();
let lastHardwarePacketTimestamp = 0;
let isHardwareOnline = false;

try {
    if (fs.existsSync(BRIDGE_STATE_PATH)) {
        const rawState = JSON.parse(fs.readFileSync(BRIDGE_STATE_PATH, 'utf-8'));
        if (rawState) {
            if (typeof rawState.lastActiveFX === 'number') lastActiveFX = rawState.lastActiveFX;
            if (typeof rawState.lastBpm === 'number') lastBpm = rawState.lastBpm;
            if (rawState.lastTrackData) lastTrackData = rawState.lastTrackData;
            if (Array.isArray(rawState.deckStatuses)) {
                rawState.deckStatuses.forEach(d => {
                    if (d && d.deck) {
                        deckStatuses.set(d.deck, { ...d, play: false });
                    }
                });
            }
            if (Array.isArray(rawState.deckWaveforms)) {
                rawState.deckWaveforms.forEach(wf => {
                    if (wf && wf.deck) {
                        lastDeckWaveforms.set(wf.deck, wf);
                    }
                });
            }
            if (Array.isArray(rawState.deckStatuses) && rawState.deckStatuses.some(d => d.title)) {
                isHardwareOnline = true;
                connectedDevices.set('denon', 'Denon Prime 4');
            }
        }
    }
} catch (e) {}

function saveBridgeState() {
    try {
        const stateToSave = {
            lastActiveFX,
            lastBpm,
            lastTrackData,
            deckStatuses: Array.from(deckStatuses.values()),
            deckWaveforms: Array.from(lastDeckWaveforms.values())
        };
        fs.writeFileSync(BRIDGE_STATE_PATH, JSON.stringify(stateToSave, null, 2));
    } catch (e) {}
}

// Initialize Philips Hue Lighting Service & DMX / SoundSwitch Stage Service
const hueService = new PhilipsHueService();
hueService.init().catch(err => console.error('[Philips Hue] Init error:', err));
const dmxService = new DmxSoundSwitchService();
dmxService.init().catch(err => console.error('[DMX/SoundSwitch] Init error:', err));

// Broadcast helper functions
function broadcast(messageObj) {
    const payload = JSON.stringify(messageObj);
    wss.clients.forEach((client) => {
        if (client.readyState === 1 && client.bufferedAmount < 65536) {
            client.send(payload);
        }
    });
}

function relayToOthers(senderWs, messageObj) {
    const payload = JSON.stringify(messageObj);
    wss.clients.forEach((client) => {
        if (client !== senderWs && client.readyState === 1 && client.bufferedAmount < 65536) {
            client.send(payload);
        }
    });
}

function markHardwareActivity(devName = 'Denon Prime') {
    lastHardwarePacketTimestamp = Date.now();
    if (!isHardwareOnline) {
        isHardwareOnline = true;
        connectedDevices.set('denon', devName);
        console.log(`[Universal Bridge] 🟢 Hardware Decks Online: ${devName}`);
        handleIncomingStatus({
            ecosystem: 'stagelinq',
            connected: true,
            deviceCount: connectedDevices.size,
            device: devName,
            isHardware: true,
            message: `Denon Hardware Connected: ${devName}`
        });
    } else if (!connectedDevices.has('denon')) {
        connectedDevices.set('denon', devName);
    }
}

function getSyncCacheKey(msg) {
    if (!msg || !msg.type) return '';
    if (msg.type === 'set_layer_transition' && msg.layer) {
        return `${msg.type}:${msg.layer}`;
    }
    return msg.type;
}

function replayGlobalSyncState(ws) {
    const priorityOrder = ['set_fx', 'set_cyber_video'];
    for (const key of priorityOrder) {
        if (globalSyncState.has(key)) {
            try { ws.send(JSON.stringify(globalSyncState.get(key))); } catch (e) { }
        }
    }
    globalSyncState.forEach((cachedMsg, key) => {
        if (priorityOrder.includes(key)) return;
        try { ws.send(JSON.stringify(cachedMsg)); } catch (e) { }
    });
}

function handleAllDecksOffline() {
    if (!isHardwareOnline && connectedDevices.size === 0 && !lastTrackData && lastDeckWaveforms.size === 0) return;
    console.log('[Universal Bridge] 🔴 Hardware Decks Offline — Resetting deck waveforms, metadata and artwork.');
    isHardwareOnline = false;
    lastHardwarePacketTimestamp = 0;
    connectedDevices.clear();
    lastTrackData = null;
    lastDeckLoadedTracks.clear();
    lastDeckWaveforms.clear();

    // Reset all 4 decks to clean empty standby states
    for (let d = 1; d <= 4; d++) {
        deckStatuses.set(d, {
            deck: d,
            bpm: 0,
            play: false,
            fader: undefined,
            artist: '',
            title: '',
            ecosystem: 'none',
            isHardware: false
        });
    }

    broadcast({
        type: 'decks_offline',
        isHardware: false,
        ecosystem: 'stagelinq',
        message: 'Hardware decks went offline'
    });

    broadcast({
        type: 'status',
        ecosystem: 'stagelinq',
        connected: true, // Bridge server itself is running
        deviceCount: 0,
        device: 'Bridge Standby (Awaiting Decks)',
        devices: [],
        isHardware: false,
        message: 'Hardware Decks Offline'
    });
}

// Unified Handlers for Hardware Telemetry
function handleDeckUnloaded(deckNum) {
    const currentDeck = deckStatuses.get(deckNum) || { deck: deckNum };
    const wasLoaded = Boolean(
        (currentDeck.title && String(currentDeck.title).trim() !== '') ||
        (currentDeck.artist && String(currentDeck.artist).trim() !== '') ||
        currentDeck.play ||
        lastDeckWaveforms.has(deckNum)
    );
    if (!wasLoaded) {
        // Ignore repeated `SongLoaded = false` heartbeats from already-empty decks (e.g. Denon Prime 4 Decks 3 & 4)
        return;
    }
    currentDeck.artist = '';
    currentDeck.title = '';
    currentDeck.play = false;
    currentDeck.bpm = 0;
    currentDeck.fader = undefined;
    currentDeck.isHardware = false;
    deckStatuses.set(deckNum, currentDeck);
    lastDeckWaveforms.delete(deckNum);
    saveBridgeState();
    websiteLivePushService.handleDeckStateUpdate({ deck: deckNum, play: false, title: '', artist: '' });
    console.log(`[Universal Bridge] ⏹️ Deck ${deckNum} Unloaded / Disarmed`);
    broadcast({
        type: 'deck_unloaded',
        deck: deckNum,
        unloaded: true,
        isHardware: true
    });
}

function handleIncomingTrack(trackData) {
    const deckNum = trackData.deck || 1;
    if (trackData.isHardware) {
        markHardwareActivity(trackData.device || 'Denon Prime');
    }
    if (trackData.unloaded || !trackData.title || trackData.title === 'No Track Loaded' || trackData.title === '—') {
        handleDeckUnloaded(deckNum);
        return;
    }
    lastTrackData = trackData;
    if (trackData.bpm && trackData.bpm > 40 && trackData.bpm < 300) {
        lastBpm = trackData.bpm;
    }
    const currentDeck = deckStatuses.get(deckNum) || { deck: deckNum };
    currentDeck.artist = trackData.artist || currentDeck.artist;
    currentDeck.title = trackData.title || currentDeck.title;
    currentDeck.bpm = trackData.bpm || currentDeck.bpm;
    // Preserve real play state when loading/cueing a track; only update if explicitly provided
    if (trackData.play !== undefined) {
        currentDeck.play = Boolean(trackData.play);
    } else if (currentDeck.play === undefined) {
        currentDeck.play = false;
    }
    if (trackData.fader !== undefined && Number.isFinite(Number(trackData.fader))) {
        const rawF = Number(trackData.fader);
        currentDeck.fader = Math.max(0, Math.min(1, rawF > 1.5 ? rawF / 100 : rawF));
    }
    currentDeck.ecosystem = trackData.ecosystem || 'auto';
    currentDeck.isHardware = true;
    deckStatuses.set(deckNum, currentDeck);
    saveBridgeState();

    broadcast({
        type: 'track',
        isHardware: true,
        ...trackData,
        play: currentDeck.play,
        fader: currentDeck.fader
    });

    // Forward live deck state to Website Live Push 60-second on-air queue (strictly gated by ON/AUTO activation)
    websiteLivePushService.handleDeckStateUpdate({
        deck: deckNum,
        artist: currentDeck.artist,
        title: currentDeck.title,
        bpm: currentDeck.bpm,
        key: trackData.key || currentDeck.key || '',
        duration: trackData.duration || currentDeck.duration || 0,
        play: currentDeck.play,
        fader: currentDeck.fader
    });

    // Query on-the-wire / database pre-analyzed 3-band waveform (Denon Engine m.db / Rekordbox)
    waveformService.getWaveform(currentDeck.artist, currentDeck.title, trackData.trackId).then((wf) => {
        if (wf && wf.samples) {
            console.log(`[Universal Bridge] 🌊 Transmitting authentic ${wf.source} 3-band waveform for [Deck ${deckNum}] "${wf.title}" (${wf.samples.length / 3} slices)`);
            const wfPacket = {
                type: 'deck_waveform',
                deck: deckNum,
                title: wf.title,
                artist: wf.artist,
                album: wf.album || trackData.album || '',
                genre: wf.genre || trackData.genre || '',
                key: wf.key || trackData.key || '',
                source: wf.source,
                duration: wf.duration || trackData.duration || 0,
                bpm: wf.bpm || trackData.bpm || 0,
                samples: wf.samples,
                cues: wf.cues || [],
                loops: wf.loops || [],
                isHardware: true
            };
            lastDeckWaveforms.set(deckNum, wfPacket);
            saveBridgeState();
            broadcast(wfPacket);
            websiteLivePushService.handleDeckStateUpdate({
                deck: deckNum,
                artist: wfPacket.artist,
                title: wfPacket.title,
                bpm: wfPacket.bpm,
                key: wfPacket.key,
                duration: wfPacket.duration,
                play: currentDeck.play,
                fader: currentDeck.fader
            });
        }
    }).catch(err => console.warn('[Universal Bridge] Waveform lookup notice:', err.message));
}

let masterHardwareTempo = 0;

function isDeckOnAirServer(d) {
    if (!d) return false;
    if (d.fader !== undefined && d.fader !== null) {
        return Number(d.fader) > 0.05;
    }
    return Boolean(d.play);
}

function handleIncomingBPM(bpm, deckNum = 1, ecosystem = 'auto', opts = {}) {
    if (ecosystem === 'stagelinq' || ecosystem === 'pioneer') {
        markHardwareActivity();
    }
    const numBpm = Number(bpm);
    if (Number.isFinite(numBpm) && numBpm > 40 && numBpm < 300) {
        const nowMs = Date.now();
        const currentDeck = deckStatuses.get(deckNum) || { deck: deckNum };
        const isLiveBpm = Boolean(opts.isLiveBpm);

        // Protect live pitched BPM from being overwritten by unpitched /Track/CurrentBPM packets
        if (!isLiveBpm && currentDeck._lastLiveBpmMs && (nowMs - currentDeck._lastLiveBpmMs < 2500)) {
            currentDeck.trackBpm = numBpm;
            deckStatuses.set(deckNum, currentDeck);
            return;
        }

        currentDeck.bpm = numBpm;
        if (isLiveBpm) {
            currentDeck.liveBpm = numBpm;
            currentDeck._lastLiveBpmMs = nowMs;
        }
        currentDeck.isHardware = true;
        deckStatuses.set(deckNum, currentDeck);
        saveBridgeState();

        // Strict On-Air Deck Priority:
        // Never allow a cued off-air deck (fader <= 0.05) to overwrite master BPM while another deck is playing on-air!
        const allDecks = Array.from(deckStatuses.values());
        const otherPlayingOnAir = allDecks.some(d => d.deck !== deckNum && d.play && isDeckOnAirServer(d));
        const thisDeckOnAir = isDeckOnAirServer(currentDeck);
        const thisDeckPlayingOnAir = Boolean(currentDeck.play && thisDeckOnAir);

        let shouldDriveMaster = false;
        if (thisDeckPlayingOnAir) {
            // If multiple decks are playing on-air, prefer the one with the highest fader (or master flag)
            const strongerOther = allDecks.some(d =>
                d.deck !== deckNum &&
                d.play &&
                isDeckOnAirServer(d) &&
                ((d.fader ?? 0.5) > (currentDeck.fader ?? 0.5) + 0.08)
            );
            shouldDriveMaster = !strongerOther;
        } else if (!otherPlayingOnAir) {
            const otherFaderUp = allDecks.some(d => d.deck !== deckNum && d.fader !== undefined && d.fader > 0.05 && d.bpm > 40);
            shouldDriveMaster = thisDeckOnAir || !otherFaderUp;
        }

        if (shouldDriveMaster) {
            const bpmDiff = Math.abs(numBpm - (lastBpm || 0));
            const lastBpmSentAt = currentDeck._lastBpmBroadcastMs || 0;
            lastBpm = numBpm;
            if (bpmDiff >= 0.02 || (nowMs - lastBpmSentAt) >= 400) {
                currentDeck._lastBpmBroadcastMs = nowMs;
                broadcast({
                    type: 'bpm',
                    deck: deckNum,
                    bpm: numBpm,
                    liveBpm: currentDeck.liveBpm || numBpm,
                    isLiveBpm,
                    ...(masterHardwareTempo > 40 ? { masterTempo: masterHardwareTempo } : {}),
                    ...(currentDeck.fader !== undefined ? { fader: currentDeck.fader } : {}),
                    ...(currentDeck.play !== undefined ? { play: currentDeck.play } : {}),
                    isHardware: true,
                    ecosystem
                });
            }
        }
    }
}

function handleIncomingBeat(deckNum, count, ecosystem = 'auto') {
    if (ecosystem === 'stagelinq' || ecosystem === 'pioneer') {
        markHardwareActivity();
    }
    broadcast({
        type: 'beat',
        deck: deckNum || 1,
        count: count || 1,
        isHardware: true,
        ecosystem
    });
}

function handleIncomingStatus(statusObj) {
    if (statusObj.device) {
        connectedDevices.set(statusObj.ecosystem || 'general', statusObj.device);
    }
    broadcast({
        type: 'status',
        ...statusObj,
        deviceCount: connectedDevices.size,
        devices: Array.from(connectedDevices.entries()).map(([k, v]) => ({ ecosystem: k, name: v }))
    });
}

// Initialize Pioneer Pro DJ Link & Rekordbox Service
const pioneerService = new PioneerDJService({
    onTrack: handleIncomingTrack,
    onBPM: handleIncomingBPM,
    onBeat: handleIncomingBeat,
    onStatus: handleIncomingStatus
});
pioneerService.init().catch(err => console.warn('[Pioneer Pro DJ Link] Init notice:', err.message));

// Initialize Native Instruments Traktor Pro Service
const traktorService = new TraktorService({
    onTrack: handleIncomingTrack,
    onBPM: handleIncomingBPM,
    onBeat: handleIncomingBeat,
    onStatus: handleIncomingStatus
});
traktorService.init().catch(err => console.warn('[Traktor Pro] Init notice:', err.message));

// Initialize Universal Now Playing REST & File Watcher
const nowPlayingService = new NowPlayingService({
    onTrack: handleIncomingTrack,
    onBPM: handleIncomingBPM,
    onStatus: handleIncomingStatus
});
nowPlayingService.init();

import os from 'os';
import { execSync, exec } from 'child_process';
import { recognizeAudio } from './shazam-service.js';
import { searchAlbumArt } from './artwork-service.js';
import { FlightDeckService } from './flight-deck-service.js';
import { createPadDeckService } from './pad-deck-routes.js';
import { WebsiteLivePushService } from './website-live-push.js';
import { WebsiteStatsService } from './website-stats-service.js';
import { resolveAutoColorTheme } from './scene-color-themes.js';

const websiteStatsService = new WebsiteStatsService();

const flightDeckService = new FlightDeckService();
const websiteLivePushService = new WebsiteLivePushService({
    getLiveDecks: () => Array.from(deckStatuses.values())
});
function getPrimaryOnAirDeck() {
    const allDecks = Array.from(deckStatuses.values());
    const anyFaderObserved = allDecks.some(d => d && d.fader !== undefined && d.fader !== null);
    const playingHighFader = allDecks.filter(d => d.play && d.fader !== undefined && Number(d.fader) >= 0.50);
    const playingOnAir = allDecks.filter(d => {
        if (!d.play) return false;
        if (d.fader !== undefined && d.fader !== null) return Number(d.fader) > 0.05;
        return !anyFaderObserved;
    });
    const faderUp = allDecks.filter(d => d.fader !== undefined && Number(d.fader) > 0.05 && (d.title || d.bpm > 40));
    const playingAny = allDecks.filter(d => d.play);
    const withTrack = allDecks.filter(d => d.title && d.title !== '—' && d.title !== 'No Track Loaded');

    if (playingHighFader.length > 0) {
        playingHighFader.sort((a, b) => (b.fader ?? 0.5) - (a.fader ?? 0.5));
        return playingHighFader[0];
    }
    if (playingOnAir.length > 0) {
        playingOnAir.sort((a, b) => (b.fader ?? 0.5) - (a.fader ?? 0.5));
        return playingOnAir[0];
    }
    if (faderUp.length > 0) {
        faderUp.sort((a, b) => (b.fader ?? 0) - (a.fader ?? 0));
        return faderUp[0];
    }
    if (playingAny.length > 0) return playingAny[0];
    if (withTrack.length > 0) return withTrack[0];
    return allDecks.length > 0 ? allDecks[0] : null;
}

const padDeckService = createPadDeckService({
    port: PORT,
    broadcast,
    relayToOthers,
    getLiveBridgeMeta: () => {
        const primary = getPrimaryOnAirDeck();
        const primaryBpm = (primary && (primary.liveBpm || primary.bpm)) || masterHardwareTempo || lastBpm || 0;
        return {
            bpm: primaryBpm,
            trackTitle: (primary && primary.title) || lastTrackData?.title || '',
            trackArtist: (primary && primary.artist) || lastTrackData?.artist || ''
        };
    }
});

let lastVfxTelemetry = {
    fps: 0,
    frameMs: 0,
    sceneIndex: -1,
    sceneName: '',
    memMb: 0,
    updatedAt: 0
};

let obsTickerState = {
    enabled: false,
    showOnVfx: true,
    showOnStandalone: true,
    includeWebsitePromo: true,
    websitePromoText: 'Live track & playlist updated in real time — see jkmclaren.com',
    includeSocials: true,
    includeLiveTrack: true,
    customMessages: [],
    textColor: '#ffffff',
    accentColor: '#f59e0b',
    barStyle: 'glass',
    fontFamily: "'Space Grotesk', sans-serif",
    fontSize: 24,
    speed: 65,
    position: 'bottom',
    barOpacity: 0.80,
    // Auto-Cycle Schedule: show for `showMinutes` (e.g. 2 min), hide, return every `intervalMinutes` (e.g. 15 min)
    scheduleMode: 'interval', // 'always' | 'interval'
    showMinutes: 2,
    intervalMinutes: 15,
    currentlyVisible: false,
    phase: 'off', // 'off' | 'always' | 'showing' | 'waiting'
    nextPhaseAt: 0,
    // Auto-Color Match from OBS Scene & Active VFX Scene
    autoColorMatch: true,
    obsSceneName: '',
    autoTheme: resolveAutoColorTheme({ vfxSceneIndex: 47, vfxSceneName: 'Studio Test Screen' }),
    // Larger "Thank You for Tuning In" Outro Overlay (fires automatically 5 mins before scheduled end)
    outroEnabled: true,
    outroLeadMinutes: 5,
    outroHeadline: 'THANK YOU FOR TUNING IN!',
    outroSubtext: 'Full tracklist, mixes & upcoming shows at jkmclaren.com',
    outroVisible: false,
    outroMode: 'off', // 'off' | 'auto' | 'manual'
    outroShowTitle: '',
    outroStation: '',
    outroNextShow: '',
    outroRemainingSec: 0,
    outroDismissedShowId: '',
    socials: {
        instagram: '@jkmclaren',
        facebook: '@jkmclaren',
        mixcloud: 'mixcloud.com/jkmclaren',
        soundcloud: 'soundcloud.com/jkmclaren',
        website: 'jkmclaren.com'
    }
};
const OBS_TICKER_UI_PATH = path.join(__dirname, 'obs-ticker-ui.html');

// WhatsApp Chat Room Share & Show Notes Persistent State (/api/whatsapp-share)
const WHATSAPP_SHARE_STATE_PATH = path.join(__dirname, 'whatsapp-share-state.json');
const DEFAULT_WHATSAPP_SHARE_STATE = {
    webUrl: 'https://jkmclaren.com',
    audioUrl: '',
    videoUrl: '',
    extraLinks: [
        { id: 'links-default', label: 'All Links & Socials', url: 'https://jkmclaren.com/links' }
    ],
    showTitle: '',
    showNotes: '',
    includeTitleNotes: true,
    includeWebUrl: true,
    includeAudioUrl: true,
    includeVideoUrl: true,
    includeExtraLinks: false,
    includeNowPlaying: false,
    savedNotes: [],
    updatedAt: 0
};
let whatsappShareState = { ...DEFAULT_WHATSAPP_SHARE_STATE };
try {
    if (fs.existsSync(WHATSAPP_SHARE_STATE_PATH)) {
        const parsed = JSON.parse(fs.readFileSync(WHATSAPP_SHARE_STATE_PATH, 'utf8'));
        if (parsed && typeof parsed === 'object') {
            whatsappShareState = {
                ...DEFAULT_WHATSAPP_SHARE_STATE,
                ...parsed,
                extraLinks: Array.isArray(parsed.extraLinks) ? parsed.extraLinks : DEFAULT_WHATSAPP_SHARE_STATE.extraLinks,
                savedNotes: Array.isArray(parsed.savedNotes) ? parsed.savedNotes : []
            };
        }
    }
} catch (err) {
    console.warn('[Universal Bridge] Could not load whatsapp-share-state.json:', err.message);
}

function saveWhatsappShareState(patch = {}) {
    const cleanPatch = (patch && typeof patch === 'object') ? patch : {};
    whatsappShareState = {
        ...whatsappShareState,
        ...cleanPatch,
        webUrl: String(cleanPatch.webUrl !== undefined ? cleanPatch.webUrl : whatsappShareState.webUrl || '').trim(),
        audioUrl: String(cleanPatch.audioUrl !== undefined ? cleanPatch.audioUrl : whatsappShareState.audioUrl || '').trim(),
        videoUrl: String(cleanPatch.videoUrl !== undefined ? cleanPatch.videoUrl : whatsappShareState.videoUrl || '').trim(),
        showTitle: String(cleanPatch.showTitle !== undefined ? cleanPatch.showTitle : whatsappShareState.showTitle || ''),
        showNotes: String(cleanPatch.showNotes !== undefined ? cleanPatch.showNotes : whatsappShareState.showNotes || ''),
        extraLinks: Array.isArray(cleanPatch.extraLinks) ? cleanPatch.extraLinks.slice(0, 24) : whatsappShareState.extraLinks,
        savedNotes: Array.isArray(cleanPatch.savedNotes) ? cleanPatch.savedNotes.slice(0, 50) : whatsappShareState.savedNotes,
        updatedAt: Date.now()
    };
    try {
        fs.writeFileSync(WHATSAPP_SHARE_STATE_PATH, JSON.stringify(whatsappShareState, null, 2), 'utf8');
    } catch (err) {
        console.warn('[Universal Bridge] Could not persist whatsapp-share-state.json:', err.message);
    }
    return whatsappShareState;
}

function refreshTickerAutoTheme({ broadcastIfChanged = true } = {}) {
    const nextObsScene = (obsService && obsService.currentSceneName) ? obsService.currentSceneName : (obsTickerState.obsSceneName || '');
    const fxIdx = (lastVfxTelemetry && Number.isFinite(lastVfxTelemetry.sceneIndex) && lastVfxTelemetry.sceneIndex >= 0)
        ? lastVfxTelemetry.sceneIndex
        : lastActiveFX;
    const fxName = (lastVfxTelemetry && lastVfxTelemetry.sceneName) ? lastVfxTelemetry.sceneName : '';
    const nextTheme = resolveAutoColorTheme({
        obsSceneName: nextObsScene,
        vfxSceneIndex: fxIdx,
        vfxSceneName: fxName
    });
    const prev = obsTickerState.autoTheme || {};
    const changed = (
        obsTickerState.obsSceneName !== nextObsScene ||
        prev.accent !== nextTheme.accent ||
        prev.secondary !== nextTheme.secondary ||
        prev.bgTint !== nextTheme.bgTint ||
        prev.sourceLabel !== nextTheme.sourceLabel
    );
    obsTickerState.obsSceneName = nextObsScene;
    obsTickerState.autoTheme = nextTheme;
    if (changed && broadcastIfChanged) {
        broadcast({ type: 'ticker_state', ticker: obsTickerState });
    }
    return changed;
}

function buildOutroScheduleMeta() {
    const snap = websiteLivePushService.getScheduleSnapshot();
    const live = snap?.liveScheduledShow || null;
    const next = snap?.nextScheduledShow || null;
    const nextLabel = next
        ? `Next Live: ${next.title || next.station || 'Upcoming Show'}${next.dateLabel ? ` • ${next.dateLabel}` : ''}${next.time ? ` ${next.time}` : ''}`
        : '';
    return { live, next, nextLabel };
}

function applyTickerUpdate(patch = {}, { broadcastNow = true, excludeWs = null } = {}) {
    const prevEnabled = obsTickerState.enabled;
    const prevMode = obsTickerState.scheduleMode;
    const action = patch.action;
    const cleanPatch = { ...patch };
    delete cleanPatch.action;

    obsTickerState = {
        ...obsTickerState,
        ...cleanPatch,
        showMinutes: Math.max(0.25, Math.min(60, Number(cleanPatch.showMinutes ?? obsTickerState.showMinutes) || 2)),
        intervalMinutes: Math.max(1, Math.min(180, Number(cleanPatch.intervalMinutes ?? obsTickerState.intervalMinutes) || 15)),
        outroLeadMinutes: Math.max(1, Math.min(30, Number(cleanPatch.outroLeadMinutes ?? obsTickerState.outroLeadMinutes) || 5)),
        socials: { ...obsTickerState.socials, ...(cleanPatch.socials || {}) }
    };

    refreshTickerAutoTheme({ broadcastIfChanged: false });

    const now = Date.now();
    const showMs = obsTickerState.showMinutes * 60 * 1000;
    const intervalMs = Math.max(showMs + 10000, obsTickerState.intervalMinutes * 60 * 1000);
    const waitMs = Math.max(10000, intervalMs - showMs);

    if (action === 'outro_show') {
        const { live, nextLabel } = buildOutroScheduleMeta();
        obsTickerState.outroVisible = true;
        obsTickerState.outroMode = 'manual';
        obsTickerState.outroShowTitle = live?.title || obsTickerState.outroShowTitle || 'Live DJ Session';
        obsTickerState.outroStation = live?.station || obsTickerState.outroStation || '';
        obsTickerState.outroNextShow = nextLabel || obsTickerState.outroNextShow || '';
        obsTickerState.outroRemainingSec = (live?.expectedEndAtIso)
            ? Math.max(0, Math.ceil((Date.parse(live.expectedEndAtIso) - now) / 1000))
            : 0;
    } else if (action === 'outro_hide') {
        const { live } = buildOutroScheduleMeta();
        if (obsTickerState.outroMode === 'auto' && live?.id) {
            obsTickerState.outroDismissedShowId = `${live.id}_${live.date || ''}`;
        }
        obsTickerState.outroVisible = false;
        obsTickerState.outroMode = 'off';
        obsTickerState.outroRemainingSec = 0;
    } else if (action === 'show_now') {
        obsTickerState.enabled = true;
        obsTickerState.currentlyVisible = true;
        if (obsTickerState.scheduleMode === 'interval') {
            obsTickerState.phase = 'showing';
            obsTickerState.nextPhaseAt = now + showMs;
        } else {
            obsTickerState.phase = 'always';
            obsTickerState.nextPhaseAt = 0;
        }
    } else if (action === 'hide_now') {
        if (obsTickerState.enabled && obsTickerState.scheduleMode === 'interval') {
            obsTickerState.currentlyVisible = false;
            obsTickerState.phase = 'waiting';
            obsTickerState.nextPhaseAt = now + waitMs;
        } else {
            obsTickerState.enabled = false;
            obsTickerState.currentlyVisible = false;
            obsTickerState.phase = 'off';
            obsTickerState.nextPhaseAt = 0;
        }
    } else if (!obsTickerState.enabled) {
        obsTickerState.currentlyVisible = false;
        obsTickerState.phase = 'off';
        obsTickerState.nextPhaseAt = 0;
    } else if (obsTickerState.scheduleMode === 'always') {
        obsTickerState.currentlyVisible = true;
        obsTickerState.phase = 'always';
        obsTickerState.nextPhaseAt = 0;
    } else {
        // Schedule Mode === 'interval': start fresh showing window when newly enabled or switched to interval
        if (!prevEnabled || prevMode !== 'interval' || obsTickerState.phase === 'off' || obsTickerState.phase === 'always') {
            obsTickerState.currentlyVisible = true;
            obsTickerState.phase = 'showing';
            obsTickerState.nextPhaseAt = now + showMs;
        } else if (obsTickerState.phase === 'showing' && cleanPatch.showMinutes !== undefined) {
            obsTickerState.nextPhaseAt = Math.min(obsTickerState.nextPhaseAt, now + showMs);
        }
    }

    if (broadcastNow) {
        if (excludeWs) {
            relayToOthers(excludeWs, { type: 'ticker_state', ticker: obsTickerState });
            try { excludeWs.send(JSON.stringify({ type: 'ticker_state', ticker: obsTickerState })); } catch (_) {}
        } else {
            broadcast({ type: 'ticker_state', ticker: obsTickerState });
        }
    }
    return obsTickerState;
}

// Authoritative 1-second Bridge Auto-Schedule & 5-Min Outro Timer (runs reliably even if Console is closed!)
setInterval(() => {
    const now = Date.now();
    let dirty = false;

    // 1. Regular scrolling ticker interval scheduler
    if (obsTickerState.enabled && obsTickerState.scheduleMode === 'interval' && obsTickerState.nextPhaseAt && now >= obsTickerState.nextPhaseAt) {
        const showMs = Math.max(15000, (Number(obsTickerState.showMinutes) || 2) * 60 * 1000);
        const intervalMs = Math.max(showMs + 10000, (Number(obsTickerState.intervalMinutes) || 15) * 60 * 1000);
        const waitMs = Math.max(10000, intervalMs - showMs);

        if (obsTickerState.phase === 'showing') {
            obsTickerState.currentlyVisible = false;
            obsTickerState.phase = 'waiting';
            obsTickerState.nextPhaseAt = now + waitMs;
        } else {
            obsTickerState.currentlyVisible = true;
            obsTickerState.phase = 'showing';
            obsTickerState.nextPhaseAt = now + showMs;
        }
        dirty = true;
    }

    // 2. Automatic "Thank You for Tuning In" Outro Overlay (fires N mins before scheduled show end!)
    if (obsTickerState.outroEnabled && obsTickerState.outroMode !== 'manual') {
        const { live, nextLabel } = buildOutroScheduleMeta();
        const leadMs = Math.max(60000, (Number(obsTickerState.outroLeadMinutes) || 5) * 60 * 1000);
        const endMs = (live && live.expectedEndAtIso) ? Date.parse(live.expectedEndAtIso) : 0;
        const msUntilEnd = endMs ? (endMs - now) : -1;
        const showKey = live ? `${live.id || live.title}_${live.date || ''}` : '';
        const inOutroWindow = Boolean(
            live && !live.preRecorded && live.isExactLive && msUntilEnd > 0 && msUntilEnd <= leadMs
        );

        if (inOutroWindow && obsTickerState.outroDismissedShowId !== showKey) {
            const remSec = Math.max(0, Math.ceil(msUntilEnd / 1000));
            const wasVisible = obsTickerState.outroVisible;
            obsTickerState.outroVisible = true;
            obsTickerState.outroMode = 'auto';
            obsTickerState.outroShowTitle = live.title || 'Live DJ Session';
            obsTickerState.outroStation = live.station || '';
            obsTickerState.outroNextShow = nextLabel || '';
            // Broadcast immediately on enter, and every 5s to keep countdown synced without chatter
            if (!wasVisible || Math.abs((obsTickerState.outroRemainingSec || 0) - remSec) >= 5) {
                obsTickerState.outroRemainingSec = remSec;
                dirty = true;
            }
        } else if (obsTickerState.outroMode === 'auto' && obsTickerState.outroVisible) {
            obsTickerState.outroVisible = false;
            obsTickerState.outroMode = 'off';
            obsTickerState.outroRemainingSec = 0;
            dirty = true;
        }
    }

    if (dirty) {
        broadcast({ type: 'ticker_state', ticker: obsTickerState });
    }
}, 1000);

// Setup HTTP + WebSocket Server
const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

    // Standalone Transparent OBS Scrolling Ticker Browser Source (/ticker or /obs-ticker)
    if (reqUrl.pathname === '/ticker' || reqUrl.pathname === '/obs-ticker') {
        try {
            const html = fs.readFileSync(OBS_TICKER_UI_PATH, 'utf8');
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
            res.end(html);
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'text/plain' });
            res.end('Ticker overlay file not found');
        }
        return;
    }

    // OBS Ticker State REST API (/api/ticker)
    if (reqUrl.pathname === '/api/ticker') {
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
        if (req.method === 'OPTIONS') {
            res.writeHead(204);
            res.end();
            return;
        }
        if (req.method === 'GET') {
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
            res.end(JSON.stringify({ ok: true, ticker: obsTickerState }));
            return;
        }
        if (req.method === 'POST') {
            let body = '';
            req.on('data', chunk => { body += chunk; if (body.length > 65536) req.destroy(); });
            req.on('end', () => {
                try {
                    const patch = JSON.parse(body || '{}');
                    const updated = applyTickerUpdate(patch, { broadcastNow: true });
                    res.writeHead(200, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ ok: true, ticker: updated }));
                } catch (e) {
                    res.writeHead(400, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ ok: false, error: 'Invalid ticker JSON' }));
                }
            });
            return;
        }
    }

    // WhatsApp Chat Room Share & Show Notes REST API (/api/whatsapp-share)
    if (reqUrl.pathname === '/api/whatsapp-share') {
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
        if (req.method === 'OPTIONS') {
            res.writeHead(204);
            res.end();
            return;
        }
        if (req.method === 'GET') {
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
            res.end(JSON.stringify({ ok: true, data: whatsappShareState }));
            return;
        }
        if (req.method === 'POST') {
            let body = '';
            req.on('data', chunk => { body += chunk; if (body.length > 262144) req.destroy(); });
            req.on('end', () => {
                try {
                    const patch = JSON.parse(body || '{}');
                    const updated = saveWhatsappShareState(patch);
                    res.writeHead(200, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ ok: true, data: updated }));
                } catch (e) {
                    res.writeHead(400, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ ok: false, error: 'Invalid WhatsApp share JSON' }));
                }
            });
            return;
        }
    }

    // Pre-Flight Show Checklist Unified Status API (/api/preflight/status)
    if (reqUrl.pathname === '/api/preflight/status') {
        res.setHeader('Access-Control-Allow-Origin', '*');
        const allDecks = Array.from(deckStatuses.values());
        const hwOnline = Boolean(connectedDevices.size > 0 || isHardwareOnline || allDecks.some(d => d.isHardware && (d.play || d.title)));
        const primary = getPrimaryOnAirDeck();
        const sched = websiteLivePushService.getScheduleSnapshot();
        const wpStatus = websiteLivePushService.getPublicStatus();
        const obsSt = obsService.getStatus();
        const buttSt = buttService.getStatus();
        const hueSt = hueService.getStatus();
        const dmxSt = dmxService.getStatus();
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
        res.end(JSON.stringify({
            ok: true,
            nowIso: new Date().toISOString(),
            schedule: sched,
            decks: {
                online: hwOnline,
                deviceCount: connectedDevices.size,
                deviceName: (connectedDevices.size > 0 ? Array.from(connectedDevices.values())[0] : '') || (hwOnline ? 'Denon Prime' : ''),
                loadedTitle: (primary && primary.title) ? primary.title : '',
                loadedArtist: (primary && primary.artist) ? primary.artist : '',
                play: Boolean(primary && primary.play)
            },
            obs: obsSt,
            butt: buttSt,
            lighting: {
                hueConnected: Boolean(hueSt.connected || hueSt.bridgeIp),
                hueEnabled: Boolean(hueSt.enabled),
                dmxConnected: Boolean(dmxSt.connected)
            },
            websitePush: {
                mode: wpStatus.mode,
                isPushingLive: wpStatus.isPushingLive,
                secretConfigured: wpStatus.secretConfigured,
                endpointUrl: wpStatus.endpointUrl
            },
            ticker: {
                enabled: Boolean(obsTickerState.enabled),
                outroEnabled: Boolean(obsTickerState.outroEnabled),
                outroLeadMinutes: obsTickerState.outroLeadMinutes,
                autoColorMatch: Boolean(obsTickerState.autoColorMatch),
                autoThemeLabel: obsTickerState.autoTheme?.sourceLabel || ''
            }
        }));
        return;
    }

    // Handle Live On-Air Deck Telemetry REST API (/api/decks/live) for Native Launchers
    if (reqUrl.pathname === '/api/decks/live') {
        res.setHeader('Access-Control-Allow-Origin', '*');
        const allDecks = Array.from(deckStatuses.values());
        const hwOnline = Boolean(connectedDevices.size > 0 || isHardwareOnline || allDecks.some(d => d.isHardware && (d.play || d.title)));
        const primary = getPrimaryOnAirDeck();

        const primaryBpm = (primary && (primary.liveBpm || primary.bpm)) || masterHardwareTempo || lastBpm || 0;
        const firstDevice = connectedDevices.size > 0 ? Array.from(connectedDevices.values())[0] : '';
        const fpsFresh = lastVfxTelemetry.updatedAt > 0 && (Date.now() - lastVfxTelemetry.updatedAt < 5000);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
            ok: true,
            hardwareOnline: hwOnline,
            deviceCount: connectedDevices.size,
            deviceName: firstDevice || (hwOnline ? 'Denon Prime (StageLinQ)' : ''),
            deck: primary ? primary.deck : 1,
            title: (primary && primary.title) ? primary.title : '',
            artist: (primary && primary.artist) ? primary.artist : '',
            bpm: (primaryBpm > 40 && primaryBpm < 300) ? Number(primaryBpm) : 0,
            key: (primary && primary.key) ? primary.key : '',
            play: Boolean(primary && primary.play),
            fader: (primary && primary.fader !== undefined) ? primary.fader : null,
            fps: fpsFresh ? lastVfxTelemetry.fps : 0,
            frameMs: fpsFresh ? lastVfxTelemetry.frameMs : 0,
            sceneName: fpsFresh ? lastVfxTelemetry.sceneName : '',
            memMb: fpsFresh ? lastVfxTelemetry.memMb : 0,
            fpsFresh
        }));
        return;
    }

    // Handle Studio Lighting REST API (/api/lighting/*, /api/lighting/hue/*, /api/lighting/dmx/*)
    // Supports independent Philips Hue and DMX / SoundSwitch status, toggle, and hardware rescan
    if (reqUrl.pathname.startsWith('/api/lighting')) {
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
        if (req.method === 'OPTIONS') {
            res.writeHead(204);
            res.end();
            return;
        }
        const sub = reqUrl.pathname.replace(/^\/api\/lighting\/?/, '').toLowerCase();

        // Combined status (backwards compatible: top-level Hue fields + nested hue & dmx blocks)
        if (sub === '' || sub === 'status') {
            const hueSt = hueService.getStatus();
            const dmxSt = dmxService.getStatus();
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true, ...hueSt, hue: hueSt, dmx: dmxSt }));
            return;
        }

        // Dedicated Philips Hue endpoints (/api/lighting/hue/status|on|off|toggle|rescan)
        if (sub === 'hue' || sub === 'hue/status') {
            const hueSt = hueService.getStatus();
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true, ...hueSt }));
            return;
        }
        if (sub === 'hue/rescan') {
            let discovery = null;
            if (!hueService.config.bridgeIp) {
                discovery = await hueService.discoverBridge().catch(() => null);
            }
            let rooms = [];
            try {
                rooms = await hueService.fetchRooms();
            } catch {}
            if ((!rooms || rooms.length === 0) && !discovery) {
                discovery = await hueService.discoverBridge().catch(() => null);
                if (discovery && discovery.success) {
                    try { rooms = await hueService.fetchRooms(); } catch {}
                }
            }
            await hueService.queryPhysicalLightState().catch(() => false);
            const hueSt = hueService.getStatus();
            broadcast({ type: 'hue_status', ...hueSt, rescanned: true });
            padDeckService.updateLiveState({
                hueSync: !!hueSt.enabled,
                huePower: !!hueSt.lightsOn,
                lightingActive: !!(hueSt.enabled || dmxService.config.enabled)
            });
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true, rescanned: true, ...hueSt }));
            return;
        }
        if (sub === 'hue/on' || sub === 'hue/off' || sub === 'hue/toggle') {
            const nextEnabled = (sub === 'hue/on') ? true : (sub === 'hue/off') ? false : !hueService.config.enabled;
            hueService.updateConfig({ enabled: nextEnabled });
            const targetGrp = hueService.config.targetGroup || '3';
            if (nextEnabled) {
                await hueService.turnOnLights(targetGrp).catch(() => {});
            } else {
                await hueService.turnOffLights(targetGrp).catch(() => {});
            }
            const hueSt = hueService.getStatus();
            broadcast({ type: 'hue_status', ...hueSt });
            broadcast({ type: 'set_hue_enabled', enabled: nextEnabled });
            padDeckService.updateLiveState({
                hueSync: nextEnabled,
                huePower: !!hueSt.lightsOn,
                lightingActive: !!(nextEnabled || dmxService.config.enabled)
            });
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true, enabled: nextEnabled, ...hueSt }));
            return;
        }

        // Dedicated DMX / SoundSwitch endpoints (/api/lighting/dmx/status|on|off|toggle|rescan)
        if (sub === 'dmx' || sub === 'dmx/status') {
            const dmxSt = dmxService.getStatus();
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true, ...dmxSt }));
            return;
        }
        if (sub === 'dmx/rescan') {
            const dmxSt = await dmxService.scan();
            broadcast({ type: 'dmx_status', ...dmxSt, rescanned: true });
            padDeckService.updateLiveState({
                dmxActive: !!dmxSt.enabled,
                dmxBlackout: !!dmxSt.blackout,
                lightingActive: !!(hueService.config.enabled || dmxSt.enabled)
            });
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true, rescanned: true, ...dmxSt }));
            return;
        }
        if (sub === 'dmx/on' || sub === 'dmx/off' || sub === 'dmx/toggle') {
            const nextEnabled = (sub === 'dmx/on') ? true : (sub === 'dmx/off') ? false : !dmxService.config.enabled;
            const dmxSt = dmxService.setEnabled(nextEnabled);
            broadcast({ type: 'dmx_status', ...dmxSt });
            broadcast({ type: 'set_dmx_enabled', enabled: nextEnabled });
            padDeckService.updateLiveState({
                dmxActive: nextEnabled,
                dmxBlackout: !!dmxSt.blackout,
                lightingActive: !!(hueService.config.enabled || nextEnabled)
            });
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true, enabled: nextEnabled, ...dmxSt }));
            return;
        }

        // Legacy Master Lighting toggle (/api/lighting/on|off|toggle)
        if (sub === 'on' || sub === 'off' || sub === 'toggle') {
            const nextEnabled = (sub === 'on') ? true : (sub === 'off') ? false : !hueService.config.enabled;
            hueService.updateConfig({ enabled: nextEnabled });
            const targetGrp = hueService.config.targetGroup || '3';
            if (nextEnabled) {
                await hueService.turnOnLights(targetGrp).catch(() => {});
            } else {
                await hueService.turnOffLights(targetGrp).catch(() => {});
                dmxService.setEnabled(false);
                broadcast({ type: 'dmx_status', ...dmxService.getStatus() });
            }
            const st = hueService.getStatus();
            broadcast({ type: 'hue_status', ...st });
            broadcast({ type: 'set_master_lighting', enabled: nextEnabled });
            padDeckService.updateLiveState({
                lightingActive: !!(nextEnabled || dmxService.config.enabled),
                hueSync: nextEnabled,
                huePower: !!st.lightsOn,
                dmxActive: !!dmxService.config.enabled
            });
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true, enabled: nextEnabled, ...st, hue: st, dmx: dmxService.getStatus() }));
            return;
        }
    }

    // Intercept Pad Deck / Stream Deck lighting actions directly on Bridge so they work even without a browser console open
    if (
        reqUrl.pathname === '/api/vfx/action/lighting_toggle' ||
        reqUrl.pathname === '/api/vfx/action/lighting_on' ||
        reqUrl.pathname === '/api/vfx/action/lighting_off' ||
        reqUrl.pathname === '/api/vfx/action/dmx_toggle'
    ) {
        res.setHeader('Access-Control-Allow-Origin', '*');
        const act = reqUrl.pathname.split('/').pop();
        if (act === 'dmx_toggle') {
            const nextDmx = !dmxService.config.enabled;
            const dmxSt = dmxService.setEnabled(nextDmx);
            broadcast({ type: 'dmx_status', ...dmxSt });
            broadcast({ type: 'set_dmx_enabled', enabled: nextDmx });
            padDeckService.updateLiveState({
                dmxActive: nextDmx,
                dmxBlackout: !!dmxSt.blackout,
                lightingActive: !!(hueService.config.enabled || nextDmx)
            });
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true, action: act, enabled: nextDmx, ...dmxSt }));
            return;
        }
        const nextEnabled = (act === 'lighting_on') ? true : (act === 'lighting_off') ? false : !hueService.config.enabled;
        hueService.updateConfig({ enabled: nextEnabled });
        const targetGrp = hueService.config.targetGroup || '3';
        if (nextEnabled) {
            await hueService.turnOnLights(targetGrp).catch(() => {});
        } else {
            await hueService.turnOffLights(targetGrp).catch(() => {});
        }
        const st = hueService.getStatus();
        broadcast({ type: 'hue_status', ...st });
        broadcast({ type: 'set_hue_enabled', enabled: nextEnabled });
        padDeckService.updateLiveState({
            lightingActive: !!(nextEnabled || dmxService.config.enabled),
            hueSync: nextEnabled,
            huePower: !!st.lightsOn
        });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, enabled: nextEnabled, ...st }));
        return;
    }

    // Handle 16-Pad Touch Deck (/pad) & Stream Deck / Universal VFX Control REST API (/api/vfx/*)
    if (
        reqUrl.pathname === '/pad' ||
        reqUrl.pathname === '/pad/' ||
        reqUrl.pathname === '/touchpad' ||
        reqUrl.pathname === '/touchpad/' ||
        reqUrl.pathname.startsWith('/api/vfx')
    ) {
        if (await padDeckService.handleHttpRequest(req, res, reqUrl)) return;
    }

    // Handle JkMcLaren Flight Deck & Website Sync Endpoints
    if (reqUrl.pathname.startsWith('/api/flightdeck')) {
        if (flightDeckService.handleRequest(req, res, reqUrl)) return;
    }

    // Handle Dynamic Live Website Tracklist Push & Airtable Schedule Sync (/api/website-live/*)
    if (reqUrl.pathname.startsWith('/api/website-live')) {
        if (await websiteLivePushService.handleHttpRequest(req, res, reqUrl)) return;
    }

    // Handle Website Visitor Analytics & World Map Proxy (/api/website-stats/*)
    if (reqUrl.pathname.startsWith('/api/website-stats')) {
        if (await websiteStatsService.handleHttpRequest(req, res, reqUrl)) return;
    }

    // Handle Universal Album Art Lookup Endpoint
    if (reqUrl.pathname === '/api/artwork') {
        if (req.method === 'OPTIONS') {
            res.writeHead(204, {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type'
            });
            res.end();
            return;
        }
        (async () => {
            try {
                const title = reqUrl.searchParams.get('title') || '';
                const artist = reqUrl.searchParams.get('artist') || '';
                const result = await searchAlbumArt(title, artist);
                res.writeHead(200, {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*'
                });
                res.end(JSON.stringify(result));
            } catch (err) {
                console.error('[Artwork API Error]', err);
                res.writeHead(500, {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*'
                });
                res.end(JSON.stringify({ success: false, message: err.message || 'Internal Server Error' }));
            }
        })();
        return;
    }

    // Handle Shazam Live Audio Recognition Endpoint
    if (reqUrl.pathname === '/api/shazam') {
        if (req.method === 'OPTIONS') {
            res.writeHead(204, {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'POST, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type'
            });
            res.end();
            return;
        }
        if (req.method === 'POST') {
            const chunks = [];
            req.on('data', chunk => chunks.push(chunk));
            req.on('end', async () => {
                try {
                    const bodyBuf = Buffer.concat(chunks);
                    const contentType = req.headers['content-type'] || '';
                    let audioInput = null;

                    if (contentType.includes('application/json')) {
                        const json = JSON.parse(bodyBuf.toString('utf8'));
                        if (json.audioBase64) {
                            audioInput = Buffer.from(json.audioBase64, 'base64');
                        } else if (json.signatureUri) {
                            audioInput = json.signatureUri;
                        } else if (json.samples && Array.isArray(json.samples)) {
                            audioInput = json.samples;
                        }
                    } else {
                        audioInput = bodyBuf;
                    }

                    const result = await recognizeAudio(audioInput);
                    res.writeHead(200, {
                        'Content-Type': 'application/json',
                        'Access-Control-Allow-Origin': '*'
                    });
                    res.end(JSON.stringify(result));
                } catch (err) {
                    console.error('[Shazam API Error]', err);
                    res.writeHead(500, {
                        'Content-Type': 'application/json',
                        'Access-Control-Allow-Origin': '*'
                    });
                    res.end(JSON.stringify({ success: false, message: err.message || 'Internal Server Error' }));
                }
            });
            return;
        }
    }

    if (reqUrl.pathname === '/api/media-list') {
        const root = process.cwd();
        const validExtensions = ['.mp4', '.webm', '.png', '.jpg', '.jpeg', '.svg', '.gif', '.webp'];
        const excludeFiles = ['.ds_store', 'philipshuelogo.png', 'engine-dj-logo.png'];

        function scanFolder(folderRelPath, urlPrefix) {
            const fullPath = path.resolve(root, folderRelPath);
            const results = [];
            if (fs.existsSync(fullPath)) {
                try {
                    const files = fs.readdirSync(fullPath);
                    for (const file of files) {
                        if (file.startsWith('.') || excludeFiles.includes(file.toLowerCase())) continue;
                        const ext = path.extname(file).toLowerCase();
                        if (!validExtensions.includes(ext)) continue;
                        const isVideo = ext === '.mp4' || ext === '.webm';
                        const title = path.basename(file, ext);
                        results.push({
                            url: `${urlPrefix}/${file}`,
                            title: title,
                            isVideo: isVideo,
                            filename: file,
                            sub: isVideo ? 'Video' : 'Logo'
                        });
                    }
                } catch (e) {
                    console.error('[Media Scanner Error]', e);
                }
            }
            return results;
        }

        const djMap = new Map();
        scanFolder('public/images/logo', '/images/logo').forEach(item => djMap.set(item.url, item));
        scanFolder('images/logo', '/images/logo').forEach(item => {
            if (!djMap.has(item.url)) djMap.set(item.url, item);
        });

        const stationMap = new Map();
        scanFolder('public/images/station_logos', '/images/station_logos').forEach(item => stationMap.set(item.url, item));
        scanFolder('images/station logos', '/images/station_logos').forEach(item => {
            if (!stationMap.has(item.url)) stationMap.set(item.url, item);
        });

        const flyerMap = new Map();
        scanFolder('public/images/flyers', '/images/flyers').forEach(item => flyerMap.set(item.url, item));
        scanFolder('images/flyers', '/images/flyers').forEach(item => {
            if (!flyerMap.has(item.url)) flyerMap.set(item.url, item);
        });

        res.writeHead(200, {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*'
        });
        res.end(JSON.stringify({
            dj_logos: Array.from(djMap.values()),
            station_logos: Array.from(stationMap.values()),
            flyers: Array.from(flyerMap.values())
        }));
        return;
    }

    // Handle Video Loop Folder Scanning & Bank Lookup Endpoint
    if (reqUrl.pathname === '/api/videos/scan') {
        if (req.method === 'OPTIONS') {
            res.writeHead(204, {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type'
            });
            res.end();
            return;
        }

        try {
            let targetFolder = reqUrl.searchParams.get('folder') || 'public/images/videos';
            if (targetFolder.startsWith('~')) {
                targetFolder = path.join(os.homedir(), targetFolder.slice(1));
            }
            if (!path.isAbsolute(targetFolder)) {
                targetFolder = path.resolve(process.cwd(), targetFolder);
            }

            const videoExts = ['.mp4', '.webm', '.mov', '.m4v', '.mkv'];
            const videos = [];

            if (fs.existsSync(targetFolder)) {
                const files = fs.readdirSync(targetFolder);
                for (const file of files) {
                    if (file.startsWith('.')) continue;
                    const ext = path.extname(file).toLowerCase();
                    if (videoExts.includes(ext)) {
                        const fullPath = path.join(targetFolder, file);
                        try {
                            const stat = fs.statSync(fullPath);
                            if (stat.isFile()) {
                                videos.push({
                                    name: file,
                                    title: path.basename(file, ext).replace(/[-_]/g, ' '),
                                    path: fullPath,
                                    url: `/api/videos/stream?file=${encodeURIComponent(fullPath)}`,
                                    size: stat.size,
                                    mtime: stat.mtimeMs,
                                    included: true
                                });
                            }
                        } catch (err) {}
                    }
                }
                videos.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
            }

            res.writeHead(200, {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            });
            res.end(JSON.stringify({
                success: true,
                folder: targetFolder,
                count: videos.length,
                videos
            }));
        } catch (err) {
            const permissionDenied = err && (err.code === 'EPERM' || err.code === 'EACCES');
            res.writeHead(permissionDenied ? 403 : 500, {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            });
            res.end(JSON.stringify({ success: false, permissionDenied, message: err.message }));
        }
        return;
    }

    // Handle Native macOS Folder Picker via AppleScript
    if (reqUrl.pathname === '/api/videos/choose-folder') {
        if (req.method === 'OPTIONS') {
            res.writeHead(204, {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, OPTIONS'
            });
            res.end();
            return;
        }

        let defaultFolder = reqUrl.searchParams.get('defaultPath') || '';
        if (defaultFolder.startsWith('~')) {
            defaultFolder = path.join(os.homedir(), defaultFolder.slice(1));
        }
        const fallback = path.join(os.homedir(), 'Documents', 'OBS jkmclaren', 'VIDEOWALL', 'LOOP VIDS');
        const startLoc = (defaultFolder && fs.existsSync(defaultFolder)) ? defaultFolder : (fs.existsSync(fallback) ? fallback : os.homedir());

        if (process.platform === 'darwin') {
            const safeLoc = startLoc.replace(/"/g, '\\"');
            const appleScript = `try\nreturn POSIX path of (choose folder with prompt "Select Video Loop Folder" default location POSIX file "${safeLoc}")\non error number -128\nreturn ""\nend try`;
            exec(`osascript -e '${appleScript.replace(/'/g, "'\\''")}'`, (err, stdout) => {
                res.writeHead(200, {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': '*'
                });
                if (err) {
                    res.end(JSON.stringify({ success: false, error: err.message }));
                    return;
                }
                const picked = (stdout || '').trim();
                if (picked) {
                    res.end(JSON.stringify({ success: true, folder: picked }));
                } else {
                    res.end(JSON.stringify({ success: false, cancelled: true }));
                }
            });
        } else {
            res.writeHead(200, {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            });
            res.end(JSON.stringify({ success: false, message: 'Platform not supported' }));
        }
        return;
    }

    // Handle Reveal Folder in macOS Finder
    if (reqUrl.pathname === '/api/videos/reveal') {
        if (req.method === 'OPTIONS') {
            res.writeHead(204, {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, OPTIONS'
            });
            res.end();
            return;
        }
        let targetFolder = reqUrl.searchParams.get('folder') || '';
        if (targetFolder.startsWith('~')) {
            targetFolder = path.join(os.homedir(), targetFolder.slice(1));
        }
        if (targetFolder && fs.existsSync(targetFolder)) {
            exec(`open "${targetFolder.replace(/"/g, '\\"')}"`);
            res.writeHead(200, {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            });
            res.end(JSON.stringify({ success: true, folder: targetFolder }));
        } else {
            res.writeHead(404, {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            });
            res.end(JSON.stringify({ success: false, message: 'Folder not found' }));
        }
        return;
    }

    // Handle High-Performance Video Partial Range Streaming Endpoint
    if (reqUrl.pathname === '/api/videos/stream') {
        const filePath = reqUrl.searchParams.get('file');
        if (!filePath || !fs.existsSync(filePath)) {
            res.writeHead(404, { 'Access-Control-Allow-Origin': '*' });
            res.end('Video file not found');
            return;
        }

        try {
            const stat = fs.statSync(filePath);
            const fileSize = stat.size;
            const range = req.headers.range;
            const ext = path.extname(filePath).toLowerCase();
            const contentType = ext === '.webm' ? 'video/webm' : (ext === '.mov' ? 'video/quicktime' : 'video/mp4');

            if (range) {
                const parts = range.replace(/bytes=/, "").split("-");
                const start = parseInt(parts[0], 10);
                const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
                const chunksize = (end - start) + 1;
                const file = fs.createReadStream(filePath, { start, end });
                const head = {
                    'Content-Range': `bytes ${start}-${end}/${fileSize}`,
                    'Accept-Ranges': 'bytes',
                    'Content-Length': chunksize,
                    'Content-Type': contentType,
                    'Access-Control-Allow-Origin': '*'
                };
                res.writeHead(206, head);
                file.pipe(res);
            } else {
                const head = {
                    'Content-Length': fileSize,
                    'Content-Type': contentType,
                    'Access-Control-Allow-Origin': '*'
                };
                res.writeHead(200, head);
                fs.createReadStream(filePath).pipe(res);
            }
        } catch (err) {
            res.writeHead(500, { 'Access-Control-Allow-Origin': '*' });
            res.end('Error streaming video: ' + err.message);
        }
        return;
    }

    // Ultra-Fast Zero-Overhead Ping Endpoint for Live RTT Latency Monitoring
    if (reqUrl.pathname === '/api/ping') {
        res.writeHead(200, {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            'Cache-Control': 'no-store'
        });
        res.end('{"pong":true}');
        return;
    }

    // Handle Live macOS Network Routing & Telemetry Endpoint (Cached for 60s to prevent blocking execSync; zero outbound packets)
    if (reqUrl.pathname === '/api/network-status') {
        if (req.method === 'OPTIONS') {
            res.writeHead(204, {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type'
            });
            res.end();
            return;
        }

        const forceRefresh = reqUrl.searchParams.get('force') === '1';
        const nowNetTime = Date.now();
        if (!forceRefresh && global._cachedNetworkStatus && (nowNetTime - (global._lastNetworkStatusTime || 0) < 60000)) {
            res.writeHead(200, {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            });
            res.end(JSON.stringify(global._cachedNetworkStatus));
            return;
        }

        let isOnline = false;
        let isWired = false;
        let connectionType = 'offline'; // 'wired' | 'wifi' | 'offline'
        let activeInterface = '';
        let hardwarePort = '';
        let activeIp = '';
        let gateway = '';
        let wifiSsid = '';
        let wifiIp = '';
        let linkSpeedMbps = 0;
        let linkSpeedLabel = '';

        try {
            const routeOut = execSync('route -n get default 2>/dev/null || true').toString();
            const ifaceMatch = routeOut.match(/interface:\s*([^\s]+)/);
            const gwMatch = routeOut.match(/gateway:\s*([^\s]+)/);
            if (ifaceMatch) activeInterface = ifaceMatch[1].trim();
            if (gwMatch) gateway = gwMatch[1].trim();

            if (activeInterface) {
                const portsOut = execSync('networksetup -listallhardwareports 2>/dev/null || true').toString();
                const portBlocks = portsOut.split('Hardware Port: ');
                for (const block of portBlocks) {
                    if (block.includes(`Device: ${activeInterface}`)) {
                        hardwarePort = block.split('\n')[0].trim();
                        break;
                    }
                }

                const lowerPort = hardwarePort.toLowerCase();
                isWired = activeInterface.startsWith('en') && !lowerPort.includes('wi-fi') && !lowerPort.includes('wireless') && !lowerPort.includes('bluetooth');
                activeIp = execSync(`ipconfig getifaddr ${activeInterface} 2>/dev/null || true`).toString().trim();
                isOnline = Boolean(activeIp || gateway);
                if (isOnline) {
                    connectionType = isWired ? 'wired' : 'wifi';
                }

                // Read negotiated NIC link speed directly from OS driver (zero network traffic)
                if (isWired) {
                    const ifOut = execSync(`ifconfig ${activeInterface} 2>/dev/null || true`).toString();
                    const mediaLine = (ifOut.match(/media:\s*([^\n]+)/i) || [])[1] || '';
                    if (/10Gbase/i.test(mediaLine)) { linkSpeedMbps = 10000; linkSpeedLabel = '10 Gbps'; }
                    else if (/5000Base|5Gbase/i.test(mediaLine)) { linkSpeedMbps = 5000; linkSpeedLabel = '5 Gbps'; }
                    else if (/2500Base|2\.5Gbase/i.test(mediaLine)) { linkSpeedMbps = 2500; linkSpeedLabel = '2.5 Gbps'; }
                    else if (/1000base/i.test(mediaLine)) { linkSpeedMbps = 1000; linkSpeedLabel = '1 Gbps'; }
                    else if (/100base/i.test(mediaLine)) { linkSpeedMbps = 100; linkSpeedLabel = '100 Mbps'; }
                    else if (/10base/i.test(mediaLine)) { linkSpeedMbps = 10; linkSpeedLabel = '10 Mbps'; }
                }
            }

            // Wi-Fi SSID and IP from en0
            const wifiSummary = execSync('ipconfig getsummary en0 2>/dev/null || true').toString();
            const ssidMatch = wifiSummary.match(/^\s*SSID\s*:\s*(.+)$/m);
            if (ssidMatch && !/redacted/i.test(ssidMatch[1])) wifiSsid = ssidMatch[1].trim();
            wifiIp = execSync('ipconfig getifaddr en0 2>/dev/null || true').toString().trim();
        } catch (e) {
            console.warn('[Network Telemetry Error]', e.message);
        }

        global._cachedNetworkStatus = {
            success: true,
            isOnline,
            isWired,
            connectionType,
            activeInterface,
            hardwarePort: hardwarePort || (isWired ? 'Wired Ethernet' : (isOnline ? 'Wi-Fi' : 'No Network')),
            activeIp,
            gateway,
            wifiSsid,
            wifiIp,
            linkSpeedMbps,
            linkSpeedLabel
        };
        global._lastNetworkStatusTime = nowNetTime;

        res.writeHead(200, {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*'
        });
        res.end(JSON.stringify(global._cachedNetworkStatus));
        return;
    }

    // Handle Hardware Deck Rescan & Unicast Probe Endpoint
    if (reqUrl.pathname === '/api/bridge/scan') {
        const scanResult = await scanForDecks();
        res.writeHead(200, {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*'
        });
        res.end(JSON.stringify(scanResult));
        return;
    }

    // Handle Local Graceful Shutdown Request (invoked when quitting DJ VFX Launcher / Electron)
    if (reqUrl.pathname === '/api/bridge/shutdown') {
        const remote = req.socket?.remoteAddress || '';
        const isLoopback = remote === '127.0.0.1' || remote === '::1' || remote === '::ffff:127.0.0.1';
        if (!isLoopback) {
            res.writeHead(403, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'Shutdown only allowed from localhost' }));
            return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, status: 'shutting_down' }));
        setTimeout(() => shutdownBridge('VFX Application quit'), 30);
        return;
    }

    // Handle Universal REST API endpoints (/api/track, /api/nowplaying, /api/status)
    if (nowPlayingService.handleHttpRequest(req, res)) {
        return;
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
        status: 'ok',
        service: 'DJ VFX Studio Universal Bridge',
        ecosystems: ['denon_stagelinq', 'pioneer_prodjlink', 'rekordbox', 'traktor_pro', 'ableton_link']
    }));
});

const wss = new WebSocketServer({ server });

// Helper to match OBS scene names to VFX Studio scene indices
function matchVFXScene(sceneName) {
    if (!sceneName || typeof sceneName !== 'string') return null;
    const s = sceneName.trim().toLowerCase();

    // Check direct scene number patterns: "scene 4", "scene 04", "scene_4", "fx 4", "fx04", "fx-4", "vfx 4", "04: hellfire"
    const numMatch = s.match(/(?:scene|fx|vfx)[\s_-]*0?(\d+)/i) || s.match(/^0?(\d+)[:\s_-]/);
    if (numMatch) {
        const num = parseInt(numMatch[1], 10);
        if (num >= 1 && num <= 24) return num - 1;
        if (num === 0) return 0;
    }

    const keywords = [
        { idx: 0, keys: ['neon', 'grid', 'synthwave'] },
        { idx: 1, keys: ['radial', 'particle', 'ring'] },
        { idx: 2, keys: ['fluid', 'wave matrix', 'water'] },
        { idx: 3, keys: ['hellfire', 'inferno', 'deck wave', 'fire wave', 'flame wave'] },
        { idx: 4, keys: ['disco', 'ball', 'mirror'] },
        { idx: 5, keys: ['laser', 'dual bank'] },
        { idx: 6, keys: ['saber', 'multi-beam', 'beam'] },
        { idx: 7, keys: ['tunnel', 'portal', 'infinite'] },
        { idx: 8, keys: ['kaleidoscope', 'crystal'] },
        { idx: 9, keys: ['equalizer', 'vertical bar', 'eq bar'] },
        { idx: 10, keys: ['cosmic', 'nebula', 'galaxy'] },
        { idx: 11, keys: ['strobe', 'lightning', 'thunder'] },
        { idx: 12, keys: ['matrix', 'digital rain', 'code'] },
        { idx: 13, keys: ['solar', 'flare', 'sun'] },
        { idx: 14, keys: ['hyperspace', 'warp', 'starfield'] },
        { idx: 15, keys: ['waveform ribbon', 'ribbon'] },
        { idx: 16, keys: ['frequency field', 'freq'] },
        { idx: 17, keys: ['aurora', 'borealis'] },
        { idx: 18, keys: ['plasma', 'vortex'] },
        { idx: 19, keys: ['cyber', 'city', 'cyberpunk'] },
        { idx: 20, keys: ['quantum', 'string'] },
        { idx: 21, keys: ['haunted', 'manor', 'spooky', 'halloween'] },
        { idx: 22, keys: ['cinema', 'video', 'video cinema'] },
        { idx: 23, keys: ['retro', 'cassette', 'tape'] }
    ];
    for (const item of keywords) {
        if (item.keys.some(k => s.includes(k))) {
            return item.idx;
        }
    }
    return null;
}

// Initialize OBS Studio Detection & Telemetry Service
const obsService = new OBSService();
obsService.on('status', (obsStatus) => {
    broadcast({
        type: 'obs_status',
        ...obsStatus
    });
});
obsService.on('scene_change', (sceneName) => {
    const matchedFX = matchVFXScene(sceneName);
    if (matchedFX !== null) {
        console.log(`[OBS Service] 🔄 OBS Scene "${sceneName}" mapped to VFX FX Index ${matchedFX}`);
        lastActiveFX = matchedFX;
        saveBridgeState();
        globalSyncState.set('set_fx', { type: 'set_fx', fx: matchedFX, source: 'obs', sceneName });
        broadcast({
            type: 'set_fx',
            fx: matchedFX,
            source: 'obs',
            sceneName
        });
    }
    refreshTickerAutoTheme({ broadcastIfChanged: true });
});
obsService.start();

// Initialize BUTT Broadcast Tool Detection Service
const buttService = new BUTTService();
buttService.on('status', (buttStatus) => {
    broadcast({
        type: 'butt_status',
        ...buttStatus
    });
});
buttService.start();

wss.on('connection', (ws, req) => {
    console.log('[WebSocket] Client connected to Universal Bridge (OBS / Browser Studio)');
    const userAgent = (req && req.headers && req.headers['user-agent']) || '';
    obsService.trackBrowserClient(ws, userAgent);

    // Send immediate initial status
    ws.send(JSON.stringify({
        type: 'status',
        connected: true,
        deviceCount: connectedDevices.size,
        device: connectedDevices.size > 0 ? Array.from(connectedDevices.values()).join(' • ') : 'Bridge Online (Ready for Denon, Pioneer & Traktor)',
        devices: Array.from(connectedDevices.entries()).map(([k, v]) => ({ ecosystem: k, name: v })),
        activeEcosystem,
        obs: obsService.getStatus(),
        butt: buttService.getStatus()
    }));

    // Send immediate Philips Hue Status & Room List
    ws.send(JSON.stringify({
        type: 'hue_status',
        ...hueService.getStatus()
    }));

    // Send immediate DMX / SoundSwitch Status
    ws.send(JSON.stringify({
        type: 'dmx_status',
        ...dmxService.getStatus()
    }));

    // Send immediate OBS Studio Status
    ws.send(JSON.stringify({
        type: 'obs_status',
        ...obsService.getStatus()
    }));

    // Send immediate BUTT Broadcast Tool Status
    ws.send(JSON.stringify({
        type: 'butt_status',
        ...buttService.getStatus()
    }));

    // Send 16-Pad Touch Deck config & live status
    padDeckService.handleWsConnect(ws);

    // Send live OBS Scrolling Ticker state to connecting client (VFX Stage / OBS / Standalone /ticker)
    ws.send(JSON.stringify({
        type: 'ticker_state',
        ticker: obsTickerState
    }));

    // Send active scene and global parameters to connecting client immediately (OBS Browser Source / 2nd screen / popout)
    if (lastActiveFX !== null && lastActiveFX !== undefined) {
        ws.send(JSON.stringify({
            type: 'set_fx',
            fx: lastActiveFX
        }));
    }

    // Replay full active state snapshot to the connecting client
    globalSyncState.forEach((cachedMsg) => {
        try {
            ws.send(JSON.stringify(cachedMsg));
        } catch (e) { }
    });

    const hasLiveDecks = Boolean((connectedDevices.size > 0 && isHardwareOnline) || lastTrackData || lastDeckWaveforms.size > 0);

    if (hasLiveDecks) {
        // Send 4-deck status snapshot FIRST so client deckPriority knows true play/fader states before any track replay
        ws.send(JSON.stringify({
            type: 'decks_snapshot',
            isHardware: true,
            decks: Array.from(deckStatuses.values())
        }));

        const primaryDeck = getPrimaryOnAirDeck();
        const onAirTrack = (primaryDeck && primaryDeck.title) ? primaryDeck : lastTrackData;
        if (onAirTrack && (onAirTrack.title || onAirTrack.artist)) {
            ws.send(JSON.stringify({
                type: 'track',
                isHardware: true,
                ...onAirTrack
            }));
        }
        const effectiveBpm = (primaryDeck && (primaryDeck.liveBpm || primaryDeck.bpm)) || masterHardwareTempo || lastBpm;
        if (effectiveBpm) {
            ws.send(JSON.stringify({
                type: 'bpm',
                bpm: effectiveBpm,
                isHardware: true
            }));
        }

        // Replay pre-analyzed deck waveforms so freshly loaded or refreshed clients get immediate waveform rendering
        lastDeckWaveforms.forEach((wfPacket) => {
            try {
                ws.send(JSON.stringify(wfPacket));
            } catch (e) { }
        });
    } else {
        if (connectedDevices.size === 0 && !lastTrackData && lastDeckWaveforms.size === 0) {
            // Send clean offline notification only if there truly are no hardware decks or cached data
            ws.send(JSON.stringify({
                type: 'decks_offline',
                isHardware: false,
                deviceCount: 0,
                message: 'No hardware decks connected'
            }));
        }
    }

    // Handle Client Messages
    ws.on('message', async (raw) => {
        try {
            const msg = JSON.parse(raw);
            if (msg.type === 'vfx_telemetry') {
                lastVfxTelemetry = {
                    fps: Number(msg.fps) || 0,
                    frameMs: Number(msg.frameMs) || 0,
                    sceneIndex: Number.isFinite(Number(msg.sceneIndex)) ? Number(msg.sceneIndex) : -1,
                    sceneName: typeof msg.sceneName === 'string' ? msg.sceneName : '',
                    memMb: Number(msg.memMb) || 0,
                    updatedAt: Date.now()
                };
                refreshTickerAutoTheme({ broadcastIfChanged: true });
                return;
            }
            if (padDeckService.handleWsMessage(ws, msg)) {
                return;
            }
            if ((msg.type?.includes('hue') && msg.type !== 'hue_beat') || msg.type === 'set_hue_enabled') {
                console.log(`[Bridge WS Debug] Received Hue message: type="${msg.type}", payload=`, JSON.stringify(msg));
            }
            if (msg.type === 'set_ecosystem') {
                activeEcosystem = msg.ecosystem || 'auto';
                console.log(`[Bridge] 🎛️ Active DJ Ecosystem set to: ${activeEcosystem.toUpperCase()}`);
                broadcast({
                    type: 'ecosystem_changed',
                    ecosystem: activeEcosystem
                });
            } else if (msg.type === 'hue_rescan') {
                if (!hueService.config.bridgeIp) {
                    await hueService.discoverBridge().catch(() => null);
                }
                const rooms = await hueService.fetchRooms().catch(() => []);
                if (!rooms || rooms.length === 0) {
                    const disc = await hueService.discoverBridge().catch(() => null);
                    if (disc && disc.success) await hueService.fetchRooms().catch(() => []);
                }
                await hueService.queryPhysicalLightState().catch(() => false);
                broadcast({
                    type: 'hue_status',
                    ...hueService.getStatus(),
                    rescanned: true
                });
            } else if (msg.type === 'dmx_rescan') {
                const dmxSt = await dmxService.scan();
                broadcast({
                    type: 'dmx_status',
                    ...dmxSt,
                    rescanned: true
                });
            } else if (msg.type === 'set_dmx_enabled') {
                const dmxSt = dmxService.setEnabled(!!msg.enabled);
                broadcast({
                    type: 'dmx_status',
                    ...dmxSt
                });
                broadcast({
                    type: 'set_dmx_enabled',
                    enabled: !!msg.enabled
                });
                padDeckService.updateLiveState({
                    dmxActive: !!dmxSt.enabled,
                    dmxBlackout: !!dmxSt.blackout,
                    lightingActive: !!(hueService.config.enabled || dmxSt.enabled)
                });
            } else if (msg.type === 'dmx_set_config') {
                if (msg.config) {
                    dmxService.updateConfig(msg.config);
                    const dmxSt = dmxService.getStatus();
                    broadcast({
                        type: 'dmx_status',
                        ...dmxSt
                    });
                    padDeckService.updateLiveState({
                        dmxActive: !!dmxSt.enabled,
                        dmxBlackout: !!dmxSt.blackout,
                        lightingActive: !!(hueService.config.enabled || dmxSt.enabled)
                    });
                }
            } else if (msg.type === 'hue_discover') {
                const res = await hueService.discoverBridge();
                broadcast({
                    type: 'hue_status',
                    ...hueService.getStatus(),
                    discoveryMessage: res.success ? `Discovered Bridge @ ${res.ip}` : 'No bridge discovered'
                });
            } else if (msg.type === 'hue_pair') {
                const pairRes = await hueService.pairBridge(msg.ip);
                ws.send(JSON.stringify({
                    type: 'hue_pairing_status',
                    ...pairRes
                }));
                broadcast({
                    type: 'hue_status',
                    ...hueService.getStatus()
                });
            } else if (msg.type === 'hue_get_rooms') {
                await hueService.fetchRooms();
                broadcast({
                    type: 'hue_status',
                    ...hueService.getStatus()
                });
            } else if (msg.type === 'hue_set_config') {
                if (msg.config) {
                    const cfg = { ...msg.config };
                    delete cfg.enabled; // Master power state is controlled only via explicit power toggle
                    const changed = hueService.updateConfig(cfg);
                    if (changed) {
                        broadcast({
                            type: 'hue_status',
                            ...hueService.getStatus()
                        });
                    }
                }
            } else if (msg.type === 'set_hue_enabled') {
                const nextEnabled = !!msg.enabled;
                hueService.updateConfig({ enabled: nextEnabled });
                if (msg.controlPhysical !== false) {
                    if (nextEnabled) {
                        await hueService.turnOnLights(hueService.config.targetGroup || '3');
                    } else if (msg.turnOffPhysical) {
                        await hueService.turnOffLights(hueService.config.targetGroup || '3');
                    }
                }
                broadcast({
                    type: 'hue_status',
                    ...hueService.getStatus()
                });
                if (nextEnabled || msg.turnOffPhysical) {
                    broadcast({
                        type: 'set_master_lighting',
                        enabled: nextEnabled
                    });
                }
            } else if (msg.type === 'set_hue_room') {
                if (msg.room) {
                    hueService.updateConfig({ targetGroup: String(msg.room) });
                    broadcast({
                        type: 'hue_status',
                        ...hueService.getStatus()
                    });
                }
            } else if (msg.type === 'set_hue_mode') {
                if (msg.mode) {
                    hueService.updateConfig({ mode: msg.mode });
                    broadcast({
                        type: 'hue_status',
                        ...hueService.getStatus()
                    });
                }
            } else if (msg.type === 'set_hue_kick_strobe') {
                hueService.updateConfig({ kickStrobeEnabled: !!msg.active, kickStrobe: !!msg.active });
                broadcast({
                    type: 'hue_status',
                    ...hueService.getStatus()
                });
            } else if (msg.type === 'hue_turn_off') {
                await hueService.turnOffLights(msg.groupId);
                hueService.updateConfig({ enabled: false });
                broadcast({
                    type: 'hue_status',
                    ...hueService.getStatus()
                });
            } else if (msg.type === 'hue_turn_on') {
                await hueService.turnOnLights(msg.groupId);
                hueService.updateConfig({ enabled: true });
                broadcast({
                    type: 'hue_status',
                    ...hueService.getStatus()
                });
            } else if (msg.type === 'hue_reset_white') {
                await hueService.resetWarmWhite70(msg.groupId);
                broadcast({
                    type: 'hue_status',
                    ...hueService.getStatus()
                });
            } else if (msg.type === 'hue_beat') {
                if (msg.data) {
                    hueService.processAudioBeat(msg.data);
                }
            } else if (msg.type === 'get_obs_status') {
                ws.send(JSON.stringify({
                    type: 'obs_status',
                    ...obsService.getStatus()
                }));
            } else if (msg.type === 'get_butt_status') {
                ws.send(JSON.stringify({
                    type: 'butt_status',
                    ...buttService.getStatus()
                }));
            }
            // Multi-Window & OBS Studio Real-Time Sync Relay
            else if (msg.type === 'audio_frame') {
                relayToOthers(ws, msg);
            } else if (msg.type === 'ticker_get') {
                ws.send(JSON.stringify({ type: 'ticker_state', ticker: obsTickerState }));
            } else if (msg.type === 'ticker_state' && msg.ticker) {
                applyTickerUpdate(msg.ticker, { broadcastNow: true, excludeWs: ws });
            } else if (msg.type === 'set_fx') {
                lastActiveFX = msg.fx;
                if (Number.isFinite(Number(msg.fx))) {
                    lastVfxTelemetry.sceneIndex = Number(msg.fx);
                    if (typeof msg.sceneName === 'string') lastVfxTelemetry.sceneName = msg.sceneName;
                }
                saveBridgeState();
                globalSyncState.set('set_fx', msg);
                relayToOthers(ws, msg);
                refreshTickerAutoTheme({ broadcastIfChanged: true });
            } else if (msg.type === 'set_bpm') {
                lastBpm = msg.bpm;
                relayToOthers(ws, msg);
            } else if (msg.type === 'track') {
                lastTrackData = msg;
                relayToOthers(ws, msg);
            } else if (msg.type === 'request_state') {
                const now = Date.now();
                if (ws._lastRequestState && (now - ws._lastRequestState < 1000)) {
                    // Throttle client re-requests to at most 1 per second
                    return;
                }
                ws._lastRequestState = now;

                const isHw = Boolean(connectedDevices.size > 0 || isHardwareOnline || Array.from(deckStatuses.values()).some(d => d.title && d.isHardware));
                const devName = connectedDevices.get('denon') || connectedDevices.values().next().value || (isHw ? 'Denon Prime 4' : 'Awaiting Decks');
                
                // 1. Send status message with connected devices
                ws.send(JSON.stringify({
                    type: 'status',
                    ecosystem: 'stagelinq',
                    connected: true,
                    deviceCount: isHw ? Math.max(1, connectedDevices.size) : 0,
                    device: devName,
                    devices: Array.from(connectedDevices.entries()).map(([k, v]) => ({ ecosystem: k, name: v })),
                    isHardware: isHw,
                    message: isHw ? `Connected: ${devName}` : 'Bridge Standby (Awaiting Decks)'
                }));

                // 2. Replay deck_loaded for each loaded deck
                deckStatuses.forEach((d) => {
                    if (d.title) {
                        ws.send(JSON.stringify({
                            type: 'deck_loaded',
                            deck: d.deck,
                            title: d.title,
                            artist: d.artist || '',
                            bpm: d.bpm || lastBpm || 126.0,
                            play: Boolean(d.play),
                            fader: d.fader !== undefined ? d.fader : 1.0,
                            isHardware: isHw || Boolean(d.isHardware),
                            ecosystem: d.ecosystem || 'stagelinq'
                        }));
                    }
                });

                // Send full decks_snapshot FIRST so client deckPriority knows true play/fader states
                ws.send(JSON.stringify({
                    type: 'decks_snapshot',
                    isHardware: isHw,
                    ecosystem: 'stagelinq',
                    decks: Array.from(deckStatuses.values()).map(d => ({
                        ...d,
                        isHardware: isHw || Boolean(d.isHardware)
                    }))
                }));

                const primaryDeck = getPrimaryOnAirDeck();
                const onAirTrack = (primaryDeck && primaryDeck.title) ? primaryDeck : lastTrackData;
                if (onAirTrack && onAirTrack.title) {
                    ws.send(JSON.stringify({ type: 'track', isHardware: isHw, ...onAirTrack }));
                }
                const effectiveBpm = (primaryDeck && (primaryDeck.liveBpm || primaryDeck.bpm)) || masterHardwareTempo || lastBpm;
                if (effectiveBpm) ws.send(JSON.stringify({ type: 'bpm', bpm: effectiveBpm, isHardware: isHw }));
                if (lastActiveFX !== null && lastActiveFX !== undefined) ws.send(JSON.stringify({ type: 'set_fx', fx: lastActiveFX }));
                lastDeckWaveforms.forEach((wfPacket) => {
                    try {
                        ws.send(JSON.stringify({
                            ...wfPacket,
                            isHardware: isHw || Boolean(wfPacket.isHardware)
                        }));
                    } catch (e) { }
                });
                replayGlobalSyncState(ws);
                // Also relay request_state to the active Master Console so OBS receives a 100% fresh visual snapshot
                relayToOthers(ws, { type: 'request_state' });
            } else if (msg.type === 'sync_relay' && msg.payload) {
                if (msg.payload.type?.startsWith('set_')) {
                    globalSyncState.set(getSyncCacheKey(msg.payload), msg.payload);
                }
                relayToOthers(ws, msg.payload);
            } else if (
                msg.type === 'beat_pulse' ||
                msg.type === 'flash' ||
                msg.type === 'reset_all' ||
                msg.type?.startsWith('set_') ||
                msg.type?.startsWith('pop_') ||
                msg.type?.startsWith('hide_') ||
                msg.type?.startsWith('trigger_')
            ) {
                if (msg.type?.startsWith('set_')) {
                    globalSyncState.set(getSyncCacheKey(msg), msg);
                }
                relayToOthers(ws, msg);
            } else if (msg.type === 'scan_decks') {
                scanForDecks();
            }
        } catch (e) {
            console.error('[WebSocket] Error processing client message:', e);
        }
    });
});

let stagelinqInstance = null;
let isScanningDecks = false;

async function scanForDecks() {
    if (isScanningDecks) return { success: true, message: 'Scan already in progress' };
    isScanningDecks = true;
    console.log('[Universal Bridge] 🔍 Active Network Scan: Searching for Denon Prime & Pioneer decks...');

    const discovered = [];

    try {
        // 1. Scan local ARP cache using numeric-only `arp -an` (~3ms, avoids 7s reverse-DNS stalls!)
        let arpLines = [];
        try {
            const arpCmd = process.platform === 'win32' ? 'arp -a' : 'arp -an 2>/dev/null || true';
            const arpOut = execSync(arpCmd, { timeout: 1500 }).toString();
            arpLines = arpOut.split('\n').filter(Boolean);
        } catch (e) {}

        const localIps = new Set();
        try {
            const nets = os.networkInterfaces();
            for (const addrs of Object.values(nets)) {
                for (const addr of (addrs || [])) {
                    if (addr.family === 'IPv4') localIps.add(addr.address);
                }
            }
        } catch (e) {}

        const targetIps = new Set();
        for (const line of arpLines) {
            const ipMatch = line.match(/\((192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+)\)/);
            if (ipMatch) {
                const ip = ipMatch[1];
                if (localIps.has(ip)) continue;
                const lowerLine = line.toLowerCase();
                const isPrimeOrDenon = lowerLine.includes('prime') || 
                                       lowerLine.includes('denon') || 
                                       lowerLine.includes('sc5000') || 
                                       lowerLine.includes('sc6000') ||
                                       lowerLine.includes('10:2c:6b') || // Denon DJ Wi-Fi OUI
                                       lowerLine.includes('0:5:95:') ||  // Denon Prime 4 Ethernet OUI (macOS arp)
                                       lowerLine.includes('00:05:95:');  // Denon Prime 4 Ethernet OUI (padded)
                if (isPrimeOrDenon) {
                    targetIps.add(ip);
                    const hostMatch = line.match(/^([^\s?]+)/);
                    const hostLabel = (hostMatch && hostMatch[1] && hostMatch[1] !== '?') ? hostMatch[1] : 'Denon Prime';
                    discovered.push({ name: `${hostLabel} (${ip})`, ip, type: 'denon_prime', line: line.trim() });
                    console.log(`[Universal Bridge] 🎯 Found Denon Prime in ARP table: ${ip} (${line.trim()})`);
                }
            }
        }

        // 2. Transmit direct unicast StageLinQ UDP discovery message to all discovered IPs
        try {
            const { createDiscoveryMessage, Action, WriteContext, DISCOVERY_MESSAGE_MARKER } = await import('stagelinq');
            const sock = dgram.createSocket({ type: 'udp4', reuseAddr: true });
            
            const discMsg = createDiscoveryMessage(Action.Login, {
                name: 'DJ VFX Studio StageLinQ Bridge',
                version: '2.3.0',
                source: 'VFX-Universal-Bridge',
                token: Buffer.alloc(16, 0x42)
            });

            const ctx = new WriteContext();
            ctx.writeFixedSizedString(DISCOVERY_MESSAGE_MARKER);
            ctx.write(discMsg.token);
            ctx.writeNetworkStringUTF16(discMsg.source);
            ctx.writeNetworkStringUTF16(discMsg.action);
            ctx.writeNetworkStringUTF16(discMsg.software.name);
            ctx.writeNetworkStringUTF16(discMsg.software.version);
            ctx.writeUInt16(discMsg.port);
            const packetBuffer = Buffer.from(ctx.getBuffer());

            // Always broadcast to standard broadcast targets
            sock.bind(0, () => {
                try { sock.setBroadcast(true); } catch (e) {}

                // Send to 255.255.255.255
                sock.send(packetBuffer, 50010, '255.255.255.255', () => {});

                // Send unicast to any detected hardware IPs (bypasses Wi-Fi router broadcast blocking)
                for (const ip of targetIps) {
                    sock.send(packetBuffer, 50010, ip, () => {});
                }

                // Clean up socket after 1.2s
                setTimeout(() => {
                    try { sock.close(); } catch (e) {}
                }, 1200);
            });
        } catch (stageErr) {
            console.warn('[Universal Bridge] StageLinQ probe note:', stageErr?.message || stageErr);
        }

        // 3. If stagelinqInstance is active, ensure it is connected
        if (stagelinqInstance && typeof stagelinqInstance.connect === 'function' && !stagelinqInstance._isConnected) {
            stagelinqInstance.connect().catch(() => {});
        }

        // 4. Also trigger Pioneer DJ probe
        if (pioneerService && typeof pioneerService.probe === 'function') {
            pioneerService.probe();
        }

    } catch (err) {
        console.error('[Universal Bridge] Scan error:', err);
    } finally {
        setTimeout(() => { isScanningDecks = false; }, 2000);
    }

    // Include any actively connected StageLinQ/Pioneer devices even if not yet in ARP cache
    for (const [eco, devName] of connectedDevices.entries()) {
        if (!discovered.some(d => d.name === devName)) {
            discovered.push({ name: devName, ip: 'active', type: eco });
        }
    }

    const hwActive = Boolean(isHardwareOnline || connectedDevices.size > 0 || discovered.length > 0);
    const resultMsg = discovered.length > 0 
        ? `Found ${discovered.length} DJ hardware device(s): ${discovered.map(d => d.name || d.ip).join(', ')}`
        : 'Network broadcast sent on UDP 50010. Listening for incoming deck packets...';

    const scanPayload = {
        type: 'scan_result',
        success: true,
        foundHardware: hwActive,
        hardwareConnected: isHardwareOnline || connectedDevices.size > 0,
        message: resultMsg,
        devices: discovered
    };

    broadcast(scanPayload);

    return scanPayload;
}

async function startStageLinq() {
    if (isForceSim) {
        console.log('[StageLinq] Starting in FORCED SIMULATION mode (--sim)...');
        runSimulationLoop();
        return;
    }

    try {
        console.log('[StageLinq] Initializing Denon StageLinq protocol engine...');
        const { StageLinqInstance, ActingAsDevice } = await import('stagelinq');

        stagelinqInstance = new StageLinqInstance({
            actingAs: ActingAsDevice?.NowPlaying || 'NowPlaying',
            downloadDbSources: true,
            enableFileTranfer: true,
            networkTap: (packet) => {
                if (packet && packet.direction === 'discovery' && packet.address && packet.address !== '127.0.0.1') {
                    markHardwareActivity('Denon Prime');
                }
            }
        });

        // When StageLinQ transfers the m.db SQLite database from the USB inserted in the deck, index it immediately
        if (stagelinqInstance.databases) {
            stagelinqInstance.databases.on('dbDownloaded', (sourceId, dbPath) => {
                console.log(`[StageLinq] 💾 Wire Database Transferred from Deck [${sourceId}]: ${dbPath}`);
                waveformService.addEngineDb(dbPath);
            });
        }

        console.log('[StageLinq] 🔍 Scanning local network for Denon Prime players/mixers (UDP 50010)...');

        stagelinqInstance.on('connected', (info) => {
            const devName = info.source || info.software?.name || 'Denon Prime Player';
            console.log(`[StageLinq] 🟢 Hardware Discovered: ${devName}`);
            markHardwareActivity(devName);
        });

        stagelinqInstance.on('disconnected', () => {
            console.log('[StageLinq] 🔴 Hardware Disconnected (StageLinQ event)');
            handleAllDecksOffline();
        });

        function parseDeckNumber(status) {
            if (!status) return 1;
            if (status.layer === 'A') return 1;
            if (status.layer === 'B') return 2;
            if (status.layer === 'C') return 3;
            if (status.layer === 'D') return 4;
            if (typeof status.deck === 'number') return status.deck;
            if (typeof status.deck === 'string') {
                const m = status.deck.match(/\d+/);
                if (m) return parseInt(m[0], 10);
            }
            if (typeof status.deckId === 'number') return status.deckId;
            if (typeof status.deckIndex === 'number') return status.deckIndex + 1;
            // Also inspect name, path, key, topic, id if present (e.g. /Engine/Deck2/Track/SongName)
            const strToCheck = status.name || status.path || status.key || status.topic || status.id || '';
            if (typeof strToCheck === 'string' && strToCheck.length > 0) {
                const m = strToCheck.match(/(?:Deck|CH|Channel)(\d+)/i);
                if (m) return parseInt(m[1], 10);
                if (strToCheck.includes('Deck2') || strToCheck.includes('Deck 2')) return 2;
                if (strToCheck.includes('Deck1') || strToCheck.includes('Deck 1')) return 1;
                if (strToCheck.includes('Deck3') || strToCheck.includes('Deck 3')) return 3;
                if (strToCheck.includes('Deck4') || strToCheck.includes('Deck 4')) return 4;
            }
            return 1;
        }

        stagelinqInstance.on('trackLoaded', (status) => {
            if (!status) return;
            markHardwareActivity();
            const deckNum = parseDeckNumber(status);
            const deckKey = String(deckNum);
            const artist = status.artist || '';
            const title = status.title || '';

            if (!title || title === 'No Track Loaded' || title === '—') {
                lastDeckLoadedTracks.delete(deckKey);
                handleDeckUnloaded(deckNum);
                return;
            }

            const trackSignature = `${artist} - ${title}`;

            const prevSignature = lastDeckLoadedTracks.get(deckKey);
            if (prevSignature === trackSignature) return;
            lastDeckLoadedTracks.set(deckKey, trackSignature);

            const effectiveBpm = status.currentBpm || status.masterTempo || lastBpm || 126.0;
            console.log(`[StageLinq] 🎵 Track Loaded [Deck ${deckNum}]: ${artist} - ${title} (${effectiveBpm} BPM)`);

            broadcast({
                type: 'deck_loaded',
                deck: deckNum,
                artist,
                title,
                bpm: effectiveBpm,
                key: status.key || '',
                genre: status.genre || '',
                isHardware: true,
                ecosystem: 'stagelinq'
            });

            // Immediately process track metadata and query pre-analyzed waveform across Engine OS m.db
            // Do NOT force play=true on load — respect real PlayState / ExternalMixerVolume so cued tracks
            // don't falsely hijack the on-air deck before the fader goes up!
            const loadedPlayState = (status.playState !== undefined) ? Boolean(status.playState)
                : (status.play !== undefined ? Boolean(status.play) : undefined);
            const loadedFader = (status.externalMixerVolume !== undefined && Number.isFinite(Number(status.externalMixerVolume)))
                ? Math.max(0, Math.min(1, Number(status.externalMixerVolume) > 1.5 ? Number(status.externalMixerVolume) / 100 : Number(status.externalMixerVolume)))
                : undefined;
            handleIncomingTrack({
                deck: deckNum,
                artist,
                title,
                bpm: effectiveBpm,
                key: status.key || '',
                genre: status.genre || '',
                ...(loadedPlayState !== undefined ? { play: loadedPlayState } : {}),
                ...(loadedFader !== undefined ? { fader: loadedFader } : {}),
                ecosystem: 'stagelinq',
                device: 'Denon Prime',
                isHardware: true
            });
        });

        stagelinqInstance.on('nowPlaying', (status) => {
            if (!status) return;
            markHardwareActivity();
            const deckNum = parseDeckNumber(status);
            const effectiveBpm = status.currentBpm || status.masterTempo || lastBpm || 126.0;
            const npFader = (status.externalMixerVolume !== undefined && Number.isFinite(Number(status.externalMixerVolume)))
                ? Math.max(0, Math.min(1, Number(status.externalMixerVolume) > 1.5 ? Number(status.externalMixerVolume) / 100 : Number(status.externalMixerVolume)))
                : undefined;
            handleIncomingTrack({
                deck: deckNum,
                artist: status.artist || '',
                title: status.title || '',
                bpm: effectiveBpm,
                key: status.key || '',
                play: true,
                ...(npFader !== undefined ? { fader: npFader } : {}),
                master: !!status.masterStatus,
                ecosystem: 'stagelinq',
                device: 'Denon Prime',
                isHardware: true
            });
        });

        stagelinqInstance.on('stateChanged', (status) => {
            if (!status) return;
            markHardwareActivity();
            const deckNum = parseDeckNumber(status);
            if (status.masterTempo && status.masterTempo > 40 && status.masterTempo < 300) {
                masterHardwareTempo = Number(status.masterTempo);
            }
            if (status.currentBpm) {
                handleIncomingBPM(status.currentBpm, deckNum, 'stagelinq', { isLiveBpm: false });
            }
function normalizeTrackDurationSec(rawVal, sampleRate = 0, totalBeats = 0, bpm = 0) {
    const n = Number(rawVal);
    const estFromBeats = (Number(totalBeats) > 0 && Number(bpm) > 40 && Number(bpm) < 300)
        ? (Number(totalBeats) / Number(bpm)) * 60.0
        : 0;
    if (!Number.isFinite(n) || n <= 0) return estFromBeats > 0 ? estFromBeats : 0;
    // Denon Engine OS / StageLinQ TrackLength arrives in PCM audio samples (e.g. 20,327,849 @ 44.1 kHz = 460.95s)
    if (n > 250000) {
        if (Number(sampleRate) >= 22050 && Number(sampleRate) <= 192000) {
            return n / Number(sampleRate);
        }
        const sec44 = n / 44100.0;
        const sec48 = n / 48000.0;
        if (estFromBeats > 20) {
            return Math.abs(sec48 - estFromBeats) < Math.abs(sec44 - estFromBeats) ? sec48 : sec44;
        }
        return sec44;
    }
    // Milliseconds guard (e.g. 245000 ms -> 245s)
    if (n > 7200) return n / 1000.0;
    return n;
}

// Convert Denon StageLinQ TrackLength & SampleRate into accurate seconds
            if (status.key || status.genre || status.trackLength || status.sampleRate || status.masterStatus !== undefined) {
                const currentDeck = deckStatuses.get(deckNum) || { deck: deckNum };
                if (status.key) currentDeck.key = String(status.key).trim();
                if (status.genre) currentDeck.genre = String(status.genre).trim();
                if (status.sampleRate && Number(status.sampleRate) >= 22050) currentDeck.sampleRate = Number(status.sampleRate);
                if (status.trackLength && Number(status.trackLength) > 0) {
                    const durSec = normalizeTrackDurationSec(status.trackLength, currentDeck.sampleRate, currentDeck.totalBeats, currentDeck.bpm || currentDeck.trackBpm);
                    if (durSec > 0) currentDeck.duration = Math.round(durSec * 10) / 10;
                }
                if (status.masterStatus !== undefined) currentDeck.master = Boolean(status.masterStatus);
                currentDeck.isHardware = true;
                deckStatuses.set(deckNum, currentDeck);
            }

            // Sync ExternalMixerVolume (Engine OS true deck-mapped fader + crossfader level 0.0–1.0)
            // Essential for SC5000/SC6000 + X1800/X1850 (where mixer CH faders are ignored) AND Prime 4/4+/Go!
            if (status.externalMixerVolume !== undefined && status.externalMixerVolume !== null) {
                const rawVol = Number(status.externalMixerVolume);
                if (Number.isFinite(rawVol)) {
                    const faderVal = Math.max(0, Math.min(1, rawVol > 1.5 ? rawVol / 100 : rawVol));
                    const currentDeck = deckStatuses.get(deckNum) || { deck: deckNum };
                    const prevFader = currentDeck.fader;
                    currentDeck.fader = faderVal;
                    currentDeck.externalMixerVolume = faderVal;
                    currentDeck._lastExtVolMs = Date.now();
                    currentDeck.isHardware = true;
                    deckStatuses.set(deckNum, currentDeck);
                    if (prevFader === undefined || Math.abs(prevFader - faderVal) > 0.004) {
                        websiteLivePushService.handleDeckStateUpdate({
                            deck: deckNum,
                            artist: currentDeck.artist,
                            title: currentDeck.title,
                            bpm: currentDeck.bpm,
                            key: currentDeck.key || '',
                            duration: currentDeck.duration || 0,
                            play: currentDeck.play,
                            fader: faderVal
                        });
                        broadcast({
                            type: 'deck_telemetry',
                            deck: deckNum,
                            fader: faderVal,
                            externalMixerVolume: faderVal,
                            ...(currentDeck.play !== undefined ? { play: currentDeck.play } : {}),
                            isHardware: true,
                            ecosystem: 'stagelinq'
                        });
                    }
                }
            }

            // Sync play state from Denon Engine Player status
            if (status.playState !== undefined || status.play !== undefined) {
                const isPlaying = Boolean(
                    status.playState === true || status.play === true ||
                    status.playState === 1 || status.play === 1 ||
                    String(status.playState).toLowerCase() === 'playing' ||
                    String(status.play).toLowerCase() === 'playing'
                );
                const currentDeck = deckStatuses.get(deckNum) || { deck: deckNum };
                currentDeck.play = isPlaying;
                currentDeck.isHardware = true;
                deckStatuses.set(deckNum, currentDeck);
                websiteLivePushService.handleDeckStateUpdate({
                    deck: deckNum,
                    artist: currentDeck.artist,
                    title: currentDeck.title,
                    bpm: currentDeck.bpm,
                    play: isPlaying,
                    fader: currentDeck.fader
                });
                broadcast({
                    type: 'deck_telemetry',
                    deck: deckNum,
                    play: isPlaying,
                    ...(currentDeck.fader !== undefined ? { fader: currentDeck.fader } : {}),
                    isHardware: true,
                    ecosystem: 'stagelinq'
                });
            }

            // In StageLinQ, SongName and ArtistName often stream as individual state changes after songLoaded
            if (status.songLoaded === false) {
                const deckKey = String(deckNum);
                lastDeckLoadedTracks.delete(deckKey);
                handleDeckUnloaded(deckNum);
            } else if (status.title || status.artist) {
                const deckKey = String(deckNum);
                const trackSignature = `${status.artist || ''} - ${status.title || ''}`;
                if (trackSignature !== ' - ' && trackSignature !== lastDeckLoadedTracks.get(deckKey)) {
                    lastDeckLoadedTracks.set(deckKey, trackSignature);
                    const effectiveBpm = status.currentBpm || status.masterTempo || lastBpm || 126.0;
                    const streamedPlay = (status.playState !== undefined) ? Boolean(status.playState)
                        : (status.play !== undefined ? Boolean(status.play) : undefined);
                    const streamedFader = (status.externalMixerVolume !== undefined && Number.isFinite(Number(status.externalMixerVolume)))
                        ? Math.max(0, Math.min(1, Number(status.externalMixerVolume) > 1.5 ? Number(status.externalMixerVolume) / 100 : Number(status.externalMixerVolume)))
                        : undefined;
                    console.log(`[StageLinq] 🔄 Deck ${deckNum} Track Metadata Streamed: ${trackSignature} (${effectiveBpm} BPM)`);
                    handleIncomingTrack({
                        deck: deckNum,
                        artist: status.artist || '',
                        title: status.title || '',
                        bpm: effectiveBpm,
                        key: status.key || '',
                        ...(streamedPlay !== undefined ? { play: streamedPlay } : {}),
                        ...(streamedFader !== undefined ? { fader: streamedFader } : {}),
                        master: !!status.masterStatus,
                        ecosystem: 'stagelinq',
                        device: 'Denon Prime',
                        isHardware: true
                    });
                }
            }
        });

        const deckLoopStates = new Map();
        const deckLastBeatInt = new Map();
        const deckLastTelemetryTime = new Map();

        // Listen for direct StateMap changes (ExternalMixerVolume, Channel Faders, Crossfader, Play states, Loop states)
        stagelinqInstance.on('message', (info, data) => {
            if (!data || !data.message) return;
            markHardwareActivity();
            const name = data.message.name;
            const json = data.message.json;
            if (!name || !json) return;

            // Direct StateMap Live Pitched BPM: /Engine/Deck1..4/CurrentBPM (highest tempo priority!)
            const liveBpmMatch = name.match(/Engine\/Deck(\d+)\/CurrentBPM$/i);
            if (liveBpmMatch) {
                const d = parseInt(liveBpmMatch[1], 10);
                const val = Number(json.value ?? json.state);
                if (Number.isFinite(val) && val > 40 && val < 300) {
                    handleIncomingBPM(val, d, 'stagelinq', { isLiveBpm: true });
                }
            }

            // Direct StateMap Unpitched Track Base BPM: /Engine/Deck1..4/Track/CurrentBPM (fallback only)
            const trackBpmMatch = name.match(/Engine\/Deck(\d+)\/Track\/CurrentBPM$/i);
            if (trackBpmMatch) {
                const d = parseInt(trackBpmMatch[1], 10);
                const val = Number(json.value ?? json.state);
                if (Number.isFinite(val) && val > 40 && val < 300) {
                    const currentDeck = deckStatuses.get(d) || { deck: d };
                    currentDeck.trackBpm = val;
                    currentDeck.isHardware = true;
                    deckStatuses.set(d, currentDeck);
                    handleIncomingBPM(val, d, 'stagelinq', { isLiveBpm: false });
                }
            }

            // Direct StateMap Master Tempo: /Engine/Master/MasterTempo
            if (/Engine\/Master\/MasterTempo$/i.test(name)) {
                const val = Number(json.value ?? json.state);
                if (Number.isFinite(val) && val > 40 && val < 300) {
                    masterHardwareTempo = val;
                }
            }

            // Direct StateMap Deck Master Status: /Engine/Deck1..4/MasterStatus
            const masterStatusMatch = name.match(/Engine\/Deck(\d+)\/MasterStatus$/i);
            if (masterStatusMatch) {
                const d = parseInt(masterStatusMatch[1], 10);
                const currentDeck = deckStatuses.get(d) || { deck: d };
                currentDeck.master = Boolean(json.state ?? json.value);
                currentDeck.isHardware = true;
                deckStatuses.set(d, currentDeck);
            }

            // Direct StateMap Core Track Metadata: Key, Genre & TrackLength
            const keyMatch = name.match(/Engine\/Deck(\d+)\/Track\/CurrentKey$/i);
            if (keyMatch) {
                const d = parseInt(keyMatch[1], 10);
                const keyStr = String(json.string || json.value || '').trim();
                if (keyStr) {
                    const currentDeck = deckStatuses.get(d) || { deck: d };
                    currentDeck.key = keyStr;
                    currentDeck.isHardware = true;
                    deckStatuses.set(d, currentDeck);
                }
            }
            const genreMatch = name.match(/Engine\/Deck(\d+)\/Track\/Genre$/i);
            if (genreMatch) {
                const d = parseInt(genreMatch[1], 10);
                const genreStr = String(json.string || json.value || '').trim();
                if (genreStr) {
                    const currentDeck = deckStatuses.get(d) || { deck: d };
                    currentDeck.genre = genreStr;
                    currentDeck.isHardware = true;
                    deckStatuses.set(d, currentDeck);
                }
            }
            const srMatch = name.match(/Engine\/Deck(\d+)\/Track\/SampleRate$/i);
            if (srMatch) {
                const d = parseInt(srMatch[1], 10);
                const srVal = Number(json.value ?? json.state);
                if (Number.isFinite(srVal) && srVal >= 22050 && srVal <= 192000) {
                    const currentDeck = deckStatuses.get(d) || { deck: d };
                    currentDeck.sampleRate = srVal;
                    if (currentDeck._rawTrackLengthSamples > 250000) {
                        currentDeck.duration = Math.round((currentDeck._rawTrackLengthSamples / srVal) * 10) / 10;
                    }
                    deckStatuses.set(d, currentDeck);
                }
            }
            const lenMatch = name.match(/Engine\/Deck(\d+)\/Track\/TrackLength$/i);
            if (lenMatch) {
                const d = parseInt(lenMatch[1], 10);
                const lenVal = Number(json.value ?? json.state);
                if (Number.isFinite(lenVal) && lenVal > 0) {
                    const currentDeck = deckStatuses.get(d) || { deck: d };
                    if (lenVal > 250000) currentDeck._rawTrackLengthSamples = lenVal;
                    const durSec = normalizeTrackDurationSec(lenVal, currentDeck.sampleRate, currentDeck.totalBeats, currentDeck.bpm || currentDeck.trackBpm);
                    if (durSec > 0) currentDeck.duration = Math.round(durSec * 10) / 10;
                    currentDeck.isHardware = true;
                    deckStatuses.set(d, currentDeck);
                }
            }

            // Deck Track Loaded status: /Engine/Deck1/Track/SongLoaded or /Engine/Deck1/SongLoaded
            const songLoadedMatch = name.match(/Engine\/Deck(\d+)\/(?:Track\/)?SongLoaded/i);
            if (songLoadedMatch) {
                const d = parseInt(songLoadedMatch[1], 10);
                const isLoaded = Boolean(json.state ?? json.value);
                if (!isLoaded) {
                    const deckKey = String(d);
                    lastDeckLoadedTracks.delete(deckKey);
                    handleDeckUnloaded(d);
                }
            }

            // Direct StateMap ExternalMixerVolume: /Engine/Deck1..4/ExternalMixerVolume (true deck-mapped fader+xfader level 0..1)
            const extVolMatch = name.match(/Engine\/Deck(\d+)\/ExternalMixerVolume/i);
            if (extVolMatch) {
                const d = parseInt(extVolMatch[1], 10);
                const rawVol = (json.value !== undefined) ? Number(json.value) : (json.state ? 1.0 : 0.0);
                if (Number.isFinite(rawVol)) {
                    const faderVal = Math.max(0, Math.min(1, rawVol > 1.5 ? rawVol / 100 : rawVol));
                    const currentDeck = deckStatuses.get(d) || { deck: d };
                    const prevFader = currentDeck.fader;
                    currentDeck.fader = faderVal;
                    currentDeck.externalMixerVolume = faderVal;
                    currentDeck._lastExtVolMs = Date.now();
                    currentDeck.isHardware = true;
                    deckStatuses.set(d, currentDeck);
                    if (prevFader === undefined || Math.abs(prevFader - faderVal) > 0.004) {
                        websiteLivePushService.handleDeckStateUpdate({
                            deck: d,
                            artist: currentDeck.artist,
                            title: currentDeck.title,
                            bpm: currentDeck.bpm,
                            key: currentDeck.key || '',
                            duration: currentDeck.duration || 0,
                            play: currentDeck.play,
                            fader: faderVal
                        });
                    }
                    broadcast({
                        type: 'deck_telemetry',
                        deck: d,
                        fader: faderVal,
                        externalMixerVolume: faderVal,
                        ...(currentDeck.play !== undefined ? { play: currentDeck.play } : {}),
                        isHardware: true,
                        ecosystem: 'stagelinq'
                    });
                }
            }

            // Direct StateMap Track Title: /Engine/Deck1/Track/SongName or /Engine/Deck2/Track/SongName
            const songNameMatch = name.match(/Engine\/Deck(\d+)\/Track\/SongName/i);
            if (songNameMatch) {
                const d = parseInt(songNameMatch[1], 10);
                const title = String(json.string || json.value || json.state || '').trim();
                if (title && title !== '—' && title !== 'No Track Loaded') {
                    const currentDeck = deckStatuses.get(d) || { deck: d };
                    if (currentDeck.title !== title) {
                        currentDeck.title = title;
                        currentDeck.artist = ''; // Clear previous track's artist so waveform search doesn't mismatch
                        const deckKey = String(d);
                        const trackSignature = `${title}`;
                        lastDeckLoadedTracks.set(deckKey, trackSignature);
                        console.log(`[StageLinq] 🎵 Direct StateMap Deck ${d} Title: ${title}`);
                        handleIncomingTrack({
                            deck: d,
                            title: title,
                            artist: '',
                            bpm: currentDeck.bpm || lastBpm || 126.0,
                            ...(currentDeck.play !== undefined ? { play: currentDeck.play } : {}),
                            ...(currentDeck.fader !== undefined ? { fader: currentDeck.fader } : {}),
                            ecosystem: 'stagelinq',
                            device: 'Denon Prime',
                            isHardware: true
                        });
                    }
                }
            }

            // Direct StateMap Track Artist: /Engine/Deck1/Track/ArtistName or /Engine/Deck2/Track/ArtistName
            const artistNameMatch = name.match(/Engine\/Deck(\d+)\/Track\/ArtistName/i);
            if (artistNameMatch) {
                const d = parseInt(artistNameMatch[1], 10);
                const artist = String(json.string || json.value || json.state || '').trim();
                if (artist) {
                    const currentDeck = deckStatuses.get(d) || { deck: d };
                    if (currentDeck.artist !== artist) {
                        currentDeck.artist = artist;
                        const deckKey = String(d);
                        const trackSignature = `${artist} - ${currentDeck.title || ''}`;
                        lastDeckLoadedTracks.set(deckKey, trackSignature);
                        console.log(`[StageLinq] 🎤 Direct StateMap Deck ${d} Artist: ${artist}`);
                        handleIncomingTrack({
                            deck: d,
                            title: currentDeck.title || '',
                            artist: artist,
                            bpm: currentDeck.bpm || lastBpm || 126.0,
                            ...(currentDeck.play !== undefined ? { play: currentDeck.play } : {}),
                            ...(currentDeck.fader !== undefined ? { fader: currentDeck.fader } : {}),
                            ecosystem: 'stagelinq',
                            device: 'Denon Prime',
                            isHardware: true
                        });
                    }
                }
            }

            // Mixer channel faders: /Mixer/CH1faderPosition, /Mixer/CH2faderPosition, etc.
            // Used directly on standalone Prime mixers; defers to ExternalMixerVolume when active within last 4s
            const chMatch = name.match(/Mixer\/CH(\d+)faderPosition/i);
            if (chMatch) {
                const ch = parseInt(chMatch[1], 10);
                const rawF = (json.value !== undefined) ? Number(json.value) : (json.state ? 1.0 : 0.0);
                const faderVal = Math.max(0, Math.min(1, rawF > 1.5 ? rawF / 100 : rawF));
                const currentDeck = deckStatuses.get(ch) || { deck: ch };
                currentDeck.channelFader = faderVal;
                currentDeck.isHardware = true;
                const extVolFresh = currentDeck._lastExtVolMs && (Date.now() - currentDeck._lastExtVolMs < 4000);
                if (!extVolFresh) {
                    const prevFader = currentDeck.fader;
                    currentDeck.fader = faderVal;
                    deckStatuses.set(ch, currentDeck);
                    if (prevFader === undefined || Math.abs(prevFader - faderVal) > 0.004) {
                        websiteLivePushService.handleDeckStateUpdate({
                            deck: ch,
                            artist: currentDeck.artist,
                            title: currentDeck.title,
                            bpm: currentDeck.bpm,
                            key: currentDeck.key || '',
                            duration: currentDeck.duration || 0,
                            play: currentDeck.play,
                            fader: faderVal
                        });
                    }
                    broadcast({
                        type: 'deck_telemetry',
                        deck: ch,
                        fader: faderVal,
                        isHardware: true,
                        ecosystem: 'stagelinq'
                    });
                } else {
                    deckStatuses.set(ch, currentDeck);
                }
            }

            // Mixer Crossfader: /Mixer/CrossfaderPosition, /Mixer/crossfaderPosition, /Mixer/XFader
            const xfMatch = name.match(/Mixer\/(?:Crossfader|XFader|crossfader)Position/i);
            if (xfMatch) {
                const xfVal = (json.value !== undefined) ? Number(json.value) : 0.5;
                broadcast({
                    type: 'crossfader',
                    value: xfVal,
                    isHardware: true,
                    ecosystem: 'stagelinq'
                });
            }

            // Deck Play status: /Engine/Deck1/Play or /Engine/Deck1/PlayState or /Engine/Deck1/Track/PlayPauseLEDState
            // Note: Anchored with $ and !endsWith('Path') to prevent matching /Engine/Deck1/PlayStatePath
            const deckPlayMatch = name.match(/Engine\/Deck(\d+)\/(?:Track\/)?Play(?:State|PauseLEDState)?$/i);
            if (deckPlayMatch && !name.endsWith('Path')) {
                const d = parseInt(deckPlayMatch[1], 10);
                const rawVal = json.state ?? json.value ?? json.playState ?? json.play;
                let isPlaying = false;
                if (typeof rawVal === 'boolean') {
                    isPlaying = rawVal;
                } else if (typeof rawVal === 'number') {
                    isPlaying = rawVal > 0;
                } else if (typeof rawVal === 'string') {
                    const low = rawVal.toLowerCase().trim();
                    isPlaying = (low === 'playing' || low === 'true' || low === '1' || low === 'play');
                }
                const currentDeck = deckStatuses.get(d) || { deck: d };
                currentDeck.play = isPlaying;
                currentDeck.isHardware = true;
                deckStatuses.set(d, currentDeck);
                websiteLivePushService.handleDeckStateUpdate({
                    deck: d,
                    artist: currentDeck.artist,
                    title: currentDeck.title,
                    bpm: currentDeck.bpm,
                    play: isPlaying,
                    fader: currentDeck.fader
                });

                broadcast({
                    type: 'deck_telemetry',
                    deck: d,
                    play: isPlaying,
                    isHardware: true,
                    ecosystem: 'stagelinq'
                });
            }

            // Deck Loop status: /Engine/Deck1/Loop/Enable or /Engine/Deck1/Loop/State
            const deckLoopMatch = name.match(/Engine\/Deck(\d+)\/Loop\/(Enable|State|Active|QuickLoop)/i);
            if (deckLoopMatch) {
                const d = parseInt(deckLoopMatch[1], 10);
                const isLooping = Boolean(json.state ?? json.value);
                const currentDeck = deckStatuses.get(d) || { deck: d };
                currentDeck.loopActive = isLooping;
                currentDeck.isHardware = true;
                deckStatuses.set(d, currentDeck);

                let loopInfo = deckLoopStates.get(d);
                if (loopInfo) {
                    loopInfo.loopActive = isLooping;
                }

                broadcast({
                    type: 'deck_telemetry',
                    deck: d,
                    loopActive: isLooping,
                    isHardware: true,
                    ecosystem: 'stagelinq'
                });
            }
        });

        // Periodic hardware deck heartbeat (every 1.5s) to ensure continuous streaming lock
        setInterval(() => {
            const isHw = Boolean(connectedDevices.size > 0 || isHardwareOnline || Array.from(deckStatuses.values()).some(d => d.title && d.isHardware));
            if (isHw || lastTrackData || Array.from(deckStatuses.values()).some(d => d.title)) {
                broadcast({
                    type: 'decks_snapshot',
                    isHardware: isHw,
                    ecosystem: 'stagelinq',
                    decks: Array.from(deckStatuses.values()).map(d => ({
                        ...d,
                        isHardware: isHw || Boolean(d.isHardware)
                    }))
                });
            }
        }, 1500);

        stagelinqInstance.on('beatMessage', (info, beatData) => {
            if (!beatData || !beatData.decks) return;
            markHardwareActivity();
            const nowMs = Date.now();
            beatData.decks.forEach((deckData, idx) => {
                const deckNum = idx + 1;
                if (deckData.bpm) handleIncomingBPM(deckData.bpm, deckNum, 'stagelinq', { isLiveBpm: true });
                if (deckData.beat !== undefined) {
                    const currentBeatInt = Math.floor(deckData.beat);
                    const prevBeatInt = deckLastBeatInt.get(deckNum);
                    if (prevBeatInt === undefined || currentBeatInt !== prevBeatInt) {
                        deckLastBeatInt.set(deckNum, currentBeatInt);
                        const beatInBar = ((currentBeatInt % 4) + 4) % 4 + 1;
                        handleIncomingBeat(deckNum, beatInBar, 'stagelinq');

                        // If beats are advancing, this deck is actively playing live audio
                        const currentDeck = deckStatuses.get(deckNum) || { deck: deckNum };
                        if (!currentDeck.play) {
                            currentDeck.play = true;
                            currentDeck.isHardware = true;
                            deckStatuses.set(deckNum, currentDeck);
                            broadcast({
                                type: 'deck_telemetry',
                                deck: deckNum,
                                play: true,
                                isHardware: true,
                                ecosystem: 'stagelinq'
                            });
                        }
                    }
                }
                if (deckData.totalBeats && deckData.totalBeats > 0 && deckData.beat !== undefined) {
                    const progress = Math.max(0, Math.min(1.0, deckData.beat / deckData.totalBeats));
                    let loopInfo = deckLoopStates.get(deckNum);
                    if (!loopInfo) {
                        loopInfo = { lastBeat: deckData.beat, loopActive: false, loopStartBeat: 0, loopEndBeat: 0 };
                        deckLoopStates.set(deckNum, loopInfo);
                    }

                    // Loop repeat detection: ONLY track loop wrap if loop is already active from hardware StateMap
                    let loopStatusChanged = false;
                    if (loopInfo.loopActive && loopInfo.lastBeat !== undefined && deckData.beat < loopInfo.lastBeat - 1.5) {
                        // Track wrapped around inside active hardware loop
                        if (!loopInfo.loopStartBeat) loopInfo.loopStartBeat = deckData.beat;
                        if (!loopInfo.loopEndBeat) loopInfo.loopEndBeat = loopInfo.lastBeat;
                    }
                    loopInfo.lastBeat = deckData.beat;

                    const loopStartProg = loopInfo.loopActive ? Math.max(0, loopInfo.loopStartBeat / deckData.totalBeats) : 0.0;
                    const loopEndProg = loopInfo.loopActive ? Math.min(1.0, loopInfo.loopEndBeat / deckData.totalBeats) : 0.0;

                    // Throttle telemetry to ~40 FPS (every 25ms) unless loop status changed
                    const lastSent = deckLastTelemetryTime.get(deckNum) || 0;
                    if (loopStatusChanged || (nowMs - lastSent >= 25)) {
                        deckLastTelemetryTime.set(deckNum, nowMs);
                        const currentStatus = deckStatuses.get(deckNum);
                        const telemPacket = {
                            type: 'deck_telemetry',
                            deck: deckNum,
                            progress,
                            beat: deckData.beat,
                            totalBeats: deckData.totalBeats,
                            bpm: deckData.bpm || (currentStatus && currentStatus.liveBpm) || (currentStatus && currentStatus.bpm) || lastBpm,
                            ...(deckData.bpm ? { liveBpm: deckData.bpm, isLiveBpm: true } : {}),
                            ...(masterHardwareTempo > 40 ? { masterTempo: masterHardwareTempo } : {}),
                            play: currentStatus ? currentStatus.play : undefined,
                            fader: currentStatus ? currentStatus.fader : undefined,
                            master: currentStatus ? currentStatus.master : undefined,
                            isHardware: true,
                            ecosystem: 'stagelinq'
                        };
                        if (loopInfo.loopActive && loopStartProg > 0 && loopEndProg > loopStartProg) {
                            telemPacket.loopActive = true;
                            telemPacket.loopStart = loopStartProg;
                            telemPacket.loopEnd = loopEndProg;
                        }
                        broadcast(telemPacket);
                    }
                }
            });
        });

        stagelinqInstance.on('error', (err) => {
            console.warn('[StageLinq] Network notice:', err?.message || err);
        });

        await stagelinqInstance.connect();
        console.log('[StageLinq] ✅ Bound to UDP socket. Listening for Prime decks.');
    } catch (err) {
        console.warn('[StageLinq] Hardware discovery note:', err.message);
        console.log('[StageLinq] Standby mode active while awaiting hardware connections.');
        if (isForceSim) {
            console.log('[StageLinq] 🧪 Simulation mode active (--sim flag provided)');
            runSimulationLoop();
        }
    }
}

// Standby Simulation Loop (Only simulates tempo pulse if explicitly requested via --sim; never broadcasts fake tracks)
function runSimulationLoop() {
    let simulatedBPM = 126.0;
    let beatCounter = 0;

    function scheduleNextBeat() {
        if (connectedDevices.size > 0) return;
        const intervalMs = (60.0 / simulatedBPM) * 1000.0;
        setTimeout(() => {
            if (connectedDevices.size === 0) {
                beatCounter = (beatCounter % 4) + 1;
                broadcast({
                    type: 'beat',
                    deck: 1,
                    count: beatCounter,
                    isHardware: false
                });
                scheduleNextBeat();
            }
        }, intervalMs);
    }

    scheduleNextBeat();
}

server.listen(PORT, () => {
    console.log(`[Universal Bridge Server] 🚀 Active on ws://localhost:${PORT}`);
    console.log(`[Universal Bridge Server] 🌐 REST API available at http://localhost:${PORT}/api/nowplaying`);
    startStageLinq();

    // Automatic Hardware Deck Watchdog (runs at 3s, 8s, and 16s if no hardware is detected yet)
    setTimeout(() => {
        if (!isHardwareOnline && connectedDevices.size === 0) {
            console.log('[Universal Bridge] ⏱️ Startup Watchdog (3s): No decks detected yet, auto-probing network...');
            scanForDecks();
        }
    }, 3000);

    setTimeout(() => {
        if (!isHardwareOnline && connectedDevices.size === 0) {
            console.log('[Universal Bridge] ⏱️ Startup Watchdog (8s): Auto-rescanning LAN for decks...');
            scanForDecks();
        }
    }, 8000);

    setTimeout(() => {
        if (!isHardwareOnline && connectedDevices.size === 0) {
            console.log('[Universal Bridge] ⏱️ Startup Watchdog (16s): Final startup scan for decks...');
            scanForDecks();
        }
    }, 16000);
});

// ═════════════════════════════════════════════════════════════════════
// 🛑 CLEAN & GRACEFUL SHUTDOWN HANDLERS (ANTI-ORPHAN PROTECTION)
// ═════════════════════════════════════════════════════════════════════
let isShuttingDown = false;
function shutdownBridge(reason = 'Signal received') {
    if (isShuttingDown) return;
    isShuttingDown = true;
    console.log(`\n\x1b[33m[Universal Bridge Server] Shutting down cleanly (${reason})...\x1b[0m`);

    // 1. Terminate all active WebSocket clients & close WS server
    try {
        if (wss && wss.clients) {
            for (const client of wss.clients) {
                try { client.terminate(); } catch (e) {}
            }
            wss.close();
        }
    } catch (e) {}

    // 2. Close HTTP REST API server
    try {
        server.close();
    } catch (e) {}

    // 3. Destroy all hardware protocol services & sockets
    try { pioneerService?.destroy?.(); } catch (e) {}
    try { traktorService?.destroy?.(); } catch (e) {}
    try { buttService?.stop?.(); } catch (e) {}
    try { obsService?.stop?.(); } catch (e) {}
    try {
        if (flightDeckService?.activeProcess) {
            flightDeckService.activeProcess.kill('SIGTERM');
        }
    } catch (e) {}
    try {
        if (stagelinqInstance) {
            stagelinqInstance.stop?.();
            stagelinqInstance.destroy?.();
            stagelinqInstance.close?.();
        }
    } catch (e) {}

    // Exit promptly
    setTimeout(() => {
        process.exit(0);
    }, 250).unref();
}

// Process signals
process.on('SIGINT', () => shutdownBridge('SIGINT'));
process.on('SIGTERM', () => shutdownBridge('SIGTERM'));
process.on('SIGHUP', () => shutdownBridge('SIGHUP (terminal closed)'));

// If running as IPC child (e.g. from parent runner)
if (process.send) {
    process.on('disconnect', () => shutdownBridge('IPC channel disconnected'));
}

// Stdin pipe EOF detection — ONLY when explicitly opted in AND stdin is a real FIFO pipe.
// GUI launchers (macOS DJ VFX Launcher.app, Electron, Finder) spawn children with stdin=/dev/null
// (a character device, NOT a pipe), where stdin.resume() fires EOF immediately and would kill the bridge!
if (process.env.DJ_VFX_WATCH_STDIN === '1' && !process.stdin.isTTY) {
    try {
        if (fs.fstatSync(0).isFIFO()) {
            process.stdin.on('end', () => shutdownBridge('Parent process pipe closed (EOF)'));
            process.stdin.resume();
        }
    } catch (e) {}
}

// Self-healing orphan detection: If original parent dies and process gets adopted by init/launchd (PID 1)
const initialPpid = process.ppid;
if (initialPpid > 1) {
    const orphanWatcher = setInterval(() => {
        try {
            if (process.ppid === 1) {
                clearInterval(orphanWatcher);
                shutdownBridge('Parent process died (orphaned to PID 1)');
            }
        } catch (e) {}
    }, 2000);
    orphanWatcher.unref();
}

