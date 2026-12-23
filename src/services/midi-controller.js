// =============================================================================
// WEBMIDI CONTROLLER SERVICE (src/services/midi-controller.js)
// Lightweight, resilient WebMIDI engine for DJ VFX Studio:
//   - Supports MIDI Learn for CC sliders/knobs (e.g. Drop / Build-Up Tension)
//     and Note On/Off or CC momentary pads (Hold Build-Up -> Release = Drop,
//     Energy-State Presets, and Transparent Alpha Overlay toggles).
//   - Persists bindings cleanly to localStorage (`dj_vfx_nye_midi_v1`).
//   - Gracefully handles browsers/environments without WebMIDI permissions.
// =============================================================================

const STORAGE_KEY = 'dj_vfx_nye_midi_v1';

export function createMidiController({ onAction, onStatusChange } = {}) {
    let midiAccess = null;
    let supported = typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
    let connectedDevices = [];
    let learningTarget = null; // e.g. 'tension_cc' | 'buildup_hold' | 'drop_trigger'
    let bindings = loadBindings();
    let lastTensionVal = 0.0;

    function loadBindings() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) return JSON.parse(raw);
        } catch (_) { /* ignore storage errors */ }
        return {};
    }

    function saveBindings() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(bindings));
        } catch (_) { /* ignore */ }
    }

    function notifyStatus() {
        if (typeof onStatusChange === 'function') {
            onStatusChange({
                supported,
                connected: connectedDevices.length > 0,
                devices: [...connectedDevices],
                learningTarget,
                bindings: { ...bindings }
            });
        }
    }

    function formatBinding(b) {
        if (!b) return 'Unbound';
        const ch = (b.channel || 0) + 1;
        if (b.kind === 'cc') return `CH${ch} CC${b.number}`;
        return `CH${ch} Note ${b.number}`;
    }

    function handleMidiMessage(event) {
        const data = event.data;
        if (!data || data.length < 2) return;
        const status = data[0];
        const cmd = status & 0xf0;
        const channel = status & 0x0f;
        const num = data[1];
        const val = data.length > 2 ? data[2] : 0;

        let kind = null;
        let isNoteOn = false;
        let isNoteOff = false;
        if (cmd === 0xb0) {
            kind = 'cc';
        } else if (cmd === 0x90 && val > 0) {
            kind = 'note';
            isNoteOn = true;
        } else if (cmd === 0x80 || (cmd === 0x90 && val === 0)) {
            kind = 'note';
            isNoteOff = true;
        } else {
            return;
        }

        // Active MIDI Learn capture
        if (learningTarget) {
            if (kind === 'cc' || isNoteOn) {
                bindings[learningTarget] = { kind, channel, number: num };
                saveBindings();
                const learned = learningTarget;
                learningTarget = null;
                notifyStatus();
                if (typeof onAction === 'function') {
                    onAction({ type: 'midi_learned', target: learned, label: formatBinding(bindings[learned]) });
                }
            }
            return;
        }

        // Dispatch matched bindings
        for (const [target, b] of Object.entries(bindings)) {
            if (!b || b.kind !== kind || b.channel !== channel || b.number !== num) continue;

            if (target === 'tension_cc' && kind === 'cc') {
                const norm = val / 127;
                // Auto-fire Drop Release if fader/knob snaps down cleanly from a snare roll build-up!
                const shouldDrop = (lastTensionVal > 0.38 && norm <= 0.04);
                lastTensionVal = norm;
                if (typeof onAction === 'function') {
                    onAction({ type: 'tension_value', value: norm, autoDrop: shouldDrop });
                }
            } else if (target === 'buildup_hold') {
                const active = kind === 'note' ? isNoteOn : (val >= 64);
                if (kind === 'note' && !isNoteOn && !isNoteOff) continue;
                if (typeof onAction === 'function') {
                    onAction({ type: 'buildup_hold', active });
                }
            } else if (isNoteOn || (kind === 'cc' && val >= 64)) {
                if (typeof onAction === 'function') {
                    onAction({ type: target });
                }
            }
        }
    }

    function refreshInputs() {
        if (!midiAccess) return;
        connectedDevices = [];
        for (const input of midiAccess.inputs.values()) {
            if (input.state === 'connected') {
                connectedDevices.push(input.name || 'MIDI Device');
                input.onmidimessage = handleMidiMessage;
            }
        }
        notifyStatus();
    }

    async function init() {
        if (!supported) {
            notifyStatus();
            return false;
        }
        try {
            midiAccess = await navigator.requestMIDIAccess({ sysex: false });
            midiAccess.onstatechange = refreshInputs;
            refreshInputs();
            return true;
        } catch (err) {
            supported = false;
            notifyStatus();
            return false;
        }
    }

    function startLearn(target) {
        learningTarget = (learningTarget === target) ? null : target;
        notifyStatus();
    }

    function clearBindings() {
        bindings = {};
        learningTarget = null;
        saveBindings();
        notifyStatus();
    }

    return {
        init,
        startLearn,
        clearBindings,
        formatBinding,
        getBindings: () => ({ ...bindings }),
        getStatus: () => ({
            supported,
            connected: connectedDevices.length > 0,
            devices: [...connectedDevices],
            learningTarget
        })
    };
}
