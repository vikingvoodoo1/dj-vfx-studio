/**
 * DJ VFX Studio — 4-Bank × 16-Pad Touch Deck & Stream Deck Manager
 * Powers:
 *  1) Live execution of Pad actions (Bank 1 VFX Scenes, Bank 2 Video Scenes, Bank 3 DJ Logo, Bank 4 Lighting)
 *  2) Real-time WebSocket tally sync to the iPad Touch Deck (/pad) and Stream Deck REST API (/api/vfx/*)
 *  3) Studio Console 4x16 Pad Configurator UI (#setup-content-paddeck)
 *  4) Per-Scene (Bank 1) & Per-Video (Bank 2) Favourite Pad Pickers inside ⚙️ Config Cog modals
 */

const STORAGE_KEY = 'dj_vfx_pad_deck_config_v1';

export const PAD_ACTION_CATALOG = [
    // Bank 3 — DJ Logo & Branding
    { group: '🎧 DJ Logo & Branding', action: 'logo_toggle',      label: 'DJ Logo ON/OFF',      icon: '🎧', color: '#ff00aa' },
    { group: '🎧 DJ Logo & Branding', action: 'logo_pop',         label: 'Pop Logo Now',        icon: '⚡', color: '#00ccff' },
    { group: '🎧 DJ Logo & Branding', action: 'logo_pop_off',     label: 'Dismiss Logo',        icon: '⏹️', color: '#ff5577' },
    { group: '🎧 DJ Logo & Branding', action: 'logo_spin',        value: 'off',      label: 'Spin: Static',   icon: '⏸️', color: '#8899bb' },
    { group: '🎧 DJ Logo & Branding', action: 'logo_spin',        value: 'center',   label: 'Center Spin',    icon: '🔄', color: '#00ffcc' },
    { group: '🎧 DJ Logo & Branding', action: 'logo_spin',        value: 'orbit',    label: '3D Orbit',       icon: '🪐', color: '#00aaff' },
    { group: '🎧 DJ Logo & Branding', action: 'logo_spin',        value: 'freeroam', label: 'Free Roam',      icon: '🦋', color: '#ffaa00' },
    { group: '🎧 DJ Logo & Branding', action: 'logo_pos',         value: 'center',       label: 'Pos: Center',    icon: '⏺️', color: '#00ffcc' },
    { group: '🎧 DJ Logo & Branding', action: 'logo_pos',         value: 'top',          label: 'Pos: Top',       icon: '⬆️', color: '#00e5ff' },
    { group: '🎧 DJ Logo & Branding', action: 'logo_pos',         value: 'bottom',       label: 'Pos: Bottom',    icon: '⬇️', color: '#00e5ff' },
    { group: '🎧 DJ Logo & Branding', action: 'logo_pos',         value: 'top-left',     label: 'Pos: Top-L',     icon: '↖️', color: '#00e5ff' },
    { group: '🎧 DJ Logo & Branding', action: 'logo_pos',         value: 'top-right',    label: 'Pos: Top-R',     icon: '↗️', color: '#00e5ff' },
    { group: '🎧 DJ Logo & Branding', action: 'logo_pos',         value: 'bottom-left',  label: 'Pos: Bot-L',     icon: '↙️', color: '#00e5ff' },
    { group: '🎧 DJ Logo & Branding', action: 'logo_pos',         value: 'bottom-right', label: 'Pos: Bot-R',     icon: '↘️', color: '#00e5ff' },
    { group: '🎧 DJ Logo & Branding', action: 'logo_mode',        value: 'hologram',     label: '3D Front',       icon: '✨', color: '#ff66cc' },
    { group: '🎧 DJ Logo & Branding', action: 'logo_mode',        value: 'backdrop',     label: 'Backdrop Mode',  icon: '🖼️', color: '#aa66ff' },
    { group: '🎧 DJ Logo & Branding', action: 'logo_mode',        value: 'overlay',      label: 'Watermark Mode', icon: '💧', color: '#66aaff' },
    { group: '🎧 DJ Logo & Branding', action: 'logo_blend',       value: '0',            label: 'Crisp Cutout',   icon: '✂️', color: '#00ffcc' },
    { group: '🎧 DJ Logo & Branding', action: 'logo_blend',       value: '1',            label: 'Holo Glow',      icon: '🌟', color: '#ff00cc' },
    { group: '🎧 DJ Logo & Branding', action: 'logo_scale_step',  value: -0.15,          label: 'Logo Size -',    icon: '➖', color: '#ffaa00' },
    { group: '🎧 DJ Logo & Branding', action: 'logo_scale_step',  value: 0.15,           label: 'Logo Size +',    icon: '➕', color: '#00ff88' },
    { group: '🎧 DJ Logo & Branding', action: 'station_toggle',   label: 'Station Logo',        icon: '📡', color: '#aa66ff' },
    { group: '🎧 DJ Logo & Branding', action: 'guest_logo_toggle',label: 'Guest DJ Logo',       icon: '🎤', color: '#c084fc' },
    { group: '🎧 DJ Logo & Branding', action: 'flyer_toggle',     label: 'Event Flyer',         icon: '🖼️', color: '#ffaa00' },

    // Bank 4 — Lighting & Live FX
    { group: '💡 Lighting & Live FX', action: 'lighting_toggle',        label: 'Master Lights ON/OFF', icon: '💡', color: '#ffaa00' },
    { group: '💡 Lighting & Live FX', action: 'hue_sync_toggle',        label: 'Hue Sync ON/OFF', icon: '⚡', color: '#00ffcc' },
    { group: '💡 Lighting & Live FX', action: 'hue_power_toggle',       label: 'Room Lights',     icon: '💡', color: '#ffaa00' },
    { group: '💡 Lighting & Live FX', action: 'hue_reset_white',        label: '70% Warm White',  icon: '☀️', color: '#ffe088' },
    { group: '💡 Lighting & Live FX', action: 'hue_kick_strobe_toggle', label: 'Kick Strobe',     icon: '🥁', color: '#ff66aa' },
    { group: '💡 Lighting & Live FX', action: 'hue_mode', value: 'screen_colors', label: 'Screen Colors', icon: '🖥️', color: '#00e5ff' },
    { group: '💡 Lighting & Live FX', action: 'hue_mode', value: 'scene_sync',    label: 'Scene Sync',    icon: '🪩', color: '#ff00cc' },
    { group: '💡 Lighting & Live FX', action: 'hue_mode', value: 'bass_flash',    label: 'Bass Drop',     icon: '🔊', color: '#ff5500' },
    { group: '💡 Lighting & Live FX', action: 'hue_mode', value: 'rainbow_cycle', label: 'Rainbow Cycle', icon: '🌈', color: '#aa66ff' },
    { group: '💡 Lighting & Live FX', action: 'hue_mode', value: 'strobe_only',   label: 'Hue Strobe',    icon: '🚨', color: '#ff2255' },
    { group: '💡 Lighting & Live FX', action: 'hue_test_strobe',        label: 'Room Flash',      icon: '⚡', color: '#ff66aa' },
    { group: '💡 Lighting & Live FX', action: 'vfx_strobe',             label: 'VFX Strobe',      icon: '💥', color: '#ffffff' },
    { group: '💡 Lighting & Live FX', action: 'vfx_autovj_toggle',      label: 'Auto-VJ Toggle',  icon: '🤖', color: '#00ff88' },
    { group: '💡 Lighting & Live FX', action: 'dmx_toggle',             label: 'DMX Output',      icon: '🎛️', color: '#bb88ff' },
    { group: '💡 Lighting & Live FX', action: 'dmx_blackout',           label: 'DMX Blackout',    icon: '⚫', color: '#ff3355' },
    { group: '💡 Lighting & Live FX', action: 'dmx_blinder',            label: 'DMX Blinder',     icon: '🔆', color: '#ffd280' },
    { group: '💡 Lighting & Live FX', action: 'vfx_reset_macros',       label: 'Reset Macros',    icon: '↺',  color: '#8899bb' },

    // Scene & Video Navigation
    { group: '🎬 Transport & Navigation', action: 'scene_next',  label: 'Next Scene',   icon: '⏭️', color: '#00ffcc' },
    { group: '🎬 Transport & Navigation', action: 'scene_prev',  label: 'Prev Scene',   icon: '⏮️', color: '#00ccff' },
    { group: '🎬 Transport & Navigation', action: 'video_next',  label: 'Next Video',   icon: '⏭️', color: '#ffaa00' },
    { group: '🎬 Transport & Navigation', action: 'video_prev',  label: 'Prev Video',   icon: '⏮️', color: '#ffaa00' },
    { group: '🎬 Transport & Navigation', action: 'video_pause', label: 'Play / Pause', icon: '⏯️', color: '#ff007f' },

    // Bank 5 — Christmas & Seasonal
    { group: '🎄 Christmas & Seasonal', action: 'xmas_reset_snow', label: 'Reset Snow Layer', icon: '❄️', color: '#88ddff' },

    // Studio Console Window
    { group: '🎛️ Studio Console', action: 'open_console', label: 'Launch Console', icon: '🎛️', color: '#00e5ff' }
];

const PAD_COLOR_SWATCHES = ['#00ffcc', '#00aaff', '#ff00aa', '#ffaa00', '#00ff88', '#ff3355', '#aa66ff', '#ffe088', '#ffffff'];

function escHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function getBridgeHttpBase() {
    const host = window.location.hostname || 'localhost';
    return `http://${host}:8080`;
}

export function initPadDeckManager({
    vfx,
    sceneCatalog = [],
    selectFX,
    getVideoBanks,
    playVideoByBankAndIndex,
    sendBridgeMessage,
    broadcastFullVisualState,
    showToast,
    isMaster = true
}) {
    let config = null;
    let padUrl = `${getBridgeHttpBase()}/pad`;
    let apiBase = `${getBridgeHttpBase()}/api/vfx`;
    let selectedBankId = 1;
    let selectedSlotNum = 1;
    let lastLiveStateJson = '';
    let liveSyncTimer = null;
    const TAB_ID = `tab_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const MASTER_LEASE_KEY = 'dj_vfx_pad_master_lease';

    function claimMasterLease() {
        if (!isMaster) return;
        try {
            localStorage.setItem(MASTER_LEASE_KEY, JSON.stringify({ id: TAB_ID, ts: Date.now() }));
        } catch (_) {}
    }

    function isActivePadMaster() {
        if (!isMaster) return false;
        try {
            const raw = localStorage.getItem(MASTER_LEASE_KEY);
            if (!raw) {
                claimMasterLease();
                return true;
            }
            const parsed = JSON.parse(raw);
            if (parsed.id === TAB_ID) return true;
            // Take over if previous master tab hasn't renewed in 3.5s or if this tab is visible & focused
            if (!parsed.ts || (Date.now() - parsed.ts) > 3500) {
                claimMasterLease();
                return true;
            }
            return false;
        } catch (_) {
            return true;
        }
    }

    if (isMaster) {
        if (!document.hidden) claimMasterLease();
        window.addEventListener('focus', claimMasterLease);
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden) claimMasterLease();
        });
    }

    function getSceneMeta(sceneId) {
        return sceneCatalog.find(s => Number(s.id) === Number(sceneId)) || {
            id: Number(sceneId) || 0,
            name: `Scene ${Number(sceneId) + 1}`,
            icon: '✨'
        };
    }

    function getAllVideosFlat() {
        const banks = typeof getVideoBanks === 'function' ? (getVideoBanks() || []) : [];
        const out = [];
        banks.forEach((b, bIdx) => {
            if (!b || !Array.isArray(b.videos)) return;
            b.videos.forEach((v, vIdx) => {
                if (!v) return;
                out.push({
                    bankIdx: bIdx,
                    bankName: b.name || `Bank ${bIdx + 1}`,
                    vidIdx: vIdx,
                    title: v.title || `Video ${vIdx + 1}`,
                    url: v.url || ''
                });
            });
        });
        return out;
    }

    function loadLocalFallback() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) return JSON.parse(raw);
        } catch (_) {}
        return null;
    }

    function saveLocalFallback(cfg) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
        } catch (_) {}
    }

    async function fetchConfigFromBridge() {
        try {
            const res = await fetch(`${getBridgeHttpBase()}/api/vfx/pads`, {
                signal: AbortSignal.timeout(2500)
            });
            if (!res.ok) return;
            const data = await res.json();
            if (data && data.config) {
                config = data.config;
                if (data.padUrl) padUrl = data.padUrl;
                if (data.apiBase) apiBase = data.apiBase;
                saveLocalFallback(config);
                renderConfigurator();
            }
        } catch (_) {
            const local = loadLocalFallback();
            if (local && !config) {
                config = local;
                renderConfigurator();
            }
        }
    }

    async function saveConfig(nextCfg) {
        config = nextCfg;
        saveLocalFallback(config);
        renderConfigurator();
        try {
            await fetch(`${getBridgeHttpBase()}/api/vfx/pads`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ config })
            });
        } catch (_) {
            if (typeof sendBridgeMessage === 'function') {
                sendBridgeMessage({ type: 'pad_deck_save', config });
            }
        }
    }

    function clickEl(selector) {
        const el = document.querySelector(selector);
        if (el) {
            el.click();
            return true;
        }
        return false;
    }

    function executePadAction(pad) {
        if (!pad || pad.type === 'empty') return;

        if (pad.type === 'scene') {
            const fxId = parseInt(pad.value, 10);
            if (!Number.isNaN(fxId) && typeof selectFX === 'function') {
                selectFX(fxId, true);
                if (showToast) showToast(`📱 Pad → Scene ${String(fxId + 1).padStart(2, '0')}: ${pad.label || getSceneMeta(fxId).name}`);
            }
            scheduleLiveStatePush();
            return;
        }

        if (pad.type === 'video') {
            const allVids = getAllVideosFlat();
            let targetBank = Number(pad.bankIdx || 0);
            let targetIdx = Number(pad.vidIdx || 0);
            if (pad.url || pad.title) {
                const match = allVids.find(v =>
                    (pad.url && v.url === pad.url) ||
                    (pad.title && v.title.toLowerCase() === String(pad.title).toLowerCase())
                );
                if (match) {
                    targetBank = match.bankIdx;
                    targetIdx = match.vidIdx;
                }
            }
            if (typeof playVideoByBankAndIndex === 'function') {
                playVideoByBankAndIndex(targetBank, targetIdx);
                if (showToast) showToast(`📱 Pad → 🎬 ${pad.label || pad.title || ('Video #' + (targetIdx + 1))}`);
            } else if (typeof selectFX === 'function') {
                selectFX(22, true);
            }
            scheduleLiveStatePush();
            return;
        }

        if (pad.type === 'action') {
            const act = pad.action;
            const val = pad.value;
            switch (act) {
                case 'scene_next': {
                    const curr = vfx && typeof vfx.getCurrentFX === 'function' ? vfx.getCurrentFX() : 0;
                    if (typeof selectFX === 'function') selectFX(curr + 1, true);
                    break;
                }
                case 'scene_prev': {
                    const curr = vfx && typeof vfx.getCurrentFX === 'function' ? vfx.getCurrentFX() : 0;
                    if (typeof selectFX === 'function') selectFX(curr - 1, true);
                    break;
                }
                case 'video_next': {
                    if (window.videoPlaybackManager && typeof window.videoPlaybackManager.nextClip === 'function') {
                        window.videoPlaybackManager.nextClip();
                    } else {
                        clickEl('#btn-video-next');
                    }
                    break;
                }
                case 'video_prev':
                    clickEl('#btn-video-prev');
                    break;
                case 'video_pause':
                    clickEl('#btn-video-playpause');
                    break;

                // Bank 3 — DJ Logo & Branding
                case 'logo_toggle':
                    clickEl('#logo-badge');
                    break;
                case 'logo_pop':
                    clickEl('#btn-pop-logo-now');
                    break;
                case 'logo_pop_off':
                    clickEl('#btn-pop-off-logo-now');
                    break;
                case 'logo_spin':
                    clickEl(`#logo-spin-pills .mode-pill[data-spin="${val || 'off'}"]`);
                    break;
                case 'logo_pos':
                    clickEl(`#logo-pos-pills .mode-pill[data-pos="${val || 'center'}"]`);
                    break;
                case 'logo_mode':
                    clickEl(`#dj-mode-pills .mode-pill[data-mode="${val || 'hologram'}"]`);
                    break;
                case 'logo_blend':
                    clickEl(`#dj-blend-pills .mode-pill[data-blend="${val ?? '0'}"]`);
                    break;
                case 'logo_scale_step': {
                    const slider = document.getElementById('slider-logo-scale');
                    if (slider) {
                        const step = parseFloat(val) || 0.15;
                        const next = Math.max(parseFloat(slider.min) || 0.2, Math.min(parseFloat(slider.max) || 3.0, (parseFloat(slider.value) || 1.0) + step));
                        slider.value = next.toFixed(2);
                        slider.dispatchEvent(new Event('input', { bubbles: true }));
                    }
                    break;
                }
                case 'station_toggle':
                    clickEl('#station-logo-badge');
                    break;
                case 'station_pop':
                    clickEl('#btn-pop-station-now');
                    break;
                case 'station_pop_off':
                    clickEl('#btn-pop-off-station-now');
                    break;
                case 'station_spin':
                    clickEl(`#station-spin-pills .mode-pill[data-st-spin="${val || 'off'}"]`);
                    break;
                case 'station_pos':
                    clickEl(`#station-pos-pills .mode-pill[data-st-pos="${val || 'top-right'}"]`);
                    break;
                case 'station_mode':
                    clickEl(`#station-mode-pills .mode-pill[data-st-mode="${val || 'overlay'}"]`);
                    break;
                case 'station_scale_step': {
                    const slider = document.getElementById('slider-station-scale');
                    if (slider) {
                        const step = parseFloat(val) || 0.15;
                        const next = Math.max(parseFloat(slider.min) || 0.2, Math.min(parseFloat(slider.max) || 3.0, (parseFloat(slider.value) || 0.85) + step));
                        slider.value = next.toFixed(2);
                        slider.dispatchEvent(new Event('input', { bubbles: true }));
                    }
                    break;
                }
                case 'guest_logo_toggle':
                    clickEl('#guest-logo-badge');
                    break;
                case 'guest_pop':
                    clickEl('#btn-pop-guest-now');
                    break;
                case 'guest_pop_off':
                    clickEl('#btn-pop-off-guest-now');
                    break;
                case 'guest_follow_toggle':
                    clickEl('#btn-guest-follow-dj');
                    break;
                case 'guest_spin':
                    clickEl(`#guest-spin-pills .mode-pill[data-guest-spin="${val || 'off'}"]`);
                    break;
                case 'guest_pos':
                    clickEl(`#guest-pos-pills .mode-pill[data-guest-pos="${val || 'bottom'}"]`);
                    break;
                case 'guest_mode':
                    clickEl(`#guest-mode-pills .mode-pill[data-guest-mode="${val || 'hologram'}"]`);
                    break;
                case 'guest_scale_step': {
                    const slider = document.getElementById('slider-guest-scale');
                    if (slider) {
                        const step = parseFloat(val) || 0.08;
                        const next = Math.max(parseFloat(slider.min) || 0.2, Math.min(parseFloat(slider.max) || 2.5, (parseFloat(slider.value) || 0.58) + step));
                        slider.value = next.toFixed(2);
                        slider.dispatchEvent(new Event('input', { bubbles: true }));
                    }
                    break;
                }
                case 'flyer_toggle':
                    clickEl('#flyer-badge');
                    break;
                case 'flyer_pop':
                    clickEl('#btn-pop-flyer-now');
                    break;
                case 'flyer_pop_off':
                    clickEl('#btn-pop-off-flyer-now');
                    break;
                case 'flyer_spin':
                    clickEl(`#flyer-spin-pills .mode-pill[data-fl-spin="${val || 'off'}"]`);
                    break;
                case 'flyer_pos':
                    clickEl(`#flyer-pos-pills .mode-pill[data-fl-pos="${val || 'bottom-right'}"]`);
                    break;
                case 'flyer_mode':
                    clickEl(`#flyer-mode-pills .mode-pill[data-fl-mode="${val || 'overlay'}"]`);
                    break;
                case 'flyer_scale_step': {
                    const slider = document.getElementById('slider-flyer-scale');
                    if (slider) {
                        const step = parseFloat(val) || 0.15;
                        const next = Math.max(parseFloat(slider.min) || 0.2, Math.min(parseFloat(slider.max) || 3.0, (parseFloat(slider.value) || 1.0) + step));
                        slider.value = next.toFixed(2);
                        slider.dispatchEvent(new Event('input', { bubbles: true }));
                    }
                    break;
                }

                // Bank 4 — Lighting & Live FX
                case 'lighting_toggle':
                    clickEl('#btn-master-lighting-toggle');
                    break;
                case 'lighting_on':
                    if (typeof window.setMasterLightingEnabled === 'function') window.setMasterLightingEnabled(true);
                    break;
                case 'lighting_off':
                    if (typeof window.setMasterLightingEnabled === 'function') window.setMasterLightingEnabled(false);
                    break;
                case 'hue_sync_toggle':
                    clickEl('#btn-hue-toggle');
                    break;
                case 'hue_power_toggle':
                    clickEl('#btn-hue-power');
                    break;
                case 'hue_reset_white':
                    clickEl('#btn-hue-reset-white');
                    break;
                case 'hue_mode':
                    clickEl(`#hue-mode-pills .mode-pill[data-hue-mode="${val || 'screen_colors'}"]`);
                    break;
                case 'hue_kick_strobe_toggle':
                    clickEl('#btn-hue-kick-strobe');
                    break;
                case 'hue_test_strobe':
                    clickEl('#btn-hue-test-strobe');
                    break;
                case 'vfx_strobe':
                    if (!clickEl('#btn-flash-panel')) clickEl('#btn-flash');
                    break;
                case 'vfx_autovj_toggle':
                    clickEl('#btn-auto-vj-panel');
                    break;
                case 'dmx_toggle':
                    clickEl('#btn-dmx-toggle');
                    break;
                case 'dmx_blackout':
                    clickEl('#btn-dmx-blackout');
                    break;
                case 'dmx_blinder':
                    clickEl('#btn-dmx-blinder');
                    break;
                case 'vfx_reset_macros':
                    clickEl('#btn-reset-macro-faders');
                    break;
                case 'xmas_reset_snow':
                    if (vfx && vfx.hangingXmasBaublesScene && typeof vfx.hangingXmasBaublesScene.resetSnowFloor === 'function') {
                        vfx.hangingXmasBaublesScene.resetSnowFloor();
                    }
                    if (vfx && vfx.christmasSkiVillageScene && typeof vfx.christmasSkiVillageScene.resetSnowAccumulation === 'function') {
                        vfx.christmasSkiVillageScene.resetSnowAccumulation();
                    }
                    if (typeof window.broadcastSync === 'function') {
                        window.broadcastSync({ type: 'reset_hanging_snow' });
                        window.broadcastSync({ type: 'reset_ski_village_snow' });
                    }
                    break;
                case 'ny_warmup':
                    if (window.newYearShowCtrl) window.newYearShowCtrl.setEnergyTier('warmup', true);
                    break;
                case 'ny_peak':
                    if (window.newYearShowCtrl) window.newYearShowCtrl.setEnergyTier('peak', true);
                    break;
                case 'ny_midnight':
                    if (window.newYearShowCtrl) window.newYearShowCtrl.triggerMidnight(true);
                    break;
                case 'ny_drop':
                    if (window.newYearShowCtrl) window.newYearShowCtrl.triggerDropRelease(true);
                    break;
                case 'ny_countdown':
                    if (window.newYearShowCtrl) window.newYearShowCtrl.toggleOverlay('countdown');
                    break;
                case 'ny_snow':
                    if (window.newYearShowCtrl) window.newYearShowCtrl.toggleOverlay('snow');
                    break;
                case 'ny_gold':
                    if (window.newYearShowCtrl) window.newYearShowCtrl.toggleOverlay('gold');
                    break;
                case 'open_console': {
                    const host = window.location.hostname || 'localhost';
                    const consoleUrl = `http://${host}:5173/?mode=controller`;
                    const pop = window.open(consoleUrl, 'DJ_VFX_MASTER_CONSOLE', 'width=620,height=920,menubar=no,toolbar=no,resizable=yes');
                    if (!pop) window.open(consoleUrl, '_blank', 'noopener');
                    break;
                }
            }
            if (typeof broadcastFullVisualState === 'function') {
                setTimeout(() => broadcastFullVisualState(), 40);
            }
            if (showToast && pad.label) {
                showToast(`📱 Pad → ${pad.icon || '⚡'} ${pad.label}`);
            }
            scheduleLiveStatePush();
        }
    }

    function captureLiveState() {
        const fx = (vfx && typeof vfx.getCurrentFX === 'function') ? vfx.getCurrentFX() : 0;
        const meta = getSceneMeta(fx);
        const logoBadge = document.getElementById('logo-badge');
        const guestBadge = document.getElementById('guest-logo-badge');
        const guestFollowBtn = document.getElementById('btn-guest-follow-dj');
        const stationBadge = document.getElementById('station-logo-badge');
        const flyerBadge = document.getElementById('flyer-badge');
        const activeSpin = document.querySelector('#logo-spin-pills .mode-pill.active')?.getAttribute('data-spin') || 'off';
        const activePos = document.querySelector('#logo-pos-pills .mode-pill.active')?.getAttribute('data-pos') || 'center';
        const activeMode = document.querySelector('#dj-mode-pills .mode-pill.active')?.getAttribute('data-mode') || 'hologram';
        const guestSpin = document.querySelector('#guest-spin-pills .mode-pill.active')?.getAttribute('data-guest-spin') || 'off';
        const guestPos = document.querySelector('#guest-pos-pills .mode-pill.active')?.getAttribute('data-guest-pos') || 'bottom';
        const guestMode = document.querySelector('#guest-mode-pills .mode-pill.active')?.getAttribute('data-guest-mode') || 'hologram';
        const stationSpin = document.querySelector('#station-spin-pills .mode-pill.active')?.getAttribute('data-st-spin') || 'off';
        const stationPos = document.querySelector('#station-pos-pills .mode-pill.active')?.getAttribute('data-st-pos') || 'top-right';
        const stationMode = document.querySelector('#station-mode-pills .mode-pill.active')?.getAttribute('data-st-mode') || 'overlay';
        const flyerSpin = document.querySelector('#flyer-spin-pills .mode-pill.active')?.getAttribute('data-fl-spin') || 'off';
        const flyerPos = document.querySelector('#flyer-pos-pills .mode-pill.active')?.getAttribute('data-fl-pos') || 'bottom-right';
        const flyerMode = document.querySelector('#flyer-mode-pills .mode-pill.active')?.getAttribute('data-fl-mode') || 'overlay';
        const hueToggle = document.getElementById('btn-hue-toggle');
        const huePower = document.getElementById('btn-hue-power');
        const hueKick = document.getElementById('btn-hue-kick-strobe');
        const activeHueMode = document.querySelector('#hue-mode-pills .mode-pill.active')?.getAttribute('data-hue-mode') || 'screen_colors';
        const dmxToggle = document.getElementById('btn-dmx-toggle');
        const dmxBlackout = document.getElementById('btn-dmx-blackout');
        const autoVjBtn = document.getElementById('btn-auto-vj-panel');
        const activeVidTitle = document.getElementById('video-active-title')?.textContent?.trim() || '';
        const bpmText = document.getElementById('bpm-val')?.textContent?.trim() || '';
        const bpmVal = parseFloat(bpmText) || 0;
        const trackTitle = document.getElementById('track-title')?.textContent?.trim() || '';
        const trackArtist = document.getElementById('track-artist')?.textContent?.trim() || '';
        const activeVidBank = parseInt(document.getElementById('select-video-bank')?.value || '0', 10) || 0;
        const activeCard = document.querySelector('.video-card.active-on-air');
        const activeVidIdx = activeCard ? (parseInt(activeCard.getAttribute('data-idx') || '0', 10) || 0) : 0;

        return {
            fx,
            fxName: meta.name,
            videoTitle: activeVidTitle,
            videoBankIdx: activeVidBank,
            videoIdx: activeVidIdx,
            logoVisible: logoBadge ? /ON/i.test(logoBadge.textContent || '') : true,
            logoSpin: activeSpin,
            logoPos: activePos,
            logoMode: activeMode,
            guestVisible: guestBadge ? /ON/i.test(guestBadge.textContent || '') : false,
            guestFollow: guestFollowBtn ? /FOLLOW:\s*ON/i.test(guestFollowBtn.textContent || '') : true,
            guestSpin,
            guestPos,
            guestMode,
            stationVisible: stationBadge ? /ON/i.test(stationBadge.textContent || '') : false,
            stationSpin,
            stationPos,
            stationMode,
            flyerVisible: flyerBadge ? /ON/i.test(flyerBadge.textContent || '') : false,
            flyerSpin,
            flyerPos,
            flyerMode,
            hueSync: hueToggle ? /ACTIVE|ON/i.test(hueToggle.textContent || '') : false,
            huePower: huePower ? /ON/i.test(huePower.textContent || '') : false,
            hueMode: activeHueMode,
            hueKickStrobe: hueKick ? /ON/i.test(hueKick.textContent || '') : false,
            dmxActive: dmxToggle ? /LIVE|ACTIVE|ON/i.test(dmxToggle.textContent || '') : false,
            lightingActive: Boolean((hueToggle && /ACTIVE|ON/i.test(hueToggle.textContent || '')) || (dmxToggle && /LIVE|ACTIVE|ON/i.test(dmxToggle.textContent || ''))),
            dmxBlackout: dmxBlackout ? dmxBlackout.classList.contains('active') : false,
            autoVj: autoVjBtn ? autoVjBtn.classList.contains('active') : false,
            bpm: bpmVal,
            trackTitle: (trackTitle && !/STANDBY|NO TRACK|—/i.test(trackTitle)) ? trackTitle : '',
            trackArtist: (trackTitle && !/STANDBY|NO TRACK|—/i.test(trackTitle)) ? trackArtist.split(' • ')[0] : ''
        };
    }

    function pushLiveState(force = false) {
        if (!isMaster || typeof sendBridgeMessage !== 'function') return;
        if (!document.hidden) claimMasterLease();
        if (!isActivePadMaster()) return;
        const state = captureLiveState();
        const serialized = JSON.stringify(state);
        if (!force && serialized === lastLiveStateJson) return;
        lastLiveStateJson = serialized;
        sendBridgeMessage({ type: 'pad_live_state', state });
    }

    function scheduleLiveStatePush() {
        setTimeout(() => pushLiveState(true), 90);
    }

    // Handle incoming WebSocket messages from Bridge (iPad or Stream Deck HTTP triggers)
    function handleBridgeMessage(msg) {
        if (!msg || !msg.type) return false;
        if (msg.type === 'pad_deck_init') {
            if (msg.config) {
                config = msg.config;
                saveLocalFallback(config);
            }
            if (msg.padUrl) padUrl = msg.padUrl;
            if (msg.apiBase) apiBase = msg.apiBase;
            renderConfigurator();
            scheduleLiveStatePush();
            return true;
        }
        if (msg.type === 'pad_deck_config' && msg.config) {
            config = msg.config;
            saveLocalFallback(config);
            renderConfigurator();
            return true;
        }
        if (msg.type === 'pad_deck_trigger' && msg.pad) {
            if (isActivePadMaster()) {
                executePadAction(msg.pad);
            }
            return true;
        }
        return false;
    }

    // =========================================================================
    // PER-SCENE (BANK 1) & PER-VIDEO (BANK 2) FAVOURITE PICKERS FOR ⚙️ MODALS
    // =========================================================================

    function findSceneAssignedSlots(sceneId) {
        if (!config?.banks?.[0]) return [];
        const slots = [];
        config.banks[0].pads.forEach((p, idx) => {
            if (p && p.type === 'scene' && Number(p.value) === Number(sceneId)) {
                slots.push(idx + 1);
            }
        });
        return slots;
    }

    function assignSceneToPad(sceneId, slotNum, sceneName, sceneIcon) {
        if (!config?.banks?.[0]) return;
        const idx = Math.max(0, Math.min(15, Number(slotNum) - 1));
        const meta = getSceneMeta(sceneId);
        const existing = config.banks[0].pads[idx] || {};
        config.banks[0].pads[idx] = {
            slot: idx + 1,
            type: 'scene',
            value: Number(sceneId),
            label: (sceneName || meta.name || `Scene ${Number(sceneId) + 1}`).slice(0, 18),
            icon: sceneIcon || meta.icon || '✨',
            color: existing.color || '#00ffcc'
        };
        saveConfig(config);
        if (showToast) showToast(`⭐ Pinned "${config.banks[0].pads[idx].label}" to Bank 1 • Pad ${String(idx + 1).padStart(2, '0')}`);
    }

    function unpinSceneFromBank(sceneId) {
        if (!config?.banks?.[0]) return;
        let removed = 0;
        config.banks[0].pads.forEach((p, idx) => {
            if (p && p.type === 'scene' && Number(p.value) === Number(sceneId)) {
                config.banks[0].pads[idx] = { slot: idx + 1, type: 'empty', label: `Pad ${idx + 1}`, icon: '➕', color: '#445577' };
                removed++;
            }
        });
        if (removed > 0) {
            saveConfig(config);
            if (showToast) showToast(`Removed scene from Bank 1 (${removed} pad${removed > 1 ? 's' : ''})`);
        }
    }

    function renderScenePadFavoritePicker(containerEl, sceneId, sceneName, sceneIcon) {
        if (!containerEl) return;
        if (!config) {
            containerEl.innerHTML = `<div style="font-size:8.5px; color:#8c95ad;">Connecting to Bridge Pad Deck...</div>`;
            fetchConfigFromBridge().then(() => {
                if (config) renderScenePadFavoritePicker(containerEl, sceneId, sceneName, sceneIcon);
            });
            return;
        }
        const assignedSlots = findSceneAssignedSlots(sceneId);
        const bank1 = config.banks[0];
        const defaultSelect = assignedSlots[0] || (bank1.pads.findIndex(p => p.type === 'empty') + 1) || 16;

        const optionsHtml = bank1.pads.map((p, idx) => {
            const num = idx + 1;
            const currentLbl = p.type === 'empty' ? 'Empty' : (p.label || `Pad ${num}`);
            const isThis = p.type === 'scene' && Number(p.value) === Number(sceneId);
            return `<option value="${num}" ${num === defaultSelect ? 'selected' : ''}>Pad ${String(num).padStart(2, '0')} — ${escHtml(currentLbl)}${isThis ? ' ★' : ''}</option>`;
        }).join('');

        containerEl.innerHTML = `
            <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:6px;">
                <span style="font-size:8.5px; font-weight:800; color:${assignedSlots.length ? '#00ffcc' : '#9aa3b8'}; font-family:'JetBrains Mono',monospace;">
                    ${assignedSlots.length ? `⭐ PINNED TO BANK 1: PAD ${assignedSlots.map(n => String(n).padStart(2, '0')).join(', ')}` : 'NOT PINNED TO BANK 1 YET'}
                </span>
                <button type="button" class="btn-mini" data-pad-open-setup="1" style="font-size:7.5px; padding:2px 7px; background:rgba(0,229,255,0.12); border:1px solid rgba(0,229,255,0.35); color:#00e5ff; border-radius:3px; cursor:pointer;">📱 Open Pad Deck</button>
            </div>
            <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                <select class="hud-select" data-pad-slot-select="1" style="flex:1; min-width:160px; font-size:9px; padding:4px 6px;">${optionsHtml}</select>
                <button type="button" class="btn-mini" data-pad-assign="1" style="font-size:8.5px; font-weight:800; padding:5px 10px; background:rgba(0,255,204,0.16); border:1px solid #00ffcc; color:#00ffcc; border-radius:4px; cursor:pointer;">⭐ ASSIGN PAD</button>
                ${assignedSlots.length ? `<button type="button" class="btn-mini" data-pad-unpin="1" style="font-size:8px; font-weight:700; padding:5px 8px; background:rgba(255,60,90,0.14); border:1px solid rgba(255,60,90,0.45); color:#ff6680; border-radius:4px; cursor:pointer;">✕ UNPIN</button>` : ''}
            </div>
        `;

        containerEl.querySelector('[data-pad-assign]')?.addEventListener('click', () => {
            const slotVal = parseInt(containerEl.querySelector('[data-pad-slot-select]')?.value || '1', 10);
            assignSceneToPad(sceneId, slotVal, sceneName, sceneIcon);
            renderScenePadFavoritePicker(containerEl, sceneId, sceneName, sceneIcon);
        });
        containerEl.querySelector('[data-pad-unpin]')?.addEventListener('click', () => {
            unpinSceneFromBank(sceneId);
            renderScenePadFavoritePicker(containerEl, sceneId, sceneName, sceneIcon);
        });
        containerEl.querySelector('[data-pad-open-setup]')?.addEventListener('click', () => {
            openPadDeckConfigurator(1);
        });
    }

    function findVideoAssignedSlots(vidObj, bankIdx, vidIdx) {
        if (!config?.banks?.[1]) return [];
        const slots = [];
        config.banks[1].pads.forEach((p, idx) => {
            if (!p || p.type !== 'video') return;
            const matchByUrl = vidObj?.url && p.url && p.url === vidObj.url;
            const matchByTitle = vidObj?.title && p.title && p.title === vidObj.title;
            const matchByIdx = !p.url && !p.title && Number(p.bankIdx) === Number(bankIdx) && Number(p.vidIdx) === Number(vidIdx);
            if (matchByUrl || matchByTitle || matchByIdx) {
                slots.push(idx + 1);
            }
        });
        return slots;
    }

    function assignVideoToPad(vidObj, bankIdx, vidIdx, slotNum) {
        if (!config?.banks?.[1] || !vidObj) return;
        const idx = Math.max(0, Math.min(15, Number(slotNum) - 1));
        const existing = config.banks[1].pads[idx] || {};
        config.banks[1].pads[idx] = {
            slot: idx + 1,
            type: 'video',
            bankIdx: Number(bankIdx) || 0,
            vidIdx: Number(vidIdx) || 0,
            title: vidObj.title || `Video ${Number(vidIdx) + 1}`,
            url: vidObj.url || '',
            label: (vidObj.title || `Video ${Number(vidIdx) + 1}`).replace(/\.[^.]+$/, '').slice(0, 18),
            icon: '🎬',
            color: existing.color || '#00aaff'
        };
        saveConfig(config);
        if (showToast) showToast(`⭐ Pinned "${config.banks[1].pads[idx].label}" to Bank 2 • Pad ${String(idx + 1).padStart(2, '0')}`);
    }

    function unpinVideoFromBank(vidObj, bankIdx, vidIdx) {
        if (!config?.banks?.[1]) return;
        const matched = findVideoAssignedSlots(vidObj, bankIdx, vidIdx);
        matched.forEach((slotNum) => {
            config.banks[1].pads[slotNum - 1] = { slot: slotNum, type: 'empty', label: `Pad ${slotNum}`, icon: '➕', color: '#445577' };
        });
        if (matched.length > 0) {
            saveConfig(config);
            if (showToast) showToast(`Removed video from Bank 2`);
        }
    }

    function renderVideoPadFavoritePicker(containerEl, vidObj, bankIdx, vidIdx) {
        if (!containerEl) return;
        if (!config) {
            containerEl.innerHTML = `<div style="font-size:8.5px; color:#8c95ad;">Connecting to Bridge Pad Deck...</div>`;
            fetchConfigFromBridge().then(() => {
                if (config) renderVideoPadFavoritePicker(containerEl, vidObj, bankIdx, vidIdx);
            });
            return;
        }
        const assignedSlots = findVideoAssignedSlots(vidObj, bankIdx, vidIdx);
        const bank2 = config.banks[1];
        const defaultSelect = assignedSlots[0] || (bank2.pads.findIndex(p => p.type === 'empty') + 1) || 1;

        const optionsHtml = bank2.pads.map((p, idx) => {
            const num = idx + 1;
            const currentLbl = p.type === 'empty' ? 'Empty' : (p.label || `Pad ${num}`);
            const isThis = assignedSlots.includes(num);
            return `<option value="${num}" ${num === defaultSelect ? 'selected' : ''}>Pad ${String(num).padStart(2, '0')} — ${escHtml(currentLbl)}${isThis ? ' ★' : ''}</option>`;
        }).join('');

        containerEl.innerHTML = `
            <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:6px;">
                <span style="font-size:8.5px; font-weight:800; color:${assignedSlots.length ? '#00aaff' : '#9aa3b8'}; font-family:'JetBrains Mono',monospace;">
                    ${assignedSlots.length ? `⭐ PINNED TO BANK 2: PAD ${assignedSlots.map(n => String(n).padStart(2, '0')).join(', ')}` : 'NOT PINNED TO BANK 2 YET'}
                </span>
                <button type="button" class="btn-mini" data-vpad-open-setup="1" style="font-size:7.5px; padding:2px 7px; background:rgba(0,170,255,0.14); border:1px solid rgba(0,170,255,0.4); color:#00ccff; border-radius:3px; cursor:pointer;">📱 Open Pad Deck</button>
            </div>
            <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                <select class="hud-select" data-vpad-slot-select="1" style="flex:1; min-width:160px; font-size:9px; padding:4px 6px;">${optionsHtml}</select>
                <button type="button" class="btn-mini" data-vpad-assign="1" style="font-size:8.5px; font-weight:800; padding:5px 10px; background:rgba(0,170,255,0.18); border:1px solid #00aaff; color:#66ddff; border-radius:4px; cursor:pointer;">⭐ ASSIGN PAD</button>
                ${assignedSlots.length ? `<button type="button" class="btn-mini" data-vpad-unpin="1" style="font-size:8px; font-weight:700; padding:5px 8px; background:rgba(255,60,90,0.14); border:1px solid rgba(255,60,90,0.45); color:#ff6680; border-radius:4px; cursor:pointer;">✕ UNPIN</button>` : ''}
            </div>
        `;

        containerEl.querySelector('[data-vpad-assign]')?.addEventListener('click', () => {
            const slotVal = parseInt(containerEl.querySelector('[data-vpad-slot-select]')?.value || '1', 10);
            assignVideoToPad(vidObj, bankIdx, vidIdx, slotVal);
            renderVideoPadFavoritePicker(containerEl, vidObj, bankIdx, vidIdx);
        });
        containerEl.querySelector('[data-vpad-unpin]')?.addEventListener('click', () => {
            unpinVideoFromBank(vidObj, bankIdx, vidIdx);
            renderVideoPadFavoritePicker(containerEl, vidObj, bankIdx, vidIdx);
        });
        containerEl.querySelector('[data-vpad-open-setup]')?.addEventListener('click', () => {
            openPadDeckConfigurator(2);
        });
    }

    function openPadDeckConfigurator(bankId = 1) {
        selectedBankId = bankId;
        // Close any open cog modal first
        document.getElementById('btn-scene-cog-close')?.click();
        document.getElementById('btn-video-cog-close')?.click();
        // Switch to Setup -> Pad Deck sub-tab
        document.querySelector('.activity-tab[data-tab="setup"]')?.click();
        setTimeout(() => {
            document.querySelector('#setup-subtabs [data-setuptab="paddeck"]')?.click();
            renderConfigurator();
        }, 40);
    }

    // =========================================================================
    // CONSOLE 4x16 PAD DECK CONFIGURATOR UI (#pad-deck-configurator-root)
    // =========================================================================

    function copyText(text, label) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(() => {
                if (showToast) showToast(`📋 Copied ${label}`);
            }).catch(() => {});
        }
    }

    function renderConfigurator() {
        const root = document.getElementById('pad-deck-configurator-root');
        if (!root) return;
        if (!config) {
            root.innerHTML = `<div style="padding:14px; font-size:10px; color:#8c95ad;">Loading 16-Pad Touch Deck configuration from bridge...</div>`;
            return;
        }

        const bank = config.banks[selectedBankId - 1] || config.banks[0];
        const pad = bank.pads[selectedSlotNum - 1] || bank.pads[0];
        const streamDeckPadUrl = `${apiBase}/pad/${bank.id}/${selectedSlotNum}`;
        const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=116x116&margin=4&data=${encodeURIComponent(padUrl)}`;

        const bankTabsHtml = config.banks.map((b) => `
            <button type="button" class="btn-mini" data-cfg-bank="${b.id}" style="flex:1; padding:6px 4px; font-size:8.5px; font-weight:800; border-radius:4px; cursor:pointer; background:${b.id === bank.id ? 'rgba(0,255,204,0.16)' : 'rgba(255,255,255,0.04)'}; border:1px solid ${b.id === bank.id ? (b.color || '#00ffcc') : 'rgba(255,255,255,0.14)'}; color:${b.id === bank.id ? '#ffffff' : '#9aa3b8'};">
                ${b.id}: ${escHtml(b.icon)} ${escHtml(b.name)}
            </button>
        `).join('');

        const bridgeHttp = getBridgeHttpBase();
        const gridHtml = bank.pads.map((p, idx) => {
            const slot = idx + 1;
            const isSel = slot === selectedSlotNum;
            let thumbSrc = '';
            if (p.type === 'scene' && p.value !== undefined) {
                thumbSrc = `${bridgeHttp}/api/vfx/thumb/vfx/${encodeURIComponent(p.value)}`;
            } else if (p.type === 'video') {
                if (p.thumbUrl) thumbSrc = p.thumbUrl.startsWith('/') ? `${bridgeHttp}${p.thumbUrl}` : p.thumbUrl;
                else if (p.path) thumbSrc = `${bridgeHttp}/api/vfx/thumb/video?file=${encodeURIComponent(p.path)}`;
                else if (p.url && p.url.includes('file=')) {
                    const m = p.url.match(/[?&]file=([^&]+)/);
                    if (m && m[1]) thumbSrc = `${bridgeHttp}/api/vfx/thumb/video?file=${m[1]}`;
                }
            }
            const thumbLayer = thumbSrc
                ? `<img src="${escHtml(thumbSrc)}" loading="lazy" alt="" style="position:absolute; inset:0; width:100%; height:100%; object-fit:cover; opacity:0.65; pointer-events:none;"><div style="position:absolute; inset:0; background:linear-gradient(180deg, rgba(6,8,14,0.18), rgba(6,8,14,0.88)); pointer-events:none;"></div>`
                : '';
            return `
                <button type="button" data-cfg-slot="${slot}" style="display:flex; flex-direction:column; align-items:center; justify-content:${thumbSrc ? 'flex-end' : 'center'}; gap:2px; min-height:54px; padding:5px 4px; border-radius:6px; cursor:pointer; overflow:hidden; background:${isSel ? 'rgba(0,255,204,0.16)' : '#121520'}; border:1.5px solid ${isSel ? '#00ffcc' : (p.type === 'empty' ? 'rgba(255,255,255,0.10)' : (p.color || '#00ffcc') + '66')}; color:#ffffff; position:relative; opacity:${p.type === 'empty' ? '0.45' : '1'};">
                    ${thumbLayer}
                    <span style="position:absolute; top:2px; left:4px; z-index:2; font-size:7px; color:#d0d8ea; background:rgba(6,9,16,0.68); padding:0 3px; border-radius:3px; font-family:'JetBrains Mono',monospace;">${String(slot).padStart(2, '0')}</span>
                    ${thumbSrc ? '' : `<span style="position:relative; z-index:2; font-size:14px; line-height:1;">${escHtml(p.icon || '🎛️')}</span>`}
                    <span style="position:relative; z-index:2; font-size:8px; font-weight:800; line-height:1.15; text-align:center; max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; text-shadow:0 1px 3px #000;">${escHtml(p.label || ('Pad ' + slot))}</span>
                </button>
            `;
        }).join('');

        // Build target dropdown depending on pad.type
        let targetFieldHtml = '';
        if (pad.type === 'scene') {
            const sceneOpts = sceneCatalog.map(s =>
                `<option value="${s.id}" ${Number(pad.value) === Number(s.id) ? 'selected' : ''}>Scene ${String(s.id + 1).padStart(2, '0')}: ${escHtml(s.name)}</option>`
            ).join('');
            targetFieldHtml = `
                <div style="margin-bottom:6px;">
                    <div class="hud-label" style="font-size:7.5px; margin-bottom:2px;">TARGET VFX SCENE</div>
                    <select id="pad-ed-scene" class="hud-select" style="width:100%; font-size:9px; padding:4px 6px;">${sceneOpts}</select>
                </div>
            `;
        } else if (pad.type === 'video') {
            const allVids = getAllVideosFlat();
            const curVal = `${pad.bankIdx || 0}:${pad.vidIdx || 0}`;
            const vidOpts = allVids.length
                ? allVids.map(v => {
                    const key = `${v.bankIdx}:${v.vidIdx}`;
                    const sel = (pad.url && v.url === pad.url) || key === curVal;
                    return `<option value="${key}" ${sel ? 'selected' : ''}>[B${v.bankIdx + 1} #${v.vidIdx + 1}] ${escHtml(v.title)}</option>`;
                }).join('')
                : `<option value="${curVal}">Bank ${(pad.bankIdx || 0) + 1} • Clip #${(pad.vidIdx || 0) + 1} (Scan videos in Video tab)</option>`;
            targetFieldHtml = `
                <div style="margin-bottom:6px;">
                    <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:2px;">
                        <div class="hud-label" style="font-size:7.5px;">TARGET CYBER CINEMA VIDEO</div>
                        <button type="button" class="btn-mini" id="btn-pad-ed-rescan-videos" style="font-size:7.5px; font-weight:800; padding:2px 6px; background:rgba(255,170,0,0.16); border:1px solid rgba(255,170,0,0.5); color:#ffcc44; border-radius:3px; cursor:pointer;" title="Rescan all 10 local video bank folders">🔄 RESCAN</button>
                    </div>
                    <select id="pad-ed-video" class="hud-select" style="width:100%; font-size:9px; padding:4px 6px;">${vidOpts}</select>
                </div>
            `;
        } else if (pad.type === 'action') {
            const groups = {};
            PAD_ACTION_CATALOG.forEach((item, i) => {
                if (!groups[item.group]) groups[item.group] = [];
                groups[item.group].push({ ...item, idx: i });
            });
            const curIdx = PAD_ACTION_CATALOG.findIndex(item =>
                item.action === pad.action && String(item.value ?? '') === String(pad.value ?? '')
            );
            const optGroups = Object.entries(groups).map(([gName, items]) => `
                <optgroup label="${escHtml(gName)}">
                    ${items.map(it => `<option value="${it.idx}" ${it.idx === curIdx ? 'selected' : ''}>${escHtml(it.icon)} ${escHtml(it.label)}</option>`).join('')}
                </optgroup>
            `).join('');
            targetFieldHtml = `
                <div style="margin-bottom:6px;">
                    <div class="hud-label" style="font-size:7.5px; margin-bottom:2px;">DJ LOGO / LIGHTING / LIVE ACTION</div>
                    <select id="pad-ed-action" class="hud-select" style="width:100%; font-size:9px; padding:4px 6px;">${optGroups}</select>
                </div>
            `;
        }

        const swatchesHtml = PAD_COLOR_SWATCHES.map(col => `
            <button type="button" data-pad-color="${col}" style="width:18px; height:18px; border-radius:4px; background:${col}; border:${pad.color === col ? '2px solid #fff' : '1px solid rgba(255,255,255,0.25)'}; cursor:pointer;"></button>
        `).join('');

        root.innerHTML = `
            <!-- iPad Touch Deck Connect Card -->
            <div style="display:flex; gap:10px; align-items:center; background:linear-gradient(135deg, rgba(0,255,204,0.08), rgba(0,136,255,0.08)); border:1px solid rgba(0,255,204,0.3); border-radius:6px; padding:10px; margin-bottom:10px;">
                <img src="${qrSrc}" alt="Scan on iPad" width="84" height="84" onerror="this.style.display='none'" style="border-radius:6px; background:#fff; padding:3px; flex-shrink:0;">
                <div style="min-width:0; flex:1;">
                    <div style="font-size:10.5px; font-weight:900; color:#ffffff; margin-bottom:3px;">📱 IPAD TOUCH DECK &amp; STREAM DECK</div>
                    <div style="font-size:8px; color:#a8b2c8; line-height:1.35; margin-bottom:6px;">
                        Open on any iPad/tablet (use Safari <em>Add to Home Screen</em> for full-screen). Swipe left/right or tap bank tabs to switch all ${config.banks.length} banks.
                    </div>
                    <div style="display:flex; gap:4px; align-items:center;">
                        <input type="text" readonly value="${escHtml(padUrl)}" class="obs-url-input" style="flex:1; font-size:8.5px; padding:4px 6px; background:#090b10;">
                        <button type="button" class="btn-mini" id="btn-pad-copy-url" style="font-size:8px; font-weight:800; padding:4px 8px; background:rgba(0,255,204,0.16); border:1px solid #00ffcc; color:#00ffcc; border-radius:4px; cursor:pointer;">📋 COPY</button>
                        <button type="button" class="btn-mini" id="btn-pad-open-preview" style="font-size:8px; font-weight:800; padding:4px 8px; background:rgba(0,170,255,0.16); border:1px solid #00aaff; color:#66ddff; border-radius:4px; cursor:pointer;">↗ OPEN</button>
                    </div>
                </div>
            </div>

            <!-- 4 Bank Tabs -->
            <div style="display:flex; gap:4px; margin-bottom:6px;">${bankTabsHtml}</div>

            <!-- Bank Rename + Reset Bar -->
            <div style="display:flex; gap:6px; align-items:center; margin-bottom:8px;">
                <span style="font-size:8px; font-weight:800; color:#8c95ad;">BANK ${bank.id} NAME:</span>
                <input type="text" id="pad-ed-bank-name" value="${escHtml(bank.name)}" maxlength="20" class="obs-url-input" style="flex:1; font-size:8.5px; padding:3px 6px; background:#090b10;">
                <button type="button" class="btn-mini" id="btn-pad-reset-defaults" style="font-size:7.5px; padding:3px 7px; background:rgba(255,170,0,0.14); border:1px solid rgba(255,170,0,0.4); color:#ffaa00; border-radius:4px; cursor:pointer;">↺ Reset Defaults</button>
            </div>

            <!-- 4x4 Pad Preview Grid -->
            <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:5px; margin-bottom:10px;">
                ${gridHtml}
            </div>

            <!-- Selected Pad Editor -->
            <div style="background:#0d1018; border:1px solid rgba(0,255,204,0.28); border-radius:6px; padding:9px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:7px;">
                    <span style="font-size:9px; font-weight:900; color:#00ffcc; font-family:'JetBrains Mono',monospace;">EDITING BANK ${bank.id} • PAD ${String(selectedSlotNum).padStart(2, '0')}</span>
                    <div style="display:flex; gap:4px;">
                        <button type="button" class="btn-mini" id="btn-pad-test-fire" style="font-size:8px; font-weight:800; padding:3px 8px; background:rgba(0,255,136,0.18); border:1px solid #00ff88; color:#00ff88; border-radius:4px; cursor:pointer;">▶ TEST PAD</button>
                        <button type="button" class="btn-mini" id="btn-pad-clear" style="font-size:8px; padding:3px 7px; background:rgba(255,60,90,0.14); border:1px solid rgba(255,60,90,0.4); color:#ff6680; border-radius:4px; cursor:pointer;">✕ CLEAR</button>
                    </div>
                </div>

                <div style="display:grid; grid-template-columns:1fr 1fr 62px; gap:6px; margin-bottom:6px;">
                    <div>
                        <div class="hud-label" style="font-size:7.5px; margin-bottom:2px;">PAD TYPE</div>
                        <select id="pad-ed-type" class="hud-select" style="width:100%; font-size:9px; padding:4px 6px;">
                            <option value="scene" ${pad.type === 'scene' ? 'selected' : ''}>✨ VFX Scene</option>
                            <option value="video" ${pad.type === 'video' ? 'selected' : ''}>🎬 Video Scene</option>
                            <option value="action" ${pad.type === 'action' ? 'selected' : ''}>🎛️ Logo / Lighting / FX</option>
                            <option value="empty" ${pad.type === 'empty' ? 'selected' : ''}>⬜ Empty</option>
                        </select>
                    </div>
                    <div>
                        <div class="hud-label" style="font-size:7.5px; margin-bottom:2px;">BUTTON LABEL</div>
                        <input type="text" id="pad-ed-label" value="${escHtml(pad.label || '')}" maxlength="22" class="obs-url-input" style="width:100%; font-size:9px; padding:4px 6px; background:#090b10;">
                    </div>
                    <div>
                        <div class="hud-label" style="font-size:7.5px; margin-bottom:2px;">ICON</div>
                        <input type="text" id="pad-ed-icon" value="${escHtml(pad.icon || '🎛️')}" maxlength="4" class="obs-url-input" style="width:100%; font-size:11px; text-align:center; padding:3px; background:#090b10;">
                    </div>
                </div>

                ${targetFieldHtml}

                <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; margin-bottom:8px;">
                    <span style="font-size:7.5px; font-weight:800; color:#8c95ad;">GLOW COLOUR:</span>
                    <div style="display:flex; gap:4px;">${swatchesHtml}</div>
                </div>

                <!-- Stream Deck Direct HTTP Trigger URL -->
                <div style="border-top:1px solid rgba(255,255,255,0.08); padding-top:7px;">
                    <div class="hud-label" style="font-size:7.5px; color:#bb88ff; margin-bottom:3px;">🎛️ STREAM DECK HTTP TRIGGER URL (API NINJA / WEB REQUESTS)</div>
                    <div style="display:flex; gap:4px; align-items:center;">
                        <input type="text" readonly value="${escHtml(streamDeckPadUrl)}" class="obs-url-input" style="flex:1; font-size:8px; padding:3px 6px; background:#07090e; color:#d0b8ff;">
                        <button type="button" class="btn-mini" id="btn-pad-copy-sd" style="font-size:7.5px; font-weight:800; padding:3px 8px; background:rgba(187,136,255,0.16); border:1px solid #bb88ff; color:#d8b8ff; border-radius:4px; cursor:pointer;">📋 COPY URL</button>
                    </div>
                </div>
            </div>
        `;

        // Bind events
        root.querySelector('#btn-pad-copy-url')?.addEventListener('click', () => copyText(padUrl, 'iPad Touch Deck URL'));
        root.querySelector('#btn-pad-open-preview')?.addEventListener('click', () => window.open(padUrl, '_blank', 'noopener'));
        root.querySelector('#btn-pad-copy-sd')?.addEventListener('click', () => copyText(streamDeckPadUrl, `Stream Deck URL (Bank ${bank.id} Pad ${selectedSlotNum})`));

        root.querySelectorAll('[data-cfg-bank]').forEach(btn => {
            btn.addEventListener('click', () => {
                selectedBankId = parseInt(btn.getAttribute('data-cfg-bank'), 10) || 1;
                selectedSlotNum = 1;
                renderConfigurator();
            });
        });

        root.querySelectorAll('[data-cfg-slot]').forEach(btn => {
            btn.addEventListener('click', () => {
                selectedSlotNum = parseInt(btn.getAttribute('data-cfg-slot'), 10) || 1;
                renderConfigurator();
            });
        });

        root.querySelector('#pad-ed-bank-name')?.addEventListener('change', (e) => {
            bank.name = (e.target.value || `BANK ${bank.id}`).trim().slice(0, 20);
            saveConfig(config);
        });

        root.querySelector('#btn-pad-reset-defaults')?.addEventListener('click', async () => {
            try {
                const res = await fetch(`${getBridgeHttpBase()}/api/vfx/pads/reset`);
                const data = await res.json();
                if (data?.config) {
                    config = data.config;
                    saveLocalFallback(config);
                    renderConfigurator();
                    if (showToast) showToast('↺ Pad Deck restored to factory 5-bank defaults');
                }
            } catch (_) {}
        });

        root.querySelector('#btn-pad-test-fire')?.addEventListener('click', () => executePadAction(pad));

        root.querySelector('#btn-pad-clear')?.addEventListener('click', () => {
            bank.pads[selectedSlotNum - 1] = { slot: selectedSlotNum, type: 'empty', label: `Pad ${selectedSlotNum}`, icon: '➕', color: '#445577' };
            saveConfig(config);
        });

        root.querySelector('#pad-ed-type')?.addEventListener('change', (e) => {
            const nextType = e.target.value;
            if (nextType === 'scene') {
                const m = getSceneMeta(0);
                bank.pads[selectedSlotNum - 1] = { slot: selectedSlotNum, type: 'scene', value: 0, label: m.name.slice(0, 18), icon: m.icon || '✨', color: '#00ffcc' };
            } else if (nextType === 'video') {
                const first = getAllVideosFlat()[0];
                bank.pads[selectedSlotNum - 1] = {
                    slot: selectedSlotNum,
                    type: 'video',
                    bankIdx: first ? first.bankIdx : 0,
                    vidIdx: first ? first.vidIdx : 0,
                    title: first ? first.title : '',
                    url: first ? first.url : '',
                    label: first ? first.title.replace(/\.[^.]+$/, '').slice(0, 18) : 'Video Clip 01',
                    icon: '🎬',
                    color: '#00aaff'
                };
            } else if (nextType === 'action') {
                const first = PAD_ACTION_CATALOG[0];
                bank.pads[selectedSlotNum - 1] = { slot: selectedSlotNum, type: 'action', action: first.action, value: first.value, label: first.label, icon: first.icon, color: first.color };
            } else {
                bank.pads[selectedSlotNum - 1] = { slot: selectedSlotNum, type: 'empty', label: `Pad ${selectedSlotNum}`, icon: '➕', color: '#445577' };
            }
            saveConfig(config);
        });

        root.querySelector('#pad-ed-label')?.addEventListener('change', (e) => {
            pad.label = (e.target.value || `Pad ${selectedSlotNum}`).trim().slice(0, 22);
            saveConfig(config);
        });

        root.querySelector('#pad-ed-icon')?.addEventListener('change', (e) => {
            pad.icon = (e.target.value || '🎛️').trim().slice(0, 4);
            saveConfig(config);
        });

        root.querySelector('#pad-ed-scene')?.addEventListener('change', (e) => {
            const sid = parseInt(e.target.value, 10) || 0;
            const m = getSceneMeta(sid);
            pad.value = sid;
            pad.label = m.name.slice(0, 18);
            pad.icon = m.icon || '✨';
            saveConfig(config);
        });

        root.querySelector('#btn-pad-ed-rescan-videos')?.addEventListener('click', async (e) => {
            const btn = e.currentTarget;
            if (window.videoPlaybackManager && typeof window.videoPlaybackManager.rescanAllBanks === 'function') {
                await window.videoPlaybackManager.rescanAllBanks({ triggerBtn: btn, notify: true });
                renderConfigurator();
            }
        });

        root.querySelector('#pad-ed-video')?.addEventListener('change', (e) => {
            const [bStr, vStr] = String(e.target.value || '0:0').split(':');
            const bIdx = parseInt(bStr, 10) || 0;
            const vIdx = parseInt(vStr, 10) || 0;
            const match = getAllVideosFlat().find(v => v.bankIdx === bIdx && v.vidIdx === vIdx);
            pad.bankIdx = bIdx;
            pad.vidIdx = vIdx;
            pad.title = match?.title || '';
            pad.url = match?.url || '';
            pad.label = (match?.title || `Video ${vIdx + 1}`).replace(/\.[^.]+$/, '').slice(0, 18);
            pad.icon = '🎬';
            saveConfig(config);
        });

        root.querySelector('#pad-ed-action')?.addEventListener('change', (e) => {
            const idx = parseInt(e.target.value, 10);
            const item = PAD_ACTION_CATALOG[idx];
            if (!item) return;
            pad.action = item.action;
            pad.value = item.value;
            pad.label = item.label;
            pad.icon = item.icon;
            pad.color = item.color;
            saveConfig(config);
        });

        root.querySelectorAll('[data-pad-color]').forEach(btn => {
            btn.addEventListener('click', () => {
                pad.color = btn.getAttribute('data-pad-color');
                saveConfig(config);
            });
        });
    }

    // Boot
    fetchConfigFromBridge();
    if (isMaster) {
        liveSyncTimer = setInterval(() => pushLiveState(false), 1200);
    }

    return {
        handleBridgeMessage,
        executePadAction,
        pushLiveState,
        renderConfigurator,
        openPadDeckConfigurator,
        renderScenePadFavoritePicker,
        renderVideoPadFavoritePicker,
        getConfig: () => config,
        destroy: () => { if (liveSyncTimer) clearInterval(liveSyncTimer); }
    };
}
