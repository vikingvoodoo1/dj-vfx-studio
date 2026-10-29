// =========================================================================
// PER-VIDEO CARD CONFIGURATION COG MODAL CONTROLLER
// Modular UI controller for configuring individual video clips in #pane-video:
//   a) Video Play Time (e.g. 5s, 10s, 15s, or Full Length of Video default)
//   b) Loop Video (Default ON - sole authoritative loop control)
//   c) Video Playback Speed (Default 1.0x, 0.25x - 3.0x)
//   d) Remember Config for Logos (DJ, Station, Flyer: position, size, speed,
//      spin/rotation), Macro Faders & Lighting (Hue & DMX) — 100% consistent
//      with Scene Card Settings.
// =========================================================================

import { DEFAULT_SCENE_PROFILE } from '../scene-profiles.js';
import { sceneTriggersService } from '../services/scene-triggers.js';

export function getDefaultVideoConfig() {
    return {
        playTimeSec: 0, // 0 = Full length of the video (default)
        loop: true,     // Default ON
        speed: 1.0,     // Default 1.0x speed
        hasCustomSnapshot: false,
        snapshot: null
    };
}

export function ensureVideoConfig(vid) {
    if (!vid) return getDefaultVideoConfig();
    if (!vid.config || typeof vid.config !== 'object') {
        vid.config = getDefaultVideoConfig();
    } else {
        if (typeof vid.config.playTimeSec !== 'number') vid.config.playTimeSec = 0;
        if (typeof vid.config.loop !== 'boolean') vid.config.loop = true;
        if (typeof vid.config.speed !== 'number') vid.config.speed = 1.0;
        if (typeof vid.config.hasCustomSnapshot !== 'boolean') vid.config.hasCustomSnapshot = false;
    }
    return vid.config;
}

export function isVideoConfigured(vid) {
    if (!vid || !vid.config) return false;
    const c = vid.config;
    return Boolean(
        c.hasCustomSnapshot ||
        c.playTimeSec > 0 ||
        c.loop === false ||
        Math.abs((c.speed || 1.0) - 1.0) > 0.03
    );
}

export function initVideoConfigCogController({
    vfx,
    getCurrentConsoleSnapshot,
    applyCustomProfileSnapshot,
    switchTab,
    showToast
}) {
    let modalBackdrop = null;
    let activeVidObj = null;
    let activeBankIdx = 0;
    let activeVidIdx = 0;
    let activeOnSaveCallback = null;

    function formatPlayTime(sec, naturalDur = 0) {
        const s = Number(sec) || 0;
        if (s <= 0) {
            if (naturalDur > 0) {
                const m = Math.floor(naturalDur / 60);
                const r = Math.floor(naturalDur % 60).toString().padStart(2, '0');
                return `Full Length (${m}:${r})`;
            }
            return 'Full Video Length (Default)';
        }
        return `${s}s Play Time`;
    }

    function ensureModalDOM() {
        if (modalBackdrop) return modalBackdrop;
        modalBackdrop = document.getElementById('video-cog-modal-backdrop');
        if (modalBackdrop) return modalBackdrop;

        modalBackdrop = document.createElement('div');
        modalBackdrop.id = 'video-cog-modal-backdrop';
        modalBackdrop.className = 'scene-cog-modal-backdrop';
        modalBackdrop.innerHTML = `
            <div class="scene-cog-modal" role="dialog" aria-modal="true" aria-labelledby="video-cog-modal-title">
                <div class="scene-cog-header">
                    <div class="scene-cog-header-left">
                        <div class="scene-cog-icon-box" id="video-cog-icon">🎬</div>
                        <div>
                            <div class="scene-cog-eyebrow" id="video-cog-eyebrow">VIDEO CLIP CONFIGURATION • BANK 1</div>
                            <div class="scene-cog-title" id="video-cog-modal-title">Video Clip Settings</div>
                            <div class="scene-cog-subtitle" id="video-cog-subtitle">Per-Video Play Time, Loop Control, Speed & Branding/Lighting Memory</div>
                        </div>
                    </div>
                    <div class="scene-cog-header-right">
                        <span class="scene-cog-status-pill" id="video-cog-status-pill">DEFAULT CONFIG</span>
                        <button type="button" class="scene-cog-close-btn" id="btn-video-cog-close" title="Close [Esc]">✕</button>
                    </div>
                </div>

                <div class="scene-cog-body">
                    <!-- (a) VIDEO PLAY TIME (DEFAULT TO FULL LENGTH) -->
                    <div class="scene-cog-card">
                        <div class="scene-cog-card-header">
                            <div>
                                <div class="scene-cog-card-title">⏱️ (a) VIDEO PLAY TIME (DURATION OVERRIDE)</div>
                                <div class="scene-cog-card-desc">Set how many seconds this video plays (e.g. 5 secs) or leave at 0s for Full Length of the video</div>
                            </div>
                            <span class="scene-cog-val-badge" id="video-cog-playtime-val">Full Video Length (Default)</span>
                        </div>
                        <div class="scene-cog-slider-wrap">
                            <span class="scene-cog-bound">FULL</span>
                            <input type="range" id="slider-video-cog-playtime" min="0" max="120" step="1" value="0">
                            <span class="scene-cog-bound">120s</span>
                        </div>
                        <div class="scene-cog-preset-row" id="video-cog-playtime-presets">
                            <button type="button" class="scene-cog-preset-btn active" data-playtime="0">Full Length (Default)</button>
                            <button type="button" class="scene-cog-preset-btn" data-playtime="5">5 Secs</button>
                            <button type="button" class="scene-cog-preset-btn" data-playtime="10">10 Secs</button>
                            <button type="button" class="scene-cog-preset-btn" data-playtime="15">15 Secs</button>
                            <button type="button" class="scene-cog-preset-btn" data-playtime="30">30 Secs</button>
                            <button type="button" class="scene-cog-preset-btn" data-playtime="60">60 Secs</button>
                        </div>
                    </div>

                    <!-- (b) LOOP VIDEO (DEFAULT ON - SOLE PLACE TO CONTROL LOOP) -->
                    <div class="scene-cog-card">
                        <div class="scene-cog-card-header">
                            <div>
                                <div class="scene-cog-card-title">🔁 (b) LOOP VIDEO (AUTHORITATIVE LOOP CONTROL)</div>
                                <div class="scene-cog-card-desc">When ON (Default), this video loops continuously (or repeats after Play Time). When OFF, advances to the next enabled clip in the bank.</div>
                            </div>
                            <span class="scene-cog-val-badge" id="video-cog-loop-badge">LOOP: ON</span>
                        </div>
                        <div class="scene-cog-preset-row" style="margin-top:4px;">
                            <button type="button" class="scene-cog-preset-btn active" id="btn-video-cog-loop-on" style="padding:7px 10px; font-size:9.5px;">🔁 LOOP VIDEO: ON (DEFAULT)</button>
                            <button type="button" class="scene-cog-preset-btn" id="btn-video-cog-loop-off" style="padding:7px 10px; font-size:9.5px;">➡️ LOOP OFF (ADVANCE TO NEXT CLIP)</button>
                        </div>
                    </div>

                    <!-- (c) VIDEO PLAYBACK SPEED (DEFAULT 1.0x) -->
                    <div class="scene-cog-card">
                        <div class="scene-cog-card-header">
                            <div>
                                <div class="scene-cog-card-title">⚡ (c) VIDEO PLAYBACK SPEED</div>
                                <div class="scene-cog-card-desc">Control playback rate for this specific video clip (Default 1.0x)</div>
                            </div>
                            <span class="scene-cog-val-badge" id="video-cog-speed-val">1.00x (Default)</span>
                        </div>
                        <div class="scene-cog-slider-wrap">
                            <span class="scene-cog-bound">0.25x</span>
                            <input type="range" id="slider-video-cog-speed" min="0.25" max="3.0" step="0.05" value="1.0">
                            <span class="scene-cog-bound">3.0x</span>
                        </div>
                        <div class="scene-cog-preset-row" id="video-cog-speed-presets">
                            <button type="button" class="scene-cog-preset-btn" data-vspeed="0.5">0.5x Half</button>
                            <button type="button" class="scene-cog-preset-btn" data-vspeed="0.75">0.75x Slow</button>
                            <button type="button" class="scene-cog-preset-btn active" data-vspeed="1.0">1.0x Default</button>
                            <button type="button" class="scene-cog-preset-btn" data-vspeed="1.25">1.25x Upbeat</button>
                            <button type="button" class="scene-cog-preset-btn" data-vspeed="1.5">1.5x Fast</button>
                            <button type="button" class="scene-cog-preset-btn" data-vspeed="2.0">2.0x Double</button>
                        </div>
                    </div>

                    <!-- (d) REMEMBER BRANDING (DJ, STATION, FLYER), MACRO FADERS & LIGHTING OVERRIDES -->
                    <div class="scene-cog-card">
                        <div class="scene-cog-card-header">
                            <div>
                                <div class="scene-cog-card-title">📸 (d) VIDEO MEMORY SNAPSHOT (LOGOS, MACRO & LIGHTING)</div>
                                <div class="scene-cog-card-desc">Clicking <strong>"Remember Config"</strong> saves DJ/Station/Flyer logo positions, sizes, speeds, rotation/spin, Macro Faders, and Hue/DMX Lighting for this video</div>
                            </div>
                            <span class="scene-cog-val-badge" id="video-cog-snapshot-badge">SCENE DEFAULT</span>
                        </div>
                        <div class="scene-cog-snapshot-grid" id="video-cog-snapshot-grid"></div>
                        <div class="scene-cog-quick-links">
                            <button type="button" class="scene-cog-link-btn" id="btn-video-cog-goto-branding">🎨 Tweak DJ / Station / Flyer Logos</button>
                            <button type="button" class="scene-cog-link-btn" id="btn-video-cog-goto-lighting">💡 Tweak Hue & DMX Lighting</button>
                        </div>
                    </div>

                    <!-- (e) VIDEO AUTO-SWITCH TRIGGERS -->
                    <div class="scene-cog-card">
                        <div class="scene-cog-card-header">
                            <div>
                                <div class="scene-cog-card-title">🎯 (e) VIDEO AUTO-SWITCH TRIGGERS</div>
                                <div class="scene-cog-card-desc">Automatically switch to Scene 23 and cue this video clip when a specific track plays or tempo shifts (1 active trigger at a time)</div>
                            </div>
                            <div style="display:flex; align-items:center; gap:6px;">
                                <button type="button" class="btn-mini" id="btn-video-trigger-toggle" style="font-size:8px; font-weight:800; padding:3px 7px; border-radius:3px; cursor:pointer;">TRIGGER: OFF</button>
                                <span class="scene-cog-val-badge" id="video-trigger-status-badge">DISARMED</span>
                            </div>
                        </div>

                        <!-- Trigger Mode Selector Pills (Only 1 Active) -->
                        <div style="margin-top:6px; margin-bottom:8px; display:flex; gap:5px; flex-wrap:wrap;">
                            <button type="button" class="scene-cog-preset-btn active" id="btn-video-trig-type-track" data-vtrigmode="track">🎵 Track Playback (Single Assign)</button>
                            <button type="button" class="scene-cog-preset-btn" id="btn-video-trig-type-bpm" data-vtrigmode="bpm">⚡ BPM Range</button>
                            <button type="button" class="scene-cog-preset-btn" id="btn-video-trig-type-drop" data-vtrigmode="drop">💥 Energy Drop Surge</button>
                        </div>

                        <!-- Mode 1: Track Playback Box -->
                        <div id="video-trig-box-track" class="scene-trig-subbox">
                            <div id="video-trig-track-assigned-card" style="display:none; background:#12151f; border:1px solid #00ffcc; border-radius:5px; padding:7px 9px; margin-bottom:7px;">
                                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:6px;">
                                    <div style="min-width:0; flex:1;">
                                        <div style="font-size:7.5px; font-weight:800; color:#00ffcc; text-transform:uppercase; letter-spacing:0.5px;">● ASSIGNED TRACK TRIGGER</div>
                                        <div id="video-trig-track-title" style="font-size:10px; font-weight:800; color:#ffffff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">--</div>
                                        <div id="video-trig-track-artist" style="font-size:8.5px; color:#9cb0cc; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">--</div>
                                    </div>
                                    <button type="button" class="btn-mini danger" id="btn-video-trig-remove-track" style="font-size:7.5px; padding:3px 6px; flex-shrink:0; cursor:pointer;">🗑️ REMOVE TRACK</button>
                                </div>
                                <div style="display:flex; align-items:center; justify-content:space-between; margin-top:6px; padding-top:4px; border-top:1px solid rgba(255,255,255,0.08); font-size:7.5px;">
                                    <div style="display:flex; align-items:center; gap:4px;">
                                        <span style="color:#8c909e;">MATCH:</span>
                                        <button type="button" class="btn-micro active" id="btn-video-trig-match-fuzzy" style="font-size:7px; padding:1px 5px;" title="Matches core title & artist even if remix brackets like (Extended Mix) differ">FUZZY (RECOMMENDED)</button>
                                        <button type="button" class="btn-micro" id="btn-video-trig-match-exact" style="font-size:7px; padding:1px 5px;" title="Requires 100% exact character-for-character title match">EXACT</button>
                                    </div>
                                    <span id="video-trig-track-source-tag" style="color:#00e5ff; font-family:'JetBrains Mono',monospace;">FROM DECK</span>
                                </div>
                            </div>

                            <div id="video-trig-track-unassigned-card" style="background:#0e1017; border:1px dashed #2a2e3d; border-radius:5px; padding:8px 10px; margin-bottom:7px;">
                                <div style="font-size:8px; color:#9aa0b2; margin-bottom:6px;">
                                    No track assigned to this video yet. Each track can only activate <strong>one scene or video at a time</strong>.
                                </div>
                                <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:6px;">
                                    <button type="button" class="btn-mini" id="btn-video-trig-use-nowplaying" style="background:rgba(0,255,204,0.14); border:1px solid #00ffcc; color:#00ffcc; font-size:8px; font-weight:800; padding:4px 7px; cursor:pointer; border-radius:3px;">
                                        🎧 USE TRACK NOW PLAYING
                                    </button>
                                    <button type="button" class="btn-mini" id="btn-video-trig-use-shazam" style="background:rgba(0,136,255,0.14); border:1px solid #0088ff; color:#00bbff; font-size:8px; font-weight:800; padding:4px 7px; cursor:pointer; border-radius:3px;">
                                        🔍 USE LAST SHAZAM MATCH
                                    </button>
                                </div>
                                <div style="display:flex; gap:5px; align-items:center;">
                                    <input type="text" id="input-video-trig-track-title" placeholder="Or type Track Title..." class="hud-input" style="flex:1.2; font-size:8.5px; padding:3px 6px;">
                                    <input type="text" id="input-video-trig-track-artist" placeholder="Artist..." class="hud-input" style="flex:0.8; font-size:8.5px; padding:3px 6px;">
                                    <button type="button" class="btn-mini" id="btn-video-trig-save-manual" style="font-size:8px; font-weight:800; padding:3px 7px; border-radius:3px; cursor:pointer;">SET</button>
                                </div>
                            </div>

                            <div id="video-trig-conflict-alert" style="display:none; font-size:7.5px; color:#ffaa00; background:rgba(255,170,0,0.12); border:1px solid rgba(255,170,0,0.35); border-radius:4px; padding:4px 7px; margin-top:4px;">
                                ⚠️ <strong>Reassignment Note:</strong> Track was previously assigned to <span id="video-trig-conflict-target"></span>. It has been moved to this video.
                            </div>
                        </div>

                        <!-- Mode 2: BPM Range Box -->
                        <div id="video-trig-box-bpm" class="scene-trig-subbox" style="display:none; background:#0e1017; border:1px solid #282c3c; border-radius:5px; padding:8px 10px;">
                            <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:6px;">
                                <span style="font-size:8px; color:#9aa0b2;">Switch to this video when playing BPM is within range:</span>
                                <span class="scene-cog-val-badge" id="video-trig-bpm-range-badge">124 – 130 BPM</span>
                            </div>
                            <div style="display:flex; align-items:center; gap:8px;">
                                <span style="font-size:7.5px; color:#8c909e;">MIN BPM:</span>
                                <input type="number" id="input-video-trig-bpm-min" value="124" min="60" max="200" class="hud-input" style="width:55px; font-size:8.5px; padding:2px 4px; text-align:center;">
                                <span style="font-size:7.5px; color:#8c909e;">MAX BPM:</span>
                                <input type="number" id="input-video-trig-bpm-max" value="130" min="60" max="200" class="hud-input" style="width:55px; font-size:8.5px; padding:2px 4px; text-align:center;">
                                <button type="button" class="btn-mini" id="btn-video-trig-save-bpm" style="font-size:8px; font-weight:800; padding:3px 7px; cursor:pointer;">SET RANGE</button>
                            </div>
                        </div>

                        <!-- Mode 3: Drop Energy Box -->
                        <div id="video-trig-box-drop" class="scene-trig-subbox" style="display:none; background:#0e1017; border:1px solid #282c3c; border-radius:5px; padding:8px 10px;">
                            <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:6px;">
                                <span style="font-size:8px; color:#9aa0b2;">Switch to this video when energy/transient drop surge exceeds:</span>
                                <span class="scene-cog-val-badge" id="video-trig-drop-badge">0.85 (High Energy Drop)</span>
                            </div>
                            <div class="scene-cog-slider-wrap">
                                <span class="scene-cog-bound">0.50</span>
                                <input type="range" id="slider-video-trig-drop" min="0.5" max="1.0" step="0.05" value="0.85">
                                <span class="scene-cog-bound">1.00</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="scene-cog-footer">
                    <button type="button" class="scene-cog-btn-reset" id="btn-video-cog-reset" title="Reset this video back to default Play Time (Full), Loop ON, 1.0x Speed, and clear Branding/Lighting overrides">
                        ↺ RESET VIDEO TO DEFAULTS
                    </button>
                    <div class="scene-cog-footer-right">
                        <button type="button" class="scene-cog-btn-remember" id="btn-video-cog-remember" title="Remember Play Time, Loop, Speed + all current DJ/Station/Flyer Branding, Macro Faders & Lighting settings for this video">
                            💾 REMEMBER CONFIG FOR VIDEO
                        </button>
                        <button type="button" class="scene-cog-btn-done" id="btn-video-cog-done">
                            ✓ DONE
                        </button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(modalBackdrop);
        bindVideoModalEvents();
        return modalBackdrop;
    }

    function bindVideoModalEvents() {
        const closeBtn = document.getElementById('btn-video-cog-close');
        const doneBtn = document.getElementById('btn-video-cog-done');
        const playTimeSlider = document.getElementById('slider-video-cog-playtime');
        const playTimePresets = document.querySelectorAll('#video-cog-playtime-presets .scene-cog-preset-btn');
        const loopOnBtn = document.getElementById('btn-video-cog-loop-on');
        const loopOffBtn = document.getElementById('btn-video-cog-loop-off');
        const speedSlider = document.getElementById('slider-video-cog-speed');
        const speedPresets = document.querySelectorAll('#video-cog-speed-presets .scene-cog-preset-btn');
        const rememberBtn = document.getElementById('btn-video-cog-remember');
        const resetBtn = document.getElementById('btn-video-cog-reset');
        const gotoBrandingBtn = document.getElementById('btn-video-cog-goto-branding');
        const gotoLightingBtn = document.getElementById('btn-video-cog-goto-lighting');

        if (closeBtn) closeBtn.addEventListener('click', closeVideoConfigModal);
        if (doneBtn) doneBtn.addEventListener('click', closeVideoConfigModal);
        if (modalBackdrop) {
            modalBackdrop.addEventListener('click', (e) => {
                if (e.target === modalBackdrop) closeVideoConfigModal();
            });
        }

        if (playTimeSlider) {
            playTimeSlider.addEventListener('input', (e) => {
                const sec = parseInt(e.target.value, 10) || 0;
                updatePlayTimeSetting(sec);
            });
        }

        playTimePresets.forEach(btn => {
            btn.addEventListener('click', () => {
                const sec = parseInt(btn.getAttribute('data-playtime'), 10) || 0;
                if (playTimeSlider) playTimeSlider.value = String(sec);
                updatePlayTimeSetting(sec);
            });
        });

        if (loopOnBtn) {
            loopOnBtn.addEventListener('click', () => updateLoopSetting(true));
        }
        if (loopOffBtn) {
            loopOffBtn.addEventListener('click', () => updateLoopSetting(false));
        }

        if (speedSlider) {
            speedSlider.addEventListener('input', (e) => {
                const spd = parseFloat(e.target.value) || 1.0;
                updateSpeedSetting(spd);
            });
        }

        speedPresets.forEach(btn => {
            btn.addEventListener('click', () => {
                const spd = parseFloat(btn.getAttribute('data-vspeed')) || 1.0;
                if (speedSlider) speedSlider.value = String(spd);
                updateSpeedSetting(spd);
            });
        });

        if (rememberBtn) {
            rememberBtn.addEventListener('click', () => {
                if (!activeVidObj) return;
                const cfg = ensureVideoConfig(activeVidObj);
                const snap = typeof getCurrentConsoleSnapshot === 'function' ? getCurrentConsoleSnapshot(22) : {};
                cfg.snapshot = {
                    djLogo: { ...DEFAULT_SCENE_PROFILE.djLogo, ...(snap.djLogo || {}) },
                    stationLogo: { ...DEFAULT_SCENE_PROFILE.stationLogo, ...(snap.stationLogo || {}) },
                    flyer: { ...DEFAULT_SCENE_PROFILE.flyer, ...(snap.flyer || {}) },
                    macro: { ...DEFAULT_SCENE_PROFILE.macro, ...(snap.macro || {}) },
                    lighting: { ...DEFAULT_SCENE_PROFILE.lighting, ...(snap.lighting || {}) }
                };
                cfg.hasCustomSnapshot = true;
                if (typeof activeOnSaveCallback === 'function') activeOnSaveCallback(activeVidObj);
                renderVideoModalState();
                if (typeof showToast === 'function') {
                    showToast(`💾 Video "${activeVidObj.title}": Play Time, Loop, Speed, Branding & Lighting Remembered!`);
                }
            });
        }

        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                if (!activeVidObj) return;
                activeVidObj.config = getDefaultVideoConfig();
                if (vfx && typeof vfx.setVideoSpeed === 'function') {
                    vfx.setVideoSpeed(1.0);
                }
                const key = `video_${activeBankIdx}_${activeVidIdx}`;
                sceneTriggersService.setTriggerEnabled(key, false);
                sceneTriggersService.removeTrack(key);
                if (typeof activeOnSaveCallback === 'function') activeOnSaveCallback(activeVidObj);
                renderVideoModalState();
                if (typeof showToast === 'function') {
                    showToast(`↺ Video "${activeVidObj.title}": Restored to Default Play Time (Full), Loop ON & 1.0x Speed`);
                }
            });
        }

        if (gotoBrandingBtn) {
            gotoBrandingBtn.addEventListener('click', () => {
                closeVideoConfigModal();
                if (typeof switchTab === 'function') switchTab('branding');
            });
        }
        if (gotoLightingBtn) {
            gotoLightingBtn.addEventListener('click', () => {
                closeVideoConfigModal();
                if (typeof switchTab === 'function') switchTab('lighting');
            });
        }

        // Video Auto-Switch Trigger event listeners
        const vTrigToggleBtn = document.getElementById('btn-video-trigger-toggle');
        const vTrigModeBtns = document.querySelectorAll('#video-cog-modal [data-vtrigmode]');
        const vUseNowPlayingBtn = document.getElementById('btn-video-trig-use-nowplaying');
        const vUseShazamBtn = document.getElementById('btn-video-trig-use-shazam');
        const vSaveManualBtn = document.getElementById('btn-video-trig-save-manual');
        const vRemoveTrackBtn = document.getElementById('btn-video-trig-remove-track');
        const vMatchFuzzyBtn = document.getElementById('btn-video-trig-match-fuzzy');
        const vMatchExactBtn = document.getElementById('btn-video-trig-match-exact');
        const vSaveBpmBtn = document.getElementById('btn-video-trig-save-bpm');
        const vDropSlider = document.getElementById('slider-video-trig-drop');

        if (vTrigToggleBtn) {
            vTrigToggleBtn.addEventListener('click', () => {
                const key = `video_${activeBankIdx}_${activeVidIdx}`;
                const cfg = sceneTriggersService.getTrigger(key);
                const nextState = !cfg.enabled;
                sceneTriggersService.setTriggerEnabled(key, nextState);
                renderVideoTriggerState(activeBankIdx, activeVidIdx);
                if (typeof activeOnSaveCallback === 'function') activeOnSaveCallback(activeVidObj);
                if (typeof showToast === 'function') {
                    showToast(nextState ? `🎯 Video Auto-Trigger Armed for "${activeVidObj?.title || 'Clip'}"` : `○ Video Auto-Trigger Disarmed`);
                }
            });
        }

        vTrigModeBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const mode = btn.getAttribute('data-vtrigmode');
                const key = `video_${activeBankIdx}_${activeVidIdx}`;
                sceneTriggersService.setTriggerMode(key, mode);
                renderVideoTriggerState(activeBankIdx, activeVidIdx);
                if (typeof activeOnSaveCallback === 'function') activeOnSaveCallback(activeVidObj);
            });
        });

        if (vUseNowPlayingBtn) {
            vUseNowPlayingBtn.addEventListener('click', () => {
                const trk = (typeof window.getCurrentOnAirTrack === 'function') ? window.getCurrentOnAirTrack() : null;
                if (!trk || !trk.title) {
                    if (typeof showToast === 'function') showToast('⚠️ No active on-air track detected from decks or player');
                    return;
                }
                const key = `video_${activeBankIdx}_${activeVidIdx}`;
                const res = sceneTriggersService.assignTrack(key, {
                    title: trk.title,
                    artist: trk.artist || '',
                    source: 'deck',
                    targetType: 'video',
                    targetId: { bankIdx: activeBankIdx, vidIdx: activeVidIdx },
                    targetName: `Video: ${activeVidObj?.title || ('Slot #' + (activeVidIdx + 1))}`
                });
                renderVideoTriggerState(activeBankIdx, activeVidIdx);
                if (typeof activeOnSaveCallback === 'function') activeOnSaveCallback(activeVidObj);
                if (typeof showToast === 'function') {
                    const notice = res.unassignedFrom ? ` (Transferred from ${res.unassignedFrom})` : '';
                    showToast(`🎯 Assigned "${trk.title}" to Video "${activeVidObj?.title || 'Clip'}"${notice}!`);
                }
            });
        }

        if (vUseShazamBtn) {
            vUseShazamBtn.addEventListener('click', () => {
                const trk = (typeof window.getLastShazamTrack === 'function') ? window.getLastShazamTrack() : null;
                if (!trk || !trk.title) {
                    if (typeof showToast === 'function') showToast('⚠️ No recent Shazam track match available. Run Shazam recognition first!');
                    return;
                }
                const key = `video_${activeBankIdx}_${activeVidIdx}`;
                const res = sceneTriggersService.assignTrack(key, {
                    title: trk.title,
                    artist: trk.artist || '',
                    source: 'shazam',
                    targetType: 'video',
                    targetId: { bankIdx: activeBankIdx, vidIdx: activeVidIdx },
                    targetName: `Video: ${activeVidObj?.title || ('Slot #' + (activeVidIdx + 1))}`
                });
                renderVideoTriggerState(activeBankIdx, activeVidIdx);
                if (typeof activeOnSaveCallback === 'function') activeOnSaveCallback(activeVidObj);
                if (typeof showToast === 'function') {
                    const notice = res.unassignedFrom ? ` (Transferred from ${res.unassignedFrom})` : '';
                    showToast(`🎯 Assigned Shazam track "${trk.title}" to Video "${activeVidObj?.title || 'Clip'}"${notice}!`);
                }
            });
        }

        if (vSaveManualBtn) {
            vSaveManualBtn.addEventListener('click', () => {
                const titleIn = document.getElementById('input-video-trig-track-title');
                const artistIn = document.getElementById('input-video-trig-track-artist');
                const titleVal = titleIn?.value?.trim();
                const artistVal = artistIn?.value?.trim() || '';
                if (!titleVal) {
                    if (typeof showToast === 'function') showToast('⚠️ Please enter a track title');
                    return;
                }
                const key = `video_${activeBankIdx}_${activeVidIdx}`;
                const res = sceneTriggersService.assignTrack(key, {
                    title: titleVal,
                    artist: artistVal,
                    source: 'manual',
                    targetType: 'video',
                    targetId: { bankIdx: activeBankIdx, vidIdx: activeVidIdx },
                    targetName: `Video: ${activeVidObj?.title || ('Slot #' + (activeVidIdx + 1))}`
                });
                renderVideoTriggerState(activeBankIdx, activeVidIdx);
                if (typeof activeOnSaveCallback === 'function') activeOnSaveCallback(activeVidObj);
                if (typeof showToast === 'function') {
                    const notice = res.unassignedFrom ? ` (Transferred from ${res.unassignedFrom})` : '';
                    showToast(`🎯 Assigned "${titleVal}" to Video "${activeVidObj?.title || 'Clip'}"${notice}!`);
                }
            });
        }

        if (vRemoveTrackBtn) {
            vRemoveTrackBtn.addEventListener('click', () => {
                const key = `video_${activeBankIdx}_${activeVidIdx}`;
                sceneTriggersService.removeTrack(key);
                renderVideoTriggerState(activeBankIdx, activeVidIdx);
                if (typeof activeOnSaveCallback === 'function') activeOnSaveCallback(activeVidObj);
                if (typeof showToast === 'function') {
                    showToast(`✕ Removed track trigger from Video "${activeVidObj?.title || 'Clip'}"`);
                }
            });
        }

        if (vMatchFuzzyBtn) {
            vMatchFuzzyBtn.addEventListener('click', () => {
                const key = `video_${activeBankIdx}_${activeVidIdx}`;
                const cfg = sceneTriggersService.getTrigger(key);
                cfg.track.matchMode = 'fuzzy';
                sceneTriggersService.saveToStorage();
                renderVideoTriggerState(activeBankIdx, activeVidIdx);
            });
        }

        if (vMatchExactBtn) {
            vMatchExactBtn.addEventListener('click', () => {
                const key = `video_${activeBankIdx}_${activeVidIdx}`;
                const cfg = sceneTriggersService.getTrigger(key);
                cfg.track.matchMode = 'exact';
                sceneTriggersService.saveToStorage();
                renderVideoTriggerState(activeBankIdx, activeVidIdx);
            });
        }

        if (vSaveBpmBtn) {
            vSaveBpmBtn.addEventListener('click', () => {
                const minIn = document.getElementById('input-video-trig-bpm-min');
                const maxIn = document.getElementById('input-video-trig-bpm-max');
                const minVal = parseFloat(minIn?.value) || 124;
                const maxVal = parseFloat(maxIn?.value) || 130;
                const key = `video_${activeBankIdx}_${activeVidIdx}`;
                sceneTriggersService.updateBpmConfig(key, minVal, maxVal);
                renderVideoTriggerState(activeBankIdx, activeVidIdx);
                if (typeof activeOnSaveCallback === 'function') activeOnSaveCallback(activeVidObj);
                if (typeof showToast === 'function') {
                    showToast(`⚡ Set Video BPM trigger: ${minVal}–${maxVal} BPM`);
                }
            });
        }

        if (vDropSlider) {
            vDropSlider.addEventListener('input', (e) => {
                const val = parseFloat(e.target.value) || 0.85;
                const badge = document.getElementById('video-trig-drop-badge');
                if (badge) badge.textContent = `${val.toFixed(2)} (High Energy Drop)`;
                const key = `video_${activeBankIdx}_${activeVidIdx}`;
                sceneTriggersService.updateDropConfig(key, val);
            });
        }
    }

    function updatePlayTimeSetting(sec) {
        if (!activeVidObj) return;
        const cfg = ensureVideoConfig(activeVidObj);
        cfg.playTimeSec = Math.max(0, Math.min(600, Number(sec) || 0));
        const valEl = document.getElementById('video-cog-playtime-val');
        if (valEl) valEl.textContent = formatPlayTime(cfg.playTimeSec, activeVidObj.duration);
        document.querySelectorAll('#video-cog-playtime-presets .scene-cog-preset-btn').forEach(btn => {
            btn.classList.toggle('active', parseInt(btn.getAttribute('data-playtime'), 10) === cfg.playTimeSec);
        });
        if (typeof activeOnSaveCallback === 'function') activeOnSaveCallback(activeVidObj);
        renderVideoSnapshotGrid();
    }

    function updateLoopSetting(isLoop) {
        if (!activeVidObj) return;
        const cfg = ensureVideoConfig(activeVidObj);
        cfg.loop = Boolean(isLoop);
        const badge = document.getElementById('video-cog-loop-badge');
        const onBtn = document.getElementById('btn-video-cog-loop-on');
        const offBtn = document.getElementById('btn-video-cog-loop-off');
        if (badge) badge.textContent = cfg.loop ? 'LOOP: ON (DEFAULT)' : 'LOOP: OFF (ADVANCE)';
        if (onBtn) onBtn.classList.toggle('active', cfg.loop);
        if (offBtn) offBtn.classList.toggle('active', !cfg.loop);
        if (typeof activeOnSaveCallback === 'function') activeOnSaveCallback(activeVidObj);
        renderVideoSnapshotGrid();
    }

    function updateSpeedSetting(spd) {
        if (!activeVidObj) return;
        const cfg = ensureVideoConfig(activeVidObj);
        cfg.speed = Math.max(0.25, Math.min(3.0, Number(spd) || 1.0));
        const valEl = document.getElementById('video-cog-speed-val');
        if (valEl) {
            valEl.textContent = `${cfg.speed.toFixed(2)}x ${Math.abs(cfg.speed - 1.0) < 0.03 ? '(Default)' : ''}`;
        }
        document.querySelectorAll('#video-cog-speed-presets .scene-cog-preset-btn').forEach(btn => {
            const p = parseFloat(btn.getAttribute('data-vspeed'));
            btn.classList.toggle('active', Math.abs(p - cfg.speed) < 0.03);
        });
        if (vfx && typeof vfx.setVideoSpeed === 'function') {
            vfx.setVideoSpeed(cfg.speed);
        }
        if (typeof activeOnSaveCallback === 'function') activeOnSaveCallback(activeVidObj);
        renderVideoSnapshotGrid();
    }

    function renderVideoSnapshotGrid() {
        const gridEl = document.getElementById('video-cog-snapshot-grid');
        const snapBadge = document.getElementById('video-cog-snapshot-badge');
        const statusPill = document.getElementById('video-cog-status-pill');
        if (!gridEl || !activeVidObj) return;

        const cfg = ensureVideoConfig(activeVidObj);
        let live = {};
        try {
            if (typeof getCurrentConsoleSnapshot === 'function') {
                live = getCurrentConsoleSnapshot(22) || {};
            }
        } catch (err) {
            console.warn('Video cog snapshot read warning:', err);
        }
        const snap = (cfg.hasCustomSnapshot && cfg.snapshot) ? cfg.snapshot : live;

        const dj = snap.djLogo || DEFAULT_SCENE_PROFILE.djLogo;
        const st = snap.stationLogo || DEFAULT_SCENE_PROFILE.stationLogo;
        const fl = snap.flyer || DEFAULT_SCENE_PROFILE.flyer;
        const mc = snap.macro || DEFAULT_SCENE_PROFILE.macro;
        const lt = snap.lighting || DEFAULT_SCENE_PROFILE.lighting;

        const customized = isVideoConfigured(activeVidObj);
        if (statusPill) {
            statusPill.textContent = customized ? '★ CUSTOM VIDEO CONFIG' : 'DEFAULT CONFIG';
            statusPill.className = 'scene-cog-status-pill ' + (customized ? 'live' : 'standby');
        }
        if (snapBadge) {
            snapBadge.textContent = cfg.hasCustomSnapshot ? '★ VIDEO MEMORY SAVED' : 'LIVE CONSOLE STATE';
            snapBadge.className = 'scene-cog-val-badge ' + (cfg.hasCustomSnapshot ? 'custom' : '');
        }

        gridEl.innerHTML = `
            <div class="scene-cog-snap-col">
                <div class="scene-cog-snap-heading">🎨 (a) Logos & Spin</div>
                <div class="scene-cog-snap-row"><span>DJ Logo:</span> <strong>${dj.enabled ? 'ON' : 'OFF'} • ${(dj.position || 'center').toUpperCase()}</strong></div>
                <div class="scene-cog-snap-row"><span>DJ Spin / Size:</span> <strong>${(dj.spin || 'off').toUpperCase()} (${Number(dj.spinSpeed ?? 1).toFixed(1)}x) • ${Number(dj.scale ?? 1).toFixed(2)}x</strong></div>
                <div class="scene-cog-snap-row"><span>Station Logo:</span> <strong>${st.enabled ? 'ON' : 'OFF'} • ${(st.position || 'top-right').toUpperCase()} (${Number(st.scale ?? 1).toFixed(2)}x)</strong></div>
                <div class="scene-cog-snap-row"><span>Promo Flyer:</span> <strong>${fl.enabled ? 'ON' : 'OFF'} • ${(fl.position || 'center').toUpperCase()} (${Number(fl.scale ?? 1).toFixed(2)}x)</strong></div>
            </div>
            <div class="scene-cog-snap-col">
                <div class="scene-cog-snap-heading">🎬 (b) Video & Macro</div>
                <div class="scene-cog-snap-row"><span>Play Time:</span> <strong>${cfg.playTimeSec > 0 ? cfg.playTimeSec + 's' : 'Full Length'}</strong></div>
                <div class="scene-cog-snap-row"><span>Loop / Speed:</span> <strong>${cfg.loop ? 'LOOP ON' : 'ONCE'} • ${Number(cfg.speed ?? 1).toFixed(2)}x</strong></div>
                <div class="scene-cog-snap-row"><span>Gain / Sens:</span> <strong>${Number(mc.gain ?? 1).toFixed(1)}x / ${Number(mc.sens ?? 1).toFixed(1)}x</strong></div>
                <div class="scene-cog-snap-row"><span>Bloom Glow:</span> <strong>${Number(mc.bloom ?? 0.35).toFixed(2)}x</strong></div>
            </div>
            <div class="scene-cog-snap-col">
                <div class="scene-cog-snap-heading">💡 (c) Hue & DMX Rig</div>
                <div class="scene-cog-snap-row"><span>Philips Hue:</span> <strong>${lt.hueSync ? 'SYNC ON' : 'OFF'} (${lt.hueMode || 'auto'})</strong></div>
                <div class="scene-cog-snap-row"><span>Hue Punch / Floor:</span> <strong>${lt.hueIntensity ?? 85}% / ${lt.hueMinBri ?? 15}%</strong></div>
                <div class="scene-cog-snap-row"><span>Kick Strobe:</span> <strong>${lt.hueKickStrobe ? 'ACTIVE' : 'OFF'}</strong></div>
                <div class="scene-cog-snap-row"><span>DMX Universe ${lt.dmxUniverse ?? 1}:</span> <strong>${lt.dmxMaster ?? 85}% Dimmer</strong></div>
            </div>
        `;
    }

    function renderVideoModalState() {
        ensureModalDOM();
        if (!activeVidObj) return;
        const cfg = ensureVideoConfig(activeVidObj);

        const eyebrowEl = document.getElementById('video-cog-eyebrow');
        const titleEl = document.getElementById('video-cog-modal-title');
        const subEl = document.getElementById('video-cog-subtitle');
        if (eyebrowEl) eyebrowEl.textContent = `VIDEO CLIP CONFIGURATION • BANK ${activeBankIdx + 1} • SLOT #${activeVidIdx + 1}`;
        if (titleEl) titleEl.textContent = activeVidObj.title || activeVidObj.name || `Video Clip #${activeVidIdx + 1}`;
        if (subEl) {
            const natDur = activeVidObj.duration ? `${Math.floor(activeVidObj.duration / 60)}:${Math.floor(activeVidObj.duration % 60).toString().padStart(2, '0')}` : 'Auto';
            subEl.textContent = `Natural Duration: ${natDur} • Per-Video Loop, Play Time, Speed & Branding/Lighting Memory`;
        }

        const playTimeSlider = document.getElementById('slider-video-cog-playtime');
        const playTimeVal = document.getElementById('video-cog-playtime-val');
        if (playTimeSlider) {
            const maxDur = activeVidObj.duration && activeVidObj.duration > 10 ? Math.ceil(activeVidObj.duration) : 120;
            playTimeSlider.max = String(Math.max(30, Math.min(300, maxDur)));
            playTimeSlider.value = String(cfg.playTimeSec || 0);
        }
        if (playTimeVal) playTimeVal.textContent = formatPlayTime(cfg.playTimeSec, activeVidObj.duration);
        document.querySelectorAll('#video-cog-playtime-presets .scene-cog-preset-btn').forEach(btn => {
            btn.classList.toggle('active', parseInt(btn.getAttribute('data-playtime'), 10) === (cfg.playTimeSec || 0));
        });

        const loopBadge = document.getElementById('video-cog-loop-badge');
        const loopOnBtn = document.getElementById('btn-video-cog-loop-on');
        const loopOffBtn = document.getElementById('btn-video-cog-loop-off');
        if (loopBadge) loopBadge.textContent = cfg.loop ? 'LOOP: ON (DEFAULT)' : 'LOOP: OFF (ADVANCE)';
        if (loopOnBtn) loopOnBtn.classList.toggle('active', cfg.loop);
        if (loopOffBtn) loopOffBtn.classList.toggle('active', !cfg.loop);

        const speedSlider = document.getElementById('slider-video-cog-speed');
        const speedVal = document.getElementById('video-cog-speed-val');
        if (speedSlider) speedSlider.value = String(cfg.speed || 1.0);
        if (speedVal) speedVal.textContent = `${Number(cfg.speed || 1.0).toFixed(2)}x ${Math.abs((cfg.speed || 1.0) - 1.0) < 0.03 ? '(Default)' : ''}`;
        document.querySelectorAll('#video-cog-speed-presets .scene-cog-preset-btn').forEach(btn => {
            const p = parseFloat(btn.getAttribute('data-vspeed'));
            btn.classList.toggle('active', Math.abs(p - (cfg.speed || 1.0)) < 0.03);
        });

        renderVideoSnapshotGrid();
        renderVideoTriggerState(activeBankIdx, activeVidIdx);
    }

    function renderVideoTriggerState(bankIdx, vidIdx) {
        const key = `video_${bankIdx}_${vidIdx}`;
        const cfg = sceneTriggersService.getTrigger(key);

        const trigToggleBtn = document.getElementById('btn-video-trigger-toggle');
        const trigStatusBadge = document.getElementById('video-trigger-status-badge');
        if (trigToggleBtn) {
            trigToggleBtn.textContent = cfg.enabled ? 'TRIGGER: ON (ARMED)' : 'TRIGGER: OFF (DEFAULT)';
            trigToggleBtn.style.background = cfg.enabled ? 'rgba(0, 255, 204, 0.2)' : 'rgba(255, 255, 255, 0.08)';
            trigToggleBtn.style.borderColor = cfg.enabled ? '#00ffcc' : 'rgba(255, 255, 255, 0.25)';
            trigToggleBtn.style.color = cfg.enabled ? '#00ffcc' : '#d8dbe4';
        }
        if (trigStatusBadge) {
            trigStatusBadge.textContent = cfg.enabled ? '● ARMED' : 'DISARMED';
            trigStatusBadge.className = 'scene-cog-val-badge ' + (cfg.enabled ? 'custom' : '');
            trigStatusBadge.style.color = cfg.enabled ? '#00ffcc' : '#8c909e';
            trigStatusBadge.style.borderColor = cfg.enabled ? 'rgba(0, 255, 204, 0.5)' : '';
        }

        // Highlight selected trigger mode button (Only 1 active)
        const trigModeBtns = document.querySelectorAll('#video-cog-modal [data-vtrigmode]');
        trigModeBtns.forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-vtrigmode') === (cfg.mode || 'track'));
        });

        // Toggle sub-boxes
        const boxTrack = document.getElementById('video-trig-box-track');
        const boxBpm = document.getElementById('video-trig-box-bpm');
        const boxDrop = document.getElementById('video-trig-box-drop');
        if (boxTrack) boxTrack.style.display = (cfg.mode === 'track') ? 'block' : 'none';
        if (boxBpm) boxBpm.style.display = (cfg.mode === 'bpm') ? 'block' : 'none';
        if (boxDrop) boxDrop.style.display = (cfg.mode === 'drop') ? 'block' : 'none';

        // Track Box State
        const assignedCard = document.getElementById('video-trig-track-assigned-card');
        const unassignedCard = document.getElementById('video-trig-track-unassigned-card');
        const trackTitleEl = document.getElementById('video-trig-track-title');
        const trackArtistEl = document.getElementById('video-trig-track-artist');
        const sourceTag = document.getElementById('video-trig-track-source-tag');
        const matchFuzzyBtn = document.getElementById('btn-video-trig-match-fuzzy');
        const matchExactBtn = document.getElementById('btn-video-trig-match-exact');

        const hasTrack = Boolean(cfg.track && cfg.track.title);
        if (assignedCard) assignedCard.style.display = hasTrack ? 'block' : 'none';
        if (unassignedCard) unassignedCard.style.display = hasTrack ? 'none' : 'block';

        if (hasTrack) {
            if (trackTitleEl) trackTitleEl.textContent = cfg.track.title;
            if (trackArtistEl) trackArtistEl.textContent = cfg.track.artist ? `by ${cfg.track.artist}` : 'Unknown Artist';
            if (sourceTag) sourceTag.textContent = (cfg.track.source || 'DECK').toUpperCase();
            if (matchFuzzyBtn) matchFuzzyBtn.classList.toggle('active', cfg.track.matchMode !== 'exact');
            if (matchExactBtn) matchExactBtn.classList.toggle('active', cfg.track.matchMode === 'exact');
        }

        // BPM Box State
        const bpmMinIn = document.getElementById('input-video-trig-bpm-min');
        const bpmMaxIn = document.getElementById('input-video-trig-bpm-max');
        const bpmBadge = document.getElementById('video-trig-bpm-range-badge');
        if (bpmMinIn) bpmMinIn.value = String(cfg.bpm?.min || 124);
        if (bpmMaxIn) bpmMaxIn.value = String(cfg.bpm?.max || 130);
        if (bpmBadge) bpmBadge.textContent = `${cfg.bpm?.min || 124} – ${cfg.bpm?.max || 130} BPM`;

        // Drop Box State
        const dropSlider = document.getElementById('slider-video-trig-drop');
        const dropBadge = document.getElementById('video-trig-drop-badge');
        if (dropSlider) dropSlider.value = String(cfg.drop?.minEnergy || 0.85);
        if (dropBadge) dropBadge.textContent = `${Number(cfg.drop?.minEnergy || 0.85).toFixed(2)} (High Energy Drop)`;
    }

    function openVideoConfigModal(vidObj, bankIdx = 0, vidIdx = 0, onSaveCallback = null) {
        if (!vidObj) return;
        activeVidObj = vidObj;
        activeBankIdx = bankIdx;
        activeVidIdx = vidIdx;
        activeOnSaveCallback = onSaveCallback;
        ensureModalDOM();
        if (modalBackdrop) {
            modalBackdrop.classList.add('active', 'open');
            modalBackdrop.style.display = 'flex';
        }
        try {
            renderVideoModalState();
        } catch (err) {
            console.error('Error rendering video config modal state:', err);
        }
    }

    function closeVideoConfigModal() {
        if (modalBackdrop) {
            modalBackdrop.classList.remove('active', 'open');
            modalBackdrop.style.display = 'none';
        }
    }

    /**
     * Apply a video's remembered configuration when it starts playing on Scene 23
     */
    function applyVideoConfigOnPlay(vidObj) {
        if (!vidObj) return;
        const cfg = ensureVideoConfig(vidObj);
        if (vfx && typeof vfx.setVideoSpeed === 'function') {
            vfx.setVideoSpeed(cfg.speed || 1.0);
        }
        if (cfg.hasCustomSnapshot && cfg.snapshot && typeof applyCustomProfileSnapshot === 'function') {
            applyCustomProfileSnapshot(cfg.snapshot);
        }
    }

    ensureModalDOM();
    window.openVideoConfigModal = openVideoConfigModal;
    window.closeVideoConfigModal = closeVideoConfigModal;

    return {
        openVideoConfigModal,
        closeVideoConfigModal,
        applyVideoConfigOnPlay,
        ensureVideoConfig,
        isVideoConfigured
    };
}

