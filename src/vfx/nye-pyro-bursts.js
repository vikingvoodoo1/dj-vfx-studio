// =============================================================================
// BEAT-TRIGGERED PYROTECHNIC BURSTS (FX 33 / SCENE 34)
// Musical 4-Bar Build-Up Launch -> Drop Detonation Fireworks Engine:
//   - Maps mortar shell launches strictly to 4-bar (16-beat) musical build-ups
//     with ascending whistling golden spark trails, detonating squarely on the
//     downbeat / drop (or immediately on manual Drop Release / heavy bass impact).
//   - GPU Vertex-Shader Pyrotechnic Pool (8 simultaneous shells x 280 embers =
//     2,240 GPU particles): spherical chrysanthemum, golden willow, palm ring,
//     and double-ring bursts with parabolic gravity, drag decay, long-persistence
//     golden-hour ember tails, and per-particle RGB chromatic aberration fringe.
//   - Atmospheric midnight city skyline + shimmering golden water horizon
//     (zero vnoise bloat, zero exp(-pow), zero per-frame GC allocations).
// =============================================================================

import * as THREE from 'three';

const DEFAULT_CONFIG = {
    palette: 'golden_hour', // 'golden_hour' | 'champagne_royal' | 'neon_tokyo'
    trailPersistence: 0.85,
    chromaticSplit: 0.72,
    skylineVisible: true,
    barsPerVolley: 4
};

const PYRO_PALETTES = {
    golden_hour: [
        [0xffd56b, 0xff7b29, 0xfff3cc],
        [0xffb84d, 0xff3d6e, 0xffe8a3],
        [0xffe082, 0xf97316, 0x93c5fd],
        [0xffc44d, 0xe879f9, 0xfffbeb]
    ],
    champagne_royal: [
        [0xfef08a, 0xf59e0b, 0xffffff],
        [0x93c5fd, 0x3b82f6, 0xfde68a],
        [0xfda4af, 0xf43f5e, 0xfff1c1],
        [0xe2e8f0, 0xfbbf24, 0x38bdf8]
    ],
    neon_tokyo: [
        [0x22d3ee, 0xf43f5e, 0xfef08a],
        [0xe879f9, 0x6366f1, 0xfff1f2],
        [0x34d399, 0x38bdf8, 0xfde047],
        [0xfb7185, 0xf59e0b, 0xe0f2fe]
    ]
};

// Backdrop Midnight Sky + Subtle Horizon Water Reflection Shader (ultra-fast ALU)
const PyroSkyWaterShader = {
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform float uTime;
        uniform float uFlash;
        uniform float uTension;
        uniform vec3 uFlashColor;
        varying vec2 vUv;

        void main() {
            float horizon = 0.24;
            if (vUv.y >= horizon) {
                // Deep midnight zenith fading to warm golden-hour atmospheric haze
                float skyT = (vUv.y - horizon) / (1.0 - horizon);
                vec3 zenith = vec3(0.015, 0.015, 0.055);
                vec3 lowSky = vec3(0.08, 0.045, 0.11);
                vec3 col = mix(lowSky, zenith, pow(skyT, 0.72));

                // Pyro illumination bounce in upper clouds
                float cloudWave = 0.5 + 0.5 * sin(vUv.x * 7.5 + uTime * 0.25) * cos(vUv.y * 9.0 - uTime * 0.18);
                col += uFlashColor * (uFlash * 0.32 + uTension * 0.08) * (0.45 + 0.55 * cloudWave) * (1.0 - skyT * 0.6);
                gl_FragColor = vec4(col, 1.0);
            } else {
                // Shimmering midnight water reflection below horizon
                float wt = 1.0 - (vUv.y / horizon);
                float ripple = sin(vUv.x * 42.0 + uTime * 2.8 + wt * 18.0) * cos(vUv.x * 19.0 - uTime * 1.9);
                vec3 waterBase = mix(vec3(0.045, 0.03, 0.075), vec3(0.01, 0.01, 0.025), wt);
                float glint = smoothstep(0.55, 0.98, 0.5 + 0.5 * ripple) * (1.0 - wt * 0.75);
                vec3 col = waterBase + uFlashColor * (glint * (0.35 + uFlash * 1.25 + uTension * 0.35));
                gl_FragColor = vec4(col, 1.0);
            }
        }
    `
};

// GPU Vertex-Shader Firework Burst with Long-Persistence Golden Trails + Chromatic Fringe
const PyroBurstShader = {
    vertexShader: `
        attribute vec3 aDir;
        attribute float aTrailIdx;   // 0.0 = bright ember head, 0.1..1.0 = trailing tail
        attribute float aRand;
        uniform float uAge;          // seconds since detonation (< 0 = hidden)
        uniform float uPersistence;  // 0.4 .. 1.0
        uniform float uScale;
        uniform float uBurstType;    // 0 = chrysanthemum, 1 = golden willow, 2 = double ring
        varying float vAlpha;
        varying float vTrail;
        varying float vRand;

        void main() {
            if (uAge < 0.0) {
                gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
                gl_PointSize = 0.0;
                vAlpha = 0.0;
                return;
            }

            float maxLife = 2.4 + uPersistence * 2.2;
            // Trail particles sample an earlier moment in time to create long glowing streaks!
            float lag = aTrailIdx * (0.14 + uPersistence * 0.22);
            float t = max(0.0, uAge - lag);
            float lifeNorm = t / maxLife;

            if (lifeNorm >= 1.0) {
                gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
                gl_PointSize = 0.0;
                vAlpha = 0.0;
                return;
            }

            // Air-drag radial expansion (algebraic 1 - 1/(1 + k*t) avoids exp!)
            float drag = 1.0 - 1.0 / (1.0 + t * 2.35);
            float speed = (3.8 + aRand * 2.8) * uScale;
            vec3 dir = aDir;
            if (uBurstType > 1.5) {
                // Double equatorial ring + core
                dir.y *= 0.32;
                dir = normalize(dir);
            }
            vec3 pos = dir * (drag * speed);

            // Gravity droop (willow droops further for graceful golden-hour weeping embers)
            float grav = (uBurstType > 0.5 && uBurstType < 1.5) ? 1.55 : 0.95;
            pos.y -= grav * t * t;

            // Gentle micro-flutter on lingering embers
            pos.x += sin(t * 5.0 + aRand * 31.4) * 0.12 * lifeNorm;

            vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
            gl_Position = projectionMatrix * mvPosition;

            float headBoost = 1.0 - aTrailIdx * 0.68;
            float fade = (1.0 - smoothstep(0.45, 1.0, lifeNorm)) * smoothstep(0.0, 0.04, uAge);
            float twinkle = 0.72 + 0.28 * sin(uAge * 24.0 + aRand * 62.8);
            vAlpha = fade * headBoost * twinkle;
            vTrail = aTrailIdx;
            vRand = aRand;

            float baseSize = mix(22.0, 9.0, aTrailIdx) * (1.0 - lifeNorm * 0.45);
            gl_PointSize = clamp(baseSize * (16.0 / max(3.0, -mvPosition.z)), 1.5, 44.0);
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

        void main() {
            if (vAlpha < 0.01) discard;
            vec2 p = gl_PointCoord - 0.5;
            float r2 = dot(p, p);
            if (r2 > 0.25) discard;

            // Algebraic chromatic aberration split across red / green / blue lobes
            vec2 shift = vec2(uChromatic * 0.09, uChromatic * 0.035);
            float dR = dot(p - shift, p - shift);
            float dG = r2;
            float dB = dot(p + shift, p + shift);

            float gR = 1.0 / (1.0 + dR * 32.0 + dR * dR * 260.0);
            float gG = 1.0 / (1.0 + dG * 34.0 + dG * dG * 280.0);
            float gB = 1.0 / (1.0 + dB * 32.0 + dB * dB * 260.0);

            vec3 baseCol = mix(uColorCore, uColorMid, smoothstep(0.0, 0.45, vTrail));
            baseCol = mix(baseCol, uColorEmber, smoothstep(0.35, 1.0, vTrail));

            vec3 chromCol = vec3(
                baseCol.r * gR * 1.25,
                baseCol.g * gG * 1.10,
                baseCol.b * gB * 1.25
            );
            float alpha = clamp(max(gR, max(gG, gB)) * vAlpha, 0.0, 1.0);
            gl_FragColor = vec4(chromCol * (1.35 + (1.0 - vTrail) * 0.65), alpha);
        }
    `
};

// Pre-baked dark skyline silhouette texture (baked once at init)
function createSkylineTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 512, 128);
    ctx.fillStyle = '#04040a';

    let x = 0;
    let seed = 17;
    while (x < 512) {
        seed = (seed * 16807) % 2147483647;
        const w = 14 + (seed % 26);
        seed = (seed * 16807) % 2147483647;
        const h = 24 + (seed % 76);
        ctx.fillRect(x, 128 - h, w - 2, h);

        // Warm miniature window lights
        ctx.fillStyle = 'rgba(255, 214, 128, 0.55)';
        for (let wy = 128 - h + 6; wy < 120; wy += 9) {
            for (let wx = x + 3; wx < x + w - 5; wx += 5) {
                seed = (seed * 16807) % 2147483647;
                if ((seed % 5) === 0) ctx.fillRect(wx, wy, 2.5, 4);
            }
        }
        ctx.fillStyle = '#04040a';
        x += w;
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
}

// Build reusable burst particle geometry (56 rays x 5 trail segments = 280 points per shell)
function createBurstGeometry() {
    const rays = 56;
    const trailSteps = 5;
    const total = rays * trailSteps;
    const positions = new Float32Array(total * 3);
    const dirs = new Float32Array(total * 3);
    const trailIdx = new Float32Array(total);
    const rands = new Float32Array(total);

    const goldenAngle = Math.PI * (3.0 - Math.sqrt(5.0));
    let ptr = 0;
    for (let i = 0; i < rays; i++) {
        // Uniform Fibonacci sphere distribution with organic jitter
        const y = 1.0 - (i / (rays - 1)) * 2.0;
        const rad = Math.sqrt(Math.max(0, 1.0 - y * y));
        const theta = goldenAngle * i + (Math.random() - 0.5) * 0.25;
        const dx = Math.cos(theta) * rad;
        const dy = y;
        const dz = Math.sin(theta) * rad * 0.65;
        const rSeed = Math.random();

        for (let s = 0; s < trailSteps; s++) {
            dirs[ptr * 3] = dx;
            dirs[ptr * 3 + 1] = dy;
            dirs[ptr * 3 + 2] = dz;
            trailIdx[ptr] = s / (trailSteps - 1);
            rands[ptr] = rSeed;
            ptr++;
        }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aDir', new THREE.BufferAttribute(dirs, 3));
    geo.setAttribute('aTrailIdx', new THREE.BufferAttribute(trailIdx, 1));
    geo.setAttribute('aRand', new THREE.BufferAttribute(rands, 1));
    return geo;
}

export function createNyePyroBurstsScene(rootGroup, { camera, starburstTex } = {}) {
    const config = { ...DEFAULT_CONFIG };
    const _flashColor = new THREE.Color(0xffb84d);
    const _tmpColor = new THREE.Color();

    // Fullscreen sky + water backdrop plane
    const skyWaterMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uFlash: { value: 0 },
            uTension: { value: 0 },
            uFlashColor: { value: _flashColor.clone() }
        },
        vertexShader: PyroSkyWaterShader.vertexShader,
        fragmentShader: PyroSkyWaterShader.fragmentShader,
        depthWrite: false
    });
    const skyPlane = new THREE.Mesh(new THREE.PlaneGeometry(42, 24), skyWaterMat);
    skyPlane.position.z = -9.0;
    rootGroup.add(skyPlane);

    // Skyline silhouette right on the horizon line
    const skylineMat = new THREE.MeshBasicMaterial({
        map: createSkylineTexture(),
        transparent: true,
        depthWrite: false
    });
    const skylineMesh = new THREE.Mesh(new THREE.PlaneGeometry(36, 4.2), skylineMat);
    skylineMesh.position.set(0, -3.55, -7.8);
    rootGroup.add(skylineMesh);

    // Shared burst geometry across 8 reusable pyrotechnic shells (only 8 draw calls!)
    const sharedBurstGeo = createBurstGeometry();
    const POOL_SIZE = 8;
    const shells = [];

    // Rising mortar rocket sprite pool (6 simultaneous rockets during 4-bar build-up)
    const ROCKET_POOL = 6;
    const rockets = [];

    for (let i = 0; i < POOL_SIZE; i++) {
        const mat = new THREE.ShaderMaterial({
            uniforms: {
                uAge: { value: -1.0 },
                uPersistence: { value: config.trailPersistence },
                uScale: { value: 1.0 },
                uBurstType: { value: i % 3 },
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
        rootGroup.add(points);

        // Detonation flash sprite + expanding golden shockwave ring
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
        // Ascending comet streak (stretched vertical quad)
        const rMat = new THREE.MeshBasicMaterial({
            color: 0xffe599,
            transparent: true,
            opacity: 0.0,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const rMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 1.85), rMat);
        rootGroup.add(rMesh);
        rockets.push({
            mesh: rMesh,
            mat: rMat,
            active: false,
            progress: 0,
            duration: 1.2,
            startX: 0,
            targetX: 0,
            targetY: 2.0,
            targetZ: -2.0,
            scale: 1.0,
            colorSetIdx: 0
        });
    }

    let nextShellIdx = 0;
    let nextRocketIdx = 0;
    let beatAccum = 0.0;
    let lastBeatInt = -1;
    let skyFlash = 0.0;
    let colorCounter = 0;
    let lastDropTrigger = 0;

    function detonateAt(x, y, z, scale, colorSetIdx, burstType) {
        const palList = PYRO_PALETTES[config.palette] || PYRO_PALETTES.golden_hour;
        const colors = palList[colorSetIdx % palList.length];
        const s = shells[nextShellIdx];
        nextShellIdx = (nextShellIdx + 1) % POOL_SIZE;

        s.points.position.set(x, y, z);
        s.flare.position.set(x, y, z + 0.15);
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

    function launchRocket(targetX, targetY, durationSec, scale, colorSetIdx) {
        const r = rockets[nextRocketIdx];
        nextRocketIdx = (nextRocketIdx + 1) % ROCKET_POOL;
        r.active = true;
        r.progress = 0.0;
        r.duration = Math.max(0.35, durationSec);
        r.startX = targetX * 0.72 + (Math.random() - 0.5) * 1.4;
        r.targetX = targetX;
        r.targetY = targetY;
        r.targetZ = -1.5 - Math.random() * 3.5;
        r.scale = scale;
        r.colorSetIdx = colorSetIdx;
    }

    function fireDropSalvo(intensity = 1.0) {
        // Grand symmetrical 3-shell drop detonation right on beat 1!
        const c0 = colorCounter++;
        detonateAt(0.0, 2.3, -1.8, 1.32 * intensity, c0, 0);
        detonateAt(-5.4, 1.35, -2.8, 1.05 * intensity, c0 + 1, 1);
        detonateAt(5.4, 1.35, -2.8, 1.05 * intensity, c0 + 2, 2);
    }

    function fitBackdrop() {
        if (!camera) return;
        const dist = Math.abs(camera.position.z - skyPlane.position.z);
        const vFov = THREE.MathUtils.degToRad(camera.fov);
        const h = 2 * Math.tan(vFov / 2) * dist * 1.18;
        const w = h * (camera.aspect || 1.77);
        skyPlane.scale.set(w / 42, h / 24, 1);
    }

    function update(delta, elapsedTime, audio = {}, currentBPM = 126) {
        const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
        const bpm = Math.max(60, Math.min(200, currentBPM || 126));
        const secPerBeat = 60.0 / bpm;
        const show = audio.showState || {};
        const tension = show.tension || 0;
        const dropImpact = show.dropImpact || 0;
        const energyTier = show.energyTier || 'peak';
        const tierMult = energyTier === 'warmup' ? 0.65 : (energyTier === 'midnight' ? 1.35 : 1.0);

        const bass = audio.bassImpact || audio.smoothedBass || 0;
        const isOnset = Boolean(audio.isOnset);

        // Track 4-bar musical phrase (16 beats = 4 bars)
        beatAccum += dt / secPerBeat;
        const beatInt = Math.floor(beatAccum);
        const totalPhraseBeats = Math.max(4, (config.barsPerVolley || 4) * 4);
        const beatInPhrase = beatInt % totalPhraseBeats;

        // Fire grand drop detonation immediately when manual Drop Release fires!
        if (dropImpact > 0.82 && (elapsedTime - lastDropTrigger) > 0.35) {
            lastDropTrigger = elapsedTime;
            fireDropSalvo(1.25);
        }

        if (beatInt !== lastBeatInt) {
            lastBeatInt = beatInt;

            // 4-Bar Build-Up Launch Choreography -> Detonates squarely on Beat 0 (Drop)!
            if (beatInPhrase === 0) {
                // Downbeat / Drop: grand finale burst!
                fireDropSalvo(energyTier === 'warmup' ? 0.85 : (energyTier === 'midnight' ? 1.30 : 1.08));
            } else if (beatInPhrase === totalPhraseBeats - 2) {
                // 2 beats before drop: launch 3 converged shells timed to detonate squarely on the drop!
                const flight = secPerBeat * 2.0;
                launchRocket(0.0, 2.5, flight, 1.25 * tierMult, colorCounter++);
                launchRocket(-5.2, 1.5, flight, 1.0 * tierMult, colorCounter++);
                launchRocket(5.2, 1.5, flight, 1.0 * tierMult, colorCounter++);
            } else if (beatInPhrase % 4 === 0 && energyTier !== 'warmup') {
                // Accent shell launches on bar markers (bars 2, 3) timed to burst on next bar
                const side = ((beatInPhrase / 4) % 2 === 0) ? -1 : 1;
                launchRocket(side * (3.4 + Math.random() * 3.8), 1.4 + Math.random() * 2.2, secPerBeat * 2.0, 0.92 * tierMult, colorCounter++);
            } else if (tension > 0.35 && beatInPhrase % 2 === 0) {
                // During manual Tension build-up snare roll: rapid rising build-up shells!
                launchRocket((Math.random() - 0.5) * 11.0, 0.9 + Math.random() * 3.0, secPerBeat * 1.4, 0.85 + tension * 0.35, colorCounter++);
            } else if (energyTier === 'midnight' && beatInPhrase % 2 === 1) {
                // Midnight Climax continuous celebratory aerial shells
                launchRocket((Math.random() - 0.5) * 12.5, 0.8 + Math.random() * 3.2, secPerBeat * 1.5, 1.05, colorCounter++);
            }
        }

        // Extra punchy side-burst on strong unexpected bass onset
        if (isOnset && bass > 0.82 && (elapsedTime - lastDropTrigger) > 0.65 && energyTier !== 'warmup') {
            lastDropTrigger = elapsedTime;
            detonateAt((Math.random() - 0.5) * 11.5, 0.8 + Math.random() * 2.8, -2.5, 0.95, colorCounter++, Math.floor(Math.random() * 3));
        }

        // Update ascending build-up rockets
        for (let i = 0; i < ROCKET_POOL; i++) {
            const r = rockets[i];
            if (!r.active) continue;
            r.progress += dt / r.duration;
            if (r.progress >= 1.0) {
                r.active = false;
                r.mat.opacity = 0.0;
                detonateAt(r.targetX, r.targetY, r.targetZ, r.scale, r.colorSetIdx, i % 3);
            } else {
                const ease = 1.0 - Math.pow(1.0 - r.progress, 2.0);
                const x = THREE.MathUtils.lerp(r.startX, r.targetX, ease);
                const y = THREE.MathUtils.lerp(-4.8, r.targetY, ease);
                r.mesh.position.set(x, y, r.targetZ);
                r.mesh.rotation.z = -(r.targetX - r.startX) * 0.04;
                r.mat.opacity = Math.sin(r.progress * Math.PI) * 0.92;
            }
        }

        // Advance active GPU firework bursts
        const chromAmt = Math.min(1.8, config.chromaticSplit + tension * 0.5 + dropImpact * 0.9);
        for (let i = 0; i < POOL_SIZE; i++) {
            const s = shells[i];
            if (s.age < 0) continue;
            s.age += dt * (0.95 + tension * 0.25);
            s.mat.uniforms.uAge.value = s.age;
            s.mat.uniforms.uPersistence.value = config.trailPersistence;
            s.mat.uniforms.uChromatic.value = chromAmt;

            // Brief intense starburst detonation flash
            if (s.age < 0.48) {
                const f = 1.0 - (s.age / 0.48);
                s.flareMat.opacity = f * f * 0.95;
                const sc = (1.5 + (1.0 - f) * 7.5) * s.mat.uniforms.uScale.value;
                s.flare.scale.set(sc, sc, 1);
            } else {
                s.flareMat.opacity = 0.0;
            }

            if (s.age > 5.2) {
                s.age = -1.0;
                s.mat.uniforms.uAge.value = -1.0;
            }
        }

        skyFlash = Math.max(0, skyFlash - dt * 1.45);
        skyWaterMat.uniforms.uTime.value = elapsedTime;
        skyWaterMat.uniforms.uFlash.value = skyFlash + dropImpact * 0.85;
        skyWaterMat.uniforms.uTension.value = tension;
        skyWaterMat.uniforms.uFlashColor.value.lerp(_flashColor, 0.14);
        skylineMesh.visible = Boolean(config.skylineVisible);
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
        }
        for (let i = 0; i < ROCKET_POOL; i++) {
            rockets[i].active = false;
            rockets[i].mat.opacity = 0.0;
        }
        // Immediate opening burst so scene is vibrant the instant it's selected
        fireDropSalvo(1.0);
    }

    function getHueColor(time, bpm = 126) {
        _tmpColor.copy(_flashColor);
        if (skyFlash > 0.18) return '#' + _tmpColor.getHexString();
        const step = Math.floor((time * (bpm / 60)) % 4);
        const hues = ['#ffd56b', '#ff7b29', '#ff3d6e', '#fff3cc'];
        return hues[step % hues.length];
    }

    fitBackdrop();

    return {
        update,
        onResize: fitBackdrop,
        updateConfig,
        getConfig: () => ({ ...config }),
        fireDropSalvo,
        reset,
        getHueColor
    };
}
