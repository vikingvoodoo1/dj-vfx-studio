// =============================================================================
// KINETIC TYPOGRAPHY & YEAR MORPH: 2026 -> 2027 (FX 36 / SCENE 37)
// Broadcast-Quality Metallic 3D Sharded Typography Scene:
//   - Bold metallic 3D typography ("2026" morphing seamlessly into "2027")
//     sculpted from 460 beveled 3D metallic gold/platinum geometric prism shards
//     (single InstancedMesh draw call with silverGlassEnvMap metallic reflections).
//   - Fractures explosively into tumbling 3D geometric shards on breakdown hits,
//     snare-roll Tension, or phrase transitions — then magnetically reassembles
//     cleanly right on the beat!
//   - Sweeping broadcast anamorphic lens flares (anamorphicFlareTex + starburstTex)
//     and subtle low-ALU broadcast film grain & vignette pass.
//   - Zero per-frame GC allocations, zero CPU particle uploads, locked 60 FPS.
// =============================================================================

import * as THREE from 'three';

function getAutoYearPair() {
    const yr = new Date().getFullYear();
    return { fromYear: String(yr), toYear: String(yr + 1) };
}

const initialYears = getAutoYearPair();
const DEFAULT_CONFIG = {
    finish: 'broadcast_gold', // 'broadcast_gold' | 'platinum_ice' | 'champagne_crimson'
    autoYear: true,           // Defaults to currentYear -> currentYear+1 (auto-rolls Jan 1!)
    fromYear: initialYears.fromYear,
    toYear: initialYears.toYear,
    morphBars: 4,             // Auto-morph cadence in musical bars
    filmGrain: 0.35,
    lensFlareIntensity: 1.0
};

const MORPH_FINISHES = {
    broadcast_gold: {
        metal: 0xf6c95e,
        emissive: 0x3a2204,
        accent: 0xfff0b3,
        flare: 0xffd56b,
        bgCenter: 0x140d05,
        bgEdge: 0x030307
    },
    platinum_ice: {
        metal: 0xe2e8f0,
        emissive: 0x0c1e36,
        accent: 0x7dd3fc,
        flare: 0x93c5fd,
        bgCenter: 0x071324,
        bgEdge: 0x02040a
    },
    champagne_crimson: {
        metal: 0xfbbf72,
        emissive: 0x3b0816,
        accent: 0xfb7185,
        flare: 0xf43f5e,
        bgCenter: 0x1a060e,
        bgEdge: 0x050205
    }
};

// Sample bold typographic glyph pixel grid ONCE at init into exact 3D shard target coords
function sampleTextToShardTargets(text, count, worldW = 14.4, worldH = 5.2) {
    const c = document.createElement('canvas');
    c.width = 320;
    c.height = 112;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 94px "Arial Black", "Impact", "Helvetica Neue", sans-serif';
    ctx.fillText(text, c.width * 0.5, c.height * 0.53);

    const img = ctx.getImageData(0, 0, c.width, c.height).data;
    const hits = [];
    // Deterministic stride scan so glyph strokes stay evenly & crisply filled
    for (let y = 2; y < c.height - 2; y += 3) {
        for (let x = 2; x < c.width - 2; x += 3) {
            const alpha = img[(y * c.width + x) * 4 + 3];
            if (alpha > 110) {
                const nx = (x / c.width) - 0.5;
                const ny = 0.5 - (y / c.height);
                hits.push([nx * worldW, ny * worldH]);
            }
        }
    }

    const outX = new Float32Array(count);
    const outY = new Float32Array(count);
    const outZ = new Float32Array(count);
    if (hits.length === 0) return { x: outX, y: outY, z: outZ };

    // Evenly subsample across all hit coordinates so the full 4 digits stay bold & solid
    for (let i = 0; i < count; i++) {
        const idx = Math.floor((i / count) * hits.length);
        const pt = hits[idx];
        outX[i] = pt[0];
        outY[i] = pt[1];
        // Slight metallic facet relief depth
        outZ[i] = (((i * 7) % 11) - 5) * 0.032;
    }
    return { x: outX, y: outY, z: outZ };
}

// Broadcast Studio Backdrop + Subtle Film Grain & Cinematic Vignette Shader
const BroadcastGrainBackdropShader = {
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform float uTime;
        uniform float uEnergy;
        uniform float uFracture;
        uniform float uGrain;
        uniform vec3 uBgCenter;
        uniform vec3 uBgEdge;
        uniform vec3 uAccent;
        varying vec2 vUv;

        void main() {
            vec2 p = vUv - 0.5;
            float r2 = dot(p, p);
            vec3 col = mix(uBgCenter, uBgEdge, smoothstep(0.02, 0.42, r2));

            // Horizontal broadcast light horizon glow behind the metallic year
            float barK2 = (p.y * 8.5) * (p.y * 8.5);
            float barGlow = 1.0 / (1.0 + barK2 + 0.42 * barK2 * barK2);
            col += uAccent * barGlow * (0.14 + uEnergy * 0.22 + uFracture * 0.28);

            // Fast broadcast film grain (1 trig hash, negligible ALU)
            float grain = fract(sin(dot(vUv * 420.0 + fract(uTime * 19.3) * 100.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
            col += grain * (0.045 * uGrain);

            gl_FragColor = vec4(max(col, 0.0), 1.0);
        }
    `
};

// GPU Vertex-Shader Ambient Gold Sparks / Shimmer Dust (zero CPU particle upload)
const YearDustShader = {
    vertexShader: `
        attribute float aSeed;
        uniform float uTime;
        uniform float uFracture;
        uniform float uTension;
        varying float vAlpha;

        void main() {
            float t = fract(aSeed + uTime * (0.05 + uTension * 0.14));
            float x = (fract(aSeed * 17.31) - 0.5) * 24.0 + sin(uTime * 0.9 + aSeed * 31.4) * 0.8;
            float y = mix(-7.5, 7.5, t);
            float z = -4.5 + fract(aSeed * 29.7) * 9.0 + uFracture * 2.5 * sin(aSeed * 40.0);

            vec4 mvPos = modelViewMatrix * vec4(x, y, z, 1.0);
            gl_Position = projectionMatrix * mvPos;
            gl_PointSize = clamp((7.0 + fract(aSeed * 11.1) * 14.0) * (14.0 / max(2.0, -mvPos.z)), 1.5, 26.0);
            vAlpha = sin(t * 3.14159) * (0.28 + uFracture * 0.45 + uTension * 0.35);
        }
    `,
    fragmentShader: `
        uniform vec3 uColor;
        varying float vAlpha;

        void main() {
            vec2 p = gl_PointCoord - 0.5;
            float d2 = dot(p, p);
            if (d2 > 0.25) discard;
            float g = 1.0 / (1.0 + d2 * 30.0 + d2 * d2 * 240.0);
            gl_FragColor = vec4(uColor * 1.4, g * vAlpha);
        }
    `
};

export function createNyeKineticYearMorphScene(rootGroup, {
    camera,
    silverGlassEnvMap,
    anamorphicFlareTex,
    starburstTex
} = {}) {
    const config = { ...DEFAULT_CONFIG };
    let fin = MORPH_FINISHES[config.finish];

    // Pre-allocated scratch helpers (ZERO per-frame GC allocations in update())
    const _dummy = new THREE.Object3D();

    // 2 crisp studio key lights for beveled metallic typography
    const keyLight = new THREE.PointLight(0xfff1cc, 4.2, 42);
    keyLight.position.set(8.0, 6.0, 14.0);
    rootGroup.add(keyLight);

    const fillLight = new THREE.PointLight(0x93c5fd, 2.2, 38);
    fillLight.position.set(-9.0, -5.0, 12.0);
    rootGroup.add(fillLight);

    // Broadcast backdrop with subtle film grain
    const bgMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uEnergy: { value: 0.3 },
            uFracture: { value: 0 },
            uGrain: { value: config.filmGrain },
            uBgCenter: { value: new THREE.Color(fin.bgCenter) },
            uBgEdge: { value: new THREE.Color(fin.bgEdge) },
            uAccent: { value: new THREE.Color(fin.accent) }
        },
        vertexShader: BroadcastGrainBackdropShader.vertexShader,
        fragmentShader: BroadcastGrainBackdropShader.fragmentShader,
        depthWrite: false
    });
    const bgPlane = new THREE.Mesh(new THREE.PlaneGeometry(42, 24), bgMat);
    bgPlane.position.z = -8.5;
    rootGroup.add(bgPlane);

    // 460 Sculpted Beveled 3D Metallic Typography Shards (single InstancedMesh draw call!)
    const SHARD_COUNT = 460;
    const shardGeo = new THREE.CylinderGeometry(0.18, 0.22, 0.32, 6);
    shardGeo.rotateX(Math.PI * 0.5);
    const shardMat = new THREE.MeshStandardMaterial({
        color: fin.metal,
        emissive: fin.emissive,
        emissiveIntensity: 0.42,
        metalness: 0.96,
        roughness: 0.14,
        envMap: silverGlassEnvMap || null,
        envMapIntensity: 2.4
    });
    const textRig = new THREE.Group();
    rootGroup.add(textRig);

    const shardMesh = new THREE.InstancedMesh(shardGeo, shardMat, SHARD_COUNT);
    textRig.add(shardMesh);

    let targetsA = sampleTextToShardTargets(config.fromYear, SHARD_COUNT);
    let targetsB = sampleTextToShardTargets(config.toYear, SHARD_COUNT);

    // Pre-allocated deterministic fracture scatter vectors per shard
    const scatterX = new Float32Array(SHARD_COUNT);
    const scatterY = new Float32Array(SHARD_COUNT);
    const scatterZ = new Float32Array(SHARD_COUNT);
    const spinRateX = new Float32Array(SHARD_COUNT);
    const spinRateY = new Float32Array(SHARD_COUNT);
    const shardSeed = new Float32Array(SHARD_COUNT);

    for (let i = 0; i < SHARD_COUNT; i++) {
        const ang = (i * 2.39996) % (Math.PI * 2);
        const rad = 2.8 + (Math.sin(i * 12.9898) * 0.5 + 0.5) * 7.5;
        scatterX[i] = Math.cos(ang) * rad;
        scatterY[i] = Math.sin(ang) * rad * 0.62;
        scatterZ[i] = (Math.cos(i * 7.13) * 0.5 + 0.15) * 8.5;
        spinRateX[i] = ((i % 7) - 3) * 1.65;
        spinRateY[i] = ((i % 5) - 2) * 1.95;
        shardSeed[i] = (i % 100) / 100.0;
    }

    // Sweeping Broadcast Anamorphic Lens Flares (2 additive sprites)
    const anamorphicMat = new THREE.SpriteMaterial({
        map: anamorphicFlareTex || starburstTex || null,
        color: fin.flare,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const anamorphicFlare = new THREE.Sprite(anamorphicMat);
    anamorphicFlare.position.set(0, 0, 1.8);
    anamorphicFlare.scale.set(18.0, 2.8, 1);
    rootGroup.add(anamorphicFlare);

    const glintMat = new THREE.SpriteMaterial({
        map: starburstTex || null,
        color: 0xffffff,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const glintSprite = new THREE.Sprite(glintMat);
    glintSprite.position.set(3.2, 1.4, 2.0);
    glintSprite.scale.set(4.5, 4.5, 1);
    rootGroup.add(glintSprite);

    // 520 GPU Ambient Metallic Spark Dust
    const DUST_COUNT = 520;
    const dustGeo = new THREE.BufferGeometry();
    const dustPos = new Float32Array(DUST_COUNT * 3);
    const dustSeed = new Float32Array(DUST_COUNT);
    for (let i = 0; i < DUST_COUNT; i++) dustSeed[i] = Math.random();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeed, 1));

    const dustMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uFracture: { value: 0 },
            uTension: { value: 0 },
            uColor: { value: new THREE.Color(fin.flare) }
        },
        vertexShader: YearDustShader.vertexShader,
        fragmentShader: YearDustShader.fragmentShader,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
    });
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    rootGroup.add(dustPoints);

    // Morph & fracture kinetic state
    let beatAccum = 0.0;
    let lastBeatIdx = -1;
    let morphBlend = 0.0;       // 0.0 = "2026", 1.0 = "2027"
    let targetMorph = 0.0;      // toggles 0 <-> 1 on phrase drops (locks to 1 at Midnight!)
    let fractureAmt = 0.0;      // 0 = crisp assembled typography, 1 = shattered 3D shard cloud
    let beatSnapFlash = 0.0;

    let activeFromYear = config.fromYear;
    let activeToYear = config.toYear;
    let lastYearCheckMs = 0;

    function resolveActiveYears() {
        if (config.autoYear !== false) {
            const pair = getAutoYearPair();
            return { from: pair.fromYear, to: pair.toYear };
        }
        return {
            from: String(config.fromYear || initialYears.fromYear).trim().slice(0, 8) || initialYears.fromYear,
            to: String(config.toYear || initialYears.toYear).trim().slice(0, 8) || initialYears.toYear
        };
    }

    function rebuildTypography() {
        const yrs = resolveActiveYears();
        activeFromYear = yrs.from;
        activeToYear = yrs.to;
        targetsA = sampleTextToShardTargets(activeFromYear, SHARD_COUNT);
        targetsB = sampleTextToShardTargets(activeToYear, SHARD_COUNT);
    }

    function applyFinish() {
        fin = MORPH_FINISHES[config.finish] || MORPH_FINISHES.broadcast_gold;
        shardMat.color.setHex(fin.metal);
        shardMat.emissive.setHex(fin.emissive);
        bgMat.uniforms.uBgCenter.value.setHex(fin.bgCenter);
        bgMat.uniforms.uBgEdge.value.setHex(fin.bgEdge);
        bgMat.uniforms.uAccent.value.setHex(fin.accent);
        anamorphicMat.color.setHex(fin.flare);
        dustMat.uniforms.uColor.value.setHex(fin.flare);
    }

    function fitBackdrop() {
        if (!camera) return;
        const dist = Math.abs(camera.position.z - bgPlane.position.z);
        const vFov = THREE.MathUtils.degToRad(camera.fov);
        const h = 2 * Math.tan(vFov / 2) * dist * 1.18;
        const w = h * (camera.aspect || 1.77);
        bgPlane.scale.set(w / 42, h / 24, 1);
    }

    function update(delta, elapsedTime, audio = {}, currentBPM = 126) {
        const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
        const nowMs = performance.now();
        if (config.autoYear !== false && (nowMs - lastYearCheckMs) > 5000) {
            lastYearCheckMs = nowMs;
            const yrs = resolveActiveYears();
            if (yrs.from !== activeFromYear || yrs.to !== activeToYear) {
                rebuildTypography();
            }
        }
        const bpm = Math.max(60, Math.min(200, currentBPM || 126));
        const show = audio.showState || {};
        const tension = show.tension || 0;
        const dropImpact = show.dropImpact || 0;
        const energyTier = show.energyTier || 'peak';
        const isMidnight = Boolean(show.isMidnightClimax);

        const rawBass = audio.bassImpact || audio.smoothedBass || 0;
        const rawOverall = audio.overall || 0;
        const hasAudio = (rawBass + rawOverall) > 0.04;
        const beatPhase = (elapsedTime * (bpm / 60)) % 1.0;
        const demoBeat = Math.pow(Math.max(0, 1.0 - beatPhase * 3.0), 2.0) * 0.58;
        const bass = hasAudio ? rawBass : demoBeat;
        const energy = Math.min(1.5, (hasAudio ? rawOverall * 0.65 + bass * 0.65 : demoBeat) + tension * 0.6);

        // Musical phrase tracking (e.g. 4 bars = 16 beats)
        beatAccum += dt * (bpm / 60);
        const beatIdx = Math.floor(beatAccum);
        const phraseBeats = Math.max(8, (config.morphBars || 4) * 4);
        const beatInPhrase = beatIdx % phraseBeats;

        if (beatIdx !== lastBeatIdx) {
            lastBeatIdx = beatIdx;
            beatSnapFlash = 1.0;

            if (isMidnight) {
                // Midnight Climax locks proudly onto "2027"!
                if (targetMorph < 0.5) fractureAmt = 1.0;
                targetMorph = 1.0;
            } else if (beatInPhrase === phraseBeats - 2) {
                // 2 beats before phrase downbeat: breakdown fracture burst!
                fractureAmt = Math.max(fractureAmt, 0.92);
            } else if (beatInPhrase === 0) {
                // Phrase downbeat: toggle 2026 <-> 2027 and snap shards cleanly back into place!
                targetMorph = targetMorph > 0.5 ? 0.0 : 1.0;
                fractureAmt = Math.min(fractureAmt, 0.35);
            }
        }

        // Manual Tension build-up shatters shards outward; releasing Drop snaps cleanly into "2027"!
        if (tension > 0.08) {
            fractureAmt = Math.max(fractureAmt, tension * 1.15);
        }
        if (dropImpact > 0.65) {
            targetMorph = 1.0;
            fractureAmt *= 0.25;
            beatSnapFlash = 1.25;
        }
        // Heavy transient breakdown hit triggers quick micro-shatter then beat reassembly
        if (audio.isOnset && bass > 0.84 && tension < 0.1) {
            fractureAmt = Math.max(fractureAmt, 0.45);
        }

        // Smooth magnetic spring reassembly onto the beat
        const reassembleRate = tension > 0.08 ? 2.5 : (energyTier === 'warmup' ? 3.2 : 5.4);
        fractureAmt = THREE.MathUtils.lerp(fractureAmt, tension * 0.95, Math.min(1, dt * reassembleRate));
        morphBlend = THREE.MathUtils.lerp(morphBlend, targetMorph, Math.min(1, dt * 6.5));
        beatSnapFlash = Math.max(0, beatSnapFlash - dt * 4.2);

        // Animate 460 3D Metallic Typography Shards
        const f = Math.min(1.35, Math.max(0, fractureAmt));
        const fQuad = f * f;
        const punchScale = 1.0 + beatSnapFlash * 0.045 + dropImpact * 0.10;
        for (let i = 0; i < SHARD_COUNT; i++) {
            const bx = THREE.MathUtils.lerp(targetsA.x[i], targetsB.x[i], morphBlend);
            const by = THREE.MathUtils.lerp(targetsA.y[i], targetsB.y[i], morphBlend);
            const bz = THREE.MathUtils.lerp(targetsA.z[i], targetsB.z[i], morphBlend);

            // Explosive radial fracture + 3D tumble during breakdowns / morphs
            const px = bx + scatterX[i] * fQuad;
            const py = by + scatterY[i] * fQuad;
            const pz = bz + scatterZ[i] * fQuad;

            _dummy.position.set(px, py, pz);
            _dummy.rotation.set(
                spinRateX[i] * f * 1.8,
                spinRateY[i] * f * 1.8 + Math.sin(elapsedTime * 1.5 + shardSeed[i] * 6.28) * 0.08,
                (spinRateX[i] - spinRateY[i]) * f * 0.9
            );
            const s = (0.94 + Math.sin(elapsedTime * 3.0 + i) * 0.06) * punchScale * (1.0 + f * 0.25);
            _dummy.scale.set(s, s, s * (1.0 + f * 0.8));
            _dummy.updateMatrix();
            shardMesh.setMatrixAt(i, _dummy.matrix);
        }
        shardMesh.instanceMatrix.needsUpdate = true;

        // Subtle broadcast hero camera sway on the 3D text rig
        textRig.rotation.y = Math.sin(elapsedTime * 0.55) * 0.16;
        textRig.rotation.x = Math.cos(elapsedTime * 0.42) * 0.06;

        // Sweeping broadcast lens flare tracks smoothly across the metallic bevels
        const sweepX = Math.sin(elapsedTime * 0.85) * 6.2;
        anamorphicFlare.position.set(sweepX * 0.55, Math.cos(elapsedTime * 0.6) * 0.6, 2.2);
        const flareAmt = config.lensFlareIntensity;
        anamorphicMat.opacity = Math.min(0.95, (0.28 + beatSnapFlash * 0.35 + f * 0.32 + dropImpact * 0.5) * flareAmt);
        anamorphicFlare.scale.set(16.0 + beatSnapFlash * 7.0 + dropImpact * 10.0, 2.2 + beatSnapFlash * 1.4, 1);

        glintSprite.position.set(sweepX, Math.sin(elapsedTime * 1.3) * 1.6, 2.4);
        glintMat.opacity = Math.min(0.95, (0.22 + beatSnapFlash * 0.52) * flareAmt);
        glintSprite.scale.setScalar(3.5 + beatSnapFlash * 3.5);

        // Moving studio rim key light produces rolling metallic specular reflections across "2026"/"2027"
        keyLight.position.x = Math.sin(elapsedTime * 0.9) * 11.0;
        keyLight.position.y = 5.0 + Math.cos(elapsedTime * 0.7) * 3.5;
        keyLight.intensity = 3.6 + beatSnapFlash * 1.6 + dropImpact * 2.5;

        bgMat.uniforms.uTime.value = elapsedTime;
        bgMat.uniforms.uEnergy.value = energy;
        bgMat.uniforms.uFracture.value = f;
        bgMat.uniforms.uGrain.value = config.filmGrain;

        dustMat.uniforms.uTime.value = elapsedTime;
        dustMat.uniforms.uFracture.value = f;
        dustMat.uniforms.uTension.value = tension;
    }

    function updateConfig(patch = {}) {
        const prevFrom = activeFromYear;
        const prevTo = activeToYear;
        Object.assign(config, patch);
        if (config.autoYear !== false) {
            const pair = getAutoYearPair();
            config.fromYear = pair.fromYear;
            config.toYear = pair.toYear;
        }
        const next = resolveActiveYears();
        if (next.from !== prevFrom || next.to !== prevTo) {
            rebuildTypography();
        }
        applyFinish();
    }

    function reset() {
        beatAccum = 0.0;
        lastBeatIdx = -1;
        morphBlend = 0.0;
        targetMorph = 0.0;
        fractureAmt = 0.75;
    }

    function getHueColor(time, bpm = 126) {
        const step = Math.floor((time * (bpm / 60)) % 4);
        const hues = config.finish === 'platinum_ice'
            ? ['#e2e8f0', '#7dd3fc', '#38bdf8', '#ffffff']
            : (config.finish === 'champagne_crimson'
                ? ['#fbbf72', '#f43f5e', '#fff0d4', '#fb7185']
                : ['#ffd75e', '#f59e0b', '#fff4cc', '#ffffff']);
        return hues[step % hues.length];
    }

    fitBackdrop();

    return {
        update,
        onResize: fitBackdrop,
        updateConfig,
        getConfig: () => ({ ...config }),
        reset,
        getHueColor
    };
}
