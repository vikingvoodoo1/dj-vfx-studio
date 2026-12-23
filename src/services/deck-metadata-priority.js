/**
 * Hardware Deck Tempo & Core Metadata Priority Manager
 * Ensures connected DJ decks (Denon StageLinQ / Pioneer Pro DJ Link / Traktor)
 * are always the single authoritative source of truth for BPM, beat clock, and
 * core track metadata (title, artist, album, key, genre, duration, artwork),
 * strictly prioritizing the live on-air deck over cued off-air decks and audio estimation.
 */

function normalizeDeckNumber(rawDeck) {
    if (rawDeck === 'B' || rawDeck === 'b') return 2;
    if (rawDeck === 'C' || rawDeck === 'c') return 3;
    if (rawDeck === 'D' || rawDeck === 'd') return 4;
    const n = parseInt(rawDeck, 10);
    return (Number.isFinite(n) && n >= 1 && n <= 4) ? n : 1;
}

function isValidBpm(val) {
    const n = Number(val);
    return Number.isFinite(n) && n > 40 && n < 300;
}

function isRealText(val) {
    if (typeof val !== 'string') return false;
    const trimmed = val.trim();
    return trimmed.length > 0 && trimmed !== '—' && trimmed !== 'No Track Loaded' && trimmed !== 'Live Track';
}

export function createDeckMetadataPriorityManager() {
    const decks = new Map(); // deckNum (1..4) -> authoritative hardware state
    let masterHardwareTempo = null;
    let masterHardwareTempoAt = 0;

    function getOrCreate(deckNum) {
        const d = normalizeDeckNumber(deckNum);
        let state = decks.get(d);
        if (!state) {
            state = {
                deck: d,
                liveBpm: null,
                liveBpmAt: 0,
                bpm: null,
                trackBpm: null,
                play: false,
                fader: undefined,
                master: false,
                title: '',
                artist: '',
                album: '',
                key: '',
                genre: '',
                duration: 0,
                artworkUrl: '',
                isHardware: false,
                updatedAt: 0
            };
            decks.set(d, state);
        }
        return state;
    }

    function resolveDeckBpm(state) {
        if (!state) return null;
        if (isValidBpm(state.liveBpm)) return Number(state.liveBpm);
        if (isValidBpm(state.bpm)) return Number(state.bpm);
        if (isValidBpm(state.trackBpm)) return Number(state.trackBpm);
        return null;
    }

    function isDeckOnAir(state) {
        if (!state) return false;
        if (state.fader === undefined || state.fader === null) return Boolean(state.play);
        return Number(state.fader) > 0.05;
    }

    function ingestDeckData(rawDeck, data = {}) {
        if (!data || typeof data !== 'object') return null;
        const deckNum = normalizeDeckNumber(rawDeck !== undefined ? rawDeck : data.deck);
        const state = getOrCreate(deckNum);
        const now = Date.now();

        if (data.unloaded) {
            state.title = '';
            state.artist = '';
            state.album = '';
            state.key = '';
            state.genre = '';
            state.duration = 0;
            state.artworkUrl = '';
            state.liveBpm = null;
            state.bpm = null;
            state.trackBpm = null;
            state.play = false;
            state.updatedAt = now;
            return state;
        }

        if (data.isHardware) state.isHardware = true;
        if (data.play !== undefined) state.play = Boolean(data.play);
        if (data.fader !== undefined && Number.isFinite(Number(data.fader))) {
            state.fader = Math.max(0, Math.min(1, Number(data.fader)));
        } else if (data.externalMixerVolume !== undefined && Number.isFinite(Number(data.externalMixerVolume))) {
            const rawVol = Number(data.externalMixerVolume);
            state.fader = Math.max(0, Math.min(1, rawVol > 1.5 ? rawVol / 100 : rawVol));
        }
        if (data.master !== undefined) state.master = Boolean(data.master);

        if (isValidBpm(data.masterTempo)) {
            masterHardwareTempo = Number(data.masterTempo);
            masterHardwareTempoAt = now;
        }

        if (isValidBpm(data.liveBpm)) {
            state.liveBpm = Number(data.liveBpm);
            state.liveBpmAt = now;
            state.bpm = state.liveBpm;
        } else if (isValidBpm(data.bpm)) {
            // Only let a generic bpm field overwrite a fresh liveBpm if it is marked live or liveBpm is stale (>2s)
            if (data.isLiveBpm || !state.liveBpm || (now - state.liveBpmAt > 2000)) {
                state.bpm = Number(data.bpm);
                if (data.isLiveBpm) {
                    state.liveBpm = Number(data.bpm);
                    state.liveBpmAt = now;
                }
            }
        }
        if (isValidBpm(data.trackBpm)) {
            state.trackBpm = Number(data.trackBpm);
            if (!isValidBpm(state.bpm)) state.bpm = state.trackBpm;
        }

        if (isRealText(data.title)) state.title = data.title.trim();
        if (isRealText(data.artist)) state.artist = data.artist.trim();
        if (isRealText(data.album)) state.album = data.album.trim();
        if (isRealText(data.key)) state.key = data.key.trim();
        if (isRealText(data.genre)) state.genre = data.genre.trim();
        if (Number.isFinite(Number(data.duration)) && Number(data.duration) > 0) {
            state.duration = Number(data.duration);
        }
        const art = data.artworkUrl || data.coverart;
        if (typeof art === 'string' && art.trim()) {
            state.artworkUrl = art.trim();
        }

        state.updatedAt = now;
        return state;
    }

    function ingestSnapshot(deckList = []) {
        if (!Array.isArray(deckList)) return;
        deckList.forEach(d => {
            if (d) ingestDeckData(d.deck, d);
        });
    }

    function selectPrimaryDeck(vfxPrimaryDeck = null) {
        const all = Array.from(decks.values());
        if (all.length === 0) return vfxPrimaryDeck ? normalizeDeckNumber(vfxPrimaryDeck) : 1;

        const prefDeck = vfxPrimaryDeck ? normalizeDeckNumber(vfxPrimaryDeck) : null;

        // 1. Playing AND on-air (fader > 0.05, or fader unknown while playing)
        const playingOnAir = all.filter(d => d.play && (d.fader === undefined || d.fader > 0.05));
        if (playingOnAir.length > 0) {
            playingOnAir.sort((a, b) => {
                const fDiff = (b.fader ?? 0.5) - (a.fader ?? 0.5);
                if (Math.abs(fDiff) > 0.05) return fDiff;
                if (a.master !== b.master) return a.master ? -1 : 1;
                if (prefDeck && (a.deck === prefDeck) !== (b.deck === prefDeck)) return a.deck === prefDeck ? -1 : 1;
                return (b.updatedAt || 0) - (a.updatedAt || 0);
            });
            return playingOnAir[0].deck;
        }

        // 2. Fader explicitly raised on-air (> 0.05) with loaded track or valid BPM
        const faderUp = all.filter(d => d.fader !== undefined && d.fader > 0.05 && (isRealText(d.title) || resolveDeckBpm(d)));
        if (faderUp.length > 0) {
            faderUp.sort((a, b) => (b.fader - a.fader) || ((b.updatedAt || 0) - (a.updatedAt || 0)));
            return faderUp[0].deck;
        }

        // 3. Any playing deck
        const playing = all.filter(d => d.play);
        if (playing.length > 0) {
            playing.sort((a, b) => {
                if (a.master !== b.master) return a.master ? -1 : 1;
                return (b.updatedAt || 0) - (a.updatedAt || 0);
            });
            return playing[0].deck;
        }

        // 4. Preferred VFX primary deck if it has metadata/BPM
        if (prefDeck) {
            const prefState = decks.get(prefDeck);
            if (prefState && (isRealText(prefState.title) || resolveDeckBpm(prefState))) {
                return prefDeck;
            }
        }

        // 5. Most recently updated deck with valid BPM or title
        const withInfo = all.filter(d => isRealText(d.title) || resolveDeckBpm(d));
        if (withInfo.length > 0) {
            withInfo.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
            return withInfo[0].deck;
        }

        return prefDeck || all[0].deck;
    }

    function shouldDeckDriveMaster(rawDeck, vfxPrimaryDeck = null) {
        const deckNum = normalizeDeckNumber(rawDeck);
        const primaryDeck = selectPrimaryDeck(vfxPrimaryDeck);
        if (deckNum === primaryDeck) return true;

        const targetState = decks.get(deckNum);
        const primaryState = decks.get(primaryDeck);

        // Never let a cued off-air deck (fader <= 0.05) override an active on-air primary deck
        if (primaryState && isDeckOnAir(primaryState)) {
            if (!targetState || (targetState.fader !== undefined && targetState.fader <= 0.05)) {
                return false;
            }
        }
        return false;
    }

    function getDeckState(rawDeck) {
        return decks.get(normalizeDeckNumber(rawDeck)) || null;
    }

    function getPrimaryMasterSnapshot(vfxPrimaryDeck = null) {
        const primaryDeck = selectPrimaryDeck(vfxPrimaryDeck);
        const state = decks.get(primaryDeck);
        const deckBpm = resolveDeckBpm(state);
        const effectiveBpm = deckBpm || (isValidBpm(masterHardwareTempo) ? masterHardwareTempo : null);

        if (!state) {
            return effectiveBpm ? { deck: primaryDeck, bpm: effectiveBpm } : null;
        }

        return {
            deck: primaryDeck,
            bpm: effectiveBpm,
            liveBpm: isValidBpm(state.liveBpm) ? state.liveBpm : effectiveBpm,
            title: state.title,
            artist: state.artist,
            album: state.album,
            key: state.key,
            genre: state.genre,
            duration: state.duration,
            artworkUrl: state.artworkUrl,
            play: state.play,
            fader: state.fader,
            master: state.master,
            isHardware: state.isHardware
        };
    }

    function reset() {
        decks.clear();
        masterHardwareTempo = null;
        masterHardwareTempoAt = 0;
    }

    return {
        normalizeDeckNumber,
        isValidBpm,
        ingestDeckData,
        ingestSnapshot,
        selectPrimaryDeck,
        shouldDeckDriveMaster,
        getDeckState,
        getPrimaryMasterSnapshot,
        resolveDeckBpm,
        reset
    };
}
