/**
 * Modular Philips Hue & DMX / SoundSwitch Independent Status, Toggle & Rescan Controller
 * Keeps Hue and DMX/SoundSwitch controls cleanly separated and synchronized across:
 *   - Active Scene Quick Bar (Live Performance Deck)
 *   - Top Telemetry Notch Lighting Strip
 *   - Venue & Stage Lighting Tab (#pane-lighting)
 *   - Studio Health & Telemetry Diagnostics Modal
 *   - Companion Bridge (:8080) & macOS Launcher App Console
 */

const BRIDGE_BASE = 'http://127.0.0.1:8080';

function setBtnSpinning(btn, spinning) {
    if (!btn) return;
    btn.classList.toggle('is-rescanning', !!spinning);
    btn.disabled = !!spinning;
}

export function initLightingRescanControls({
    getStageLinqClient,
    getHueState,
    toggleHue,
    dmxState,
    syncDmxControlsUI,
    onDmxStatusUpdated,
    onHueStatusUpdated,
    saveCurrentSceneParam,
    triggerVisualFlash,
    showToast
}) {
    let dmxBridgeStatus = {
        enabled: !!dmxState.enabled,
        connected: false,
        soundSwitchRunning: false,
        usbInterfaces: [],
        interfaceLabel: 'Art-Net UDP • Univ 1',
        protocol: dmxState.protocol || 'soundswitch',
        universe: dmxState.universe || 1,
        startChannel: dmxState.startChannel || 1,
        blackout: false,
        lastScanAt: null
    };

    const btnQuickDmxToggle = document.getElementById('btn-quick-dmx-toggle');
    const dmxPaneStatusBadge = document.getElementById('dmx-pane-status-badge');
    const selectDmxProtocol = document.getElementById('select-dmx-protocol');
    const selectDmxUniverse = document.getElementById('select-dmx-universe');
    const inputDmxStartCh = document.getElementById('input-dmx-start-ch');
    const dmxProfilePills = document.querySelectorAll('#dmx-profile-pills .mode-pill');
    const btnDmxBlinder = document.getElementById('btn-dmx-blinder');
    const btnHueRescan = document.getElementById('btn-hue-rescan');
    const btnDmxRescan = document.getElementById('btn-dmx-rescan');
    const btnNotchHueRescan = document.getElementById('btn-notch-hue-rescan');
    const btnNotchDmxRescan = document.getElementById('btn-notch-dmx-rescan');
    const notchHueBadge = document.getElementById('notch-hue-badge');
    const notchDmxBadge = document.getElementById('notch-dmx-badge');
    const btnDiagRescanHue = document.getElementById('btn-diag-rescan-hue');
    const btnDiagRescanDmx = document.getElementById('btn-diag-rescan-dmx');

    function getDmxBridgeStatus() {
        return {
            ...dmxBridgeStatus,
            enabled: !!dmxState.enabled,
            protocol: dmxState.protocol || dmxBridgeStatus.protocol || 'artnet',
            universe: dmxState.universe || dmxBridgeStatus.universe || 1,
            startChannel: dmxState.startChannel || dmxBridgeStatus.startChannel || 1
        };
    }

    function syncDmxQuickButtonsAndBadges() {
        const active = !!dmxState.enabled;
        const connected = !!dmxBridgeStatus.connected;

        if (btnQuickDmxToggle) {
            if (active) {
                btnQuickDmxToggle.textContent = '🎛️ DMX ON';
                btnQuickDmxToggle.style.background = 'rgba(187,136,255,0.24)';
                btnQuickDmxToggle.style.borderColor = '#bb88ff';
                btnQuickDmxToggle.style.color = '#e6ccff';
                btnQuickDmxToggle.title = 'DMX / SoundSwitch Output is ON — click to switch to Standby';
            } else {
                btnQuickDmxToggle.textContent = '🎛️ DMX';
                btnQuickDmxToggle.style.background = connected ? 'rgba(187,136,255,0.10)' : 'rgba(255,255,255,0.06)';
                btnQuickDmxToggle.style.borderColor = connected ? 'rgba(187,136,255,0.45)' : 'rgba(255,255,255,0.18)';
                btnQuickDmxToggle.style.color = connected ? '#d2b4ff' : 'rgba(255,255,255,0.55)';
                btnQuickDmxToggle.title = connected
                    ? `DMX / SoundSwitch Ready (${dmxBridgeStatus.interfaceLabel}) — click to enable`
                    : 'DMX / SoundSwitch is Standby — click to enable output';
            }
        }

        if (dmxPaneStatusBadge) {
            if (active) {
                dmxPaneStatusBadge.textContent = dmxBridgeStatus.soundSwitchRunning ? 'SOUNDSWITCH LIVE' : 'DMX LIVE';
                dmxPaneStatusBadge.style.color = '#00ff88';
                dmxPaneStatusBadge.style.borderColor = 'rgba(0,255,136,0.45)';
            } else if (connected) {
                dmxPaneStatusBadge.textContent = dmxBridgeStatus.soundSwitchRunning ? 'SOUNDSWITCH READY' : 'USB DMX READY';
                dmxPaneStatusBadge.style.color = '#bb88ff';
                dmxPaneStatusBadge.style.borderColor = 'rgba(187,136,255,0.45)';
            } else {
                dmxPaneStatusBadge.textContent = 'STANDBY';
                dmxPaneStatusBadge.style.color = '#ffaa00';
                dmxPaneStatusBadge.style.borderColor = 'rgba(255,170,0,0.4)';
            }
        }

        if (selectDmxProtocol && dmxState.protocol) {
            const exists = Array.from(selectDmxProtocol.options).some(o => o.value === dmxState.protocol);
            if (exists) selectDmxProtocol.value = dmxState.protocol;
        }
        if (selectDmxUniverse && dmxState.universe) {
            selectDmxUniverse.value = String(dmxState.universe);
        }
        if (inputDmxStartCh && dmxState.startChannel) {
            inputDmxStartCh.value = String(dmxState.startChannel);
        }
        if (dmxProfilePills && dmxProfilePills.length > 0) {
            dmxProfilePills.forEach(p => {
                p.classList.toggle('active', p.getAttribute('data-dmx-profile') === dmxState.profile);
            });
        }
    }

    function applyDmxBridgeStatus(status, { silent = false } = {}) {
        if (!status || typeof status !== 'object') return;
        dmxBridgeStatus = {
            ...dmxBridgeStatus,
            ...status
        };
        if (typeof status.enabled === 'boolean') {
            dmxState.enabled = status.enabled;
        }
        if (status.protocol) dmxState.protocol = status.protocol;
        if (status.universe) dmxState.universe = Number(status.universe) || 1;
        if (status.startChannel) dmxState.startChannel = Number(status.startChannel) || 1;
        if (status.profile) dmxState.profile = status.profile;

        if (typeof syncDmxControlsUI === 'function') syncDmxControlsUI();
        syncDmxQuickButtonsAndBadges();
        if (typeof onDmxStatusUpdated === 'function') onDmxStatusUpdated(getDmxBridgeStatus(), { silent });
    }

    async function setDmxEnabled(nextEnabled, { pushToBridge = true, notify = true } = {}) {
        dmxState.enabled = !!nextEnabled;
        if (typeof syncDmxControlsUI === 'function') syncDmxControlsUI();
        syncDmxQuickButtonsAndBadges();
        if (typeof saveCurrentSceneParam === 'function') {
            saveCurrentSceneParam('lighting', 'dmxEnabled', dmxState.enabled);
        }
        if (typeof onDmxStatusUpdated === 'function') {
            onDmxStatusUpdated(getDmxBridgeStatus(), { silent: true });
        }

        if (pushToBridge) {
            const client = typeof getStageLinqClient === 'function' ? getStageLinqClient() : null;
            if (client && typeof client.isConnected === 'function' && client.isConnected() && typeof client.setDmxEnabled === 'function') {
                client.setDmxEnabled(dmxState.enabled);
            } else {
                try {
                    const res = await fetch(`${BRIDGE_BASE}/api/lighting/dmx/${dmxState.enabled ? 'on' : 'off'}`, { method: 'POST' });
                    if (res.ok) {
                        const data = await res.json();
                        applyDmxBridgeStatus(data, { silent: true });
                    }
                } catch {}
            }
        }

        if (notify && typeof showToast === 'function') {
            showToast(dmxState.enabled
                ? `🎛️ DMX / SoundSwitch: ACTIVE (${dmxBridgeStatus.interfaceLabel})`
                : '🌑 DMX / SoundSwitch: STANDBY');
        }
    }

    async function rescanHue({ triggerBtn = null, notify = true } = {}) {
        const btns = [triggerBtn, btnHueRescan, btnNotchHueRescan, btnDiagRescanHue].filter(Boolean);
        btns.forEach(b => setBtnSpinning(b, true));
        if (notify && typeof showToast === 'function') {
            showToast('🔄 Rescanning Philips Hue Bridge & Rooms...');
        }

        let result = null;
        try {
            const res = await fetch(`${BRIDGE_BASE}/api/lighting/hue/rescan`, { method: 'POST' });
            if (res.ok) {
                result = await res.json();
                if (typeof onHueStatusUpdated === 'function') onHueStatusUpdated(result);
            }
        } catch {
            // Fallback to WS if HTTP fails
            const client = typeof getStageLinqClient === 'function' ? getStageLinqClient() : null;
            if (client && typeof client.rescanHue === 'function') {
                client.rescanHue();
            }
        } finally {
            setTimeout(() => btns.forEach(b => setBtnSpinning(b, false)), 350);
        }

        if (notify && typeof showToast === 'function') {
            if (result && result.paired) {
                const roomCount = Array.isArray(result.rooms) ? result.rooms.length : 0;
                showToast(`✅ Philips Hue synced (${result.bridgeIp || 'Bridge v2'} • ${roomCount} zones)`);
            } else if (result) {
                showToast('⚠️ Philips Hue Bridge not paired yet — click 🔗 BRIDGE to pair');
            } else {
                const hue = typeof getHueState === 'function' ? getHueState() : null;
                showToast(hue && hue.bridgeConnected
                    ? '🔄 Philips Hue rescan sent to Bridge'
                    : '⚠️ Start Decks Bridge (:8080) to rescan Philips Hue');
            }
        }
        return result;
    }

    async function rescanDmx({ triggerBtn = null, notify = true } = {}) {
        const btns = [triggerBtn, btnDmxRescan, btnNotchDmxRescan, btnDiagRescanDmx].filter(Boolean);
        btns.forEach(b => setBtnSpinning(b, true));
        if (notify && typeof showToast === 'function') {
            showToast('🔄 Rescanning DMX512 & SoundSwitch hardware...');
        }

        let result = null;
        try {
            const res = await fetch(`${BRIDGE_BASE}/api/lighting/dmx/rescan`, { method: 'POST' });
            if (res.ok) {
                result = await res.json();
                applyDmxBridgeStatus(result, { silent: false });
            }
        } catch {
            const client = typeof getStageLinqClient === 'function' ? getStageLinqClient() : null;
            if (client && typeof client.rescanDmx === 'function') {
                client.rescanDmx();
            }
        } finally {
            setTimeout(() => btns.forEach(b => setBtnSpinning(b, false)), 350);
        }

        if (notify && typeof showToast === 'function') {
            if (result && result.connected) {
                showToast(`✅ DMX / SoundSwitch detected: ${result.interfaceLabel}`);
            } else if (result) {
                showToast(`🎛️ DMX / SoundSwitch scanned (${result.interfaceLabel} — Standby)`);
            } else {
                showToast('⚠️ Start Decks Bridge (:8080) to rescan DMX / SoundSwitch');
            }
        }
        return result;
    }

    // Wire Quick DMX Toggle button in Active Scene Quick Bar
    if (btnQuickDmxToggle) {
        btnQuickDmxToggle.addEventListener('click', (e) => {
            e.stopPropagation();
            setDmxEnabled(!dmxState.enabled);
        });
    }

    // Wire Notch clickable status badges (Hue & DMX independent toggles) + Rescan buttons
    if (notchHueBadge) {
        notchHueBadge.style.cursor = 'pointer';
        notchHueBadge.title = 'Click to toggle Philips Hue ON/OFF';
        notchHueBadge.addEventListener('click', (e) => {
            e.stopPropagation();
            if (typeof toggleHue === 'function') toggleHue();
        });
    }
    if (notchDmxBadge) {
        notchDmxBadge.style.cursor = 'pointer';
        notchDmxBadge.title = 'Click to toggle DMX / SoundSwitch ON/OFF';
        notchDmxBadge.addEventListener('click', (e) => {
            e.stopPropagation();
            setDmxEnabled(!dmxState.enabled);
        });
    }
    if (btnNotchHueRescan) {
        btnNotchHueRescan.addEventListener('click', (e) => {
            e.stopPropagation();
            rescanHue({ triggerBtn: btnNotchHueRescan });
        });
    }
    if (btnNotchDmxRescan) {
        btnNotchDmxRescan.addEventListener('click', (e) => {
            e.stopPropagation();
            rescanDmx({ triggerBtn: btnNotchDmxRescan });
        });
    }

    // Wire Lighting Pane (#pane-lighting) dedicated Rescan buttons
    if (btnHueRescan) {
        btnHueRescan.addEventListener('click', () => rescanHue({ triggerBtn: btnHueRescan }));
    }
    if (btnDmxRescan) {
        btnDmxRescan.addEventListener('click', () => rescanDmx({ triggerBtn: btnDmxRescan }));
    }

    // Wire Studio Health Diagnostics Modal dedicated Rescan buttons
    if (btnDiagRescanHue) {
        btnDiagRescanHue.addEventListener('click', (e) => {
            e.stopPropagation();
            rescanHue({ triggerBtn: btnDiagRescanHue });
        });
    }
    if (btnDiagRescanDmx) {
        btnDiagRescanDmx.addEventListener('click', (e) => {
            e.stopPropagation();
            rescanDmx({ triggerBtn: btnDiagRescanDmx });
        });
    }

    // Wire actual DMX sub-drawer inputs in #lighting-content-dmx & sync to Bridge
    function pushDmxConfigToBridge(partial) {
        const client = typeof getStageLinqClient === 'function' ? getStageLinqClient() : null;
        if (client && typeof client.setDmxConfig === 'function') {
            client.setDmxConfig(partial);
        }
    }

    if (selectDmxProtocol) {
        selectDmxProtocol.addEventListener('change', (e) => {
            dmxState.protocol = e.target.value;
            if (typeof saveCurrentSceneParam === 'function') saveCurrentSceneParam('lighting', 'dmxProtocol', dmxState.protocol);
            pushDmxConfigToBridge({ protocol: dmxState.protocol });
            syncDmxQuickButtonsAndBadges();
        });
    }
    if (selectDmxUniverse) {
        selectDmxUniverse.addEventListener('change', (e) => {
            dmxState.universe = Math.max(1, Math.min(512, parseInt(e.target.value, 10) || 1));
            if (typeof saveCurrentSceneParam === 'function') saveCurrentSceneParam('lighting', 'dmxUniverse', dmxState.universe);
            pushDmxConfigToBridge({ universe: dmxState.universe });
            if (typeof onDmxStatusUpdated === 'function') onDmxStatusUpdated(getDmxBridgeStatus(), { silent: true });
        });
    }
    if (inputDmxStartCh) {
        inputDmxStartCh.addEventListener('change', (e) => {
            dmxState.startChannel = Math.max(1, Math.min(512, parseInt(e.target.value, 10) || 1));
            if (typeof saveCurrentSceneParam === 'function') saveCurrentSceneParam('lighting', 'dmxStartChannel', dmxState.startChannel);
            pushDmxConfigToBridge({ startChannel: dmxState.startChannel });
        });
    }
    if (dmxProfilePills && dmxProfilePills.length > 0) {
        dmxProfilePills.forEach((pill) => {
            pill.addEventListener('click', () => {
                const prof = pill.getAttribute('data-dmx-profile');
                if (!prof) return;
                dmxState.profile = prof;
                dmxProfilePills.forEach(p => p.classList.toggle('active', p === pill));
                if (typeof saveCurrentSceneParam === 'function') saveCurrentSceneParam('lighting', 'dmxProfile', prof);
                pushDmxConfigToBridge({ profile: prof });
            });
        });
    }
    if (btnDmxBlinder) {
        btnDmxBlinder.addEventListener('click', () => {
            if (typeof triggerVisualFlash === 'function') triggerVisualFlash();
            if (typeof showToast === 'function') showToast('☀️ DMX512 / SoundSwitch Blinder Flash Fired');
        });
    }

    syncDmxQuickButtonsAndBadges();

    return {
        rescanHue,
        rescanDmx,
        setDmxEnabled,
        applyDmxBridgeStatus,
        getDmxBridgeStatus,
        syncDmxQuickButtonsAndBadges
    };
}
