// =============================================================================
// LIQUID GOLD & CHAMPAGNE EFFERVESCENCE (FX 34 / SCENE 35)
// Pure Smooth Floating & Popping Champagne Bubbles (60 FPS Metal-safe):
//   - Deep clean velvet-noir background with zero distracting waves or bars.
//   - 120 ultra-smooth refractive 3D champagne bubbles (single InstancedMesh,
//     high-tessellation 48x36 sphere + Fresnel silhouette-feathered anti-aliased
//     edge shader so every bubble edge is buttery smooth on 4K/Retina!).
//   - Organic occasional bubble popping: floating bubbles swell briefly and pop
//     into a delicate expanding champagne ring + radial mist droplets (14-slot
//     pooled GPU pop system — zero per-frame GC allocations!).
//   - 760 GPU vertex-shader silky micro-effervescence bubbles drifting upward.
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
        mid: 0xe6b647,
        crest: 0xfff8dc,
        bubbleTint: 0xffe6a6,
        bgTop: 0x030203,
        bgLow: 0x100902
    },
    rose_brut: {
        mid: 0xe07b82,
        crest: 0xffe8ec,
        bubbleTint: 0xffd2d8,
        bgTop: 0x040203,
        bgLow: 0x14070b
    },
    liquid_platinum: {
        mid: 0xa8bbd0,
        crest: 0xf8fafc,
        bubbleTint: 0xe2f0ff,
        bgTop: 0x020306,
        bgLow: 0x09101c
    }
};

// Clean Minimal Luxury Velvet-Noir Backdrop (no distracting wave clutter)
const ChampagneBackdropShader = {
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform vec3 uBgTop;
        uniform vec3 uBgLow;
        uniform vec3 uGoldMid;
        uniform float uEnergy;
        varying vec2 vUv;

        void main() {
            vec3 col = mix(uBgLow, uBgTop, smoothstep(0.0, 0.90, vUv.y));
            // Subtle warm champagne ambient vignette at very bottom
            float bottomGlow = (1.0 - smoothstep(0.0, 0.45, vUv.y));
            col += uGoldMid * bottomGlow * (0.04 + uEnergy * 0.03);
            gl_FragColor = vec4(col, 1.0);
        }
    `
};

// Ultra-Smooth Anti-Aliased Refractive 3D Champagne Bubble Shader
// Uses Fresnel silhouette feathering (smoothstep(0.0, 0.24, ndotv)) so bubble
// rims are razor-smooth and glassy with zero jagged silhouette aliasing!
const SmoothBubbleShader = {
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

            // Buttery-smooth silhouette edge feathering (prevents hard aliased rim pixels!)
            float edgeAA = smoothstep(0.0, 0.24, ndotv);
            float innerRim = pow(1.0 - ndotv, 2.2) * edgeAA;

            // Dual studio glass highlights (primary crescent glint + soft counter-bounce)
            vec3 L1 = normalize(vec3(-0.48, 0.72, 0.65));
            vec3 L2 = normalize(vec3(0.58, -0.52, 0.58));
            float s1 = pow(max(dot(N, normalize(L1 + V)), 0.0), 64.0) * edgeAA;
            float s2 = pow(max(dot(N, normalize(L2 + V)), 0.0), 18.0) * edgeAA;

            // Delicate iridescent champagne-pearl rim sheen
            vec3 rimCol = mix(uTint, vec3(1.0, 0.94, 0.80), innerRim);
            vec3 col = rimCol * (0.14 * edgeAA + innerRim * (1.28 + uEnergy * 0.32))
                     + vec3(1.0, 0.99, 0.95) * (s1 * 1.55 + s2 * 0.26);

            float alpha = clamp((0.08 * edgeAA + innerRim * 0.82 + s1 * 0.90), 0.0, 0.94);
            if (alpha < 0.008) discard;
            gl_FragColor = vec4(col, alpha);
        }
    `
};

// GPU Pop Burst Shader: Expanding Silky Champagne Ring + Delicate Radial Mist Droplets
const BubblePopShader = {
    vertexShader: `
        attribute vec3 aDir;
        attribute float aKind; // 0 = outer ring bead, 1 = radial spray droplet
        uniform float uAge;
        uniform float uRadius;
        varying float vAlpha;
        varying float vKind;

        void main() {
            if (uAge < 0.0 || uAge > 0.52) {
                gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
                gl_PointSize = 0.0;
                vAlpha = 0.0;
                return;
            }
            float p = uAge / 0.52;
            float ease = 1.0 - (1.0 - p) * (1.0 - p);
            float dist = uRadius * (aKind < 0.5 ? (1.0 + ease * 1.35) : (1.1 + ease * 2.45));
            vec3 pos = aDir * dist;
            pos.y -= aKind * 0.45 * p * p;

            vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
            gl_Position = projectionMatrix * mvPos;

            float sz = (aKind < 0.5 ? 11.0 : 8.5) * (1.0 - p * 0.65) * clamp(uRadius * 1.8, 0.65, 1.7);
            gl_PointSize = clamp(sz * (14.0 / max(2.0, -mvPos.z)), 1.5, 22.0);
            vAlpha = (1.0 - smoothstep(0.15, 1.0, p)) * smoothstep(0.0, 0.08, p);
            vKind = aKind;
        }
    `,
    fragmentShader: `
        uniform vec3 uTint;
        varying float vAlpha;
        varying float vKind;

        void main() {
            if (vAlpha < 0.01) discard;
            vec2 p = gl_PointCoord - 0.5;
            float r = length(p);
            if (r > 0.5) discard;
            float soft = smoothstep(0.5, 0.08, r);
            vec3 col = mix(uTint, vec3(1.0, 0.99, 0.94), 0.55 + vKind * 0.3);
            gl_FragColor = vec4(col * 1.25, soft * soft * vAlpha * 0.92);
        }
    `
};

// 760 GPU Vertex-Shader Ultra-Smooth Micro-Effervescence Bubbles
const MicroFizzShader = {
    vertexShader: `
        attribute float aSeed;
        attribute float aLaneX;
        attribute float aSpeed;
        uniform float uTime;
        uniform float uFlowPhase;
        uniform float uEnergy;
        uniform float uDensity;
        varying float vAlpha;
        varying float vSpark;

        void main() {
            float yNorm = fract(aSeed + uFlowPhase * aSpeed);
            float y = mix(-7.4, 8.2, yNorm);
            float wobble = sin(uTime * (1.8 + aSpeed * 1.5) + aSeed * 50.0) * (0.28 + yNorm * 0.38);
            float x = aLaneX + wobble;
            float z = -5.5 + fract(aSeed * 13.7) * 9.5;

            vec4 mvPos = modelViewMatrix * vec4(x, y, z, 1.0);
            gl_Position = projectionMatrix * mvPos;

            float baseSz = (5.0 + fract(aSeed * 29.1) * 14.5) * (0.90 + uEnergy * 0.25);
            gl_PointSize = clamp(baseSz * (14.0 / max(2.0, -mvPos.z)), 2.0, 26.0);
            vAlpha = smoothstep(0.0, 0.10, yNorm) * (1.0 - smoothstep(0.84, 1.0, yNorm)) * clamp(uDensity, 0.25, 1.4);
            vSpark = 0.72 + 0.28 * sin(uTime * 6.5 + aSeed * 62.8);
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

            // Silky anti-aliased hollow glass bubble ring + delicate specular dot
            float outerSoft = smoothstep(0.49, 0.37, r);
            float innerHollow = smoothstep(0.18, 0.38, r);
            float ring = outerSoft * innerHollow;
            float bodyFill = smoothstep(0.48, 0.0, r) * 0.14;
            vec2 gOff = p - vec2(-0.14, 0.14);
            float glint = 1.0 / (1.0 + dot(gOff, gOff) * 95.0);

            vec3 col = uTint * (ring * 1.15 + bodyFill) + vec3(1.0, 0.99, 0.94) * glint * 1.25;
            float alpha = clamp((ring * 0.78 + glint * 0.85 + bodyFill) * vAlpha * vSpark, 0.0, 0.92);
            if (alpha < 0.008) discard;
            gl_FragColor = vec4(col, alpha);
        }
    `
};

function createPopGeometry() {
    const ringCount = 16;
    const dropCount = 12;
    const total = ringCount + dropCount;
    const pos = new Float32Array(total * 3);
    const dir = new Float32Array(total * 3);
    const kind = new Float32Array(total);

    let ptr = 0;
    for (let i = 0; i < ringCount; i++) {
        const a = (i / ringCount) * Math.PI * 2;
        dir[ptr * 3] = Math.cos(a);
        dir[ptr * 3 + 1] = Math.sin(a);
        dir[ptr * 3 + 2] = 0.0;
        kind[ptr] = 0.0;
        ptr++;
    }
    for (let i = 0; i < dropCount; i++) {
        const a = (i / dropCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.32;
        const r = 0.75 + Math.random() * 0.55;
        dir[ptr * 3] = Math.cos(a) * r;
        dir[ptr * 3 + 1] = Math.sin(a) * r;
        dir[ptr * 3 + 2] = (Math.random() - 0.5) * 0.4;
        kind[ptr] = 1.0;
        ptr++;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aDir', new THREE.BufferAttribute(dir, 3));
    geo.setAttribute('aKind', new THREE.BufferAttribute(kind, 1));
    return geo;
}

export function createNyeLiquidChampagneScene(rootGroup, { camera } = {}) {
    const config = { ...DEFAULT_CONFIG };
    let tone = GOLD_TONES[config.goldTone];

    const _dummy = new THREE.Object3D();

    // Clean luxury dark velvet backdrop
    const bgMat = new THREE.ShaderMaterial({
        uniforms: {
            uEnergy: { value: 0.25 },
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

    // 96 Ultra-Smooth Anti-Aliased 3D Champagne Bubbles (lean 24x18 sphere + per-pixel Fresnel AA = 4x faster GPU!)
    const HERO_BUBBLES = 96;
    const bubbleGeo = new THREE.SphereGeometry(0.42, 24, 18);
    const bubbleMat = new THREE.ShaderMaterial({
        uniforms: {
            uTint: { value: new THREE.Color(tone.bubbleTint) },
            uEnergy: { value: 0.25 }
        },
        vertexShader: SmoothBubbleShader.vertexShader,
        fragmentShader: SmoothBubbleShader.fragmentShader,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
    });
    const heroBubbles = new THREE.InstancedMesh(bubbleGeo, bubbleMat, HERO_BUBBLES);
    rootGroup.add(heroBubbles);

    // Flat typed arrays for zero-GC bubble kinematics + natural occasional popping
    const bX = new Float32Array(HERO_BUBBLES);
    const bY = new Float32Array(HERO_BUBBLES);
    const bZ = new Float32Array(HERO_BUBBLES);
    const bScale = new Float32Array(HERO_BUBBLES);
    const bSpeed = new Float32Array(HERO_BUBBLES);
    const bPhase = new Float32Array(HERO_BUBBLES);
    const bPopY = new Float32Array(HERO_BUBBLES);       // height where bubble pops (> 9 = won't pop this pass)
    const bPopPre = new Float32Array(HERO_BUBBLES);     // brief 0..1 pre-pop swell timer
    const bCooldown = new Float32Array(HERO_BUBBLES);   // hidden delay after popping before respawning below

    function resetBubble(i, randomStartY = false) {
        bX[i] = (Math.random() - 0.5) * 23.0;
        bY[i] = randomStartY ? (-7.2 + Math.random() * 15.2) : (-7.6 - Math.random() * 2.2);
        bZ[i] = -4.2 + Math.random() * 8.2;
        bScale[i] = 0.26 + Math.pow(Math.random(), 1.65) * 1.48;
        bSpeed[i] = 0.72 + Math.random() * 1.55;
        bPhase[i] = Math.random() * Math.PI * 2;
        // ~42% of bubbles naturally pop at an organic mid-to-upper height!
        bPopY[i] = Math.random() < 0.42 ? (-1.2 + Math.random() * 7.6) : 99.0;
        bPopPre[i] = 0.0;
        bCooldown[i] = 0.0;
    }

    for (let i = 0; i < HERO_BUBBLES; i++) {
        resetBubble(i, true);
    }

    // 14-Slot Pooled GPU Bubble Pop Effect (delicate expanding ring + mist spray droplets)
    const POP_POOL = 14;
    const popGeo = createPopGeometry();
    const pops = [];
    for (let i = 0; i < POP_POOL; i++) {
        const pMat = new THREE.ShaderMaterial({
            uniforms: {
                uAge: { value: -1.0 },
                uRadius: { value: 0.42 },
                uTint: { value: new THREE.Color(tone.bubbleTint) }
            },
            vertexShader: BubblePopShader.vertexShader,
            fragmentShader: BubblePopShader.fragmentShader,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });
        const pPts = new THREE.Points(popGeo, pMat);
        pPts.frustumCulled = false;
        pPts.visible = false;
        rootGroup.add(pPts);
        pops.push({ pts: pPts, mat: pMat, age: -1.0 });
    }
    let nextPopIdx = 0;

    function triggerBubblePop(x, y, z, radius) {
        const p = pops[nextPopIdx];
        nextPopIdx = (nextPopIdx + 1) % POP_POOL;
        p.pts.position.set(x, y, z);
        p.pts.visible = true;
        p.age = 0.0;
        p.mat.uniforms.uAge.value = 0.0;
        p.mat.uniforms.uRadius.value = radius;
    }

    // 560 GPU Vertex-Shader Silky Micro-Effervescence Bubbles
    const FIZZ_COUNT = 560;
    const fizzGeo = new THREE.BufferGeometry();
    const fizzPos = new Float32Array(FIZZ_COUNT * 3);
    const fizzSeeds = new Float32Array(FIZZ_COUNT);
    const fizzLaneX = new Float32Array(FIZZ_COUNT);
    const fizzSpeeds = new Float32Array(FIZZ_COUNT);
    for (let i = 0; i < FIZZ_COUNT; i++) {
        fizzSeeds[i] = Math.random();
        const streamCenter = ((i % 9) - 4) * 2.6;
        fizzLaneX[i] = streamCenter + (Math.random() - 0.5) * 3.1;
        fizzSpeeds[i] = 0.09 + Math.random() * 0.18;
    }
    fizzGeo.setAttribute('position', new THREE.BufferAttribute(fizzPos, 3));
    fizzGeo.setAttribute('aSeed', new THREE.BufferAttribute(fizzSeeds, 1));
    fizzGeo.setAttribute('aLaneX', new THREE.BufferAttribute(fizzLaneX, 1));
    fizzGeo.setAttribute('aSpeed', new THREE.BufferAttribute(fizzSpeeds, 1));

    const fizzMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uFlowPhase: { value: 0 },
            uEnergy: { value: 0.25 },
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
    let smoothBass = 0.0;

    function applyTone() {
        tone = GOLD_TONES[config.goldTone] || GOLD_TONES.champagne_gold;
        bgMat.uniforms.uBgTop.value.setHex(tone.bgTop);
        bgMat.uniforms.uBgLow.value.setHex(tone.bgLow);
        bgMat.uniforms.uGoldMid.value.setHex(tone.mid);
        bubbleMat.uniforms.uTint.value.setHex(tone.bubbleTint);
        fizzMat.uniforms.uTint.value.setHex(tone.bubbleTint);
        for (let i = 0; i < POP_POOL; i++) {
            pops[i].mat.uniforms.uTint.value.setHex(tone.bubbleTint);
        }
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
        const tierMult = energyTier === 'warmup' ? 0.70 : (energyTier === 'midnight' ? 1.28 : 1.0);

        const rawBass = audio.bassImpact || audio.smoothedBass || 0;
        const rawOverall = audio.overall || 0;
        const hasAudio = (rawBass + rawOverall) > 0.04;
        const beatPhase = (elapsedTime * (bpm / 60)) % 1.0;
        const demoBass = Math.pow(Math.max(0, 1.0 - beatPhase * 2.8), 2.0) * 0.45;
        const bass = hasAudio ? rawBass : demoBass;
        const energy = Math.min(1.4, (hasAudio ? rawOverall * 0.65 + bass * 0.55 : demoBass * 0.8) * tierMult + tension * 0.65);

        smoothBass = THREE.MathUtils.lerp(smoothBass, bass, 0.20);

        // Serene, buoyant upward champagne float accelerating gently with the music
        const riseRate = (0.72 + energy * 1.15 + tension * 1.4 + dropImpact * 1.1) * tierMult;
        flowPhase += dt * riseRate;

        const visibleCount = Math.max(24, Math.min(HERO_BUBBLES, Math.round(HERO_BUBBLES * config.bubbleDensity)));
        heroBubbles.count = visibleCount;

        for (let i = 0; i < visibleCount; i++) {
            if (bCooldown[i] > 0) {
                bCooldown[i] -= dt;
                if (bCooldown[i] <= 0) {
                    resetBubble(i, false);
                } else {
                    _dummy.position.set(0, -30, 0);
                    _dummy.scale.setScalar(0.0001);
                    _dummy.updateMatrix();
                    heroBubbles.setMatrixAt(i, _dummy.matrix);
                    continue;
                }
            }

            bY[i] += dt * bSpeed[i] * riseRate;
            const swayX = bX[i] + Math.sin(elapsedTime * (1.1 + bSpeed[i] * 0.35) + bPhase[i]) * 0.48;

            // Natural occasional popping as bubbles reach their pop altitude
            if (bY[i] >= bPopY[i]) {
                bPopPre[i] += dt * 15.0; // crisp 0.065s pre-pop swell
                if (bPopPre[i] >= 1.0) {
                    triggerBubblePop(swayX, bY[i], bZ[i], 0.42 * bScale[i]);
                    bCooldown[i] = 0.6 + Math.random() * 1.8;
                    _dummy.position.set(0, -30, 0);
                    _dummy.scale.setScalar(0.0001);
                    _dummy.updateMatrix();
                    heroBubbles.setMatrixAt(i, _dummy.matrix);
                    continue;
                }
            }

            if (bY[i] > 8.6) {
                resetBubble(i, false);
            }

            const popSwell = 1.0 + bPopPre[i] * 0.24;
            const pulse = 1.0 + smoothBass * 0.10;
            const s = bScale[i] * pulse * popSwell;
            _dummy.position.set(swayX, bY[i], bZ[i]);
            // Subtle organic upward buoyancy stretch
            _dummy.scale.set(s, s * 1.03, s);
            _dummy.rotation.set(0, 0, 0);
            _dummy.updateMatrix();
            heroBubbles.setMatrixAt(i, _dummy.matrix);
        }
        heroBubbles.instanceMatrix.needsUpdate = true;

        // Advance active GPU champagne pop rings & spray droplets (hide idle slots)
        for (let i = 0; i < POP_POOL; i++) {
            const p = pops[i];
            if (p.age < 0) continue;
            p.age += dt;
            p.mat.uniforms.uAge.value = p.age;
            if (p.age > 0.56) {
                p.age = -1.0;
                p.mat.uniforms.uAge.value = -1.0;
                p.pts.visible = false;
            }
        }

        bgMat.uniforms.uEnergy.value = energy;
        bubbleMat.uniforms.uEnergy.value = energy;

        fizzMat.uniforms.uTime.value = elapsedTime;
        fizzMat.uniforms.uFlowPhase.value = flowPhase;
        fizzMat.uniforms.uEnergy.value = energy;
        fizzMat.uniforms.uDensity.value = config.bubbleDensity;
    }

    function updateConfig(patch = {}) {
        Object.assign(config, patch);
        applyTone();
    }

    function reset() {
        for (let i = 0; i < POP_POOL; i++) {
            pops[i].age = -1.0;
            pops[i].mat.uniforms.uAge.value = -1.0;
            pops[i].pts.visible = false;
        }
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
