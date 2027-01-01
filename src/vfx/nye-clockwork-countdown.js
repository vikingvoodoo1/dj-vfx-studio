// =============================================================================
// LONDON NYE: PALACE OF WESTMINSTER, BIG BEN & LONDON EYE (FX 32 / SCENE 33)
// Photorealistic Painterly London New Year's Eve Broadcast Scene (60 FPS):
//   - Deep royal twilight-blue London sky with dramatic backlit clouds & moon.
//   - High-detail pre-baked 1600x720 architectural panorama (Palace of
//     Westminster golden Perpendicular Gothic facade, Westminster Abbey twin
//     silver towers, dark Gothic foreground wing, Elizabeth Tower / Big Ben
//     with emerald gallery cornice & ornate spire, Portcullis House & sweeping
//     Westminster Bridge arches with glowing Victorian streetlamps).
//   - Real-time Inverted River Thames Water Reflection Shader sampling the
//     actual architectural panorama texture with liquid horizontal wave chop,
//     reflecting Big Ben's golden column, Parliament windows, Westminster Bridge,
//     cobalt twilight sky, London Eye LEDs, and aerial fireworks!
//   - Towering Animated Illuminated London Eye (Big Wheel) behind the Thames
//     embankment: twin LED-lit steel rims, 24 cross-braced tension spokes,
//     A-frame support struts, 32 glowing glass capsules (InstancedMesh), and
//     radial perimeter firework pinwheels launching right off the wheel rim!
//   - 8 pooled GPU vertex-shader firework bursts (2,240 particles) with rich
//     golden-hour & crimson/violet canopies + clean broadcast countdown banner.
// =============================================================================

import * as THREE from 'three';
import {
    createLondonSkylinePanoramaTexture,
    createBigBenDetailedDialTexture
} from './textures-london-nye.js';
import { createLondonWindowCharactersLayer } from './london-window-characters.js';

const DEFAULT_CONFIG = {
    theme: 'bbc_royal',         // 'bbc_royal' | 'thames_sapphire' | 'midnight_prism'
    fireworksIntensity: 1.0,
    beatLock: true,
    showCountdown: true,
    cameraZoomOnMidnight: true
};

const LONDON_THEMES = {
    bbc_royal: {
        eyePrimary: 0xff2654,
        eyeSecondary: 0x3b82f6,
        eyeGold: 0xffd75e,
        pyroSets: [
            [0xff3366, 0xffd86b, 0xffffff],
            [0xfbbf24, 0x8b5cf6, 0xfff5d6],
            [0xff4d79, 0x60a5fa, 0xffffff],
            [0xffd56b, 0xff5e2b, 0xfffbeb]
        ],
        hue: ['#ff3366', '#ffd75e', '#3b82f6', '#ffffff']
    },
    thames_sapphire: {
        eyePrimary: 0x38bdf8,
        eyeSecondary: 0x6366f1,
        eyeGold: 0xfde047,
        pyroSets: [
            [0x38bdf8, 0xfde047, 0xffffff],
            [0x818cf8, 0x38bdf8, 0xe0f2fe],
            [0xfbbf24, 0xf59e0b, 0xfffbeb],
            [0x60a5fa, 0xfde68a, 0xffffff]
        ],
        hue: ['#38bdf8', '#fde047', '#6366f1', '#ffffff']
    },
    midnight_prism: {
        eyePrimary: 0xe879f9,
        eyeSecondary: 0x22d3ee,
        eyeGold: 0xfbbf24,
        pyroSets: [
            [0xe879f9, 0x22d3ee, 0xffffff],
            [0xfbbf24, 0xf43f5e, 0xfff3cc],
            [0x34d399, 0x38bdf8, 0xfef08a],
            [0xfb7185, 0xa855f7, 0xffffff]
        ],
        hue: ['#e879f9', '#22d3ee', '#fbbf24', '#34d399']
    }
};

// 1. Deep Royal Cobalt Twilight London Sky + Drifting Backlit Clouds & Distant Moon
const LondonTwilightSkyShader = {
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
        uniform float uEnergy;
        uniform vec3 uPyroColor;
        uniform vec3 uEyeColor;
        varying vec2 vUv;

        void main() {
            float t = clamp(vUv.y, 0.0, 1.0);
            // Deep dramatic royal cobalt night sky (high contrast behind golden Big Ben & fireworks!)
            vec3 horizonCol = vec3(0.06, 0.12, 0.28);
            vec3 midSkyCol  = vec3(0.035, 0.08, 0.24);
            vec3 zenithCol  = vec3(0.012, 0.025, 0.09);
            vec3 col = t < 0.45
                ? mix(horizonCol, midSkyCol, t / 0.45)
                : mix(midSkyCol, zenithCol, (t - 0.45) / 0.55);

            // Moody midnight London cloud wisps catching subtle cobalt & firework bounce
            float c1 = sin(vUv.x * 11.0 + uTime * 0.05 + sin(vUv.y * 8.0) * 1.1) * cos(vUv.y * 12.0 - uTime * 0.04);
            float c2 = cos(vUv.x * 18.0 - uTime * 0.08) * sin(vUv.y * 16.0 + vUv.x * 4.0);
            float cloudMask = smoothstep(0.22, 0.88, 0.5 + 0.34 * c1 + 0.22 * c2);
            vec3 cloudDark = vec3(0.06, 0.08, 0.16);
            vec3 cloudLit = mix(vec3(0.11, 0.16, 0.32), uPyroColor * 0.48, clamp(uFlash * 0.65, 0.0, 1.0));
            col = mix(col, mix(cloudDark, cloudLit, 0.35 + 0.65 * (1.0 - t)), cloudMask * 0.52);

            // Subtle firework smoke glow across upper sky
            col += uPyroColor * (uFlash * 0.20 + uEnergy * 0.05) * (0.35 + 0.65 * cloudMask);

            // Soft London Eye glow aura on right side (x ~ 0.72, y ~ 0.48)
            vec2 eyeP = (vUv - vec2(0.72, 0.48)) * vec2(2.2, 1.1);
            float ek2 = dot(eyeP, eyeP) * 10.0;
            col += uEyeColor * (1.0 / (1.0 + ek2 + 0.42 * ek2 * ek2)) * (0.18 + uEnergy * 0.14);

            // Crisp distant full moon gleaming in right sky above Portcullis House
            vec2 mP = (vUv - vec2(0.77, 0.44)) * vec2(2.1, 1.0);
            float md2 = dot(mP, mP) * 3800.0;
            col += vec3(1.0, 0.98, 0.92) * (1.0 / (1.0 + md2 + 0.42 * md2 * md2)) * 1.05;

            gl_FragColor = vec4(col, 1.0);
        }
    `
};

// 2. Real-Time Inverted River Thames Water Reflection Shader!
// Samples the ACTUAL high-detail 1600x720 architectural panorama inverted vertically
// with realistic liquid horizontal river chop so EVERY golden Parliament window,
// Big Ben's glowing amber shaft, and Westminster Bridge arch shimmers in the Thames!
const LondonThamesWaterShader = {
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform sampler2D tSkyline;
        uniform float uTime;
        uniform float uFlash;
        uniform vec3 uPyroColor;
        uniform vec3 uEyeColor;
        varying vec2 vUv;

        void main() {
            // depth = 0 at shoreline top (vUv.y = 1), 1 at foreground bottom (vUv.y = 0)
            float depth = 1.0 - vUv.y;

            // Organic broken liquid Thames river chop (non-repetitive wave phases!)
            float wave1 = sin(depth * 42.0 - uTime * 2.1 + sin(vUv.x * 24.0) * 1.8);
            float wave2 = cos(depth * 88.0 + uTime * 3.1 - vUv.x * 38.0 + sin(depth * 17.0) * 2.2);
            float wave3 = sin(vUv.x * 52.0 + depth * 31.0 - uTime * 1.7);
            float rippleX = (wave1 * 0.0065 + wave2 * 0.0032) * (0.22 + depth * 1.15);
            float rippleY = (wave1 * 0.009 + wave3 * 0.004) * (0.14 + depth * 0.85);

            // Sample inverted architectural panorama texture (buildings right above shoreline!)
            vec2 refUv = vec2(
                clamp(vUv.x + rippleX, 0.002, 0.998),
                clamp(depth * 0.86 + rippleY, 0.002, 0.98)
            );
            vec4 bldRef = texture2D(tSkyline, refUv);

            // Rich dark royal-cobalt & warm charcoal Thames water reflecting the midnight sky
            vec3 skyWater = mix(vec3(0.055, 0.095, 0.20), vec3(0.022, 0.040, 0.095), depth);
            float skyGlint = smoothstep(0.32, 0.94, 0.5 + 0.30 * wave1 + 0.22 * wave2 * wave3);
            skyWater += vec3(0.08, 0.16, 0.36) * skyGlint * (0.32 + depth * 0.25);

            // Composite realistic mirrored buildings into the rippling river!
            float atten = 1.0 - depth * 0.36;
            vec3 waterCol = mix(skyWater, bldRef.rgb * (0.82 + skyGlint * 0.32) * atten, bldRef.a * 0.92);

            // Vivid golden Big Ben column shimmer right down center (~0.502)
            float benDist = (vUv.x - 0.502) * 19.0;
            float benShim = 1.0 / (1.0 + benDist * benDist);
            waterCol += vec3(1.0, 0.70, 0.16) * benShim * (0.16 + skyGlint * 0.42) * atten;

            // London Eye colourful LED reflection shimmering on the right river surface (~0.72)
            float eyeDist = (vUv.x - 0.72) * 7.0;
            float eyeShim = 1.0 / (1.0 + eyeDist * eyeDist);
            waterCol += uEyeColor * eyeShim * (0.14 + skyGlint * 0.38) * (1.0 - depth * 0.42);

            // Exploding aerial firework reflection flashes across the ripples
            waterCol += uPyroColor * skyGlint * uFlash * 0.42 * (1.0 - depth * 0.35);

            // Crisp dark shoreline contact edge right where buildings meet the Thames
            waterCol *= smoothstep(0.0, 0.035, depth);

            gl_FragColor = vec4(waterCol, 1.0);
        }
    `
};

// 3. Lush Multi-Style GPU Firework Burst Shader (Chrysanthemum, Weeping Willow & Saturn Ring!)
const LondonFireworkShader = {
    vertexShader: `
        attribute vec3 aDir;
        attribute float aTrail;
        attribute float aRand;
        uniform float uAge;
        uniform float uScale;
        uniform float uStyle; // 0 = chrysanthemum, 1 = weeping willow, 2 = saturn ring
        varying float vAlpha;
        varying float vTrail;

        void main() {
            if (uAge < 0.0) {
                gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
                gl_PointSize = 0.0;
                vAlpha = 0.0;
                return;
            }
            float isWillow = step(0.5, uStyle) * step(uStyle, 1.5);
            float isRing   = step(1.5, uStyle);
            float maxLife = 3.4 + isWillow * 0.85;
            float t = max(0.0, uAge - aTrail * (0.24 + isWillow * 0.10));
            float life = t / maxLife;
            if (life >= 1.0) {
                gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
                gl_PointSize = 0.0;
                vAlpha = 0.0;
                return;
            }
            float drag = 1.0 - 1.0 / (1.0 + t * 2.45);
            vec3 dir = aDir;
            if (isRing > 0.5) {
                dir.y *= 0.28;
                dir = normalize(dir);
            }
            vec3 pos = dir * (drag * (3.8 + aRand * 2.8) * uScale);
            pos.y -= (1.05 + isWillow * 0.85) * t * t;

            vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
            gl_Position = projectionMatrix * mvPos;

            float fade = (1.0 - smoothstep(0.42, 1.0, life)) * smoothstep(0.0, 0.04, uAge);
            float tw = 0.72 + 0.28 * sin(uAge * 24.0 + aRand * 62.8);
            vAlpha = fade * (1.0 - aTrail * 0.64) * tw;
            vTrail = aTrail;
            gl_PointSize = clamp(mix(19.0, 7.0, aTrail) * (1.0 - life * 0.45) * (15.0 / max(3.0, -mvPos.z)), 1.5, 38.0);
        }
    `,
    fragmentShader: `
        uniform vec3 uColCore;
        uniform vec3 uColMid;
        uniform vec3 uColTail;
        varying float vAlpha;
        varying float vTrail;

        void main() {
            if (vAlpha < 0.01) discard;
            vec2 p = gl_PointCoord - 0.5;
            float d2 = dot(p, p);
            if (d2 > 0.25) discard;
            float glow = 1.0 / (1.0 + d2 * 32.0 + d2 * d2 * 260.0);
            vec3 col = mix(uColCore, uColMid, smoothstep(0.0, 0.42, vTrail));
            col = mix(col, uColTail, smoothstep(0.42, 1.0, vTrail));
            gl_FragColor = vec4(col * 1.48, glow * vAlpha);
        }
    `
};

// 3b. Realistic Architectural Glass Capsule Shader for the 32 London Eye Pods
// Renders curved glass dome, dark horizontal steel structural mullion bands,
// warm illuminated interior passenger cabin floor, crisp glass specular glint & theme LED trim!
const EyeCapsuleGlassShader = {
    vertexShader: `
        varying vec3 vLocalPos;
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        varying vec3 vInstColor;
        void main() {
            vLocalPos = position;
            vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
            vNormalW = normalize(mat3(modelMatrix * instanceMatrix) * normal);
            vViewDir = normalize(cameraPosition - worldPos.xyz);
            #ifdef USE_INSTANCING_COLOR
                vInstColor = instanceColor;
            #else
                vInstColor = vec3(1.0, 0.92, 0.72);
            #endif
            gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
    `,
    fragmentShader: `
        uniform vec3 uEyeColor;
        varying vec3 vLocalPos;
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        varying vec3 vInstColor;

        void main() {
            vec3 N = normalize(vNormalW);
            vec3 V = normalize(vViewDir);
            float ndotv = clamp(dot(N, V), 0.0, 1.0);
            float fresnel = pow(1.0 - ndotv, 2.2);

            // Normalized local coordinates inside the oval glass capsule
            float yNorm = clamp(vLocalPos.y / 0.19, -1.0, 1.0);
            float xNorm = clamp(vLocalPos.x / 0.36, -1.0, 1.0);

            // Dark structural steel floor base + thin curved rib mullions
            float floorBand = smoothstep(-0.32, -0.58, yNorm);
            float rib1 = smoothstep(0.06, 0.015, abs(abs(xNorm) - 0.38));
            float rib2 = smoothstep(0.055, 0.012, abs(yNorm + 0.18));
            float frameMask = clamp(floorBand + (rib1 + rib2) * 0.65, 0.0, 1.0);

            // Warm interior cabin glow + reflective twilight glass dome
            vec3 glassBody = mix(vec3(0.20, 0.28, 0.44), vec3(1.0, 0.90, 0.66), smoothstep(0.55, -0.35, yNorm));
            vec3 cabinTint = mix(glassBody, vInstColor, 0.42);
            vec3 steelCol  = vec3(0.11, 0.13, 0.18) + uEyeColor * 0.22;

            vec3 col = mix(cabinTint, steelCol, frameMask);

            // Crisp studio specular reflection across curved top glass canopy
            vec3 L = normalize(vec3(-0.4, 0.8, 0.6));
            float spec = pow(max(dot(N, normalize(L + V)), 0.0), 40.0) * (1.0 - floorBand);
            col += vec3(1.0, 0.99, 0.96) * spec * 1.35 + uEyeColor * fresnel * 0.55;

            gl_FragColor = vec4(col, 0.96);
        }
    `
};

function createLondonBurstGeo() {
    const rays = 56;
    const steps = 5;
    const total = rays * steps;
    const pos = new Float32Array(total * 3);
    const dir = new Float32Array(total * 3);
    const trl = new Float32Array(total);
    const rnd = new Float32Array(total);
    const phi = Math.PI * (3.0 - Math.sqrt(5.0));
    let ptr = 0;
    for (let i = 0; i < rays; i++) {
        const y = 1.0 - (i / (rays - 1)) * 2.0;
        const r = Math.sqrt(Math.max(0, 1.0 - y * y));
        const th = phi * i + (Math.random() - 0.5) * 0.24;
        const dx = Math.cos(th) * r;
        const dy = y;
        const dz = Math.sin(th) * r * 0.5;
        const rv = Math.random();
        for (let s = 0; s < steps; s++) {
            dir[ptr * 3] = dx; dir[ptr * 3 + 1] = dy; dir[ptr * 3 + 2] = dz;
            trl[ptr] = s / (steps - 1);
            rnd[ptr] = rv;
            ptr++;
        }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aDir', new THREE.BufferAttribute(dir, 3));
    geo.setAttribute('aTrail', new THREE.BufferAttribute(trl, 1));
    geo.setAttribute('aRand', new THREE.BufferAttribute(rnd, 1));
    return geo;
}

export function createNyeClockworkCountdownScene(rootGroup, { starburstTex } = {}) {
    const config = { ...DEFAULT_CONFIG };
    let theme = LONDON_THEMES[config.theme];

    // Pre-allocated scratch helpers (ZERO per-frame GC allocations!)
    const _dummy = new THREE.Object3D();
    const _col = new THREE.Color();
    const _camPos = new THREE.Vector3(0, 0.2, 16.0);
    const _camLook = new THREE.Vector3(0, 0.2, 0);
    const _pyroFlashCol = new THREE.Color(0xff3366);
    const _eyeCol = new THREE.Color(theme.eyePrimary);

    const skylineTex = createLondonSkylinePanoramaTexture();
    const dialTex = createBigBenDetailedDialTexture();

    // 1. Royal Cobalt Twilight Sky Backdrop (bottom flush at WATERLINE_Y — zero wasted overdraw behind Thames water!)
    const skyMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uFlash: { value: 0 },
            uEnergy: { value: 0.35 },
            uPyroColor: { value: _pyroFlashCol.clone() },
            uEyeColor: { value: _eyeCol.clone() }
        },
        vertexShader: LondonTwilightSkyShader.vertexShader,
        fragmentShader: LondonTwilightSkyShader.fragmentShader,
        depthWrite: false
    });
    const skyPlane = new THREE.Mesh(new THREE.PlaneGeometry(84, 24), skyMat);
    skyPlane.position.set(0, 10.35, -9.5);
    rootGroup.add(skyPlane);

    // 2. Towering Animated Illuminated London Eye (Rising majestically behind Portcullis House!)
    const eyeRig = new THREE.Group();
    eyeRig.position.set(10.2, 4.1, -5.8);
    rootGroup.add(eyeRig);

    const WHEEL_R = 5.15;
    const legMat = new THREE.MeshBasicMaterial({ color: 0x161c2c });
    const legGeo = new THREE.BoxGeometry(0.18, 5.6, 0.14);
    const legL = new THREE.Mesh(legGeo, legMat);
    legL.position.set(-1.15, -2.5, -0.25);
    legL.rotation.z = -0.32;
    eyeRig.add(legL);
    const legR = new THREE.Mesh(legGeo, legMat);
    legR.position.set(1.15, -2.5, -0.25);
    legR.rotation.z = 0.32;
    eyeRig.add(legR);

    const wheelSpinner = new THREE.Group();
    eyeRig.add(wheelSpinner);

    const outerRimMat = new THREE.MeshBasicMaterial({ color: theme.eyePrimary, transparent: true, opacity: 0.94 });
    const innerRimMat = new THREE.MeshBasicMaterial({ color: theme.eyeGold, transparent: true, opacity: 0.86 });
    wheelSpinner.add(new THREE.Mesh(new THREE.TorusGeometry(WHEEL_R, 0.095, 10, 72), outerRimMat));
    wheelSpinner.add(new THREE.Mesh(new THREE.TorusGeometry(WHEEL_R - 0.34, 0.055, 8, 72), innerRimMat));

    // 24 Delicate Radial Tension Spokes (single LineSegments draw call!)
    const SPOKES = 24;
    const spVerts = new Float32Array(SPOKES * 6);
    for (let i = 0; i < SPOKES; i++) {
        const a = (i / SPOKES) * Math.PI * 2;
        spVerts[i * 6 + 3] = Math.cos(a) * WHEEL_R;
        spVerts[i * 6 + 4] = Math.sin(a) * WHEEL_R;
    }
    const spGeo = new THREE.BufferGeometry();
    spGeo.setAttribute('position', new THREE.BufferAttribute(spVerts, 3));
    wheelSpinner.add(new THREE.LineSegments(spGeo, new THREE.LineBasicMaterial({
        color: 0xdbeafe, transparent: true, opacity: 0.52
    })));

    // Central London Eye Hub + Glow Halo
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.32, 20), new THREE.MeshBasicMaterial({ color: 0xfff8dc }));
    hub.rotation.x = Math.PI * 0.5;
    eyeRig.add(hub);

    const hubHaloMat = new THREE.SpriteMaterial({
        map: starburstTex || null,
        color: theme.eyePrimary,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const hubHalo = new THREE.Sprite(hubHaloMat);
    hubHalo.scale.set(4.8, 4.8, 1);
    hubHalo.position.z = 0.2;
    eyeRig.add(hubHalo);

    // 32 Realistic Architectural Glass Capsules + Metallic Mounting Rings (lean vertex budget, 2 draw calls!)
    const CAPSULES = 32;
    const capGeo = new THREE.SphereGeometry(0.24, 12, 8);
    capGeo.scale(1.52, 0.78, 0.80);
    const capsuleMat = new THREE.ShaderMaterial({
        uniforms: {
            uEyeColor: { value: _eyeCol.clone() }
        },
        vertexShader: EyeCapsuleGlassShader.vertexShader,
        fragmentShader: EyeCapsuleGlassShader.fragmentShader,
        transparent: true
    });
    const capsuleInst = new THREE.InstancedMesh(capGeo, capsuleMat, CAPSULES);
    eyeRig.add(capsuleInst);

    // Metallic rim cradle rings anchoring every glass capsule onto the wheel outer truss
    const cradleGeo = new THREE.TorusGeometry(0.14, 0.028, 5, 10);
    const cradleInst = new THREE.InstancedMesh(
        cradleGeo,
        new THREE.MeshBasicMaterial({ color: 0xb8c8de, transparent: true, opacity: 0.78 }),
        CAPSULES
    );
    eyeRig.add(cradleInst);

    // 16 Delicate Tapered Radial Firework Spark Jets firing off the London Eye Rim!
    const RIM_JETS = 16;
    const jetGeo = new THREE.ConeGeometry(0.11, 2.4, 4);
    jetGeo.translate(0, 1.2, 0);
    const rimJetMat = new THREE.MeshBasicMaterial({
        color: 0xffd966,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const rimJetInst = new THREE.InstancedMesh(jetGeo, rimJetMat, RIM_JETS);
    wheelSpinner.add(rimJetInst);

    // 3. 12 Pooled GPU Firework Bursts — Exploding BOTH BEHIND (renderOrder 0) AND IN FRONT OF (renderOrder 6) the Buildings!
    const sharedBurstGeo = createLondonBurstGeo();
    const PYRO_POOL = 12;
    const bursts = [];
    for (let i = 0; i < PYRO_POOL; i++) {
        const bMat = new THREE.ShaderMaterial({
            uniforms: {
                uAge: { value: -1.0 },
                uScale: { value: 1.0 },
                uStyle: { value: i % 3 },
                uColCore: { value: new THREE.Color(0xffffff) },
                uColMid: { value: new THREE.Color(0xff3366) },
                uColTail: { value: new THREE.Color(0xffd86b) }
            },
            vertexShader: LondonFireworkShader.vertexShader,
            fragmentShader: LondonFireworkShader.fragmentShader,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });
        const pts = new THREE.Points(sharedBurstGeo, bMat);
        pts.frustumCulled = false;
        pts.visible = false;
        pts.renderOrder = 0;
        rootGroup.add(pts);

        const flMat = new THREE.SpriteMaterial({
            map: starburstTex || null,
            color: 0xffd56b,
            transparent: true,
            opacity: 0.0,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const fl = new THREE.Sprite(flMat);
        fl.visible = false;
        fl.renderOrder = 0;
        rootGroup.add(fl);
        bursts.push({ pts, mat: bMat, fl, flMat, age: -1.0 });
    }

    // 4. Ultra-Detailed Architectural London Skyline Plane (Wide 46 x 17.5 edge-to-edge on ANY ultrawide!)
    const SKYLINE_W = 46.0;
    const SKYLINE_H = 17.5;
    const WATERLINE_Y = -1.65;
    const skylineMat = new THREE.MeshBasicMaterial({
        map: skylineTex,
        transparent: true,
        depthWrite: false
    });
    const skylineMesh = new THREE.Mesh(new THREE.PlaneGeometry(SKYLINE_W, SKYLINE_H), skylineMat);
    skylineMesh.position.set(0, WATERLINE_Y + SKYLINE_H * 0.5, -2.5);
    skylineMesh.renderOrder = 2;
    rootGroup.add(skylineMesh);

    // 4b. Big Ben Illuminated Animated Clock Dial & Hands aligned pixel-exact to Elizabeth Tower (benX=804/1600, y=302/720)!
    const dialWorldX = ((804 / 1600) - 0.5) * SKYLINE_W;
    const dialWorldY = WATERLINE_Y + ((720 - 302) / 720) * SKYLINE_H;
    const dialGroup = new THREE.Group();
    dialGroup.position.set(dialWorldX, dialWorldY, -2.35);
    rootGroup.add(dialGroup);

    const dialMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(2.38, 2.38),
        new THREE.MeshBasicMaterial({ map: dialTex, transparent: true, depthWrite: false })
    );
    dialMesh.renderOrder = 3;
    dialGroup.add(dialMesh);

    // 4c. Living London Building Windows (Random Slow ON/OFF) + Portcullis House NYE Rave Building!
    // Mapped pixel-exact to the 1600x720 baked panorama (2 single InstancedMesh draw calls — zero GC!)
    const pxToWorldX = (px) => ((px / 1600) - 0.5) * SKYLINE_W;
    const pyToWorldY = (py) => WATERLINE_Y + ((720 - py) / 720) * SKYLINE_H;
    const pwToWorldW = (pw) => (pw / 1600) * SKYLINE_W;
    const phToWorldH = (ph) => (ph / 720) * SKYLINE_H;
    const bridgeDeckYAtPx = (px) => 626 + ((px - 836) / (1600 - 836)) * (524 - 626);

    const cityWindows = [];
    const raveWindows = [];

    // Parliament Left Riverfront Wing (x: 0..424)
    for (let bx = 0; bx < 416; bx += 32) {
        const tiers = [510, 558, 610, 658];
        for (let t = 0; t < tiers.length; t++) {
            cityWindows.push({ cx: bx + 19, cy: tiers[t] + 17, w: 17, h: 32 });
        }
    }
    // Dark Gothic Foreground Wing / Speaker's House (x: 410..684)
    for (let col = 0; col < 5; col++) {
        const wx = 442 + col * 52;
        for (let row = 0; row < 3; row++) {
            cityWindows.push({ cx: wx + 12, cy: 476 + row * 72 + 18, w: 24, h: 34 });
        }
    }
    // Parliament Inner Wing (left of Big Ben: 676..752)
    for (let bx = 676; bx < 748; bx += 26) {
        for (const wy of [534, 582, 634]) {
            cityWindows.push({ cx: bx + 16, cy: wy + 17, w: 12, h: 32 });
        }
    }
    // Whitehall Building behind Westminster Bridge Abutment (x: 860..1044)
    for (let wx = 860; wx < 1038; wx += 15) {
        for (const wy of [512, 540, 568]) {
            if (wy + 20 < bridgeDeckYAtPx(wx + 4) - 10) {
                cityWindows.push({ cx: wx + 4, cy: wy + 9, w: 8.5, h: 17.5 });
            }
        }
    }
    // Portcullis House (x: 1060..1510) -> THE NYE RAVE PARTY BUILDING!
    let raveColIdx = 0;
    for (let wx = 1060; wx < 1516; wx += 22) {
        for (let row = 0; row < 4; row++) {
            const wy = 490 + row * 28;
            if (wy + 18 < bridgeDeckYAtPx(wx + 7) - 12) {
                raveWindows.push({ cx: wx + 7, cy: wy + 9, w: 14.5, h: 18, col: raveColIdx, row });
            }
        }
        raveColIdx++;
    }

    const winQuadGeo = new THREE.PlaneGeometry(1, 1);

    // Pre-bake 2 high-detail architectural window textures ONCE at init (zero runtime uploads!):
    //   1. Gothic 3-pane mullioned window (for Parliament, Speaker's House & Whitehall)
    //   2. Modern recessed glass office bay with dark bronze mullions & ceiling shade (for Portcullis House)
    function createGothicWindowTex() {
        const c = document.createElement('canvas');
        c.width = 96;
        c.height = 128;
        const ctx = c.getContext('2d');
        ctx.clearRect(0, 0, 96, 128);

        // Soft warm interior light gradient (darker ceiling & sill, glowing mid-lower room)
        const g = ctx.createLinearGradient(0, 8, 0, 120);
        g.addColorStop(0.0, 'rgba(130, 118, 108, 0.78)');
        g.addColorStop(0.28, 'rgba(235, 224, 206, 0.94)');
        g.addColorStop(0.76, 'rgba(255, 250, 238, 1.0)');
        g.addColorStop(1.0, 'rgba(140, 122, 104, 0.85)');
        ctx.fillStyle = g;
        ctx.fillRect(6, 10, 84, 110);

        // Subtle Gothic arched tracery top shadow + 3 vertical stone mullions + horizontal transom
        ctx.fillStyle = 'rgba(18, 13, 12, 0.88)';
        ctx.fillRect(0, 0, 96, 12);          // top stone lintel
        ctx.fillRect(0, 118, 96, 10);        // bottom stone sill
        ctx.fillRect(0, 0, 7, 128);          // left jamb
        ctx.fillRect(89, 0, 7, 128);         // right jamb
        ctx.fillRect(32, 10, 5, 110);        // left Gothic mullion
        ctx.fillRect(59, 10, 5, 110);        // right Gothic mullion
        ctx.fillRect(6, 48, 84, 5);          // carved horizontal transom
        // Delicate diagonal glass specular sheen
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.beginPath();
        ctx.moveTo(10, 14); ctx.lineTo(44, 14); ctx.lineTo(10, 72);
        ctx.closePath();
        ctx.fill();

        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.generateMipmaps = false;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        return tex;
    }

    function createModernGlassWindowTex() {
        const c = document.createElement('canvas');
        c.width = 96;
        c.height = 96;
        const ctx = c.getContext('2d');
        ctx.clearRect(0, 0, 96, 96);

        // Sleek architectural interior wash (blinds/ceiling shadow at top, crisp luminous lower glass)
        const g = ctx.createLinearGradient(0, 6, 0, 90);
        g.addColorStop(0.0, 'rgba(90, 92, 105, 0.72)');
        g.addColorStop(0.32, 'rgba(225, 228, 240, 0.94)');
        g.addColorStop(0.84, 'rgba(255, 255, 255, 1.0)');
        g.addColorStop(1.0, 'rgba(130, 134, 150, 0.82)');
        ctx.fillStyle = g;
        ctx.fillRect(6, 6, 84, 84);

        // Crisp dark bronze structural window frame + center vertical mullion + subtle venetian line
        ctx.fillStyle = 'rgba(16, 15, 18, 0.92)';
        ctx.fillRect(0, 0, 96, 8);
        ctx.fillRect(0, 88, 96, 8);
        ctx.fillRect(0, 0, 7, 96);
        ctx.fillRect(89, 0, 7, 96);
        ctx.fillRect(46, 6, 4, 84);
        ctx.fillStyle = 'rgba(18, 18, 24, 0.42)';
        ctx.fillRect(6, 22, 84, 3);
        ctx.fillRect(6, 64, 84, 2);

        // Subtle curved studio glass reflection highlight
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.beginPath();
        ctx.moveTo(9, 10); ctx.lineTo(42, 10); ctx.lineTo(9, 52);
        ctx.closePath();
        ctx.fill();

        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.generateMipmaps = false;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        return tex;
    }

    const gothicWinTex = createGothicWindowTex();
    const modernWinTex = createModernGlassWindowTex();

    // City Windows InstancedMesh (Architectural Gothic mullions fading smoothly between dark glass & warm rooms!)
    const CITY_WIN_COUNT = cityWindows.length;
    const cityWinInst = new THREE.InstancedMesh(
        winQuadGeo,
        new THREE.MeshBasicMaterial({ map: gothicWinTex, color: 0xffffff, transparent: true, opacity: 0.94, depthWrite: false }),
        CITY_WIN_COUNT
    );
    cityWinInst.renderOrder = 3;
    rootGroup.add(cityWinInst);

    const cwCur = new Float32Array(CITY_WIN_COUNT);
    const cwTarget = new Float32Array(CITY_WIN_COUNT);
    const cwNextToggle = new Float32Array(CITY_WIN_COUNT);
    const cwFadeRate = new Float32Array(CITY_WIN_COUNT);
    const cwWarmth = new Float32Array(CITY_WIN_COUNT);

    const _colOff = new THREE.Color(0x161114);
    const _colWarmA = new THREE.Color(0xd99438); // Antique warm amber
    const _colWarmB = new THREE.Color(0xf5d694); // Soft tungsten ivory
    const _colWarmTmp = new THREE.Color();

    for (let i = 0; i < CITY_WIN_COUNT; i++) {
        const w = cityWindows[i];
        _dummy.position.set(pxToWorldX(w.cx), pyToWorldY(w.cy), -2.42);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(pwToWorldW(w.w), phToWorldH(w.h), 1);
        _dummy.updateMatrix();
        cityWinInst.setMatrixAt(i, _dummy.matrix);

        // Varied natural room brightness (dark, dimly lit study, or warm chamber — never flat uniform blocks!)
        const roll = Math.random();
        const initialLevel = roll < 0.44 ? 0.0 : (roll < 0.72 ? (0.42 + Math.random() * 0.25) : (0.76 + Math.random() * 0.24));
        cwCur[i] = initialLevel;
        cwTarget[i] = initialLevel;
        cwNextToggle[i] = 2.0 + Math.random() * 16.0;
        cwFadeRate[i] = 0.28 + Math.random() * 0.42; // Silky slow architectural light fades
        cwWarmth[i] = Math.random();
        _colWarmTmp.copy(_colWarmA).lerp(_colWarmB, cwWarmth[i]);
        _col.copy(_colOff).lerp(_colWarmTmp, cwCur[i]);
        cityWinInst.setColorAt(i, _col);
    }
    cityWinInst.instanceMatrix.needsUpdate = true;
    if (cityWinInst.instanceColor) cityWinInst.instanceColor.needsUpdate = true;

    // Portcullis House Modern Glass Facade — Stylish Curated NYE Penthouse Rave!
    // Most windows stay dark smoked glass or quiet warm tungsten; ONLY a select penthouse party suite
    // (~26% of windows) breathes with tasteful, synchronized London club lighting!
    const RAVE_WIN_COUNT = raveWindows.length;
    const raveWinInst = new THREE.InstancedMesh(
        winQuadGeo,
        new THREE.MeshBasicMaterial({ map: modernWinTex, color: 0xffffff, transparent: true, opacity: 0.96, depthWrite: false }),
        RAVE_WIN_COUNT
    );
    raveWinInst.renderOrder = 3;
    rootGroup.add(raveWinInst);

    // Curated London Luxury Club Palette (deep velvet violet, electric cyan, rose-magenta & champagne gold)
    const RAVE_PALETTE = [
        new THREE.Color(0xc026d3), // Deep Club Magenta-Fuchsia
        new THREE.Color(0x0ea5e9), // London Sapphire-Cyan
        new THREE.Color(0x7c3aed), // Midnight UV Violet
        new THREE.Color(0xe11d74), // Velvet Rose-Crimson
        new THREE.Color(0xf59e0b)  // Warm Champagne Amber
    ];
    const _colSmokedGlass = new THREE.Color(0x161822);
    const _colQuietOffice = new THREE.Color(0xc89a56);
    const _raveTintA = new THREE.Color();
    const _raveTintB = new THREE.Color();

    // Window roles inside Portcullis House:
    //   0 = Dark smoked midnight glass (~55%)
    //   1 = Quiet warm amber office (~17%)
    //   2 = VIP NYE Penthouse Rave Suite (~28% — clustered stylishly across top-floor penthouse & select pockets!)
    const rwRole = new Uint8Array(RAVE_WIN_COUNT);
    const rwPhase = new Float32Array(RAVE_WIN_COUNT);
    const rwLevel = new Float32Array(RAVE_WIN_COUNT);
    const rwTarget = new Float32Array(RAVE_WIN_COUNT);
    const rwTimer = new Float32Array(RAVE_WIN_COUNT);

    for (let i = 0; i < RAVE_WIN_COUNT; i++) {
        const rw = raveWindows[i];
        _dummy.position.set(pxToWorldX(rw.cx), pyToWorldY(rw.cy), -2.41);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(pwToWorldW(rw.w), phToWorldH(rw.h), 1);
        _dummy.updateMatrix();
        raveWinInst.setMatrixAt(i, _dummy.matrix);

        // Curated stylish party suite: top floor (row 0, cols 4..13) + a small stylish lounge pocket on row 1 (cols 6..10)
        // Skipping occasional divider bays so it looks like real architectural penthouse suites, not a uniform grid!
        const inPenthouseClub = (rw.row === 0 && rw.col >= 4 && rw.col <= 13 && (rw.col % 4 !== 0))
            || (rw.row === 1 && rw.col >= 6 && rw.col <= 10 && (rw.col !== 8));
        if (inPenthouseClub) {
            rwRole[i] = 2;
        } else if (((rw.col * 7 + rw.row * 13) % 6) === 0) {
            rwRole[i] = 1; // Quiet warm office room
        } else {
            rwRole[i] = 0; // Sleek dark smoked glass
        }

        rwPhase[i] = (rw.col * 0.55 + rw.row * 1.3);
        rwLevel[i] = rwRole[i] === 1 ? (0.45 + Math.random() * 0.45) : (rwRole[i] === 2 ? 0.85 : 0.0);
        rwTarget[i] = rwLevel[i];
        rwTimer[i] = 3.0 + Math.random() * 14.0;

        if (rwRole[i] === 0) {
            raveWinInst.setColorAt(i, _colSmokedGlass);
        } else if (rwRole[i] === 1) {
            _col.copy(_colSmokedGlass).lerp(_colQuietOffice, rwLevel[i]);
            raveWinInst.setColorAt(i, _col);
        } else {
            raveWinInst.setColorAt(i, RAVE_PALETTE[0]);
        }
    }
    raveWinInst.instanceMatrix.needsUpdate = true;
    if (raveWinInst.instanceColor) raveWinInst.instanceColor.needsUpdate = true;

    // Subtle Stylish Club Glow Halo softly grazing ONLY the VIP Penthouse Suite zone on Portcullis House
    const raveGlowMat = new THREE.SpriteMaterial({
        map: starburstTex || null,
        color: 0xc026d3,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const raveGlow = new THREE.Sprite(raveGlowMat);
    raveGlow.position.set(pxToWorldX(1248), pyToWorldY(504), -2.38);
    raveGlow.scale.set(7.4, 2.6, 1);
    raveGlow.renderOrder = 3;
    rootGroup.add(raveGlow);

    // 4d. Animated Drunk Parliament Politicians (party hats, kazoos, toasting flutes) + Penthouse Ravers!
    const windowCharacters = createLondonWindowCharactersLayer(rootGroup, {
        cityWindows,
        raveWindows,
        rwRole,
        pxToWorldX,
        pyToWorldY,
        pwToWorldW,
        phToWorldH
    });

    const dialGlowMat = new THREE.SpriteMaterial({
        map: starburstTex || null,
        color: 0xffe89e,
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const dialGlow = new THREE.Sprite(dialGlowMat);
    dialGlow.scale.set(4.5, 4.5, 1);
    dialGlow.position.z = -0.02;
    dialGroup.add(dialGlow);

    // Expanding Golden Bell-Chime Shockwave Ring
    const chimeRingMat = new THREE.MeshBasicMaterial({
        color: 0xffe89e,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const chimeRing = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.08, 40), chimeRingMat);
    chimeRing.position.z = 0.08;
    dialGroup.add(chimeRing);

    // High-Contrast Sculpted Victorian Prussian-Blue Gothic Clock Hands on Big Ben (pre-baked once at init!)
    function createGothicHandTex(kind) {
        const c = document.createElement('canvas');
        c.width = 64;
        c.height = 256;
        const ctx = c.getContext('2d');
        ctx.clearRect(0, 0, 64, 256);
        const cx = 32;

        ctx.fillStyle = '#061228'; // Deep obsidian Prussian Blue for instant readability
        ctx.strokeStyle = '#f2c95c'; // Crisp thin gilded rim highlight
        ctx.lineWidth = 1.8;

        if (kind === 'hour') {
            // Bold pierced Gothic spade-tip hour hand + ornate counterweight
            ctx.beginPath();
            ctx.moveTo(cx, 12);
            ctx.lineTo(cx + 19, 78);
            ctx.lineTo(cx + 10, 96);
            ctx.lineTo(cx + 9.5, 198);
            ctx.lineTo(cx + 14, 228);
            ctx.lineTo(cx, 244);
            ctx.lineTo(cx - 14, 228);
            ctx.lineTo(cx - 9.5, 198);
            ctx.lineTo(cx - 10, 96);
            ctx.lineTo(cx - 19, 78);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            // Pierced Gothic cutout inside spade head
            ctx.globalCompositeOperation = 'destination-out';
            ctx.beginPath(); ctx.arc(cx, 66, 5.2, 0, Math.PI * 2); ctx.fill();
            ctx.globalCompositeOperation = 'source-over';
        } else {
            // Bold tapered Victorian fleur-de-lis minute hand
            ctx.beginPath();
            ctx.moveTo(cx, 6);
            ctx.lineTo(cx + 11, 56);
            ctx.lineTo(cx + 7.5, 74);
            ctx.lineTo(cx + 7.5, 206);
            ctx.lineTo(cx + 11, 234);
            ctx.lineTo(cx, 246);
            ctx.lineTo(cx - 11, 234);
            ctx.lineTo(cx - 7.5, 206);
            ctx.lineTo(cx - 7.5, 74);
            ctx.lineTo(cx - 11, 56);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }
        // Central gilded pivot boss
        ctx.fillStyle = '#ffe288';
        ctx.beginPath(); ctx.arc(cx, 182, 9.0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#061228';
        ctx.lineWidth = 2.0;
        ctx.stroke();

        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.generateMipmaps = false;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        return tex;
    }

    const hourPivot = new THREE.Group();
    const hourBlade = new THREE.Mesh(
        new THREE.PlaneGeometry(0.35, 0.94),
        new THREE.MeshBasicMaterial({ map: createGothicHandTex('hour'), transparent: true, depthWrite: false })
    );
    hourBlade.position.y = 0.20;
    hourBlade.renderOrder = 4;
    hourPivot.add(hourBlade);
    hourPivot.position.z = 0.05;
    dialGroup.add(hourPivot);

    const minPivot = new THREE.Group();
    const minBlade = new THREE.Mesh(
        new THREE.PlaneGeometry(0.27, 1.24),
        new THREE.MeshBasicMaterial({ map: createGothicHandTex('minute'), transparent: true, depthWrite: false })
    );
    minBlade.position.y = 0.26;
    minBlade.renderOrder = 4;
    minPivot.add(minBlade);
    minPivot.position.z = 0.06;
    dialGroup.add(minPivot);

    const secPivot = new THREE.Group();
    const secBlade = new THREE.Mesh(
        new THREE.PlaneGeometry(0.018, 0.88),
        new THREE.MeshBasicMaterial({ color: 0xe5b848, transparent: true, opacity: 0.45, depthWrite: false })
    );
    secBlade.position.y = 0.30;
    secBlade.renderOrder = 4;
    secPivot.add(secBlade);
    secPivot.position.z = 0.07;
    dialGroup.add(secPivot);

    // 5. Real Inverted River Thames Water Reflection Plane (Full edge-to-edge width below WATERLINE_Y!)
    const WATER_H = 12.0;
    const waterMat = new THREE.ShaderMaterial({
        uniforms: {
            tSkyline: { value: skylineTex },
            uTime: { value: 0 },
            uFlash: { value: 0 },
            uPyroColor: { value: _pyroFlashCol.clone() },
            uEyeColor: { value: _eyeCol.clone() }
        },
        vertexShader: LondonThamesWaterShader.vertexShader,
        fragmentShader: LondonThamesWaterShader.fragmentShader,
        depthWrite: false
    });
    const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(SKYLINE_W, WATER_H), waterMat);
    waterMesh.position.set(0, WATERLINE_Y - WATER_H * 0.5, -2.45);
    waterMesh.renderOrder = 1;
    rootGroup.add(waterMesh);

    // 6. Grand Box-Free Water-Shimmering Countdown Timer over River Thames (640x192 throttled CanvasTexture + GPU Water Shimmer Shader!)
    const cdCanvas = document.createElement('canvas');
    cdCanvas.width = 640;
    cdCanvas.height = 192;
    const cdCtx = cdCanvas.getContext('2d');
    const cdTex = new THREE.CanvasTexture(cdCanvas);
    cdTex.colorSpace = THREE.SRGBColorSpace;
    cdTex.generateMipmaps = false;
    cdTex.minFilter = THREE.LinearFilter;
    cdTex.magFilter = THREE.LinearFilter;

    // Pre-allocate luxury champagne-gold digit fill gradient ONCE at init (zero per-frame allocations!)
    const cdDigitGradIdle = cdCtx.createLinearGradient(0, 14, 0, 136);
    cdDigitGradIdle.addColorStop(0.0, '#fffdf2');
    cdDigitGradIdle.addColorStop(0.45, '#ffefb8');
    cdDigitGradIdle.addColorStop(1.0, '#e5b84e');
    const cdDigitGradPulse = cdCtx.createLinearGradient(0, 14, 0, 136);
    cdDigitGradPulse.addColorStop(0.0, '#ffffff');
    cdDigitGradPulse.addColorStop(0.50, '#fff6d4');
    cdDigitGradPulse.addColorStop(1.0, '#ffcf66');

    const cdMat = new THREE.ShaderMaterial({
        uniforms: {
            tCountdown: { value: cdTex },
            uTime: { value: 0 },
            uOpacity: { value: 0.84 },
            uFlash: { value: 0 },
            uPyroColor: { value: new THREE.Color(0xffd266) }
        },
        vertexShader: `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform sampler2D tCountdown;
            uniform float uTime;
            uniform float uOpacity;
            uniform float uFlash;
            uniform vec3 uPyroColor;
            varying vec2 vUv;

            void main() {
                // Split vertical plane: top 70% = grand translucent shimmering digits, bottom 30% = liquid Thames water reflection!
                if (vUv.y >= 0.30) {
                    float ny = (vUv.y - 0.30) / 0.70;
                    // Gentle liquid water ripple stronger near bottom of numerals so digits stay razor-readable while shimmering with Thames!
                    float rippleAmp = mix(0.0042, 0.0010, ny);
                    float wave = sin(ny * 42.0 - uTime * 3.8 + sin(vUv.x * 13.0 + uTime * 1.4)) * rippleAmp
                               + sin(vUv.x * 24.0 + uTime * 2.2) * rippleAmp * 0.35;
                    vec2 uv = vec2(clamp(vUv.x + wave, 0.002, 0.998), ny);
                    vec4 tex = texture2D(tCountdown, uv);
                    if (tex.a < 0.015) discard;

                    // Gliding Thames water-caustic specular shimmer bands + overhead firework colour tint
                    float caustic1 = 0.5 + 0.5 * sin(vUv.x * 28.0 - uTime * 2.7 + sin(ny * 18.0 + uTime * 1.9));
                    float caustic2 = 0.5 + 0.5 * sin(vUv.x * 46.0 + uTime * 3.4 - ny * 24.0);
                    float glint = caustic1 * caustic1 * 0.22 + caustic2 * caustic2 * 0.14;
                    vec3 col = tex.rgb * (0.94 + glint) + vec3(1.0, 0.94, 0.78) * (glint * 0.55);
                    col += uPyroColor * (uFlash * 0.22 * (0.5 + 0.5 * caustic1));

                    // Soft water-blended translucency toward bottom edge of digits
                    float waterBlend = mix(0.76, 1.0, smoothstep(0.0, 0.38, ny));
                    gl_FragColor = vec4(col, tex.a * uOpacity * waterBlend);
                } else {
                    // Inverted liquid Thames reflection shimmering right underneath the countdown digits!
                    float depth = (0.30 - vUv.y) / 0.30; // 0 at waterline seam -> 1 at bottom fade
                    float srcY = 0.06 + depth * 0.90;
                    float rWave = sin(depth * 44.0 + uTime * 4.8) * (0.008 + depth * 0.018)
                                + sin(depth * 86.0 - uTime * 3.3 + vUv.x * 16.0) * (0.004 + depth * 0.008);
                    vec2 rUv = vec2(clamp(vUv.x + rWave, 0.002, 0.998), clamp(srcY, 0.02, 0.98));
                    vec4 rTex = texture2D(tCountdown, rUv);
                    if (rTex.a < 0.02) discard;

                    float streak = 0.55 + 0.45 * sin(depth * 56.0 + uTime * 5.2 + vUv.x * 18.0);
                    float fade = (1.0 - depth) * (1.0 - depth) * 0.52;
                    vec3 rCol = rTex.rgb * vec3(0.86, 0.88, 0.96) * (0.85 + streak * 0.45) + uPyroColor * (uFlash * 0.18);
                    gl_FragColor = vec4(rCol, rTex.a * fade * uOpacity);
                }
            }
        `,
        transparent: true,
        depthWrite: false
    });
    const cdMesh = new THREE.Mesh(new THREE.PlaneGeometry(21.6, 7.6), cdMat);
    cdMesh.position.set(0, -4.65, 1.55);
    cdMesh.renderOrder = 8;
    rootGroup.add(cdMesh);

    let nextBurstIdx = 0;
    let burstColorIdx = 0;
    let beatAccum = 0.0;
    let lastBeatIdx = -1;
    let beatSnap = 0.0;
    let wheelAngle = 0.0;
    let skyFlash = 0.0;
    let chimeProgress = 0.0;
    let midnightZoom = 0.0;
    let localCountdownSec = 18.0;
    let lastCdDrawMs = 0;
    let lastCdKey = '';
    let lastColorBeat = -1;
    let lastCityWinUpdateMs = 0;
    let lastRaveUpdateMs = 0;

    // Real-World Europe/London Atomic Clock Sync (matches time.is London time with zero per-frame GC!)
    const londonFormatter = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/London',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
    });
    let londonClockOffsetMs = 0;
    let londonBaseSecOfDay = 0;
    let londonBasePerfMs = 0;
    let londonIsDec31 = false;
    let londonIsJan1Early = false;

    function resyncLondonClock() {
        const nowMs = Date.now() + londonClockOffsetMs;
        const d = new Date(nowMs);
        const parts = londonFormatter.formatToParts(d);
        let mo = 1, da = 1, hh = 0, mm = 0, ss = 0;
        for (let i = 0; i < parts.length; i++) {
            const p = parts[i];
            if (p.type === 'month') mo = parseInt(p.value, 10) || 1;
            else if (p.type === 'day') da = parseInt(p.value, 10) || 1;
            else if (p.type === 'hour') hh = (parseInt(p.value, 10) || 0) % 24;
            else if (p.type === 'minute') mm = parseInt(p.value, 10) || 0;
            else if (p.type === 'second') ss = parseInt(p.value, 10) || 0;
        }
        const subSec = (nowMs % 1000) / 1000;
        londonBaseSecOfDay = hh * 3600 + mm * 60 + ss + subSec;
        londonBasePerfMs = performance.now();
        londonIsDec31 = (mo === 12 && da === 31);
        londonIsJan1Early = (mo === 1 && da === 1 && hh === 0 && mm < 15);
    }
    resyncLondonClock();

    // Optional lightweight server Date-header drift calibration (runs once asynchronously, zero blocking)
    if (typeof fetch === 'function') {
        fetch(window.location.origin + '/', { method: 'HEAD', cache: 'no-store' })
            .then((res) => {
                const hdr = res.headers && res.headers.get('date');
                if (!hdr) return;
                const serverMs = Date.parse(hdr);
                if (!Number.isNaN(serverMs)) {
                    const drift = serverMs - Date.now();
                    // Only apply if clock drift is meaningful (> 1.2s) and sane (< 24h)
                    if (Math.abs(drift) > 1200 && Math.abs(drift) < 86400000) {
                        londonClockOffsetMs = drift;
                        resyncLondonClock();
                    }
                }
            })
            .catch(() => {});
    }

    function detonatePyro(x, y, z, scale, inFrontOfBuildings = false, style = null) {
        const sets = theme.pyroSets;
        const cols = sets[burstColorIdx % sets.length];
        const chosenStyle = style !== null ? style : (burstColorIdx % 3);
        burstColorIdx++;
        const b = bursts[nextBurstIdx];
        nextBurstIdx = (nextBurstIdx + 1) % PYRO_POOL;

        const targetZ = inFrontOfBuildings ? (-1.15 + (Math.random() - 0.5) * 0.45) : z;
        const targetOrder = inFrontOfBuildings ? 6 : 0;

        b.pts.position.set(x, y, targetZ);
        b.fl.position.set(x, y, targetZ + 0.1);
        b.pts.renderOrder = targetOrder;
        b.fl.renderOrder = targetOrder;
        b.pts.visible = true;
        b.fl.visible = true;
        b.age = 0.0;
        b.mat.uniforms.uAge.value = 0.0;
        b.mat.uniforms.uScale.value = scale * (config.fireworksIntensity || 1.0);
        b.mat.uniforms.uStyle.value = chosenStyle;
        b.mat.uniforms.uColCore.value.setHex(cols[2]);
        b.mat.uniforms.uColMid.value.setHex(cols[0]);
        b.mat.uniforms.uColTail.value.setHex(cols[1]);
        b.flMat.color.setHex(cols[0]);
        skyFlash = Math.min(1.4, skyFlash + 0.55);
        _pyroFlashCol.setHex(cols[0]);
    }

    function triggerLondonMidnightSalvo() {
        chimeProgress = 0.001;
        // Layered rear + foreground salvo exploding both behind AND in front of Big Ben & Westminster Bridge!
        detonatePyro(-7.8, 7.6, -6.5, 1.38, false, 1);
        detonatePyro(7.4, 7.2, -6.2, 1.48, false, 0);
        detonatePyro(-3.2, 4.4, -1.2, 1.18, true, 1);
        detonatePyro(4.2, 3.8, -1.1, 1.24, true, 2);
        detonatePyro(0.4, 7.8, -6.6, 1.30, false, 0);
    }

    function triggerMidnightZoom() {
        if (config.cameraZoomOnMidnight) midnightZoom = 0.001;
        triggerLondonMidnightSalvo();
    }

    function formatTimerParts(sec) {
        const s = Math.max(0, Math.ceil(sec));
        const hh = Math.floor(s / 3600);
        const mm = Math.floor((s % 3600) / 60);
        const ss = s % 60;
        return {
            hh: String(hh).padStart(2, '0'),
            mm: String(mm).padStart(2, '0'),
            ss: String(ss).padStart(2, '0')
        };
    }

    function drawCountdownBanner(parts, isMidnight, pulse) {
        const ctx = cdCtx;
        ctx.clearRect(0, 0, 640, 192);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const nextYear = new Date().getFullYear() + 1;

        if (isMidnight) {
            ctx.font = '900 110px "Helvetica Neue", Arial, sans-serif';
            ctx.lineWidth = 8;
            ctx.strokeStyle = 'rgba(4, 10, 26, 0.54)';
            ctx.strokeText('00 : 00 : 00', 320, 74);
            ctx.fillStyle = cdDigitGradPulse;
            ctx.fillText('00 : 00 : 00', 320, 74);

            ctx.font = '800 30px "Helvetica Neue", Arial, sans-serif';
            ctx.lineWidth = 4.5;
            ctx.strokeStyle = 'rgba(4, 10, 26, 0.54)';
            ctx.strokeText(`HAPPY NEW YEAR ${nextYear}`, 320, 154);
            ctx.fillStyle = 'rgba(255, 236, 156, 0.96)';
            ctx.fillText(`HAPPY NEW YEAR ${nextYear}`, 320, 154);
            return;
        }

        // Grand segmented broadcast countdown timer (HRS : MIN : SEC) shimmering cleanly in the Thames — ZERO box!
        const cols = [
            { val: parts.hh, lbl: 'HOURS',   x: 108 },
            { val: parts.mm, lbl: 'MINUTES', x: 320 },
            { val: parts.ss, lbl: 'SECONDS', x: 532 }
        ];

        ctx.font = '900 124px "Helvetica Neue", Arial, sans-serif';
        ctx.lineWidth = 8;
        ctx.strokeStyle = 'rgba(4, 10, 26, 0.50)';
        const digitFill = pulse ? cdDigitGradPulse : cdDigitGradIdle;

        for (let i = 0; i < cols.length; i++) {
            const c = cols[i];
            ctx.strokeText(c.val, c.x, 78);
            ctx.fillStyle = digitFill;
            ctx.fillText(c.val, c.x, 78);
        }

        // Pulsing timer separator colons between HH : MM : SS
        const colonFill = pulse ? 'rgba(255, 224, 120, 0.98)' : 'rgba(255, 214, 102, 0.62)';
        ctx.font = '800 104px "Helvetica Neue", Arial, sans-serif';
        for (const cx of [214, 426]) {
            ctx.strokeText(':', cx, 70);
            ctx.fillStyle = colonFill;
            ctx.fillText(':', cx, 70);
        }

        // Crisp tracked unit labels directly underneath each digit pair
        ctx.font = '800 22px "Helvetica Neue", Arial, sans-serif';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(4, 10, 26, 0.48)';
        for (let i = 0; i < cols.length; i++) {
            const c = cols[i];
            ctx.strokeText(c.lbl, c.x, 158);
            ctx.fillStyle = 'rgba(226, 236, 252, 0.88)';
            ctx.fillText(c.lbl, c.x, 158);
        }
    }

    function applyTheme() {
        theme = LONDON_THEMES[config.theme] || LONDON_THEMES.bbc_royal;
        outerRimMat.color.setHex(theme.eyePrimary);
        innerRimMat.color.setHex(theme.eyeGold);
        hubHaloMat.color.setHex(theme.eyePrimary);
        _eyeCol.setHex(theme.eyePrimary);
        lastColorBeat = -1;
    }

    function update(delta, elapsedTime, audio = {}, currentBPM = 126) {
        const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
        const bpm = Math.max(60, Math.min(200, currentBPM || 126));
        const show = audio.showState || {};
        const tension = show.tension || 0;
        const dropImpact = show.dropImpact || 0;
        const energyTier = show.energyTier || 'peak';
        const tierMult = energyTier === 'warmup' ? 0.65 : (energyTier === 'midnight' ? 1.40 : 1.0);

        const rawBass = audio.bassImpact || audio.smoothedBass || 0;
        const rawOverall = audio.overall || 0;
        const hasAudio = (rawBass + rawOverall) > 0.04;
        const beatPhase = (elapsedTime * (bpm / 60)) % 1.0;
        const synthBeat = Math.pow(Math.max(0, 1.0 - beatPhase * 3.0), 2.0) * 0.6;
        const energy = Math.min(1.6, (hasAudio ? (rawBass * 0.8 + rawOverall * 0.45) : synthBeat) * tierMult + tension * 0.65);

        beatAccum += dt * (bpm / 60);
        const beatIdx = Math.floor(beatAccum);
        if (beatIdx !== lastBeatIdx) {
            lastBeatIdx = beatIdx;
            beatSnap = 1.0;

            const beatInBar = beatIdx % 8;
            if (beatInBar === 0) {
                // Majestic rear burst behind London Eye + foreground burst in front of Parliament/Bridge!
                detonatePyro(7.2 + (Math.random() - 0.5) * 3.5, 6.8 + Math.random() * 1.8, -6.5, 1.24 * tierMult, false);
                detonatePyro(-4.6 + (Math.random() - 0.5) * 3.2, 2.8 + Math.random() * 2.8, -1.2, 0.96 * tierMult, true);
            } else if (beatInBar === 4) {
                // Rear burst behind Parliament + foreground burst in front of Big Ben / Westminster Bridge!
                detonatePyro(-7.4 + (Math.random() - 0.5) * 3.8, 6.8 + Math.random() * 1.8, -6.6, 1.18 * tierMult, false);
                detonatePyro(4.8 + (Math.random() - 0.5) * 3.6, 2.4 + Math.random() * 2.6, -1.1, 0.98 * tierMult, true);
            } else if (beatInBar === 2 || beatInBar === 6) {
                const inFront = (beatInBar === 6);
                const fy = inFront ? (2.2 + Math.random() * 3.2) : (7.0 + Math.random() * 1.8);
                detonatePyro((Math.random() - 0.5) * (inFront ? 11.5 : 14.0), fy, -6.8, (inFront ? 0.92 : 1.02) * tierMult, inFront);
            } else if ((energyTier === 'midnight' || tension > 0.45) && beatInBar % 2 === 1) {
                const inFront = Math.random() < 0.45;
                const fy = inFront ? (2.0 + Math.random() * 3.4) : (6.4 + Math.random() * 2.2);
                detonatePyro((Math.random() - 0.5) * 14.5, fy, -6.8, 1.04 * tierMult, inFront);
            }
        }
        beatSnap = Math.max(0, beatSnap - dt * 5.2);

        // Real-World Europe/London Time & Countdown Sync (matches time.is!)
        const nowPerfMs = performance.now();
        if (nowPerfMs - londonBasePerfMs > 10000) {
            resyncLondonClock();
        }
        const liveSecOfDay = (londonBaseSecOfDay + (nowPerfMs - londonBasePerfMs) * 0.001) % 86400;
        const londonHours = Math.floor(liveSecOfDay / 3600);
        const londonMins = Math.floor((liveSecOfDay % 3600) / 60);
        const londonSecs = liveSecOfDay % 60;

        // Countdown sync: honor Show Director timer if explicitly running, otherwise show REAL live countdown to London Midnight!
        let remainingSec;
        if (typeof show.countdownRemainingSec === 'number') {
            remainingSec = show.countdownRemainingSec;
        } else if (londonIsJan1Early) {
            remainingSec = 0;
        } else {
            remainingSec = Math.max(0, 86400 - liveSecOfDay);
        }
        const isMidnight = Boolean(show.isMidnightClimax) || (remainingSec <= 0.05);

        if ((show.midnightJustTriggered || dropImpact > 0.78) && chimeProgress === 0) {
            triggerLondonMidnightSalvo();
        }
        if (show.midnightJustTriggered && midnightZoom === 0 && config.cameraZoomOnMidnight) {
            midnightZoom = 0.001;
        }

        // Big Ben chime shockwave
        if (chimeProgress > 0) {
            chimeProgress += dt * 0.75;
            if (chimeProgress >= 1.0) {
                chimeProgress = 0.0;
                chimeRingMat.opacity = 0.0;
            } else {
                const sc = 1.0 + chimeProgress * 4.5;
                chimeRing.scale.set(sc, sc, 1);
                chimeRingMat.opacity = (1.0 - chimeProgress) * 0.9;
            }
        }

        // Big Ben Hands locked to EXACT Real-World Europe/London Time (matching time.is!)
        const secAngle = -(londonSecs / 60) * Math.PI * 2;
        const minAngle = -((londonMins + londonSecs / 60) / 60) * Math.PI * 2;
        const hrAngle  = -(((londonHours % 12) + (londonMins + londonSecs / 60) / 60) / 12) * Math.PI * 2;
        secPivot.rotation.z = secAngle;
        minPivot.rotation.z = minAngle;
        hourPivot.rotation.z = hrAngle;
        dialGlowMat.opacity = 0.40 + beatSnap * 0.24 + (isMidnight ? 0.32 : 0.0) + dropImpact * 0.25;

        // Animate Living London Building Windows (Random slow ON/OFF fading across Westminster — throttled 10 FPS!)
        if (nowPerfMs - lastCityWinUpdateMs >= 100) {
            const winDt = Math.min(0.20, (nowPerfMs - lastCityWinUpdateMs) * 0.001 || 0.10);
            lastCityWinUpdateMs = nowPerfMs;
            let cityDirty = false;
            for (let i = 0; i < CITY_WIN_COUNT; i++) {
                cwNextToggle[i] -= winDt;
                if (cwNextToggle[i] <= 0) {
                    // Varied realistic target: either off (0.0), dim cozy glow (~0.5), or warm lit (~0.9)
                    if (cwTarget[i] > 0.25) {
                        cwTarget[i] = 0.0;
                    } else {
                        cwTarget[i] = 0.45 + Math.random() * 0.50;
                    }
                    // Long organic dwell times (6s–24s) so building lights shift calmly & naturally
                    cwNextToggle[i] = 6.0 + Math.random() * 18.0;
                }
                const diff = cwTarget[i] - cwCur[i];
                if (Math.abs(diff) > 0.004) {
                    const step = Math.sign(diff) * Math.min(Math.abs(diff), winDt * cwFadeRate[i]);
                    cwCur[i] += step;
                    _colWarmTmp.copy(_colWarmA).lerp(_colWarmB, cwWarmth[i]);
                    _col.copy(_colOff).lerp(_colWarmTmp, cwCur[i]);
                    cityWinInst.setColorAt(i, _col);
                    cityDirty = true;
                }
            }
            if (cityDirty && cityWinInst.instanceColor) {
                cityWinInst.instanceColor.needsUpdate = true;
            }
        }

        // Animate Portcullis House Stylish NYE Penthouse Rave (Curated VIP Suite only — throttled 20 FPS!)
        if (nowPerfMs - lastRaveUpdateMs >= 50) {
            const raveDt = Math.min(0.15, (nowPerfMs - lastRaveUpdateMs) * 0.001 || 0.05);
            lastRaveUpdateMs = nowPerfMs;

            // Smoothly crossfade the VIP club lighting theme every 4 bars (16 beats) — cohesive & classy, never random rainbow!
            const barPhrase = beatAccum * 0.125;
            const curPalIdx = Math.floor(barPhrase) % RAVE_PALETTE.length;
            const nextPalIdx = (curPalIdx + 1) % RAVE_PALETTE.length;
            const blendT = Math.min(1, Math.max(0, (barPhrase - Math.floor(barPhrase) - 0.72) / 0.28));
            _raveTintA.copy(RAVE_PALETTE[curPalIdx]).lerp(RAVE_PALETTE[nextPalIdx], blendT);
            _raveTintB.copy(RAVE_PALETTE[(curPalIdx + 2) % RAVE_PALETTE.length]);

            raveGlowMat.color.copy(_raveTintA);
            raveGlowMat.opacity = 0.10 + beatSnap * 0.14 + energy * 0.08;

            for (let i = 0; i < RAVE_WIN_COUNT; i++) {
                const role = rwRole[i];
                if (role === 0) {
                    // Sleek smoked midnight glass with ultra-subtle occasional distant office toggle
                    rwTimer[i] -= raveDt;
                    if (rwTimer[i] <= 0) {
                        rwTarget[i] = (rwTarget[i] < 0.1 && Math.random() < 0.16) ? 0.55 : 0.0;
                        rwTimer[i] = 10.0 + Math.random() * 20.0;
                    }
                    const d = rwTarget[i] - rwLevel[i];
                    if (Math.abs(d) > 0.004) {
                        rwLevel[i] += Math.sign(d) * Math.min(Math.abs(d), raveDt * 0.35);
                        _col.copy(_colSmokedGlass).lerp(_colQuietOffice, rwLevel[i]);
                        raveWinInst.setColorAt(i, _col);
                    }
                    continue;
                }

                if (role === 1) {
                    // Quiet warm amber office slowly turning on/off
                    rwTimer[i] -= raveDt;
                    if (rwTimer[i] <= 0) {
                        rwTarget[i] = rwTarget[i] > 0.2 ? 0.0 : (0.50 + Math.random() * 0.42);
                        rwTimer[i] = 8.0 + Math.random() * 18.0;
                    }
                    const d = rwTarget[i] - rwLevel[i];
                    if (Math.abs(d) > 0.004) {
                        rwLevel[i] += Math.sign(d) * Math.min(Math.abs(d), raveDt * 0.35);
                        _col.copy(_colSmokedGlass).lerp(_colQuietOffice, rwLevel[i]);
                        raveWinInst.setColorAt(i, _col);
                    }
                    continue;
                }

                // Role 2: Curated VIP Penthouse Rave Suite!
                // Stylish architectural light wash: cohesive club color smoothly sweeping across suite windows on the beat
                const rw = raveWindows[i];
                const sweep = 0.5 + 0.5 * Math.sin(elapsedTime * 2.6 - rw.col * 0.45 + rw.row * 0.9);
                const pulse = 0.42 + sweep * 0.42 + beatSnap * 0.36;
                // Blend primarily in the cohesive active club hue with subtle secondary accent edge
                _col.copy(_raveTintA).lerp(_raveTintB, sweep * 0.32);
                _col.lerp(_colSmokedGlass, Math.max(0, 1.0 - pulse));
                // Occasional crisp champagne-white spotlight sweep on strong drop/beat peak (only 1-2 bays at a time)
                if (beatSnap > 0.78 && ((rw.col + Math.floor(beatAccum)) % 5 === 0)) {
                    _col.lerp(_colWarmB, 0.55);
                }
                raveWinInst.setColorAt(i, _col);
            }
            if (raveWinInst.instanceColor) {
                raveWinInst.instanceColor.needsUpdate = true;
            }
        }

        // Update drunk Parliament politicians (party hats/kazoos) & beat-synced Penthouse Ravers
        windowCharacters.update(elapsedTime, beatAccum, cwCur);

        // Majestic slow authentic London Eye rotation + 32 realistic upright glass capsules
        wheelAngle -= dt * (0.028 + energy * 0.008 + tension * 0.018);
        wheelSpinner.rotation.z = wheelAngle;

        const eyeCycle = Math.floor(beatAccum * 0.5) % 3;
        const activeEyeHex = eyeCycle === 0 ? theme.eyePrimary : (eyeCycle === 1 ? theme.eyeSecondary : theme.eyeGold);
        _eyeCol.lerp(_col.setHex(activeEyeHex), Math.min(1, dt * 4.5));
        outerRimMat.color.copy(_eyeCol);
        hubHaloMat.color.copy(_eyeCol);
        capsuleMat.uniforms.uEyeColor.value.copy(_eyeCol);
        hubHaloMat.opacity = 0.40 + beatSnap * 0.34 + dropImpact * 0.34;

        const updatePodColors = (beatIdx !== lastColorBeat);
        if (updatePodColors) lastColorBeat = beatIdx;

        for (let i = 0; i < CAPSULES; i++) {
            const a = (i / CAPSULES) * Math.PI * 2 + wheelAngle;
            const cosA = Math.cos(a);
            const sinA = Math.sin(a);

            // Horizontally gimballed glass passenger pod mounted outside the outer rim
            _dummy.position.set(cosA * (WHEEL_R + 0.25), sinA * (WHEEL_R + 0.25), 0.08);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.setScalar(1.0);
            _dummy.updateMatrix();
            capsuleInst.setMatrixAt(i, _dummy.matrix);

            // Metallic mounting ring cradle locking each pod onto the rim
            _dummy.position.set(cosA * (WHEEL_R + 0.06), sinA * (WHEEL_R + 0.06), 0.02);
            _dummy.rotation.set(0, 0, a);
            _dummy.scale.setScalar(1.0);
            _dummy.updateMatrix();
            cradleInst.setMatrixAt(i, _dummy.matrix);

            if (updatePodColors) {
                const podCol = ((i + beatIdx) % 8 === 0) ? 0xfff8dc : ((i % 2 === 0) ? 0xffe8a8 : 0xdbeafe);
                _col.setHex(podCol);
                capsuleInst.setColorAt(i, _col);
            }
        }
        capsuleInst.instanceMatrix.needsUpdate = true;
        cradleInst.instanceMatrix.needsUpdate = true;
        if (updatePodColors && capsuleInst.instanceColor) capsuleInst.instanceColor.needsUpdate = true;

        // Radial Firework Pinwheel Jets firing off London Eye rim!
        const jetEnv = Math.min(1.0, (isMidnight ? 0.85 : 0.0) + dropImpact * 1.15 + tension * 0.55 + (beatSnap * (energyTier === 'warmup' ? 0.15 : 0.45)));
        rimJetMat.opacity = jetEnv * 0.88 * (config.fireworksIntensity || 1.0);
        rimJetInst.visible = rimJetMat.opacity > 0.02;
        if (rimJetInst.visible) {
            for (let i = 0; i < RIM_JETS; i++) {
                const a = (i / RIM_JETS) * Math.PI * 2;
                const len = 0.45 + jetEnv * (0.95 + 0.45 * Math.sin(elapsedTime * 12.0 + i * 1.9));
                _dummy.position.set(Math.cos(a) * WHEEL_R, Math.sin(a) * WHEEL_R, -0.05);
                _dummy.rotation.set(0, 0, a - Math.PI * 0.5);
                _dummy.scale.set(1.0, len, 1.0);
                _dummy.updateMatrix();
                rimJetInst.setMatrixAt(i, _dummy.matrix);
            }
            rimJetInst.instanceMatrix.needsUpdate = true;
        }

        // Advance active GPU Firework Bursts (hide idle slots for zero wasted draw calls!)
        for (let i = 0; i < PYRO_POOL; i++) {
            const b = bursts[i];
            if (b.age < 0) continue;
            b.age += dt;
            b.mat.uniforms.uAge.value = b.age;
            if (b.age < 0.42) {
                const f = 1.0 - (b.age / 0.42);
                b.flMat.opacity = f * f * 0.9;
                const sc = 1.8 + (1.0 - f) * 6.5;
                b.fl.scale.set(sc, sc, 1);
            } else if (b.fl.visible) {
                b.flMat.opacity = 0.0;
                b.fl.visible = false;
            }
            if (b.age > 4.2) {
                b.age = -1.0;
                b.mat.uniforms.uAge.value = -1.0;
                b.pts.visible = false;
                b.fl.visible = false;
            }
        }

        skyFlash = Math.max(0, skyFlash - dt * 1.35);
        skyMat.uniforms.uTime.value = elapsedTime;
        skyMat.uniforms.uFlash.value = skyFlash + dropImpact * 0.75;
        skyMat.uniforms.uEnergy.value = energy;
        skyMat.uniforms.uEyeColor.value.copy(_eyeCol);
        skyMat.uniforms.uPyroColor.value.lerp(_pyroFlashCol, 0.14);

        waterMat.uniforms.uTime.value = elapsedTime;
        waterMat.uniforms.uFlash.value = skyFlash + dropImpact * 0.75;
        waterMat.uniforms.uEyeColor.value.copy(_eyeCol);
        waterMat.uniforms.uPyroColor.value.copy(skyMat.uniforms.uPyroColor.value);

        // Throttled Grand Water-Shimmering Countdown Timer (>= 96ms)
        cdMesh.visible = Boolean(config.showCountdown);
        if (cdMesh.visible) {
            cdMat.uniforms.uTime.value = elapsedTime;
            cdMat.uniforms.uOpacity.value = isMidnight ? 0.92 : (0.76 + beatSnap * 0.14);
            cdMat.uniforms.uFlash.value = skyFlash + dropImpact * 0.75;
            cdMat.uniforms.uPyroColor.value.copy(skyMat.uniforms.uPyroColor.value);
            const nowMs = performance.now();
            const parts = isMidnight ? { hh: '00', mm: '00', ss: '00' } : formatTimerParts(remainingSec);
            const key = `${parts.hh}:${parts.mm}:${parts.ss}|${isMidnight ? 1 : 0}|${beatSnap > 0.45 ? 1 : 0}`;
            if ((nowMs - lastCdDrawMs >= 96) && key !== lastCdKey) {
                lastCdDrawMs = nowMs;
                lastCdKey = key;
                drawCountdownBanner(parts, isMidnight, beatSnap > 0.45);
                cdTex.needsUpdate = true;
            }
        }

        // Smooth Riverbank Camera Glide + Midnight Climax Push-In
        let camZ = 15.6 - tension * 1.8;
        let camX = Math.sin(elapsedTime * 0.24) * 0.65;
        let camY = 1.25 + Math.cos(elapsedTime * 0.20) * 0.22;
        if (midnightZoom > 0) {
            midnightZoom += dt * 0.25;
            if (midnightZoom >= 1.0) midnightZoom = 0.0;
            else {
                const push = Math.sin(midnightZoom * Math.PI);
                camZ = THREE.MathUtils.lerp(15.6, 10.6, push);
                camY = THREE.MathUtils.lerp(1.25, 2.2, push);
            }
        }
        _camPos.set(camX, camY, camZ);
        _camLook.set(0.0, 1.35, -2.5);
    }

    function applyCamera(camera) {
        if (!camera) return;
        camera.position.copy(_camPos);
        camera.lookAt(_camLook);
    }

    function updateConfig(patch = {}) {
        Object.assign(config, patch);
        applyTheme();
        lastCdKey = '';
    }

    function reset() {
        midnightZoom = 0.0;
        chimeProgress = 0.0;
        localCountdownSec = 18.0;
        lastCdKey = '';
        for (let i = 0; i < PYRO_POOL; i++) {
            bursts[i].age = -1.0;
            bursts[i].mat.uniforms.uAge.value = -1.0;
            bursts[i].flMat.opacity = 0.0;
            bursts[i].pts.visible = false;
            bursts[i].fl.visible = false;
        }
        detonatePyro(-7.6, 7.2, -6.5, 1.25, false, 1);
        detonatePyro(7.2, 7.0, -6.4, 1.35, false, 0);
        detonatePyro(3.6, 3.6, -1.1, 1.05, true, 2);
    }

    function getHueColor(time, bpm = 126) {
        const step = Math.floor((time * (bpm / 60)) % theme.hue.length);
        return theme.hue[step];
    }

    applyTheme();

    return {
        update,
        applyCamera,
        updateConfig,
        getConfig: () => ({ ...config }),
        triggerMidnightZoom,
        reset,
        getHueColor
    };
}
