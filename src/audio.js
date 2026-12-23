/**
 * High-Performance Calibrated Audio Engine & Transient Bass Beat Detector for DJ-VFX
 * Supports Live Deck Audio Interfaces, USB Mixers, Line-In, Microphones & Virtual Cables
 */
export async function setupAudio(onDeviceListChange) {
    let audioCtx = null;
    let analyser = null;
    let analyserL = null;
    let analyserR = null;
    let currentStream = null;
    let currentSource = null;
    let currentSplitter = null;
    let currentMerger = null;
    let currentDrainNode = null;
    let currentDeviceId = 'default';
    let currentDeviceLabel = 'Default Audio Input';

    let isConnected = false;
    let awaitingGesture = false;
    let pendingResumeDeviceId = null;
    let suspendedSinceMs = 0;

    function teardownActiveStream() {
        if (currentStream) {
            try {
                currentStream.getTracks().forEach(track => {
                    track.onended = null;
                    track.onmute = null;
                    track.onunmute = null;
                    track.stop();
                });
            } catch (e) {}
            currentStream = null;
        }
        if (currentSource) {
            try { currentSource.disconnect(); } catch (e) {}
            currentSource = null;
        }
        if (currentSplitter) {
            try { currentSplitter.disconnect(); } catch (e) {}
            currentSplitter = null;
        }
        if (currentMerger) {
            try { currentMerger.disconnect(); } catch (e) {}
            currentMerger = null;
        }
        if (analyserL) {
            try { analyserL.disconnect(); } catch (e) {}
        }
        if (analyserR) {
            try { analyserR.disconnect(); } catch (e) {}
        }
    }

    async function tryResumeAudioContext(timeoutMs = 150) {
        if (!audioCtx) return false;
        if (audioCtx.state === 'running') return true;
        try {
            await Promise.race([
                audioCtx.resume().catch(() => {}),
                new Promise(resolve => setTimeout(resolve, timeoutMs))
            ]);
        } catch (e) {}
        return audioCtx.state === 'running';
    }

    // Calibrated baseline parameters for smooth, impactful response
    let gainMultiplier = 1.0;
    let bassSensitivity = 1.0;
    let beatThreshold = 1.30;
    let decayRate = 0.91; // Smooth gradual decay

    // Calibrated Line-In Trim (in dB) to align with external mixers, OBS faders & BUTT gains
    let lineInTrimDb = -3.0; // Defaults to -3.0 dB to align with standard broadcast line-in & OBS faders
    try {
        const savedTrim = localStorage.getItem('dj_vfx_linein_trim_db');
        if (savedTrim !== null) {
            lineInTrimDb = parseFloat(savedTrim) || -3.0;
        }
    } catch (e) {}

    function initAudioContext() {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            analyser = audioCtx.createAnalyser();
            analyser.fftSize = 512;
            analyser.smoothingTimeConstant = 0.86;

            analyserL = audioCtx.createAnalyser();
            analyserL.fftSize = 512;
            analyserL.smoothingTimeConstant = 0.86;

            analyserR = audioCtx.createAnalyser();
            analyserR.fftSize = 512;
            analyserR.smoothingTimeConstant = 0.86;

            // Persistent background keep-alive node to prevent OS/Browser background suspension
            try {
                const keepAliveOsc = audioCtx.createOscillator();
                const keepAliveGain = audioCtx.createGain();
                keepAliveGain.gain.value = 0.000001; // virtually silent
                keepAliveOsc.connect(keepAliveGain);
                keepAliveGain.connect(audioCtx.destination);
                keepAliveOsc.start();
            } catch (e) {
                // Ignore if background oscillator restricted
            }

            // Unconditional auto-resume listeners on focus, pageshow, visibility, pointerdown, keydown & click
            const autoResume = () => {
                if (!audioCtx) return;
                if (audioCtx.state === 'suspended' || audioCtx.state === 'interrupted') {
                    audioCtx.resume().then(() => {
                        if (audioCtx && audioCtx.state === 'running') {
                            suspendedSinceMs = 0;
                            if (awaitingGesture && pendingResumeDeviceId && !isConnecting) {
                                const target = pendingResumeDeviceId;
                                awaitingGesture = false;
                                connectDevice(target);
                            }
                        }
                    }).catch(() => {});
                } else if (audioCtx.state === 'running') {
                    suspendedSinceMs = 0;
                    if (awaitingGesture && pendingResumeDeviceId && !isConnecting) {
                        const target = pendingResumeDeviceId;
                        awaitingGesture = false;
                        connectDevice(target);
                    }
                }
            };

            audioCtx.onstatechange = () => {
                if (!audioCtx) return;
                if (audioCtx.state === 'running') {
                    suspendedSinceMs = 0;
                    if (awaitingGesture && pendingResumeDeviceId && !isConnecting) {
                        const target = pendingResumeDeviceId;
                        awaitingGesture = false;
                        connectDevice(target);
                    }
                } else if (audioCtx.state === 'suspended' || audioCtx.state === 'interrupted') {
                    if (!suspendedSinceMs) suspendedSinceMs = performance.now();
                    audioCtx.resume().catch(() => {});
                }
            };

            window.addEventListener('focus', autoResume);
            window.addEventListener('pageshow', autoResume);
            document.addEventListener('visibilitychange', autoResume);
            window.addEventListener('pointerdown', autoResume, { passive: true });
            window.addEventListener('keydown', autoResume, { passive: true });
            window.addEventListener('click', autoResume, { passive: true });

            // Active keep-alive + Chromium AudioFIFO leak guard watchdog (every 1.5s):
            // NEVER leave a live MediaStream attached to a suspended AudioContext (prevents 6-9GB AudioFIFO leak!)
            setInterval(() => {
                if (!audioCtx) return;
                if (audioCtx.state === 'running') {
                    suspendedSinceMs = 0;
                    if (awaitingGesture && pendingResumeDeviceId && !isConnecting) {
                        const target = pendingResumeDeviceId;
                        awaitingGesture = false;
                        connectDevice(target);
                    }
                    return;
                }
                audioCtx.resume().catch(() => {});
                if (currentStream) {
                    const now = performance.now();
                    if (!suspendedSinceMs) suspendedSinceMs = now;
                    if (now - suspendedSinceMs >= 2500) {
                        console.warn('[Audio Engine] 🛡️ AudioContext stayed suspended >2.5s — pausing live MediaStream to prevent Chromium AudioFIFO RAM leak until resumed.');
                        pendingResumeDeviceId = currentDeviceId || 'default';
                        awaitingGesture = true;
                        isConnected = false;
                        teardownActiveStream();
                    }
                }
            }, 1500);
        }
    }

    initAudioContext();

    async function getAudioDevices() {
        try {
            if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
                return [];
            }
            const devices = await navigator.mediaDevices.enumerateDevices();
            return devices.filter(d => d.kind === 'audioinput');
        } catch (err) {
            console.warn('[Audio Engine] Could not enumerate devices:', err);
            return [];
        }
    }

    let isConnecting = false;

    async function connectDevice(deviceId = 'default') {
        if (isConnecting) return { success: false, error: 'Connection in progress' };
        isConnecting = true;
        initAudioContext();

        // Disconnect existing stream if any
        teardownActiveStream();

        if (deviceId === 'deck-live') {
            isConnecting = false;
            isConnected = false;
            currentDeviceId = 'deck-live';
            currentDeviceLabel = 'StageLinQ Telemetry (Hardware Direct)';
            console.log('[Audio Engine] 🎛️ Switched to StageLinQ Telemetry (Microphone/Line-In Disconnected)');
            return { success: true };
        }

        let stream = null;
        let lastError = null;

        // Constraint Attempt 1: Exact Device ID
        if (deviceId && deviceId !== 'default') {
            try {
                stream = await navigator.mediaDevices.getUserMedia({
                    audio: {
                        deviceId: { exact: deviceId },
                        echoCancellation: false,
                        noiseSuppression: false,
                        autoGainControl: false,
                        channelCount: { ideal: 2 }
                    },
                    video: false
                });
            } catch (err1) {
                console.warn(`[Audio Engine] Exact constraint failed for [${deviceId}], trying ideal:`, err1.message);
                lastError = err1;
            }
        }

        // Constraint Attempt 2: Ideal Device ID
        if (!stream && deviceId && deviceId !== 'default') {
            try {
                stream = await navigator.mediaDevices.getUserMedia({
                    audio: {
                        deviceId: { ideal: deviceId },
                        echoCancellation: false,
                        noiseSuppression: false,
                        autoGainControl: false
                    },
                    video: false
                });
            } catch (err2) {
                console.warn(`[Audio Engine] Ideal constraint failed for [${deviceId}], trying default:`, err2.message);
                lastError = err2;
            }
        }

        // Constraint Attempt 3: General System Default Input
        if (!stream) {
            try {
                stream = await navigator.mediaDevices.getUserMedia({
                    audio: {
                        echoCancellation: false,
                        noiseSuppression: false,
                        autoGainControl: false
                    },
                    video: false
                });
            } catch (err3) {
                lastError = err3;
            }
        }

        isConnecting = false;

        if (!stream) {
            console.warn(`[Audio Engine] Audio connect failed for [${deviceId}]:`, lastError);
            isConnected = false;
            return { success: false, error: lastError ? lastError.message : 'Unknown audio error' };
        }

        try {
            const audioTrack = stream.getAudioTracks()[0];
            const trackSettings = (audioTrack && typeof audioTrack.getSettings === 'function') ? audioTrack.getSettings() : null;
            currentDeviceId = (trackSettings && trackSettings.deviceId) ? trackSettings.deviceId : deviceId;
            currentDeviceLabel = audioTrack?.label || (deviceId === 'default' ? 'Default Audio Input' : 'Deck Audio Line-In');

            // CRITICAL CHROMIUM MEMORY GUARD:
            // Attempt a fast non-blocking AudioContext resume BEFORE creating MediaStreamAudioSourceNode.
            // If Chrome Autoplay Policy keeps AudioContext suspended (no user click yet), immediately stop
            // the stream tracks so Chromium's AudioFIFO NEVER buffers gigabytes of undrained PCM in RAM,
            // and auto-attach seamlessly on the very first click/keypress!
            const isCtxRunning = await tryResumeAudioContext(150);
            if (!isCtxRunning) {
                try {
                    stream.getTracks().forEach(t => {
                        t.onended = null;
                        t.onmute = null;
                        t.stop();
                    });
                } catch (e) {}
                currentStream = null;
                pendingResumeDeviceId = currentDeviceId;
                awaitingGesture = true;
                isConnected = false;
                console.log(`[Audio Engine] ⏸️ AudioContext suspended by browser autoplay policy — deferring live "${currentDeviceLabel}" capture until first click (0 MB AudioFIFO leak).`);
                if (onDeviceListChange) {
                    const devs = await getAudioDevices();
                    onDeviceListChange(devs, currentDeviceId);
                }
                return { success: true, awaitingGesture: true, label: currentDeviceLabel };
            }

            awaitingGesture = false;
            pendingResumeDeviceId = null;
            suspendedSinceMs = 0;
            currentStream = stream;

            if (audioTrack) {
                audioTrack.onended = () => {
                    console.warn('[Audio Engine] Track ended, auto-reconnecting...');
                    setTimeout(() => connectDevice(currentDeviceId), 600);
                };
                audioTrack.onmute = () => {
                    console.warn('[Audio Engine] Track muted by OS, attempting resume...');
                    setTimeout(() => {
                        if (audioCtx && (audioCtx.state === 'suspended' || audioCtx.state === 'interrupted')) {
                            audioCtx.resume().catch(() => {});
                        }
                    }, 300);
                };
            }

            currentSource = audioCtx.createMediaStreamSource(stream);

            // True Stereo Discrete Routing for Multi-Channel Interfaces (e.g. Behringer UMC404HD):
            // Splits physical channels so Channel 1 (Left) and Channel 2 (Right) are independently measured,
            // completely ignoring unconnected floating Channels 3 & 4.
            const chCount = Math.max(2, currentSource.channelCount || 2);
            currentSplitter = audioCtx.createChannelSplitter(chCount);
            currentSource.connect(currentSplitter);

            if (analyserL && analyserR) {
                currentSplitter.connect(analyserL, 0);
                currentSplitter.connect(analyserR, Math.min(1, chCount - 1));
            }

            currentMerger = audioCtx.createChannelMerger(2);
            currentSplitter.connect(currentMerger, 0, 0);
            currentSplitter.connect(currentMerger, Math.min(1, chCount - 1), 1);
            currentMerger.connect(analyser);

            // Inaudible drain node connected to destination: ensures hardware DAC/clock pulls and drains
            // incoming MediaStream PCM audio packets from CoreAudio, preventing Chromium's internal
            // AudioFIFO from accumulating gigabytes of uncompressed audio in native RAM.
            // NOTE: Gain must be non-zero (0.000001 = -120 dB) because Chromium's WebAudio engine
            // applies a silence-propagation optimization when gain == 0.0 that completely skips Pull() calls!
            if (!currentDrainNode) {
                currentDrainNode = audioCtx.createGain();
                currentDrainNode.gain.value = 0.000001;
                currentDrainNode.connect(audioCtx.destination);
            }
            try { currentSource.disconnect(currentDrainNode); } catch (e) {}
            currentSource.connect(currentDrainNode);
            try { analyser.disconnect(currentDrainNode); } catch (e) {}
            analyser.connect(currentDrainNode);
            if (analyserL) {
                try { analyserL.disconnect(currentDrainNode); } catch (e) {}
                analyserL.connect(currentDrainNode);
            }
            if (analyserR) {
                try { analyserR.disconnect(currentDrainNode); } catch (e) {}
                analyserR.connect(currentDrainNode);
            }

            isConnected = true;
            console.log(`[Audio Engine] 🎧 Connected live audio input: "${currentDeviceLabel}" (id: ${currentDeviceId})`);

            if (onDeviceListChange) {
                const devs = await getAudioDevices();
                onDeviceListChange(devs, currentDeviceId);
            }

            return { success: true, label: currentDeviceLabel };
        } catch (err) {
            console.warn(`[Audio Engine] Setup source node failed:`, err);
            isConnected = false;
            return { success: false, error: err.message };
        }
    }

    async function connectDisplayAudio() {
        if (isConnecting) return { success: false, error: 'Connection in progress' };
        isConnecting = true;
        initAudioContext();

        // Disconnect existing stream if any
        if (currentStream) {
            try {
                currentStream.getTracks().forEach(track => {
                    track.onended = null;
                    track.onmute = null;
                    track.onunmute = null;
                    track.stop();
                });
            } catch (e) {}
            currentStream = null;
        }
        if (currentSource) {
            try { currentSource.disconnect(); } catch (e) {}
            currentSource = null;
        }

        let stream = null;
        try {
            stream = await navigator.mediaDevices.getDisplayMedia({
                audio: {
                    echoCancellation: false,
                    noiseSuppression: false,
                    autoGainControl: false,
                    channelCount: 2,
                    suppressLocalAudioPlayback: false
                },
                video: {
                    width: { max: 1 },
                    height: { max: 1 },
                    frameRate: { max: 1 }
                },
                systemAudio: 'include',
                surfaceSwitching: 'include',
                selfBrowserSurface: 'exclude'
            });
        } catch (err) {
            isConnecting = false;
            console.warn('[Audio Engine] System/Tab audio capture cancelled or failed:', err);
            return { success: false, error: err.message };
        }

        isConnecting = false;

        const audioTracks = stream.getAudioTracks();
        if (!audioTracks || audioTracks.length === 0) {
            stream.getTracks().forEach(t => t.stop());
            return {
                success: false,
                error: 'No audio track received. In the screen/tab capture dialog, select "Entire Screen" and ensure "Also share system audio" is checked at the bottom left.'
            };
        }

        // CRITICAL FIX FOR CHROMIUM/MACOS:
        // Do NOT call `stop()` on video tracks! Calling stop() on the video track terminates the entire
        // display capture session in Chrome, which immediately closes the audio track and fires onended.
        // Instead, simply disable the video track so zero video rendering occurs.
        stream.getVideoTracks().forEach(t => {
            t.enabled = false;
        });

        try {
            currentStream = stream;
            currentDeviceId = 'system-tab-audio';
            const audioTrack = audioTracks[0];
            currentDeviceLabel = audioTrack.label || '🖥️ System / Tab Audio Stream';

            // Create an audio-only MediaStream for Web Audio Source
            const audioOnlyStream = new MediaStream([audioTrack]);

            audioTrack.onended = () => {
                console.warn('[Audio Engine] System/Tab stream ended. Switching back to default...');
                try {
                    stream.getTracks().forEach(t => t.stop());
                } catch (e) {}
                if (currentDeviceId === 'system-tab-audio') {
                    connectDevice('default');
                }
            };

            audioTrack.onmute = () => {
                console.warn('[Audio Engine] System audio track muted by OS');
            };

            audioTrack.onunmute = () => {
                console.log('[Audio Engine] System audio track unmuted');
                if (audioCtx && (audioCtx.state === 'suspended' || audioCtx.state === 'interrupted')) {
                    audioCtx.resume();
                }
            };

            currentSource = audioCtx.createMediaStreamSource(audioOnlyStream);

            const chCount = Math.max(2, currentSource.channelCount || 2);
            currentSplitter = audioCtx.createChannelSplitter(chCount);
            currentSource.connect(currentSplitter);

            if (analyserL && analyserR) {
                currentSplitter.connect(analyserL, 0);
                currentSplitter.connect(analyserR, Math.min(1, chCount - 1));
            }

            currentMerger = audioCtx.createChannelMerger(2);
            currentSplitter.connect(currentMerger, 0, 0);
            currentSplitter.connect(currentMerger, Math.min(1, chCount - 1), 1);
            currentMerger.connect(analyser);

            if (!currentDrainNode) {
                currentDrainNode = audioCtx.createGain();
                currentDrainNode.gain.value = 0.000001;
                currentDrainNode.connect(audioCtx.destination);
            }
            try { currentSource.disconnect(currentDrainNode); } catch (e) {}
            currentSource.connect(currentDrainNode);
            try { analyser.disconnect(currentDrainNode); } catch (e) {}
            analyser.connect(currentDrainNode);
            if (analyserL) {
                try { analyserL.disconnect(currentDrainNode); } catch (e) {}
                analyserL.connect(currentDrainNode);
            }
            if (analyserR) {
                try { analyserR.disconnect(currentDrainNode); } catch (e) {}
                analyserR.connect(currentDrainNode);
            }

            if (audioCtx.state === 'suspended' || audioCtx.state === 'interrupted') {
                await audioCtx.resume();
            }

            isConnected = true;
            console.log(`[Audio Engine] 🖥️ Connected live System/Tab audio: "${currentDeviceLabel}"`);

            if (onDeviceListChange) {
                const devs = await getAudioDevices();
                onDeviceListChange(devs, currentDeviceId);
            }

            return { success: true, label: currentDeviceLabel };
        } catch (err) {
            console.warn('[Audio Engine] Setup system audio source failed:', err);
            isConnected = false;
            return { success: false, error: err.message };
        }
    }

    // Auto-attempt initial connection
    await connectDevice('default');

    // Listen for device plug/unplug events (e.g. DJ deck USB connected)
    if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
        navigator.mediaDevices.addEventListener('devicechange', async () => {
            const devs = await getAudioDevices();
            if (onDeviceListChange) onDeviceListChange(devs, currentDeviceId);
            // If current device was disconnected or reconnecting, ensure stream is active
            if (currentDeviceId && currentDeviceId !== 'default' && currentDeviceId !== 'system-tab-audio') {
                const stillExists = devs.some(d => d.deviceId === currentDeviceId);
                if (stillExists && (!isConnected || !currentStream || currentStream.getAudioTracks().some(t => t.readyState === 'ended'))) {
                    console.log(`[Audio Engine] Auto-reconnecting active device [${currentDeviceId}]...`);
                    connectDevice(currentDeviceId);
                }
            }
        });
    }

    const dataArray = new Uint8Array(analyser ? analyser.frequencyBinCount : 256);
    const timeDomainBuffer = new Float32Array(analyser ? analyser.fftSize : 512);
    const timeDomainBufferL = new Float32Array(512);
    const timeDomainBufferR = new Float32Array(512);

    // Dynamic Transient Detection State
    const historyLength = 24;
    const bassEnergyHistory = new Float32Array(historyLength);
    let historyIndex = 0;
    let transientImpulse = 0.0;
    let smoothedBass = 0.0;
    let smoothedMid = 0.0;
    let smoothedTreble = 0.0;
    let lastHitTime = 0;

    // Line-In VU & Loudness Metering State
    let peakHoldDb = -60.0;
    let peakHoldTime = 0;
    let smoothedRms = 0.0;

    // Synthetic generator state for standby mode
    let synthBassLevel = 0.0;
    let synthImpulseLevel = 0.0;
    let lastSynthBeat = 0;

    return {
        isConnected: () => isConnected,
        isAwaitingGesture: () => awaitingGesture,
        getAudioContext: () => audioCtx,
        getCurrentDevice: () => ({ id: currentDeviceId, label: currentDeviceLabel }),
        getDevices: getAudioDevices,
        switchDevice: connectDevice,
        captureSystemAudio: connectDisplayAudio,
        resume: async () => {
            const running = await tryResumeAudioContext(150);
            if (running && awaitingGesture && pendingResumeDeviceId && !isConnecting) {
                const target = pendingResumeDeviceId;
                awaitingGesture = false;
                await connectDevice(target);
            }
        },

        // Calibration Control Setters
        setGain: (val) => { gainMultiplier = Math.max(0.1, Math.min(4.0, Number(val))); },
        setBassSensitivity: (val) => { bassSensitivity = Math.max(0.1, Math.min(4.0, Number(val))); },
        setBeatThreshold: (val) => { beatThreshold = Math.max(1.05, Math.min(2.5, Number(val))); },
        setLineInTrim: (db) => { lineInTrimDb = Math.max(-24.0, Math.min(12.0, Number(db))); },
        getLineInTrim: () => lineInTrimDb,

        getAudioData: () => {
            const now = performance.now();

            if (isConnected && analyser) {
                analyser.getByteFrequencyData(dataArray);

                // 1. Kick & Bass Punch Frequency Band (bins 1 to 8: ~40Hz - 350Hz)
                let bassSum = 0;
                const bassBins = 8;
                for (let i = 1; i <= bassBins; i++) {
                    bassSum += dataArray[i];
                }
                const rawBass = Math.min(1.0, (bassSum / bassBins / 255) * gainMultiplier * bassSensitivity);

                // 2. Mid Range Band (bins 9 to 40: ~390Hz - 1.8kHz)
                let midSum = 0;
                const midBins = 32;
                for (let i = 9; i <= 40; i++) {
                    midSum += dataArray[i];
                }
                const rawMid = Math.min(1.0, (midSum / midBins / 255) * gainMultiplier);

                // 3. Treble Range Band (bins 41 to 100: ~1.8kHz - 4.5kHz)
                let trebleSum = 0;
                const trebleBins = 60;
                for (let i = 41; i <= 100; i++) {
                    trebleSum += dataArray[i];
                }
                const rawTreble = Math.min(1.0, (trebleSum / trebleBins / 255) * gainMultiplier);

                // 4. Dynamic Transient / Kick Drum Onset Detection (Adaptive Dynamic Energy Floor)
                let avgEnergy = 0;
                for (let i = 0; i < historyLength; i++) {
                    avgEnergy += bassEnergyHistory[i];
                }
                avgEnergy /= historyLength;

                bassEnergyHistory[historyIndex] = rawBass;
                historyIndex = (historyIndex + 1) % historyLength;

                let isOnset = false;
                const minTimeBetweenHitsMs = 200; // Minimum 200ms spacing between kick hits (up to 300 BPM)
                const dynamicFloor = Math.max(0.06, avgEnergy * 0.25);
                // Detect kick drum hit: raw bass rises above energy floor and surges above average or smoothed level
                const isEnergySurge = rawBass > (avgEnergy * 1.10) || ((rawBass - smoothedBass) > 0.025);
                if (rawBass > dynamicFloor && isEnergySurge && (now - lastHitTime) > minTimeBetweenHitsMs) {
                    isOnset = true;
                    transientImpulse = 1.0;
                    lastHitTime = now;
                } else {
                    transientImpulse *= decayRate;
                }

                // Smooth frequency channels with inertia to eliminate nervous jitter
                smoothedBass = smoothedBass * 0.82 + rawBass * 0.18;
                smoothedMid = smoothedMid * 0.84 + rawMid * 0.16;
                smoothedTreble = smoothedTreble * 0.86 + rawTreble * 0.14;

                const combinedBassImpact = Math.min(1.0, smoothedBass * 0.7 + transientImpulse * 0.35);

                // 5. High-Precision Discrete Stereo Time-Domain VU & Loudness Analysis (True Peak dBFS & LUFS)
                let peakL = 0.0;
                let peakR = 0.0;
                let sumSquaresL = 0.0;
                let sumSquaresR = 0.0;
                const bufLen = timeDomainBufferL ? timeDomainBufferL.length : 512;

                try {
                    if (analyserL && analyserR && timeDomainBufferL && timeDomainBufferR) {
                        analyserL.getFloatTimeDomainData(timeDomainBufferL);
                        analyserR.getFloatTimeDomainData(timeDomainBufferR);

                        for (let i = 0; i < bufLen; i++) {
                            const sL = Math.abs(timeDomainBufferL[i]);
                            const sR = Math.abs(timeDomainBufferR[i]);
                            if (sL > peakL) peakL = sL;
                            if (sR > peakR) peakR = sR;
                            sumSquaresL += sL * sL;
                            sumSquaresR += sR * sR;
                        }
                    } else if (analyser && timeDomainBuffer) {
                        analyser.getFloatTimeDomainData(timeDomainBuffer);
                        for (let i = 0; i < bufLen; i++) {
                            const s = Math.abs(timeDomainBuffer[i]);
                            if (s > peakL) peakL = s;
                            sumSquaresL += s * s;
                        }
                        peakR = peakL;
                        sumSquaresR = sumSquaresL;
                    }
                } catch (e) {
                    peakL = Math.max(rawBass, rawMid, rawTreble);
                    peakR = peakL;
                    sumSquaresL = peakL * peakL * bufLen;
                    sumSquaresR = sumSquaresL;
                }

                // True Stereo Peak: max(Left, Right) - identical to OBS and BUTT ballistics!
                // Eliminates mono summing doubling error that caused premature clipping.
                const instantPeak = Math.max(peakL, peakR);
                const rms = Math.sqrt(Math.max(sumSquaresL, sumSquaresR) / bufLen);

                // Calibrated Line-In Trim: scales level to align with OBS fader (-2.9dB) & BUTT input gain
                const trimLinear = Math.pow(10, lineInTrimDb / 20);
                const calibratedPeak = instantPeak * trimLinear;
                const calibratedRms = rms * trimLinear;
                smoothedRms = smoothedRms * 0.85 + calibratedRms * 0.15;

                // Calibrated hardware dBFS line-in level
                const peakDb = calibratedPeak > 0.0001 ? Math.max(-60, 20 * Math.log10(calibratedPeak)) : -60;
                // ITU-R BS.1770 / EBU R128 K-weighting approximation (-0.691 offset from RMS)
                const lufs = smoothedRms > 0.0001 ? Math.max(-60, 10 * Math.log10(smoothedRms * smoothedRms) - 0.691) : -60;

                // Peak Hold needle logic
                if (peakDb > peakHoldDb) {
                    peakHoldDb = peakDb;
                    peakHoldTime = now;
                } else if (now - peakHoldTime > 1200) {
                    // Smooth decay after 1.2s
                    peakHoldDb = Math.max(peakDb, peakHoldDb - 0.4);
                }

                const isClipping = calibratedPeak >= 0.99 || peakDb >= -0.05;
                const headroomDb = Math.max(0, -peakDb);

                // Logarithmic VU meter percentage for -48dB to 0dB range
                const vuPercent = Math.max(0, Math.min(100, ((peakDb + 48) / 48) * 100));
                const vuRmsPercent = Math.max(0, Math.min(100, ((lufs + 48) / 48) * 100));
                const vuPeakHoldPercent = Math.max(0, Math.min(100, ((peakHoldDb + 48) / 48) * 100));

                return {
                    dataArray,
                    bass: rawBass,
                    smoothedBass,
                    bassImpact: combinedBassImpact,
                    transientImpulse,
                    mid: rawMid,
                    smoothedMid,
                    treble: rawTreble,
                    smoothedTreble,
                    overall: (smoothedBass * 0.5 + smoothedMid * 0.3 + smoothedTreble * 0.2),
                    isOnset,

                    // VU Meter Telemetry
                    peakDb: Number(peakDb.toFixed(1)),
                    peakHoldDb: Number(peakHoldDb.toFixed(1)),
                    lufs: Number(lufs.toFixed(1)),
                    headroomDb: Number(headroomDb.toFixed(1)),
                    vuPercent: Number(vuPercent.toFixed(1)),
                    vuRmsPercent: Number(vuRmsPercent.toFixed(1)),
                    vuPeakHoldPercent: Number(vuPeakHoldPercent.toFixed(1)),
                    isClipping
                };
            }

            // Standby synthetic mode: Generate animated frequency bins & beat pulses
            const beatIntervalMs = (60.0 / 126.0) * 1000;
            if (now - lastSynthBeat > beatIntervalMs) {
                synthBassLevel = 0.85;
                synthImpulseLevel = 0.9;
                lastSynthBeat = now;
            } else {
                synthBassLevel *= 0.92;
                synthImpulseLevel *= 0.88;
            }

            const t = now * 0.001;
            const synthMid = Math.max(0, Math.sin(t * 1.5) * 0.4 + 0.15);
            const synthTreble = Math.max(0, Math.cos(t * 2.2) * 0.25 + 0.12);

            const simPeakDb = -11.4 + Math.sin(t * 3.0) * 2.5;
            const simLufs = -14.8 + Math.sin(t * 2.0) * 1.2;
            const simVuPercent = Math.max(0, Math.min(100, ((simPeakDb + 48) / 48) * 100));

            // Generate active dynamic frequency bins for 3D LED Wall & Circular Mandala
            const synthDataArray = new Uint8Array(256);
            for (let i = 0; i < 64; i++) {
                const freqNorm = i / 64;
                const bassPart = Math.max(0, (1.0 - freqNorm * 1.4)) * synthBassLevel * 240;
                const midPart = Math.sin(freqNorm * Math.PI) * synthMid * 200;
                const treblePart = freqNorm * synthTreble * 170;
                const ripple = Math.sin(t * 7 + i * 0.35) * 22;
                synthDataArray[i] = Math.max(0, Math.min(255, Math.floor(bassPart + midPart + treblePart + ripple)));
            }

            return {
                dataArray: synthDataArray,
                bass: synthBassLevel,
                smoothedBass: synthBassLevel,
                bassImpact: Math.min(1.0, synthBassLevel * 0.75 + synthImpulseLevel * 0.25),
                transientImpulse: synthImpulseLevel,
                mid: synthMid,
                smoothedMid: synthMid,
                treble: synthTreble,
                smoothedTreble: synthTreble,
                overall: synthBassLevel * 0.5 + synthMid * 0.3 + synthTreble * 0.2,
                isOnset: synthImpulseLevel > 0.8,

                // Simulated VU Telemetry
                peakDb: Number(simPeakDb.toFixed(1)),
                peakHoldDb: -8.5,
                lufs: Number(simLufs.toFixed(1)),
                headroomDb: Number(Math.max(0, -simPeakDb).toFixed(1)),
                vuPercent: Number(simVuPercent.toFixed(1)),
                vuRmsPercent: Number((simVuPercent * 0.85).toFixed(1)),
                vuPeakHoldPercent: Number((((-8.5 + 48) / 48) * 100).toFixed(1)),
                isClipping: false
            };
        },

        /**
         * Capture a 16kHz mono audio recording sample from the live audio stream for Shazam recognition.
         * @param {number} durationSec - Length of recording in seconds (default 4.0)
         * @param {Function} [onProgress] - Callback(progress 0..1, remainingSec)
         * @returns {Promise<{blob: Blob, base64: string, samples: number[], duration: number}>}
         */
        async captureSample(durationSec = 4.0, onProgress = null) {
            initAudioContext();
            if (audioCtx.state === 'suspended') {
                await audioCtx.resume();
            }

            let streamToUse = currentStream;
            let createdStream = false;

            if (!streamToUse) {
                try {
                    streamToUse = await navigator.mediaDevices.getUserMedia({
                        audio: {
                            deviceId: currentDeviceId !== 'default' ? { exact: currentDeviceId } : undefined,
                            echoCancellation: false,
                            noiseSuppression: false,
                            autoGainControl: false
                        }
                    });
                    createdStream = true;
                } catch (e) {
                    throw new Error('Please click to enable Audio Input or select a sound card in the Live Deck console first.');
                }
            }

            const sourceNode = (currentStream && currentSource) ? currentSource : audioCtx.createMediaStreamSource(streamToUse);
            const bufferSize = 4096;
            const processor = audioCtx.createScriptProcessor(bufferSize, 1, 1);
            const silentGain = audioCtx.createGain();
            silentGain.gain.value = 0.0; // Silent keep-alive without feedback

            const recordedChunks = [];
            const startTime = Date.now();
            const totalMs = durationSec * 1000;
            let isCleanedUp = false;

            return new Promise((resolve, reject) => {
                let timer = null;

                processor.onaudioprocess = (e) => {
                    if (isCleanedUp) return;
                    const inputData = e.inputBuffer.getChannelData(0);
                    recordedChunks.push(new Float32Array(inputData));

                    let blockPeak = 0;
                    for (let i = 0; i < inputData.length; i++) {
                        const abs = Math.abs(inputData[i]);
                        if (abs > blockPeak) blockPeak = abs;
                    }
                    const vuPercent = Math.min(100, Math.round(blockPeak * 100));

                    const elapsed = Date.now() - startTime;
                    const progress = Math.min(1.0, elapsed / totalMs);
                    if (onProgress) {
                        onProgress(progress, Math.max(0, Math.ceil((totalMs - elapsed) / 1000)), vuPercent);
                    }

                    if (elapsed >= totalMs) {
                        cleanup();
                    }
                };

                function cleanup() {
                    if (isCleanedUp) return;
                    isCleanedUp = true;
                    if (timer) clearTimeout(timer);

                    try {
                        processor.disconnect();
                        silentGain.disconnect();
                        if (createdStream && sourceNode) {
                            sourceNode.disconnect();
                        }
                    } catch (e) {}

                    if (createdStream && streamToUse) {
                        try {
                            streamToUse.getTracks().forEach(t => t.stop());
                        } catch (e) {}
                    }

                    const totalSamples = recordedChunks.reduce((acc, c) => acc + c.length, 0);
                    if (totalSamples === 0) {
                        return reject(new Error('No audio samples captured. Please verify input level.'));
                    }

                    const float32All = new Float32Array(totalSamples);
                    let offset = 0;
                    for (const chunk of recordedChunks) {
                        float32All.set(chunk, offset);
                        offset += chunk.length;
                    }

                    // Dynamic Audio Peak Normalization for High-Accuracy Shazam Fingerprinting
                    let maxPeak = 0;
                    for (let i = 0; i < float32All.length; i++) {
                        const abs = Math.abs(float32All[i]);
                        if (abs > maxPeak) maxPeak = abs;
                    }
                    const isSilent = maxPeak < 0.002;
                    if (maxPeak > 0.002 && maxPeak < 0.75) {
                        const boost = Math.min(20.0, 0.85 / maxPeak);
                        for (let i = 0; i < float32All.length; i++) {
                            float32All[i] *= boost;
                        }
                    }

                    // Resample Float32 to 16kHz mono Int16 PCM
                    const int16Samples = resampleTo16kMono(float32All, audioCtx.sampleRate);
                    const wavBlob = createWavBlob(int16Samples, 16000);

                    // Convert blob to base64
                    const reader = new FileReader();
                    reader.onloadend = () => {
                        const base64data = (reader.result || '').split(',')[1] || '';
                        resolve({
                            blob: wavBlob,
                            base64: base64data,
                            samples: Array.from(int16Samples),
                            duration: durationSec,
                            maxPeak,
                            isSilent
                        });
                    };
                    reader.onerror = () => {
                        resolve({
                            blob: wavBlob,
                            base64: '',
                            samples: Array.from(int16Samples),
                            duration: durationSec,
                            maxPeak,
                            isSilent
                        });
                    };
                    reader.readAsDataURL(wavBlob);
                }

                sourceNode.connect(processor);
                processor.connect(silentGain);
                silentGain.connect(audioCtx.destination);

                timer = setTimeout(cleanup, totalMs + 750);
            });
        }
    };
}

/**
 * Resample Float32 array from inputSampleRate down to 16kHz mono Int16.
 */
function resampleTo16kMono(float32Array, inputSampleRate) {
    const targetSampleRate = 16000;
    if (inputSampleRate === targetSampleRate) {
        const int16 = new Int16Array(float32Array.length);
        for (let i = 0; i < float32Array.length; i++) {
            const s = Math.max(-1, Math.min(1, float32Array[i]));
            int16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
        }
        return int16;
    }
    const ratio = inputSampleRate / targetSampleRate;
    const newLength = Math.round(float32Array.length / ratio);
    const int16 = new Int16Array(newLength);
    for (let i = 0; i < newLength; i++) {
        const srcIdx = i * ratio;
        const i0 = Math.floor(srcIdx);
        const i1 = Math.min(i0 + 1, float32Array.length - 1);
        const frac = srcIdx - i0;
        const sample = float32Array[i0] * (1 - frac) + float32Array[i1] * frac;
        const s = Math.max(-1, Math.min(1, sample));
        int16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
    }
    return int16;
}

/**
 * Create a WAV format Blob from 16-bit 16kHz mono Int16 PCM samples.
 */
function createWavBlob(int16Samples, sampleRate = 16000) {
    const dataLength = int16Samples.length * 2;
    const buffer = new ArrayBuffer(44 + dataLength);
    const view = new DataView(buffer);

    function writeString(view, offset, string) {
        for (let i = 0; i < string.length; i++) {
            view.setUint8(offset + i, string.charCodeAt(i));
        }
    }

    // RIFF chunk
    writeString(view, 0, 'RIFF');
    view.setUint32(4, 36 + dataLength, true);
    writeString(view, 8, 'WAVE');

    // fmt chunk
    writeString(view, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // Mono (1 channel)
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true); // Byte rate
    view.setUint16(32, 2, true); // Block align
    view.setUint16(34, 16, true); // 16-bit

    // data chunk
    writeString(view, 36, 'data');
    view.setUint32(40, dataLength, true);

    const offset = 44;
    for (let i = 0; i < int16Samples.length; i++) {
        view.setInt16(offset + i * 2, int16Samples[i], true);
    }

    return new Blob([buffer], { type: 'audio/wav' });
}

