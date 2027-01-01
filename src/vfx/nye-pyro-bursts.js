// =============================================================================
// BEAT-TRIGGERED PYROTECHNIC BURSTS (FX 33 / SCENE 34)
// Pure Dark-Void Music-Reactive Fireworks Showcase (60 FPS Metal-safe):
//   - Zero sky/city/water background clutter — pure jet-black void so every
//     firework bursts with crisp concert-stage contrast.
//   - 7 Distinct GPU Vertex-Shader Firework Variations (12 pooled shells x
//     360 particles = 4,320 GPU particles, 12 draw calls, zero CPU loops,
//     zero exp(), zero per-frame GC allocations):
//       0: Spherical Chrysanthemum (lush long-trail starburst)
//       1: Golden Kamuro Weeping Willow (heavy cascading glitter curtain)
//       2: Saturn Double-Ring (equatorial luminous ring + glowing core)
//       3: Palm Tree / Brocade Crown (12 bold arching palm fronds)
//       4: Dual-Layer Strobe Peony (outer vibrant sphere + bright inner core)
//       5: Crossette / Strobe Crackle Peony (high-energy flashing diamond split)
//       6: Floral Starburst Dahlia (5-petal pulsing radial bloom)
//   - Tight music reactivity: bass pulses bloom scale & spawns accent shells,
//     highs/hats ignite crystalline tail glitter, and 4-bar drops trigger
//     choreographed multi-style salvos.
// =============================================================================

import * as THREE from 'three';

const DEFAULT_CONFIG = {
    palette: 'golden_hour', // 'golden_hour' | 'champagne_royal' | 'neon_tokyo'
    trailPersistence: 0.88,
    chromaticSplit: 0.65,
    skylineVisible: false,
    barsPerVolley: 4
};

const PYRO_PALETTES = {
    golden_hour: [
        [0xffd56b, 0xff7b29, 0xfff8dc],
        [0xffb84d, 0xff2e63, 0xffe8a3],
        [0xffe082, 0xf97316, 0x93c5fd],
        [0xffc44d, 0xe879f9, 0xfffbeb],
        [0x38bdf8, 0xf59e0b, 0xffffff],
        [0x34d399, 0xfde047, 0xecfdf5]
    ],
    champagne_royal: [
        [0xfef08a, 0xf59e0b, 0xffffff],
        [0x93c5fd, 0x3b82f6, 0xfde68a],
        [0xfda4af, 0xf43f5e, 0xfff1c1],
        [0xe2e8f0, 0xfbbf24, 0x38bdf8],
        [0xd8b4fe, 0x9333ea, 0xfffbeb],
        [0xfcd34d, 0xea580c, 0xffffff]
    ],
    neon_tokyo: [
        [0x22d3ee, 0xf43f5e, 0xfef08a],
        [0xe879f9, 0x6366f1, 0xfff1f2],
        [0x34d399, 0x38bdf8, 0xfde047],
        [0xfb7185, 0xf59e0b, 0xe0f2fe],
        [0xa78bfa, 0xec4899, 0xffffff],
        [0x2dd4bf, 0x818cf8, 0xfef9c3]
    ]
};

// GPU Vertex-Shader 7-Variation Music-Reactive Firework Burst
const PyroBurstShader = {
    vertexShader: `
        attribute vec3 aDir;
        attribute float aTrailIdx;   // 0.0 = bright ember head, 0.1..1.0 = trailing tail
        attribute float aRand;
        attribute float aRayIdx;     // 0..1 normalized ray index for palm/spiral/dahlia geometry
        uniform float uAge;          // seconds since detonation (< 0 = hidden)
        uniform float uPersistence;  // 0.4 .. 1.0
        uniform float uScale;
        uniform float uBurstType;    // 0..6 (7 distinct pyrotechnic shell styles)
        uniform float uBass;         // live bass energy (0..1.5)
        uniform float uHigh;         // live treble/hi-hat energy (0..1.5)
        varying float vAlpha;
        varying float vTrail;
        varying float vRand;
        varying float vCoreFlag;

        void main() {
            if (uAge < 0.0) {
                gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
                gl_PointSize = 0.0;
                vAlpha = 0.0;
                return;
            }

            // Willow & Palm burn longer; Crackle pops snappier
            float isWillow = step(0.5, uBurstType) * step(uBurstType, 1.5);
            float isRing   = step(1.5, uBurstType) * step(uBurstType, 2.5);
            float isPalm   = step(2.5, uBurstType) * step(uBurstType, 3.5);
            float isDual   = step(3.5, uBurstType) * step(uBurstType, 4.5);
            float isCrackle= step(4.5, uBurstType) * step(uBurstType, 5.5);
            float isDahlia = step(5.5, uBurstType);

            float maxLife = (2.3 + uPersistence * 2.1) + isWillow * 0.95 + isPalm * 0.45 - isCrackle * 0.35;
            float lag = aTrailIdx * (0.14 + uPersistence * 0.24 + isWillow * 0.10 + isPalm * 0.08);
            float t = max(0.0, uAge - lag);
            float lifeNorm = t / maxLife;

            if (lifeNorm >= 1.0) {
                gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
                gl_PointSize = 0.0;
                vAlpha = 0.0;
                return;
            }

            // Fast algebraic air-drag radial expansion (zero exp()!)
            float dragK = 2.35 + isPalm * 0.45 - isWillow * 0.35;
            float drag = 1.0 - 1.0 / (1.0 + t * dragK);
            float audioPulse = 1.0 + uBass * 0.18 * (1.0 - lifeNorm * 0.6);

            vec3 dir = aDir;
            float speed = (3.9 + aRand * 2.7) * uScale * audioPulse;
            vCoreFlag = 0.0;

            if (isRing > 0.5) {
                // Variation 2: Saturn Double-Ring (equatorial luminous ring + dense inner peony core)
                if (aRayIdx < 0.66) {
                    float ang = aRayIdx * 1.515 * 6.2831853;
                    dir = normalize(vec3(cos(ang), sin(ang) * 0.24, sin(ang) * 0.55));
                    speed = (5.4 + aRand * 0.9) * uScale * audioPulse;
                } else {
                    speed = (2.5 + aRand * 1.1) * uScale * audioPulse;
                    vCoreFlag = 1.0;
                }
            } else if (isPalm > 0.5) {
                // Variation 3: Palm Tree / Brocade Crown (12 bold arching golden fronds)
                float frondIdx = floor(aRayIdx * 12.0);
                float frondAng = frondIdx * 0.5235987 + aRand * 0.14;
                float elev = 0.25 + fract(frondIdx * 0.37) * 0.62;
                dir = normalize(vec3(cos(frondAng), elev, sin(frondAng) * 0.55));
                speed = (4.6 + fract(aRayIdx * 12.0) * 2.4) * uScale * audioPulse;
            } else if (isDual > 0.5) {
                // Variation 4: Dual-Layer Strobe Peony (non-spinning outer shell + dense inner core)
                if (aRayIdx < 0.62) {
                    speed = (5.3 + aRand * 0.9) * uScale * audioPulse;
                } else {
                    speed = (2.4 + aRand * 0.7) * uScale * audioPulse;
                    vCoreFlag = 1.0;
                }
            } else if (isDahlia > 0.5) {
                // Variation 6: 5-Petal Floral Starburst Dahlia pulsing with bass
                float ang = atan(aDir.y, aDir.x);
                float petals = 0.56 + 0.44 * cos(ang * 5.0 + uBass * 0.6);
                speed = (3.2 + petals * 3.8 + aRand * 0.7) * uScale * audioPulse;
                if (aRayIdx > 0.78) {
                    speed *= 0.45;
                    vCoreFlag = 1.0;
                }
            } else if (isCrackle > 0.5) {
                // Variation 5: Crossette / Crackle Peony (snaps outward into twinkling sub-clusters)
                float splitT = smoothstep(0.32, 0.52, lifeNorm);
                vec3 splitKick = vec3(
                    sin(aRayIdx * 91.7 + aRand * 12.0),
                    cos(aRayIdx * 67.3 + aRand * 19.0),
                    sin(aRayIdx * 43.1) * 0.5
                ) * splitT * 1.45 * uScale;
                dir = normalize(aDir + splitKick * 0.18);
                speed = (4.2 + aRand * 2.3) * uScale * audioPulse;
            }

            vec3 pos = dir * (drag * speed);

            // Crossette secondary micro-burst kick
            if (isCrackle > 0.5) {
                float splitAmt = smoothstep(0.36, 0.62, lifeNorm) * (1.0 - aTrailIdx * 0.65);
                pos.x += sin(aRayIdx * 137.5) * splitAmt * 0.95 * uScale;
                pos.y += cos(aRayIdx * 113.2) * splitAmt * 0.95 * uScale;
            }

            // Gravity droop (Willow & Palm droop heavily for graceful weeping arcs!)
            float grav = 0.92 + isWillow * 1.15 + isPalm * 0.72 - isRing * 0.28;
            pos.y -= grav * t * t;

            // Organic air-current flutter on lingering glitter embers
            pos.x += sin(t * 5.2 + aRand * 31.4) * (0.12 + isWillow * 0.10) * lifeNorm;

            vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
            gl_Position = projectionMatrix * mvPosition;

            float headBoost = 1.0 - aTrailIdx * 0.64;
            float fade = (1.0 - smoothstep(0.46, 1.0, lifeNorm)) * smoothstep(0.0, 0.035, uAge);

            // Music-reactive diamond strobe / hi-hat sparkle on embers
            float strobeFreq = isCrackle > 0.5 ? 42.0 : (22.0 + uHigh * 14.0);
            float twinkleWave = sin(uAge * strobeFreq + aRand * 62.83 + aRayIdx * 17.0);
            float twinkle = isCrackle > 0.5
                ? (twinkleWave > -0.1 ? 1.18 : 0.18)
                : (0.68 + (0.32 + uHigh * 0.22) * (0.5 + 0.5 * twinkleWave));

            vAlpha = fade * headBoost * twinkle;
            vTrail = aTrailIdx;
            vRand = aRand;

            float baseSize = mix(24.0, 8.5, aTrailIdx) * (1.0 - lifeNorm * 0.40) * (1.0 + isPalm * 0.16 + uBass * 0.18);
            gl_PointSize = clamp(baseSize * (16.5 / max(3.0, -mvPosition.z)), 1.5, 48.0);
        }
    `,
    fragmentShader: `
        uniform vec3 uColorCore;
        uniform vec3 uColorMid;
        uniform vec3 uColorEmber;
        uniform float uChromatic;
        varying float vAlpha;
        varying float vTrail;
        varying float vRand;
        varying float vCoreFlag;

        void main() {
            if (vAlpha < 0.01) discard;
            vec2 p = gl_PointCoord - 0.5;
            float r2 = dot(p, p);
            if (r2 > 0.25) discard;

            // Crisp algebraic chromatic split across R/G/B lobes
            vec2 shift = vec2(uChromatic * 0.075, uChromatic * 0.03);
            float dR = dot(p - shift, p - shift);
            float dG = r2;
            float dB = dot(p + shift, p + shift);

            float gR = 1.0 / (1.0 + dR * 34.0 + dR * dR * 270.0);
            float gG = 1.0 / (1.0 + dG * 36.0 + dG * dG * 290.0);
            float gB = 1.0 / (1.0 + dB * 34.0 + dB * dB * 270.0);

            vec3 baseCol = mix(uColorCore, uColorMid, smoothstep(0.0, 0.44, vTrail));
            baseCol = mix(baseCol, uColorEmber, smoothstep(0.36, 1.0, vTrail));
            if (vCoreFlag > 0.5) {
                baseCol = mix(baseCol, uColorCore, 0.58);
            }

            vec3 chromCol = vec3(
                baseCol.r * gR * 1.24,
                baseCol.g * gG * 1.12,
                baseCol.b * gB * 1.24
            );
            float alpha = clamp(max(gR, max(gG, gB)) * vAlpha, 0.0, 1.0);
            gl_FragColor = vec4(chromCol * (1.42 + (1.0 - vTrail) * 0.72), alpha);
        }
    `
};

// Pre-baked smooth vertical tapered comet texture for ascending mortar rockets (baked once at init)
function createRocketCometTexture() {
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    g.addColorStop(0.14, 'rgba(255, 240, 180, 0.92)');
    g.addColorStop(0.55, 'rgba(255, 182, 72, 0.38)');
    g.addColorStop(1.0, 'rgba(255, 140, 40, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(16, 2);
    ctx.quadraticCurveTo(24, 18, 18, 128);
    ctx.lineTo(14, 128);
    ctx.quadraticCurveTo(8, 18, 16, 2);
    ctx.closePath();
    ctx.fill();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
}

// Reusable high-detail burst geometry (72 rays x 5 trail segments = 360 GPU points per shell)
function createBurstGeometry() {
    const rays = 72;
    const trailSteps = 5;
    const total = rays * trailSteps;
    const positions = new Float32Array(total * 3);
    const dirs = new Float32Array(total * 3);
    const trailIdx = new Float32Array(total);
    const rands = new Float32Array(total);
    const rayIdx = new Float32Array(total);

    const goldenAngle = Math.PI * (3.0 - Math.sqrt(5.0));
    let ptr = 0;
    for (let i = 0; i < rays; i++) {
        const y = 1.0 - (i / (rays - 1)) * 2.0;
        const rad = Math.sqrt(Math.max(0, 1.0 - y * y));
        const theta = goldenAngle * i + (Math.random() - 0.5) * 0.22;
        const dx = Math.cos(theta) * rad;
        const dy = y;
        const dz = Math.sin(theta) * rad * 0.65;
        const rSeed = Math.random();
        const rNorm = i / (rays - 1);

        for (let s = 0; s < trailSteps; s++) {
            dirs[ptr * 3] = dx;
            dirs[ptr * 3 + 1] = dy;
            dirs[ptr * 3 + 2] = dz;
            trailIdx[ptr] = s / (trailSteps - 1);
            rands[ptr] = rSeed;
            rayIdx[ptr] = rNorm;
            ptr++;
        }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aDir', new THREE.BufferAttribute(dirs, 3));
    geo.setAttribute('aTrailIdx', new THREE.BufferAttribute(trailIdx, 1));
    geo.setAttribute('aRand', new THREE.BufferAttribute(rands, 1));
    geo.setAttribute('aRayIdx', new THREE.BufferAttribute(rayIdx, 1));
    return geo;
}

export function createNyePyroBurstsScene(rootGroup, { starburstTex } = {}) {
    const config = { ...DEFAULT_CONFIG };
    const _flashColor = new THREE.Color(0xffb84d);
    const _tmpColor = new THREE.Color();

    // Pure dark-void stage — ZERO sky/city/water background planes!
    const sharedBurstGeo = createBurstGeometry();
    const rocketTex = createRocketCometTexture();

    const POOL_SIZE = 12;
    const shells = [];

    const ROCKET_POOL = 8;
    const rockets = [];

    for (let i = 0; i < POOL_SIZE; i++) {
        const mat = new THREE.ShaderMaterial({
            uniforms: {
                uAge: { value: -1.0 },
                uPersistence: { value: config.trailPersistence },
                uScale: { value: 1.0 },
                uBurstType: { value: i % 7 },
                uBass: { value: 0.0 },
                uHigh: { value: 0.0 },
                uColorCore: { value: new THREE.Color(0xfff5d6) },
                uColorMid: { value: new THREE.Color(0xffc04d) },
                uColorEmber: { value: new THREE.Color(0xff6b2b) },
                uChromatic: { value: config.chromaticSplit }
            },
            vertexShader: PyroBurstShader.vertexShader,
            fragmentShader: PyroBurstShader.fragmentShader,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });
        const points = new THREE.Points(sharedBurstGeo, mat);
        points.frustumCulled = false;
        points.visible = false;
        rootGroup.add(points);

        const flareMat = new THREE.SpriteMaterial({
            map: starburstTex || null,
            color: 0xffe49e,
            transparent: true,
            opacity: 0.0,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const flare = new THREE.Sprite(flareMat);
        flare.scale.set(0.1, 0.1, 1);
        flare.visible = false;
        rootGroup.add(flare);

        shells.push({
            points,
            mat,
            flare,
            flareMat,
            age: -1.0,
            burstColorHex: 0xffc04d
        });
    }

    for (let i = 0; i < ROCKET_POOL; i++) {
        const rMat = new THREE.MeshBasicMaterial({
            map: rocketTex,
            color: 0xffe8a6,
            transparent: true,
            opacity: 0.0,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const rMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 2.2), rMat);
        rMesh.visible = false;
        rootGroup.add(rMesh);
        rockets.push({
            mesh: rMesh,
            mat: rMat,
            active: false,
            progress: 0,
            duration: 1.1,
            startX: 0,
            targetX: 0,
            targetY: 2.0,
            targetZ: -2.0,
            scale: 1.0,
            colorSetIdx: 0,
            burstType: i % 7
        });
    }

    let nextShellIdx = 0;
    let nextRocketIdx = 0;
    let beatAccum = 0.0;
    let lastBeatInt = -1;
    let skyFlash = 0.0;
    let colorCounter = 0;
    let typeCounter = 0;
    let lastDropTrigger = 0;
    let lastOnsetBurst = 0;
    let smoothBass = 0.0;
    let smoothHigh = 0.0;

    function pickNextType() {
        const t = typeCounter % 7;
        typeCounter++;
        return t;
    }

    function detonateAt(x, y, z, scale, colorSetIdx, burstType) {
        const palList = PYRO_PALETTES[config.palette] || PYRO_PALETTES.golden_hour;
        const colors = palList[colorSetIdx % palList.length];
        const s = shells[nextShellIdx];
        nextShellIdx = (nextShellIdx + 1) % POOL_SIZE;

        s.points.position.set(x, y, z);
        s.flare.position.set(x, y, z + 0.15);
        s.points.visible = true;
        s.flare.visible = true;
        s.age = 0.0;
        s.mat.uniforms.uAge.value = 0.0;
        s.mat.uniforms.uScale.value = scale;
        s.mat.uniforms.uBurstType.value = burstType;
        s.mat.uniforms.uColorCore.value.setHex(colors[2]);
        s.mat.uniforms.uColorMid.value.setHex(colors[0]);
        s.mat.uniforms.uColorEmber.value.setHex(colors[1]);
        s.flareMat.color.setHex(colors[0]);
        s.burstColorHex = colors[0];

        skyFlash = Math.min(1.4, skyFlash + 0.55 * scale);
        _flashColor.setHex(colors[0]);
    }

    function launchRocket(targetX, targetY, durationSec, scale, colorSetIdx, burstType = null) {
        const r = rockets[nextRocketIdx];
        nextRocketIdx = (nextRocketIdx + 1) % ROCKET_POOL;
        r.active = true;
        r.mesh.visible = true;
        r.progress = 0.0;
        r.duration = Math.max(0.32, durationSec);
        r.startX = targetX * 0.68 + (Math.random() - 0.5) * 1.8;
        r.targetX = targetX;
        r.targetY = targetY;
        r.targetZ = -1.2 - Math.random() * 3.8;
        r.scale = scale;
        r.colorSetIdx = colorSetIdx;
        r.burstType = (burstType !== null) ? burstType : pickNextType();
    }

    function fireDropSalvo(intensity = 1.0) {
        // Choreographed 4-shell multi-style drop detonation across the dark stage!
        const c0 = colorCounter++;
        const centerType = pickNextType();
        const wingType = (centerType + 1) % 7;
        const accentType = (centerType + 3) % 7;
        detonateAt(0.0, 2.2, -1.5, 1.38 * intensity, c0, centerType);
        detonateAt(-5.8, 1.2, -2.6, 1.12 * intensity, c0 + 1, wingType);
        detonateAt(5.8, 1.2, -2.6, 1.12 * intensity, c0 + 2, wingType);
        detonateAt((Math.random() - 0.5) * 4.5, -0.6, -2.2, 0.96 * intensity, c0 + 3, accentType);
    }

    function update(delta, elapsedTime, audio = {}, currentBPM = 126) {
        const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
        const bpm = Math.max(60, Math.min(200, currentBPM || 126));
        const secPerBeat = 60.0 / bpm;
        const show = audio.showState || {};
        const tension = show.tension || 0;
        const dropImpact = show.dropImpact || 0;
        const energyTier = show.energyTier || 'peak';
        const tierMult = energyTier === 'warmup' ? 0.72 : (energyTier === 'midnight' ? 1.32 : 1.05);

        const rawBass = audio.bassImpact || audio.smoothedBass || 0;
        const rawHigh = audio.treble || audio.high || audio.mid || 0;
        const hasAudio = (rawBass + (audio.overall || 0)) > 0.04;
        const beatPhase = (elapsedTime * (bpm / 60)) % 1.0;
        const demoBass = Math.pow(Math.max(0, 1.0 - beatPhase * 2.8), 2.0) * 0.6;
        const bass = hasAudio ? rawBass : demoBass;
        const high = hasAudio ? rawHigh : (0.35 + 0.35 * Math.sin(elapsedTime * 8.0));
        const isOnset = Boolean(audio.isOnset);

        smoothBass = THREE.MathUtils.lerp(smoothBass, bass, 0.28);
        smoothHigh = THREE.MathUtils.lerp(smoothHigh, high, 0.24);

        beatAccum += dt / secPerBeat;
        const beatInt = Math.floor(beatAccum);
        const totalPhraseBeats = Math.max(4, (config.barsPerVolley || 4) * 4);
        const beatInPhrase = beatInt % totalPhraseBeats;

        // Instant drop detonation on manual Drop Release
        if (dropImpact > 0.80 && (elapsedTime - lastDropTrigger) > 0.35) {
            lastDropTrigger = elapsedTime;
            fireDropSalvo(1.25);
        }

        if (beatInt !== lastBeatInt) {
            lastBeatInt = beatInt;

            if (beatInPhrase === 0) {
                fireDropSalvo(energyTier === 'warmup' ? 0.88 : (energyTier === 'midnight' ? 1.28 : 1.12));
            } else if (beatInPhrase === totalPhraseBeats - 2) {
                // Converging 3-rocket build-up volley timed to detonate squarely on the drop!
                const flight = secPerBeat * 2.0;
                launchRocket(0.0, 2.5, flight, 1.32 * tierMult, colorCounter++, 1); // Golden Willow center
                launchRocket(-5.8, 1.3, flight, 1.08 * tierMult, colorCounter++, pickNextType());
                launchRocket(5.8, 1.3, flight, 1.08 * tierMult, colorCounter++, pickNextType());
            } else if (beatInPhrase % 4 === 0 && energyTier !== 'warmup') {
                // Every bar: twin alternating styled rockets!
                const side = ((beatInPhrase / 4) % 2 === 0) ? -1 : 1;
                launchRocket(side * (3.2 + Math.random() * 4.2), 0.8 + Math.random() * 2.8, secPerBeat * 1.8, (0.95 + smoothBass * 0.3) * tierMult, colorCounter++, pickNextType());
            } else if (beatInPhrase % 2 === 0 && (tension > 0.32 || smoothBass > 0.58 || energyTier === 'midnight')) {
                // High-energy groove / tension snare roll: rapid multi-type aerial bursts!
                launchRocket((Math.random() - 0.5) * 13.0, -0.2 + Math.random() * 3.8, secPerBeat * 1.35, (0.86 + smoothBass * 0.35) * tierMult, colorCounter++, pickNextType());
            }
        }

        // Direct audio-reactive bursts on punchy bass / drum transients!
        if (isOnset && bass > 0.62 && (elapsedTime - lastOnsetBurst) > 0.42 && energyTier !== 'warmup') {
            lastOnsetBurst = elapsedTime;
            // Bass hits favor Saturn Ring (2), Dahlia (6), Spiral (4), or Crackle (5)
            const reactiveTypes = [2, 6, 4, 5, 3, 0, 1];
            const rType = reactiveTypes[Math.floor(Math.random() * reactiveTypes.length)];
            detonateAt(
                (Math.random() - 0.5) * 13.0,
                -0.4 + Math.random() * 3.6,
                -1.8 - Math.random() * 2.2,
                (0.92 + bass * 0.42) * tierMult,
                colorCounter++,
                rType
            );
        }

        // Update ascending tapered-comet rockets
        for (let i = 0; i < ROCKET_POOL; i++) {
            const r = rockets[i];
            if (!r.active) continue;
            r.progress += dt / r.duration;
            if (r.progress >= 1.0) {
                r.active = false;
                r.mat.opacity = 0.0;
                r.mesh.visible = false;
                detonateAt(r.targetX, r.targetY, r.targetZ, r.scale, r.colorSetIdx, r.burstType);
            } else {
                const ease = 1.0 - Math.pow(1.0 - r.progress, 2.0);
                const x = THREE.MathUtils.lerp(r.startX, r.targetX, ease);
                const y = THREE.MathUtils.lerp(-5.6, r.targetY, ease);
                r.mesh.position.set(x, y, r.targetZ);
                r.mesh.rotation.z = -(r.targetX - r.startX) * 0.045;
                r.mat.opacity = Math.sin(r.progress * Math.PI) * 0.95;
            }
        }

        // Advance active GPU firework bursts with live bass/high modulation
        const chromAmt = Math.min(1.6, config.chromaticSplit + tension * 0.45 + dropImpact * 0.75 + smoothBass * 0.25);
        for (let i = 0; i < POOL_SIZE; i++) {
            const s = shells[i];
            if (s.age < 0) continue;
            s.age += dt * (0.96 + tension * 0.22);
            s.mat.uniforms.uAge.value = s.age;
            s.mat.uniforms.uPersistence.value = config.trailPersistence;
            s.mat.uniforms.uChromatic.value = chromAmt;
            s.mat.uniforms.uBass.value = smoothBass;
            s.mat.uniforms.uHigh.value = smoothHigh;

            if (s.age < 0.46) {
                const f = 1.0 - (s.age / 0.46);
                s.flareMat.opacity = f * f * 0.92;
                const sc = (1.6 + (1.0 - f) * 7.8) * s.mat.uniforms.uScale.value;
                s.flare.scale.set(sc, sc, 1);
            } else if (s.flare.visible) {
                s.flareMat.opacity = 0.0;
                s.flare.visible = false;
            }

            if (s.age > 5.8) {
                s.age = -1.0;
                s.mat.uniforms.uAge.value = -1.0;
                s.points.visible = false;
                s.flare.visible = false;
            }
        }

        skyFlash = Math.max(0, skyFlash - dt * 1.45);
    }

    function updateConfig(patch = {}) {
        Object.assign(config, patch);
    }

    function reset() {
        beatAccum = 0.0;
        lastBeatInt = -1;
        skyFlash = 0.0;
        for (let i = 0; i < POOL_SIZE; i++) {
            shells[i].age = -1.0;
            shells[i].mat.uniforms.uAge.value = -1.0;
            shells[i].flareMat.opacity = 0.0;
            shells[i].points.visible = false;
            shells[i].flare.visible = false;
        }
        for (let i = 0; i < ROCKET_POOL; i++) {
            rockets[i].active = false;
            rockets[i].mat.opacity = 0.0;
            rockets[i].mesh.visible = false;
        }
        fireDropSalvo(1.08);
    }

    function getHueColor(time, bpm = 126) {
        _tmpColor.copy(_flashColor);
        if (skyFlash > 0.18) return '#' + _tmpColor.getHexString();
        const step = Math.floor((time * (bpm / 60)) % 4);
        const hues = ['#ffd56b', '#ff7b29', '#ff3d6e', '#fff3cc'];
        return hues[step % hues.length];
    }

    return {
        update,
        onResize: () => {},
        updateConfig,
        getConfig: () => ({ ...config }),
        fireDropSalvo,
        reset,
        getHueColor
    };
}
