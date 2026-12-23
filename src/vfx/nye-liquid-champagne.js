// =============================================================================
// LIQUID GOLD & CHAMPAGNE EFFERVESCENCE (FX 34 / SCENE 35)
// Luxury High-Contrast Champagne Bubbles & Molten Liquid-Gold Wave Scene:
//   - Deep espresso-noir high-contrast velvet background with warm golden bokeh.
//   - 110 hero refractive 3D champagne bubbles (single InstancedMesh draw call)
//     using custom Fresnel thin-film champagne-gold refraction & specular highlight
//     shader, accelerating dynamically with track energy and build-up Tension.
//   - 800 GPU vertex-shader micro-effervescence fizzy bubbles streaming continuously
//     from the molten surface upward (zero CPU particle upload).
//   - Metallic Liquid-Gold Wave Shader along the bottom edge: vertex-displaced 3D
//     molten-gold ribbon with anisotropic specular crest reflections that smoothly
//     ripples and splashes upward during bass-heavy sections & drops.
// =============================================================================

import * as THREE from 'three';

const DEFAULT_CONFIG = {
    goldTone: 'champagne_gold', // 'champagne_gold' | 'rose_brut' | 'liquid_platinum'
    waveHeight: 1.0,
    bubbleDensity: 1.0,
    splashReactivity: 1.0
};

const GOLD_TONES = {
    champagne_gold: {
        deep: 0x2b1702,
        mid: 0xd49b27,
        crest: 0xfff3c4,
        bubbleTint: 0xffe49e,
        bgTop: 0x040304,
        bgLow: 0x160c03
    },
    rose_brut: {
        deep: 0x2a0c12,
        mid: 0xd97378,
        crest: 0xffe4e6,
        bubbleTint: 0xffcdd2,
        bgTop: 0x050204,
        bgLow: 0x1a080d
    },
    liquid_platinum: {
        deep: 0x111722,
        mid: 0x94a3b8,
        crest: 0xf8fafc,
        bubbleTint: 0xe2f0ff,
        bgTop: 0x020408,
        bgLow: 0x0b1220
    }
};

// High-Contrast Dark Velvet Backdrop with Warm Diagonal Champagne Light Shafts
const ChampagneBackdropShader = {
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
        uniform float uTension;
        uniform vec3 uBgTop;
        uniform vec3 uBgLow;
        uniform vec3 uGoldMid;
        varying vec2 vUv;

        void main() {
            vec3 col = mix(uBgLow, uBgTop, smoothstep(0.0, 0.85, vUv.y));
            // Subtle luxury diagonal champagne light caustics
            float beam1 = sin((vUv.x * 3.8 + vUv.y * 1.4) * 3.14159 - uTime * 0.35);
            float beam2 = cos((vUv.x * 5.2 - vUv.y * 1.1) * 3.14159 + uTime * 0.28);
            float caustic = smoothstep(0.35, 1.0, 0.5 + 0.5 * beam1 * beam2);
            float lowFade = 1.0 - smoothstep(0.15, 0.95, vUv.y);
            col += uGoldMid * caustic * lowFade * (0.12 + uEnergy * 0.16 + uTension * 0.22);
            gl_FragColor = vec4(col, 1.0);
        }
    `
};

// Metallic Liquid-Gold Displaced Wave Shader along the bottom edge
const LiquidGoldWaveShader = {
    vertexShader: `
        uniform float uTime;
        uniform float uBass;
        uniform float uSplash;
        uniform float uTension;
        uniform float uWaveHeight;
        varying vec2 vUv;
        varying float vCrest;
        varying vec3 vNormalDir;
        varying vec3 vViewPos;

        void main() {
            vUv = uv;
            vec3 pos = position;

            // Multi-harmonic rolling liquid gold swell + bass upward splash peaks
            float t = uTime * (1.5 + uTension * 1.8);
            float w1 = sin(pos.x * 0.55 + t) * 0.52;
            float w2 = cos(pos.x * 1.15 - t * 1.35 + pos.z * 0.7) * 0.30;
            float w3 = sin(pos.x * 2.35 + t * 2.1 - pos.z * 1.2) * 0.16;

            // Bass-driven upward splash cresting along center & flanks
            float splashHarm = max(0.0, sin(pos.x * 0.85 - t * 1.6) * cos(pos.x * 0.42 + t * 0.9));
            float splashLift = (uBass * 1.65 + uSplash * 2.4) * (0.4 + 0.6 * splashHarm);

            float waveY = (w1 + w2 + w3 + splashLift) * uWaveHeight;
            // Taper wave cleanly toward back/bottom edges
            float edgeEnv = smoothstep(0.0, 0.35, uv.y);
            pos.y += waveY * edgeEnv;

            // Analytic approximate normal for liquid metallic specular shading
            float dWaveDx = (cos(pos.x * 0.55 + t) * 0.28 - sin(pos.x * 1.15 - t * 1.35 + pos.z * 0.7) * 0.34 + cos(pos.x * 2.35 + t * 2.1) * 0.35) * uWaveHeight;
            vec3 approxNormal = normalize(vec3(-dWaveDx, 1.0, 0.35));
            vNormalDir = normalize(normalMatrix * approxNormal);
            vCrest = clamp((waveY + 0.45) * 0.55, 0.0, 1.6);

            vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
            vViewPos = -mvPos.xyz;
            gl_Position = projectionMatrix * mvPos;
        }
    `,
    fragmentShader: `
        uniform float uTime;
        uniform float uBass;
        uniform float uSplash;
        uniform vec3 uDeepGold;
        uniform vec3 uMidGold;
        uniform vec3 uCrestGold;
        varying vec2 vUv;
        varying float vCrest;
        varying vec3 vNormalDir;
        varying vec3 vViewPos;

        void main() {
            vec3 N = normalize(vNormalDir);
            vec3 V = normalize(vViewPos);
            float ndotv = clamp(dot(N, V), 0.0, 1.0);
            float fresnel = pow(1.0 - ndotv, 2.8);

            // Dual specular key lights for liquid 24k molten gold sheen
            vec3 L1 = normalize(vec3(0.45, 0.82, 0.55));
            vec3 L2 = normalize(vec3(-0.65, 0.55, 0.52));
            vec3 H1 = normalize(L1 + V);
            vec3 H2 = normalize(L2 + V);

            float spec1 = pow(max(dot(N, H1), 0.0), 36.0);
            float spec2 = pow(max(dot(N, H2), 0.0), 18.0);

            // Liquid ripple shimmer band
            float shimmer = 0.5 + 0.5 * sin(vUv.x * 26.0 + vCrest * 5.0 - uTime * 3.0);

            vec3 col = mix(uDeepGold, uMidGold, clamp(vCrest * 0.78 + fresnel * 0.55, 0.0, 1.0));
            col = mix(col, uCrestGold, clamp(spec1 * 1.15 + spec2 * 0.45 + fresnel * 0.42, 0.0, 1.0));
            col += uCrestGold * shimmer * (0.14 + uBass * 0.25 + uSplash * 0.45) * smoothstep(0.4, 1.2, vCrest);

            // Crisp glowing champagne foam edge along the top surface rim
            float topEdge = smoothstep(0.84, 0.99, vUv.y);
            col += uCrestGold * topEdge * (0.55 + uBass * 0.4);

            gl_FragColor = vec4(col, 0.96);
        }
    `
};

// Refractive 3D Champagne Bubble Shader for Hero InstancedMesh Spheres
const RefractiveBubbleShader = {
    vertexShader: `
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        void main() {
            vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
            vec4 mvPos = viewMatrix * worldPos;
            vNormalW = normalize(mat3(modelMatrix * instanceMatrix) * normal);
            vViewDir = normalize(cameraPosition - worldPos.xyz);
            gl_Position = projectionMatrix * mvPos;
        }
    `,
    fragmentShader: `
        uniform vec3 uTint;
        uniform float uEnergy;
        varying vec3 vNormalW;
        varying vec3 vViewDir;

        void main() {
            vec3 N = normalize(vNormalW);
            vec3 V = normalize(vViewDir);
            float ndotv = clamp(dot(N, V), 0.0, 1.0);
            float rim = pow(1.0 - ndotv, 2.3);

            // Crisp double glass refraction specular glints
            vec3 L1 = normalize(vec3(0.55, 0.78, 0.65));
            vec3 L2 = normalize(vec3(-0.6, -0.5, 0.6));
            float s1 = pow(max(dot(N, normalize(L1 + V)), 0.0), 54.0);
            float s2 = pow(max(dot(N, normalize(L2 + V)), 0.0), 16.0);

            // Subtle warm gold-rose thin-film interference on rim
            vec3 irid = mix(uTint, vec3(1.0, 0.88, 0.68), rim);
            vec3 col = irid * (0.28 + rim * (1.25 + uEnergy * 0.45)) + vec3(1.0, 0.98, 0.92) * (s1 * 1.65 + s2 * 0.32);
            float alpha = clamp(0.14 + rim * 0.78 + s1 * 0.85, 0.0, 0.96);
            gl_FragColor = vec4(col, alpha);
        }
    `
};

// 800 GPU Vertex-Shader Fizzy Micro-Effervescence & Liquid Splash Droplets
const MicroFizzShader = {
    vertexShader: `
        attribute float aSeed;
        attribute float aLaneX;
        attribute float aSpeed;
        uniform float uTime;
        uniform float uFlowPhase;
        uniform float uEnergy;
        uniform float uSplash;
        uniform float uDensity;
        varying float vAlpha;
        varying float vSpark;

        void main() {
            float yNorm = fract(aSeed + uFlowPhase * aSpeed);
            float y = mix(-5.8, 7.6, yNorm);
            // Gentle champagne bubble wobble as it rises
            float wobble = sin(uTime * (2.5 + aSpeed * 1.8) + aSeed * 50.0) * (0.25 + yNorm * 0.35);
            float x = aLaneX + wobble;
            float z = -5.5 + fract(aSeed * 13.7) * 9.5;

            // Extra upward splash surge near liquid gold surface on bass hits
            y += uSplash * 1.45 * (1.0 - yNorm);

            vec4 mvPos = modelViewMatrix * vec4(x, y, z, 1.0);
            gl_Position = projectionMatrix * mvPos;

            float baseSz = (5.0 + fract(aSeed * 29.1) * 14.0) * (0.85 + uEnergy * 0.45);
            gl_PointSize = clamp(baseSz * (14.0 / max(2.0, -mvPos.z)), 1.5, 28.0);
            vAlpha = smoothstep(0.0, 0.08, yNorm) * (1.0 - smoothstep(0.84, 1.0, yNorm)) * clamp(uDensity, 0.25, 1.4);
            vSpark = 0.65 + 0.35 * sin(uTime * 10.0 + aSeed * 62.8);
        }
    `,
    fragmentShader: `
        uniform vec3 uTint;
        varying float vAlpha;
        varying float vSpark;

        void main() {
            vec2 p = gl_PointCoord - 0.5;
            float r = length(p);
            if (r > 0.5) discard;

            // Hollow refractive bubble ring + tiny top-left glint dot
            float ring = smoothstep(0.18, 0.40, r) * (1.0 - smoothstep(0.42, 0.50, r));
            float core = 1.0 / (1.0 + dot(p - vec2(-0.14, 0.14), p - vec2(-0.14, 0.14)) * 90.0);
            vec3 col = uTint * (ring * 1.2 + 0.22) + vec3(1.0, 0.98, 0.90) * core * 1.3;
            float alpha = clamp((ring * 0.85 + core * 0.9 + 0.12) * vAlpha * vSpark, 0.0, 0.95);
            if (alpha < 0.01) discard;
            gl_FragColor = vec4(col, alpha);
        }
    `
};

export function createNyeLiquidChampagneScene(rootGroup, { camera } = {}) {
    const config = { ...DEFAULT_CONFIG };
    let tone = GOLD_TONES[config.goldTone];

    // Pre-allocated scratch matrix helper (zero per-frame GC allocations!)
    const _dummy = new THREE.Object3D();

    // Backdrop high-contrast velvet plane
    const bgMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uEnergy: { value: 0.3 },
            uTension: { value: 0 },
            uBgTop: { value: new THREE.Color(tone.bgTop) },
            uBgLow: { value: new THREE.Color(tone.bgLow) },
            uGoldMid: { value: new THREE.Color(tone.mid) }
        },
        vertexShader: ChampagneBackdropShader.vertexShader,
        fragmentShader: ChampagneBackdropShader.fragmentShader,
        depthWrite: false
    });
    const bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(42, 24), bgMat);
    bgMesh.position.z = -9.5;
    rootGroup.add(bgMesh);

    // Metallic Liquid-Gold Wave Surface along the bottom edge (2 layered molten ribbons)
    const waveGeo = new THREE.PlaneGeometry(34, 6.2, 84, 18);
    const waveMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uBass: { value: 0 },
            uSplash: { value: 0 },
            uTension: { value: 0 },
            uWaveHeight: { value: config.waveHeight },
            uDeepGold: { value: new THREE.Color(tone.deep) },
            uMidGold: { value: new THREE.Color(tone.mid) },
            uCrestGold: { value: new THREE.Color(tone.crest) }
        },
        vertexShader: LiquidGoldWaveShader.vertexShader,
        fragmentShader: LiquidGoldWaveShader.fragmentShader,
        transparent: true,
        side: THREE.DoubleSide
    });
    const frontWave = new THREE.Mesh(waveGeo, waveMat);
    frontWave.position.set(0, -5.75, 1.4);
    frontWave.rotation.x = -0.32;
    rootGroup.add(frontWave);

    const backWave = new THREE.Mesh(waveGeo, waveMat);
    backWave.position.set(0.8, -5.15, -1.8);
    backWave.rotation.x = -0.22;
    rootGroup.add(backWave);

    // 110 Hero Refractive 3D Champagne Bubbles (single InstancedMesh draw call!)
    const HERO_BUBBLES = 110;
    const bubbleGeo = new THREE.SphereGeometry(0.42, 18, 14);
    const bubbleMat = new THREE.ShaderMaterial({
        uniforms: {
            uTint: { value: new THREE.Color(tone.bubbleTint) },
            uEnergy: { value: 0.3 }
        },
        vertexShader: RefractiveBubbleShader.vertexShader,
        fragmentShader: RefractiveBubbleShader.fragmentShader,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
    });
    const heroBubbles = new THREE.InstancedMesh(bubbleGeo, bubbleMat, HERO_BUBBLES);
    rootGroup.add(heroBubbles);

    // Flat typed arrays for zero-GC hero bubble kinematics
    const bX = new Float32Array(HERO_BUBBLES);
    const bY = new Float32Array(HERO_BUBBLES);
    const bZ = new Float32Array(HERO_BUBBLES);
    const bScale = new Float32Array(HERO_BUBBLES);
    const bSpeed = new Float32Array(HERO_BUBBLES);
    const bPhase = new Float32Array(HERO_BUBBLES);

    for (let i = 0; i < HERO_BUBBLES; i++) {
        bX[i] = (Math.random() - 0.5) * 22.0;
        bY[i] = -6.5 + Math.random() * 15.0;
        bZ[i] = -4.2 + Math.random() * 8.4;
        bScale[i] = 0.28 + Math.pow(Math.random(), 1.8) * 1.45;
        bSpeed[i] = 0.95 + Math.random() * 2.15;
        bPhase[i] = Math.random() * Math.PI * 2;
    }

    // 800 GPU Vertex-Shader Micro-Effervescence Bubbles
    const FIZZ_COUNT = 800;
    const fizzGeo = new THREE.BufferGeometry();
    const fizzPos = new Float32Array(FIZZ_COUNT * 3);
    const fizzSeeds = new Float32Array(FIZZ_COUNT);
    const fizzLaneX = new Float32Array(FIZZ_COUNT);
    const fizzSpeeds = new Float32Array(FIZZ_COUNT);
    for (let i = 0; i < FIZZ_COUNT; i++) {
        fizzSeeds[i] = Math.random();
        // Cluster slightly into natural champagne effervescence streams
        const streamCenter = ((i % 9) - 4) * 2.5;
        fizzLaneX[i] = streamCenter + (Math.random() - 0.5) * 2.9;
        fizzSpeeds[i] = 0.12 + Math.random() * 0.24;
    }
    fizzGeo.setAttribute('position', new THREE.BufferAttribute(fizzPos, 3));
    fizzGeo.setAttribute('aSeed', new THREE.BufferAttribute(fizzSeeds, 1));
    fizzGeo.setAttribute('aLaneX', new THREE.BufferAttribute(fizzLaneX, 1));
    fizzGeo.setAttribute('aSpeed', new THREE.BufferAttribute(fizzSpeeds, 1));

    const fizzMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uFlowPhase: { value: 0 },
            uEnergy: { value: 0.3 },
            uSplash: { value: 0 },
            uDensity: { value: config.bubbleDensity },
            uTint: { value: new THREE.Color(tone.bubbleTint) }
        },
        vertexShader: MicroFizzShader.vertexShader,
        fragmentShader: MicroFizzShader.fragmentShader,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
    });
    const fizzPoints = new THREE.Points(fizzGeo, fizzMat);
    rootGroup.add(fizzPoints);

    let flowPhase = 0.0;
    let splashEnv = 0.0;
    let smoothBass = 0.0;

    function applyTone() {
        tone = GOLD_TONES[config.goldTone] || GOLD_TONES.champagne_gold;
        bgMat.uniforms.uBgTop.value.setHex(tone.bgTop);
        bgMat.uniforms.uBgLow.value.setHex(tone.bgLow);
        bgMat.uniforms.uGoldMid.value.setHex(tone.mid);
        waveMat.uniforms.uDeepGold.value.setHex(tone.deep);
        waveMat.uniforms.uMidGold.value.setHex(tone.mid);
        waveMat.uniforms.uCrestGold.value.setHex(tone.crest);
        bubbleMat.uniforms.uTint.value.setHex(tone.bubbleTint);
        fizzMat.uniforms.uTint.value.setHex(tone.bubbleTint);
    }

    function fitBackdrop() {
        if (!camera) return;
        const dist = Math.abs(camera.position.z - bgMesh.position.z);
        const vFov = THREE.MathUtils.degToRad(camera.fov);
        const h = 2 * Math.tan(vFov / 2) * dist * 1.18;
        const w = h * (camera.aspect || 1.77);
        bgMesh.scale.set(w / 42, h / 24, 1);
    }

    function update(delta, elapsedTime, audio = {}, currentBPM = 126) {
        const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
        const bpm = Math.max(60, Math.min(200, currentBPM || 126));
        const show = audio.showState || {};
        const tension = show.tension || 0;
        const dropImpact = show.dropImpact || 0;
        const energyTier = show.energyTier || 'peak';
        const tierMult = energyTier === 'warmup' ? 0.62 : (energyTier === 'midnight' ? 1.42 : 1.0);

        const rawBass = audio.bassImpact || audio.smoothedBass || 0;
        const rawOverall = audio.overall || 0;
        const hasAudio = (rawBass + rawOverall) > 0.04;
        const beatPhase = (elapsedTime * (bpm / 60)) % 1.0;
        const demoBass = Math.pow(Math.max(0, 1.0 - beatPhase * 2.8), 2.0) * 0.62;
        const bass = hasAudio ? rawBass : demoBass;
        const energy = Math.min(1.6, (hasAudio ? rawOverall * 0.7 + bass * 0.6 : demoBass * 0.9) * tierMult + tension * 0.85);

        smoothBass = THREE.MathUtils.lerp(smoothBass, bass, 0.22);
        if ((audio.isOnset && bass > 0.55) || dropImpact > 0.45) {
            splashEnv = Math.min(1.4, Math.max(splashEnv, (bass * 0.85 + dropImpact * 1.1) * config.splashReactivity));
        }
        splashEnv = Math.max(0, splashEnv - dt * 2.2);

        // Accelerate rising effervescence smoothly with track energy & Tension!
        const riseRate = (0.85 + energy * 1.95 + tension * 2.6 + dropImpact * 2.0) * tierMult;
        flowPhase += dt * riseRate;

        // Animate 110 hero refractive spheres
        const visibleCount = Math.max(20, Math.min(HERO_BUBBLES, Math.round(HERO_BUBBLES * config.bubbleDensity)));
        heroBubbles.count = visibleCount;
        for (let i = 0; i < visibleCount; i++) {
            bY[i] += dt * bSpeed[i] * riseRate;
            if (bY[i] > 8.2) {
                bY[i] = -6.6 - Math.random() * 1.2;
                bX[i] = (Math.random() - 0.5) * 22.0;
            }
            const swayX = bX[i] + Math.sin(elapsedTime * (1.4 + bSpeed[i] * 0.4) + bPhase[i]) * 0.45;
            const pulse = 1.0 + smoothBass * 0.18 + splashEnv * 0.14;
            const s = bScale[i] * pulse;
            _dummy.position.set(swayX, bY[i] + splashEnv * 0.35, bZ[i]);
            _dummy.scale.set(s, s * (1.0 + Math.min(0.22, riseRate * 0.04)), s);
            _dummy.rotation.set(0, 0, 0);
            _dummy.updateMatrix();
            heroBubbles.setMatrixAt(i, _dummy.matrix);
        }
        heroBubbles.instanceMatrix.needsUpdate = true;

        // Update shaders
        bgMat.uniforms.uTime.value = elapsedTime;
        bgMat.uniforms.uEnergy.value = energy;
        bgMat.uniforms.uTension.value = tension;

        waveMat.uniforms.uTime.value = elapsedTime;
        waveMat.uniforms.uBass.value = smoothBass * config.splashReactivity;
        waveMat.uniforms.uSplash.value = splashEnv;
        waveMat.uniforms.uTension.value = tension;
        waveMat.uniforms.uWaveHeight.value = config.waveHeight * (energyTier === 'warmup' ? 0.72 : 1.0);

        bubbleMat.uniforms.uEnergy.value = energy;

        fizzMat.uniforms.uTime.value = elapsedTime;
        fizzMat.uniforms.uFlowPhase.value = flowPhase;
        fizzMat.uniforms.uEnergy.value = energy;
        fizzMat.uniforms.uSplash.value = splashEnv;
        fizzMat.uniforms.uDensity.value = config.bubbleDensity;
    }

    function updateConfig(patch = {}) {
        Object.assign(config, patch);
        applyTone();
    }

    function reset() {
        splashEnv = 0.65;
    }

    function getHueColor(time, bpm = 126) {
        const step = Math.floor((time * (bpm / 60)) % 4);
        const hues = config.goldTone === 'rose_brut'
            ? ['#fda4af', '#f43f5e', '#ffe4e6', '#fbbf24']
            : (config.goldTone === 'liquid_platinum'
                ? ['#e2e8f0', '#93c5fd', '#ffffff', '#64748b']
                : ['#ffd700', '#f59e0b', '#fff3c4', '#b45309']);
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
