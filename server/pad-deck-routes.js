import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CONFIG_PATH = path.join(__dirname, 'pad-deck-config.json');
const TOUCH_UI_PATH = path.join(__dirname, 'pad-deck-ui.html');

export function createDefaultPadDeckConfig() {
    return {
        version: 1,
        updatedAt: Date.now(),
        banks: [
            {
                id: 1,
                key: 'scenes',
                name: 'VFX SCENES',
                icon: '✨',
                color: '#00ffcc',
                pads: [
                    { slot: 1,  type: 'scene', value: 0,  label: 'Studio EQ',       icon: '📊', color: '#00ffcc' },
                    { slot: 2,  type: 'scene', value: 1,  label: 'Circular Spec',   icon: '🎯', color: '#00e5ff' },
                    { slot: 3,  type: 'scene', value: 2,  label: 'Fluid Wave',      icon: '🌊', color: '#00aaff' },
                    { slot: 4,  type: 'scene', value: 3,  label: 'Hellfire Wave',   icon: '🔥', color: '#ff5500' },
                    { slot: 5,  type: 'scene', value: 4,  label: 'Disco Ball',      icon: '🪩', color: '#ff00cc' },
                    { slot: 6,  type: 'scene', value: 5,  label: 'Dual Lasers',     icon: '⚡', color: '#00ff88' },
                    { slot: 7,  type: 'scene', value: 6,  label: 'Saber Beams',     icon: '💥', color: '#ff0055' },
                    { slot: 8,  type: 'scene', value: 7,  label: 'Strobe Rings',    icon: '💫', color: '#aa66ff' },
                    { slot: 9,  type: 'scene', value: 8,  label: 'Synthwave Grid',  icon: '🌅', color: '#ff00aa' },
                    { slot: 10, type: 'scene', value: 9,  label: 'Synthwave Sun',   icon: '🌄', color: '#ff8800' },
                    { slot: 11, type: 'scene', value: 10, label: 'Matrix Rain',     icon: '💻', color: '#00ff44' },
                    { slot: 12, type: 'scene', value: 11, label: 'Retro Arcade',    icon: '👾', color: '#ffaa00' },
                    { slot: 13, type: 'scene', value: 12, label: 'Warp Starfield',  icon: '🚀', color: '#44aaff' },
                    { slot: 14, type: 'scene', value: 13, label: 'Spiral Galaxy',   icon: '🌌', color: '#9955ff' },
                    { slot: 15, type: 'scene', value: 16, label: 'Godrays',         icon: '🔦', color: '#ffcc33' },
                    { slot: 16, type: 'scene', value: 23, label: 'Retro VHS Text',  icon: '📺', color: '#ff3399' }
                ]
            },
            {
                id: 2,
                key: 'videos',
                name: 'VIDEO SCENES',
                icon: '🎬',
                color: '#00aaff',
                pads: [
                    { slot: 1,  type: 'video', bankIdx: 0, vidIdx: 0,  label: 'Video Clip 01', icon: '🎬', color: '#00aaff' },
                    { slot: 2,  type: 'video', bankIdx: 0, vidIdx: 1,  label: 'Video Clip 02', icon: '🎬', color: '#00aaff' },
                    { slot: 3,  type: 'video', bankIdx: 0, vidIdx: 2,  label: 'Video Clip 03', icon: '🎬', color: '#00aaff' },
                    { slot: 4,  type: 'video', bankIdx: 0, vidIdx: 3,  label: 'Video Clip 04', icon: '🎬', color: '#00aaff' },
                    { slot: 5,  type: 'video', bankIdx: 0, vidIdx: 4,  label: 'Video Clip 05', icon: '🎬', color: '#00ccff' },
                    { slot: 6,  type: 'video', bankIdx: 0, vidIdx: 5,  label: 'Video Clip 06', icon: '🎬', color: '#00ccff' },
                    { slot: 7,  type: 'video', bankIdx: 0, vidIdx: 6,  label: 'Video Clip 07', icon: '🎬', color: '#00ccff' },
                    { slot: 8,  type: 'video', bankIdx: 0, vidIdx: 7,  label: 'Video Clip 08', icon: '🎬', color: '#00ccff' },
                    { slot: 9,  type: 'video', bankIdx: 0, vidIdx: 8,  label: 'Video Clip 09', icon: '🎞️', color: '#6688ff' },
                    { slot: 10, type: 'video', bankIdx: 0, vidIdx: 9,  label: 'Video Clip 10', icon: '🎞️', color: '#6688ff' },
                    { slot: 11, type: 'video', bankIdx: 0, vidIdx: 10, label: 'Video Clip 11', icon: '🎞️', color: '#6688ff' },
                    { slot: 12, type: 'video', bankIdx: 0, vidIdx: 11, label: 'Video Clip 12', icon: '🎞️', color: '#6688ff' },
                    { slot: 13, type: 'scene', value: 22,             label: 'Cinema ON',     icon: '📺', color: '#00ff88' },
                    { slot: 14, type: 'action', action: 'video_prev',  label: 'Prev Video',    icon: '⏮️', color: '#ffaa00' },
                    { slot: 15, type: 'action', action: 'video_next',  label: 'Next Video',    icon: '⏭️', color: '#ffaa00' },
                    { slot: 16, type: 'action', action: 'video_pause', label: 'Play / Pause',  icon: '⏯️', color: '#ff007f' }
                ]
            },
            {
                id: 3,
                key: 'logo',
                name: 'DJ LOGO',
                icon: '🎧',
                color: '#ff00aa',
                pads: [
                    { slot: 1,  type: 'action', action: 'logo_toggle',      label: 'DJ Logo ON/OFF', icon: '🎧', color: '#ff00aa' },
                    { slot: 2,  type: 'action', action: 'logo_pop',         label: 'Pop Logo Now',   icon: '⚡', color: '#00ccff' },
                    { slot: 3,  type: 'action', action: 'logo_pop_off',     label: 'Dismiss Logo',   icon: '⏹️', color: '#ff5577' },
                    { slot: 4,  type: 'action', action: 'station_toggle',   label: 'Station Logo',   icon: '📡', color: '#aa66ff' },
                    { slot: 5,  type: 'action', action: 'logo_spin', value: 'off',      label: 'Spin: Static',  icon: '⏸️', color: '#8899bb' },
                    { slot: 6,  type: 'action', action: 'logo_spin', value: 'center',   label: 'Center Spin',   icon: '🔄', color: '#00ffcc' },
                    { slot: 7,  type: 'action', action: 'logo_spin', value: 'orbit',    label: '3D Orbit',      icon: '🪐', color: '#00aaff' },
                    { slot: 8,  type: 'action', action: 'logo_spin', value: 'freeroam', label: 'Free Roam',     icon: '🦋', color: '#ffaa00' },
                    { slot: 9,  type: 'action', action: 'logo_pos',  value: 'center',       label: 'Pos: Center',   icon: '⏺️', color: '#00ffcc' },
                    { slot: 10, type: 'action', action: 'logo_pos',  value: 'top',          label: 'Pos: Top',      icon: '⬆️', color: '#00e5ff' },
                    { slot: 11, type: 'action', action: 'logo_pos',  value: 'top-right',    label: 'Pos: Top-R',    icon: '↗️', color: '#00e5ff' },
                    { slot: 12, type: 'action', action: 'logo_pos',  value: 'bottom-right', label: 'Pos: Bot-R',    icon: '↘️', color: '#00e5ff' },
                    { slot: 13, type: 'action', action: 'logo_mode', value: 'hologram',     label: '3D Front',      icon: '✨', color: '#ff66cc' },
                    { slot: 14, type: 'action', action: 'logo_mode', value: 'overlay',      label: 'Watermark',     icon: '💧', color: '#66aaff' },
                    { slot: 15, type: 'action', action: 'logo_scale_step', value: -0.15,    label: 'Logo Size -',   icon: '➖', color: '#ffaa00' },
                    { slot: 16, type: 'action', action: 'logo_scale_step', value: 0.15,     label: 'Logo Size +',   icon: '➕', color: '#00ff88' }
                ]
            },
            {
                id: 4,
                key: 'lighting',
                name: 'LIGHTING',
                icon: '💡',
                color: '#ffaa00',
                pads: [
                    { slot: 1,  type: 'action', action: 'hue_sync_toggle',       label: 'Hue Sync',       icon: '⚡', color: '#00ffcc' },
                    { slot: 2,  type: 'action', action: 'hue_power_toggle',      label: 'Room Lights',    icon: '💡', color: '#ffaa00' },
                    { slot: 3,  type: 'action', action: 'hue_reset_white',       label: '70% Warm White', icon: '☀️', color: '#ffe088' },
                    { slot: 4,  type: 'action', action: 'hue_kick_strobe_toggle',label: 'Kick Strobe',    icon: '🥁', color: '#ff66aa' },
                    { slot: 5,  type: 'action', action: 'hue_mode', value: 'screen_colors', label: 'Screen Colors', icon: '🖥️', color: '#00e5ff' },
                    { slot: 6,  type: 'action', action: 'hue_mode', value: 'scene_sync',    label: 'Scene Sync',    icon: '🪩', color: '#ff00cc' },
                    { slot: 7,  type: 'action', action: 'hue_mode', value: 'bass_flash',    label: 'Bass Drop',     icon: '🔊', color: '#ff5500' },
                    { slot: 8,  type: 'action', action: 'hue_mode', value: 'rainbow_cycle', label: 'Rainbow Cycle', icon: '🌈', color: '#aa66ff' },
                    { slot: 9,  type: 'action', action: 'hue_mode', value: 'strobe_only',   label: 'Hue Strobe',    icon: '🚨', color: '#ff2255' },
                    { slot: 10, type: 'action', action: 'hue_test_strobe',                  label: 'Room Flash',    icon: '⚡', color: '#ff66aa' },
                    { slot: 11, type: 'action', action: 'vfx_strobe',                       label: 'VFX Strobe',    icon: '💥', color: '#ffffff' },
                    { slot: 12, type: 'action', action: 'vfx_autovj_toggle',                label: 'Auto-VJ',       icon: '🤖', color: '#00ff88' },
                    { slot: 13, type: 'action', action: 'dmx_toggle',                       label: 'DMX Output',    icon: '🎛️', color: '#bb88ff' },
                    { slot: 14, type: 'action', action: 'dmx_blackout',                     label: 'DMX Blackout',  icon: '⚫', color: '#ff3355' },
                    { slot: 15, type: 'action', action: 'dmx_blinder',                      label: 'DMX Blinder',   icon: '🔆', color: '#ffd280' },
                    { slot: 16, type: 'action', action: 'vfx_reset_macros',                 label: 'Reset Macros',  icon: '↺',  color: '#8899bb' }
                ]
            }
        ]
    };
}

function getLocalLanIp() {
    try {
        const nets = os.networkInterfaces();
        const candidates = [];
        for (const [name, list] of Object.entries(nets)) {
            if (!Array.isArray(list)) continue;
            for (const info of list) {
                if (info && info.family === 'IPv4' && !info.internal && info.address) {
                    // Prefer standard private LAN addresses (192.168.x.x, 10.x.x.x, 172.16-31.x.x)
                    const isPrivate =
                        info.address.startsWith('192.168.') ||
                        info.address.startsWith('10.') ||
                        /^172\.(1[6-9]|2\d|3[01])\./.test(info.address);
                    if (isPrivate) {
                        const priority = name.startsWith('en0') ? 1 : name.startsWith('en') ? 2 : 3;
                        candidates.push({ address: info.address, priority });
                    }
                }
            }
        }
        candidates.sort((a, b) => a.priority - b.priority);
        if (candidates.length > 0) return candidates[0].address;
    } catch (_) {}
    return 'localhost';
}

function sanitizeConfig(raw) {
    const def = createDefaultPadDeckConfig();
    if (!raw || !Array.isArray(raw.banks) || raw.banks.length === 0) return def;
    const banks = [];
    for (let i = 0; i < 4; i++) {
        const srcBank = raw.banks[i] || def.banks[i];
        const defBank = def.banks[i];
        const pads = [];
        for (let s = 0; s < 16; s++) {
            const srcPad = Array.isArray(srcBank.pads) ? srcBank.pads[s] : null;
            const defPad = defBank.pads[s];
            pads.push(srcPad && typeof srcPad === 'object' ? { ...srcPad, slot: s + 1 } : { ...defPad, slot: s + 1 });
        }
        banks.push({
            id: i + 1,
            key: srcBank.key || defBank.key,
            name: String(srcBank.name || defBank.name).slice(0, 24),
            icon: srcBank.icon || defBank.icon,
            color: srcBank.color || defBank.color,
            pads
        });
    }
    return {
        version: 1,
        updatedAt: Date.now(),
        banks
    };
}

export function createPadDeckService({ port = 8080, broadcast, relayToOthers, getLiveBridgeMeta }) {
    let config = loadConfig();
    let activeBank = 1;
    let liveState = {
        fx: 0,
        fxName: '3D Studio EQ',
        videoTitle: '',
        videoBankIdx: 0,
        videoIdx: 0,
        logoVisible: true,
        logoSpin: 'off',
        logoPos: 'center',
        logoMode: 'hologram',
        stationVisible: false,
        flyerVisible: false,
        hueSync: false,
        huePower: false,
        hueMode: 'screen_colors',
        hueKickStrobe: false,
        dmxActive: false,
        dmxBlackout: false,
        autoVj: false,
        bpm: 0,
        trackTitle: '',
        trackArtist: ''
    };

    function loadConfig() {
        try {
            if (fs.existsSync(CONFIG_PATH)) {
                const parsed = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
                return sanitizeConfig(parsed);
            }
        } catch (err) {
            console.warn('[PadDeck] Could not load saved pad-deck-config.json, using defaults:', err.message);
        }
        return createDefaultPadDeckConfig();
    }

    function saveConfig(nextCfg) {
        config = sanitizeConfig(nextCfg);
        try {
            fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf8');
        } catch (err) {
            console.warn('[PadDeck] Failed to persist pad-deck-config.json:', err.message);
        }
        broadcast({ type: 'pad_deck_config', config, activeBank });
        return config;
    }

    function getStatusPayload() {
        const lanIp = getLocalLanIp();
        const bridgeMeta = typeof getLiveBridgeMeta === 'function' ? getLiveBridgeMeta() : {};
        return {
            ok: true,
            lanIp,
            port,
            padUrl: `http://${lanIp}:${port}/pad`,
            apiBase: `http://${lanIp}:${port}/api/vfx`,
            activeBank,
            liveState: {
                ...liveState,
                ...(bridgeMeta.bpm ? { bpm: bridgeMeta.bpm } : {}),
                ...(bridgeMeta.trackTitle ? { trackTitle: bridgeMeta.trackTitle } : {}),
                ...(bridgeMeta.trackArtist ? { trackArtist: bridgeMeta.trackArtist } : {})
            },
            config
        };
    }

    function triggerPad(bankNum, slotNum) {
        const bIdx = Math.max(1, Math.min(4, parseInt(bankNum, 10) || activeBank)) - 1;
        const sIdx = Math.max(1, Math.min(16, parseInt(slotNum, 10) || 1)) - 1;
        const bank = config.banks[bIdx];
        const pad = bank?.pads?.[sIdx];
        if (!pad) return { ok: false, error: 'Pad not found' };
        broadcast({
            type: 'pad_deck_trigger',
            bank: bIdx + 1,
            slot: sIdx + 1,
            pad
        });
        return { ok: true, bank: bIdx + 1, slot: sIdx + 1, pad };
    }

    function triggerDirectAction(padPayload) {
        broadcast({
            type: 'pad_deck_trigger',
            bank: activeBank,
            slot: 0,
            pad: padPayload
        });
        return { ok: true, pad: padPayload };
    }

    function setCorsHeaders(res, contentType = 'application/json') {
        res.writeHead(200, {
            'Content-Type': contentType,
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type',
            'Cache-Control': 'no-store'
        });
    }

    function readJsonBody(req) {
        return new Promise((resolve, reject) => {
            let body = '';
            req.on('data', (chunk) => {
                body += chunk;
                if (body.length > 512 * 1024) {
                    reject(new Error('Payload too large'));
                }
            });
            req.on('end', () => {
                try {
                    resolve(body ? JSON.parse(body) : {});
                } catch (e) {
                    reject(e);
                }
            });
            req.on('error', reject);
        });
    }

    async function handleHttpRequest(req, res, reqUrl) {
        const pathname = reqUrl.pathname;

        // CORS preflight for /api/vfx/*
        if (req.method === 'OPTIONS' && pathname.startsWith('/api/vfx')) {
            res.writeHead(204, {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type'
            });
            res.end();
            return true;
        }

        // Serve standalone iPad / Mobile Touch Deck HTML page
        if (pathname === '/pad' || pathname === '/pad/' || pathname === '/touchpad' || pathname === '/touchpad/') {
            try {
                const html = fs.readFileSync(TOUCH_UI_PATH, 'utf8');
                res.writeHead(200, {
                    'Content-Type': 'text/html; charset=utf-8',
                    'Cache-Control': 'no-store'
                });
                res.end(html);
            } catch (err) {
                res.writeHead(500, { 'Content-Type': 'text/plain' });
                res.end('Pad Deck UI missing: ' + err.message);
            }
            return true;
        }

        // GET / POST /api/vfx/pads — fetch or save full 4x16 pad config
        if (pathname === '/api/vfx/pads') {
            if (req.method === 'POST' || req.method === 'PUT') {
                try {
                    const body = await readJsonBody(req);
                    const saved = saveConfig(body.config || body);
                    setCorsHeaders(res);
                    res.end(JSON.stringify({ ok: true, config: saved }));
                } catch (err) {
                    res.writeHead(400, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
                    res.end(JSON.stringify({ ok: false, error: err.message }));
                }
                return true;
            }
            setCorsHeaders(res);
            res.end(JSON.stringify(getStatusPayload()));
            return true;
        }

        // GET /api/vfx/pads/reset — restore factory default 4x16 layout
        if (pathname === '/api/vfx/pads/reset') {
            const saved = saveConfig(createDefaultPadDeckConfig());
            setCorsHeaders(res);
            res.end(JSON.stringify({ ok: true, config: saved }));
            return true;
        }

        // GET /api/vfx/status — live status for Stream Deck / Bitfocus Companion
        if (pathname === '/api/vfx/status') {
            const payload = getStatusPayload();
            delete payload.config;
            setCorsHeaders(res);
            res.end(JSON.stringify(payload));
            return true;
        }

        // GET /api/vfx/bank/:bank (1..4, next, prev)
        const bankMatch = pathname.match(/^\/api\/vfx\/bank\/([^/]+)\/?$/);
        if (bankMatch) {
            const rawBank = bankMatch[1].toLowerCase();
            if (rawBank === 'next') {
                activeBank = (activeBank % 4) + 1;
            } else if (rawBank === 'prev') {
                activeBank = ((activeBank - 2 + 4) % 4) + 1;
            } else {
                const n = parseInt(rawBank, 10);
                if (n >= 1 && n <= 4) activeBank = n;
            }
            broadcast({ type: 'pad_deck_bank', activeBank });
            setCorsHeaders(res);
            res.end(JSON.stringify({ ok: true, activeBank, bankName: config.banks[activeBank - 1]?.name }));
            return true;
        }

        // GET /api/vfx/pad/:bank/:slot (1-indexed bank 1..4, slot 1..16)
        const padBankSlotMatch = pathname.match(/^\/api\/vfx\/pad\/(\d+)\/(\d+)\/?$/);
        if (padBankSlotMatch) {
            const result = triggerPad(padBankSlotMatch[1], padBankSlotMatch[2]);
            setCorsHeaders(res);
            res.end(JSON.stringify(result));
            return true;
        }

        // GET /api/vfx/pad/:slot (1-indexed slot 1..16 on activeBank)
        const padSlotMatch = pathname.match(/^\/api\/vfx\/pad\/(\d+)\/?$/);
        if (padSlotMatch) {
            const result = triggerPad(activeBank, padSlotMatch[1]);
            setCorsHeaders(res);
            res.end(JSON.stringify(result));
            return true;
        }

        // GET /api/vfx/scene/:id (1-indexed 1..25 by default, or ?zero=1 for 0-indexed)
        const sceneMatch = pathname.match(/^\/api\/vfx\/scene\/([^/]+)\/?$/);
        if (sceneMatch) {
            const rawId = sceneMatch[1].toLowerCase();
            let result;
            if (rawId === 'next') {
                result = triggerDirectAction({ type: 'action', action: 'scene_next', label: 'Next Scene' });
            } else if (rawId === 'prev') {
                result = triggerDirectAction({ type: 'action', action: 'scene_prev', label: 'Prev Scene' });
            } else {
                const parsed = parseInt(rawId, 10);
                const zeroIndexed = reqUrl.searchParams.get('zero') === '1' ? parsed : Math.max(0, parsed - 1);
                result = triggerDirectAction({ type: 'scene', value: zeroIndexed, label: `Scene ${zeroIndexed + 1}` });
            }
            setCorsHeaders(res);
            res.end(JSON.stringify(result));
            return true;
        }

        // GET /api/vfx/video?bank=0&index=0 or ?name=...
        if (pathname === '/api/vfx/video') {
            const bankIdx = parseInt(reqUrl.searchParams.get('bank') || '0', 10) || 0;
            const vidIdx = parseInt(reqUrl.searchParams.get('index') || '0', 10) || 0;
            const name = reqUrl.searchParams.get('name') || '';
            const result = triggerDirectAction({
                type: 'video',
                bankIdx,
                vidIdx,
                title: name,
                label: name || `Video ${vidIdx + 1}`
            });
            setCorsHeaders(res);
            res.end(JSON.stringify(result));
            return true;
        }

        // GET /api/vfx/action/:action?value=... (or /api/vfx/macro/:action)
        const actionMatch = pathname.match(/^\/api\/vfx\/(?:action|macro)\/([^/]+)\/?$/);
        if (actionMatch) {
            const action = decodeURIComponent(actionMatch[1]);
            const value = reqUrl.searchParams.get('value');
            const result = triggerDirectAction({
                type: 'action',
                action,
                value: value !== null ? value : undefined,
                label: action
            });
            setCorsHeaders(res);
            res.end(JSON.stringify(result));
            return true;
        }

        return false;
    }

    function handleWsConnect(ws) {
        try {
            ws.send(JSON.stringify({
                type: 'pad_deck_init',
                ...getStatusPayload()
            }));
        } catch (_) {}
    }

    function handleWsMessage(ws, msg) {
        if (!msg || !msg.type) return false;
        if (msg.type === 'pad_deck_get') {
            handleWsConnect(ws);
            return true;
        }
        if (msg.type === 'pad_deck_save' && msg.config) {
            saveConfig(msg.config);
            return true;
        }
        if (msg.type === 'pad_deck_trigger') {
            if (msg.pad && typeof msg.pad === 'object') {
                broadcast({
                    type: 'pad_deck_trigger',
                    bank: msg.bank || activeBank,
                    slot: msg.slot || 0,
                    pad: msg.pad
                });
            } else if (msg.bank && msg.slot) {
                triggerPad(msg.bank, msg.slot);
            }
            return true;
        }
        if (msg.type === 'pad_live_state' && msg.state && typeof msg.state === 'object') {
            liveState = { ...liveState, ...msg.state };
            relayToOthers(ws, { type: 'pad_live_state', state: liveState });
            return true;
        }
        return false;
    }

    return {
        handleHttpRequest,
        handleWsConnect,
        handleWsMessage,
        getStatusPayload,
        triggerPad
    };
}
