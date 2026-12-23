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

// 3. Lush Multi-Style GPU Firework Burst Shader (Long Golden/Crimson/Violet Trails!)
const LondonFireworkShader = {
    vertexShader: `
        attribute vec3 aDir;
        attribute float aTrail;
        attribute float aRand;
        uniform float uAge;
        uniform float uScale;
        varying float vAlpha;
        varying float vTrail;

        void main() {
            if (uAge < 0.0) {
                gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
                gl_PointSize = 0.0;
                vAlpha = 0.0;
                return;
            }
            float maxLife = 3.4;
            float t = max(0.0, uAge - aTrail * 0.25);
            float life = t / maxLife;
            if (life >= 1.0) {
                gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
                gl_PointSize = 0.0;
                vAlpha = 0.0;
                return;
            }
            float drag = 1.0 - 1.0 / (1.0 + t * 2.45);
            vec3 pos = aDir * (drag * (3.8 + aRand * 2.8) * uScale);
            pos.y -= 1.05 * t * t;

            vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
            gl_Position = projectionMatrix * mvPos;

            float fade = (1.0 - smoothstep(0.42, 1.0, life)) * smoothstep(0.0, 0.04, uAge);
            float tw = 0.72 + 0.28 * sin(uAge * 24.0 + aRand * 62.8);
            vAlpha = fade * (1.0 - aTrail * 0.64) * tw;
            vTrail = aTrail;
            gl_PointSize = clamp(mix(18.0, 7.0, aTrail) * (1.0 - life * 0.45) * (15.0 / max(3.0, -mvPos.z)), 1.5, 36.0);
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

    // 1. Royal Cobalt Twilight Sky Backdrop (massive 84x34 fills ANY ultrawide monitor edge-to-edge!)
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
    const skyPlane = new THREE.Mesh(new THREE.PlaneGeometry(84, 34), skyMat);
    skyPlane.position.set(0, 6.2, -9.5);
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

    // 32 Illuminated Glass Capsules (single InstancedMesh draw call!)
    const CAPSULES = 32;
    const capGeo = new THREE.SphereGeometry(0.19, 10, 8);
    capGeo.scale(1.3, 0.85, 0.85);
    const capsuleInst = new THREE.InstancedMesh(capGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), CAPSULES);
    eyeRig.add(capsuleInst);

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

    // 3. 8 Pooled GPU Firework Bursts (Exploding across the London Sky behind Big Ben & London Eye!)
    const sharedBurstGeo = createLondonBurstGeo();
    const PYRO_POOL = 8;
    const bursts = [];
    for (let i = 0; i < PYRO_POOL; i++) {
        const bMat = new THREE.ShaderMaterial({
            uniforms: {
                uAge: { value: -1.0 },
                uScale: { value: 1.0 },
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
    rootGroup.add(skylineMesh);

    // 4b. Big Ben Illuminated Animated Clock Dial & Hands aligned pixel-exact to Elizabeth Tower (benX=804/1600, y=308/720)!
    const dialWorldX = ((804 / 1600) - 0.5) * SKYLINE_W;
    const dialWorldY = WATERLINE_Y + ((720 - 308) / 720) * SKYLINE_H;
    const dialGroup = new THREE.Group();
    dialGroup.position.set(dialWorldX, dialWorldY, -2.35);
    rootGroup.add(dialGroup);

    const dialMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(2.02, 2.02),
        new THREE.MeshBasicMaterial({ map: dialTex, transparent: true, depthWrite: false })
    );
    dialGroup.add(dialMesh);

    const dialGlowMat = new THREE.SpriteMaterial({
        map: starburstTex || null,
        color: 0xffe89e,
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const dialGlow = new THREE.Sprite(dialGlowMat);
    dialGlow.scale.set(4.2, 4.2, 1);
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
    const chimeRing = new THREE.Mesh(new THREE.RingGeometry(0.76, 0.90, 40), chimeRingMat);
    chimeRing.position.z = 0.08;
    dialGroup.add(chimeRing);

    // Animated Gothic Clock Hands on Big Ben
    const handMat = new THREE.MeshBasicMaterial({ color: 0x110e0a });
    const hourPivot = new THREE.Group();
    const hourBlade = new THREE.Mesh(new THREE.PlaneGeometry(0.085, 0.42), handMat);
    hourBlade.position.y = 0.16;
    hourPivot.add(hourBlade);
    hourPivot.position.z = 0.05;
    dialGroup.add(hourPivot);

    const minPivot = new THREE.Group();
    const minBlade = new THREE.Mesh(new THREE.PlaneGeometry(0.058, 0.62), handMat);
    minBlade.position.y = 0.25;
    minPivot.add(minBlade);
    minPivot.position.z = 0.06;
    dialGroup.add(minPivot);

    const secPivot = new THREE.Group();
    const secBlade = new THREE.Mesh(new THREE.PlaneGeometry(0.025, 0.64), new THREE.MeshBasicMaterial({ color: 0xd91c36 }));
    secBlade.position.y = 0.22;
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
    rootGroup.add(waterMesh);

    // 6. Clean Broadcast Countdown Banner (512x120 throttled CanvasTexture, generateMipmaps = false)
    const cdCanvas = document.createElement('canvas');
    cdCanvas.width = 512;
    cdCanvas.height = 120;
    const cdCtx = cdCanvas.getContext('2d');
    const cdTex = new THREE.CanvasTexture(cdCanvas);
    cdTex.colorSpace = THREE.SRGBColorSpace;
    cdTex.generateMipmaps = false;
    cdTex.minFilter = THREE.LinearFilter;
    cdTex.magFilter = THREE.LinearFilter;

    const cdMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(5.6, 1.32),
        new THREE.MeshBasicMaterial({ map: cdTex, transparent: true, depthWrite: false })
    );
    cdMesh.position.set(0, -5.65, 1.4);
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

    function detonatePyro(x, y, z, scale) {
        const sets = theme.pyroSets;
        const cols = sets[burstColorIdx % sets.length];
        burstColorIdx++;
        const b = bursts[nextBurstIdx];
        nextBurstIdx = (nextBurstIdx + 1) % PYRO_POOL;
        b.pts.position.set(x, y, z);
        b.fl.position.set(x, y, z + 0.1);
        b.age = 0.0;
        b.mat.uniforms.uAge.value = 0.0;
        b.mat.uniforms.uScale.value = scale * (config.fireworksIntensity || 1.0);
        b.mat.uniforms.uColCore.value.setHex(cols[2]);
        b.mat.uniforms.uColMid.value.setHex(cols[0]);
        b.mat.uniforms.uColTail.value.setHex(cols[1]);
        b.flMat.color.setHex(cols[0]);
        skyFlash = Math.min(1.4, skyFlash + 0.55);
        _pyroFlashCol.setHex(cols[0]);
    }

    function triggerLondonMidnightSalvo() {
        chimeProgress = 0.001;
        detonatePyro(-7.8, 7.6, -6.5, 1.38);
        detonatePyro(7.4, 7.2, -6.2, 1.48);
        detonatePyro(-2.6, 8.2, -6.8, 1.25);
        detonatePyro(3.2, 8.0, -6.6, 1.32);
    }

    function triggerMidnightZoom() {
        if (config.cameraZoomOnMidnight) midnightZoom = 0.001;
        triggerLondonMidnightSalvo();
    }

    function formatTime(sec) {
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

    function drawCountdownBanner(timeStr, isMidnight, pulse) {
        const ctx = cdCtx;
        ctx.clearRect(0, 0, 512, 120);
        ctx.fillStyle = isMidnight ? 'rgba(84, 14, 24, 0.76)' : 'rgba(6, 10, 22, 0.68)';
        ctx.fillRect(28, 10, 456, 100);
        ctx.strokeStyle = isMidnight ? '#fff2b2' : '#ffd978';
        ctx.lineWidth = isMidnight ? 3 : 2;
        ctx.strokeRect(28, 10, 456, 100);

        const nextYear = new Date().getFullYear() + 1;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = timeStr.length > 5 ? '900 50px "Helvetica Neue", Arial, sans-serif' : '900 62px "Helvetica Neue", Arial, sans-serif';
        ctx.fillStyle = isMidnight ? '#ffffff' : (pulse ? '#fff9db' : '#ffd978');
        ctx.fillText(timeStr, 256, 52);

        ctx.font = '800 13px "Helvetica Neue", Arial, sans-serif';
        ctx.fillStyle = isMidnight ? '#ffe58f' : '#cbd5e1';
        ctx.fillText(isMidnight ? `HAPPY NEW YEAR ${nextYear} • LONDON` : 'LONDON • WESTMINSTER, BIG BEN & LONDON EYE', 256, 92);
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
                detonatePyro(7.2 + (Math.random() - 0.5) * 3.5, 6.8 + Math.random() * 1.8, -6.5, 1.24 * tierMult);
            } else if (beatInBar === 4) {
                detonatePyro(-7.4 + (Math.random() - 0.5) * 3.8, 6.8 + Math.random() * 1.8, -6.6, 1.18 * tierMult);
            } else if (beatInBar === 2 || beatInBar === 6) {
                detonatePyro((Math.random() - 0.5) * 14.0, 7.2 + Math.random() * 1.6, -6.8, 0.96 * tierMult);
            } else if ((energyTier === 'midnight' || tension > 0.45) && beatInBar % 2 === 1) {
                detonatePyro((Math.random() - 0.5) * 16.0, 6.4 + Math.random() * 2.2, -6.8, 1.08 * tierMult);
            }
        }
        beatSnap = Math.max(0, beatSnap - dt * 5.2);

        // Countdown sync
        let remainingSec = (typeof show.countdownRemainingSec === 'number') ? show.countdownRemainingSec : localCountdownSec;
        if (typeof show.countdownRemainingSec !== 'number') {
            localCountdownSec -= dt;
            if (localCountdownSec < -5.0) localCountdownSec = 20.0;
            remainingSec = localCountdownSec;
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

        // Big Ben BPM-locked clock hands
        const fracBeat = beatAccum - Math.floor(beatAccum);
        const snapCurve = Math.pow(Math.min(1, fracBeat * 4.5), 0.35);
        const secStep = config.beatLock ? (beatIdx + snapCurve) : elapsedTime;
        secPivot.rotation.z = -(secStep / 60) * Math.PI * 2;
        const minsLeft = Math.min(60, Math.max(0, remainingSec / 60));
        minPivot.rotation.z = (minsLeft / 60) * Math.PI * 2 * 0.25;
        hourPivot.rotation.z = (minsLeft / 60) * Math.PI * 2 * 0.04;
        dialGlowMat.opacity = 0.40 + beatSnap * 0.24 + (isMidnight ? 0.32 : 0.0) + dropImpact * 0.25;

        // Rotating London Eye + 32 Capsules (only upload instanceColor on beat change — zero wasted GPU uploads!)
        wheelAngle -= dt * (0.14 + energy * 0.08 + tension * 0.30);
        wheelSpinner.rotation.z = wheelAngle;

        const eyeCycle = Math.floor(beatAccum * 0.5) % 3;
        const activeEyeHex = eyeCycle === 0 ? theme.eyePrimary : (eyeCycle === 1 ? theme.eyeSecondary : theme.eyeGold);
        _eyeCol.lerp(_col.setHex(activeEyeHex), Math.min(1, dt * 4.5));
        outerRimMat.color.copy(_eyeCol);
        hubHaloMat.color.copy(_eyeCol);
        hubHaloMat.opacity = 0.40 + beatSnap * 0.34 + dropImpact * 0.34;

        const updatePodColors = (beatIdx !== lastColorBeat);
        if (updatePodColors) lastColorBeat = beatIdx;

        for (let i = 0; i < CAPSULES; i++) {
            const a = (i / CAPSULES) * Math.PI * 2 + wheelAngle;
            _dummy.position.set(Math.cos(a) * (WHEEL_R + 0.14), Math.sin(a) * (WHEEL_R + 0.14), 0.08);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.setScalar(0.95);
            _dummy.updateMatrix();
            capsuleInst.setMatrixAt(i, _dummy.matrix);
            if (updatePodColors) {
                const podCol = ((i + beatIdx) % 6 === 0) ? 0xffffff : ((i % 2 === 0) ? theme.eyePrimary : theme.eyeGold);
                _col.setHex(podCol);
                capsuleInst.setColorAt(i, _col);
            }
        }
        capsuleInst.instanceMatrix.needsUpdate = true;
        if (updatePodColors && capsuleInst.instanceColor) capsuleInst.instanceColor.needsUpdate = true;

        // Radial Firework Pinwheel Jets firing off London Eye rim!
        const jetEnv = Math.min(1.0, (isMidnight ? 0.85 : 0.0) + dropImpact * 1.15 + tension * 0.55 + (beatSnap * (energyTier === 'warmup' ? 0.15 : 0.45)));
        rimJetMat.opacity = jetEnv * 0.88 * (config.fireworksIntensity || 1.0);
        if (rimJetMat.opacity > 0.02) {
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

        // Advance 8 GPU Firework Bursts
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
            } else {
                b.flMat.opacity = 0.0;
            }
            if (b.age > 3.9) {
                b.age = -1.0;
                b.mat.uniforms.uAge.value = -1.0;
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

        // Throttled Countdown Banner (>= 96ms)
        cdMesh.visible = Boolean(config.showCountdown);
        if (cdMesh.visible) {
            const nowMs = performance.now();
            const label = isMidnight ? '00:00' : formatTime(remainingSec);
            const key = `${label}|${isMidnight ? 1 : 0}|${beatSnap > 0.45 ? 1 : 0}`;
            if ((nowMs - lastCdDrawMs >= 96) && key !== lastCdKey) {
                lastCdDrawMs = nowMs;
                lastCdKey = key;
                drawCountdownBanner(label, isMidnight, beatSnap > 0.45);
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
        }
        detonatePyro(-7.6, 7.2, -6.5, 1.25);
        detonatePyro(7.2, 7.0, -6.4, 1.35);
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
