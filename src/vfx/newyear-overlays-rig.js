// =============================================================================
// NEW YEAR TRANSPARENT ALPHA OVERLAYS RIG (src/vfx/newyear-overlays-rig.js)
// Global scene-independent transparent alpha overlay stack attached directly to
// the Three.js scene (renderOrder 9100..9400, right above ALL 37 VFX scenes and
// cleanly underneath DJ/Station/Guest Logos at 9999+):
//   1. Midnight Countdown Timer HUD (512x160 throttled transparent CanvasTexture,
//      generateMipmaps = false, zero gradient/shadowBlur spam in dynamic redraw).
//   2. Falling Snow Alpha Overlay (650 GPU vertex-shader soft bokeh snowflakes).
//   3. Floating Gold Dust Alpha Overlay (550 GPU vertex-shader shimmering motes).
// Works seamlessly layered over ANY existing geometric, club, laser, video,
// Christmas, or New Year scene AND syncs cleanly to OBS / Clean Stage windows.
// =============================================================================

import * as THREE from 'three';

const DEFAULT_OVERLAY_STATE = {
    countdownEnabled: false,
    countdownOpacity: 0.96,
    countdownPosition: 'top',      // 'top' | 'center' | 'bottom'
    countdownMode: 'midnight',     // 'midnight' | 'demo_60' | 'demo_30' | 'demo_10'
    countdownTitle: '2027',
    snowEnabled: false,
    snowOpacity: 0.85,
    goldDustEnabled: false,
    goldDustOpacity: 0.88
};

// GPU Vertex-Shader Transparent Alpha Snowfall Overlay (zero CPU upload)
const AlphaSnowShader = {
    vertexShader: `
        attribute float aSeed;
        attribute float aSpeed;
        uniform float uTime;
        uniform float uFlow;
        uniform float uTension;
        uniform float uOpacity;
        varying float vAlpha;
        varying float vSeed;

        void main() {
            float yNorm = fract(aSeed - uFlow * aSpeed);
            float y = mix(-8.2, 8.2, yNorm);
            float sway = sin(uTime * (0.9 + aSpeed * 1.4) + aSeed * 50.0) * (0.65 + uTension * 0.9);
            float x = (fract(aSeed * 19.73) - 0.5) * 28.0 + sway + uTension * (yNorm - 0.5) * 3.5;
            float z = 3.5 + fract(aSeed * 31.17) * 5.0;

            vec4 mvPos = modelViewMatrix * vec4(x, y, z, 1.0);
            gl_Position = projectionMatrix * mvPos;

            float baseSz = 6.5 + fract(aSeed * 13.37) * 14.5;
            gl_PointSize = clamp(baseSz * (11.0 / max(2.0, -mvPos.z)), 2.0, 26.0);
            vAlpha = smoothstep(0.0, 0.10, yNorm) * (1.0 - smoothstep(0.90, 1.0, yNorm)) * uOpacity;
            vSeed = aSeed;
        }
    `,
    fragmentShader: `
        varying float vAlpha;
        varying float vSeed;

        void main() {
            if (vAlpha < 0.01) discard;
            vec2 p = gl_PointCoord - 0.5;
            float r = length(p);
            if (r > 0.5) discard;
            // Soft winter crystal bokeh disc with gentle 6-point sparkle
            float ang = atan(p.y, p.x) + vSeed * 6.28318;
            float star = 0.82 + 0.18 * cos(ang * 6.0);
            float soft = (1.0 - smoothstep(0.12, 0.48, r / star));
            gl_FragColor = vec4(0.95, 0.98, 1.0, soft * vAlpha * 0.88);
        }
    `
};

// GPU Vertex-Shader Floating Gold Dust Alpha Overlay (zero CPU upload)
const AlphaGoldDustShader = {
    vertexShader: `
        attribute float aSeed;
        attribute float aSpeed;
        uniform float uTime;
        uniform float uFlow;
        uniform float uEnergy;
        uniform float uTension;
        uniform float uOpacity;
        varying float vAlpha;
        varying float vSpark;

        void main() {
            float yNorm = fract(aSeed + uFlow * aSpeed);
            float y = mix(-8.0, 8.0, yNorm);
            float drift = cos(uTime * (0.7 + aSpeed * 1.3) + aSeed * 44.0) * (0.9 + uTension * 0.8);
            float x = (fract(aSeed * 23.41) - 0.5) * 28.0 + drift;
            float z = 3.2 + fract(aSeed * 17.89) * 5.2;

            vec4 mvPos = modelViewMatrix * vec4(x, y, z, 1.0);
            gl_Position = projectionMatrix * mvPos;

            float baseSz = (5.5 + fract(aSeed * 29.3) * 14.0) * (0.85 + uEnergy * 0.45);
            gl_PointSize = clamp(baseSz * (11.0 / max(2.0, -mvPos.z)), 2.0, 28.0);
            vAlpha = smoothstep(0.0, 0.12, yNorm) * (1.0 - smoothstep(0.86, 1.0, yNorm)) * uOpacity;
            vSpark = 0.55 + 0.45 * sin(uTime * (5.0 + aSpeed * 10.0) + aSeed * 62.8);
        }
    `,
    fragmentShader: `
        varying float vAlpha;
        varying float vSpark;

        void main() {
            if (vAlpha < 0.01) discard;
            vec2 p = gl_PointCoord - 0.5;
            float d2 = dot(p, p);
            if (d2 > 0.25) discard;
            float glow = 1.0 / (1.0 + d2 * 26.0 + d2 * d2 * 200.0);
            vec3 gold = mix(vec3(1.0, 0.78, 0.28), vec3(1.0, 0.96, 0.82), glow);
            gl_FragColor = vec4(gold * (1.2 + vSpark * 0.5), glow * vAlpha * vSpark);
        }
    `
};

export function createNewYearOverlaysRig({ scene, camera }) {
    const state = { ...DEFAULT_OVERLAY_STATE };

    // Anchor overlay rig directly to camera so alpha overlays ALWAYS stay framed
    // consistently even when FX 21/28/31/32 fly the 3D camera around!
    const overlayRoot = new THREE.Group();
    overlayRoot.renderOrder = 9100;
    scene.add(overlayRoot);

    // Pre-allocated scratch vectors (zero GC in update())
    const _camForward = new THREE.Vector3();

    // 1. Transparent Midnight Countdown HUD Plane (512x160 dynamic CanvasTexture, generateMipmaps = false)
    const hudCanvas = document.createElement('canvas');
    hudCanvas.width = 512;
    hudCanvas.height = 160;
    const hudCtx = hudCanvas.getContext('2d');
    const hudTex = new THREE.CanvasTexture(hudCanvas);
    hudTex.colorSpace = THREE.SRGBColorSpace;
    hudTex.generateMipmaps = false;
    hudTex.minFilter = THREE.LinearFilter;
    hudTex.magFilter = THREE.LinearFilter;

    const hudMat = new THREE.MeshBasicMaterial({
        map: hudTex,
        transparent: true,
        opacity: state.countdownOpacity,
        depthTest: false,
        depthWrite: false,
        fog: false
    });
    const hudMesh = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 2.125), hudMat);
    hudMesh.renderOrder = 9400;
    hudMesh.frustumCulled = false;
    hudMesh.visible = false;
    overlayRoot.add(hudMesh);

    // 2. Transparent Alpha Snowfall Overlay (650 GPU particles)
    const SNOW_COUNT = 650;
    const snowGeo = new THREE.BufferGeometry();
    const snowPos = new Float32Array(SNOW_COUNT * 3);
    const snowSeeds = new Float32Array(SNOW_COUNT);
    const snowSpeeds = new Float32Array(SNOW_COUNT);
    for (let i = 0; i < SNOW_COUNT; i++) {
        snowSeeds[i] = Math.random();
        snowSpeeds[i] = 0.055 + Math.random() * 0.095;
    }
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
    snowGeo.setAttribute('aSeed', new THREE.BufferAttribute(snowSeeds, 1));
    snowGeo.setAttribute('aSpeed', new THREE.BufferAttribute(snowSpeeds, 1));

    const snowMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uFlow: { value: 0 },
            uTension: { value: 0 },
            uOpacity: { value: state.snowOpacity }
        },
        vertexShader: AlphaSnowShader.vertexShader,
        fragmentShader: AlphaSnowShader.fragmentShader,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        fog: false
    });
    const snowPoints = new THREE.Points(snowGeo, snowMat);
    snowPoints.renderOrder = 9200;
    snowPoints.frustumCulled = false;
    snowPoints.visible = false;
    overlayRoot.add(snowPoints);

    // 3. Transparent Floating Gold Dust Overlay (550 GPU particles)
    const DUST_COUNT = 550;
    const dustGeo = new THREE.BufferGeometry();
    const dustPos = new Float32Array(DUST_COUNT * 3);
    const dustSeeds = new Float32Array(DUST_COUNT);
    const dustSpeeds = new Float32Array(DUST_COUNT);
    for (let i = 0; i < DUST_COUNT; i++) {
        dustSeeds[i] = Math.random();
        dustSpeeds[i] = 0.04 + Math.random() * 0.085;
    }
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeeds, 1));
    dustGeo.setAttribute('aSpeed', new THREE.BufferAttribute(dustSpeeds, 1));

    const dustMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uFlow: { value: 0 },
            uEnergy: { value: 0.3 },
            uTension: { value: 0 },
            uOpacity: { value: state.goldDustOpacity }
        },
        vertexShader: AlphaGoldDustShader.vertexShader,
        fragmentShader: AlphaGoldDustShader.fragmentShader,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        fog: false,
        blending: THREE.AdditiveBlending
    });
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    dustPoints.renderOrder = 9300;
    dustPoints.frustumCulled = false;
    dustPoints.visible = false;
    overlayRoot.add(dustPoints);

    // Countdown timer state
    let demoRemainingSec = 30.0;
    let midnightHoldSec = 0.0;
    let midnightJustTriggered = false;
    let lastDrawnKey = '';
    let lastDrawMs = 48; // staggered relative to clockwork scene!
    let snowFlow = 0.0;
    let dustFlow = 0.0;

    let lastClockSampleMs = -9999;
    let cachedRealMidnightSec = 3600;
    const _snapshotOut = {
        countdownRemainingSec: 30.0,
        isMidnightClimax: false,
        midnightJustTriggered: false
    };

    function getRealMidnightRemainingSec() {
        const nowMs = performance.now();
        if (nowMs - lastClockSampleMs >= 250) {
            lastClockSampleMs = nowMs;
            const now = new Date();
            const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
            cachedRealMidnightSec = Math.max(0, (nextMidnight.getTime() - now.getTime()) / 1000);
        }
        return cachedRealMidnightSec;
    }

    function computeRemainingSec(dt) {
        midnightJustTriggered = false;
        if (midnightHoldSec > 0) {
            midnightHoldSec = Math.max(0, midnightHoldSec - dt);
            return 0;
        }
        if (state.countdownMode === 'midnight') {
            const rem = getRealMidnightRemainingSec();
            if (rem <= 0.12) {
                midnightHoldSec = 10.0;
                midnightJustTriggered = true;
                return 0;
            }
            return rem;
        }
        const prev = demoRemainingSec;
        demoRemainingSec -= dt;
        if (prev > 0 && demoRemainingSec <= 0) {
            midnightHoldSec = 8.0;
            midnightJustTriggered = true;
            demoRemainingSec = state.countdownMode === 'demo_10' ? 10.0 : (state.countdownMode === 'demo_60' ? 60.0 : 30.0);
            return 0;
        }
        return Math.max(0, demoRemainingSec);
    }

    function formatTimeLabel(sec) {
        const s = Math.max(0, Math.ceil(sec));
        if (s <= 0) return '00:00';
        if (s >= 3600) {
            const hh = Math.floor(s / 3600);
            const mm = Math.floor((s % 3600) / 60);
            const ss = s % 60;
            return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
        }
        const mm = Math.floor(s / 60);
        const ss = s % 60;
        return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
    }

    // Crisp transparent alpha HUD painter (ZERO gradients, ZERO shadowBlur!)
    function drawCountdownHud(timeStr, isMidnight, beatGlow, progressFrac) {
        const ctx = hudCtx;
        ctx.clearRect(0, 0, 512, 160);

        // Translucent obsidian pill backdrop with champagne-gold hairline frame
        ctx.fillStyle = isMidnight ? 'rgba(54, 28, 4, 0.72)' : 'rgba(6, 5, 14, 0.56)';
        ctx.fillRect(28, 16, 456, 128);

        ctx.strokeStyle = isMidnight ? '#fff1b8' : (beatGlow ? '#ffe28a' : 'rgba(244, 199, 98, 0.78)');
        ctx.lineWidth = isMidnight ? 3.5 : 2.2;
        ctx.strokeRect(28, 16, 456, 128);

        // Top progress accent bar
        const barW = Math.max(0, Math.min(444, Math.round(444 * progressFrac)));
        ctx.fillStyle = isMidnight ? '#ffd700' : 'rgba(255, 215, 100, 0.85)';
        ctx.fillRect(34, 22, barW, 5);

        // Bold crisp countdown digits
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = timeStr.length > 5
            ? '800 66px "Helvetica Neue", Arial, sans-serif'
            : '900 84px "Helvetica Neue", Arial, sans-serif';
        ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
        ctx.fillText(timeStr, 258, 82);
        ctx.fillStyle = isMidnight ? '#ffffff' : (beatGlow ? '#fff8d6' : '#ffd978');
        ctx.fillText(timeStr, 256, 80);

        // Bottom caption
        ctx.font = '700 15px "Helvetica Neue", Arial, sans-serif';
        ctx.fillStyle = isMidnight ? '#ffe58f' : 'rgba(255, 226, 150, 0.88)';
        ctx.fillText(isMidnight ? `HAPPY NEW YEAR ${state.countdownTitle}!` : `COUNTDOWN TO ${state.countdownTitle}`, 256, 128);
    }

    let lastRemainingSec = 30.0;

    function update(delta, elapsedTime, audio = {}, currentBPM = 126, showState = {}) {
        const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
        const tension = showState.tension || 0;
        const dropImpact = showState.dropImpact || 0;
        const energyTier = showState.energyTier || 'peak';
        const energy = Math.min(1.5, (audio.bassImpact || audio.smoothedBass || 0) * 0.8 + (audio.overall || 0) * 0.5 + tension * 0.6);

        lastRemainingSec = computeRemainingSec(dt);
        const isMidnight = (midnightHoldSec > 0) || Boolean(showState.isMidnightClimax);

        const anyVisible = Boolean(state.countdownEnabled || state.snowEnabled || state.goldDustEnabled);
        hudMesh.visible = Boolean(state.countdownEnabled);
        snowPoints.visible = Boolean(state.snowEnabled);
        dustPoints.visible = Boolean(state.goldDustEnabled);

        if (!anyVisible) {
            _snapshotOut.countdownRemainingSec = lastRemainingSec;
            _snapshotOut.isMidnightClimax = isMidnight;
            _snapshotOut.midnightJustTriggered = midnightJustTriggered;
            return _snapshotOut;
        }

        // Keep overlay root synced to active camera orientation & position only when an overlay is ON
        if (camera) {
            overlayRoot.position.copy(camera.position);
            overlayRoot.quaternion.copy(camera.quaternion);
            _camForward.set(0, 0, -12.0);
            hudMesh.position.z = -11.5;
            snowPoints.position.z = -12.5;
            dustPoints.position.z = -12.5;

            if (hudMesh.visible) {
                const vFov = THREE.MathUtils.degToRad(camera.fov || 60);
                const visH = 2 * Math.tan(vFov * 0.5) * 11.5;
                if (state.countdownPosition === 'top') hudMesh.position.y = visH * 0.31;
                else if (state.countdownPosition === 'bottom') hudMesh.position.y = -visH * 0.31;
                else hudMesh.position.y = 0.0;
            }
        }

        if (hudMesh.visible) {
            const beatPhase = (elapsedTime * ((currentBPM || 126) / 60)) % 1.0;
            const beatGlow = beatPhase < 0.22;
            const pulseScale = 1.0 + (beatGlow ? 0.025 : 0.0) + dropImpact * 0.08;
            hudMesh.scale.setScalar(pulseScale);
            hudMat.opacity = state.countdownOpacity;

            const nowMs = performance.now();
            const label = isMidnight ? '00:00' : formatTimeLabel(lastRemainingSec);
            const modeMax = state.countdownMode === 'demo_10' ? 10 : (state.countdownMode === 'demo_30' ? 30 : 60);
            const prog = isMidnight ? 1.0 : (1.0 - Math.min(1.0, (lastRemainingSec % modeMax) / modeMax));
            const key = `${label}|${isMidnight ? 1 : 0}|${beatGlow ? 1 : 0}|${Math.round(prog * 20)}`;
            if ((nowMs - lastDrawMs >= 100) && (key !== lastDrawnKey)) {
                lastDrawMs = nowMs;
                lastDrawnKey = key;
                drawCountdownHud(label, isMidnight, beatGlow, prog);
                hudTex.needsUpdate = true;
            }
        }

        if (snowPoints.visible) {
            const snowRate = (energyTier === 'warmup' ? 0.65 : (energyTier === 'midnight' ? 1.35 : 1.0)) + tension * 2.2;
            snowFlow += dt * snowRate;
            snowMat.uniforms.uTime.value = elapsedTime;
            snowMat.uniforms.uFlow.value = snowFlow;
            snowMat.uniforms.uTension.value = tension;
            snowMat.uniforms.uOpacity.value = state.snowOpacity;
        }

        if (dustPoints.visible) {
            const dustRate = (energyTier === 'warmup' ? 0.55 : (energyTier === 'midnight' ? 1.45 : 1.0)) + tension * 2.4 + dropImpact * 1.5;
            dustFlow += dt * dustRate;
            dustMat.uniforms.uTime.value = elapsedTime;
            dustMat.uniforms.uFlow.value = dustFlow;
            dustMat.uniforms.uEnergy.value = energy;
            dustMat.uniforms.uTension.value = tension;
            dustMat.uniforms.uOpacity.value = state.goldDustOpacity;
        }

        _snapshotOut.countdownRemainingSec = lastRemainingSec;
        _snapshotOut.isMidnightClimax = isMidnight;
        _snapshotOut.midnightJustTriggered = midnightJustTriggered;
        return _snapshotOut;
    }

    function updateState(patch = {}) {
        const prevMode = state.countdownMode;
        Object.assign(state, patch);
        if (patch.countdownMode && patch.countdownMode !== prevMode) {
            resetCountdown();
        }
        lastDrawnKey = '';
    }

    function resetCountdown() {
        midnightHoldSec = 0.0;
        if (state.countdownMode === 'demo_10') demoRemainingSec = 10.0;
        else if (state.countdownMode === 'demo_60') demoRemainingSec = 60.0;
        else demoRemainingSec = 30.0;
        lastDrawnKey = '';
    }

    function triggerMidnight() {
        midnightHoldSec = 10.0;
        midnightJustTriggered = true;
        lastDrawnKey = '';
    }

    return {
        update,
        updateState,
        resetCountdown,
        triggerMidnight,
        getState: () => ({ ...state }),
        getCountdownSnapshot: () => ({
            remainingSec: lastRemainingSec,
            isMidnight: midnightHoldSec > 0
        })
    };
}
