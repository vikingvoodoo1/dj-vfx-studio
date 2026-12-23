// =============================================================================
// NEW YEAR SHOW CONTROLLER UI (src/ui/newyear-show-controller.js)
// Modular Performance Deck for New Year Functional & Performance Features:
//   1. Energy-State Presets: Warm-Up | Peak Time | Midnight Climax
//   2. Drop / Build-Up Tension Slider + Hold Build-Up / Release Drop Button +
//      WebMIDI Learn (CC Tension Fader & Momentary Build-Up Pad)
//   3. Transparent Alpha Overlays Stack: Countdown Timer, Snow, Floating Gold Dust
//      (stacks cleanly over ANY VFX scene + syncs to OBS / 2nd Screen!)
// =============================================================================

import { createMidiController } from '../services/midi-controller.js';

const STORAGE_KEY = 'dj_vfx_nye_show_state_v1';

const ENERGY_PRESET_DETAILS = {
    warmup: {
        label: 'Warm-Up',
        badge: '🕯️ Warm-Up • Slow Ambient Snow & Soft Glow',
        overlays: { countdownEnabled: false, snowEnabled: true, snowOpacity: 0.72, goldDustEnabled: true, goldDustOpacity: 0.45 }
    },
    peak: {
        label: 'Peak Time',
        badge: '🔥 Peak Time • Fast Tunnels, Shards & High Energy',
        overlays: { countdownEnabled: false, snowEnabled: false, goldDustEnabled: false }
    },
    midnight: {
        label: 'Midnight Climax',
        badge: '🎆 Midnight Climax • Countdown, Pyro & Strobe Flashes',
        overlays: { countdownEnabled: true, countdownOpacity: 0.96, snowEnabled: false, goldDustEnabled: true, goldDustOpacity: 0.92 }
    }
};

export function initNewYearShowController({ vfx, broadcastSync, isCleanView = false } = {}) {
    const mount = document.getElementById('newyear-show-controller-mount');
    if (!vfx) return null;

    let state = {
        energyTier: 'peak',
        autoLinkOverlays: true,
        tension: 0.0,
        isHoldingBuildup: false,
        countdownEnabled: false,
        countdownOpacity: 0.96,
        countdownPosition: 'top',
        countdownMode: 'midnight',
        countdownTitle: '2027',
        snowEnabled: false,
        snowOpacity: 0.85,
        goldDustEnabled: false,
        goldDustOpacity: 0.88
    };

    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
            const parsed = JSON.parse(saved);
            Object.assign(state, parsed, { tension: 0.0, isHoldingBuildup: false });
        }
    } catch (_) { /* ignore */ }

    function persistState() {
        try {
            const { tension, isHoldingBuildup, ...persisted } = state;
            localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
        } catch (_) { /* ignore */ }
    }

    function pushToEngine(syncRemote = true) {
        if (typeof vfx.setNewYearShowState === 'function') {
            vfx.setNewYearShowState(state);
        }
        if (syncRemote && !isCleanView && typeof broadcastSync === 'function') {
            broadcastSync({ type: 'set_newyear_show_state', payload: { ...state } });
        }
    }

    function triggerDropRelease(syncRemote = true) {
        state.isHoldingBuildup = false;
        state.tension = 0.0;
        if (typeof vfx.triggerNewYearDrop === 'function') {
            vfx.triggerNewYearDrop();
        }
        pushToEngine(false);
        if (syncRemote && !isCleanView && typeof broadcastSync === 'function') {
            broadcastSync({ type: 'trigger_newyear_drop', payload: { ...state } });
        }
        renderUI();
    }

    function triggerMidnight(syncRemote = true) {
        state.energyTier = 'midnight';
        state.countdownEnabled = true;
        state.goldDustEnabled = true;
        if (typeof vfx.triggerNewYearMidnight === 'function') {
            vfx.triggerNewYearMidnight();
        }
        pushToEngine(false);
        persistState();
        if (syncRemote && !isCleanView && typeof broadcastSync === 'function') {
            broadcastSync({ type: 'trigger_newyear_midnight', payload: { ...state } });
        }
        renderUI();
    }

    function setEnergyTier(tier, syncRemote = true) {
        if (!ENERGY_PRESET_DETAILS[tier]) return;
        state.energyTier = tier;
        if (state.autoLinkOverlays) {
            Object.assign(state, ENERGY_PRESET_DETAILS[tier].overlays);
        }
        pushToEngine(syncRemote);
        persistState();
        renderUI();
    }

    // Apply initial restored state on boot (works on Clean Stage & Console alike)
    pushToEngine(false);

    if (!mount || isCleanView) {
        return {
            applyRemoteState(payload) {
                if (!payload) return;
                Object.assign(state, payload);
                pushToEngine(false);
            },
            applyRemoteDrop(payload) {
                if (payload) Object.assign(state, payload);
                triggerDropRelease(false);
            },
            applyRemoteMidnight(payload) {
                if (payload) Object.assign(state, payload);
                triggerMidnight(false);
            },
            setEnergyTier,
            triggerDropRelease,
            triggerMidnight,
            getState: () => ({ ...state })
        };
    }

    // Render sleek modular New Year Show Controller panel inside #pane-perform
    mount.innerHTML = `
        <div class="nye-show-deck" id="nye-show-deck">
            <div class="nye-deck-header">
                <span class="nye-deck-title">🎆 NEW YEAR SHOW CONTROLLER &amp; ALPHA OVERLAYS</span>
                <span class="nye-midi-pill" id="nye-midi-status">🎹 MIDI Ready</span>
            </div>

            <!-- 1. Energy-State Presets -->
            <div class="nye-section">
                <div class="nye-section-top">
                    <span class="nye-label">⚡ ENERGY-STATE PRESETS</span>
                    <label class="nye-mini-check" title="Automatically toggle ambient Snow / Countdown / Gold Dust when switching Energy Tiers">
                        <input type="checkbox" id="nye-autolink-overlays" checked>
                        <span>Auto-Link Overlays</span>
                    </label>
                </div>
                <div class="nye-tier-row">
                    <button type="button" class="nye-tier-btn" data-nye-tier="warmup">🕯️ Warm-Up</button>
                    <button type="button" class="nye-tier-btn active" data-nye-tier="peak">🔥 Peak Time</button>
                    <button type="button" class="nye-tier-btn" data-nye-tier="midnight">🎆 Midnight Climax</button>
                </div>
                <div class="nye-tier-hint" id="nye-tier-hint">🔥 Peak Time • Fast Tunnels, Shards &amp; High Energy</div>
            </div>

            <!-- 2. Drop / Build-Up Tension Trigger + MIDI Learn -->
            <div class="nye-section">
                <div class="nye-section-top">
                    <span class="nye-label">🎚️ DROP / BUILD-UP TENSION</span>
                    <span class="nye-readout" id="nye-tension-readout">0% • FOV +0° • Bloom +0%</span>
                </div>
                <div class="nye-tension-bar-wrap">
                    <input type="range" id="nye-tension-slider" min="0" max="100" value="0" step="1" class="nye-slider">
                </div>
                <div class="nye-action-row">
                    <button type="button" class="nye-hold-btn" id="nye-btn-hold-buildup">
                        🥁 HOLD BUILD-UP (Release = DROP)
                    </button>
                    <button type="button" class="nye-drop-btn" id="nye-btn-drop-now">💥 DROP!</button>
                </div>
                <div class="nye-midi-row">
                    <button type="button" class="nye-midi-btn" id="nye-midi-learn-tension">🎹 Learn Tension CC</button>
                    <button type="button" class="nye-midi-btn" id="nye-midi-learn-hold">🎹 Learn Hold Pad</button>
                    <button type="button" class="nye-midi-btn nye-midi-clear" id="nye-midi-clear" title="Clear saved MIDI bindings">✕</button>
                </div>
            </div>

            <!-- 3. Transparent Alpha Overlay Layering -->
            <div class="nye-section">
                <div class="nye-section-top">
                    <span class="nye-label">✨ TRANSPARENT ALPHA OVERLAYS (Stack Over Any Scene)</span>
                </div>
                <div class="nye-overlay-toggles">
                    <button type="button" class="nye-ov-btn" id="nye-ov-countdown">⏱️ Countdown</button>
                    <button type="button" class="nye-ov-btn" id="nye-ov-snow">❄️ Snow</button>
                    <button type="button" class="nye-ov-btn" id="nye-ov-gold">✨ Gold Dust</button>
                </div>
                <div class="nye-overlay-controls">
                    <div class="nye-cd-row">
                        <select id="nye-cd-mode" class="nye-select" title="Countdown timer mode">
                            <option value="midnight">Real Midnight</option>
                            <option value="demo_60">Demo 60s</option>
                            <option value="demo_30">Demo 30s</option>
                            <option value="demo_10">Demo 10s</option>
                        </select>
                        <select id="nye-cd-pos" class="nye-select" title="Countdown overlay screen position">
                            <option value="top">Top</option>
                            <option value="center">Center</option>
                            <option value="bottom">Bottom</option>
                        </select>
                        <button type="button" class="nye-mini-btn" id="nye-btn-cd-reset" title="Reset demo timer">↺ Reset</button>
                        <button type="button" class="nye-mini-btn nye-midnight-fire" id="nye-btn-fire-midnight" title="Trigger 00:00 Midnight Climax">🎆 00:00</button>
                    </div>
                    <div class="nye-op-grid">
                        <label><span>⏱️</span><input type="range" id="nye-op-countdown" min="20" max="100" value="96"></label>
                        <label><span>❄️</span><input type="range" id="nye-op-snow" min="15" max="100" value="85"></label>
                        <label><span>✨</span><input type="range" id="nye-op-gold" min="15" max="100" value="88"></label>
                    </div>
                </div>
            </div>
        </div>
    `;

    // Element references
    const tierBtns = mount.querySelectorAll('[data-nye-tier]');
    const tierHintEl = mount.querySelector('#nye-tier-hint');
    const autoLinkChk = mount.querySelector('#nye-autolink-overlays');
    const tensionSlider = mount.querySelector('#nye-tension-slider');
    const tensionReadout = mount.querySelector('#nye-tension-readout');
    const holdBtn = mount.querySelector('#nye-btn-hold-buildup');
    const dropBtn = mount.querySelector('#nye-btn-drop-now');
    const midiStatusEl = mount.querySelector('#nye-midi-status');
    const midiLearnTensionBtn = mount.querySelector('#nye-midi-learn-tension');
    const midiLearnHoldBtn = mount.querySelector('#nye-midi-learn-hold');
    const midiClearBtn = mount.querySelector('#nye-midi-clear');
    const ovCountdownBtn = mount.querySelector('#nye-ov-countdown');
    const ovSnowBtn = mount.querySelector('#nye-ov-snow');
    const ovGoldBtn = mount.querySelector('#nye-ov-gold');
    const cdModeSel = mount.querySelector('#nye-cd-mode');
    const cdPosSel = mount.querySelector('#nye-cd-pos');
    const cdResetBtn = mount.querySelector('#nye-btn-cd-reset');
    const fireMidnightBtn = mount.querySelector('#nye-btn-fire-midnight');
    const opCountdownSlider = mount.querySelector('#nye-op-countdown');
    const opSnowSlider = mount.querySelector('#nye-op-snow');
    const opGoldSlider = mount.querySelector('#nye-op-gold');

    // Smooth hold-ramp animation loop (only runs while build-up button/pad is held!)
    let holdRafId = 0;
    let lastHoldTs = 0;
    function stepHoldRamp(ts) {
        if (!state.isHoldingBuildup) {
            holdRafId = 0;
            return;
        }
        const dt = lastHoldTs ? Math.min(0.05, (ts - lastHoldTs) / 1000) : 0.016;
        lastHoldTs = ts;
        // Smooth 3.5-second snare-roll tension climb from 0 -> 100%
        state.tension = Math.min(1.0, state.tension + dt * 0.285);
        pushToEngine(true);
        updateTensionUI();
        holdRafId = requestAnimationFrame(stepHoldRamp);
    }

    function beginBuildupHold() {
        if (state.isHoldingBuildup) return;
        state.isHoldingBuildup = true;
        lastHoldTs = performance.now();
        if (holdBtn) holdBtn.classList.add('holding');
        pushToEngine(true);
        if (!holdRafId) holdRafId = requestAnimationFrame(stepHoldRamp);
    }

    function releaseBuildupHold() {
        if (!state.isHoldingBuildup) return;
        if (holdBtn) holdBtn.classList.remove('holding');
        triggerDropRelease(true);
    }

    function updateTensionUI() {
        const pct = Math.round(state.tension * 100);
        if (tensionSlider && document.activeElement !== tensionSlider) {
            tensionSlider.value = String(pct);
        }
        if (tensionReadout) {
            const fovBoost = Math.round(state.tension * 14);
            const bloomBoost = Math.round(state.tension * 45);
            tensionReadout.textContent = `${pct}% • FOV +${fovBoost}° • Bloom +${bloomBoost}%`;
        }
    }

    function renderUI() {
        tierBtns.forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.nyeTier === state.energyTier);
        });
        if (tierHintEl && ENERGY_PRESET_DETAILS[state.energyTier]) {
            tierHintEl.textContent = ENERGY_PRESET_DETAILS[state.energyTier].badge;
        }
        if (autoLinkChk) autoLinkChk.checked = Boolean(state.autoLinkOverlays);
        if (ovCountdownBtn) ovCountdownBtn.classList.toggle('active', Boolean(state.countdownEnabled));
        if (ovSnowBtn) ovSnowBtn.classList.toggle('active', Boolean(state.snowEnabled));
        if (ovGoldBtn) ovGoldBtn.classList.toggle('active', Boolean(state.goldDustEnabled));
        if (cdModeSel) cdModeSel.value = state.countdownMode;
        if (cdPosSel) cdPosSel.value = state.countdownPosition;
        if (opCountdownSlider) opCountdownSlider.value = String(Math.round(state.countdownOpacity * 100));
        if (opSnowSlider) opSnowSlider.value = String(Math.round(state.snowOpacity * 100));
        if (opGoldSlider) opGoldSlider.value = String(Math.round(state.goldDustOpacity * 100));
        updateTensionUI();
    }

    // Bind UI events
    tierBtns.forEach((btn) => {
        btn.addEventListener('click', () => setEnergyTier(btn.dataset.nyeTier, true));
    });

    if (autoLinkChk) {
        autoLinkChk.addEventListener('change', () => {
            state.autoLinkOverlays = autoLinkChk.checked;
            persistState();
        });
    }

    let lastSliderPct = 0;
    if (tensionSlider) {
        tensionSlider.addEventListener('input', () => {
            const pct = Number(tensionSlider.value) || 0;
            state.tension = pct / 100;
            state.isHoldingBuildup = pct > 0;
            pushToEngine(true);
            updateTensionUI();
            lastSliderPct = pct;
        });
        // Releasing tension slider after dragging it back to 0 fires a crisp Drop!
        tensionSlider.addEventListener('change', () => {
            const pct = Number(tensionSlider.value) || 0;
            if (pct === 0 && lastSliderPct > 0) {
                triggerDropRelease(true);
            }
        });
    }

    if (holdBtn) {
        holdBtn.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            beginBuildupHold();
        });
        const onRelease = () => releaseBuildupHold();
        window.addEventListener('pointerup', onRelease);
        holdBtn.addEventListener('pointercancel', onRelease);
    }

    if (dropBtn) {
        dropBtn.addEventListener('click', () => triggerDropRelease(true));
    }

    if (ovCountdownBtn) {
        ovCountdownBtn.addEventListener('click', () => {
            state.countdownEnabled = !state.countdownEnabled;
            pushToEngine(true);
            persistState();
            renderUI();
        });
    }
    if (ovSnowBtn) {
        ovSnowBtn.addEventListener('click', () => {
            state.snowEnabled = !state.snowEnabled;
            pushToEngine(true);
            persistState();
            renderUI();
        });
    }
    if (ovGoldBtn) {
        ovGoldBtn.addEventListener('click', () => {
            state.goldDustEnabled = !state.goldDustEnabled;
            pushToEngine(true);
            persistState();
            renderUI();
        });
    }

    if (cdModeSel) {
        cdModeSel.addEventListener('change', () => {
            state.countdownMode = cdModeSel.value;
            if (vfx.newYearOverlaysRig) vfx.newYearOverlaysRig.updateState({ countdownMode: state.countdownMode });
            pushToEngine(true);
            persistState();
        });
    }
    if (cdPosSel) {
        cdPosSel.addEventListener('change', () => {
            state.countdownPosition = cdPosSel.value;
            pushToEngine(true);
            persistState();
        });
    }
    if (cdResetBtn) {
        cdResetBtn.addEventListener('click', () => {
            if (vfx.newYearOverlaysRig) vfx.newYearOverlaysRig.resetCountdown();
            pushToEngine(true);
        });
    }
    if (fireMidnightBtn) {
        fireMidnightBtn.addEventListener('click', () => triggerMidnight(true));
    }

    if (opCountdownSlider) {
        opCountdownSlider.addEventListener('input', () => {
            state.countdownOpacity = Number(opCountdownSlider.value) / 100;
            pushToEngine(true);
            persistState();
        });
    }
    if (opSnowSlider) {
        opSnowSlider.addEventListener('input', () => {
            state.snowOpacity = Number(opSnowSlider.value) / 100;
            pushToEngine(true);
            persistState();
        });
    }
    if (opGoldSlider) {
        opGoldSlider.addEventListener('input', () => {
            state.goldDustOpacity = Number(opGoldSlider.value) / 100;
            pushToEngine(true);
            persistState();
        });
    }

    // WebMIDI Integration (Tension CC + Momentary Hold Pad + Energy/Overlay triggers)
    const midi = createMidiController({
        onStatusChange(status) {
            if (midiStatusEl) {
                if (!status.supported) {
                    midiStatusEl.textContent = '🎹 WebMIDI N/A';
                } else if (status.learningTarget) {
                    midiStatusEl.textContent = `🔴 Move MIDI control...`;
                    midiStatusEl.classList.add('learning');
                } else if (status.connected) {
                    midiStatusEl.textContent = `🎹 ${status.devices[0].slice(0, 18)}`;
                    midiStatusEl.classList.remove('learning');
                } else {
                    midiStatusEl.textContent = '🎹 MIDI Ready (0 dev)';
                    midiStatusEl.classList.remove('learning');
                }
            }
            if (midiLearnTensionBtn) {
                const b = status.bindings && status.bindings.tension_cc;
                midiLearnTensionBtn.classList.toggle('learning', status.learningTarget === 'tension_cc');
                midiLearnTensionBtn.textContent = status.learningTarget === 'tension_cc'
                    ? '🔴 Move Fader...'
                    : (b ? `🎹 Tension: ${midi.formatBinding(b)}` : '🎹 Learn Tension CC');
            }
            if (midiLearnHoldBtn) {
                const b = status.bindings && status.bindings.buildup_hold;
                midiLearnHoldBtn.classList.toggle('learning', status.learningTarget === 'buildup_hold');
                midiLearnHoldBtn.textContent = status.learningTarget === 'buildup_hold'
                    ? '🔴 Press Pad...'
                    : (b ? `🎹 Hold: ${midi.formatBinding(b)}` : '🎹 Learn Hold Pad');
            }
        },
        onAction(act) {
            if (act.type === 'tension_value') {
                if (act.autoDrop) {
                    triggerDropRelease(true);
                } else {
                    state.tension = act.value;
                    state.isHoldingBuildup = act.value > 0.02;
                    pushToEngine(true);
                    updateTensionUI();
                }
            } else if (act.type === 'buildup_hold') {
                if (act.active) beginBuildupHold();
                else releaseBuildupHold();
            } else if (act.type === 'drop_trigger') {
                triggerDropRelease(true);
            } else if (act.type === 'energy_warmup') {
                setEnergyTier('warmup', true);
            } else if (act.type === 'energy_peak') {
                setEnergyTier('peak', true);
            } else if (act.type === 'energy_midnight') {
                setEnergyTier('midnight', true);
            }
        }
    });
    midi.init();

    if (midiLearnTensionBtn) midiLearnTensionBtn.addEventListener('click', () => midi.startLearn('tension_cc'));
    if (midiLearnHoldBtn) midiLearnHoldBtn.addEventListener('click', () => midi.startLearn('buildup_hold'));
    if (midiClearBtn) midiClearBtn.addEventListener('click', () => midi.clearBindings());

    renderUI();

    return {
        applyRemoteState(payload) {
            if (!payload) return;
            Object.assign(state, payload);
            pushToEngine(false);
            renderUI();
        },
        applyRemoteDrop(payload) {
            if (payload) Object.assign(state, payload);
            triggerDropRelease(false);
        },
        applyRemoteMidnight(payload) {
            if (payload) Object.assign(state, payload);
            triggerMidnight(false);
        },
        setEnergyTier,
        triggerDropRelease,
        triggerMidnight,
        toggleOverlay(name) {
            if (name === 'countdown') state.countdownEnabled = !state.countdownEnabled;
            if (name === 'snow') state.snowEnabled = !state.snowEnabled;
            if (name === 'gold') state.goldDustEnabled = !state.goldDustEnabled;
            pushToEngine(true);
            persistState();
            renderUI();
        },
        getState: () => ({ ...state })
    };
}
