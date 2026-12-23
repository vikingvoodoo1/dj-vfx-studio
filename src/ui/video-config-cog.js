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
import { sceneTriggersService, parseAudioFileName } from '../services/scene-triggers.js';
import { extractAudioFileMetadata, fetchExternalArtworkLookup } from '../services/audio-metadata.js';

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
                    <!-- VIDEO PLAY TIME (DEFAULT TO FULL LENGTH) -->
                    <div class="scene-cog-card">
                        <div class="scene-cog-card-header">
                            <div>
                                <div class="scene-cog-card-title">⏱️ VIDEO PLAY TIME (DURATION OVERRIDE)</div>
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

                    <!-- LOOP VIDEO (DEFAULT ON - SOLE PLACE TO CONTROL LOOP) -->
                    <div class="scene-cog-card">
                        <div class="scene-cog-card-header">
                            <div>
                                <div class="scene-cog-card-title">🔁 LOOP VIDEO (AUTHORITATIVE LOOP CONTROL)</div>
                                <div class="scene-cog-card-desc">When ON (Default), this video loops continuously (or repeats after Play Time). When OFF, advances to the next enabled clip in the bank.</div>
                            </div>
                            <span class="scene-cog-val-badge" id="video-cog-loop-badge">LOOP: ON</span>
                        </div>
                        <div class="scene-cog-preset-row" style="margin-top:4px;">
                            <button type="button" class="scene-cog-preset-btn active" id="btn-video-cog-loop-on" style="padding:7px 10px; font-size:9.5px;">🔁 LOOP VIDEO: ON (DEFAULT)</button>
                            <button type="button" class="scene-cog-preset-btn" id="btn-video-cog-loop-off" style="padding:7px 10px; font-size:9.5px;">➡️ LOOP OFF (ADVANCE TO NEXT CLIP)</button>
                        </div>
                    </div>

                    <!-- VIDEO PLAYBACK SPEED (DEFAULT 1.0x) -->
                    <div class="scene-cog-card">
                        <div class="scene-cog-card-header">
                            <div>
                                <div class="scene-cog-card-title">⚡ VIDEO PLAYBACK SPEED</div>
                                <div class="scene-cog-card-desc">Control playback rate for this specific video clip (Default 1.0x)</div>
                            </div>
                            <span class="scene-cog-val-badge" id="video-cog-speed-val">1.00x (Default)</span>
                        </div>
                        <div class="scene-cog-slider-wrap">
                            <span class="scene-cog-bound">0.1x</span>
                            <input type="range" id="slider-video-cog-speed" min="0.1" max="3.0" step="0.05" value="1.0">
                            <span class="scene-cog-bound">3.0x</span>
                        </div>
                        <div class="scene-cog-preset-row" id="video-cog-speed-presets">
                            <button type="button" class="scene-cog-preset-btn" data-vspeed="0.25">0.25x Ultra Slow</button>
                            <button type="button" class="scene-cog-preset-btn" data-vspeed="0.5">0.5x Half</button>
                            <button type="button" class="scene-cog-preset-btn" data-vspeed="0.75">0.75x Slow</button>
                            <button type="button" class="scene-cog-preset-btn active" data-vspeed="1.0">1.0x Default</button>
                            <button type="button" class="scene-cog-preset-btn" data-vspeed="1.25">1.25x Upbeat</button>
                            <button type="button" class="scene-cog-preset-btn" data-vspeed="1.5">1.5x Fast</button>
                            <button type="button" class="scene-cog-preset-btn" data-vspeed="2.0">2.0x Double</button>
                        </div>
                    </div>

                    <!-- QUICK LOGO & BRANDING OVERLAY (PER-VIDEO) -->
                    <div class="scene-cog-card" id="video-cog-logo-quick-section">
                        <div class="scene-cog-card-header">
                            <div>
                                <div class="scene-cog-card-title">🎨 QUICK LOGO &amp; BRANDING OVERLAY</div>
                                <div class="scene-cog-card-desc">Adjust DJ logo visibility, position, spin mode, speed &amp; scale directly for this video clip</div>
                            </div>
                            <button type="button" class="btn-mini" id="btn-video-cog-djlogo-toggle" style="font-size:8px; font-weight:800; padding:4px 8px; border-radius:3px; cursor:pointer;">🎧 DJ LOGO: ON</button>
                        </div>

                        <!-- Position Selector -->
                        <div style="margin-top:6px;">
                            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                                <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">SCREEN POSITION</label>
                                <span id="video-cog-logo-pos-label" style="font-size:8px; font-weight:800; color:#00ffcc; font-family:'JetBrains Mono',monospace;">CENTER</span>
                            </div>
                            <div class="scene-cog-preset-row" id="video-cog-logo-pos-pills">
                                <button type="button" class="scene-cog-preset-btn" data-vlogopos="center">Center</button>
                                <button type="button" class="scene-cog-preset-btn" data-vlogopos="top">Top</button>
                                <button type="button" class="scene-cog-preset-btn" data-vlogopos="top-right">Top-Right</button>
                                <button type="button" class="scene-cog-preset-btn" data-vlogopos="bottom-right">Bottom-Right</button>
                                <button type="button" class="scene-cog-preset-btn" data-vlogopos="top-left">Top-Left</button>
                                <button type="button" class="scene-cog-preset-btn" data-vlogopos="bottom-left">Bottom-Left</button>
                            </div>
                        </div>

                        <!-- Spin Mode Selector -->
                        <div style="margin-top:8px;">
                            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                                <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">SPIN / ROTATION MODE</label>
                                <span id="video-cog-logo-spin-label" style="font-size:8px; font-weight:800; color:#00e5ff; font-family:'JetBrains Mono',monospace;">OFF</span>
                            </div>
                            <div class="scene-cog-preset-row" id="video-cog-logo-spin-pills">
                                <button type="button" class="scene-cog-preset-btn" data-vlogospin="off">Off</button>
                                <button type="button" class="scene-cog-preset-btn" data-vlogospin="center">Center Spin</button>
                                <button type="button" class="scene-cog-preset-btn" data-vlogospin="orbit">3D Orbit</button>
                                <button type="button" class="scene-cog-preset-btn" data-vlogospin="freeroam">Free Roam</button>
                            </div>
                        </div>

                        <!-- Spin Speed & Scale Sliders Grid -->
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:8px;">
                            <div>
                                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:3px;">
                                    <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">SPIN SPEED</label>
                                    <span id="video-cog-logo-spinspeed-val" style="font-size:8px; font-weight:800; color:#00ffcc; font-family:'JetBrains Mono',monospace;">0.2x</span>
                                </div>
                                <input type="range" id="slider-video-cog-logo-spinspeed" min="0.1" max="3.0" step="0.05" value="0.2" style="width:100%; accent-color:#00ffcc; cursor:pointer; height:4px;">
                            </div>
                            <div>
                                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:3px;">
                                    <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">SIZE SCALE</label>
                                    <span id="video-cog-logo-scale-val" style="font-size:8px; font-weight:800; color:#00ffcc; font-family:'JetBrains Mono',monospace;">1.00x</span>
                                </div>
                                <input type="range" id="slider-video-cog-logo-scale" min="0.5" max="2.5" step="0.05" value="1.0" style="width:100%; accent-color:#00ffcc; cursor:pointer; height:4px;">
                            </div>
                        </div>
                    </div>

                    <!-- REMEMBER BRANDING (DJ, STATION, FLYER), MACRO FADERS & LIGHTING OVERRIDES -->
                    <div class="scene-cog-card">
                        <div class="scene-cog-card-header">
                            <div>
                                <div class="scene-cog-card-title">📸 VIDEO MEMORY SNAPSHOT (LOGOS, MACRO & LIGHTING)</div>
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

                    <!-- VIDEO AUTO-SWITCH TRIGGER (TRACK PLAYBACK) -->
                    <div class="scene-cog-card">
                        <div class="scene-cog-card-header">
                            <div>
                                <div class="scene-cog-card-title">🎯 TRACK PLAYBACK AUTO-SWITCH TRIGGER</div>
                                <div class="scene-cog-card-desc">Automatically switch to Scene 23 and cue this video clip when a specific track is played on-air (1 track per scene/video)</div>
                            </div>
                            <div style="display:flex; align-items:center; gap:6px;">
                                <button type="button" class="btn-mini" id="btn-video-trigger-toggle" style="font-size:8px; font-weight:800; padding:3px 7px; border-radius:3px; cursor:pointer;">TRIGGER: OFF</button>
                                <span class="scene-cog-val-badge" id="video-trigger-status-badge">DISARMED</span>
                            </div>
                        </div>

                        <!-- Track Playback Box -->
                        <div id="video-trig-box-track" class="scene-trig-subbox" style="margin-top:6px;">
                            <div id="video-trig-track-assigned-card" class="scene-trig-assigned-rich-card" style="display:none; background:linear-gradient(180deg, #131724 0%, #0d101a 100%); border:1px solid #00ffcc; border-radius:6px; padding:8px 10px; margin-bottom:7px; box-shadow:0 2px 10px rgba(0,255,204,0.12);">
                                <!-- Top Row: Cover Art + Info + Badges + Remove Button -->
                                <div style="display:flex; gap:9px; align-items:flex-start;">
                                    <!-- Album Art / Vinyl Fallback -->
                                    <div class="scene-trig-art-box" style="width:44px; height:44px; border-radius:5px; overflow:hidden; flex-shrink:0; background:#181c28; border:1px solid rgba(0,229,255,0.4); display:flex; align-items:center; justify-content:center; position:relative; box-shadow:0 2px 6px rgba(0,0,0,0.6);">
                                        <img id="video-trig-track-art-img" src="" alt="Album Art" style="width:100%; height:100%; object-fit:cover; display:none;">
                                        <span id="video-trig-track-art-fallback" style="display:block;">
                                            <svg viewBox="0 0 32 32" width="28" height="28" style="display:block;"><circle cx="16" cy="16" r="13" fill="#1e2230" stroke="#3a3e52" stroke-width="1"/><circle cx="16" cy="16" r="8" fill="#141722"/><circle cx="16" cy="16" r="4.5" fill="#ff007f"/><circle cx="16" cy="16" r="1.5" fill="#0d0f17"/></svg>
                                        </span>
                                    </div>

                                    <!-- Track Title, Artist, Album & Metadata Pills -->
                                    <div style="min-width:0; flex:1;">
                                        <div style="display:flex; align-items:center; justify-content:space-between; gap:4px;">
                                            <div style="display:flex; align-items:center; gap:5px;">
                                                <span style="font-size:7px; font-weight:800; color:#00ffcc; text-transform:uppercase; letter-spacing:0.5px;">● ASSIGNED TRACK</span>
                                                <span id="video-trig-track-source-tag" style="color:#00e5ff; font-family:'JetBrains Mono',monospace; font-size:7px; background:rgba(0,229,255,0.12); padding:1px 4px; border-radius:2px;">FROM DECK</span>
                                            </div>
                                            <button type="button" class="btn-mini danger" id="btn-video-trig-remove-track" style="font-size:7.5px; padding:2px 6px; flex-shrink:0; cursor:pointer;">🗑️ REMOVE</button>
                                        </div>
                                        <div id="video-trig-track-title" style="font-size:10.5px; font-weight:800; color:#ffffff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-top:2px;">--</div>
                                        <div id="video-trig-track-artist" style="font-size:8.5px; color:#a6b8d4; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">--</div>
                                        <div id="video-trig-track-album" style="font-size:7.5px; color:#6d7993; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; display:none;">--</div>

                                        <!-- Metadata Pills (Duration, BPM, Key) -->
                                        <div class="scene-trig-badges-row" style="display:flex; gap:4px; margin-top:4px; flex-wrap:wrap;">
                                            <span id="video-trig-badge-duration" class="scene-trig-pill" style="display:none; font-size:7px; padding:1px 5px; border-radius:3px; background:rgba(0,255,204,0.12); border:1px solid rgba(0,255,204,0.3); color:#00ffcc; font-weight:700;">⏱ --:--</span>
                                            <span id="video-trig-badge-bpm" class="scene-trig-pill" style="display:none; font-size:7px; padding:1px 5px; border-radius:3px; background:rgba(255,170,0,0.12); border:1px solid rgba(255,170,0,0.3); color:#ffaa00; font-weight:700;">⚡ -- BPM</span>
                                            <span id="video-trig-badge-key" class="scene-trig-pill" style="display:none; font-size:7px; padding:1px 5px; border-radius:3px; background:rgba(180,100,255,0.12); border:1px solid rgba(180,100,255,0.3); color:#c880ff; font-weight:700;">🎹 --</span>
                                        </div>
                                    </div>
                                </div>

                                <!-- Action & Trigger Explanation Banner -->
                                <div id="video-trig-action-explanation" style="margin-top:7px; padding:5px 8px; background:rgba(0,229,255,0.06); border:1px solid rgba(0,229,255,0.2); border-radius:4px; font-size:7.5px; color:#b0c4de; line-height:1.35;">
                                    🎯 <strong>Trigger Active:</strong> When this track plays on any active deck, VFX Studio will automatically switch to Scene 23 and cue this video clip.
                                </div>

                                <!-- Disarm Cooldown Period Scale & Quick Presets -->
                                <div style="margin-top:6px; padding:6px 8px; background:rgba(0,0,0,0.3); border:1px solid rgba(255,255,255,0.08); border-radius:5px;">
                                    <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:4px;">
                                        <div style="display:flex; align-items:center; gap:5px;">
                                            <span style="font-size:8px; font-weight:800; color:#ffaa00; text-transform:uppercase;">⏱️ DISARM COOLDOWN:</span>
                                            <span id="video-trig-cooldown-display" style="font-size:8.5px; font-weight:800; color:#00ffcc; font-family:'JetBrains Mono',monospace;">5 MIN</span>
                                        </div>
                                        <div style="display:flex; align-items:center; gap:3px;" id="video-trig-cooldown-presets">
                                            <button type="button" class="btn-micro video-trig-cooldown-preset" data-mins="1" style="font-size:7px; padding:1px 4px;">1m</button>
                                            <button type="button" class="btn-micro video-trig-cooldown-preset" data-mins="2" style="font-size:7px; padding:1px 4px;">2m</button>
                                            <button type="button" class="btn-micro video-trig-cooldown-preset active" data-mins="5" style="font-size:7px; padding:1px 4px;">5m (Def)</button>
                                            <button type="button" class="btn-micro video-trig-cooldown-preset" data-mins="10" style="font-size:7px; padding:1px 4px;">10m</button>
                                            <button type="button" class="btn-micro video-trig-cooldown-preset" data-mins="15" style="font-size:7px; padding:1px 4px;">15m</button>
                                            <button type="button" class="btn-micro video-trig-cooldown-preset" data-mins="30" style="font-size:7px; padding:1px 4px;">30m</button>
                                        </div>
                                    </div>
                                    <div style="display:flex; align-items:center; gap:8px;">
                                        <span style="font-size:7.5px; color:#8c909e; font-family:'JetBrains Mono',monospace;">1m</span>
                                        <input type="range" id="slider-video-trig-cooldown" min="1" max="30" step="1" value="5" style="flex:1; accent-color:#00ffcc; cursor:pointer; height:4px;">
                                        <span style="font-size:7.5px; color:#8c909e; font-family:'JetBrains Mono',monospace;">30m</span>
                                    </div>
                                    <div style="font-size:7px; color:#8c909e; margin-top:3px; line-height:1.3;">
                                        💡 After auto-triggering or when selecting a new video/scene, this trigger disarms for the selected duration to prevent accidental re-triggering.
                                    </div>
                                </div>

                                <!-- Live Disarm Countdown Status Banner -->
                                <div id="video-trig-cooldown-status-banner" style="display:none; margin-top:6px; padding:6px 9px; border-radius:5px; align-items:center; justify-content:space-between; gap:8px; background:linear-gradient(135deg, rgba(255,170,0,0.14) 0%, rgba(20,18,24,0.95) 100%); border:1px solid rgba(255,170,0,0.45);">
                                    <div style="display:flex; align-items:center; gap:6px;">
                                        <span style="font-size:13px;">⏳</span>
                                        <div>
                                            <div style="font-size:7.5px; font-weight:800; color:#ffaa00; text-transform:uppercase; letter-spacing:0.4px;">TRIGGER DISARMED (IN COOLDOWN)</div>
                                            <div id="video-trig-cooldown-timer-text" style="font-size:11px; font-weight:900; color:#00ffcc; font-family:'JetBrains Mono',monospace; letter-spacing:0.5px;">04:35 REMAINING</div>
                                        </div>
                                    </div>
                                    <button type="button" class="btn-mini" id="btn-video-trig-rearm-now" style="font-size:7.5px; font-weight:800; padding:3px 7px; background:rgba(0,255,204,0.18); border:1px solid #00ffcc; color:#00ffcc; border-radius:3px; cursor:pointer;" title="Clear cooldown countdown and re-arm trigger immediately">
                                        ⚡ RE-ARM NOW
                                    </button>
                                </div>

                                <!-- Bottom Row: Match Mode Toggle -->
                                <div style="display:flex; align-items:center; justify-content:space-between; margin-top:6px; padding-top:5px; border-top:1px solid rgba(255,255,255,0.08); font-size:7.5px;">
                                    <div style="display:flex; align-items:center; gap:4px;">
                                        <span style="color:#8c909e; font-weight:600;">MATCH ENGINE:</span>
                                        <button type="button" class="btn-micro active" id="btn-video-trig-match-fuzzy" style="font-size:7px; padding:1px 5px;" title="Matches core title & artist + duration verification (removes remix bracket noise)">TIER 1 / FUZZY (RECOMMENDED)</button>
                                        <button type="button" class="btn-micro" id="btn-video-trig-match-exact" style="font-size:7px; padding:1px 5px;" title="Requires 100% exact character-for-character title match">STRICT EXACT</button>
                                    </div>
                                    <span style="color:#5f697d; font-size:6.5px;">SINGLE ASSIGNMENT PROTECTED</span>
                                </div>
                            </div>

                            <div id="video-trig-track-unassigned-card" style="background:#0e1017; border:1px dashed #2a2e3d; border-radius:5px; padding:8px 10px; margin-bottom:7px;">
                                <div style="font-size:8px; color:#9aa0b2; margin-bottom:6px;">
                                    No track assigned to this video yet. Each track can only activate <strong>one scene or video at a time</strong>.
                                </div>

                                <!-- Drag & Drop audio file area -->
                                <div id="video-trig-drop-zone" class="scene-trig-drop-zone" title="Drag and drop an audio file (.mp3, .wav, .aiff, .flac, etc.) here from your files/folders">
                                    📂 DRAG & DROP AUDIO FILE HERE
                                    <div style="font-size:7.5px; opacity:0.75; margin-top:2px; font-weight:400; color:#cfd6e6;">(or click to browse audio file)</div>
                                </div>
                                <input type="file" id="input-video-trig-file" accept="audio/*,.mp3,.wav,.aiff,.aif,.flac,.m4a,.aac" style="display:none;">

                                <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:6px;">
                                    <button type="button" class="btn-mini" id="btn-video-trig-use-nowplaying" style="background:rgba(0,255,204,0.14); border:1px solid #00ffcc; color:#00ffcc; font-size:8px; font-weight:800; padding:4px 7px; cursor:pointer; border-radius:3px;">
                                        🎧 USE TRACK NOW PLAYING
                                    </button>
                                    <button type="button" class="btn-mini" id="btn-video-trig-use-shazam" style="background:rgba(0,136,255,0.14); border:1px solid #0088ff; color:#00bbff; font-size:8px; font-weight:800; padding:4px 7px; cursor:pointer; border-radius:3px;">
                                        🔍 USE LAST SHAZAM MATCH
                                    </button>
                                    <button type="button" class="btn-mini" id="btn-video-trig-browse-file" style="background:rgba(255,204,0,0.14); border:1px solid #ffcc00; color:#ffcc00; font-size:8px; font-weight:800; padding:4px 7px; cursor:pointer; border-radius:3px;">
                                        📁 BROWSE FOLDER...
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
                    </div>

                    <!-- SECTION 5: 📱 TOUCH PAD / STREAM DECK FAVOURITE (BANK 2 — VIDEO SCENES) -->
                    <div class="scene-cog-card" id="video-cog-pad-fav-section">
                        <div class="scene-cog-card-header">
                            <div>
                                <div class="scene-cog-card-title">📱 IPAD TOUCH DECK / STREAM DECK FAVOURITE (BANK 2)</div>
                                <div class="scene-cog-card-desc">Pin this Cyber Cinema video loop to any Pad 01–16 on Bank 2 for instant touch/Stream Deck recall</div>
                            </div>
                        </div>
                        <div id="video-cog-pad-fav-picker" style="margin-top:6px;"></div>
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

        // Helper to ensure video custom snapshot exists
        function ensureVideoSnapshot(cfg) {
            if (!cfg.snapshot) {
                const live = (typeof getCurrentConsoleSnapshot === 'function') ? (getCurrentConsoleSnapshot(22) || {}) : {};
                cfg.snapshot = {
                    djLogo: { ...DEFAULT_SCENE_PROFILE.djLogo, ...(live.djLogo || {}) },
                    stationLogo: { ...DEFAULT_SCENE_PROFILE.stationLogo, ...(live.stationLogo || {}) },
                    flyer: { ...DEFAULT_SCENE_PROFILE.flyer, ...(live.flyer || {}) },
                    macro: { ...DEFAULT_SCENE_PROFILE.macro, ...(live.macro || {}) },
                    lighting: { ...DEFAULT_SCENE_PROFILE.lighting, ...(live.lighting || {}) }
                };
            }
            cfg.hasCustomSnapshot = true;
            return cfg.snapshot;
        }

        // Quick Logo & Branding Event Handlers (Per-Video)
        const vDjLogoToggleBtn = document.getElementById('btn-video-cog-djlogo-toggle');
        if (vDjLogoToggleBtn) {
            vDjLogoToggleBtn.addEventListener('click', () => {
                if (!activeVidObj) return;
                const cfg = ensureVideoConfig(activeVidObj);
                const snap = ensureVideoSnapshot(cfg);
                const curEnabled = snap.djLogo?.enabled !== false;
                snap.djLogo.enabled = !curEnabled;
                if (typeof activeOnSaveCallback === 'function') activeOnSaveCallback(activeVidObj);
                if (vfx && typeof vfx.getCurrentFX === 'function' && vfx.getCurrentFX() === 22 && typeof vfx.setLogoVisible === 'function') {
                    vfx.setLogoVisible(!curEnabled);
                    const btnToggleDj = document.getElementById('btn-toggle-dj-logo-top');
                    if (btnToggleDj) btnToggleDj.classList.toggle('active', !curEnabled);
                    const djPowerText = document.getElementById('dj-power-status-text');
                    if (djPowerText) djPowerText.textContent = !curEnabled ? 'ACTIVE ON' : 'OFF';
                }
                renderVideoModalState();
            });
        }

        const vPosBtns = document.querySelectorAll('#video-cog-logo-pos-pills [data-vlogopos]');
        vPosBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                if (!activeVidObj) return;
                const pos = btn.getAttribute('data-vlogopos');
                if (!pos) return;
                const cfg = ensureVideoConfig(activeVidObj);
                const snap = ensureVideoSnapshot(cfg);
                snap.djLogo.position = pos;
                if (typeof activeOnSaveCallback === 'function') activeOnSaveCallback(activeVidObj);
                if (vfx && typeof vfx.getCurrentFX === 'function' && vfx.getCurrentFX() === 22 && typeof vfx.setLogoPosition === 'function') {
                    vfx.setLogoPosition(pos);
                    document.querySelectorAll('#logo-pos-pills .mode-pill[data-pos]').forEach(p => {
                        p.classList.toggle('active', p.getAttribute('data-pos') === pos);
                    });
                }
                renderVideoModalState();
            });
        });

        const vSpinBtns = document.querySelectorAll('#video-cog-logo-spin-pills [data-vlogospin]');
        vSpinBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                if (!activeVidObj) return;
                const spin = btn.getAttribute('data-vlogospin');
                if (!spin) return;
                const cfg = ensureVideoConfig(activeVidObj);
                const snap = ensureVideoSnapshot(cfg);
                snap.djLogo.spin = spin;
                if (typeof activeOnSaveCallback === 'function') activeOnSaveCallback(activeVidObj);
                if (vfx && typeof vfx.getCurrentFX === 'function' && vfx.getCurrentFX() === 22 && typeof vfx.setLogoSpinMode === 'function') {
                    vfx.setLogoSpinMode(spin);
                    document.querySelectorAll('#logo-spin-pills .mode-pill[data-spin]').forEach(p => {
                        p.classList.toggle('active', p.getAttribute('data-spin') === spin);
                    });
                }
                renderVideoModalState();
            });
        });

        const vSpinSpeedSlider = document.getElementById('slider-video-cog-logo-spinspeed');
        if (vSpinSpeedSlider) {
            vSpinSpeedSlider.addEventListener('input', (e) => {
                if (!activeVidObj) return;
                const spd = parseFloat(e.target.value) || 0.2;
                const cfg = ensureVideoConfig(activeVidObj);
                const snap = ensureVideoSnapshot(cfg);
                snap.djLogo.spinSpeed = spd;
                const valEl = document.getElementById('video-cog-logo-spinspeed-val');
                if (valEl) valEl.textContent = `${spd.toFixed(1)}x`;
                if (typeof activeOnSaveCallback === 'function') activeOnSaveCallback(activeVidObj);
                if (vfx && typeof vfx.getCurrentFX === 'function' && vfx.getCurrentFX() === 22 && typeof vfx.setLogoSpinSpeed === 'function') {
                    vfx.setLogoSpinSpeed(spd);
                    const mainSpin = document.getElementById('slider-logo-spin-speed');
                    const mainSpinVal = document.getElementById('logo-spin-speed-val');
                    if (mainSpin) mainSpin.value = String(spd);
                    if (mainSpinVal) mainSpinVal.textContent = `${spd.toFixed(1)}x`;
                }
                renderVideoSnapshotGrid();
            });
        }

        const vScaleSlider = document.getElementById('slider-video-cog-logo-scale');
        if (vScaleSlider) {
            vScaleSlider.addEventListener('input', (e) => {
                if (!activeVidObj) return;
                const sc = parseFloat(e.target.value) || 1.0;
                const cfg = ensureVideoConfig(activeVidObj);
                const snap = ensureVideoSnapshot(cfg);
                snap.djLogo.scale = sc;
                const valEl = document.getElementById('video-cog-logo-scale-val');
                if (valEl) valEl.textContent = `${sc.toFixed(2)}x`;
                if (typeof activeOnSaveCallback === 'function') activeOnSaveCallback(activeVidObj);
                if (vfx && typeof vfx.getCurrentFX === 'function' && vfx.getCurrentFX() === 22 && typeof vfx.setLogoScale === 'function') {
                    vfx.setLogoScale(sc);
                    const mainScale = document.getElementById('slider-logo-scale');
                    const mainScaleVal = document.getElementById('logo-scale-val');
                    if (mainScale) mainScale.value = String(sc);
                    if (mainScaleVal) mainScaleVal.textContent = `${sc.toFixed(1)}x`;
                }
                renderVideoSnapshotGrid();
            });
        }

        // Video Auto-Switch Trigger event listeners
        const vTrigToggleBtn = document.getElementById('btn-video-trigger-toggle');
        const vUseNowPlayingBtn = document.getElementById('btn-video-trig-use-nowplaying');
        const vUseShazamBtn = document.getElementById('btn-video-trig-use-shazam');
        const vBrowseFileBtn = document.getElementById('btn-video-trig-browse-file');
        const vFileInput = document.getElementById('input-video-trig-file');
        const vDropZone = document.getElementById('video-trig-drop-zone');
        const vSaveManualBtn = document.getElementById('btn-video-trig-save-manual');
        const vRemoveTrackBtn = document.getElementById('btn-video-trig-remove-track');
        const vMatchFuzzyBtn = document.getElementById('btn-video-trig-match-fuzzy');
        const vMatchExactBtn = document.getElementById('btn-video-trig-match-exact');

        async function handleVideoAudioFile(file) {
            if (!file) return;
            if (typeof showToast === 'function') showToast(`📁 Reading metadata from "${file.name}"...`);
            let meta = { title: '', artist: '', album: '', bpm: 0, key: '', duration: 0, artworkUrl: null };
            try {
                meta = await extractAudioFileMetadata(file);
            } catch (e) {
                console.warn('[VideoTriggers] Metadata extraction fallback:', e);
                const parsed = parseAudioFileName(file.name);
                meta.title = parsed.title;
                meta.artist = parsed.artist;
            }
            if (!meta.title) {
                if (typeof showToast === 'function') showToast('⚠️ Could not determine track title from file name');
                return;
            }

            const key = `video_${activeBankIdx}_${activeVidIdx}`;
            const clipName = activeVidObj?.title || `Slot #${activeVidIdx + 1}`;
            const res = sceneTriggersService.assignTrack(key, {
                title: meta.title,
                artist: meta.artist || '',
                album: meta.album || '',
                bpm: meta.bpm || 0,
                key: meta.key || '',
                duration: meta.duration || 0,
                artworkUrl: meta.artworkUrl || null,
                source: 'file',
                targetType: 'video',
                targetId: { bankIdx: activeBankIdx, vidIdx: activeVidIdx },
                targetName: `Video: ${clipName}`
            });
            renderVideoTriggerState(activeBankIdx, activeVidIdx);
            if (typeof activeOnSaveCallback === 'function') activeOnSaveCallback(activeVidObj);
            if (typeof showToast === 'function') {
                const notice = res.unassignedFrom ? ` (Transferred from ${res.unassignedFrom})` : '';
                showToast(`📁 Dropped & Assigned "${meta.title}"${meta.duration ? ' (' + Math.floor(meta.duration / 60) + ':' + String(meta.duration % 60).padStart(2, '0') + ')' : ''} to Video "${clipName}"${notice}!`);
            }
        }

        const vUnassignedCard = document.getElementById('video-trig-track-unassigned-card');

        function setupVideoDropListeners(targetEl) {
            if (!targetEl) return;
            targetEl.addEventListener('dragover', (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
                if (vDropZone) vDropZone.classList.add('drag-over');
                if (vUnassignedCard) vUnassignedCard.classList.add('drag-over');
            });
            targetEl.addEventListener('dragenter', (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
                if (vDropZone) vDropZone.classList.add('drag-over');
                if (vUnassignedCard) vUnassignedCard.classList.add('drag-over');
            });
            targetEl.addEventListener('dragleave', (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (e.relatedTarget && targetEl.contains(e.relatedTarget)) return;
                if (vDropZone) vDropZone.classList.remove('drag-over');
                if (vUnassignedCard) vUnassignedCard.classList.remove('drag-over');
            });
            targetEl.addEventListener('drop', (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (vDropZone) vDropZone.classList.remove('drag-over');
                if (vUnassignedCard) vUnassignedCard.classList.remove('drag-over');
                const files = e.dataTransfer?.files;
                if (files && files.length > 0) {
                    handleVideoAudioFile(files[0]);
                }
            });
        }

        if (vBrowseFileBtn && vFileInput) {
            vBrowseFileBtn.addEventListener('click', () => {
                vFileInput.value = '';
                vFileInput.click();
            });
        }

        if (vDropZone && vFileInput) {
            vDropZone.addEventListener('click', () => {
                vFileInput.value = '';
                vFileInput.click();
            });
            setupVideoDropListeners(vDropZone);
        }

        if (vUnassignedCard) {
            setupVideoDropListeners(vUnassignedCard);
        }

        if (modalBackdrop) {
            modalBackdrop.addEventListener('dragover', (e) => {
                e.preventDefault();
                if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
            });
            modalBackdrop.addEventListener('drop', (e) => {
                e.preventDefault();
            });
        }

        if (vFileInput) {
            vFileInput.addEventListener('change', (e) => {
                const files = e.target?.files;
                if (files && files.length > 0) {
                    handleVideoAudioFile(files[0]);
                }
            });
        }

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

        if (vUseNowPlayingBtn) {
            vUseNowPlayingBtn.addEventListener('click', async () => {
                const trk = (typeof window.getCurrentOnAirTrack === 'function') ? window.getCurrentOnAirTrack() : null;
                if (!trk || !trk.title) {
                    if (typeof showToast === 'function') showToast('⚠️ No active on-air track detected from decks or player');
                    return;
                }
                let art = trk.artworkUrl || null;
                let alb = trk.album || '';
                let dur = trk.duration || 0;
                let bpm = trk.bpm || 0;
                let keySig = trk.key || '';

                if (!art || !alb || !dur) {
                    try {
                        const ext = await fetchExternalArtworkLookup(trk.title, trk.artist);
                        if (!art && ext.artworkUrl) art = ext.artworkUrl;
                        if (!alb && ext.album) alb = ext.album;
                        if (!dur && ext.duration) dur = ext.duration;
                    } catch (e) { }
                }

                const key = `video_${activeBankIdx}_${activeVidIdx}`;
                const clipName = activeVidObj?.title || `Slot #${activeVidIdx + 1}`;
                const res = sceneTriggersService.assignTrack(key, {
                    title: trk.title,
                    artist: trk.artist || '',
                    album: alb,
                    bpm: bpm,
                    key: keySig,
                    duration: dur,
                    artworkUrl: art,
                    source: 'deck',
                    targetType: 'video',
                    targetId: { bankIdx: activeBankIdx, vidIdx: activeVidIdx },
                    targetName: `Video: ${clipName}`
                });
                renderVideoTriggerState(activeBankIdx, activeVidIdx);
                if (typeof activeOnSaveCallback === 'function') activeOnSaveCallback(activeVidObj);
                if (typeof showToast === 'function') {
                    const notice = res.unassignedFrom ? ` (Transferred from ${res.unassignedFrom})` : '';
                    showToast(`🎯 Assigned "${trk.title}" to Video "${clipName}"${notice}!`);
                }
            });
        }

        if (vUseShazamBtn) {
            vUseShazamBtn.addEventListener('click', async () => {
                const trk = (typeof window.getLastShazamTrack === 'function') ? window.getLastShazamTrack() : null;
                if (!trk || !trk.title) {
                    if (typeof showToast === 'function') showToast('⚠️ No recent Shazam track match available. Run Shazam recognition first!');
                    return;
                }
                let art = trk.artworkUrl || null;
                let alb = trk.album || '';
                let dur = trk.duration || 0;
                let bpm = trk.bpm || 0;
                let keySig = trk.key || '';

                if (!art || !alb || !dur) {
                    try {
                        const ext = await fetchExternalArtworkLookup(trk.title, trk.artist);
                        if (!art && ext.artworkUrl) art = ext.artworkUrl;
                        if (!alb && ext.album) alb = ext.album;
                        if (!dur && ext.duration) dur = ext.duration;
                    } catch (e) { }
                }

                const key = `video_${activeBankIdx}_${activeVidIdx}`;
                const clipName = activeVidObj?.title || `Slot #${activeVidIdx + 1}`;
                const res = sceneTriggersService.assignTrack(key, {
                    title: trk.title,
                    artist: trk.artist || '',
                    album: alb,
                    bpm: bpm,
                    key: keySig,
                    duration: dur,
                    artworkUrl: art,
                    source: 'shazam',
                    targetType: 'video',
                    targetId: { bankIdx: activeBankIdx, vidIdx: activeVidIdx },
                    targetName: `Video: ${clipName}`
                });
                renderVideoTriggerState(activeBankIdx, activeVidIdx);
                if (typeof activeOnSaveCallback === 'function') activeOnSaveCallback(activeVidObj);
                if (typeof showToast === 'function') {
                    const notice = res.unassignedFrom ? ` (Transferred from ${res.unassignedFrom})` : '';
                    showToast(`🎯 Assigned Shazam track "${trk.title}" to Video "${clipName}"${notice}!`);
                }
            });
        }

        if (vSaveManualBtn) {
            vSaveManualBtn.addEventListener('click', async () => {
                const titleIn = document.getElementById('input-video-trig-track-title');
                const artistIn = document.getElementById('input-video-trig-track-artist');
                const titleVal = titleIn?.value?.trim();
                const artistVal = artistIn?.value?.trim() || '';
                if (!titleVal) {
                    if (typeof showToast === 'function') showToast('⚠️ Please enter a track title');
                    return;
                }

                let art = null;
                let alb = '';
                let dur = 0;
                try {
                    const ext = await fetchExternalArtworkLookup(titleVal, artistVal);
                    if (ext.artworkUrl) art = ext.artworkUrl;
                    if (ext.album) alb = ext.album;
                    if (ext.duration) dur = ext.duration;
                } catch (e) { }

                const key = `video_${activeBankIdx}_${activeVidIdx}`;
                const clipName = activeVidObj?.title || `Slot #${activeVidIdx + 1}`;
                const res = sceneTriggersService.assignTrack(key, {
                    title: titleVal,
                    artist: artistVal,
                    album: alb,
                    duration: dur,
                    artworkUrl: art,
                    source: 'manual',
                    targetType: 'video',
                    targetId: { bankIdx: activeBankIdx, vidIdx: activeVidIdx },
                    targetName: `Video: ${clipName}`
                });
                renderVideoTriggerState(activeBankIdx, activeVidIdx);
                if (typeof activeOnSaveCallback === 'function') activeOnSaveCallback(activeVidObj);
                if (typeof showToast === 'function') {
                    const notice = res.unassignedFrom ? ` (Transferred from ${res.unassignedFrom})` : '';
                    showToast(`🎯 Assigned "${titleVal}" to Video "${clipName}"${notice}!`);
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

        // Disarm Cooldown Slider, Presets & Immediate Re-Arm for Videos
        const vCdSlider = document.getElementById('slider-video-trig-cooldown');
        const vCdDisp = document.getElementById('video-trig-cooldown-display');
        if (vCdSlider) {
            vCdSlider.addEventListener('input', (e) => {
                const mins = Math.max(1, Math.min(30, parseInt(e.target.value, 10) || 5));
                if (vCdDisp) vCdDisp.textContent = `${mins} MIN`;
                document.querySelectorAll('.video-trig-cooldown-preset').forEach(btn => {
                    btn.classList.toggle('active', parseInt(btn.getAttribute('data-mins'), 10) === mins);
                });
                sceneTriggersService.setCooldownMinutes(`video_${activeBankIdx}_${activeVidIdx}`, mins);
            });
        }

        document.querySelectorAll('.video-trig-cooldown-preset').forEach(btn => {
            btn.addEventListener('click', () => {
                const mins = parseInt(btn.getAttribute('data-mins'), 10) || 5;
                if (vCdSlider) vCdSlider.value = mins;
                if (vCdDisp) vCdDisp.textContent = `${mins} MIN`;
                document.querySelectorAll('.video-trig-cooldown-preset').forEach(b => {
                    b.classList.toggle('active', parseInt(b.getAttribute('data-mins'), 10) === mins);
                });
                sceneTriggersService.setCooldownMinutes(`video_${activeBankIdx}_${activeVidIdx}`, mins);
            });
        });

        const vRearmBtn = document.getElementById('btn-video-trig-rearm-now');
        if (vRearmBtn) {
            vRearmBtn.addEventListener('click', () => {
                const key = `video_${activeBankIdx}_${activeVidIdx}`;
                sceneTriggersService.clearCooldown(key);
                renderVideoTriggerState(activeBankIdx, activeVidIdx);
                if (typeof showToast === 'function') {
                    showToast(`⚡ Trigger Re-Armed immediately for Video "${activeVidObj?.title || 'Clip'}"!`);
                }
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
        cfg.speed = Math.max(0.1, Math.min(3.0, Number(spd) || 1.0));
        const valEl = document.getElementById('video-cog-speed-val');
        if (valEl) {
            const desc = Math.abs(cfg.speed - 1.0) < 0.03 ? '(Default)' : (cfg.speed < 1.0 ? '(Slow-Mo)' : '(Fast)');
            valEl.textContent = `${cfg.speed.toFixed(2)}x ${desc}`;
        }
        document.querySelectorAll('#video-cog-speed-presets .scene-cog-preset-btn').forEach(btn => {
            const p = parseFloat(btn.getAttribute('data-vspeed'));
            btn.classList.toggle('active', Math.abs(p - cfg.speed) < 0.03);
        });
        if (vfx && typeof vfx.setVideoSpeed === 'function') {
            vfx.setVideoSpeed(cfg.speed);
        }
        if (typeof window.broadcastSync === 'function') {
            window.broadcastSync({ type: 'set_cyber_video_speed', speed: cfg.speed });
        }
        if (typeof activeOnSaveCallback === 'function') activeOnSaveCallback(activeVidObj);
        if (window.sceneConfigCogCtrl && typeof window.sceneConfigCogCtrl.updateActiveSceneBanner === 'function') {
            window.sceneConfigCogCtrl.updateActiveSceneBanner();
        }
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

        // Calculate modifications against default factory profile for green highlighting
        const def = DEFAULT_SCENE_PROFILE;
        const modDjLogo = Boolean(dj.enabled) !== Boolean(def.djLogo.enabled) || (dj.position || 'center') !== (def.djLogo.position || 'center');
        const modDjSpin = (dj.spin || 'off') !== (def.djLogo.spin || 'off') || Math.abs((dj.spinSpeed ?? 1) - (def.djLogo.spinSpeed ?? 1)) > 0.05 || Math.abs((dj.scale ?? 1) - (def.djLogo.scale ?? 1)) > 0.05;
        const modStLogo = Boolean(st.enabled) !== Boolean(def.stationLogo.enabled) || (st.position || 'top-right') !== (def.stationLogo.position || 'top-right') || Math.abs((st.scale ?? 1) - (def.stationLogo.scale ?? 1)) > 0.05;
        const modFlyer = Boolean(fl.enabled) !== Boolean(def.flyer.enabled) || (fl.position || 'bottom-right') !== (def.flyer.position || 'bottom-right') || Math.abs((fl.scale ?? 0.85) - (def.flyer.scale ?? 0.85)) > 0.05;

        const modPlayTime = (cfg.playTimeSec || 0) > 0;
        const modLoop = !cfg.loop; // Default is ON
        const modSpeed = Math.abs((cfg.speed || 1.0) - 1.0) > 0.03;
        const modGain = Math.abs((mc.gain ?? 1) - (def.macro?.gain ?? 1.0)) > 0.05;
        const modSens = Math.abs((mc.sens ?? 1) - (def.macro?.sens ?? 1.0)) > 0.05;
        const modBloom = Math.abs((mc.bloom ?? 0.35) - (def.macro?.bloom ?? 0.35)) > 0.02;

        const modHueSync = Boolean(lt.hueSync) !== Boolean(def.lighting.hueSync) || (lt.hueMode || 'auto') !== (def.lighting.hueMode || 'screen_colors');
        const modHueIntensity = Math.abs((lt.hueIntensity ?? 85) - (def.lighting.hueIntensity ?? 100)) > 1 || Math.abs((lt.hueMinBri ?? 15) - (def.lighting.hueMinBri ?? 5)) > 1;
        const modKickStrobe = Boolean(lt.hueKickStrobe) !== Boolean(def.lighting.hueKickStrobe);
        const modDmx = (lt.dmxUniverse ?? 1) !== (def.lighting.dmxUniverse ?? 1) || Math.abs((lt.dmxMaster ?? 85) - (def.lighting.dmxMaster ?? 100)) > 1;

        const hasModLogos = modDjLogo || modDjSpin || modStLogo || modFlyer;
        const hasModMacro = modPlayTime || modLoop || modSpeed || modGain || modSens || modBloom;
        const hasModLighting = modHueSync || modHueIntensity || modKickStrobe || modDmx;

        gridEl.innerHTML = `
            <div class="scene-cog-snap-col ${hasModLogos ? 'has-modified' : ''}">
                <div class="scene-cog-snap-heading">🎨 Logos & Spin ${hasModLogos ? '<span style="color:#00ffcc; font-size:7px;">● MODIFIED</span>' : ''}</div>
                <div class="scene-cog-snap-row ${modDjLogo ? 'is-modified' : ''}"><span>DJ Logo:</span> <strong>${dj.enabled ? 'ON' : 'OFF'} • ${(dj.position || 'center').toUpperCase()}${modDjLogo ? ' ●' : ''}</strong></div>
                <div class="scene-cog-snap-row ${modDjSpin ? 'is-modified' : ''}"><span>DJ Spin / Size:</span> <strong>${(dj.spin || 'off').toUpperCase()} (${Number(dj.spinSpeed ?? 1).toFixed(1)}x) • ${Number(dj.scale ?? 1).toFixed(2)}x${modDjSpin ? ' ●' : ''}</strong></div>
                <div class="scene-cog-snap-row ${modStLogo ? 'is-modified' : ''}"><span>Station Logo:</span> <strong>${st.enabled ? 'ON' : 'OFF'} • ${(st.position || 'top-right').toUpperCase()} (${Number(st.scale ?? 1).toFixed(2)}x)${modStLogo ? ' ●' : ''}</strong></div>
                <div class="scene-cog-snap-row ${modFlyer ? 'is-modified' : ''}"><span>Promo Flyer:</span> <strong>${fl.enabled ? 'ON' : 'OFF'} • ${(fl.position || 'center').toUpperCase()} (${Number(fl.scale ?? 1).toFixed(2)}x)${modFlyer ? ' ●' : ''}</strong></div>
            </div>
            <div class="scene-cog-snap-col ${hasModMacro ? 'has-modified' : ''}">
                <div class="scene-cog-snap-heading">🎬 Video & Macro ${hasModMacro ? '<span style="color:#00ffcc; font-size:7px;">● MODIFIED</span>' : ''}</div>
                <div class="scene-cog-snap-row ${modPlayTime ? 'is-modified' : ''}"><span>Play Time:</span> <strong>${cfg.playTimeSec > 0 ? cfg.playTimeSec + 's' : 'Full Length'}${modPlayTime ? ' ●' : ''}</strong></div>
                <div class="scene-cog-snap-row ${(modLoop || modSpeed) ? 'is-modified' : ''}"><span>Loop / Speed:</span> <strong>${cfg.loop ? 'LOOP ON' : 'ONCE'} • ${Number(cfg.speed ?? 1).toFixed(2)}x${(modLoop || modSpeed) ? ' ●' : ''}</strong></div>
                <div class="scene-cog-snap-row ${(modGain || modSens) ? 'is-modified' : ''}"><span>Gain / Sens:</span> <strong>${Number(mc.gain ?? 1).toFixed(1)}x / ${Number(mc.sens ?? 1).toFixed(1)}x${(modGain || modSens) ? ' ●' : ''}</strong></div>
                <div class="scene-cog-snap-row ${modBloom ? 'is-modified' : ''}"><span>Bloom Glow:</span> <strong>${Number(mc.bloom ?? 0.35).toFixed(2)}x${modBloom ? ' ●' : ''}</strong></div>
            </div>
            <div class="scene-cog-snap-col ${hasModLighting ? 'has-modified' : ''}">
                <div class="scene-cog-snap-heading">💡 Hue & DMX Rig ${hasModLighting ? '<span style="color:#00ffcc; font-size:7px;">● MODIFIED</span>' : ''}</div>
                <div class="scene-cog-snap-row ${modHueSync ? 'is-modified' : ''}"><span>Philips Hue:</span> <strong>${lt.hueSync ? 'SYNC ON' : 'OFF'} (${lt.hueMode || 'auto'})${modHueSync ? ' ●' : ''}</strong></div>
                <div class="scene-cog-snap-row ${modHueIntensity ? 'is-modified' : ''}"><span>Hue Punch / Floor:</span> <strong>${lt.hueIntensity ?? 85}% / ${lt.hueMinBri ?? 15}%${modHueIntensity ? ' ●' : ''}</strong></div>
                <div class="scene-cog-snap-row ${modKickStrobe ? 'is-modified' : ''}"><span>Kick Strobe:</span> <strong>${lt.hueKickStrobe ? 'ACTIVE' : 'OFF'}${modKickStrobe ? ' ●' : ''}</strong></div>
                <div class="scene-cog-snap-row ${modDmx ? 'is-modified' : ''}"><span>DMX Universe ${lt.dmxUniverse ?? 1}:</span> <strong>${lt.dmxMaster ?? 85}% Dimmer${modDmx ? ' ●' : ''}</strong></div>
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

        // Quick Logo & Branding Section (Per-Video)
        const liveSnap = (typeof getCurrentConsoleSnapshot === 'function') ? (getCurrentConsoleSnapshot(22) || {}) : {};
        const snap = (cfg.hasCustomSnapshot && cfg.snapshot) ? cfg.snapshot : liveSnap;
        const djLogo = snap.djLogo || DEFAULT_SCENE_PROFILE.djLogo;
        const isDjLogoOn = djLogo.enabled !== false;
        const djLogoToggleBtn = document.getElementById('btn-video-cog-djlogo-toggle');
        if (djLogoToggleBtn) {
            djLogoToggleBtn.textContent = isDjLogoOn ? '🎧 DJ LOGO: ON' : '🎧 DJ LOGO: OFF';
            djLogoToggleBtn.style.background = isDjLogoOn ? 'rgba(0,255,204,0.18)' : 'rgba(255,255,255,0.06)';
            djLogoToggleBtn.style.color = isDjLogoOn ? '#00ffcc' : 'rgba(255,255,255,0.5)';
            djLogoToggleBtn.style.borderColor = isDjLogoOn ? '#00ffcc' : 'rgba(255,255,255,0.15)';
        }
        const curPos = djLogo.position || 'center';
        const posLabel = document.getElementById('video-cog-logo-pos-label');
        if (posLabel) posLabel.textContent = curPos.toUpperCase();
        document.querySelectorAll('#video-cog-logo-pos-pills [data-vlogopos]').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-vlogopos') === curPos);
        });

        const curSpin = djLogo.spin || 'off';
        const spinLabel = document.getElementById('video-cog-logo-spin-label');
        if (spinLabel) spinLabel.textContent = curSpin.toUpperCase();
        document.querySelectorAll('#video-cog-logo-spin-pills [data-vlogospin]').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-vlogospin') === curSpin);
        });

        const spinSpeed = djLogo.spinSpeed !== undefined ? Number(djLogo.spinSpeed) : 0.2;
        const spinSpeedSlider = document.getElementById('slider-video-cog-logo-spinspeed');
        const spinSpeedVal = document.getElementById('video-cog-logo-spinspeed-val');
        if (spinSpeedSlider) spinSpeedSlider.value = String(spinSpeed);
        if (spinSpeedVal) spinSpeedVal.textContent = `${spinSpeed.toFixed(1)}x`;

        const logoScale = djLogo.scale !== undefined ? Number(djLogo.scale) : 1.0;
        const logoScaleSlider = document.getElementById('slider-video-cog-logo-scale');
        const logoScaleVal = document.getElementById('video-cog-logo-scale-val');
        if (logoScaleSlider) logoScaleSlider.value = String(logoScale);
        if (logoScaleVal) logoScaleVal.textContent = `${logoScale.toFixed(2)}x`;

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
            if (sourceTag) {
                const src = cfg.track.source || 'DECK';
                sourceTag.textContent = src === 'file' ? 'AUDIO FILE' : src.toUpperCase();
            }

            // Cover Art Image / Vinyl Fallback
            const artImg = document.getElementById('video-trig-track-art-img');
            const artFallback = document.getElementById('video-trig-track-art-fallback');
            if (artImg && artFallback) {
                if (cfg.track.artworkUrl) {
                    artImg.src = cfg.track.artworkUrl;
                    artImg.style.display = 'block';
                    artFallback.style.display = 'none';
                } else {
                    artImg.src = '';
                    artImg.style.display = 'none';
                    artFallback.style.display = 'block';
                }
            }

            // Album
            const albumEl = document.getElementById('video-trig-track-album');
            if (albumEl) {
                if (cfg.track.album) {
                    albumEl.textContent = `Album: ${cfg.track.album}`;
                    albumEl.style.display = 'block';
                } else {
                    albumEl.style.display = 'none';
                }
            }

            // Metadata Badges: Length, BPM, Key
            const durBadge = document.getElementById('video-trig-badge-duration');
            const bpmBadge = document.getElementById('video-trig-badge-bpm');
            const keyBadge = document.getElementById('video-trig-badge-key');
            const durSec = Number(cfg.track.duration) || 0;
            if (durBadge) {
                if (durSec > 0) {
                    const m = Math.floor(durSec / 60);
                    const s = String(durSec % 60).padStart(2, '0');
                    durBadge.textContent = `⏱ ${m}:${s}`;
                    durBadge.style.display = 'inline-block';
                } else {
                    durBadge.style.display = 'none';
                }
            }
            if (bpmBadge) {
                const bVal = Number(cfg.track.bpm) || 0;
                if (bVal > 0) {
                    bpmBadge.textContent = `⚡ ${bVal} BPM`;
                    bpmBadge.style.display = 'inline-block';
                } else {
                    bpmBadge.style.display = 'none';
                }
            }
            if (keyBadge) {
                if (cfg.track.key) {
                    keyBadge.textContent = `🎹 ${cfg.track.key}`;
                    keyBadge.style.display = 'inline-block';
                } else {
                    keyBadge.style.display = 'none';
                }
            }

            // Dynamic Action & Trigger Explanation Banner
            const explEl = document.getElementById('video-trig-action-explanation');
            if (explEl) {
                const clipName = activeVidObj?.title || `Slot #${(vidIdx ?? 0) + 1}`;
                if (durSec > 0) {
                    const m = Math.floor(durSec / 60);
                    const s = String(durSec % 60).padStart(2, '0');
                    explEl.innerHTML = `🎯 <strong>Tier 1 Multi-Point Trigger Active:</strong> When <em>"${cfg.track.title}"</em> plays on any deck (matching Title, Artist & Duration ~${m}:${s}), VFX Studio will automatically switch to <strong>Scene 23: Cyber Cinema</strong> and cue Video Clip <strong>"${clipName}"</strong>.`;
                } else {
                    explEl.innerHTML = `🎯 <strong>Tier 2 Fuzzy Trigger Active:</strong> When <em>"${cfg.track.title}"</em> plays on any deck, VFX Studio will automatically switch to <strong>Scene 23: Cyber Cinema</strong> and cue Video Clip <strong>"${clipName}"</strong>.`;
                }
            }

            if (matchFuzzyBtn) matchFuzzyBtn.classList.toggle('active', cfg.track.matchMode !== 'exact');
            if (matchExactBtn) matchExactBtn.classList.toggle('active', cfg.track.matchMode === 'exact');

            // Disarm Cooldown & Live Countdown Rendering for Video Trigger
            const cooldownSlider = document.getElementById('slider-video-trig-cooldown');
            const cooldownDisp = document.getElementById('video-trig-cooldown-display');
            const presetBtns = document.querySelectorAll('.video-trig-cooldown-preset');
            const cdBanner = document.getElementById('video-trig-cooldown-status-banner');
            const cdTimerText = document.getElementById('video-trig-cooldown-timer-text');

            const cdMins = Number(cfg.cooldownMinutes) || 5;
            if (cooldownSlider) cooldownSlider.value = cdMins;
            if (cooldownDisp) cooldownDisp.textContent = `${cdMins} MIN`;
            if (presetBtns) {
                presetBtns.forEach(btn => {
                    btn.classList.toggle('active', parseInt(btn.getAttribute('data-mins'), 10) === cdMins);
                });
            }

            const remSec = sceneTriggersService.getCooldownRemainingSec(key);
            if (remSec > 0 && cfg.enabled) {
                if (cdBanner) cdBanner.style.display = 'flex';
                const m = Math.floor(remSec / 60);
                const s = String(remSec % 60).padStart(2, '0');
                if (cdTimerText) cdTimerText.textContent = `${String(m).padStart(2, '0')}:${s} REMAINING`;
                if (trigStatusBadge) {
                    trigStatusBadge.textContent = `⏳ COOLDOWN (${String(m).padStart(2, '0')}:${s})`;
                    trigStatusBadge.className = 'scene-cog-val-badge';
                    trigStatusBadge.style.color = '#ffaa00';
                    trigStatusBadge.style.borderColor = 'rgba(255, 170, 0, 0.6)';
                }
            } else {
                if (cdBanner) cdBanner.style.display = 'none';
            }
        }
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
            const vPadPickerEl = document.getElementById('video-cog-pad-fav-picker');
            if (vPadPickerEl && window.padDeckManager && typeof window.padDeckManager.renderVideoPadFavoritePicker === 'function') {
                window.padDeckManager.renderVideoPadFavoritePicker(vPadPickerEl, activeVidObj, activeBankIdx, activeVidIdx);
            }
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
    setInterval(() => {
        if (modalBackdrop && (modalBackdrop.classList.contains('active') || modalBackdrop.classList.contains('open') || modalBackdrop.style.display === 'flex')) {
            renderVideoTriggerState(activeBankIdx, activeVidIdx);
        }
    }, 1000);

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

