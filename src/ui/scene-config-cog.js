// =========================================================================
// PER-SCENE CONFIGURATION COG MODAL & ACTIVE SCENE BANNER CONTROLLER
// Modular UI controller for per-scene effect speed, Hellfire handover
// tolerance, "Remember Config" snapshot saving, and per-scene factory reset.
// =========================================================================

import { SCENE_METADATA, DEFAULT_SCENE_PROFILE, REACTIVE_TAG_DEFINITIONS, SceneProfileManager } from '../scene-profiles.js';
import { sceneTriggersService, parseAudioFileName } from '../services/scene-triggers.js';
import { extractAudioFileMetadata, fetchExternalArtworkLookup } from '../services/audio-metadata.js';
import { getDjProfile, getCleanTrackTitle } from '../services/dj-profile.js';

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
        return Number(sceneId) === 3 || Number(sceneId) === 15;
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
                const trigCfg = sceneTriggersService.getTrigger(`scene_${fxId}`);
                const isArmed = Boolean(trigCfg && trigCfg.enabled && (
                    (trigCfg.mode === 'track' && trigCfg.track?.title) ||
                    trigCfg.mode === 'bpm' ||
                    trigCfg.mode === 'drop'
                ));
                trigBadge.classList.toggle('visible', isArmed);
                if (isArmed && trigCfg.mode === 'track') {
                    trigBadge.title = `Auto-Switch on: "${trigCfg.track.title}"`;
                } else if (isArmed && trigCfg.mode === 'bpm') {
                    trigBadge.title = `Auto-Switch on BPM: ${trigCfg.bpm.min}–${trigCfg.bpm.max}`;
                } else if (isArmed && trigCfg.mode === 'drop') {
                    trigBadge.title = `Auto-Switch on Drop Surge: ${trigCfg.drop.minEnergy}x`;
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
        const speed = isDeckReactiveLockedScene(idx)
            ? 1.0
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
            const trigCfg = sceneTriggersService.getTrigger(`scene_${idx}`);
            const isArmed = Boolean(trigCfg && trigCfg.enabled && (
                (trigCfg.mode === 'track' && trigCfg.track?.title) ||
                trigCfg.mode === 'bpm' ||
                trigCfg.mode === 'drop'
            ));
            trigPillEl.style.display = isArmed ? 'inline-block' : 'none';
            if (isArmed && trigCfg.mode === 'track') {
                trigPillEl.title = `Auto-Switch armed on track: "${trigCfg.track.title}"`;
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
                speedPillEl.textContent = `🎚️ HANDOVER ${thresh}%`;
            } else if (isDeckReactiveLockedScene(idx)) {
                speedPillEl.textContent = '🔒 DECK SYNC';
            } else {
                speedPillEl.textContent = `⚡ ${Number(speed).toFixed(2)}x`;
            }
        }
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
                            <button type="button" class="scene-cog-preset-btn" data-speed="0.25">0.25x Chill</button>
                            <button type="button" class="scene-cog-preset-btn" data-speed="0.5">0.5x Slow</button>
                            <button type="button" class="scene-cog-preset-btn active" data-speed="1.0">1.0x Normal</button>
                            <button type="button" class="scene-cog-preset-btn" data-speed="1.5">1.5x Energetic</button>
                            <button type="button" class="scene-cog-preset-btn" data-speed="2.0">2.0x Fast</button>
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
                            <!-- Line 1: DJ Name -->
                            <div style="display:flex; flex-direction:column; gap:3px;">
                                <div style="display:flex; justify-content:space-between; align-items:center;">
                                    <label style="font-size:8.5px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Line 1: DJ / Headline Name</label>
                                    <button type="button" class="btn-mini" id="btn-vhs-use-djname" style="font-size:7.5px; padding:2px 6px; background:rgba(0,255,204,0.15); border:1px solid #00ffcc; color:#00ffcc; border-radius:3px; cursor:pointer;">🎧 USE REGISTERED DJ NAME</button>
                                </div>
                                <input type="text" id="input-vhs-line1" value="jkmclaren" placeholder="e.g. jkmclaren" style="font-size:10px; font-weight:700; padding:6px 8px; background:rgba(0,0,0,0.35); border:1px solid rgba(255,255,255,0.15); color:#ffffff; border-radius:4px; outline:none;" />
                            </div>

                            <!-- Line 2: Slogan / Phrase -->
                            <div style="display:flex; flex-direction:column; gap:3px;">
                                <label style="font-size:8.5px; font-weight:800; color:#cfd6e6; text-transform:uppercase;">Line 2: Slogan / Tagline</label>
                                <input type="text" id="input-vhs-line2" value="LIVE IN THE MIX" placeholder="e.g. LIVE IN THE MIX" style="font-size:10px; font-weight:700; padding:6px 8px; background:rgba(0,0,0,0.35); border:1px solid rgba(255,255,255,0.15); color:#ffffff; border-radius:4px; outline:none;" />
                            </div>

                            <!-- Line 3: Custom or Track Now Playing -->
                            <div style="display:flex; flex-direction:column; gap:4px; background:rgba(0,0,0,0.25); border:1px solid rgba(255,255,255,0.08); border-radius:5px; padding:8px 10px;">
                                <div style="display:flex; justify-content:space-between; align-items:center;">
                                    <label style="font-size:8.5px; font-weight:800; color:#00ffcc; text-transform:uppercase;">Line 3: Track Title / Phrase</label>
                                    <label style="display:flex; align-items:center; gap:5px; font-size:8px; color:#ffdd55; cursor:pointer;">
                                        <input type="checkbox" id="chk-vhs-use-tracktitle" checked style="accent-color:#00ffcc;" />
                                        <span>Use Track Now Playing (Clean Title)</span>
                                    </label>
                                </div>
                                <input type="text" id="input-vhs-line3" placeholder="Custom Line 3 phrase (used when track not playing or checkbox unchecked)" style="font-size:10px; font-weight:700; padding:6px 8px; background:rgba(0,0,0,0.35); border:1px solid rgba(255,255,255,0.15); color:#ffffff; border-radius:4px; outline:none;" />
                                <div style="font-size:7.5px; color:#8c909e; font-style:italic;">
                                    💡 When enabled, bracketed remix versions like "(extended Mix)" or "[Club Edit]" are automatically removed so only the clean title is displayed.
                                </div>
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

        // Retro VHS Text Controls (Scene 24 / id 23)
        const vhsLine1 = document.getElementById('input-vhs-line1');
        const vhsBtnDjName = document.getElementById('btn-vhs-use-djname');
        const vhsLine2 = document.getElementById('input-vhs-line2');
        const vhsLine3 = document.getElementById('input-vhs-line3');
        const vhsChkTrack = document.getElementById('chk-vhs-use-tracktitle');
        const vhsSelEffect = document.getElementById('select-vhs-effect');
        const vhsSelRot = document.getElementById('select-vhs-rotation-beats');
        const vhsPickerText = document.getElementById('picker-vhs-text-color');
        const vhsPickerLight = document.getElementById('picker-vhs-light-color');

        function saveRetroVhsParam(param, val) {
            if (activeConfigSceneId !== 23) return;
            const prof = SceneProfileManager.getProfile(23);
            if (!prof.retroVhsText) prof.retroVhsText = { ...DEFAULT_SCENE_PROFILE.retroVhsText };
            prof.retroVhsText[param] = val;
            SceneProfileManager.updateParam(23, 'retroVhsText', param, val);
            if (vfx && vfx.retroVhsTextScene) {
                vfx.retroVhsTextScene.updateConfig(prof.retroVhsText);
            }
            renderSnapshotSummary(23);
            refreshAllSceneCardBadges();
        }

        if (vhsBtnDjName) {
            vhsBtnDjName.addEventListener('click', () => {
                const name = getDjProfile().djName || 'jkmclaren';
                if (vhsLine1) vhsLine1.value = name;
                saveRetroVhsParam('line1', name);
                showToast(`🎧 Set VHS Line 1 to Registered DJ Name: ${name}`);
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
        if (vhsChkTrack) {
            vhsChkTrack.addEventListener('change', (e) => {
                saveRetroVhsParam('useTrackTitle', e.target.checked);
                if (vhsLine3) vhsLine3.disabled = e.target.checked;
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
    }

    function applySpeedToScene(sceneId, speedVal) {
        const clamped = Math.max(0.1, Math.min(3.0, Number(speedVal) || 1.0));
        if (vfx && typeof vfx.setSceneSpeed === 'function') {
            vfx.setSceneSpeed(sceneId, clamped);
        }
        SceneProfileManager.updateParam(sceneId, 'fx', 'speed', clamped);

        const speedValBadge = document.getElementById('scene-cog-speed-val');
        if (speedValBadge) {
            const desc = Math.abs(clamped - 1.0) < 0.03 ? 'Normal' : (clamped < 1.0 ? 'Slow-Mo' : 'Accelerated');
            speedValBadge.textContent = `${clamped.toFixed(2)}x (${desc})`;
        }

        const speedPresets = document.querySelectorAll('#scene-cog-speed-presets .scene-cog-preset-btn');
        speedPresets.forEach(btn => {
            const p = parseFloat(btn.getAttribute('data-speed'));
            btn.classList.toggle('active', Math.abs(p - clamped) < 0.03);
        });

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
        const def = DEFAULT_SCENE_PROFILE;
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

        // Toggle Speed vs Hellfire Handover vs Clock Lock sections
        const speedSection = document.getElementById('scene-cog-speed-section');
        const hellfireSection = document.getElementById('scene-cog-hellfire-section');
        const clockSection = document.getElementById('scene-cog-clock-section');

        if (activeConfigSceneId === 3) {
            if (speedSection) speedSection.style.display = 'none';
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
            if (speedSection) speedSection.style.display = 'none';
            if (hellfireSection) hellfireSection.style.display = 'none';
            if (clockSection) clockSection.style.display = 'block';
        } else {
            if (speedSection) speedSection.style.display = 'block';
            if (hellfireSection) hellfireSection.style.display = 'none';
            if (clockSection) clockSection.style.display = 'none';

            const curSpeed = profile?.fx?.speed ?? (vfx?.getSceneSpeed ? vfx.getSceneSpeed(activeConfigSceneId) : 1.0);
            const sSlider = document.getElementById('slider-scene-cog-speed');
            const sLabel = document.getElementById('scene-cog-speed-val');
            if (sSlider) sSlider.value = String(curSpeed);
            if (sLabel) {
                const desc = Math.abs(curSpeed - 1.0) < 0.03 ? 'Normal' : (curSpeed < 1.0 ? 'Slow-Mo' : 'Accelerated');
                sLabel.textContent = `${Number(curSpeed).toFixed(2)}x (${desc})`;
            }
            document.querySelectorAll('#scene-cog-speed-presets .scene-cog-preset-btn').forEach(btn => {
                const p = parseFloat(btn.getAttribute('data-speed'));
                btn.classList.toggle('active', Math.abs(p - curSpeed) < 0.03);
            });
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
            const vhs = profile?.retroVhsText || DEFAULT_SCENE_PROFILE.retroVhsText;
            const line1El = document.getElementById('input-vhs-line1');
            const line2El = document.getElementById('input-vhs-line2');
            const line3El = document.getElementById('input-vhs-line3');
            const chkTrackEl = document.getElementById('chk-vhs-use-tracktitle');
            const selEffectEl = document.getElementById('select-vhs-effect');
            const selRotEl = document.getElementById('select-vhs-rotation-beats');
            const pickTextEl = document.getElementById('picker-vhs-text-color');
            const pickLightEl = document.getElementById('picker-vhs-light-color');

            if (line1El) line1El.value = vhs.line1 || getDjProfile().djName || 'jkmclaren';
            if (line2El) line2El.value = vhs.line2 || 'LIVE IN THE MIX';
            if (line3El) {
                line3El.value = vhs.line3 || 'RETRO VHS TEXT';
                line3El.disabled = !!vhs.useTrackTitle;
            }
            if (chkTrackEl) chkTrackEl.checked = !!vhs.useTrackTitle;
            if (selEffectEl) selEffectEl.value = vhs.effect || 'classic_crt';
            if (selRotEl) selRotEl.value = String(vhs.rotationBeats || 16);
            if (pickTextEl) pickTextEl.value = vhs.textColor || '#ffffff';
            if (pickLightEl) pickLightEl.value = vhs.lightColor || '#ffd866';
        } else {
            if (retroVhsSection) retroVhsSection.style.display = 'none';
        }

        renderSnapshotSummary(activeConfigSceneId);
        renderTriggerState(activeConfigSceneId);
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

    // Initialize saved speeds for all 23 scenes from SceneProfileManager on startup
    for (let i = 0; i < 23; i++) {
        const p = SceneProfileManager.getProfile(i);
        if (p && p.fx) {
            if (!isDeckReactiveLockedScene(i) && p.fx.speed !== undefined && vfx && typeof vfx.setSceneSpeed === 'function') {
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

    window.openSceneConfigModal = openSceneConfigModal;
    window.closeSceneConfigModal = closeSceneConfigModal;
    window.updateActiveSceneBanner = updateActiveSceneBanner;

    return {
        openSceneConfigModal,
        closeSceneConfigModal,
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


