// =========================================================================
// PER-SCENE CONFIGURATION COG MODAL & ACTIVE SCENE BANNER CONTROLLER
// Modular UI controller for per-scene effect speed, Hellfire handover
// tolerance, "Remember Config" snapshot saving, and per-scene factory reset.
// =========================================================================

import { SCENE_METADATA, DEFAULT_SCENE_PROFILE, getDefaultProfileForScene, REACTIVE_TAG_DEFINITIONS, SceneProfileManager } from '../scene-profiles.js';
import { sceneTriggersService, parseAudioFileName } from '../services/scene-triggers.js';
import { extractAudioFileMetadata, fetchExternalArtworkLookup } from '../services/audio-metadata.js';
import { getDjProfile, getDerivedDjName, getCleanTrackTitle, onDjProfileChange } from '../services/dj-profile.js';

export function initSceneConfigCogController({
    vfx,
    getCurrentConsoleSnapshot,
    applySceneProfile,
    selectFX,
    switchTab,
    showToast
}) {
    let activeConfigSceneId = 0;
    let modalBackdrop = null;

    function isDeckReactiveLockedScene(sceneId) {
        // All 26 graphic and video scenes now support persistent speed adjustment (deck telemetry & atomic clock digits stay 1:1)
        return false;
    }

    function getSceneMeta(sceneId) {
        const idx = Number(sceneId) || 0;
        return SCENE_METADATA.find(s => s.id === idx) || {
            id: idx,
            name: `Scene ${String(idx + 1).padStart(2, '0')}`,
            hotkey: String(idx + 1),
            category: 'fx',
            categoryLabel: 'Visual FX',
            icon: '✨',
            reactiveTags: ['audio_fft'],
            summary: 'Live 3D audio-reactive visual scene'
        };
    }

    // -------------------------------------------------------------------------
    // 1. Inject Cog Wheel (⚙️) & Memory Badge on Every FX Bank Scene Card
    // -------------------------------------------------------------------------
    function injectCogButtonsOnSceneCards() {
        const cards = document.querySelectorAll('.fx-pane-card');
        cards.forEach(card => {
            const fxId = parseInt(card.getAttribute('data-fx'), 10);
            if (isNaN(fxId)) return;

            const topRow = card.querySelector('.fx-pane-card-top');
            if (!topRow) return;

            if (!card.querySelector('.fx-card-cog-btn')) {
                const rightCluster = document.createElement('div');
                rightCluster.className = 'fx-card-top-right';

                const catTag = topRow.querySelector('.fx-pane-cat-tag');
                if (catTag) {
                    rightCluster.appendChild(catTag);
                }

                const memBadge = document.createElement('span');
                memBadge.className = 'fx-card-memory-badge';
                memBadge.dataset.fxMem = String(fxId);
                memBadge.title = 'Custom scene configuration saved in memory';
                memBadge.textContent = '★';
                rightCluster.appendChild(memBadge);

                const trigBadge = document.createElement('span');
                trigBadge.className = 'fx-card-trigger-badge';
                trigBadge.dataset.fxTrig = String(fxId);
                trigBadge.title = 'Auto-Switch Trigger Armed';
                trigBadge.textContent = '🎯';
                trigBadge.setAttribute('onclick', `event.stopPropagation(); event.preventDefault(); if(window.openSceneConfigModal) window.openSceneConfigModal(${fxId});`);
                rightCluster.appendChild(trigBadge);

                const cogBtn = document.createElement('button');
                cogBtn.type = 'button';
                cogBtn.className = 'fx-card-cog-btn';
                cogBtn.dataset.fxCog = String(fxId);
                cogBtn.title = `Configure Scene ${String(fxId + 1).padStart(2, '0')} Settings (Speed, Branding Memory, Macro & Lighting)`;
                cogBtn.innerHTML = '⚙️';
                cogBtn.setAttribute('onclick', `event.stopPropagation(); event.preventDefault(); if(window.openSceneConfigModal) window.openSceneConfigModal(${fxId});`);
                cogBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    openSceneConfigModal(fxId);
                });

                rightCluster.appendChild(cogBtn);
                topRow.appendChild(rightCluster);
            }
        });

        refreshAllSceneCardBadges();
    }

    function refreshAllSceneCardBadges() {
        const cards = document.querySelectorAll('.fx-pane-card');
        cards.forEach(card => {
            const fxId = parseInt(card.getAttribute('data-fx'), 10);
            if (isNaN(fxId)) return;
            const isCustom = SceneProfileManager.isCustomized(fxId);
            const profile = SceneProfileManager.getProfile(fxId);
            const speed = profile?.fx?.speed ?? (vfx?.getSceneSpeed ? vfx.getSceneSpeed(fxId) : 1.0);
            const hasCustomSpeed = !isDeckReactiveLockedScene(fxId) && Math.abs(speed - 1.0) > 0.04;

            const memBadge = card.querySelector('.fx-card-memory-badge');
            if (memBadge) {
                if (isCustom || hasCustomSpeed) {
                    memBadge.classList.add('visible');
                    memBadge.textContent = hasCustomSpeed ? `${Number(speed).toFixed(1)}x` : '★ MEM';
                } else {
                    memBadge.classList.remove('visible');
                }
            }

            const cogBtn = card.querySelector('.fx-card-cog-btn');
            if (cogBtn) {
                cogBtn.classList.toggle('customized', Boolean(isCustom || hasCustomSpeed));
            }

            const trigBadge = card.querySelector('.fx-card-trigger-badge');
            if (trigBadge) {
                const key = `scene_${fxId}`;
                const trigCfg = sceneTriggersService.getTrigger(key);
                const isArmed = Boolean(trigCfg && trigCfg.enabled && (
                    (trigCfg.mode === 'track' && trigCfg.track?.title) ||
                    trigCfg.mode === 'bpm' ||
                    trigCfg.mode === 'drop'
                ));
                const remSec = sceneTriggersService.getCooldownRemainingSec(key);
                const isCooling = isArmed && remSec > 0;
                trigBadge.classList.toggle('visible', isArmed);
                trigBadge.classList.toggle('cooldown', isCooling);
                if (isCooling) {
                    const m = Math.floor(remSec / 60);
                    const s = String(remSec % 60).padStart(2, '0');
                    trigBadge.textContent = '⏳';
                    trigBadge.title = `Auto-Switch Cooldown: ${m}:${s} remaining before re-arming on "${trigCfg.track?.title || ''}"`;
                } else {
                    trigBadge.textContent = '🎯';
                    if (isArmed && trigCfg.mode === 'track') {
                        trigBadge.title = `Auto-Switch on: "${trigCfg.track.title}"`;
                    } else if (isArmed && trigCfg.mode === 'bpm') {
                        trigBadge.title = `Auto-Switch on BPM: ${trigCfg.bpm.min}–${trigCfg.bpm.max}`;
                    } else if (isArmed && trigCfg.mode === 'drop') {
                        trigBadge.title = `Auto-Switch on Drop Surge: ${trigCfg.drop.minEnergy}x`;
                    }
                }
            }
        });
    }

    // -------------------------------------------------------------------------
    // 2. Update Active Scene Banner on Live Performance Console (#pane-perform)
    // -------------------------------------------------------------------------
    function updateActiveSceneBanner(sceneId) {
        const idx = (sceneId !== undefined && sceneId !== null)
            ? Number(sceneId)
            : ((vfx && typeof vfx.getCurrentFX === 'function') ? vfx.getCurrentFX() : 0);

        const meta = getSceneMeta(idx);
        const sceneNumStr = String(idx + 1).padStart(2, '0');
        const isCustom = SceneProfileManager.isCustomized(idx);
        const profile = SceneProfileManager.getProfile(idx);
        const speed = (idx === 22 && window.videoPlaybackManager && typeof window.videoPlaybackManager.getActiveVideoSpeed === 'function')
            ? window.videoPlaybackManager.getActiveVideoSpeed()
            : (profile?.fx?.speed ?? (vfx?.getSceneSpeed ? vfx.getSceneSpeed(idx) : 1.0));

        const iconEl = document.getElementById('active-scene-banner-icon');
        const labelEl = document.getElementById('active-scene-banner-label');
        const titleEl = document.getElementById('video-quick-title');
        const subEl = document.getElementById('active-scene-banner-sub');
        const memPillEl = document.getElementById('active-scene-memory-pill');
        const speedPillEl = document.getElementById('active-scene-speed-pill');
        const videoBtnEl = document.getElementById('btn-open-video-manager');
        const cogBtnEl = document.getElementById('btn-active-scene-cog');
        const trigPillEl = document.getElementById('active-scene-trigger-pill');

        if (trigPillEl) {
            const key = `scene_${idx}`;
            const trigCfg = sceneTriggersService.getTrigger(key);
            const isArmed = Boolean(trigCfg && trigCfg.enabled && (
                (trigCfg.mode === 'track' && trigCfg.track?.title) ||
                trigCfg.mode === 'bpm' ||
                trigCfg.mode === 'drop'
            ));
            const remSec = sceneTriggersService.getCooldownRemainingSec(key);
            const isCooling = isArmed && remSec > 0;
            trigPillEl.style.display = isArmed ? 'inline-block' : 'none';
            trigPillEl.classList.toggle('cooldown', isCooling);
            if (isCooling) {
                const m = Math.floor(remSec / 60);
                const s = String(remSec % 60).padStart(2, '0');
                trigPillEl.textContent = `⏳ COOLDOWN (${m}:${s})`;
                trigPillEl.title = `Auto-Switch Cooldown: ${m}:${s} remaining before re-arming on "${trigCfg.track?.title || ''}"`;
            } else {
                trigPillEl.textContent = '🎯 AUTO-TRIGGER';
                if (isArmed && trigCfg.mode === 'track') {
                    trigPillEl.title = `Auto-Switch armed on track: "${trigCfg.track.title}"`;
                }
            }
        }

        if (iconEl) iconEl.textContent = meta.icon || '✨';
        if (labelEl) {
            labelEl.textContent = `SCENE ${sceneNumStr} [${meta.hotkey}]`;
        }
        if (titleEl) {
            titleEl.textContent = `${meta.name}`;
        }
        if (subEl) {
            const tags = (meta.reactiveTags || [])
                .map(t => REACTIVE_TAG_DEFINITIONS[t]?.label || t)
                .join(' • ');
            subEl.textContent = `${meta.categoryLabel || 'Visual FX'}${tags ? ' • ' + tags : ''}`;
        }
        if (memPillEl) {
            if (isCustom) {
                memPillEl.textContent = '★ SAVED CONFIG';
                memPillEl.className = 'active-scene-pill custom';
            } else {
                memPillEl.textContent = 'DEFAULT';
                memPillEl.className = 'active-scene-pill';
            }
        }
        if (speedPillEl) {
            if (idx === 3) {
                const thresh = Math.round((vfx?.getHandoverThreshold ? vfx.getHandoverThreshold() : 0.85) * 100);
                speedPillEl.textContent = `⚡ ${Number(speed).toFixed(2)}x • 🎚️ ${thresh}%`;
            } else {
                speedPillEl.textContent = `⚡ ${Number(speed).toFixed(2)}x`;
            }
        }

        // Sync Perform Console inline Live Speed Strip for active graphic scene or active video clip
        const quickSpeedLabel = document.getElementById('active-speed-bar-label');
        const quickSpeedSlider = document.getElementById('slider-active-scene-speed');
        const quickSpeedVal = document.getElementById('active-scene-speed-bar-val');
        if (quickSpeedLabel) {
            quickSpeedLabel.textContent = (idx === 22) ? '🎬 VID SPEED' : '⚡ SPEED';
        }
        if (quickSpeedSlider) {
            quickSpeedSlider.value = String(Number(speed).toFixed(2));
        }
        if (quickSpeedVal) {
            quickSpeedVal.textContent = `${Number(speed).toFixed(2)}x`;
            quickSpeedVal.style.color = Math.abs(speed - 1.0) > 0.03 ? '#ffaa00' : '#00ffcc';
        }
        document.querySelectorAll('#active-scene-speed-presets .active-speed-preset-btn').forEach(btn => {
            const p = parseFloat(btn.getAttribute('data-quick-speed'));
            btn.classList.toggle('active', Math.abs(p - speed) < 0.03);
        });
        if (videoBtnEl) {
            // Show quick video library button prominently when on Scene 23, or compactly otherwise
            videoBtnEl.style.display = (idx === 22) ? 'inline-flex' : 'none';
        }
        if (cogBtnEl) {
            cogBtnEl.dataset.sceneId = String(idx);
            cogBtnEl.classList.toggle('customized', isCustom);
            cogBtnEl.title = `Configure Scene ${sceneNumStr}: ${meta.name} (Speed, Branding Memory, Macro & Lighting)`;
        }
    }

    // -------------------------------------------------------------------------
    // 3. Build & Manage Scene Configuration Pop-Out Modal
    // -------------------------------------------------------------------------
    function ensureModalDOM() {
        if (modalBackdrop) return modalBackdrop;
        modalBackdrop = document.getElementById('scene-cog-modal-backdrop');
        if (modalBackdrop) return modalBackdrop;

        modalBackdrop = document.createElement('div');
        modalBackdrop.id = 'scene-cog-modal-backdrop';
        modalBackdrop.className = 'scene-cog-modal-backdrop';
        modalBackdrop.innerHTML = `
            <div class="scene-cog-modal" role="dialog" aria-modal="true" aria-labelledby="scene-cog-modal-title">
                <div class="scene-cog-header">
                    <div class="scene-cog-header-left">
                        <div class="scene-cog-icon-box" id="scene-cog-icon">✨</div>
                        <div>
                            <div class="scene-cog-eyebrow" id="scene-cog-eyebrow">SCENE 01 CONFIGURATION • HOTKEY [1]</div>
                            <div class="scene-cog-title" id="scene-cog-modal-title">Scene 01: 3D Studio EQ</div>
                            <div class="scene-cog-subtitle" id="scene-cog-subtitle">Equalizers & Decks</div>
                        </div>
                    </div>
                    <div class="scene-cog-header-right">
                        <span class="scene-cog-status-pill" id="scene-cog-stage-pill">● LIVE ON STAGE</span>
                        <button type="button" class="scene-cog-switch-btn" id="btn-scene-cog-activate" style="display:none;">▶ MAKE ACTIVE ON STAGE</button>
                        <button type="button" class="scene-cog-close-btn" id="btn-scene-cog-close" title="Close [Esc]">✕</button>
                    </div>
                </div>

                <div class="scene-cog-body">
                    <!-- SECTION 1: EFFECT SPEED OR HELLFIRE HANDOVER -->
                    <div class="scene-cog-card" id="scene-cog-speed-section">
                        <div class="scene-cog-card-header">
                            <div>
                                <div class="scene-cog-card-title">⚡ SCENE EFFECT ANIMATION SPEED</div>
                                <div class="scene-cog-card-desc">Adjust shader, particle, laser, and camera choreography speed for this scene</div>
                            </div>
                            <span class="scene-cog-val-badge" id="scene-cog-speed-val">1.00x (Normal)</span>
                        </div>
                        <div class="scene-cog-slider-wrap">
                            <span class="scene-cog-bound">0.1x</span>
                            <input type="range" id="slider-scene-cog-speed" min="0.1" max="3.0" step="0.05" value="1.0">
                            <span class="scene-cog-bound">3.0x</span>
                        </div>
                        <div class="scene-cog-preset-row" id="scene-cog-speed-presets">
                            <button type="button" class="scene-cog-preset-btn" data-speed="0.15">0.15x Glacial</button>
                            <button type="button" class="scene-cog-preset-btn" data-speed="0.25">0.25x Chill</button>
                            <button type="button" class="scene-cog-preset-btn" data-speed="0.5">0.5x Slow</button>
                            <button type="button" class="scene-cog-preset-btn" data-speed="0.75">0.75x Smooth</button>
                            <button type="button" class="scene-cog-preset-btn active" data-speed="1.0">1.0x Normal</button>
                            <button type="button" class="scene-cog-preset-btn" data-speed="1.5">1.5x Fast</button>
                            <button type="button" class="scene-cog-preset-btn" data-speed="2.0">2.0x Double</button>
                            <button type="button" class="scene-cog-preset-btn" data-speed="3.0">3.0x Hyper</button>
                        </div>
                    </div>

                    <!-- SECTION 1B: HELLFIRE WAVEFORMS FADER HANDOVER TOLERANCE (Exclusively for Scene 04 / FX 3) -->
                    <div class="scene-cog-card hellfire-special" id="scene-cog-hellfire-section" style="display:none;">
                        <div class="scene-cog-card-header">
                            <div>
                                <div class="scene-cog-card-title">🔥 HELLFIRE FADER HANDOVER TOLERANCE</div>
                                <div class="scene-cog-card-desc">Incoming deck channel fader level required before top track waveform & lead header switch over</div>
                            </div>
                            <span class="scene-cog-val-badge" id="label-handover-tolerance-val">85% (Fader Threshold)</span>
                        </div>
                        <div class="scene-cog-slider-wrap">
                            <span class="scene-cog-bound">50%</span>
                            <input type="range" id="slider-handover-tolerance" min="50" max="95" step="1" value="85">
                            <span class="scene-cog-bound">95%</span>
                        </div>
                        <div class="scene-cog-preset-row">
                            <button type="button" class="scene-cog-handover-preset" data-thresh="65">65% Quick Blend</button>
                            <button type="button" class="scene-cog-handover-preset" data-thresh="75">75% Smooth Mix</button>
                            <button type="button" class="scene-cog-handover-preset active" data-thresh="85">85% Club Standard</button>
                            <button type="button" class="scene-cog-handover-preset" data-thresh="92">92% Full Slam</button>
                        </div>
                        <div class="scene-cog-deck-lock-note">
                            🔒 <strong>Deck-Reactive Scene:</strong> Waveform scrolling speed is locked 1:1 to live DJ deck platter & StageLinQ track telemetry.
                        </div>
                    </div>

                    <!-- SECTION 1C: DECK / CLOCK LOCKED NOTICE FOR SCENE 16 -->
                    <div class="scene-cog-card" id="scene-cog-clock-section" style="display:none;">
                        <div class="scene-cog-deck-lock-note">
                            ⏱️ <strong>Precision Clock & Bar Counter Scene:</strong> Timing is locked 1:1 to atomic clock seconds and live DJ deck bar counters.
                        </div>
                    </div>

                    <!-- SECTION 1D: RETRO VHS TYPOGRAPHY & LIGHTING CONFIGURATION (SCENE 24) -->
                    <div class="scene-cog-card" id="scene-cog-retrovhs-section" style="display:none; background: linear-gradient(135deg, rgba(255, 0, 127, 0.08) 0%, rgba(18, 20, 28, 0.95) 100%); border-color: rgba(255, 0, 127, 0.35);">
                        <div class="scene-cog-card-header">
                            <div>
                                <div class="scene-cog-card-title">📼 RETRO VHS TYPOGRAPHY &amp; LIGHTING</div>
                                <div class="scene-cog-card-desc">Configure 3-line rotating phrases, CRT glitch mode, phosphor tint &amp; arena godray colors</div>
                            </div>
                            <span class="scene-cog-val-badge" style="color:#ff007f; border-color:rgba(255,0,127,0.4);">SCENE 24 EXCLUSIVE</span>
                        </div>

                        <!-- 3-Line Rotating Typography Inputs -->
                        <div style="display:flex; flex-direction:column; gap:8px; margin-top:8px;">
                            <!-- Line 1: DJ / HEADLINE NAME OR TRACK -->
                            <div style="display:flex; flex-direction:column; gap:4px; background:rgba(0,0,0,0.25); border:1px solid rgba(255,255,255,0.08); border-radius:5px; padding:8px 10px;">
                                <div style="display:flex; justify-content:space-between; align-items:center;">
                                    <div style="display:flex; align-items:center; gap:6px;">
                                        <label style="font-size:8.5px; font-weight:800; color:#00ffcc; text-transform:uppercase;">Line 1: DJ / HEADLINE NAME OR TRACK</label>
                                        <span id="vhs-line1-nowplaying-pill" style="font-size:7.5px; color:#ffdd55; font-weight:800; background:rgba(255,221,85,0.15); border:1px solid rgba(255,221,85,0.3); padding:1px 6px; border-radius:3px; display:none;">● OVERRIDDEN BY TRACK NOW PLAYING</span>
                                    </div>
                                    <label style="display:flex; align-items:center; gap:5px; font-size:8px; color:#ffdd55; cursor:pointer;">
                                        <input type="checkbox" id="chk-vhs-line1-track" style="accent-color:#00ffcc;" />
                                        <span>Use Track Now Playing (Clean Title)</span>
                                    </label>
                                </div>
                                <div style="display:flex; gap:6px; align-items:center;">
                                    <input type="text" id="input-vhs-line1" maxlength="40" placeholder="Derived from Settings DJ Name (e.g. jkmclaren or DJ NAME)" style="flex:1; font-size:10px; font-weight:700; padding:6px 8px; background:rgba(0,0,0,0.35); border:1px solid rgba(0,255,204,0.4); color:#ffffff; border-radius:4px; outline:none; transition:all 0.15s ease;" />
                                    <button type="button" class="btn-mini" id="btn-vhs-use-djname" style="font-size:7.5px; padding:6px 8px; background:rgba(0,255,204,0.15); border:1px solid #00ffcc; color:#00ffcc; border-radius:3px; cursor:pointer; white-space:nowrap; transition:all 0.15s ease;">🎧 USE REGISTERED DJ NAME</button>
                                </div>
                                <div style="font-size:7.5px; color:#8c909e; font-style:italic;">
                                    💡 Defaults to your registered DJ name from Studio Settings. When &ldquo;Use Track Now Playing&rdquo; is checked, the live track title is enabled and the text box above is grayed out.
                                </div>
                            </div>

                            <!-- Line 2: Free Text -->
                            <div style="display:flex; flex-direction:column; gap:3px;">
                                <label style="font-size:8.5px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Line 2 (Free Text)</label>
                                <input type="text" id="input-vhs-line2" maxlength="40" placeholder="Optional free text (leave blank to skip)" style="font-size:10px; font-weight:700; padding:6px 8px; background:rgba(0,0,0,0.35); border:1px solid rgba(255,255,255,0.15); color:#ffffff; border-radius:4px; outline:none;" />
                            </div>

                            <!-- Line 3: Free Text -->
                            <div style="display:flex; flex-direction:column; gap:3px;">
                                <label style="font-size:8.5px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Line 3 (Free Text)</label>
                                <input type="text" id="input-vhs-line3" maxlength="40" placeholder="Optional free text (leave blank to skip)" style="font-size:10px; font-weight:700; padding:6px 8px; background:rgba(0,0,0,0.35); border:1px solid rgba(255,255,255,0.15); color:#ffffff; border-radius:4px; outline:none;" />
                            </div>
                        </div>

                        <!-- Glitch Mode & Rotation Tempo Grid -->
                        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; margin-top:8px;">
                            <div style="display:flex; flex-direction:column; gap:3px;">
                                <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Selectable VHS Glitch Style</label>
                                <select id="select-vhs-effect" class="hud-select" style="font-size:9px; padding:5px 6px; background:#12141c; border:1px solid rgba(255,255,255,0.15); color:#00ffcc; border-radius:4px;">
                                    <option value="classic_crt" selected>📺 Classic CRT Scanlines &amp; RGB Split</option>
                                    <option value="heavy_glitch">⚡ Heavy Glitch &amp; Degauss Spikes</option>
                                    <option value="tape_tracking">📼 Tape Tracking Warp &amp; VCR Jitter</option>
                                    <option value="neon_vaporwave">🌸 Neon Vaporwave Glow</option>
                                </select>
                            </div>
                            <div style="display:flex; flex-direction:column; gap:3px;">
                                <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Phrase Rotation Interval</label>
                                <select id="select-vhs-rotation-beats" class="hud-select" style="font-size:9px; padding:5px 6px; background:#12141c; border:1px solid rgba(255,255,255,0.15); color:#ffaa00; border-radius:4px;">
                                    <option value="8">8 Beats (~4 Seconds)</option>
                                    <option value="16" selected>16 Beats (Default ~8s)</option>
                                    <option value="32">32 Beats (~16 Seconds)</option>
                                </select>
                            </div>
                        </div>

                        <!-- Color Customization: CRT Phosphor & Light Tint -->
                        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; margin-top:8px; background:rgba(0,0,0,0.25); border:1px solid rgba(255,255,255,0.08); border-radius:5px; padding:8px 10px;">
                            <!-- CRT Phosphor Color -->
                            <div style="display:flex; flex-direction:column; gap:4px;">
                                <div style="display:flex; justify-content:space-between; align-items:center;">
                                    <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">CRT Phosphor Color</label>
                                    <input type="color" id="picker-vhs-text-color" value="#ffffff" style="width:20px; height:20px; border:none; padding:0; background:none; cursor:pointer;" />
                                </div>
                                <div class="scene-cog-preset-row" id="swatches-vhs-text-color">
                                    <button type="button" class="btn-mini vhs-swatch" data-color="#ffffff" style="background:#ffffff; width:18px; height:18px; border-radius:3px; padding:0; border:1px solid #fff;" title="Pure White"></button>
                                    <button type="button" class="btn-mini vhs-swatch" data-color="#00ffff" style="background:#00ffff; width:18px; height:18px; border-radius:3px; padding:0; border:1px solid #00ffff;" title="Electric Cyan"></button>
                                    <button type="button" class="btn-mini vhs-swatch" data-color="#ff007f" style="background:#ff007f; width:18px; height:18px; border-radius:3px; padding:0; border:1px solid #ff007f;" title="Neon Pink"></button>
                                    <button type="button" class="btn-mini vhs-swatch" data-color="#ffaa00" style="background:#ffaa00; width:18px; height:18px; border-radius:3px; padding:0; border:1px solid #ffaa00;" title="Amber Gold"></button>
                                    <button type="button" class="btn-mini vhs-swatch" data-color="#00ff66" style="background:#00ff66; width:18px; height:18px; border-radius:3px; padding:0; border:1px solid #00ff66;" title="Matrix Green"></button>
                                </div>
                            </div>

                            <!-- Godray Light Tint -->
                            <div style="display:flex; flex-direction:column; gap:4px;">
                                <div style="display:flex; justify-content:space-between; align-items:center;">
                                    <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Godray Light Tint</label>
                                    <input type="color" id="picker-vhs-light-color" value="#ffd866" style="width:20px; height:20px; border:none; padding:0; background:none; cursor:pointer;" />
                                </div>
                                <div class="scene-cog-preset-row" id="swatches-vhs-light-color">
                                    <button type="button" class="btn-mini vhs-light-swatch" data-color="#ffd866" style="background:#ffd866; width:18px; height:18px; border-radius:3px; padding:0; border:1px solid #ffd866;" title="Golden Amber"></button>
                                    <button type="button" class="btn-mini vhs-light-swatch" data-color="#ffffff" style="background:#ffffff; width:18px; height:18px; border-radius:3px; padding:0; border:1px solid #ffffff;" title="Clean White"></button>
                                    <button type="button" class="btn-mini vhs-light-swatch" data-color="#00aaff" style="background:#00aaff; width:18px; height:18px; border-radius:3px; padding:0; border:1px solid #00aaff;" title="Cyber Blue"></button>
                                    <button type="button" class="btn-mini vhs-light-swatch" data-color="#ff2244" style="background:#ff2244; width:18px; height:18px; border-radius:3px; padding:0; border:1px solid #ff2244;" title="Club Red"></button>
                                    <button type="button" class="btn-mini vhs-light-swatch" data-color="#9933ff" style="background:#9933ff; width:18px; height:18px; border-radius:3px; padding:0; border:1px solid #9933ff;" title="Neon Purple"></button>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- SECTION 1E: ❤️ ANOTHER CHANCE (NYC RED HEART CONFIGURATION - SCENE 25) -->
                    <div class="scene-cog-card" id="scene-cog-anotherchance-section" style="display:none; border-color:rgba(255,8,68,0.45); background:linear-gradient(180deg, rgba(30,12,18,0.92) 0%, rgba(14,10,14,0.95) 100%);">
                        <div class="scene-cog-card-header">
                            <div>
                                <div class="scene-cog-card-title" style="color:#ff3366;">❤️ ANOTHER CHANCE — NYC RED HEART CONFIGURATION</div>
                                <div class="scene-cog-card-desc">3D Ray-Shaded Heart with spotlight rays, slow rotation, deep pulse &amp; wet asphalt</div>
                            </div>
                            <span class="scene-cog-val-badge" style="color:#ff0844; border-color:rgba(255,8,68,0.4);">SCENE 25 EXCLUSIVE</span>
                        </div>

                        <div style="display:flex; flex-direction:column; gap:8px; margin-top:8px;">
                            <!-- Heart Color & Glow -->
                            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                                <div style="display:flex; flex-direction:column; gap:4px;">
                                    <div style="display:flex; justify-content:space-between; align-items:center;">
                                        <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Heart Core Velvet</label>
                                        <input type="color" id="picker-ac-heart-color" value="#ff0844" style="width:20px; height:20px; border:none; padding:0; background:none; cursor:pointer;" />
                                    </div>
                                    <div class="scene-cog-preset-row" id="swatches-ac-heart-color">
                                        <button type="button" class="btn-mini ac-heart-swatch" data-color="#ff0844" style="background:#ff0844; width:18px; height:18px; border-radius:3px; padding:0; border:1px solid #ff0844;" title="Iconic Crimson Red"></button>
                                        <button type="button" class="btn-mini ac-heart-swatch" data-color="#ff0055" style="background:#ff0055; width:18px; height:18px; border-radius:3px; padding:0; border:1px solid #ff0055;" title="Neon Ruby"></button>
                                        <button type="button" class="btn-mini ac-heart-swatch" data-color="#aa00ff" style="background:#aa00ff; width:18px; height:18px; border-radius:3px; padding:0; border:1px solid #aa00ff;" title="Passion Purple"></button>
                                        <button type="button" class="btn-mini ac-heart-swatch" data-color="#ffaa00" style="background:#ffaa00; width:18px; height:18px; border-radius:3px; padding:0; border:1px solid #ffaa00;" title="Amber Gold"></button>
                                    </div>
                                </div>
                                <div style="display:flex; flex-direction:column; gap:4px;">
                                    <div style="display:flex; justify-content:space-between; align-items:center;">
                                        <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Fresnel Rim Glow</label>
                                        <input type="color" id="picker-ac-glow-color" value="#ff3366" style="width:20px; height:20px; border:none; padding:0; background:none; cursor:pointer;" />
                                    </div>
                                    <div class="scene-cog-preset-row" id="swatches-ac-glow-color">
                                        <button type="button" class="btn-mini ac-glow-swatch" data-color="#ff3366" style="background:#ff3366; width:18px; height:18px; border-radius:3px; padding:0; border:1px solid #ff3366;" title="Hot Magenta Glow"></button>
                                        <button type="button" class="btn-mini ac-glow-swatch" data-color="#ff00aa" style="background:#ff00aa; width:18px; height:18px; border-radius:3px; padding:0; border:1px solid #ff00aa;" title="Cyber Pink"></button>
                                        <button type="button" class="btn-mini ac-glow-swatch" data-color="#00e5ff" style="background:#00e5ff; width:18px; height:18px; border-radius:3px; padding:0; border:1px solid #00e5ff;" title="Electric Cyan"></button>
                                        <button type="button" class="btn-mini ac-glow-swatch" data-color="#ffffff" style="background:#ffffff; width:18px; height:18px; border-radius:3px; padding:0; border:1px solid #ffffff;" title="Clean White"></button>
                                    </div>
                                </div>
                            </div>

                            <!-- Heartbeat Pulse Intensity -->
                            <div style="display:flex; flex-direction:column; gap:3px;">
                                <div style="display:flex; justify-content:space-between; align-items:center;">
                                    <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Systolic "Lub-Dub" Pulse Intensity</label>
                                    <span id="label-ac-pulse-intensity-val" style="font-size:8px; font-weight:800; color:#ff0844; font-family:'JetBrains Mono',monospace;">1.0x</span>
                                </div>
                                <input type="range" id="slider-ac-pulse-intensity" min="0.2" max="2.5" step="0.1" value="1.0" style="accent-color:#ff0844; cursor:pointer; height:4px;" />
                            </div>

                            <!-- City Night Atmosphere Mood & Toggles -->
                            <div style="display:grid; grid-template-columns:1.2fr 1fr; gap:8px;">
                                <div style="display:flex; flex-direction:column; gap:3px;">
                                    <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">City Night Atmosphere</label>
                                    <select id="select-ac-mood" class="hud-select" style="font-size:8.5px; padding:4px 6px;">
                                        <option value="nyc_rain">NYC Rainy Night (Reflective Asphalt)</option>
                                        <option value="warm_sodium">Warm Sodium Streetlamps &amp; Golden Haze</option>
                                        <option value="times_square">Times Square Neon &amp; Cyan/Magenta</option>
                                        <option value="subway_neon">Subway Ambient &amp; Amber Mist</option>
                                    </select>
                                </div>
                                <div style="display:flex; flex-direction:column; gap:4px; justify-content:center;">
                                    <label style="display:flex; align-items:center; gap:5px; font-size:7.5px; color:#cfd6e6; cursor:pointer;">
                                        <input type="checkbox" id="chk-ac-rain" checked style="accent-color:#ff0844;" />
                                        <span>Wet Asphalt Rain Ripples</span>
                                    </label>
                                    <label style="display:flex; align-items:center; gap:5px; font-size:7.5px; color:#cfd6e6; cursor:pointer;">
                                        <input type="checkbox" id="chk-ac-steam" checked style="accent-color:#ff0844;" />
                                        <span>Subway Steam Vents</span>
                                    </label>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- SECTION 1F: 🎄 RETRO GLITCH XMAS CONFIGURATION (SCENE 26) -->
                    <div class="scene-cog-card" id="scene-cog-retroxmas-section" style="display:none; border-color:rgba(200,24,255,0.5); background:linear-gradient(180deg, rgba(24,10,42,0.92) 0%, rgba(10,6,20,0.96) 100%);">
                        <div class="scene-cog-card-header">
                            <div>
                                <div class="scene-cog-card-title" style="color:#ff44cc;">🎄 RETRO GLITCH XMAS — TREE &amp; RETRO DJ LOGO</div>
                                <div class="scene-cog-card-desc">Alternates retro VHS equalizer Christmas tree → glitch morph → clean neon retro DJ logo</div>
                            </div>
                            <span class="scene-cog-val-badge" style="color:#00f0ff; border-color:rgba(0,240,255,0.45);">SCENE 26 EXCLUSIVE</span>
                        </div>

                        <div style="display:flex; flex-direction:column; gap:8px; margin-top:8px;">
                            <!-- Greeting & DJ Logo Text -->
                            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                                <div style="display:flex; flex-direction:column; gap:3px;">
                                    <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Tree Greeting Text</label>
                                    <input type="text" id="input-xmas-greeting" maxlength="32" value="MERRY CHRISTMAS" placeholder="MERRY CHRISTMAS" style="background:rgba(0,0,0,0.45); border:1px solid rgba(0,240,255,0.35); color:#fff; font-size:9px; font-weight:700; padding:4px 7px; border-radius:4px;" />
                                </div>
                                <div style="display:flex; flex-direction:column; gap:3px;">
                                    <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Retro DJ Logo Text</label>
                                    <input type="text" id="input-xmas-logo" maxlength="22" value="" placeholder="DJ Name (auto from profile)" style="background:rgba(0,0,0,0.45); border:1px solid rgba(255,0,204,0.4); color:#fff; font-size:9px; font-weight:700; padding:4px 7px; border-radius:4px;" />
                                </div>
                            </div>

                            <!-- Subtitle & Color Theme -->
                            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                                <div style="display:flex; flex-direction:column; gap:3px;">
                                    <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Logo Subtitle / Tagline</label>
                                    <input type="text" id="input-xmas-subtitle" maxlength="40" value="" placeholder="LIVE IN THE MIX" style="background:rgba(0,0,0,0.45); border:1px solid rgba(200,24,255,0.35); color:#fff; font-size:9px; padding:4px 7px; border-radius:4px;" />
                                </div>
                                <div style="display:flex; flex-direction:column; gap:3px;">
                                    <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Retro Color Theme</label>
                                    <select id="select-xmas-theme" class="hud-select" style="font-size:8.5px; padding:4px 6px;">
                                        <option value="auto_cycle">🌈 Auto-Cycle Retro Xmas (Starts Cyan / Magenta)</option>
                                        <option value="cyber_synthwave">Cyber Synthwave (Cyan / Magenta CRT)</option>
                                        <option value="classic_retro">Neon Pine &amp; Holly (Emerald / Crimson)</option>
                                        <option value="ice_glacier">Glacial Frost CRT (Ice Cyan / Cobalt)</option>
                                        <option value="gold_crimson">Champagne Gold &amp; Ruby (Velvet VHS)</option>
                                        <option value="candy_cane">Candy Cane Neon (Peppermint / Red)</option>
                                        <option value="aurora_gold">Electric Aurora (Teal / Starlight Gold)</option>
                                    </select>
                                </div>
                            </div>

                            <!-- Timing & Glitch Intensity Sliders -->
                            <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:8px;">
                                <div style="display:flex; flex-direction:column; gap:3px;">
                                    <div style="display:flex; justify-content:space-between; align-items:center;">
                                        <label style="font-size:7.5px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Tree Hold</label>
                                        <span id="label-xmas-tree-dur" style="font-size:8px; font-weight:800; color:#00f0ff; font-family:'JetBrains Mono',monospace;">5.0s</span>
                                    </div>
                                    <input type="range" id="slider-xmas-tree-dur" min="2.0" max="10.0" step="0.5" value="5.0" style="accent-color:#00f0ff; cursor:pointer; height:4px;" />
                                </div>
                                <div style="display:flex; flex-direction:column; gap:3px;">
                                    <div style="display:flex; justify-content:space-between; align-items:center;">
                                        <label style="font-size:7.5px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Logo Hold</label>
                                        <span id="label-xmas-logo-dur" style="font-size:8px; font-weight:800; color:#ff44cc; font-family:'JetBrains Mono',monospace;">5.5s</span>
                                    </div>
                                    <input type="range" id="slider-xmas-logo-dur" min="2.0" max="10.0" step="0.5" value="5.5" style="accent-color:#ff44cc; cursor:pointer; height:4px;" />
                                </div>
                                <div style="display:flex; flex-direction:column; gap:3px;">
                                    <div style="display:flex; justify-content:space-between; align-items:center;">
                                        <label style="font-size:7.5px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Glitch FX</label>
                                        <span id="label-xmas-glitch-val" style="font-size:8px; font-weight:800; color:#c866ff; font-family:'JetBrains Mono',monospace;">0.9x</span>
                                    </div>
                                    <input type="range" id="slider-xmas-glitch" min="0.2" max="2.0" step="0.1" value="0.85" style="accent-color:#c866ff; cursor:pointer; height:4px;" />
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- SECTION 1G: 🔴 SPINNING XMAS BAUBLE CONFIGURATION (SCENE 27) -->
                    <div class="scene-cog-card" id="scene-cog-xmasbauble-section" style="display:none; border-color:rgba(216,11,42,0.52); background:linear-gradient(180deg, rgba(36,10,16,0.92) 0%, rgba(16,8,12,0.96) 100%);">
                        <div class="scene-cog-card-header">
                            <div>
                                <div class="scene-cog-card-title" style="color:#ffd166;">🔴 SPINNING XMAS BAUBLE — ORNAMENT RIG CONFIGURATION</div>
                                <div class="scene-cog-card-desc">Faceted mirror-glass Christmas bauble on gold hanging chain with snowflakes &amp; bow</div>
                            </div>
                            <span class="scene-cog-val-badge" style="color:#ff5577; border-color:rgba(255,85,119,0.45);">SCENE 27 EXCLUSIVE</span>
                        </div>

                        <div style="display:flex; flex-direction:column; gap:8px; margin-top:8px;">
                            <div style="display:grid; grid-template-columns:1.25fr 1fr; gap:8px;">
                                <div style="display:flex; flex-direction:column; gap:3px;">
                                    <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Bauble Glass Finish</label>
                                    <select id="select-bauble-finish" class="hud-select" style="font-size:8.5px; padding:4px 6px;">
                                        <option value="auto_cycle">🌈 Auto-Cycle Christmas Colours (Default)</option>
                                        <option value="ruby_crimson">🔴 Ruby Crimson &amp; Gold</option>
                                        <option value="emerald_pine">🟢 Emerald Pine &amp; Gold</option>
                                        <option value="champagne_gold">🟡 Champagne Gold Mirror</option>
                                        <option value="midnight_sapphire">🔵 Midnight Sapphire &amp; Silver</option>
                                        <option value="candy_rose">🩷 Candy Rose Velvet</option>
                                        <option value="silver_frost">⚪ Diamond Silver Frost</option>
                                    </select>
                                </div>
                                <div style="display:flex; flex-direction:column; gap:4px; justify-content:center;">
                                    <label style="display:flex; align-items:center; gap:5px; font-size:7.5px; color:#cfd6e6; cursor:pointer;">
                                        <input type="checkbox" id="chk-bauble-pattern" checked style="accent-color:#ffd166;" />
                                        <span>Gold Snowflake Filigree</span>
                                    </label>
                                    <label style="display:flex; align-items:center; gap:5px; font-size:7.5px; color:#cfd6e6; cursor:pointer;">
                                        <input type="checkbox" id="chk-bauble-snow" checked style="accent-color:#00e5ff;" />
                                        <span>3D Falling Snowflakes</span>
                                    </label>
                                    <label style="display:flex; align-items:center; gap:5px; font-size:7.5px; color:#cfd6e6; cursor:pointer;">
                                        <input type="checkbox" id="chk-bauble-bow" checked style="accent-color:#ff4466;" />
                                        <span>Velvet Ribbon Bow</span>
                                    </label>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- SECTION 1H: ✨ HANGING XMAS BAUBLES CONFIGURATION (SCENE 28) -->
                    <div class="scene-cog-card" id="scene-cog-hangingbaubles-section" style="display:none; border-color:rgba(240,184,58,0.52); background:linear-gradient(180deg, rgba(38,14,16,0.92) 0%, rgba(16,8,10,0.96) 100%);">
                        <div class="scene-cog-card-header">
                            <div>
                                <div class="scene-cog-card-title" style="color:#ffd970;">✨ HANGING XMAS BAUBLES — MULTI-ORNAMENT CLUSTER</div>
                                <div class="scene-cog-card-desc">Multiple gold &amp; red glossy baubles hanging at different heights with mutating snowflakes</div>
                            </div>
                            <span class="scene-cog-val-badge" style="color:#ffd166; border-color:rgba(255,209,102,0.45);">SCENE 28 EXCLUSIVE</span>
                        </div>

                        <div style="display:flex; flex-direction:column; gap:8px; margin-top:8px;">
                            <div style="display:grid; grid-template-columns:1.15fr 0.95fr; gap:8px;">
                                <div style="display:flex; flex-direction:column; gap:3px;">
                                    <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Bauble Colour Palette</label>
                                    <select id="select-hanging-palette" class="hud-select" style="font-size:8.5px; padding:4px 6px;">
                                        <option value="jewel_festive" selected>✨ Gold, Red, Silver &amp; Purple (Default)</option>
                                        <option value="gold_red">❤️ Classic Gold &amp; Crimson Red</option>
                                        <option value="silver_purple">💜 Silver, Purple &amp; Midnight</option>
                                        <option value="classic_festive">🎄 Gold, Red, Emerald &amp; Silver</option>
                                    </select>
                                </div>
                                <div style="display:flex; flex-direction:column; gap:3px;">
                                    <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Hanging Bauble Count</label>
                                    <select id="select-hanging-count" class="hud-select" style="font-size:8.5px; padding:4px 6px;">
                                        <option value="7">7 Baubles (Classic Arch)</option>
                                        <option value="13" selected>13 Baubles (Full Garland)</option>
                                        <option value="16">16 Baubles (Grand Canopy)</option>
                                    </select>
                                </div>
                            </div>
                            <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; padding-top:2px;">
                                <div style="display:flex; flex-wrap:wrap; gap:10px;">
                                    <label style="display:flex; align-items:center; gap:5px; font-size:7.5px; color:#cfd6e6; cursor:pointer;">
                                        <input type="checkbox" id="chk-hanging-etch" checked style="accent-color:#ffd166;" />
                                        <span>Snowflake Etching</span>
                                    </label>
                                    <label style="display:flex; align-items:center; gap:5px; font-size:7.5px; color:#cfd6e6; cursor:pointer;">
                                        <input type="checkbox" id="chk-hanging-snow" checked style="accent-color:#00e5ff;" />
                                        <span>Falling Snowflakes</span>
                                    </label>
                                    <label style="display:flex; align-items:center; gap:5px; font-size:7.5px; color:#cfd6e6; cursor:pointer;">
                                        <input type="checkbox" id="chk-hanging-snowfloor" checked style="accent-color:#a8e4ff;" />
                                        <span>Accumulating Snow Floor</span>
                                    </label>
                                </div>
                                <button type="button" id="btn-hanging-reset-snow" class="scene-cog-preset-btn" style="padding:3px 7px; font-size:7.5px; border-color:rgba(168,228,255,0.4); color:#c8f0ff;">❄️ Reset Snow Layer</button>
                            </div>
                        </div>
                    </div>

                    <!-- SECTION 1I: 🎿 CHRISTMAS SKI VILLAGE CONFIGURATION (SCENE 29) -->
                    <div class="scene-cog-card" id="scene-cog-skivillage-section" style="display:none; border-color:rgba(124,184,255,0.52); background:linear-gradient(180deg, rgba(12,26,48,0.94) 0%, rgba(8,14,26,0.96) 100%);">
                        <div class="scene-cog-card-header">
                            <div>
                                <div class="scene-cog-card-title" style="color:#ffd880;">🎿 CHRISTMAS SKI VILLAGE — ALPINE RESORT &amp; SKI SLOPE</div>
                                <div class="scene-cog-card-desc">Cozy painterly chalets, illuminated ski slopes, gliding gondolas, aurora &amp; snowfall</div>
                            </div>
                            <span class="scene-cog-val-badge" style="color:#9ad4ff; border-color:rgba(124,184,255,0.45);">SCENE 29 EXCLUSIVE</span>
                        </div>

                        <div style="display:flex; flex-direction:column; gap:8px; margin-top:8px;">
                            <div style="display:grid; grid-template-columns:1.15fr 0.95fr; gap:8px;">
                                <div style="display:flex; flex-direction:column; gap:3px;">
                                    <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Alpine Lighting Mood</label>
                                    <select id="select-skivillage-mood" class="hud-select" style="font-size:8.5px; padding:4px 6px;">
                                        <option value="cozy_twilight" selected>🏔️ Cozy Alpine Twilight (Default)</option>
                                        <option value="northern_lights">🌌 Northern Lights Midnight</option>
                                        <option value="apres_ski">🎉 Apres-Ski Party Lodge</option>
                                    </select>
                                </div>
                                <div style="display:flex; flex-direction:column; gap:3px;">
                                    <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Snowfall Intensity</label>
                                    <select id="select-skivillage-snow" class="hud-select" style="font-size:8.5px; padding:4px 6px;">
                                        <option value="0.0">Clear Crisp Night (0%)</option>
                                        <option value="0.6">Gentle Flurries (60%)</option>
                                        <option value="1.0" selected>Cozy Winter Snowfall (100%)</option>
                                        <option value="1.65">Heavy Alpine Blizzard (165%)</option>
                                    </select>
                                </div>
                            </div>
                            <div style="display:flex; flex-direction:column; gap:4px; padding:6px 8px; border-radius:6px; background:rgba(124,184,255,0.08); border:1px solid rgba(124,184,255,0.22);">
                                <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
                                    <label for="slider-skivillage-dance-speed" style="font-size:8px; font-weight:800; color:#ffd880; text-transform:uppercase;">🕺 Dance Reaction Speed</label>
                                    <span id="label-skivillage-dance-speed-val" style="font-size:8.5px; font-weight:800; color:#9ad4ff;">0.50x (Groove)</span>
                                </div>
                                <input type="range" id="slider-skivillage-dance-speed" min="0.20" max="1.50" step="0.05" value="0.50" style="width:100%; accent-color:#ffd880;" />
                                <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
                                    <button type="button" class="scene-cog-preset-btn skivillage-dance-preset" data-val="0.35" style="padding:2px 6px; font-size:7px;">0.35x Chill</button>
                                    <button type="button" class="scene-cog-preset-btn skivillage-dance-preset" data-val="0.50" style="padding:2px 6px; font-size:7px;">0.50x Groove</button>
                                    <button type="button" class="scene-cog-preset-btn skivillage-dance-preset" data-val="0.75" style="padding:2px 6px; font-size:7px;">0.75x Club</button>
                                    <button type="button" class="scene-cog-preset-btn skivillage-dance-preset" data-val="1.00" style="padding:2px 6px; font-size:7px;">1.00x Full BPM</button>
                                </div>
                            </div>
                            <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; padding-top:2px;">
                                <div style="display:flex; flex-wrap:wrap; gap:10px;">
                                    <label style="display:flex; align-items:center; gap:5px; font-size:7.5px; color:#cfd6e6; cursor:pointer;">
                                        <input type="checkbox" id="chk-skivillage-folie" checked style="accent-color:#ff2a8e;" />
                                        <span>🎉 La Folie Douce Party Stage</span>
                                    </label>
                                    <label style="display:flex; align-items:center; gap:5px; font-size:7.5px; color:#cfd6e6; cursor:pointer;">
                                        <input type="checkbox" id="chk-skivillage-aurora" checked style="accent-color:#2af5b4;" />
                                        <span>Aurora Borealis</span>
                                    </label>
                                    <label style="display:flex; align-items:center; gap:5px; font-size:7.5px; color:#cfd6e6; cursor:pointer;">
                                        <input type="checkbox" id="chk-skivillage-skiers" checked style="accent-color:#ffd880;" />
                                        <span>Skiers &amp; Gondola Lift</span>
                                    </label>
                                    <label style="display:flex; align-items:center; gap:5px; font-size:7.5px; color:#cfd6e6; cursor:pointer;">
                                        <input type="checkbox" id="chk-skivillage-glide" checked style="accent-color:#7cb8ff;" />
                                        <span>Cinematic Camera Glide</span>
                                    </label>
                                </div>
                                <button type="button" id="btn-skivillage-reset-snow" class="scene-cog-preset-btn" style="padding:3px 7px; font-size:7.5px; border-color:rgba(168,228,255,0.4); color:#c8f0ff;">❄️ Reset Snow Buildup</button>
                            </div>
                        </div>
                    </div>

                    <!-- SECTION 1J: 🔥 COSY / THERMAL FIREPLACE CONFIGURATION (SCENE 30) -->
                    <div class="scene-cog-card" id="scene-cog-thermalfire-section" style="display:none; border-color:rgba(255,140,40,0.55); background:linear-gradient(180deg, rgba(42,18,8,0.94) 0%, rgba(16,8,6,0.96) 100%);">
                        <div class="scene-cog-card-header">
                            <div>
                                <div class="scene-cog-card-title" style="color:#ffaa44;">🔥 COSY FIREPLACE — HEARTH &amp; SHADING CONTROLS</div>
                                <div class="scene-cog-card-desc">Realistic cosy stone brick hearth, cast-iron fireback &amp; optional FLIR thermal modes</div>
                            </div>
                            <span class="scene-cog-val-badge" style="color:#ffaa44; border-color:rgba(255,120,40,0.5);">SCENE 30 EXCLUSIVE</span>
                        </div>
                        <div style="display:flex; flex-direction:column; gap:8px; margin-top:8px;">
                            <div style="display:grid; grid-template-columns:1.15fr 0.95fr; gap:8px;">
                                <div style="display:flex; flex-direction:column; gap:3px;">
                                    <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Fireplace Style / Palette</label>
                                    <select id="select-thermal-palette" class="hud-select" style="font-size:8.5px; padding:4px 6px;">
                                        <option value="cosy_hearth" selected>🔥 Cosy Realistic Hearth (Natural Oak Fire &amp; Brick)</option>
                                        <option value="ironbow_club">🌡️ FLIR Ironbow Club (Purple → Blue → Orange → Yellow)</option>
                                        <option value="arctic_plasma">❄️ Arctic Plasma IR (Indigo → Cyan → Magenta → White)</option>
                                        <option value="predator_acid">☢️ Predator Acid IR (Blue → Acid Green → Yellow → Red)</option>
                                        <option value="magma_gold">🌋 Magma Gold (Violet → Crimson → Amber → Gold)</option>
                                    </select>
                                </div>
                                <div style="display:flex; flex-direction:column; gap:3px;">
                                    <div style="display:flex; justify-content:space-between; align-items:center;">
                                        <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Audio Flame Reactivity</label>
                                        <span id="label-thermal-sens-val" style="font-size:8px; font-weight:800; color:#ffaa44; font-family:'JetBrains Mono',monospace;">1.05x</span>
                                    </div>
                                    <input type="range" id="slider-thermal-sens" min="0.5" max="1.9" step="0.05" value="1.05" style="accent-color:#ff6600; cursor:pointer; height:4px;" />
                                </div>
                            </div>
                            <div style="display:flex; flex-wrap:wrap; gap:12px; padding-top:2px;">
                                <label style="display:flex; align-items:center; gap:5px; font-size:7.5px; color:#cfd6e6; cursor:pointer;">
                                    <input type="checkbox" id="chk-thermal-hud" style="accent-color:#00ccff;" />
                                    <span>FLIR Viewfinder &amp; Heat Scale Bar</span>
                                </label>
                                <label style="display:flex; align-items:center; gap:5px; font-size:7.5px; color:#cfd6e6; cursor:pointer;">
                                    <input type="checkbox" id="chk-thermal-isotherms" style="accent-color:#ff7700;" />
                                    <span>Pulsing Isotherm Contour Rings</span>
                                </label>
                            </div>
                        </div>
                    </div>

                    <!-- SECTION 1K: 🕹️ 8-BIT WINTER ARCADE CONFIGURATION (SCENE 31) -->
                    <div class="scene-cog-card" id="scene-cog-arcadewinter-section" style="display:none; border-color:rgba(0,229,255,0.52); background:linear-gradient(180deg, rgba(12,24,56,0.94) 0%, rgba(8,12,28,0.96) 100%);">
                        <div class="scene-cog-card-header">
                            <div>
                                <div class="scene-cog-card-title" style="color:#4de8ff;">🕹️ 8-BIT WINTER ARCADE — RETRO LEVEL CONTROLS</div>
                                <div class="scene-cog-card-desc">BPM-locked pixel-art sleigh side-scroller with bass screen-shake &amp; power-up sparkles</div>
                            </div>
                            <span class="scene-cog-val-badge" style="color:#4de8ff; border-color:rgba(0,229,255,0.45);">SCENE 31 EXCLUSIVE</span>
                        </div>
                        <div style="display:flex; flex-direction:column; gap:8px; margin-top:8px;">
                            <div style="display:grid; grid-template-columns:1.15fr 0.95fr; gap:8px;">
                                <div style="display:flex; flex-direction:column; gap:3px;">
                                    <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">8-Bit Cartridge Palette</label>
                                    <select id="select-arcade-palette" class="hud-select" style="font-size:8.5px; padding:4px 6px;">
                                        <option value="nes_midnight" selected>🎮 NES Winter Midnight (Default)</option>
                                        <option value="snes_aurora">🌌 16-Bit SNES Aurora Twilight</option>
                                        <option value="gameboy_frost">🟩 Cyber Pocket Frost</option>
                                        <option value="cga_synth">👾 Neon 80s CGA Synth</option>
                                    </select>
                                </div>
                                <div style="display:flex; flex-direction:column; gap:3px;">
                                    <div style="display:flex; justify-content:space-between; align-items:center;">
                                        <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Bass Screen-Shake</label>
                                        <span id="label-arcade-shake-val" style="font-size:8px; font-weight:800; color:#4de8ff; font-family:'JetBrains Mono',monospace;">1.0x</span>
                                    </div>
                                    <input type="range" id="slider-arcade-shake" min="0.0" max="1.8" step="0.1" value="1.0" style="accent-color:#00e5ff; cursor:pointer; height:4px;" />
                                </div>
                            </div>
                            <div style="display:flex; flex-wrap:wrap; gap:12px; padding-top:2px;">
                                <label style="display:flex; align-items:center; gap:5px; font-size:7.5px; color:#cfd6e6; cursor:pointer;">
                                    <input type="checkbox" id="chk-arcade-crt" checked style="accent-color:#00e5ff;" />
                                    <span>CRT Arcade Scanlines</span>
                                </label>
                                <label style="display:flex; align-items:center; gap:5px; font-size:7.5px; color:#cfd6e6; cursor:pointer;">
                                    <input type="checkbox" id="chk-arcade-hud" checked style="accent-color:#ffdd44;" />
                                    <span>8-Bit Score &amp; BPM HUD</span>
                                </label>
                            </div>
                        </div>
                    </div>

                    <!-- SECTION 1L: 🦌 CYBER-REINDEER HERD CONFIGURATION (SCENE 32) -->
                    <div class="scene-cog-card" id="scene-cog-cyberreindeer-section" style="display:none; border-color:rgba(255,0,204,0.52); background:linear-gradient(180deg, rgba(36,6,48,0.94) 0%, rgba(12,4,24,0.96) 100%);">
                        <div class="scene-cog-card-header">
                            <div>
                                <div class="scene-cog-card-title" style="color:#ff5ce6;">🦌 CYBER-REINDEER WIREFRAME HERD — OUTRUN RIG</div>
                                <div class="scene-cog-card-desc">Beat-synced low-poly neon wireframe herd with high-hat roll antler light ribbons</div>
                            </div>
                            <span class="scene-cog-val-badge" style="color:#00f6ff; border-color:rgba(0,246,255,0.45);">SCENE 32 EXCLUSIVE</span>
                        </div>
                        <div style="display:flex; flex-direction:column; gap:8px; margin-top:8px;">
                            <div style="display:grid; grid-template-columns:1.1fr 0.85fr 0.95fr; gap:8px;">
                                <div style="display:flex; flex-direction:column; gap:3px;">
                                    <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Christmas / Neon Theme</label>
                                    <select id="select-reindeer-palette" class="hud-select" style="font-size:8.5px; padding:4px 6px;">
                                        <option value="christmas_wonderland" selected>🎄 Christmas Wonderland (Holly Red / Emerald / Gold / Frost)</option>
                                        <option value="festive_cyber">✨ Cyber Festive (Emerald / Crimson / Gold)</option>
                                        <option value="arctic_laser">❄️ Arctic Winter (Ice Cyan / Frost / Cobalt)</option>
                                        <option value="outrun_classic">🌅 Outrun Classic (Cyan / Magenta / Sunset)</option>
                                        <option value="ultraviolet">🟣 Ultraviolet Plasma (Violet / Mint)</option>
                                    </select>
                                </div>
                                <div style="display:flex; flex-direction:column; gap:3px;">
                                    <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Herd Pack Size</label>
                                    <select id="select-reindeer-count" class="hud-select" style="font-size:8.5px; padding:4px 6px;">
                                        <option value="3">3 Reindeer (Trio)</option>
                                        <option value="5">5 Reindeer (V-Pack)</option>
                                        <option value="7" selected>7 Reindeer (Full Herd)</option>
                                    </select>
                                </div>
                                <div style="display:flex; flex-direction:column; gap:3px;">
                                    <div style="display:flex; justify-content:space-between; align-items:center;">
                                        <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Hi-Hat Ribbons</label>
                                        <span id="label-reindeer-ribbon-val" style="font-size:8px; font-weight:800; color:#00f6ff; font-family:'JetBrains Mono',monospace;">1.1x</span>
                                    </div>
                                    <input type="range" id="slider-reindeer-ribbon" min="0.4" max="2.0" step="0.1" value="1.1" style="accent-color:#ff00cc; cursor:pointer; height:4px;" />
                                </div>
                            </div>
                            <div style="display:flex; flex-wrap:wrap; gap:12px; padding-top:2px;">
                                <label style="display:flex; align-items:center; gap:5px; font-size:7.5px; color:#cfd6e6; cursor:pointer;">
                                    <input type="checkbox" id="chk-reindeer-sun" checked style="accent-color:#ffd700;" />
                                    <span>Full Winter Moon &amp; Flying Santa Sleigh Trail</span>
                                </label>
                                <label style="display:flex; align-items:center; gap:5px; font-size:7.5px; color:#cfd6e6; cursor:pointer;">
                                    <input type="checkbox" id="chk-reindeer-sway" checked style="accent-color:#00f6ff;" />
                                    <span>Cinematic Tracking Camera Sway</span>
                                </label>
                            </div>
                        </div>
                    </div>

                    <!-- SECTION 1M: 🎡 LONDON NYE: BIG BEN & LONDON EYE CONFIGURATION (SCENE 33) -->
                    <div class="scene-cog-card" id="scene-cog-londonnye-section" style="display:none; border-color:rgba(244,199,98,0.55); background:linear-gradient(180deg, rgba(32,20,8,0.94) 0%, rgba(10,12,24,0.96) 100%);">
                        <div class="scene-cog-card-header">
                            <div>
                                <div class="scene-cog-card-title" style="color:#ffd978;">🎡 LONDON NYE — BIG BEN &amp; LONDON EYE CONTROLS</div>
                                <div class="scene-cog-card-desc">Animated Elizabeth Tower chimes, rotating London Eye LEDs, Thames reflections &amp; fireworks</div>
                            </div>
                            <span class="scene-cog-val-badge" style="color:#ffd978; border-color:rgba(244,199,98,0.5);">SCENE 33 EXCLUSIVE</span>
                        </div>
                        <div style="display:flex; flex-direction:column; gap:8px; margin-top:8px;">
                            <div style="display:grid; grid-template-columns:1.15fr 0.95fr; gap:8px;">
                                <div style="display:flex; flex-direction:column; gap:3px;">
                                    <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">London Lighting Theme</label>
                                    <select id="select-london-theme" class="hud-select" style="font-size:8.5px; padding:4px 6px;">
                                        <option value="bbc_royal" selected>🇬🇧 BBC Royal NYE (Gold, Crimson &amp; Electric Blue)</option>
                                        <option value="thames_sapphire">💎 Thames Sapphire &amp; Champagne Gold</option>
                                        <option value="midnight_prism">🌈 Midnight Rainbow Eye Spectrum</option>
                                    </select>
                                </div>
                                <div style="display:flex; flex-direction:column; gap:3px;">
                                    <div style="display:flex; justify-content:space-between; align-items:center;">
                                        <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Fireworks Intensity</label>
                                        <span id="label-london-pyro-val" style="font-size:8px; font-weight:800; color:#ffd978; font-family:'JetBrains Mono',monospace;">1.0x</span>
                                    </div>
                                    <input type="range" id="slider-london-pyro" min="0.3" max="1.8" step="0.1" value="1.0" style="accent-color:#ffd700; cursor:pointer; height:4px;" />
                                </div>
                            </div>
                            <div style="display:flex; flex-wrap:wrap; gap:12px; padding-top:2px;">
                                <label style="display:flex; align-items:center; gap:5px; font-size:7.5px; color:#cfd6e6; cursor:pointer;">
                                    <input type="checkbox" id="chk-london-countdown" checked style="accent-color:#ffd700;" />
                                    <span>Broadcast Countdown Display</span>
                                </label>
                                <label style="display:flex; align-items:center; gap:5px; font-size:7.5px; color:#cfd6e6; cursor:pointer;">
                                    <input type="checkbox" id="chk-london-beatlock" checked style="accent-color:#ff3b5c;" />
                                    <span>BPM-Locked Big Ben Clock &amp; Wheel Chases</span>
                                </label>
                            </div>
                        </div>
                    </div>

                    <!-- SECTION 1N: ✨ KINETIC TYPOGRAPHY & YEAR MORPH CONFIGURATION (SCENE 37) -->
                    <div class="scene-cog-card" id="scene-cog-yearmorph-section" style="display:none; border-color:rgba(255,215,94,0.58); background:linear-gradient(180deg, rgba(34,24,8,0.95) 0%, rgba(12,10,18,0.96) 100%);">
                        <div class="scene-cog-card-header">
                            <div>
                                <div class="scene-cog-card-title" style="color:#ffd978;">✨ KINETIC YEAR MORPH — TYPOGRAPHY &amp; SHARD CONTROLS</div>
                                <div class="scene-cog-card-desc">Auto-defaults to Current Year → Next Year (rolls over automatically every Jan 1) or set custom text</div>
                            </div>
                            <span class="scene-cog-val-badge" style="color:#ffd978; border-color:rgba(255,215,94,0.5);">SCENE 37 EXCLUSIVE</span>
                        </div>
                        <div style="display:flex; flex-direction:column; gap:8px; margin-top:8px;">
                            <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:4px 7px; border-radius:4px; background:rgba(255,215,94,0.08); border:1px solid rgba(255,215,94,0.25);">
                                <label style="display:flex; align-items:center; gap:6px; font-size:8px; font-weight:800; color:#fff4cc; cursor:pointer;">
                                    <input type="checkbox" id="chk-yearmorph-auto" checked style="accent-color:#ffd700;" />
                                    <span>Auto Current Year (rolls over Jan 1)</span>
                                </label>
                                <span id="label-yearmorph-autopreview" style="font-size:8px; font-weight:800; color:#ffd978; font-family:'JetBrains Mono',monospace;">2026 → 2027</span>
                            </div>
                            <div style="display:grid; grid-template-columns:0.85fr 0.85fr 1.2fr; gap:8px;">
                                <div style="display:flex; flex-direction:column; gap:3px;">
                                    <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">From Year</label>
                                    <input type="text" id="input-yearmorph-from" maxlength="8" value="2026" class="hud-select" style="font-size:9px; padding:4px 6px; font-family:'JetBrains Mono',monospace; font-weight:800; text-align:center;" />
                                </div>
                                <div style="display:flex; flex-direction:column; gap:3px;">
                                    <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">To Year</label>
                                    <input type="text" id="input-yearmorph-to" maxlength="8" value="2027" class="hud-select" style="font-size:9px; padding:4px 6px; font-family:'JetBrains Mono',monospace; font-weight:800; text-align:center;" />
                                </div>
                                <div style="display:flex; flex-direction:column; gap:3px;">
                                    <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Metallic Finish</label>
                                    <select id="select-yearmorph-finish" class="hud-select" style="font-size:8.5px; padding:4px 6px;">
                                        <option value="broadcast_gold" selected>🏆 Broadcast Gold</option>
                                        <option value="platinum_ice">❄️ Platinum Ice</option>
                                        <option value="champagne_crimson">🥂 Champagne Crimson</option>
                                    </select>
                                </div>
                            </div>
                            <div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:8px;">
                                <div style="display:flex; flex-direction:column; gap:3px;">
                                    <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Morph Cadence</label>
                                    <select id="select-yearmorph-bars" class="hud-select" style="font-size:8.5px; padding:4px 6px;">
                                        <option value="2">Every 2 Bars (Fast)</option>
                                        <option value="4" selected>Every 4 Bars (Default)</option>
                                        <option value="8">Every 8 Bars (Cinematic)</option>
                                        <option value="16">Every 16 Bars (Epic)</option>
                                    </select>
                                </div>
                                <div style="display:flex; flex-direction:column; gap:3px;">
                                    <div style="display:flex; justify-content:space-between; align-items:center;">
                                        <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Lens Flares</label>
                                        <span id="label-yearmorph-flare-val" style="font-size:8px; font-weight:800; color:#ffd978; font-family:'JetBrains Mono',monospace;">1.0x</span>
                                    </div>
                                    <input type="range" id="slider-yearmorph-flare" min="0.0" max="1.6" step="0.1" value="1.0" style="accent-color:#ffd700; cursor:pointer; height:4px;" />
                                </div>
                                <div style="display:flex; flex-direction:column; gap:3px;">
                                    <div style="display:flex; justify-content:space-between; align-items:center;">
                                        <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Film Grain</label>
                                        <span id="label-yearmorph-grain-val" style="font-size:8px; font-weight:800; color:#ffd978; font-family:'JetBrains Mono',monospace;">35%</span>
                                    </div>
                                    <input type="range" id="slider-yearmorph-grain" min="0.0" max="1.0" step="0.05" value="0.35" style="accent-color:#ffd700; cursor:pointer; height:4px;" />
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- SECTION 2: PERFORMANCE MACRO FADERS FOR THIS SCENE -->
                    <div class="scene-cog-card">
                        <div class="scene-cog-card-header">
                            <div>
                                <div class="scene-cog-card-title">🎚️ PERFORMANCE MACRO FADERS (PER-SCENE)</div>
                                <div class="scene-cog-card-desc">Fine-tune audio punch, beat sensitivity & neon bloom for this scene</div>
                            </div>
                            <span class="scene-cog-val-badge" id="scene-cog-macro-badge">LIVE SYNC</span>
                        </div>
                        <div class="scene-cog-macro-grid">
                            <div class="scene-cog-macro-item">
                                <div class="scene-cog-macro-label">
                                    <span>🔊 BASS GAIN</span>
                                    <span id="scene-cog-gain-val">1.0x</span>
                                </div>
                                <input type="range" id="slider-scene-cog-gain" min="0.2" max="3.0" step="0.1" value="1.0">
                            </div>
                            <div class="scene-cog-macro-item">
                                <div class="scene-cog-macro-label">
                                    <span>💥 SENSITIVITY</span>
                                    <span id="scene-cog-sens-val">1.0x</span>
                                </div>
                                <input type="range" id="slider-scene-cog-sens" min="0.2" max="3.0" step="0.1" value="1.0">
                            </div>
                            <div class="scene-cog-macro-item">
                                <div class="scene-cog-macro-label">
                                    <span>✨ BLOOM GLOW</span>
                                    <span id="scene-cog-bloom-val">0.35x</span>
                                </div>
                                <input type="range" id="slider-scene-cog-bloom" min="0.0" max="2.0" step="0.05" value="0.35">
                            </div>
                        </div>
                    </div>

                    <!-- SECTION 2B: QUICK LOGO & BRANDING OVERLAY -->
                    <div class="scene-cog-card" id="scene-cog-logo-quick-section">
                        <div class="scene-cog-card-header">
                            <div>
                                <div class="scene-cog-card-title">🎨 QUICK LOGO &amp; BRANDING OVERLAY</div>
                                <div class="scene-cog-card-desc">Adjust DJ logo visibility, position, spin mode, speed &amp; scale directly for this scene</div>
                            </div>
                            <button type="button" class="btn-mini" id="btn-scene-cog-djlogo-toggle" style="font-size:8px; font-weight:800; padding:4px 8px; border-radius:3px; cursor:pointer;">🎧 DJ LOGO: ON</button>
                        </div>

                        <!-- Position Selector -->
                        <div style="margin-top:6px;">
                            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                                <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">SCREEN POSITION</label>
                                <span id="scene-cog-logo-pos-label" style="font-size:8px; font-weight:800; color:#00ffcc; font-family:'JetBrains Mono',monospace;">CENTER</span>
                            </div>
                            <div class="scene-cog-preset-row" id="scene-cog-logo-pos-pills">
                                <button type="button" class="scene-cog-preset-btn" data-logopos="center">Center</button>
                                <button type="button" class="scene-cog-preset-btn" data-logopos="top">Top</button>
                                <button type="button" class="scene-cog-preset-btn" data-logopos="top-right">Top-Right</button>
                                <button type="button" class="scene-cog-preset-btn" data-logopos="bottom-right">Bottom-Right</button>
                                <button type="button" class="scene-cog-preset-btn" data-logopos="top-left">Top-Left</button>
                                <button type="button" class="scene-cog-preset-btn" data-logopos="bottom-left">Bottom-Left</button>
                            </div>
                        </div>

                        <!-- Spin Mode Selector -->
                        <div style="margin-top:8px;">
                            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                                <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">SPIN / ROTATION MODE</label>
                                <span id="scene-cog-logo-spin-label" style="font-size:8px; font-weight:800; color:#00e5ff; font-family:'JetBrains Mono',monospace;">OFF</span>
                            </div>
                            <div class="scene-cog-preset-row" id="scene-cog-logo-spin-pills">
                                <button type="button" class="scene-cog-preset-btn" data-logospin="off">Off</button>
                                <button type="button" class="scene-cog-preset-btn" data-logospin="center">Center Spin</button>
                                <button type="button" class="scene-cog-preset-btn" data-logospin="orbit">3D Orbit</button>
                                <button type="button" class="scene-cog-preset-btn" data-logospin="freeroam">Free Roam</button>
                            </div>
                        </div>

                        <!-- Spin Speed & Scale Sliders Grid -->
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:8px;">
                            <div>
                                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:3px;">
                                    <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">SPIN SPEED</label>
                                    <span id="scene-cog-logo-spinspeed-val" style="font-size:8px; font-weight:800; color:#00ffcc; font-family:'JetBrains Mono',monospace;">0.2x</span>
                                </div>
                                <input type="range" id="slider-scene-cog-logo-spinspeed" min="0.1" max="3.0" step="0.05" value="0.2" style="width:100%; accent-color:#00ffcc; cursor:pointer; height:4px;">
                            </div>
                            <div>
                                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:3px;">
                                    <label style="font-size:8px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">SIZE SCALE</label>
                                    <span id="scene-cog-logo-scale-val" style="font-size:8px; font-weight:800; color:#00ffcc; font-family:'JetBrains Mono',monospace;">1.00x</span>
                                </div>
                                <input type="range" id="slider-scene-cog-logo-scale" min="0.5" max="2.5" step="0.05" value="1.0" style="width:100%; accent-color:#00ffcc; cursor:pointer; height:4px;">
                            </div>
                        </div>
                    </div>

                    <!-- SECTION 3: SNAPSHOT SUMMARY OF BRANDING, MACRO & LIGHTING -->
                    <div class="scene-cog-card">
                        <div class="scene-cog-card-header">
                            <div>
                                <div class="scene-cog-card-title">📸 SCENE MEMORY SNAPSHOT (BRANDING, MACRO & LIGHTING)</div>
                                <div class="scene-cog-card-desc">Clicking <strong>"Remember Config"</strong> saves all current slider & position settings below specifically for this scene</div>
                            </div>
                            <span class="scene-cog-val-badge" id="scene-cog-custom-status">FACTORY DEFAULT</span>
                        </div>
                        <div class="scene-cog-snapshot-grid" id="scene-cog-snapshot-grid"></div>
                        <div class="scene-cog-quick-links">
                            <button type="button" class="scene-cog-link-btn" id="btn-scene-cog-goto-branding">🎨 Tweak DJ / Station / Flyer Sliders</button>
                            <button type="button" class="scene-cog-link-btn" id="btn-scene-cog-goto-lighting">💡 Tweak Hue & DMX Lighting</button>
                        </div>
                    </div>

                    <!-- SECTION 4: 🎯 SCENE TRACK AUTO-SWITCH TRIGGER -->
                    <div class="scene-cog-card">
                        <div class="scene-cog-card-header">
                            <div>
                                <div class="scene-cog-card-title">🎯 TRACK PLAYBACK AUTO-SWITCH TRIGGER</div>
                                <div class="scene-cog-card-desc">Automatically switch to this scene when a specific track is played on-air (1 track per scene/video)</div>
                            </div>
                            <div style="display:flex; align-items:center; gap:6px;">
                                <button type="button" class="btn-mini" id="btn-scene-trigger-toggle" style="font-size:8px; font-weight:800; padding:3px 7px; border-radius:3px; cursor:pointer;">TRIGGER: OFF</button>
                                <span class="scene-cog-val-badge" id="scene-trigger-status-badge">DISARMED</span>
                            </div>
                        </div>

                        <!-- Track Playback Box -->
                        <div id="scene-trig-box-track" class="scene-trig-subbox" style="margin-top:6px;">
                            <div id="scene-trig-track-assigned-card" class="scene-trig-assigned-rich-card" style="display:none; background:linear-gradient(180deg, #131724 0%, #0d101a 100%); border:1px solid #00ffcc; border-radius:6px; padding:8px 10px; margin-bottom:7px; box-shadow:0 2px 10px rgba(0,255,204,0.12);">
                                <!-- Top Row: Cover Art + Info + Badges + Remove Button -->
                                <div style="display:flex; gap:9px; align-items:flex-start;">
                                    <!-- Album Art / Vinyl Fallback -->
                                    <div class="scene-trig-art-box" style="width:44px; height:44px; border-radius:5px; overflow:hidden; flex-shrink:0; background:#181c28; border:1px solid rgba(0,229,255,0.4); display:flex; align-items:center; justify-content:center; position:relative; box-shadow:0 2px 6px rgba(0,0,0,0.6);">
                                        <img id="scene-trig-track-art-img" src="" alt="Album Art" style="width:100%; height:100%; object-fit:cover; display:none;">
                                        <span id="scene-trig-track-art-fallback" style="display:block;">
                                            <svg viewBox="0 0 32 32" width="28" height="28" style="display:block;"><circle cx="16" cy="16" r="13" fill="#1e2230" stroke="#3a3e52" stroke-width="1"/><circle cx="16" cy="16" r="8" fill="#141722"/><circle cx="16" cy="16" r="4.5" fill="#ff007f"/><circle cx="16" cy="16" r="1.5" fill="#0d0f17"/></svg>
                                        </span>
                                    </div>

                                    <!-- Track Title, Artist, Album & Metadata Pills -->
                                    <div style="min-width:0; flex:1;">
                                        <div style="display:flex; align-items:center; justify-content:space-between; gap:4px;">
                                            <div style="display:flex; align-items:center; gap:5px;">
                                                <span style="font-size:7px; font-weight:800; color:#00ffcc; text-transform:uppercase; letter-spacing:0.5px;">● ASSIGNED TRACK</span>
                                                <span id="scene-trig-track-source-tag" style="color:#00e5ff; font-family:'JetBrains Mono',monospace; font-size:7px; background:rgba(0,229,255,0.12); padding:1px 4px; border-radius:2px;">FROM DECK</span>
                                            </div>
                                            <button type="button" class="btn-mini danger" id="btn-scene-trig-remove-track" style="font-size:7.5px; padding:2px 6px; flex-shrink:0; cursor:pointer;">🗑️ REMOVE</button>
                                        </div>
                                        <div id="scene-trig-track-title" style="font-size:10.5px; font-weight:800; color:#ffffff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-top:2px;">--</div>
                                        <div id="scene-trig-track-artist" style="font-size:8.5px; color:#a6b8d4; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">--</div>
                                        <div id="scene-trig-track-album" style="font-size:7.5px; color:#78869e; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; display:none;">--</div>

                                        <!-- Metadata Badges: Length, BPM, Key -->
                                        <div style="display:flex; align-items:center; gap:4px; margin-top:4px; flex-wrap:wrap;">
                                            <span id="scene-trig-badge-duration" class="scene-cog-val-badge" style="font-size:7.5px; padding:1px 4px; display:none;">⏱ --:--</span>
                                            <span id="scene-trig-badge-bpm" class="scene-cog-val-badge" style="font-size:7.5px; padding:1px 4px; display:none;">⚡ --- BPM</span>
                                            <span id="scene-trig-badge-key" class="scene-cog-val-badge" style="font-size:7.5px; padding:1px 4px; color:#a888ff; border-color:rgba(168,136,255,0.4); display:none;">🎹 --</span>
                                        </div>
                                    </div>
                                </div>

                                <!-- Match Mode Row (Fuzzy vs Exact) -->
                                <div style="display:flex; align-items:center; justify-content:space-between; margin-top:6px; padding-top:5px; border-top:1px solid rgba(255,255,255,0.08); font-size:7.5px;">
                                    <div style="display:flex; align-items:center; gap:4px;">
                                        <span style="color:#8c909e;">MATCH MODE:</span>
                                        <button type="button" class="btn-micro active" id="btn-scene-trig-match-fuzzy" style="font-size:7px; padding:1px 5px;" title="Matches core title & artist even if remix brackets like (Extended Mix) differ">FUZZY (RECOMMENDED)</button>
                                        <button type="button" class="btn-micro" id="btn-scene-trig-match-exact" style="font-size:7px; padding:1px 5px;" title="Requires 100% exact character-for-character title match">EXACT</button>
                                    </div>
                                </div>

                                <!-- Disarm Cooldown Period Scale & Quick Presets -->
                                <div style="margin-top:6px; padding:6px 8px; background:rgba(0,0,0,0.3); border:1px solid rgba(255,255,255,0.08); border-radius:5px;">
                                    <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:4px;">
                                        <div style="display:flex; align-items:center; gap:5px;">
                                            <span style="font-size:8px; font-weight:800; color:#ffaa00; text-transform:uppercase;">⏱️ DISARM COOLDOWN:</span>
                                            <span id="scene-trig-cooldown-display" style="font-size:8.5px; font-weight:800; color:#00ffcc; font-family:'JetBrains Mono',monospace;">5 MIN</span>
                                        </div>
                                        <div style="display:flex; align-items:center; gap:3px;" id="scene-trig-cooldown-presets">
                                            <button type="button" class="btn-micro scene-trig-cooldown-preset" data-mins="1" style="font-size:7px; padding:1px 4px;">1m</button>
                                            <button type="button" class="btn-micro scene-trig-cooldown-preset" data-mins="2" style="font-size:7px; padding:1px 4px;">2m</button>
                                            <button type="button" class="btn-micro scene-trig-cooldown-preset active" data-mins="5" style="font-size:7px; padding:1px 4px;">5m (Def)</button>
                                            <button type="button" class="btn-micro scene-trig-cooldown-preset" data-mins="10" style="font-size:7px; padding:1px 4px;">10m</button>
                                            <button type="button" class="btn-micro scene-trig-cooldown-preset" data-mins="15" style="font-size:7px; padding:1px 4px;">15m</button>
                                            <button type="button" class="btn-micro scene-trig-cooldown-preset" data-mins="30" style="font-size:7px; padding:1px 4px;">30m</button>
                                        </div>
                                    </div>
                                    <div style="display:flex; align-items:center; gap:8px;">
                                        <span style="font-size:7.5px; color:#8c909e; font-family:'JetBrains Mono',monospace;">1m</span>
                                        <input type="range" id="slider-scene-trig-cooldown" min="1" max="30" step="1" value="5" style="flex:1; accent-color:#00ffcc; cursor:pointer; height:4px;">
                                        <span style="font-size:7.5px; color:#8c909e; font-family:'JetBrains Mono',monospace;">30m</span>
                                    </div>
                                    <div style="font-size:7px; color:#8c909e; margin-top:3px; line-height:1.3;">
                                        💡 After auto-triggering or when selecting a new scene, this trigger disarms for the selected duration to prevent accidental re-triggering.
                                    </div>
                                </div>

                                <!-- Live Disarm Countdown Status Banner -->
                                <div id="scene-trig-cooldown-status-banner" style="display:none; margin-top:6px; padding:6px 9px; border-radius:5px; align-items:center; justify-content:space-between; gap:8px; background:linear-gradient(135deg, rgba(255,170,0,0.14) 0%, rgba(20,18,24,0.95) 100%); border:1px solid rgba(255,170,0,0.45);">
                                    <div style="display:flex; align-items:center; gap:6px;">
                                        <span style="font-size:13px;">⏳</span>
                                        <div>
                                            <div style="font-size:7.5px; font-weight:800; color:#ffaa00; text-transform:uppercase; letter-spacing:0.4px;">TRIGGER DISARMED (IN COOLDOWN)</div>
                                            <div id="scene-trig-cooldown-timer-text" style="font-size:11px; font-weight:900; color:#00ffcc; font-family:'JetBrains Mono',monospace; letter-spacing:0.5px;">04:35 REMAINING</div>
                                        </div>
                                    </div>
                                    <button type="button" class="btn-mini" id="btn-scene-trig-rearm-now" style="font-size:7.5px; font-weight:800; padding:3px 7px; background:rgba(0,255,204,0.18); border:1px solid #00ffcc; color:#00ffcc; border-radius:3px; cursor:pointer;" title="Clear cooldown countdown and re-arm trigger immediately">
                                        ⚡ RE-ARM NOW
                                    </button>
                                </div>

                                <!-- What will happen explanation banner -->
                                <div id="scene-trig-action-explanation" style="margin-top:5px; padding:4px 7px; background:rgba(0,255,204,0.08); border:1px solid rgba(0,255,204,0.25); border-radius:4px; font-size:7.5px; color:#d6faff; line-height:1.35;">
                                    🎯 <strong>Auto-Action:</strong> When this track plays on any active deck, VFX Studio will automatically switch to this scene.
                                </div>
                            </div>

                            <div id="scene-trig-track-unassigned-card" style="background:#0e1017; border:1px dashed #2a2e3d; border-radius:5px; padding:8px 10px; margin-bottom:7px;">
                                <div style="font-size:8px; color:#9aa0b2; margin-bottom:6px;">
                                    No track assigned to this scene yet. Each track can only activate <strong>one scene or video at a time</strong>.
                                </div>

                                <!-- Drag & Drop audio file area -->
                                <div id="scene-trig-drop-zone" class="scene-trig-drop-zone" title="Drag and drop an audio file (.mp3, .wav, .aiff, .flac, etc.) here from your files/folders">
                                    📂 DRAG & DROP AUDIO FILE HERE
                                    <div style="font-size:7.5px; opacity:0.75; margin-top:2px; font-weight:400; color:#cfd6e6;">(or click to browse audio file)</div>
                                </div>
                                <input type="file" id="input-scene-trig-file" accept="audio/*,.mp3,.wav,.aiff,.aif,.flac,.m4a,.aac" style="display:none;">

                                <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:6px;">
                                    <button type="button" class="btn-mini" id="btn-scene-trig-use-nowplaying" style="background:rgba(0,255,204,0.14); border:1px solid #00ffcc; color:#00ffcc; font-size:8px; font-weight:800; padding:4px 7px; cursor:pointer; border-radius:3px;">
                                        🎧 USE TRACK NOW PLAYING
                                    </button>
                                    <button type="button" class="btn-mini" id="btn-scene-trig-use-shazam" style="background:rgba(0,136,255,0.14); border:1px solid #0088ff; color:#00bbff; font-size:8px; font-weight:800; padding:4px 7px; cursor:pointer; border-radius:3px;">
                                        🔍 USE LAST SHAZAM MATCH
                                    </button>
                                    <button type="button" class="btn-mini" id="btn-scene-trig-browse-file" style="background:rgba(255,204,0,0.14); border:1px solid #ffcc00; color:#ffcc00; font-size:8px; font-weight:800; padding:4px 7px; cursor:pointer; border-radius:3px;">
                                        📁 BROWSE FOLDER...
                                    </button>
                                </div>
                                <div style="display:flex; gap:5px; align-items:center;">
                                    <input type="text" id="input-scene-trig-track-title" placeholder="Or type Track Title..." class="hud-input" style="flex:1.2; font-size:8.5px; padding:3px 6px;">
                                    <input type="text" id="input-scene-trig-track-artist" placeholder="Artist..." class="hud-input" style="flex:0.8; font-size:8.5px; padding:3px 6px;">
                                    <button type="button" class="btn-mini" id="btn-scene-trig-save-manual" style="font-size:8px; font-weight:800; padding:3px 7px; border-radius:3px; cursor:pointer;">SET</button>
                                </div>
                            </div>

                            <div id="scene-trig-conflict-alert" style="display:none; font-size:7.5px; color:#ffaa00; background:rgba(255,170,0,0.12); border:1px solid rgba(255,170,0,0.35); border-radius:4px; padding:4px 7px; margin-top:4px;">
                                ⚠️ <strong>Reassignment Note:</strong> Track was previously assigned to <span id="scene-trig-conflict-target"></span>. It has been moved to this scene.
                            </div>
                        </div>
                    </div>

                    <!-- SECTION 5: 📱 TOUCH PAD / STREAM DECK FAVOURITE (BANK 1 — VFX SCENES) -->
                    <div class="scene-cog-card" id="scene-cog-pad-fav-section">
                        <div class="scene-cog-card-header">
                            <div>
                                <div class="scene-cog-card-title">📱 IPAD TOUCH DECK / STREAM DECK FAVOURITE (BANK 1)</div>
                                <div class="scene-cog-card-desc">Pin this VFX scene to any Pad 01–16 on Bank 1 for one-tap control next to your decks</div>
                            </div>
                        </div>
                        <div id="scene-cog-pad-fav-picker" style="margin-top:6px;"></div>
                    </div>
                </div>

                <div class="scene-cog-footer">
                    <button type="button" class="scene-cog-btn-reset" id="btn-scene-cog-reset" title="Reset this specific scene back to its initial factory build state">
                        ↺ RESET TO INITIAL BUILD STATE
                    </button>
                    <div class="scene-cog-footer-right">
                        <button type="button" class="scene-cog-btn-remember" id="btn-scene-cog-remember" title="Remember all current DJ/Station/Flyer branding positions, spins, speeds, Macro Faders & Lighting settings for this scene">
                            💾 REMEMBER CONFIG FOR SCENE
                        </button>
                        <button type="button" class="scene-cog-btn-done" id="btn-scene-cog-done">
                            ✓ DONE
                        </button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(modalBackdrop);
        bindModalEvents();
        return modalBackdrop;
    }

    function bindModalEvents() {
        const closeBtn = document.getElementById('btn-scene-cog-close');
        const doneBtn = document.getElementById('btn-scene-cog-done');
        const activateBtn = document.getElementById('btn-scene-cog-activate');
        const speedSlider = document.getElementById('slider-scene-cog-speed');
        const speedPresets = document.querySelectorAll('#scene-cog-speed-presets .scene-cog-preset-btn');
        const handoverSlider = document.getElementById('slider-handover-tolerance');
        const handoverPresets = document.querySelectorAll('.scene-cog-handover-preset');
        const gainSlider = document.getElementById('slider-scene-cog-gain');
        const sensSlider = document.getElementById('slider-scene-cog-sens');
        const bloomSlider = document.getElementById('slider-scene-cog-bloom');
        const rememberBtn = document.getElementById('btn-scene-cog-remember');
        const resetBtn = document.getElementById('btn-scene-cog-reset');
        const gotoBrandingBtn = document.getElementById('btn-scene-cog-goto-branding');
        const gotoLightingBtn = document.getElementById('btn-scene-cog-goto-lighting');

        if (closeBtn) closeBtn.addEventListener('click', closeSceneConfigModal);
        if (doneBtn) doneBtn.addEventListener('click', closeSceneConfigModal);
        if (modalBackdrop) {
            modalBackdrop.addEventListener('click', (e) => {
                if (e.target === modalBackdrop) closeSceneConfigModal();
            });
        }

        if (activateBtn) {
            activateBtn.addEventListener('click', () => {
                if (typeof selectFX === 'function') {
                    selectFX(activeConfigSceneId);
                    renderModalState(activeConfigSceneId);
                }
            });
        }

        // Effect Speed Slider
        if (speedSlider) {
            speedSlider.addEventListener('input', (e) => {
                const val = parseFloat(e.target.value);
                if (isNaN(val)) return;
                applySpeedToScene(activeConfigSceneId, val);
            });
        }

        speedPresets.forEach(btn => {
            btn.addEventListener('click', () => {
                const val = parseFloat(btn.getAttribute('data-speed'));
                if (!isNaN(val)) {
                    if (speedSlider) speedSlider.value = String(val);
                    applySpeedToScene(activeConfigSceneId, val);
                }
            });
        });

        // Hellfire Handover Tolerance Slider (Scene 04 / FX 3)
        if (handoverSlider) {
            handoverSlider.addEventListener('input', (e) => {
                const val = parseInt(e.target.value, 10);
                if (isNaN(val)) return;
                applyHandoverTolerance(val);
            });
        }

        handoverPresets.forEach(btn => {
            btn.addEventListener('click', () => {
                const val = parseInt(btn.getAttribute('data-thresh'), 10);
                if (!isNaN(val)) {
                    if (handoverSlider) handoverSlider.value = String(val);
                    applyHandoverTolerance(val);
                }
            });
        });

        // Macro Faders inside modal -> sync with main console sliders
        if (gainSlider) {
            gainSlider.addEventListener('input', (e) => {
                const val = parseFloat(e.target.value);
                const mainSlider = document.getElementById('slider-gain');
                if (mainSlider) {
                    mainSlider.value = String(val);
                    mainSlider.dispatchEvent(new Event('input', { bubbles: true }));
                }
                SceneProfileManager.updateParam(activeConfigSceneId, 'macro', 'gain', val);
                const label = document.getElementById('scene-cog-gain-val');
                if (label) label.textContent = `${val.toFixed(1)}x`;
                renderSnapshotSummary(activeConfigSceneId);
        renderTriggerState(activeConfigSceneId);
                refreshAllSceneCardBadges();
                updateActiveSceneBanner();
            });
        }

        if (sensSlider) {
            sensSlider.addEventListener('input', (e) => {
                const val = parseFloat(e.target.value);
                const mainSlider = document.getElementById('slider-sens');
                if (mainSlider) {
                    mainSlider.value = String(val);
                    mainSlider.dispatchEvent(new Event('input', { bubbles: true }));
                }
                SceneProfileManager.updateParam(activeConfigSceneId, 'macro', 'sens', val);
                const label = document.getElementById('scene-cog-sens-val');
                if (label) label.textContent = `${val.toFixed(1)}x`;
                renderSnapshotSummary(activeConfigSceneId);
        renderTriggerState(activeConfigSceneId);
                refreshAllSceneCardBadges();
                updateActiveSceneBanner();
            });
        }

        if (bloomSlider) {
            bloomSlider.addEventListener('input', (e) => {
                const val = parseFloat(e.target.value);
                const mainSlider = document.getElementById('slider-bloom');
                if (mainSlider) {
                    mainSlider.value = String(val);
                    mainSlider.dispatchEvent(new Event('input', { bubbles: true }));
                }
                SceneProfileManager.updateParam(activeConfigSceneId, 'macro', 'bloom', val);
                const label = document.getElementById('scene-cog-bloom-val');
                if (label) label.textContent = `${val.toFixed(2)}x`;
                renderSnapshotSummary(activeConfigSceneId);
        renderTriggerState(activeConfigSceneId);
                refreshAllSceneCardBadges();
                updateActiveSceneBanner();
            });
        }

        // Remember Config Button
        if (rememberBtn) {
            rememberBtn.addEventListener('click', () => {
                rememberSceneConfig(activeConfigSceneId);
            });
        }

        // Reset Scene Button
        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                resetSceneToInitialBuildState(activeConfigSceneId);
            });
        }

        // Quick Console Links
        if (gotoBrandingBtn) {
            gotoBrandingBtn.addEventListener('click', () => {
                closeSceneConfigModal();
                if (typeof switchTab === 'function') switchTab('branding');
            });
        }
        if (gotoLightingBtn) {
            gotoLightingBtn.addEventListener('click', () => {
                closeSceneConfigModal();
                if (typeof switchTab === 'function') switchTab('lighting');
            });
        }

        // =====================================================================
        // SECTION 2B: QUICK LOGO & BRANDING EVENT HANDLERS
        // =====================================================================
        const djLogoToggleBtn = document.getElementById('btn-scene-cog-djlogo-toggle');
        if (djLogoToggleBtn) {
            djLogoToggleBtn.addEventListener('click', () => {
                const profile = SceneProfileManager.getProfile(activeConfigSceneId);
                const curEnabled = profile?.djLogo?.enabled !== false;
                const nextEnabled = !curEnabled;
                SceneProfileManager.updateParam(activeConfigSceneId, 'djLogo', 'enabled', nextEnabled);

                djLogoToggleBtn.textContent = nextEnabled ? '🎧 DJ LOGO: ON' : '🎧 DJ LOGO: OFF';
                djLogoToggleBtn.style.background = nextEnabled ? 'rgba(0,255,204,0.18)' : 'rgba(255,255,255,0.06)';
                djLogoToggleBtn.style.color = nextEnabled ? '#00ffcc' : 'rgba(255,255,255,0.5)';
                djLogoToggleBtn.style.borderColor = nextEnabled ? '#00ffcc' : 'rgba(255,255,255,0.15)';

                const isCurrentOnStage = (vfx && typeof vfx.getCurrentFX === 'function' && vfx.getCurrentFX() === activeConfigSceneId);
                if (isCurrentOnStage && vfx && typeof vfx.setLogoVisible === 'function') {
                    vfx.setLogoVisible(nextEnabled);
                    const btnToggleDj = document.getElementById('btn-toggle-dj-logo-top');
                    if (btnToggleDj) btnToggleDj.classList.toggle('active', nextEnabled);
                    const djPowerText = document.getElementById('dj-power-status-text');
                    if (djPowerText) djPowerText.textContent = nextEnabled ? 'ACTIVE ON' : 'OFF';
                }
                renderSnapshotSummary(activeConfigSceneId);
                refreshAllSceneCardBadges();
                updateActiveSceneBanner();
            });
        }

        const logoPosBtns = document.querySelectorAll('#scene-cog-logo-pos-pills [data-logopos]');
        logoPosBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const pos = btn.getAttribute('data-logopos');
                if (!pos) return;
                SceneProfileManager.updateParam(activeConfigSceneId, 'djLogo', 'position', pos);
                logoPosBtns.forEach(b => b.classList.toggle('active', b.getAttribute('data-logopos') === pos));
                const posLabel = document.getElementById('scene-cog-logo-pos-label');
                if (posLabel) posLabel.textContent = pos.toUpperCase();

                const isCurrentOnStage = (vfx && typeof vfx.getCurrentFX === 'function' && vfx.getCurrentFX() === activeConfigSceneId);
                if (isCurrentOnStage && vfx && typeof vfx.setLogoPosition === 'function') {
                    vfx.setLogoPosition(pos);
                    document.querySelectorAll('#logo-pos-pills .mode-pill[data-pos]').forEach(p => {
                        p.classList.toggle('active', p.getAttribute('data-pos') === pos);
                    });
                }
                renderSnapshotSummary(activeConfigSceneId);
                refreshAllSceneCardBadges();
                updateActiveSceneBanner();
            });
        });

        const logoSpinBtns = document.querySelectorAll('#scene-cog-logo-spin-pills [data-logospin]');
        logoSpinBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const spin = btn.getAttribute('data-logospin');
                if (!spin) return;
                SceneProfileManager.updateParam(activeConfigSceneId, 'djLogo', 'spin', spin);
                logoSpinBtns.forEach(b => b.classList.toggle('active', b.getAttribute('data-logospin') === spin));
                const spinLabel = document.getElementById('scene-cog-logo-spin-label');
                if (spinLabel) spinLabel.textContent = spin.toUpperCase();

                const isCurrentOnStage = (vfx && typeof vfx.getCurrentFX === 'function' && vfx.getCurrentFX() === activeConfigSceneId);
                if (isCurrentOnStage && vfx && typeof vfx.setLogoSpinMode === 'function') {
                    vfx.setLogoSpinMode(spin);
                    document.querySelectorAll('#logo-spin-pills .mode-pill[data-spin]').forEach(p => {
                        p.classList.toggle('active', p.getAttribute('data-spin') === spin);
                    });
                }
                renderSnapshotSummary(activeConfigSceneId);
                refreshAllSceneCardBadges();
                updateActiveSceneBanner();
            });
        });

        const logoSpinSpeedSlider = document.getElementById('slider-scene-cog-logo-spinspeed');
        if (logoSpinSpeedSlider) {
            logoSpinSpeedSlider.addEventListener('input', (e) => {
                const spd = parseFloat(e.target.value) || 0.2;
                SceneProfileManager.updateParam(activeConfigSceneId, 'djLogo', 'spinSpeed', spd);
                const valEl = document.getElementById('scene-cog-logo-spinspeed-val');
                if (valEl) valEl.textContent = `${spd.toFixed(1)}x`;

                const isCurrentOnStage = (vfx && typeof vfx.getCurrentFX === 'function' && vfx.getCurrentFX() === activeConfigSceneId);
                if (isCurrentOnStage && vfx && typeof vfx.setLogoSpinSpeed === 'function') {
                    vfx.setLogoSpinSpeed(spd);
                    const mainSpin = document.getElementById('slider-logo-spin-speed');
                    const mainSpinVal = document.getElementById('logo-spin-speed-val');
                    if (mainSpin) mainSpin.value = String(spd);
                    if (mainSpinVal) mainSpinVal.textContent = `${spd.toFixed(1)}x`;
                }
                renderSnapshotSummary(activeConfigSceneId);
                refreshAllSceneCardBadges();
                updateActiveSceneBanner();
            });
        }

        const logoScaleSlider = document.getElementById('slider-scene-cog-logo-scale');
        if (logoScaleSlider) {
            logoScaleSlider.addEventListener('input', (e) => {
                const sc = parseFloat(e.target.value) || 1.0;
                SceneProfileManager.updateParam(activeConfigSceneId, 'djLogo', 'scale', sc);
                const valEl = document.getElementById('scene-cog-logo-scale-val');
                if (valEl) valEl.textContent = `${sc.toFixed(2)}x`;

                const isCurrentOnStage = (vfx && typeof vfx.getCurrentFX === 'function' && vfx.getCurrentFX() === activeConfigSceneId);
                if (isCurrentOnStage && vfx && typeof vfx.setLogoScale === 'function') {
                    vfx.setLogoScale(sc);
                    const mainScale = document.getElementById('slider-logo-scale');
                    const mainScaleVal = document.getElementById('logo-scale-val');
                    if (mainScale) mainScale.value = String(sc);
                    if (mainScaleVal) mainScaleVal.textContent = `${sc.toFixed(1)}x`;
                }
                renderSnapshotSummary(activeConfigSceneId);
                refreshAllSceneCardBadges();
                updateActiveSceneBanner();
            });
        }

        // =====================================================================
        // SECTION 4: 🎯 SCENE AUTO-SWITCH TRIGGER EVENT HANDLERS
        // =====================================================================
        const trigToggleBtn = document.getElementById('btn-scene-trigger-toggle');
        const trigModeBtns = document.querySelectorAll('#scene-cog-modal [data-trigmode]');
        const useNowPlayingBtn = document.getElementById('btn-scene-trig-use-nowplaying');
        const useShazamBtn = document.getElementById('btn-scene-trig-use-shazam');
        const saveManualBtn = document.getElementById('btn-scene-trig-save-manual');
        const removeTrackBtn = document.getElementById('btn-scene-trig-remove-track');
        const matchFuzzyBtn = document.getElementById('btn-scene-trig-match-fuzzy');
        const matchExactBtn = document.getElementById('btn-scene-trig-match-exact');
        const browseFileBtn = document.getElementById('btn-scene-trig-browse-file');
        const fileInput = document.getElementById('input-scene-trig-file');
        const dropZone = document.getElementById('scene-trig-drop-zone');

        async function handleAudioFile(file) {
            if (!file) return;
            if (typeof showToast === 'function') {
                showToast(`⏳ Reading "${file.name}" metadata...`);
            }
            const meta = await extractAudioFileMetadata(file);
            const title = meta.title || file.name.replace(/\.[a-zA-Z0-9]{2,5}$/, '');
            const artist = meta.artist || '';
            const key = `scene_${activeConfigSceneId}`;
            const sceneMeta = getSceneMeta(activeConfigSceneId);
            const res = sceneTriggersService.assignTrack(key, {
                title,
                artist,
                album: meta.album || '',
                bpm: meta.bpm || 0,
                key: meta.key || '',
                duration: meta.duration || 0,
                artworkUrl: meta.artworkUrl || '',
                source: 'file',
                targetType: 'scene',
                targetId: activeConfigSceneId,
                targetName: `Scene ${String(activeConfigSceneId + 1).padStart(2, '0')}: ${sceneMeta.name}`
            });
            renderTriggerState(activeConfigSceneId);
            refreshAllSceneCardBadges();
            updateActiveSceneBanner();
            if (typeof showToast === 'function') {
                const notice = res.unassignedFrom ? ` (Transferred from ${res.unassignedFrom})` : '';
                const durNotice = meta.duration > 0 ? ` [${Math.floor(meta.duration / 60)}:${String(meta.duration % 60).padStart(2, '0')}]` : '';
                showToast(`📁 Dropped & Assigned "${title}"${durNotice} to Scene ${activeConfigSceneId + 1}${notice}!`);
            }
        }

        const unassignedCard = document.getElementById('scene-trig-track-unassigned-card');

        function setupDropListeners(targetEl) {
            if (!targetEl) return;
            targetEl.addEventListener('dragover', (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
                if (dropZone) dropZone.classList.add('drag-over');
                if (unassignedCard) unassignedCard.classList.add('drag-over');
            });
            targetEl.addEventListener('dragenter', (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
                if (dropZone) dropZone.classList.add('drag-over');
                if (unassignedCard) unassignedCard.classList.add('drag-over');
            });
            targetEl.addEventListener('dragleave', (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (e.relatedTarget && targetEl.contains(e.relatedTarget)) return;
                if (dropZone) dropZone.classList.remove('drag-over');
                if (unassignedCard) unassignedCard.classList.remove('drag-over');
            });
            targetEl.addEventListener('drop', (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (dropZone) dropZone.classList.remove('drag-over');
                if (unassignedCard) unassignedCard.classList.remove('drag-over');
                const files = e.dataTransfer?.files;
                if (files && files.length > 0) {
                    handleAudioFile(files[0]);
                }
            });
        }

        if (browseFileBtn && fileInput) {
            browseFileBtn.addEventListener('click', () => {
                fileInput.value = '';
                fileInput.click();
            });
        }

        if (dropZone && fileInput) {
            dropZone.addEventListener('click', () => {
                fileInput.value = '';
                fileInput.click();
            });
            setupDropListeners(dropZone);
        }

        if (unassignedCard) {
            setupDropListeners(unassignedCard);
        }

        if (modalBackdrop) {
            // Prevent browser from navigating away or opening audio file when dragged over modal
            modalBackdrop.addEventListener('dragover', (e) => {
                e.preventDefault();
                if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
            });
            modalBackdrop.addEventListener('drop', (e) => {
                e.preventDefault();
            });
        }

        if (fileInput) {
            fileInput.addEventListener('change', (e) => {
                const files = e.target?.files;
                if (files && files.length > 0) {
                    handleAudioFile(files[0]);
                }
            });
        }

        if (trigToggleBtn) {
            trigToggleBtn.addEventListener('click', () => {
                const key = `scene_${activeConfigSceneId}`;
                const cfg = sceneTriggersService.getTrigger(key);
                const nextState = !cfg.enabled;
                sceneTriggersService.setTriggerEnabled(key, nextState);
                renderTriggerState(activeConfigSceneId);
                refreshAllSceneCardBadges();
                updateActiveSceneBanner();
                if (typeof showToast === 'function') {
                    showToast(nextState ? `🎯 Auto-Trigger Armed for Scene ${activeConfigSceneId + 1}` : `○ Auto-Trigger Disarmed`);
                }
            });
        }

        if (useNowPlayingBtn) {
            useNowPlayingBtn.addEventListener('click', async () => {
                const trk = (typeof window.getCurrentOnAirTrack === 'function') ? window.getCurrentOnAirTrack() : null;
                if (!trk || !trk.title) {
                    if (typeof showToast === 'function') {
                        showToast('⚠️ No active on-air track detected on decks. Load/play a track or type manually.');
                    }
                    return;
                }
                const key = `scene_${activeConfigSceneId}`;
                const meta = getSceneMeta(activeConfigSceneId);
                let art = trk.artworkUrl || '';
                let alb = trk.album || '';
                let dur = trk.duration || 0;
                if (!art && typeof fetchExternalArtworkLookup === 'function') {
                    try {
                        const ext = await fetchExternalArtworkLookup(trk.title, trk.artist);
                        if (ext.artworkUrl) art = ext.artworkUrl;
                        if (!alb && ext.album) alb = ext.album;
                        if (!dur && ext.duration) dur = ext.duration;
                    } catch (e) {}
                }
                const res = sceneTriggersService.assignTrack(key, {
                    title: trk.title,
                    artist: trk.artist || '',
                    album: alb,
                    bpm: trk.bpm || 0,
                    key: trk.key || '',
                    duration: dur,
                    artworkUrl: art,
                    source: 'deck',
                    targetType: 'scene',
                    targetId: activeConfigSceneId,
                    targetName: `Scene ${String(activeConfigSceneId + 1).padStart(2, '0')}: ${meta.name}`
                });
                renderTriggerState(activeConfigSceneId);
                refreshAllSceneCardBadges();
                updateActiveSceneBanner();
                if (typeof showToast === 'function') {
                    const notice = res.unassignedFrom ? ` (Transferred from ${res.unassignedFrom})` : '';
                    showToast(`🎯 Assigned "${trk.title}" to Scene ${activeConfigSceneId + 1}${notice}!`);
                }
            });
        }

        if (useShazamBtn) {
            useShazamBtn.addEventListener('click', async () => {
                const trk = (typeof window.getLastShazamTrack === 'function') ? window.getLastShazamTrack() : null;
                if (!trk || !trk.title) {
                    if (typeof showToast === 'function') {
                        showToast('⚠️ No recent Shazam match found. Click [🔍 SHAZAM] on the console first.');
                    }
                    return;
                }
                const key = `scene_${activeConfigSceneId}`;
                const meta = getSceneMeta(activeConfigSceneId);
                let art = trk.coverart || trk.artworkUrl || '';
                let alb = trk.album || '';
                let dur = trk.duration || 0;
                if (!art && typeof fetchExternalArtworkLookup === 'function') {
                    try {
                        const ext = await fetchExternalArtworkLookup(trk.title, trk.artist);
                        if (ext.artworkUrl) art = ext.artworkUrl;
                        if (!alb && ext.album) alb = ext.album;
                        if (!dur && ext.duration) dur = ext.duration;
                    } catch (e) {}
                }
                const res = sceneTriggersService.assignTrack(key, {
                    title: trk.title,
                    artist: trk.artist || '',
                    album: alb,
                    bpm: trk.bpm || 0,
                    key: trk.key || '',
                    duration: dur,
                    artworkUrl: art,
                    source: 'shazam',
                    targetType: 'scene',
                    targetId: activeConfigSceneId,
                    targetName: `Scene ${String(activeConfigSceneId + 1).padStart(2, '0')}: ${meta.name}`
                });
                renderTriggerState(activeConfigSceneId);
                refreshAllSceneCardBadges();
                updateActiveSceneBanner();
                if (typeof showToast === 'function') {
                    const notice = res.unassignedFrom ? ` (Transferred from ${res.unassignedFrom})` : '';
                    showToast(`🎯 Assigned Shazam track "${trk.title}" to Scene ${activeConfigSceneId + 1}${notice}!`);
                }
            });
        }

        if (saveManualBtn) {
            saveManualBtn.addEventListener('click', async () => {
                const inTitle = document.getElementById('input-scene-trig-track-title');
                const inArtist = document.getElementById('input-scene-trig-track-artist');
                const titleVal = inTitle?.value?.trim();
                const artistVal = inArtist?.value?.trim() || '';
                if (!titleVal) {
                    if (typeof showToast === 'function') showToast('⚠️ Please enter a track title');
                    return;
                }
                const key = `scene_${activeConfigSceneId}`;
                const meta = getSceneMeta(activeConfigSceneId);
                let art = '';
                let alb = '';
                let dur = 0;
                try {
                    const ext = await fetchExternalArtworkLookup(titleVal, artistVal);
                    if (ext.artworkUrl) art = ext.artworkUrl;
                    if (ext.album) alb = ext.album;
                    if (ext.duration) dur = ext.duration;
                } catch (e) {}

                const res = sceneTriggersService.assignTrack(key, {
                    title: titleVal,
                    artist: artistVal,
                    album: alb,
                    duration: dur,
                    artworkUrl: art,
                    source: 'manual',
                    targetType: 'scene',
                    targetId: activeConfigSceneId,
                    targetName: `Scene ${String(activeConfigSceneId + 1).padStart(2, '0')}: ${meta.name}`
                });
                renderTriggerState(activeConfigSceneId);
                refreshAllSceneCardBadges();
                updateActiveSceneBanner();
                if (typeof showToast === 'function') {
                    const notice = res.unassignedFrom ? ` (Transferred from ${res.unassignedFrom})` : '';
                    showToast(`🎯 Assigned "${titleVal}" to Scene ${activeConfigSceneId + 1}${notice}!`);
                }
            });
        }

        if (removeTrackBtn) {
            removeTrackBtn.addEventListener('click', () => {
                const key = `scene_${activeConfigSceneId}`;
                sceneTriggersService.removeTrack(key);
                renderTriggerState(activeConfigSceneId);
                refreshAllSceneCardBadges();
                updateActiveSceneBanner();
                if (typeof showToast === 'function') {
                    showToast(`✕ Removed track trigger from Scene ${activeConfigSceneId + 1}`);
                }
            });
        }

        if (matchFuzzyBtn) {
            matchFuzzyBtn.addEventListener('click', () => {
                const key = `scene_${activeConfigSceneId}`;
                const cfg = sceneTriggersService.getTrigger(key);
                cfg.track.matchMode = 'fuzzy';
                sceneTriggersService.saveToStorage();
                renderTriggerState(activeConfigSceneId);
            });
        }

        if (matchExactBtn) {
            matchExactBtn.addEventListener('click', () => {
                const key = `scene_${activeConfigSceneId}`;
                const cfg = sceneTriggersService.getTrigger(key);
                cfg.track.matchMode = 'exact';
                sceneTriggersService.saveToStorage();
                renderTriggerState(activeConfigSceneId);
            });
        }

        // Disarm Cooldown Slider, Presets & Immediate Re-Arm
        const cdSlider = document.getElementById('slider-scene-trig-cooldown');
        const cdDisp = document.getElementById('scene-trig-cooldown-display');
        if (cdSlider) {
            cdSlider.addEventListener('input', (e) => {
                const mins = Math.max(1, Math.min(30, parseInt(e.target.value, 10) || 5));
                if (cdDisp) cdDisp.textContent = `${mins} MIN`;
                document.querySelectorAll('.scene-trig-cooldown-preset').forEach(btn => {
                    btn.classList.toggle('active', parseInt(btn.getAttribute('data-mins'), 10) === mins);
                });
                sceneTriggersService.setCooldownMinutes(`scene_${activeConfigSceneId}`, mins);
            });
        }

        document.querySelectorAll('.scene-trig-cooldown-preset').forEach(btn => {
            btn.addEventListener('click', () => {
                const mins = parseInt(btn.getAttribute('data-mins'), 10) || 5;
                if (cdSlider) cdSlider.value = mins;
                if (cdDisp) cdDisp.textContent = `${mins} MIN`;
                document.querySelectorAll('.scene-trig-cooldown-preset').forEach(b => {
                    b.classList.toggle('active', parseInt(b.getAttribute('data-mins'), 10) === mins);
                });
                sceneTriggersService.setCooldownMinutes(`scene_${activeConfigSceneId}`, mins);
            });
        });

        const rearmBtn = document.getElementById('btn-scene-trig-rearm-now');
        if (rearmBtn) {
            rearmBtn.addEventListener('click', () => {
                const key = `scene_${activeConfigSceneId}`;
                sceneTriggersService.clearCooldown(key);
                renderTriggerState(activeConfigSceneId);
                refreshAllSceneCardBadges();
                updateActiveSceneBanner();
                if (typeof showToast === 'function') {
                    showToast(`⚡ Trigger Re-Armed immediately for Scene ${activeConfigSceneId + 1}!`);
                }
            });
        }

        // Retro VHS Text Controls (Scene 24 / id 23)
        const vhsLine1 = document.getElementById('input-vhs-line1');
        const vhsBtnDjName = document.getElementById('btn-vhs-use-djname');
        const vhsLine2 = document.getElementById('input-vhs-line2');
        const vhsLine3 = document.getElementById('input-vhs-line3');
        const vhsChkLine1Track = document.getElementById('chk-vhs-line1-track');
        const vhsSelEffect = document.getElementById('select-vhs-effect');
        const vhsSelRot = document.getElementById('select-vhs-rotation-beats');
        const vhsPickerText = document.getElementById('picker-vhs-text-color');
        const vhsPickerLight = document.getElementById('picker-vhs-light-color');

        function saveRetroVhsParam(param, val) {
            if (activeConfigSceneId !== 23) return;
            const prof = SceneProfileManager.getProfile(23);
            if (!prof.retroVhsText) prof.retroVhsText = { ...getDefaultProfileForScene(23).retroVhsText };
            prof.retroVhsText[param] = val;
            SceneProfileManager.updateParam(23, 'retroVhsText', param, val);
            if (vfx && vfx.retroVhsTextScene) {
                vfx.retroVhsTextScene.updateConfig(prof.retroVhsText);
            }
            if (typeof window.broadcastSync === 'function') {
                window.broadcastSync({ type: 'set_retro_vhs_config', config: prof.retroVhsText });
            }
            renderSnapshotSummary(23);
            refreshAllSceneCardBadges();
        }

        function updateVhsLine1State(isNowPlayingActive) {
            if (vhsLine1) {
                vhsLine1.disabled = isNowPlayingActive;
                vhsLine1.style.opacity = isNowPlayingActive ? '0.35' : '1.0';
                vhsLine1.style.filter = isNowPlayingActive ? 'grayscale(90%)' : 'none';
                vhsLine1.style.cursor = isNowPlayingActive ? 'not-allowed' : 'text';
                vhsLine1.style.background = isNowPlayingActive ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.35)';
                vhsLine1.style.borderColor = isNowPlayingActive ? 'rgba(255,255,255,0.1)' : 'rgba(0,255,204,0.4)';
            }
            if (vhsBtnDjName) {
                vhsBtnDjName.disabled = isNowPlayingActive;
                vhsBtnDjName.style.opacity = isNowPlayingActive ? '0.35' : '1.0';
                vhsBtnDjName.style.cursor = isNowPlayingActive ? 'not-allowed' : 'pointer';
            }
            const statusPill = document.getElementById('vhs-line1-nowplaying-pill');
            if (statusPill) {
                statusPill.style.display = isNowPlayingActive ? 'inline-block' : 'none';
            }
        }

        if (vhsBtnDjName) {
            vhsBtnDjName.addEventListener('click', () => {
                const name = getDerivedDjName();
                if (vhsLine1) {
                    vhsLine1.value = name;
                }
                saveRetroVhsParam('line1', name);
                saveRetroVhsParam('line1UseNowPlaying', false);
                if (vhsChkLine1Track) vhsChkLine1Track.checked = false;
                updateVhsLine1State(false);
                showToast(`🎧 Set Line 1 to Registered DJ Name: ${name}`);
            });
        }
        if (vhsLine1) {
            vhsLine1.addEventListener('input', (e) => saveRetroVhsParam('line1', e.target.value));
        }
        if (vhsLine2) {
            vhsLine2.addEventListener('input', (e) => saveRetroVhsParam('line2', e.target.value));
        }
        if (vhsLine3) {
            vhsLine3.addEventListener('input', (e) => saveRetroVhsParam('line3', e.target.value));
        }
        if (vhsChkLine1Track) {
            vhsChkLine1Track.addEventListener('change', (e) => {
                const isNowPlaying = e.target.checked;
                saveRetroVhsParam('line1UseNowPlaying', isNowPlaying);
                updateVhsLine1State(isNowPlaying);
            });
        }
        if (vhsSelEffect) {
            vhsSelEffect.addEventListener('change', (e) => saveRetroVhsParam('effect', e.target.value));
        }
        if (vhsSelRot) {
            vhsSelRot.addEventListener('change', (e) => saveRetroVhsParam('rotationBeats', parseInt(e.target.value, 10)));
        }
        if (vhsPickerText) {
            vhsPickerText.addEventListener('input', (e) => saveRetroVhsParam('textColor', e.target.value));
        }
        if (vhsPickerLight) {
            vhsPickerLight.addEventListener('input', (e) => saveRetroVhsParam('lightColor', e.target.value));
        }
        document.querySelectorAll('#swatches-vhs-text-color .vhs-swatch').forEach(b => {
            b.addEventListener('click', () => {
                const col = b.getAttribute('data-color');
                if (vhsPickerText) vhsPickerText.value = col;
                saveRetroVhsParam('textColor', col);
            });
        });
        document.querySelectorAll('#swatches-vhs-light-color .vhs-light-swatch').forEach(b => {
            b.addEventListener('click', () => {
                const col = b.getAttribute('data-color');
                if (vhsPickerLight) vhsPickerLight.value = col;
                saveRetroVhsParam('lightColor', col);
            });
        });

        // Another Chance (Scene 25 / id 24) Controls
        const acPickerHeart = document.getElementById('picker-ac-heart-color');
        const acPickerGlow = document.getElementById('picker-ac-glow-color');
        const acSliderPulse = document.getElementById('slider-ac-pulse-intensity');
        const acLabelPulse = document.getElementById('label-ac-pulse-intensity-val');
        const acSelectMood = document.getElementById('select-ac-mood');
        const acChkRain = document.getElementById('chk-ac-rain');
        const acChkSteam = document.getElementById('chk-ac-steam');

        function saveAnotherChanceParam(param, val) {
            if (activeConfigSceneId !== 24) return;
            const prof = SceneProfileManager.getProfile(24);
            if (!prof.anotherChance) prof.anotherChance = { ...getDefaultProfileForScene(24).anotherChance };
            prof.anotherChance[param] = val;
            SceneProfileManager.updateParam(24, 'anotherChance', param, val);
            if (vfx && vfx.anotherChanceScene && typeof vfx.anotherChanceScene.updateConfig === 'function') {
                vfx.anotherChanceScene.updateConfig(prof.anotherChance);
            }
            renderSnapshotSummary(24);
            refreshAllSceneCardBadges();
        }

        if (acPickerHeart) {
            acPickerHeart.addEventListener('input', (e) => saveAnotherChanceParam('heartColor', e.target.value));
        }
        if (acPickerGlow) {
            acPickerGlow.addEventListener('input', (e) => saveAnotherChanceParam('glowColor', e.target.value));
        }
        document.querySelectorAll('#swatches-ac-heart-color .ac-heart-swatch').forEach(b => {
            b.addEventListener('click', () => {
                const col = b.getAttribute('data-color');
                if (acPickerHeart) acPickerHeart.value = col;
                saveAnotherChanceParam('heartColor', col);
            });
        });
        document.querySelectorAll('#swatches-ac-glow-color .ac-glow-swatch').forEach(b => {
            b.addEventListener('click', () => {
                const col = b.getAttribute('data-color');
                if (acPickerGlow) acPickerGlow.value = col;
                saveAnotherChanceParam('glowColor', col);
            });
        });
        if (acSliderPulse) {
            acSliderPulse.addEventListener('input', (e) => {
                const val = parseFloat(e.target.value);
                if (acLabelPulse) acLabelPulse.textContent = `${val.toFixed(1)}x`;
                saveAnotherChanceParam('pulseIntensity', val);
            });
        }
        if (acSelectMood) {
            acSelectMood.addEventListener('change', (e) => saveAnotherChanceParam('cityMood', e.target.value));
        }
        if (acChkRain) {
            acChkRain.addEventListener('change', (e) => saveAnotherChanceParam('rainRipples', e.target.checked));
        }
        if (acChkSteam) {
            acChkSteam.addEventListener('change', (e) => saveAnotherChanceParam('subwaySteam', e.target.checked));
        }

        // Retro Glitch Xmas (Scene 26 / id 25) Controls
        const xmasGreetingInput = document.getElementById('input-xmas-greeting');
        const xmasLogoInput = document.getElementById('input-xmas-logo');
        const xmasSubtitleInput = document.getElementById('input-xmas-subtitle');
        const xmasChkBrackets = document.getElementById('chk-xmas-brackets');
        const xmasSelectTheme = document.getElementById('select-xmas-theme');
        const xmasSliderTreeDur = document.getElementById('slider-xmas-tree-dur');
        const xmasLabelTreeDur = document.getElementById('label-xmas-tree-dur');
        const xmasSliderLogoDur = document.getElementById('slider-xmas-logo-dur');
        const xmasLabelLogoDur = document.getElementById('label-xmas-logo-dur');
        const xmasSliderGlitch = document.getElementById('slider-xmas-glitch');
        const xmasLabelGlitch = document.getElementById('label-xmas-glitch-val');

        function saveRetroXmasParam(param, val) {
            if (activeConfigSceneId !== 25) return;
            const prof = SceneProfileManager.getProfile(25);
            if (!prof.retroXmasGlitch) prof.retroXmasGlitch = { ...getDefaultProfileForScene(25).retroXmasGlitch };
            prof.retroXmasGlitch[param] = val;
            SceneProfileManager.updateParam(25, 'retroXmasGlitch', param, val);
            if (vfx && vfx.retroXmasGlitchScene && typeof vfx.retroXmasGlitchScene.updateConfig === 'function') {
                vfx.retroXmasGlitchScene.updateConfig(prof.retroXmasGlitch);
            }
            if (typeof window.broadcastSync === 'function') {
                window.broadcastSync({ type: 'set_retro_xmas_config', config: prof.retroXmasGlitch });
            }
            renderSnapshotSummary(25);
            refreshAllSceneCardBadges();
        }

        if (xmasGreetingInput) {
            xmasGreetingInput.addEventListener('input', (e) => saveRetroXmasParam('greetingText', e.target.value));
        }
        if (xmasLogoInput) {
            xmasLogoInput.addEventListener('input', (e) => saveRetroXmasParam('logoText', e.target.value));
        }
        if (xmasSubtitleInput) {
            xmasSubtitleInput.addEventListener('input', (e) => saveRetroXmasParam('subtitleText', e.target.value));
        }
        if (xmasChkBrackets) {
            xmasChkBrackets.addEventListener('change', (e) => saveRetroXmasParam('showBrackets', e.target.checked));
        }
        if (xmasSelectTheme) {
            xmasSelectTheme.addEventListener('change', (e) => saveRetroXmasParam('theme', e.target.value));
        }
        if (xmasSliderTreeDur) {
            xmasSliderTreeDur.addEventListener('input', (e) => {
                const val = parseFloat(e.target.value);
                if (xmasLabelTreeDur) xmasLabelTreeDur.textContent = `${val.toFixed(1)}s`;
                saveRetroXmasParam('treeDuration', val);
            });
        }
        if (xmasSliderLogoDur) {
            xmasSliderLogoDur.addEventListener('input', (e) => {
                const val = parseFloat(e.target.value);
                if (xmasLabelLogoDur) xmasLabelLogoDur.textContent = `${val.toFixed(1)}s`;
                saveRetroXmasParam('logoDuration', val);
            });
        }
        if (xmasSliderGlitch) {
            xmasSliderGlitch.addEventListener('input', (e) => {
                const val = parseFloat(e.target.value);
                if (xmasLabelGlitch) xmasLabelGlitch.textContent = `${val.toFixed(1)}x`;
                saveRetroXmasParam('glitchIntensity', val);
            });
        }

        // Spinning Xmas Bauble (Scene 27 / id 26) Controls
        const baubleFinishSelect = document.getElementById('select-bauble-finish');
        const baubleChkPattern = document.getElementById('chk-bauble-pattern');
        const baubleChkSnow = document.getElementById('chk-bauble-snow');
        const baubleChkBow = document.getElementById('chk-bauble-bow');

        function saveChristmasBaubleParam(param, val) {
            if (activeConfigSceneId !== 26) return;
            const prof = SceneProfileManager.getProfile(26);
            if (!prof.christmasBauble) prof.christmasBauble = { ...getDefaultProfileForScene(26).christmasBauble };
            prof.christmasBauble[param] = val;
            SceneProfileManager.updateParam(26, 'christmasBauble', param, val);
            if (vfx && vfx.christmasBaubleScene && typeof vfx.christmasBaubleScene.updateConfig === 'function') {
                vfx.christmasBaubleScene.updateConfig(prof.christmasBauble);
            }
            if (typeof window.broadcastSync === 'function') {
                window.broadcastSync({ type: 'set_christmas_bauble_config', config: prof.christmasBauble });
            }
            renderSnapshotSummary(26);
            refreshAllSceneCardBadges();
        }

        if (baubleFinishSelect) {
            baubleFinishSelect.addEventListener('change', (e) => saveChristmasBaubleParam('finish', e.target.value));
        }
        if (baubleChkPattern) {
            baubleChkPattern.addEventListener('change', (e) => saveChristmasBaubleParam('showPattern', e.target.checked));
        }
        if (baubleChkSnow) {
            baubleChkSnow.addEventListener('change', (e) => saveChristmasBaubleParam('showSnow', e.target.checked));
        }
        if (baubleChkBow) {
            baubleChkBow.addEventListener('change', (e) => saveChristmasBaubleParam('showBow', e.target.checked));
        }

        // Hanging Xmas Baubles (Scene 28 / id 27) Controls
        const hangingPaletteSelect = document.getElementById('select-hanging-palette');
        const hangingCountSelect = document.getElementById('select-hanging-count');
        const hangingChkEtch = document.getElementById('chk-hanging-etch');
        const hangingChkSnow = document.getElementById('chk-hanging-snow');
        const hangingChkSnowFloor = document.getElementById('chk-hanging-snowfloor');
        const hangingBtnResetSnow = document.getElementById('btn-hanging-reset-snow');

        function saveHangingBaublesParam(param, val) {
            if (activeConfigSceneId !== 27) return;
            const prof = SceneProfileManager.getProfile(27);
            if (!prof.hangingXmasBaubles) prof.hangingXmasBaubles = { ...getDefaultProfileForScene(27).hangingXmasBaubles };
            prof.hangingXmasBaubles[param] = val;
            SceneProfileManager.updateParam(27, 'hangingXmasBaubles', param, val);
            if (vfx && vfx.hangingXmasBaublesScene && typeof vfx.hangingXmasBaublesScene.updateConfig === 'function') {
                vfx.hangingXmasBaublesScene.updateConfig(prof.hangingXmasBaubles);
            }
            if (typeof window.broadcastSync === 'function') {
                window.broadcastSync({ type: 'set_hanging_baubles_config', config: prof.hangingXmasBaubles });
            }
            renderSnapshotSummary(27);
            refreshAllSceneCardBadges();
        }

        if (hangingPaletteSelect) {
            hangingPaletteSelect.addEventListener('change', (e) => saveHangingBaublesParam('palette', e.target.value));
        }
        if (hangingCountSelect) {
            hangingCountSelect.addEventListener('change', (e) => saveHangingBaublesParam('baubleCount', Number(e.target.value)));
        }
        if (hangingChkEtch) {
            hangingChkEtch.addEventListener('change', (e) => saveHangingBaublesParam('showSnowflakesOnBaubles', e.target.checked));
        }
        if (hangingChkSnow) {
            hangingChkSnow.addEventListener('change', (e) => saveHangingBaublesParam('showSnow', e.target.checked));
        }
        if (hangingChkSnowFloor) {
            hangingChkSnowFloor.addEventListener('change', (e) => saveHangingBaublesParam('showSnowFloor', e.target.checked));
        }
        if (hangingBtnResetSnow) {
            hangingBtnResetSnow.addEventListener('click', () => {
                if (vfx && vfx.hangingXmasBaublesScene && typeof vfx.hangingXmasBaublesScene.resetSnowFloor === 'function') {
                    vfx.hangingXmasBaublesScene.resetSnowFloor();
                }
                if (typeof window.broadcastSync === 'function') {
                    window.broadcastSync({ type: 'reset_hanging_snow' });
                }
            });
        }

        // Section 1I: Christmas Ski Village (Scene 29 / id 28)
        const skiMoodSelect = document.getElementById('select-skivillage-mood');
        const skiSnowSelect = document.getElementById('select-skivillage-snow');
        const skiChkAurora = document.getElementById('chk-skivillage-aurora');
        const skiChkFolie = document.getElementById('chk-skivillage-folie');
        const skiChkSkiers = document.getElementById('chk-skivillage-skiers');
        const skiChkGlide = document.getElementById('chk-skivillage-glide');
        const skiBtnResetSnow = document.getElementById('btn-skivillage-reset-snow');
        const skiDanceSpeedSlider = document.getElementById('slider-skivillage-dance-speed');
        const skiDanceSpeedLbl = document.getElementById('label-skivillage-dance-speed-val');
        const skiDancePresets = document.querySelectorAll('.skivillage-dance-preset');

        function formatSkiDanceSpeedLabel(v) {
            const n = Number(v);
            const tag = n <= 0.38 ? 'Chill' : (n <= 0.62 ? 'Groove' : (n <= 0.88 ? 'Club' : 'Full BPM'));
            return `${n.toFixed(2)}x (${tag})`;
        }

        function saveSkiVillageParam(param, val) {
            if (activeConfigSceneId !== 28) return;
            const prof = SceneProfileManager.getProfile(28);
            if (!prof.christmasSkiVillage) prof.christmasSkiVillage = { ...getDefaultProfileForScene(28).christmasSkiVillage };
            prof.christmasSkiVillage[param] = val;
            SceneProfileManager.updateParam(28, 'christmasSkiVillage', param, val);
            if (vfx && vfx.christmasSkiVillageScene && typeof vfx.christmasSkiVillageScene.updateConfig === 'function') {
                vfx.christmasSkiVillageScene.updateConfig(prof.christmasSkiVillage);
            }
            if (typeof window.broadcastSync === 'function') {
                window.broadcastSync({ type: 'set_ski_village_config', config: prof.christmasSkiVillage });
            }
            renderSnapshotSummary(28);
            refreshAllSceneCardBadges();
        }

        if (skiMoodSelect) {
            skiMoodSelect.addEventListener('change', (e) => saveSkiVillageParam('mood', e.target.value));
        }
        if (skiSnowSelect) {
            skiSnowSelect.addEventListener('change', (e) => saveSkiVillageParam('snowIntensity', parseFloat(e.target.value)));
        }
        if (skiChkAurora) {
            skiChkAurora.addEventListener('change', (e) => saveSkiVillageParam('showAurora', e.target.checked));
        }
        if (skiChkFolie) {
            skiChkFolie.addEventListener('change', (e) => saveSkiVillageParam('folieParty', e.target.checked));
        }
        if (skiChkSkiers) {
            skiChkSkiers.addEventListener('change', (e) => saveSkiVillageParam('showSkiersAndLift', e.target.checked));
        }
        if (skiChkGlide) {
            skiChkGlide.addEventListener('change', (e) => saveSkiVillageParam('cameraGlide', e.target.checked));
        }
        if (skiDanceSpeedSlider) {
            skiDanceSpeedSlider.addEventListener('input', (e) => {
                const v = Math.max(0.20, Math.min(1.50, parseFloat(e.target.value) || 0.50));
                if (skiDanceSpeedLbl) skiDanceSpeedLbl.textContent = formatSkiDanceSpeedLabel(v);
                saveSkiVillageParam('danceSpeed', v);
            });
        }
        if (skiDancePresets && skiDancePresets.length) {
            skiDancePresets.forEach(btn => {
                btn.addEventListener('click', () => {
                    const v = parseFloat(btn.getAttribute('data-val')) || 0.50;
                    if (skiDanceSpeedSlider) skiDanceSpeedSlider.value = String(v);
                    if (skiDanceSpeedLbl) skiDanceSpeedLbl.textContent = formatSkiDanceSpeedLabel(v);
                    saveSkiVillageParam('danceSpeed', v);
                });
            });
        }
        if (skiBtnResetSnow) {
            skiBtnResetSnow.addEventListener('click', () => {
                if (vfx && vfx.christmasSkiVillageScene && typeof vfx.christmasSkiVillageScene.resetSnowAccumulation === 'function') {
                    vfx.christmasSkiVillageScene.resetSnowAccumulation();
                }
                if (typeof window.broadcastSync === 'function') {
                    window.broadcastSync({ type: 'reset_ski_village_snow' });
                }
            });
        }

        // Thermal Fireplace (Scene 30 / id 29) Exclusive Controls
        const thermalPalSel = document.getElementById('select-thermal-palette');
        const thermalSensSlider = document.getElementById('slider-thermal-sens');
        const thermalSensLbl = document.getElementById('label-thermal-sens-val');
        const thermalHudChk = document.getElementById('chk-thermal-hud');
        const thermalIsoChk = document.getElementById('chk-thermal-isotherms');

        function saveThermalParam(param, val) {
            if (activeConfigSceneId !== 29) return;
            const prof = SceneProfileManager.getProfile(29);
            if (!prof.thermalFireplace) prof.thermalFireplace = { ...getDefaultProfileForScene(29).thermalFireplace };
            prof.thermalFireplace[param] = val;
            SceneProfileManager.updateParam(29, 'thermalFireplace', param, val);
            if (vfx && vfx.thermalFireplaceScene && typeof vfx.thermalFireplaceScene.updateConfig === 'function') {
                vfx.thermalFireplaceScene.updateConfig(prof.thermalFireplace);
            }
            if (typeof window.broadcastSync === 'function') {
                window.broadcastSync({ type: 'set_thermal_fireplace_config', config: prof.thermalFireplace });
            }
            renderSnapshotSummary(29);
            refreshAllSceneCardBadges();
        }
        if (thermalPalSel) thermalPalSel.addEventListener('change', (e) => saveThermalParam('palette', e.target.value));
        if (thermalSensSlider) {
            thermalSensSlider.addEventListener('input', (e) => {
                const v = parseFloat(e.target.value) || 1.15;
                if (thermalSensLbl) thermalSensLbl.textContent = v.toFixed(2) + 'x';
                saveThermalParam('thermalSensitivity', v);
            });
        }
        if (thermalHudChk) thermalHudChk.addEventListener('change', (e) => saveThermalParam('showThermalHud', e.target.checked));
        if (thermalIsoChk) thermalIsoChk.addEventListener('change', (e) => saveThermalParam('showIsotherms', e.target.checked));

        // 8-Bit Winter Arcade (Scene 31 / id 30) Exclusive Controls
        const arcadePalSel = document.getElementById('select-arcade-palette');
        const arcadeShakeSlider = document.getElementById('slider-arcade-shake');
        const arcadeShakeLbl = document.getElementById('label-arcade-shake-val');
        const arcadeCrtChk = document.getElementById('chk-arcade-crt');
        const arcadeHudChk = document.getElementById('chk-arcade-hud');

        function saveArcadeParam(param, val) {
            if (activeConfigSceneId !== 30) return;
            const prof = SceneProfileManager.getProfile(30);
            if (!prof.arcadeWinter8bit) prof.arcadeWinter8bit = { ...getDefaultProfileForScene(30).arcadeWinter8bit };
            prof.arcadeWinter8bit[param] = val;
            SceneProfileManager.updateParam(30, 'arcadeWinter8bit', param, val);
            if (vfx && vfx.arcadeWinter8BitScene && typeof vfx.arcadeWinter8BitScene.updateConfig === 'function') {
                vfx.arcadeWinter8BitScene.updateConfig(prof.arcadeWinter8bit);
            }
            if (typeof window.broadcastSync === 'function') {
                window.broadcastSync({ type: 'set_arcade_winter_config', config: prof.arcadeWinter8bit });
            }
            renderSnapshotSummary(30);
            refreshAllSceneCardBadges();
        }
        if (arcadePalSel) arcadePalSel.addEventListener('change', (e) => saveArcadeParam('palette', e.target.value));
        if (arcadeShakeSlider) {
            arcadeShakeSlider.addEventListener('input', (e) => {
                const v = parseFloat(e.target.value);
                if (arcadeShakeLbl) arcadeShakeLbl.textContent = v.toFixed(1) + 'x';
                saveArcadeParam('shakeIntensity', v);
            });
        }
        if (arcadeCrtChk) arcadeCrtChk.addEventListener('change', (e) => saveArcadeParam('crtScanlines', e.target.checked));
        if (arcadeHudChk) arcadeHudChk.addEventListener('change', (e) => saveArcadeParam('showArcadeHud', e.target.checked));

        // Cyber-Reindeer Wireframe Herd (Scene 32 / id 31) Exclusive Controls
        const reindeerPalSel = document.getElementById('select-reindeer-palette');
        const reindeerCountSel = document.getElementById('select-reindeer-count');
        const reindeerRibbonSlider = document.getElementById('slider-reindeer-ribbon');
        const reindeerRibbonLbl = document.getElementById('label-reindeer-ribbon-val');
        const reindeerSunChk = document.getElementById('chk-reindeer-sun');
        const reindeerSwayChk = document.getElementById('chk-reindeer-sway');

        function saveReindeerParam(param, val) {
            if (activeConfigSceneId !== 31) return;
            const prof = SceneProfileManager.getProfile(31);
            if (!prof.cyberReindeerHerd) prof.cyberReindeerHerd = { ...getDefaultProfileForScene(31).cyberReindeerHerd };
            prof.cyberReindeerHerd[param] = val;
            SceneProfileManager.updateParam(31, 'cyberReindeerHerd', param, val);
            if (vfx && vfx.cyberReindeerHerdScene && typeof vfx.cyberReindeerHerdScene.updateConfig === 'function') {
                vfx.cyberReindeerHerdScene.updateConfig(prof.cyberReindeerHerd);
            }
            if (typeof window.broadcastSync === 'function') {
                window.broadcastSync({ type: 'set_cyber_reindeer_config', config: prof.cyberReindeerHerd });
            }
            renderSnapshotSummary(31);
            refreshAllSceneCardBadges();
        }
        if (reindeerPalSel) reindeerPalSel.addEventListener('change', (e) => saveReindeerParam('palette', e.target.value));
        if (reindeerCountSel) reindeerCountSel.addEventListener('change', (e) => saveReindeerParam('herdSize', parseInt(e.target.value, 10) || 7));
        if (reindeerRibbonSlider) {
            reindeerRibbonSlider.addEventListener('input', (e) => {
                const v = parseFloat(e.target.value) || 1.1;
                if (reindeerRibbonLbl) reindeerRibbonLbl.textContent = v.toFixed(1) + 'x';
                saveReindeerParam('ribbonSensitivity', v);
            });
        }
        if (reindeerSunChk) reindeerSunChk.addEventListener('change', (e) => saveReindeerParam('showOutrunSun', e.target.checked));
        if (reindeerSwayChk) reindeerSwayChk.addEventListener('change', (e) => saveReindeerParam('cameraSway', e.target.checked));

        // London NYE: Big Ben & London Eye (Scene 33 / id 32) Exclusive Controls
        const londonThemeSel = document.getElementById('select-london-theme');
        const londonPyroSlider = document.getElementById('slider-london-pyro');
        const londonPyroLbl = document.getElementById('label-london-pyro-val');
        const londonCdChk = document.getElementById('chk-london-countdown');
        const londonBeatChk = document.getElementById('chk-london-beatlock');

        function saveLondonParam(param, val) {
            if (activeConfigSceneId !== 32) return;
            const prof = SceneProfileManager.getProfile(32);
            if (!prof.nyeClockwork) prof.nyeClockwork = { ...getDefaultProfileForScene(32).nyeClockwork };
            prof.nyeClockwork[param] = val;
            SceneProfileManager.updateParam(32, 'nyeClockwork', param, val);
            if (vfx && vfx.nyeClockworkScene && typeof vfx.nyeClockworkScene.updateConfig === 'function') {
                vfx.nyeClockworkScene.updateConfig(prof.nyeClockwork);
            }
            if (typeof window.broadcastSync === 'function') {
                window.broadcastSync({ type: 'set_nye_clockwork_config', config: prof.nyeClockwork });
            }
            renderSnapshotSummary(32);
            refreshAllSceneCardBadges();
        }
        if (londonThemeSel) londonThemeSel.addEventListener('change', (e) => saveLondonParam('theme', e.target.value));
        if (londonPyroSlider) {
            londonPyroSlider.addEventListener('input', (e) => {
                const v = parseFloat(e.target.value) || 1.0;
                if (londonPyroLbl) londonPyroLbl.textContent = v.toFixed(1) + 'x';
                saveLondonParam('fireworksIntensity', v);
            });
        }
        if (londonCdChk) londonCdChk.addEventListener('change', (e) => saveLondonParam('showCountdown', e.target.checked));
        if (londonBeatChk) londonBeatChk.addEventListener('change', (e) => saveLondonParam('beatLock', e.target.checked));

        // Kinetic Typography & Year Morph (Scene 37 / id 36) Exclusive Controls
        const ymAutoChk = document.getElementById('chk-yearmorph-auto');
        const ymFromIn = document.getElementById('input-yearmorph-from');
        const ymToIn = document.getElementById('input-yearmorph-to');
        const ymFinishSel = document.getElementById('select-yearmorph-finish');
        const ymBarsSel = document.getElementById('select-yearmorph-bars');
        const ymFlareSlider = document.getElementById('slider-yearmorph-flare');
        const ymFlareLbl = document.getElementById('label-yearmorph-flare-val');
        const ymGrainSlider = document.getElementById('slider-yearmorph-grain');
        const ymGrainLbl = document.getElementById('label-yearmorph-grain-val');

        function saveYearMorphPatch(patch) {
            if (activeConfigSceneId !== 36) return;
            const prof = SceneProfileManager.getProfile(36);
            if (!prof.nyeKineticYearMorph) prof.nyeKineticYearMorph = { ...getDefaultProfileForScene(36).nyeKineticYearMorph };
            Object.assign(prof.nyeKineticYearMorph, patch);
            Object.entries(patch).forEach(([k, v]) => SceneProfileManager.updateParam(36, 'nyeKineticYearMorph', k, v));
            if (vfx && vfx.nyeKineticYearMorphScene && typeof vfx.nyeKineticYearMorphScene.updateConfig === 'function') {
                vfx.nyeKineticYearMorphScene.updateConfig(prof.nyeKineticYearMorph);
            }
            if (typeof window.broadcastSync === 'function') {
                window.broadcastSync({ type: 'set_nye_yearmorph_config', config: prof.nyeKineticYearMorph });
            }
            renderSnapshotSummary(36);
            refreshAllSceneCardBadges();
        }
        if (ymAutoChk) {
            ymAutoChk.addEventListener('change', (e) => {
                const isAuto = e.target.checked;
                const curYr = new Date().getFullYear();
                const patch = { autoYear: isAuto };
                if (isAuto) {
                    patch.fromYear = String(curYr);
                    patch.toYear = String(curYr + 1);
                    if (ymFromIn) ymFromIn.value = patch.fromYear;
                    if (ymToIn) ymToIn.value = patch.toYear;
                }
                if (ymFromIn) ymFromIn.disabled = isAuto;
                if (ymToIn) ymToIn.disabled = isAuto;
                saveYearMorphPatch(patch);
            });
        }
        if (ymFromIn) {
            ymFromIn.addEventListener('input', (e) => {
                const val = e.target.value.trim().slice(0, 8);
                if (val) saveYearMorphPatch({ autoYear: false, fromYear: val });
            });
        }
        if (ymToIn) {
            ymToIn.addEventListener('input', (e) => {
                const val = e.target.value.trim().slice(0, 8);
                if (val) saveYearMorphPatch({ autoYear: false, toYear: val });
            });
        }
        if (ymFinishSel) ymFinishSel.addEventListener('change', (e) => saveYearMorphPatch({ finish: e.target.value }));
        if (ymBarsSel) ymBarsSel.addEventListener('change', (e) => saveYearMorphPatch({ morphBars: parseInt(e.target.value, 10) || 4 }));
        if (ymFlareSlider) {
            ymFlareSlider.addEventListener('input', (e) => {
                const v = parseFloat(e.target.value);
                if (ymFlareLbl) ymFlareLbl.textContent = v.toFixed(1) + 'x';
                saveYearMorphPatch({ lensFlareIntensity: v });
            });
        }
        if (ymGrainSlider) {
            ymGrainSlider.addEventListener('input', (e) => {
                const v = parseFloat(e.target.value);
                if (ymGrainLbl) ymGrainLbl.textContent = Math.round(v * 100) + '%';
                saveYearMorphPatch({ filmGrain: v });
            });
        }
    }

    function applySpeedToScene(sceneId, speedVal) {
        const clamped = Math.max(0.1, Math.min(3.0, Number(speedVal) || 1.0));
        if (Number(sceneId) === 22 && window.videoPlaybackManager && typeof window.videoPlaybackManager.setActiveVideoSpeed === 'function') {
            window.videoPlaybackManager.setActiveVideoSpeed(clamped);
        } else {
            if (vfx && typeof vfx.setSceneSpeed === 'function') {
                vfx.setSceneSpeed(sceneId, clamped);
            }
            SceneProfileManager.updateParam(sceneId, 'fx', 'speed', clamped);
            if (typeof window.broadcastSync === 'function') {
                window.broadcastSync({ type: 'set_scene_speed', sceneIndex: Number(sceneId), speed: clamped });
            }
        }

        const speedValBadge = document.getElementById('scene-cog-speed-val');
        if (speedValBadge && Number(sceneId) === Number(activeConfigSceneId)) {
            const desc = Math.abs(clamped - 1.0) < 0.03 ? 'Normal' : (clamped < 1.0 ? 'Slow-Mo' : 'Accelerated');
            speedValBadge.textContent = `${clamped.toFixed(2)}x (${desc})`;
        }

        const speedPresets = document.querySelectorAll('#scene-cog-speed-presets .scene-cog-preset-btn');
        if (Number(sceneId) === Number(activeConfigSceneId)) {
            speedPresets.forEach(btn => {
                const p = parseFloat(btn.getAttribute('data-speed'));
                btn.classList.toggle('active', Math.abs(p - clamped) < 0.03);
            });
            const sSlider = document.getElementById('slider-scene-cog-speed');
            if (sSlider) sSlider.value = String(clamped);
        }

        renderSnapshotSummary(sceneId);
        refreshAllSceneCardBadges();
        updateActiveSceneBanner();
    }

    function applyHandoverTolerance(val) {
        const clamped = Math.max(50, Math.min(95, Math.round(Number(val) || 85)));
        if (vfx && typeof vfx.setHandoverThreshold === 'function') {
            vfx.setHandoverThreshold(clamped / 100.0);
        }
        try {
            localStorage.setItem('dj_vfx_handover_threshold', String(clamped / 100.0));
        } catch (e) {}
        SceneProfileManager.updateParam(3, 'fx', 'handoverThreshold', clamped);

        const labelEl = document.getElementById('label-handover-tolerance-val');
        if (labelEl) {
            labelEl.textContent = `${clamped}% (Fader Threshold)`;
        }

        const handoverPresets = document.querySelectorAll('.scene-cog-handover-preset');
        handoverPresets.forEach(btn => {
            const p = parseInt(btn.getAttribute('data-thresh'), 10);
            btn.classList.toggle('active', p === clamped);
        });

        renderSnapshotSummary(3);
        refreshAllSceneCardBadges();
        updateActiveSceneBanner();
    }

    function rememberSceneConfig(sceneId) {
        const meta = getSceneMeta(sceneId);
        const existingProfile = SceneProfileManager.getProfile(sceneId);
        const liveSnapshot = typeof getCurrentConsoleSnapshot === 'function'
            ? getCurrentConsoleSnapshot(sceneId)
            : {};

        const speedSlider = document.getElementById('slider-scene-cog-speed');
        const currentSpeed = isDeckReactiveLockedScene(sceneId)
            ? 1.0
            : (speedSlider ? parseFloat(speedSlider.value) : (existingProfile?.fx?.speed ?? 1.0));

        const handoverSlider = document.getElementById('slider-handover-tolerance');
        const currentHandover = sceneId === 3 && handoverSlider
            ? parseInt(handoverSlider.value, 10)
            : (existingProfile?.fx?.handoverThreshold ?? 85);

        const newProfile = {
            djLogo: {
                ...DEFAULT_SCENE_PROFILE.djLogo,
                ...(existingProfile.djLogo || {}),
                ...(liveSnapshot.djLogo || {})
            },
            stationLogo: {
                ...DEFAULT_SCENE_PROFILE.stationLogo,
                ...(existingProfile.stationLogo || {}),
                ...(liveSnapshot.stationLogo || {})
            },
            flyer: {
                ...DEFAULT_SCENE_PROFILE.flyer,
                ...(existingProfile.flyer || {}),
                ...(liveSnapshot.flyer || {})
            },
            macro: {
                ...DEFAULT_SCENE_PROFILE.macro,
                ...(existingProfile.macro || {}),
                ...(liveSnapshot.macro || {})
            },
            fx: {
                speed: isNaN(currentSpeed) ? 1.0 : currentSpeed,
                handoverThreshold: isNaN(currentHandover) ? 85 : currentHandover
            },
            lighting: {
                ...DEFAULT_SCENE_PROFILE.lighting,
                ...(existingProfile.lighting || {}),
                ...(liveSnapshot.lighting || {})
            }
        };

        SceneProfileManager.setProfile(sceneId, newProfile);
        if (vfx && typeof vfx.setSceneSpeed === 'function' && !isDeckReactiveLockedScene(sceneId)) {
            vfx.setSceneSpeed(sceneId, newProfile.fx.speed);
        }

        renderModalState(sceneId);
        refreshAllSceneCardBadges();
        updateActiveSceneBanner();

        if (typeof showToast === 'function') {
            showToast(`💾 Scene ${String(sceneId + 1).padStart(2, '0')} (${meta.name}): Branding, Spin, Speed, Macro & Lighting Remembered!`);
        }
    }

    function resetSceneToInitialBuildState(sceneId) {
        const meta = getSceneMeta(sceneId);
        SceneProfileManager.resetScene(sceneId);

        if (vfx && typeof vfx.setSceneSpeed === 'function') {
            vfx.setSceneSpeed(sceneId, 1.0);
        }
        if (typeof window.broadcastSync === 'function') {
            window.broadcastSync({ type: 'set_scene_speed', sceneIndex: Number(sceneId), speed: 1.0 });
        }
        if (Number(sceneId) === 3 && vfx && typeof vfx.setHandoverThreshold === 'function') {
            vfx.setHandoverThreshold(0.85);
            try { localStorage.setItem('dj_vfx_handover_threshold', '0.85'); } catch (e) {}
        }

        const currentActive = (vfx && typeof vfx.getCurrentFX === 'function') ? vfx.getCurrentFX() : 0;
        if (currentActive === Number(sceneId) && typeof applySceneProfile === 'function') {
            applySceneProfile(sceneId, { forceResetToDefault: true });
        }

        renderModalState(sceneId);
        refreshAllSceneCardBadges();
        updateActiveSceneBanner();

        if (typeof showToast === 'function') {
            showToast(`↺ Scene ${String(sceneId + 1).padStart(2, '0')} (${meta.name}): Restored to Initial Factory Build State!`);
        }
    }

    function renderSnapshotSummary(sceneId) {
        const gridEl = document.getElementById('scene-cog-snapshot-grid');
        const statusEl = document.getElementById('scene-cog-custom-status');
        if (!gridEl) return;

        const profile = SceneProfileManager.getProfile(sceneId);
        let live = {};
        try {
            if (typeof getCurrentConsoleSnapshot === 'function') {
                live = getCurrentConsoleSnapshot(sceneId) || {};
            }
        } catch (err) {
            console.warn('[SceneCog] Snapshot fallback used:', err);
        }
        const isCurrentStageScene = ((vfx && typeof vfx.getCurrentFX === 'function') ? vfx.getCurrentFX() : 0) === Number(sceneId);

        // Display live values if this scene is currently on stage, or saved profile values otherwise
        const dj = isCurrentStageScene && live.djLogo ? live.djLogo : profile.djLogo;
        const st = isCurrentStageScene && live.stationLogo ? live.stationLogo : profile.stationLogo;
        const fl = isCurrentStageScene && live.flyer ? live.flyer : profile.flyer;
        const mc = isCurrentStageScene && live.macro ? live.macro : profile.macro;
        const lt = isCurrentStageScene && live.lighting ? live.lighting : profile.lighting;

        const isCustom = SceneProfileManager.isCustomized(sceneId);
        if (statusEl) {
            if (isCustom) {
                statusEl.textContent = '★ CUSTOM MEMORY SAVED';
                statusEl.className = 'scene-cog-val-badge custom';
            } else {
                statusEl.textContent = 'INITIAL BUILD DEFAULT';
                statusEl.className = 'scene-cog-val-badge';
            }
        }

        // Calculate whether each parameter deviates from default factory settings (to highlight in neon green)
        const def = getDefaultProfileForScene(sceneId);
        const modDjLogo = Boolean(dj.enabled) !== Boolean(def.djLogo.enabled) || (dj.position || 'center') !== (def.djLogo.position || 'center');
        const modDjSpin = (dj.spin || 'off') !== (def.djLogo.spin || 'off') || Math.abs((dj.spinSpeed ?? 1) - (def.djLogo.spinSpeed ?? 1)) > 0.05 || Math.abs((dj.scale ?? 1) - (def.djLogo.scale ?? 1)) > 0.05;
        const modStLogo = Boolean(st.enabled) !== Boolean(def.stationLogo.enabled) || (st.position || 'top-right') !== (def.stationLogo.position || 'top-right') || Math.abs((st.scale ?? 1) - (def.stationLogo.scale ?? 1)) > 0.05;
        const modFlyer = Boolean(fl.enabled) !== Boolean(def.flyer.enabled) || (fl.position || 'bottom-right') !== (def.flyer.position || 'bottom-right') || Math.abs((fl.scale ?? 0.85) - (def.flyer.scale ?? 0.85)) > 0.05;

        const modSpeed = !isDeckReactiveLockedScene(sceneId) && Math.abs((profile.fx?.speed ?? 1.0) - (def.fx?.speed ?? 1.0)) > 0.02;
        const modGain = Math.abs((mc.gain ?? 1.0) - (def.macro?.gain ?? 1.0)) > 0.05;
        const modSens = Math.abs((mc.sens ?? 1.0) - (def.macro?.sens ?? 1.0)) > 0.05;
        const modBloom = Math.abs((mc.bloom ?? 0.35) - (def.macro?.bloom ?? 0.35)) > 0.02;

        const modHueSync = Boolean(lt.hueSync) !== Boolean(def.lighting.hueSync) || (lt.hueMode || 'screen_colors') !== (def.lighting.hueMode || 'screen_colors');
        const modHueIntensity = Math.abs((lt.hueIntensity ?? 100) - (def.lighting.hueIntensity ?? 100)) > 1 || Math.abs((lt.hueMinBri ?? 5) - (def.lighting.hueMinBri ?? 5)) > 1;
        const modKickStrobe = Boolean(lt.hueKickStrobe) !== Boolean(def.lighting.hueKickStrobe);
        const modDmx = (lt.dmxUniverse ?? 1) !== (def.lighting.dmxUniverse ?? 1) || Math.abs((lt.dmxMaster ?? 100) - (def.lighting.dmxMaster ?? 100)) > 1;

        const hasModBranding = modDjLogo || modDjSpin || modStLogo || modFlyer;
        const hasModMacro = modSpeed || modGain || modSens || modBloom;
        const hasModLighting = modHueSync || modHueIntensity || modKickStrobe || modDmx;

        gridEl.innerHTML = `
            <div class="scene-cog-snap-col ${hasModBranding ? 'has-modified' : ''}">
                <div class="scene-cog-snap-heading">🎨 Branding & Spin ${hasModBranding ? '<span style="color:#00ffcc; font-size:7px;">● MODIFIED</span>' : ''}</div>
                <div class="scene-cog-snap-row ${modDjLogo ? 'is-modified' : ''}"><span>DJ Logo:</span> <strong>${dj.enabled ? 'ON' : 'OFF'} • ${(dj.position || 'center').toUpperCase()}${modDjLogo ? ' ●' : ''}</strong></div>
                <div class="scene-cog-snap-row ${modDjSpin ? 'is-modified' : ''}"><span>DJ Spin / Size:</span> <strong>${(dj.spin || 'off').toUpperCase()} (${Number(dj.spinSpeed ?? 1).toFixed(1)}x) • ${Number(dj.scale ?? 1).toFixed(2)}x${modDjSpin ? ' ●' : ''}</strong></div>
                <div class="scene-cog-snap-row ${modStLogo ? 'is-modified' : ''}"><span>Station Logo:</span> <strong>${st.enabled ? 'ON' : 'OFF'} • ${(st.position || 'top-right').toUpperCase()} (${Number(st.scale ?? 1).toFixed(2)}x)${modStLogo ? ' ●' : ''}</strong></div>
                <div class="scene-cog-snap-row ${modFlyer ? 'is-modified' : ''}"><span>Promo Flyer:</span> <strong>${fl.enabled ? 'ON' : 'OFF'} • ${(fl.position || 'bottom-right').toUpperCase()} (${Number(fl.scale ?? 0.85).toFixed(2)}x)${modFlyer ? ' ●' : ''}</strong></div>
            </div>
            <div class="scene-cog-snap-col ${hasModMacro ? 'has-modified' : ''}">
                <div class="scene-cog-snap-heading">🎚️ Macro & Speed ${hasModMacro ? '<span style="color:#00ffcc; font-size:7px;">● MODIFIED</span>' : ''}</div>
                <div class="scene-cog-snap-row ${modSpeed ? 'is-modified' : ''}"><span>Effect Speed:</span> <strong>${isDeckReactiveLockedScene(sceneId) ? '1.0x (Deck Locked)' : `${Number(profile.fx?.speed ?? 1.0).toFixed(2)}x`}${modSpeed ? ' ●' : ''}</strong></div>
                <div class="scene-cog-snap-row ${modGain ? 'is-modified' : ''}"><span>Bass Gain:</span> <strong>${Number(mc.gain ?? 1.0).toFixed(1)}x${modGain ? ' ●' : ''}</strong></div>
                <div class="scene-cog-snap-row ${modSens ? 'is-modified' : ''}"><span>Sensitivity:</span> <strong>${Number(mc.sens ?? 1.0).toFixed(1)}x${modSens ? ' ●' : ''}</strong></div>
                <div class="scene-cog-snap-row ${modBloom ? 'is-modified' : ''}"><span>Bloom Glow:</span> <strong>${Number(mc.bloom ?? 0.35).toFixed(2)}x${modBloom ? ' ●' : ''}</strong></div>
            </div>
            <div class="scene-cog-snap-col ${hasModLighting ? 'has-modified' : ''}">
                <div class="scene-cog-snap-heading">💡 Hue & DMX Rig ${hasModLighting ? '<span style="color:#00ffcc; font-size:7px;">● MODIFIED</span>' : ''}</div>
                <div class="scene-cog-snap-row ${modHueSync ? 'is-modified' : ''}"><span>Philips Hue:</span> <strong>${lt.hueSync ? 'SYNC ON' : 'OFF'} (${lt.hueMode || 'screen_colors'})${modHueSync ? ' ●' : ''}</strong></div>
                <div class="scene-cog-snap-row ${modHueIntensity ? 'is-modified' : ''}"><span>Hue Punch / Floor:</span> <strong>${lt.hueIntensity ?? 100}% / ${lt.hueMinBri ?? 5}%${modHueIntensity ? ' ●' : ''}</strong></div>
                <div class="scene-cog-snap-row ${modKickStrobe ? 'is-modified' : ''}"><span>Kick Strobe:</span> <strong>${lt.hueKickStrobe ? 'ACTIVE' : 'OFF'}${modKickStrobe ? ' ●' : ''}</strong></div>
                <div class="scene-cog-snap-row ${modDmx ? 'is-modified' : ''}"><span>DMX Universe ${lt.dmxUniverse ?? 1}:</span> <strong>${lt.dmxMaster ?? 100}% Dimmer${modDmx ? ' ●' : ''}</strong></div>
            </div>
        `;
    }

    function renderTriggerState(sceneId) {
        const key = `scene_${sceneId}`;
        const cfg = sceneTriggersService.getTrigger(key);

        const trigToggleBtn = document.getElementById('btn-scene-trigger-toggle');
        const trigStatusBadge = document.getElementById('scene-trigger-status-badge');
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
        const assignedCard = document.getElementById('scene-trig-track-assigned-card');
        const unassignedCard = document.getElementById('scene-trig-track-unassigned-card');
        const trackTitleEl = document.getElementById('scene-trig-track-title');
        const trackArtistEl = document.getElementById('scene-trig-track-artist');
        const sourceTag = document.getElementById('scene-trig-track-source-tag');
        const matchFuzzyBtn = document.getElementById('btn-scene-trig-match-fuzzy');
        const matchExactBtn = document.getElementById('btn-scene-trig-match-exact');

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
            const artImg = document.getElementById('scene-trig-track-art-img');
            const artFallback = document.getElementById('scene-trig-track-art-fallback');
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
            const albumEl = document.getElementById('scene-trig-track-album');
            if (albumEl) {
                if (cfg.track.album) {
                    albumEl.textContent = `Album: ${cfg.track.album}`;
                    albumEl.style.display = 'block';
                } else {
                    albumEl.style.display = 'none';
                }
            }

            // Metadata Badges: Length, BPM, Key
            const durBadge = document.getElementById('scene-trig-badge-duration');
            const bpmBadge = document.getElementById('scene-trig-badge-bpm');
            const keyBadge = document.getElementById('scene-trig-badge-key');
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
            const explEl = document.getElementById('scene-trig-action-explanation');
            if (explEl) {
                const meta = getSceneMeta(sceneId);
                const sceneLabel = `Scene ${String(sceneId + 1).padStart(2, '0')}: ${meta.name}`;
                if (durSec > 0) {
                    const m = Math.floor(durSec / 60);
                    const s = String(durSec % 60).padStart(2, '0');
                    explEl.innerHTML = `🎯 <strong>Tier 1 Multi-Point Trigger Active:</strong> When <em>"${cfg.track.title}"</em> plays on any deck (matching Title, Artist & Duration ~${m}:${s}), VFX Studio will automatically switch to <strong>${sceneLabel}</strong>.`;
                } else {
                    explEl.innerHTML = `🎯 <strong>Tier 2 Fuzzy Trigger Active:</strong> When <em>"${cfg.track.title}"</em> plays on any deck, VFX Studio will automatically switch to <strong>${sceneLabel}</strong>.`;
                }
            }

            if (matchFuzzyBtn) matchFuzzyBtn.classList.toggle('active', cfg.track.matchMode !== 'exact');
            if (matchExactBtn) matchExactBtn.classList.toggle('active', cfg.track.matchMode === 'exact');

            // Disarm Cooldown & Live Countdown Rendering
            const cooldownSlider = document.getElementById('slider-scene-trig-cooldown');
            const cooldownDisp = document.getElementById('scene-trig-cooldown-display');
            const presetBtns = document.querySelectorAll('.scene-trig-cooldown-preset');
            const cdBanner = document.getElementById('scene-trig-cooldown-status-banner');
            const cdTimerText = document.getElementById('scene-trig-cooldown-timer-text');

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

    function renderModalState(sceneId) {
        ensureModalDOM();
        activeConfigSceneId = Number(sceneId) || 0;
        const meta = getSceneMeta(activeConfigSceneId);
        const profile = SceneProfileManager.getProfile(activeConfigSceneId);
        const currentStageFx = (vfx && typeof vfx.getCurrentFX === 'function') ? vfx.getCurrentFX() : 0;
        const isLiveOnStage = currentStageFx === activeConfigSceneId;

        const iconEl = document.getElementById('scene-cog-icon');
        const eyebrowEl = document.getElementById('scene-cog-eyebrow');
        const titleEl = document.getElementById('scene-cog-modal-title');
        const subEl = document.getElementById('scene-cog-subtitle');
        const stagePillEl = document.getElementById('scene-cog-stage-pill');
        const activateBtn = document.getElementById('btn-scene-cog-activate');

        if (iconEl) iconEl.textContent = meta.icon || '✨';
        if (eyebrowEl) eyebrowEl.textContent = `SCENE ${String(activeConfigSceneId + 1).padStart(2, '0')} CONFIGURATION • HOTKEY [${meta.hotkey}]`;
        if (titleEl) titleEl.textContent = `Scene ${String(activeConfigSceneId + 1).padStart(2, '0')}: ${meta.name}`;
        if (subEl) subEl.textContent = `${meta.categoryLabel} — ${meta.summary}`;

        if (stagePillEl) {
            stagePillEl.textContent = isLiveOnStage ? '● LIVE ON STAGE' : 'STANDBY SCENE';
            stagePillEl.className = 'scene-cog-status-pill ' + (isLiveOnStage ? 'live' : 'standby');
        }
        if (activateBtn) {
            activateBtn.style.display = isLiveOnStage ? 'none' : 'inline-flex';
        }

        // Show Universal Scene Speed on ALL scenes (plus Hellfire Handover on Scene 04 & Clock Info on Scene 16)
        const speedSection = document.getElementById('scene-cog-speed-section');
        const hellfireSection = document.getElementById('scene-cog-hellfire-section');
        const clockSection = document.getElementById('scene-cog-clock-section');

        if (speedSection) speedSection.style.display = 'block';
        const curSpeed = (activeConfigSceneId === 22 && window.videoPlaybackManager && typeof window.videoPlaybackManager.getActiveVideoSpeed === 'function')
            ? window.videoPlaybackManager.getActiveVideoSpeed()
            : (profile?.fx?.speed ?? (vfx?.getSceneSpeed ? vfx.getSceneSpeed(activeConfigSceneId) : 1.0));
        const speedSliderEl = document.getElementById('slider-scene-cog-speed');
        const speedLabelEl = document.getElementById('scene-cog-speed-val');
        if (speedSliderEl) speedSliderEl.value = String(curSpeed);
        if (speedLabelEl) {
            const desc = Math.abs(curSpeed - 1.0) < 0.03 ? 'Normal' : (curSpeed < 1.0 ? 'Slow-Mo' : 'Accelerated');
            speedLabelEl.textContent = `${Number(curSpeed).toFixed(2)}x (${desc})`;
        }
        document.querySelectorAll('#scene-cog-speed-presets .scene-cog-preset-btn').forEach(btn => {
            const p = parseFloat(btn.getAttribute('data-speed'));
            btn.classList.toggle('active', Math.abs(p - curSpeed) < 0.03);
        });

        if (activeConfigSceneId === 3) {
            if (hellfireSection) hellfireSection.style.display = 'block';
            if (clockSection) clockSection.style.display = 'none';

            const thresh = Math.round((vfx?.getHandoverThreshold ? vfx.getHandoverThreshold() : ((profile.fx?.handoverThreshold ?? 85) / 100)) * 100);
            const hSlider = document.getElementById('slider-handover-tolerance');
            const hLabel = document.getElementById('label-handover-tolerance-val');
            if (hSlider) hSlider.value = String(thresh);
            if (hLabel) hLabel.textContent = `${thresh}% (Fader Threshold)`;
            document.querySelectorAll('.scene-cog-handover-preset').forEach(btn => {
                btn.classList.toggle('active', parseInt(btn.getAttribute('data-thresh'), 10) === thresh);
            });
        } else if (activeConfigSceneId === 15) {
            if (hellfireSection) hellfireSection.style.display = 'none';
            if (clockSection) clockSection.style.display = 'block';
        } else {
            if (hellfireSection) hellfireSection.style.display = 'none';
            if (clockSection) clockSection.style.display = 'none';
        }

        // Macro Faders
        const gainVal = profile?.macro?.gain ?? 1.0;
        const sensVal = profile?.macro?.sens ?? 1.0;
        const bloomVal = profile?.macro?.bloom ?? 0.35;

        const gSlider = document.getElementById('slider-scene-cog-gain');
        const sSlider = document.getElementById('slider-scene-cog-sens');
        const bSlider = document.getElementById('slider-scene-cog-bloom');
        const gText = document.getElementById('scene-cog-gain-val');
        const sText = document.getElementById('scene-cog-sens-val');
        const bText = document.getElementById('scene-cog-bloom-val');

        if (gSlider) gSlider.value = String(gainVal);
        if (sSlider) sSlider.value = String(sensVal);
        if (bSlider) bSlider.value = String(bloomVal);
        if (gText) gText.textContent = `${Number(gainVal).toFixed(1)}x`;
        if (sText) sText.textContent = `${Number(sensVal).toFixed(1)}x`;
        if (bText) bText.textContent = `${Number(bloomVal).toFixed(2)}x`;

        // Retro VHS Text Section (Scene 24 / id 23)
        const retroVhsSection = document.getElementById('scene-cog-retrovhs-section');
        if (activeConfigSceneId === 23) {
            if (retroVhsSection) retroVhsSection.style.display = 'block';
            const vhs = profile?.retroVhsText || getDefaultProfileForScene(23).retroVhsText;
            const line1El = document.getElementById('input-vhs-line1');
            const line2El = document.getElementById('input-vhs-line2');
            const line3El = document.getElementById('input-vhs-line3');
            const chkLine1TrackEl = document.getElementById('chk-vhs-line1-track');
            const selEffectEl = document.getElementById('select-vhs-effect');
            const selRotEl = document.getElementById('select-vhs-rotation-beats');
            const pickTextEl = document.getElementById('picker-vhs-text-color');
            const pickLightEl = document.getElementById('picker-vhs-light-color');

            const derivedDj = getDerivedDjName();
            const isNowPlaying = vhs.line1UseNowPlaying === true; // default false (unticked)
            if (line1El) {
                line1El.value = (vhs.line1 && vhs.line1.trim()) || derivedDj;
                line1El.placeholder = derivedDj;
            }
            if (line2El) line2El.value = vhs.line2 || '';
            if (line3El) line3El.value = vhs.line3 || '';
            if (chkLine1TrackEl) {
                chkLine1TrackEl.checked = isNowPlaying;
            }
            updateVhsLine1State(isNowPlaying);
            if (selEffectEl) selEffectEl.value = vhs.effect || 'classic_crt';
            if (selRotEl) selRotEl.value = String(vhs.rotationBeats || 16);
            if (pickTextEl) pickTextEl.value = vhs.textColor || '#ffffff';
            if (pickLightEl) pickLightEl.value = vhs.lightColor || '#ffd866';
        } else {
            if (retroVhsSection) retroVhsSection.style.display = 'none';
        }

        // Another Chance Section (Scene 25 / id 24)
        const anotherChanceSection = document.getElementById('scene-cog-anotherchance-section');
        if (activeConfigSceneId === 24) {
            if (anotherChanceSection) anotherChanceSection.style.display = 'block';
            const ac = profile?.anotherChance || getDefaultProfileForScene(24).anotherChance;
            const pickHeartEl = document.getElementById('picker-ac-heart-color');
            const pickGlowEl = document.getElementById('picker-ac-glow-color');
            const sliderPulseEl = document.getElementById('slider-ac-pulse-intensity');
            const labelPulseEl = document.getElementById('label-ac-pulse-intensity-val');
            const selectMoodEl = document.getElementById('select-ac-mood');
            const chkRainEl = document.getElementById('chk-ac-rain');
            const chkSteamEl = document.getElementById('chk-ac-steam');

            if (pickHeartEl) pickHeartEl.value = ac.heartColor || '#ff0844';
            if (pickGlowEl) pickGlowEl.value = ac.glowColor || '#ff3366';
            if (sliderPulseEl) {
                const pVal = ac.pulseIntensity ?? 1.0;
                sliderPulseEl.value = String(pVal);
                if (labelPulseEl) labelPulseEl.textContent = `${Number(pVal).toFixed(1)}x`;
            }
            if (selectMoodEl) selectMoodEl.value = ac.cityMood || 'nyc_rain';
            if (chkRainEl) chkRainEl.checked = ac.rainRipples !== false;
            if (chkSteamEl) chkSteamEl.checked = ac.subwaySteam !== false;
        } else {
            if (anotherChanceSection) anotherChanceSection.style.display = 'none';
        }

        // Retro Glitch Xmas Section (Scene 26 / id 25)
        const retroXmasSection = document.getElementById('scene-cog-retroxmas-section');
        if (activeConfigSceneId === 25) {
            if (retroXmasSection) retroXmasSection.style.display = 'block';
            const rx = profile?.retroXmasGlitch || getDefaultProfileForScene(25).retroXmasGlitch;
            const greetEl = document.getElementById('input-xmas-greeting');
            const logoEl = document.getElementById('input-xmas-logo');
            const subEl = document.getElementById('input-xmas-subtitle');
            const themeEl = document.getElementById('select-xmas-theme');
            const treeDurEl = document.getElementById('slider-xmas-tree-dur');
            const treeDurLbl = document.getElementById('label-xmas-tree-dur');
            const logoDurEl = document.getElementById('slider-xmas-logo-dur');
            const logoDurLbl = document.getElementById('label-xmas-logo-dur');
            const glitchEl = document.getElementById('slider-xmas-glitch');
            const glitchLbl = document.getElementById('label-xmas-glitch-val');

            if (greetEl) greetEl.value = rx.greetingText ?? 'MERRY CHRISTMAS';
            if (logoEl) logoEl.value = rx.logoText ?? getDerivedDjName();
            if (subEl) subEl.value = rx.subtitleText ?? 'LIVE IN THE MIX';
            if (themeEl) themeEl.value = rx.theme || 'auto_cycle';
            if (treeDurEl) {
                const td = rx.treeDuration ?? 5.0;
                treeDurEl.value = String(td);
                if (treeDurLbl) treeDurLbl.textContent = `${Number(td).toFixed(1)}s`;
            }
            if (logoDurEl) {
                const ld = rx.logoDuration ?? 5.5;
                logoDurEl.value = String(ld);
                if (logoDurLbl) logoDurLbl.textContent = `${Number(ld).toFixed(1)}s`;
            }
            if (glitchEl) {
                const gi = rx.glitchIntensity ?? 0.85;
                glitchEl.value = String(gi);
                if (glitchLbl) glitchLbl.textContent = `${Number(gi).toFixed(1)}x`;
            }
        } else {
            if (retroXmasSection) retroXmasSection.style.display = 'none';
        }

        // Spinning Xmas Bauble Section (Scene 27 / id 26)
        const xmasBaubleSection = document.getElementById('scene-cog-xmasbauble-section');
        if (activeConfigSceneId === 26) {
            if (xmasBaubleSection) xmasBaubleSection.style.display = 'block';
            const xb = profile?.christmasBauble || getDefaultProfileForScene(26).christmasBauble;
            const finEl = document.getElementById('select-bauble-finish');
            const patEl = document.getElementById('chk-bauble-pattern');
            const snowEl = document.getElementById('chk-bauble-snow');
            const bowEl = document.getElementById('chk-bauble-bow');
            if (finEl) finEl.value = xb.finish || 'auto_cycle';
            if (patEl) patEl.checked = xb.showPattern !== false;
            if (snowEl) snowEl.checked = xb.showSnow !== false;
            if (bowEl) bowEl.checked = xb.showBow !== false;
        } else {
            if (xmasBaubleSection) xmasBaubleSection.style.display = 'none';
        }

        // Hanging Xmas Baubles Section (Scene 28 / id 27)
        const hangingBaublesSection = document.getElementById('scene-cog-hangingbaubles-section');
        if (activeConfigSceneId === 27) {
            if (hangingBaublesSection) hangingBaublesSection.style.display = 'block';
            const hb = profile?.hangingXmasBaubles || getDefaultProfileForScene(27).hangingXmasBaubles;
            const palEl = document.getElementById('select-hanging-palette');
            const cntEl = document.getElementById('select-hanging-count');
            const etchEl = document.getElementById('chk-hanging-etch');
            const hSnowEl = document.getElementById('chk-hanging-snow');
            const floorEl = document.getElementById('chk-hanging-snowfloor');
            if (palEl) palEl.value = hb.palette || 'jewel_festive';
            if (cntEl) cntEl.value = String(hb.baubleCount || 13);
            if (etchEl) etchEl.checked = hb.showSnowflakesOnBaubles !== false;
            if (hSnowEl) hSnowEl.checked = hb.showSnow !== false;
            if (floorEl) floorEl.checked = hb.showSnowFloor !== false;
        } else {
            if (hangingBaublesSection) hangingBaublesSection.style.display = 'none';
        }

        // Christmas Ski Village Section (Scene 29 / id 28)
        const skiVillageSection = document.getElementById('scene-cog-skivillage-section');
        if (activeConfigSceneId === 28) {
            if (skiVillageSection) skiVillageSection.style.display = 'block';
            const sv = profile?.christmasSkiVillage || getDefaultProfileForScene(28).christmasSkiVillage;
            const moodEl = document.getElementById('select-skivillage-mood');
            const snowEl = document.getElementById('select-skivillage-snow');
            const auroraEl = document.getElementById('chk-skivillage-aurora');
            const folieEl = document.getElementById('chk-skivillage-folie');
            const skiersEl = document.getElementById('chk-skivillage-skiers');
            const glideEl = document.getElementById('chk-skivillage-glide');
            const danceEl = document.getElementById('slider-skivillage-dance-speed');
            const danceLbl = document.getElementById('label-skivillage-dance-speed-val');
            if (moodEl) moodEl.value = sv.mood || 'apres_ski';
            if (snowEl) snowEl.value = String(typeof sv.snowIntensity === 'number' ? sv.snowIntensity : 1.0);
            if (auroraEl) auroraEl.checked = sv.showAurora !== false;
            if (folieEl) folieEl.checked = sv.folieParty !== false;
            if (skiersEl) skiersEl.checked = sv.showSkiersAndLift !== false;
            if (glideEl) glideEl.checked = sv.cameraGlide !== false;
            const dSpd = typeof sv.danceSpeed === 'number' ? sv.danceSpeed : 0.50;
            if (danceEl) danceEl.value = String(dSpd);
            if (danceLbl) danceLbl.textContent = formatSkiDanceSpeedLabel(dSpd);
        } else {
            if (skiVillageSection) skiVillageSection.style.display = 'none';
        }

        // Thermal Fireplace Section (Scene 30 / id 29)
        const thermalSection = document.getElementById('scene-cog-thermalfire-section');
        if (activeConfigSceneId === 29) {
            if (thermalSection) thermalSection.style.display = 'block';
            const tf = profile?.thermalFireplace || getDefaultProfileForScene(29).thermalFireplace;
            const palEl = document.getElementById('select-thermal-palette');
            const sensEl = document.getElementById('slider-thermal-sens');
            const sensLbl = document.getElementById('label-thermal-sens-val');
            const hudEl = document.getElementById('chk-thermal-hud');
            const isoEl = document.getElementById('chk-thermal-isotherms');
            const sensVal = typeof tf.thermalSensitivity === 'number' ? tf.thermalSensitivity : 1.05;
            if (palEl) palEl.value = tf.palette || 'cosy_hearth';
            if (sensEl) sensEl.value = String(sensVal);
            if (sensLbl) sensLbl.textContent = sensVal.toFixed(2) + 'x';
            if (hudEl) hudEl.checked = Boolean(tf.showThermalHud);
            if (isoEl) isoEl.checked = Boolean(tf.showIsotherms);
        } else {
            if (thermalSection) thermalSection.style.display = 'none';
        }

        // 8-Bit Winter Arcade Section (Scene 31 / id 30)
        const arcadeSection = document.getElementById('scene-cog-arcadewinter-section');
        if (activeConfigSceneId === 30) {
            if (arcadeSection) arcadeSection.style.display = 'block';
            const aw = profile?.arcadeWinter8bit || getDefaultProfileForScene(30).arcadeWinter8bit;
            const palEl = document.getElementById('select-arcade-palette');
            const shakeEl = document.getElementById('slider-arcade-shake');
            const shakeLbl = document.getElementById('label-arcade-shake-val');
            const crtEl = document.getElementById('chk-arcade-crt');
            const hudEl = document.getElementById('chk-arcade-hud');
            const shakeVal = typeof aw.shakeIntensity === 'number' ? aw.shakeIntensity : 1.0;
            if (palEl) palEl.value = aw.palette || 'nes_midnight';
            if (shakeEl) shakeEl.value = String(shakeVal);
            if (shakeLbl) shakeLbl.textContent = shakeVal.toFixed(1) + 'x';
            if (crtEl) crtEl.checked = aw.crtScanlines !== false;
            if (hudEl) hudEl.checked = aw.showArcadeHud !== false;
        } else {
            if (arcadeSection) arcadeSection.style.display = 'none';
        }

        // Cyber-Reindeer Herd Section (Scene 32 / id 31)
        const reindeerSection = document.getElementById('scene-cog-cyberreindeer-section');
        if (activeConfigSceneId === 31) {
            if (reindeerSection) reindeerSection.style.display = 'block';
            const cr = profile?.cyberReindeerHerd || getDefaultProfileForScene(31).cyberReindeerHerd;
            const palEl = document.getElementById('select-reindeer-palette');
            const countEl = document.getElementById('select-reindeer-count');
            const ribEl = document.getElementById('slider-reindeer-ribbon');
            const ribLbl = document.getElementById('label-reindeer-ribbon-val');
            const sunEl = document.getElementById('chk-reindeer-sun');
            const swayEl = document.getElementById('chk-reindeer-sway');
            const ribVal = typeof cr.ribbonSensitivity === 'number' ? cr.ribbonSensitivity : 1.1;
            if (palEl) palEl.value = cr.palette || 'christmas_wonderland';
            if (countEl) countEl.value = String(cr.herdSize || 7);
            if (ribEl) ribEl.value = String(ribVal);
            if (ribLbl) ribLbl.textContent = ribVal.toFixed(1) + 'x';
            if (sunEl) sunEl.checked = cr.showOutrunSun !== false;
            if (swayEl) swayEl.checked = cr.cameraSway !== false;
        } else {
            if (reindeerSection) reindeerSection.style.display = 'none';
        }

        // London NYE: Big Ben & London Eye Section (Scene 33 / id 32)
        const londonSection = document.getElementById('scene-cog-londonnye-section');
        if (activeConfigSceneId === 32) {
            if (londonSection) londonSection.style.display = 'block';
            const ln = profile?.nyeClockwork || getDefaultProfileForScene(32).nyeClockwork;
            const themeEl = document.getElementById('select-london-theme');
            const pyroEl = document.getElementById('slider-london-pyro');
            const pyroLbl = document.getElementById('label-london-pyro-val');
            const cdEl = document.getElementById('chk-london-countdown');
            const beatEl = document.getElementById('chk-london-beatlock');
            const pyroVal = typeof ln.fireworksIntensity === 'number' ? ln.fireworksIntensity : 1.0;
            if (themeEl) themeEl.value = ln.theme || 'bbc_royal';
            if (pyroEl) pyroEl.value = String(pyroVal);
            if (pyroLbl) pyroLbl.textContent = pyroVal.toFixed(1) + 'x';
            if (cdEl) cdEl.checked = ln.showCountdown !== false;
            if (beatEl) beatEl.checked = ln.beatLock !== false;
        } else {
            if (londonSection) londonSection.style.display = 'none';
        }

        // Kinetic Typography & Year Morph Section (Scene 37 / id 36)
        const ymSection = document.getElementById('scene-cog-yearmorph-section');
        if (activeConfigSceneId === 36) {
            if (ymSection) ymSection.style.display = 'block';
            const ym = profile?.nyeKineticYearMorph || getDefaultProfileForScene(36).nyeKineticYearMorph;
            const curYr = new Date().getFullYear();
            const isAuto = ym.autoYear !== false;
            const autoEl = document.getElementById('chk-yearmorph-auto');
            const prevLbl = document.getElementById('label-yearmorph-autopreview');
            const fromEl = document.getElementById('input-yearmorph-from');
            const toEl = document.getElementById('input-yearmorph-to');
            const finEl = document.getElementById('select-yearmorph-finish');
            const barsEl = document.getElementById('select-yearmorph-bars');
            const flareEl = document.getElementById('slider-yearmorph-flare');
            const flareLbl = document.getElementById('label-yearmorph-flare-val');
            const grainEl = document.getElementById('slider-yearmorph-grain');
            const grainLbl = document.getElementById('label-yearmorph-grain-val');
            if (autoEl) autoEl.checked = isAuto;
            if (prevLbl) prevLbl.textContent = `${curYr} → ${curYr + 1}`;
            if (fromEl) {
                fromEl.value = isAuto ? String(curYr) : (ym.fromYear || String(curYr));
                fromEl.disabled = isAuto;
            }
            if (toEl) {
                toEl.value = isAuto ? String(curYr + 1) : (ym.toYear || String(curYr + 1));
                toEl.disabled = isAuto;
            }
            if (finEl) finEl.value = ym.finish || 'broadcast_gold';
            if (barsEl) barsEl.value = String(ym.morphBars || 4);
            const flVal = typeof ym.lensFlareIntensity === 'number' ? ym.lensFlareIntensity : 1.0;
            const grVal = typeof ym.filmGrain === 'number' ? ym.filmGrain : 0.35;
            if (flareEl) flareEl.value = String(flVal);
            if (flareLbl) flareLbl.textContent = flVal.toFixed(1) + 'x';
            if (grainEl) grainEl.value = String(grVal);
            if (grainLbl) grainLbl.textContent = Math.round(grVal * 100) + '%';
        } else {
            if (ymSection) ymSection.style.display = 'none';
        }

        // Quick Logo & Branding Section (Per-Scene)
        const djLogo = profile?.djLogo || DEFAULT_SCENE_PROFILE.djLogo;
        const isDjLogoOn = djLogo.enabled !== false;
        const djLogoToggleBtn = document.getElementById('btn-scene-cog-djlogo-toggle');
        if (djLogoToggleBtn) {
            djLogoToggleBtn.textContent = isDjLogoOn ? '🎧 DJ LOGO: ON' : '🎧 DJ LOGO: OFF';
            djLogoToggleBtn.style.background = isDjLogoOn ? 'rgba(0,255,204,0.18)' : 'rgba(255,255,255,0.06)';
            djLogoToggleBtn.style.color = isDjLogoOn ? '#00ffcc' : 'rgba(255,255,255,0.5)';
            djLogoToggleBtn.style.borderColor = isDjLogoOn ? '#00ffcc' : 'rgba(255,255,255,0.15)';
        }
        const curPos = djLogo.position || 'center';
        const posLabel = document.getElementById('scene-cog-logo-pos-label');
        if (posLabel) posLabel.textContent = curPos.toUpperCase();
        document.querySelectorAll('#scene-cog-logo-pos-pills [data-logopos]').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-logopos') === curPos);
        });

        const curSpin = djLogo.spin || 'off';
        const spinLabel = document.getElementById('scene-cog-logo-spin-label');
        if (spinLabel) spinLabel.textContent = curSpin.toUpperCase();
        document.querySelectorAll('#scene-cog-logo-spin-pills [data-logospin]').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-logospin') === curSpin);
        });

        const spinSpeed = djLogo.spinSpeed !== undefined ? Number(djLogo.spinSpeed) : 0.2;
        const spinSpeedSlider = document.getElementById('slider-scene-cog-logo-spinspeed');
        const spinSpeedVal = document.getElementById('scene-cog-logo-spinspeed-val');
        if (spinSpeedSlider) spinSpeedSlider.value = String(spinSpeed);
        if (spinSpeedVal) spinSpeedVal.textContent = `${spinSpeed.toFixed(1)}x`;

        const logoScale = djLogo.scale !== undefined ? Number(djLogo.scale) : 1.0;
        const logoScaleSlider = document.getElementById('slider-scene-cog-logo-scale');
        const logoScaleVal = document.getElementById('scene-cog-logo-scale-val');
        if (logoScaleSlider) logoScaleSlider.value = String(logoScale);
        if (logoScaleVal) logoScaleVal.textContent = `${logoScale.toFixed(2)}x`;

        renderSnapshotSummary(activeConfigSceneId);
        renderTriggerState(activeConfigSceneId);
        const padPickerEl = document.getElementById('scene-cog-pad-fav-picker');
        if (padPickerEl && window.padDeckManager && typeof window.padDeckManager.renderScenePadFavoritePicker === 'function') {
            window.padDeckManager.renderScenePadFavoritePicker(padPickerEl, activeConfigSceneId, meta.name, meta.icon);
        }
    }

    function openSceneConfigModal(sceneId) {
        const targetId = (sceneId !== undefined && sceneId !== null && !isNaN(Number(sceneId)))
            ? Number(sceneId)
            : ((vfx && typeof vfx.getCurrentFX === 'function') ? vfx.getCurrentFX() : 0);
        ensureModalDOM();
        modalBackdrop.classList.add('active', 'open');
        modalBackdrop.style.display = 'flex';
        try {
            renderModalState(targetId);
        } catch (err) {
            console.error('[SceneCog] Error rendering modal state:', err);
        }
    }

    function closeSceneConfigModal() {
        if (modalBackdrop) {
            modalBackdrop.classList.remove('active', 'open');
            modalBackdrop.style.display = 'none';
        }
    }

    function toggleSceneConfigModal(sceneId) {
        if (modalBackdrop && (modalBackdrop.classList.contains('active') || modalBackdrop.classList.contains('open') || modalBackdrop.style.display === 'flex')) {
            closeSceneConfigModal();
        } else {
            openSceneConfigModal(sceneId);
        }
    }

    // Wire up Active Scene Banner buttons on #pane-perform + global click delegation for .fx-card-cog-btn
    document.addEventListener('click', (e) => {
        const cardCog = e.target.closest('.fx-card-cog-btn');
        if (cardCog) {
            e.stopPropagation();
            e.preventDefault();
            const fxId = parseInt(cardCog.getAttribute('data-fx-cog') ?? cardCog.closest('.fx-pane-card')?.getAttribute('data-fx'), 10);
            openSceneConfigModal(isNaN(fxId) ? 0 : fxId);
            return;
        }
        const activeBannerCog = e.target.closest('#btn-active-scene-cog');
        if (activeBannerCog) {
            e.stopPropagation();
            e.preventDefault();
            const currentFx = (vfx && typeof vfx.getCurrentFX === 'function') ? vfx.getCurrentFX() : 0;
            openSceneConfigModal(currentFx);
            return;
        }
        const activeBannerFxBank = e.target.closest('#btn-active-scene-fxbank');
        if (activeBannerFxBank) {
            e.stopPropagation();
            e.preventDefault();
            if (typeof switchTab === 'function') switchTab('fx');
        }
    });

    // Wire Perform Console inline Live Speed Strip (controls & persists active graphic scene OR active video clip)
    const quickSpeedSliderEl = document.getElementById('slider-active-scene-speed');
    if (quickSpeedSliderEl) {
        quickSpeedSliderEl.addEventListener('input', (e) => {
            const activeFx = (vfx && typeof vfx.getCurrentFX === 'function') ? vfx.getCurrentFX() : 0;
            const val = parseFloat(e.target.value);
            if (!isNaN(val)) applySpeedToScene(activeFx, val);
        });
    }
    document.querySelectorAll('#active-scene-speed-presets .active-speed-preset-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const activeFx = (vfx && typeof vfx.getCurrentFX === 'function') ? vfx.getCurrentFX() : 0;
            const val = parseFloat(btn.getAttribute('data-quick-speed'));
            if (!isNaN(val)) applySpeedToScene(activeFx, val);
        });
    });

    // Initialize saved speeds for ALL scenes from SceneProfileManager on startup
    for (let i = 0; i < SCENE_METADATA.length; i++) {
        const p = SceneProfileManager.getProfile(i);
        if (p && p.fx) {
            if (p.fx.speed !== undefined && vfx && typeof vfx.setSceneSpeed === 'function') {
                vfx.setSceneSpeed(i, p.fx.speed);
            }
            if (i === 3 && p.fx.handoverThreshold !== undefined && vfx && typeof vfx.setHandoverThreshold === 'function') {
                vfx.setHandoverThreshold(p.fx.handoverThreshold / 100.0);
            }
        }
    }

    ensureModalDOM();
    injectCogButtonsOnSceneCards();
    updateActiveSceneBanner();

    SceneProfileManager.addListener(() => {
        refreshAllSceneCardBadges();
        updateActiveSceneBanner();
    });

    onDjProfileChange((updated) => {
        const derived = (updated && updated.djName && updated.djName.trim()) ? updated.djName.trim() : 'DJ NAME';
        const line1El = document.getElementById('input-vhs-line1');
        const chkLine1TrackEl = document.getElementById('chk-vhs-line1-track');
        if (activeConfigSceneId === 23 && line1El && (!chkLine1TrackEl || !chkLine1TrackEl.checked)) {
            const prof = SceneProfileManager.getProfile(23);
            if (!prof.retroVhsText?.line1 || prof.retroVhsText.line1 === 'jkmclaren' || prof.retroVhsText.line1 === 'DJ NAME') {
                line1El.value = derived;
                saveRetroVhsParam('line1', derived);
            }
            line1El.placeholder = derived;
        }
    });

    // Live 1-second countdown ticker for trigger disarm cooldown
    setInterval(() => {
        refreshAllSceneCardBadges();
        updateActiveSceneBanner();
        if (modalBackdrop && (modalBackdrop.classList.contains('active') || modalBackdrop.classList.contains('open') || modalBackdrop.style.display === 'flex')) {
            renderTriggerState(activeConfigSceneId);
        }
    }, 1000);

    window.openSceneConfigModal = openSceneConfigModal;
    window.closeSceneConfigModal = closeSceneConfigModal;
    window.toggleSceneConfigModal = toggleSceneConfigModal;
    window.updateActiveSceneBanner = updateActiveSceneBanner;

    return {
        openSceneConfigModal,
        closeSceneConfigModal,
        toggleSceneConfigModal,
        updateActiveSceneBanner,
        refreshAllSceneCardBadges,
        refreshAllBadges: refreshAllSceneCardBadges
    };
}

/**
 * Backup every studio setting, 23 scene profiles, video banks, lighting & audio preferences to a JSON file
 */
export function exportFullStudioBackup(showToast) {
    try {
        const storageDump = {};
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && (key.startsWith('dj_vfx_') || key.startsWith('vfx_'))) {
                storageDump[key] = localStorage.getItem(key);
            }
        }
        const payload = {
            app: 'DJ VFX Studio Pro',
            backupVersion: '2.3.0',
            exportedAt: new Date().toISOString(),
            sceneProfiles: SceneProfileManager.getAllProfiles(),
            localStorage: storageDump
        };
        const jsonStr = JSON.stringify(payload, null, 2);
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const dateStamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        a.href = url;
        a.download = `dj-vfx-studio-backup-${dateStamp}.json`;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }, 250);
        if (typeof showToast === 'function') {
            showToast('💾 Full Studio Backup Exported (.json) — All Settings, Scenes & Video Configs Saved!');
        }
    } catch (err) {
        console.error('[StudioBackup] Export failed:', err);
        if (typeof showToast === 'function') {
            showToast('⚠️ Failed to export backup: ' + err.message);
        }
    }
}

/**
 * Restore all studio settings, 23 scene profiles, video loop configs & preferences from a JSON backup file
 */
export function importFullStudioBackup(file, onRestoredCallback, showToast) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const parsed = JSON.parse(String(e.target.result || '{}'));
            if (!parsed || (typeof parsed !== 'object')) {
                throw new Error('Invalid backup file format');
            }
            if (parsed.localStorage && typeof parsed.localStorage === 'object') {
                Object.entries(parsed.localStorage).forEach(([k, v]) => {
                    if (typeof k === 'string' && typeof v === 'string') {
                        localStorage.setItem(k, v);
                    }
                });
            }
            if (parsed.sceneProfiles && typeof parsed.sceneProfiles === 'object') {
                SceneProfileManager.importJSON(JSON.stringify(parsed.sceneProfiles));
            } else if (parsed.localStorage && parsed.localStorage['dj_vfx_scene_profiles_v1']) {
                SceneProfileManager.load();
            }
            if (typeof onRestoredCallback === 'function') {
                onRestoredCallback(parsed);
            }
            if (typeof showToast === 'function') {
                showToast('✅ Studio Backup Restored Successfully! All scenes, branding, video & lighting settings recovered.');
            }
        } catch (err) {
            console.error('[StudioBackup] Restore failed:', err);
            if (typeof showToast === 'function') {
                showToast('⚠️ Could not restore backup: Invalid JSON file.');
            }
        }
    };
    reader.readAsText(file);
}


