// =============================================================================
// AURORA BOREALIS (FX 42 / SCENE 43)
// Dedicated 60 FPS WebGL/Metal Post-Holiday Winter Scene:
//   - Deep Arctic midnight sky backdrop with 900 GPU vertex-shader twinkling stars.
//   - 5 undulating layered volumetric silk Aurora Curtain ribbons (emerald green
//     base, turquoise mid-band, royal violet-magenta solar crown) driven by live
//     audio spectrum & kick surges — pure trig harmonics, zero exp(-pow) or vnoise!
//   - Snow-capped Arctic mountain range silhouettes catching the live aurora tint.
//   - Reflective frozen fjord ice plane in foreground mirroring the emerald &
//     magenta curtains with subtle audio-reactive shimmer ripples.
//   - 500 GPU vertex-shader Arctic diamond-dust particles drifting above the ice.
// =============================================================================

import * as THREE from 'three';

const ArcticSkyShader = {
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform float uTime;
        uniform float uBass;
        uniform float uMid;
        varying vec2 vUv;

        void main() {
            vec3 zenith = vec3(0.008, 0.014, 0.042);
            vec3 midSky = vec3(0.018, 0.045, 0.095);
            vec3 horizon = vec3(0.032, 0.115, 0.165);

            vec3 col = mix(horizon, midSky, smoothstep(0.08, 0.48, vUv.y));
            col = mix(col, zenith, smoothstep(0.45, 0.96, vUv.y));

            // Subtle ambient aurora sky-wash reacting to live energy
            float washX = 0.5 + 0.5 * sin(vUv.x * 4.5 + uTime * 0.22);
            float washY = smoothstep(0.18, 0.62, vUv.y) * (1.0 - smoothstep(0.65, 0.98, vUv.y));
            col += mix(vec3(0.0, 0.32, 0.22), vec3(0.22, 0.08, 0.36), washX) * washY * (0.28 + uBass * 0.24 + uMid * 0.18);

            gl_FragColor = vec4(col, 1.0);
        }
    `
};

const StarfieldShader = {
    vertexShader: `
        attribute vec3 aSeed;
        uniform float uTime;
        uniform float uTreble;
        varying float vTwinkle;
        varying float vTemp;

        void main() {
            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mvPos;
            float tw = 0.55 + 0.45 * sin(uTime * (1.4 + aSeed.x * 3.8) + aSeed.y * 25.0);
            vTwinkle = tw * (0.75 + uTreble * 0.55);
            vTemp = aSeed.z;
            gl_PointSize = clamp((2.0 + aSeed.x * 4.2) * (0.85 + tw * 0.35), 1.5, 8.0);
        }
    `,
    fragmentShader: `
        varying float vTwinkle;
        varying float vTemp;

        void main() {
            vec2 p = gl_PointCoord - 0.5;
            float r2 = dot(p, p) * 16.0;
            float core = 1.0 / (1.0 + r2 + 0.42 * r2 * r2);
            float alpha = core * vTwinkle;
            if (alpha < 0.015) discard;
            vec3 col = mix(vec3(0.75, 0.90, 1.0), vec3(1.0, 0.95, 0.88), vTemp);
            gl_FragColor = vec4(col * 1.35, clamp(alpha, 0.0, 0.95));
        }
    `
};

const AuroraCurtainShader = {
    vertexShader: `
        uniform float uTime;
        uniform float uSeed;
        uniform float uBass;
        uniform float uMid;
        varying vec2 vUv;
        varying float vFold;

        void main() {
            vUv = uv;
            vec3 pos = position;

            // Smooth silk curtain undulation along X and Z
            float w1 = sin(pos.x * 0.17 + uTime * (0.42 + uSeed * 0.08) + uSeed * 4.0);
            float w2 = cos(pos.x * 0.31 - uTime * 0.58 + uSeed * 2.5);
            float w3 = sin(pos.x * 0.09 + uTime * 0.24 - uSeed * 3.1);

            pos.z += (w1 * 3.2 + w2 * 1.5) * (1.0 + uBass * 0.45);
            pos.y += (w3 * 1.45 + w2 * 0.65) * (0.85 + uMid * 0.45);

            // Height stretch with bass energy
            pos.y += (uv.y - 0.3) * uBass * 2.4;

            vFold = 0.5 + 0.5 * (w1 * 0.6 + w2 * 0.4);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
    `,
    fragmentShader: `
        uniform float uTime;
        uniform float uSeed;
        uniform float uBass;
        uniform float uMid;
        uniform float uSurge;
        uniform vec3 uColorLow;
        uniform vec3 uColorMid;
        uniform vec3 uColorTop;
        varying vec2 vUv;
        varying float vFold;

        void main() {
            // Soft horizontal fade at curtain ends
            float edgeX = smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));

            // Sharp luminous lower curtain edge, silky upward fade
            float lowerRise = smoothstep(0.02, 0.24, vUv.y);
            float upperFade = 1.0 - smoothstep(0.28, 0.98, vUv.y);
            float verticalProfile = lowerRise * pow(max(upperFade, 0.0), 1.35);

            // Magnetic field vertical striations (animated aurora rays)
            float xCoord = vUv.x * 38.0 + sin(vUv.x * 8.0 + uTime * 0.5 + uSeed) * 2.4;
            float ray1 = 0.5 + 0.5 * sin(xCoord + uTime * 1.15 + uSeed * 5.0);
            float ray2 = 0.5 + 0.5 * sin(xCoord * 2.15 - uTime * 1.7 + uSeed * 8.0);
            float ray3 = 0.5 + 0.5 * sin(xCoord * 0.55 + uTime * 0.45 - vUv.y * 2.5);
            float rays = (0.35 + 0.65 * pow(ray1 * 0.62 + ray2 * 0.38, 1.5)) * (0.72 + 0.28 * ray3);

            // Vertical luminous pulse traveling along curtain on beats
            float wave = 0.8 + 0.2 * sin(vUv.x * 12.0 - uTime * 2.6 + uSeed * 3.0);
            float intensity = verticalProfile * edgeX * rays * wave * (0.52 + vFold * 0.45) * (0.85 + uBass * 0.55 + uSurge * 0.48);

            if (intensity < 0.01) discard;

            // Classic geomagnetic color gradient: emerald base -> turquoise -> violet/magenta crown
            vec3 col = mix(uColorLow, uColorMid, smoothstep(0.14, 0.48, vUv.y));
            col = mix(col, uColorTop, smoothstep(0.45, 0.86, vUv.y));
            // Bright luminous core near bottom edge
            col += vec3(0.45, 1.0, 0.85) * smoothstep(0.32, 0.08, vUv.y) * lowerRise * (0.35 + uMid * 0.45 + uSurge * 0.35);

            gl_FragColor = vec4(col * 1.28, clamp(intensity * 0.86, 0.0, 0.92));
        }
    `
};

const FjordIceShader = {
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform float uTime;
        uniform float uBass;
        uniform float uMid;
        varying vec2 vUv;

        void main() {
            // Distance-compressed reflection stripes across frozen fjord
            float depth = clamp(vUv.y, 0.0, 1.0);
            float ripple = sin(vUv.x * 18.0 + uTime * 0.7 + sin(depth * 24.0 - uTime * 1.1)) * 0.5 + 0.5;
            float auroraBand = 0.5 + 0.5 * sin(vUv.x * 5.5 + uTime * 0.35);

            vec3 darkIce = vec3(0.012, 0.028, 0.058);
            vec3 emeraldRef = vec3(0.04, 0.65, 0.48);
            vec3 violetRef = vec3(0.42, 0.20, 0.72);
            vec3 refCol = mix(emeraldRef, violetRef, auroraBand);

            float sheen = (0.28 + 0.72 * ripple) * smoothstep(0.0, 0.88, depth);
            vec3 col = darkIce + refCol * sheen * (0.32 + uBass * 0.34 + uMid * 0.18);

            // Subtle icy shoreline frost glint near horizon
            float horizonGlint = smoothstep(0.86, 1.0, depth);
            col += vec3(0.28, 0.78, 0.86) * horizonGlint * 0.28;

            gl_FragColor = vec4(col, 0.95);
        }
    `
};

const MountainShader = {
    vertexShader: `
        varying vec2 vUv;
        varying float vHeight;
        void main() {
            vUv = uv;
            vHeight = position.y;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform float uTime;
        uniform float uBass;
        varying vec2 vUv;
        varying float vHeight;

        void main() {
            // Dark snowy peaks with cool emerald-cyan aurora rim light on upper ridges
            float snowCap = smoothstep(0.58, 0.96, vUv.y);
            float ridgeVar = 0.5 + 0.5 * sin(vUv.x * 26.0 + vUv.y * 8.0);
            vec3 rockCol = vec3(0.014, 0.025, 0.052);
            vec3 snowTint = mix(vec3(0.14, 0.52, 0.48), vec3(0.32, 0.48, 0.78), 0.5 + 0.5 * sin(uTime * 0.3 + vUv.x * 4.0));
            vec3 col = mix(rockCol, snowTint * (0.58 + uBass * 0.30), snowCap * (0.45 + 0.55 * ridgeVar));
            gl_FragColor = vec4(col, 1.0);
        }
    `
};

function createMountainRidgeGeometry(width, segs, seedOffset, maxPeak) {
    const geo = new THREE.PlaneGeometry(width, maxPeak, segs, 4);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const normY = (y + maxPeak * 0.5) / maxPeak; // 0 bottom .. 1 top
        if (normY > 0.05) {
            const h1 = Math.abs(Math.sin(x * 0.14 + seedOffset)) * 0.55;
            const h2 = Math.abs(Math.sin(x * 0.31 - seedOffset * 1.7)) * 0.32;
            const h3 = Math.abs(Math.sin(x * 0.72 + seedOffset * 3.1)) * 0.13;
            const peakProfile = 0.18 + (h1 + h2 + h3) * 0.95;
            // Dip slightly in center to frame the fjord & aurora nicely
            const valleyDip = 0.68 + 0.38 * Math.min(1.0, Math.abs(x) / (width * 0.34));
            pos.setY(i, -maxPeak * 0.5 + normY * maxPeak * peakProfile * valleyDip);
        }
    }
    geo.computeVertexNormals();
    return geo;
}

export function createWinterAuroraBorealisScene(rootGroup) {
    const group = new THREE.Group();
    rootGroup.add(group);

    // 1. Arctic Night Sky Backdrop
    const skyMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uBass: { value: 0 },
            uMid: { value: 0 }
        },
        vertexShader: ArcticSkyShader.vertexShader,
        fragmentShader: ArcticSkyShader.fragmentShader,
        depthWrite: false
    });
    const skyMesh = new THREE.Mesh(new THREE.PlaneGeometry(88, 52), skyMat);
    skyMesh.position.set(0, 2, -34);
    skyMesh.renderOrder = -12;
    group.add(skyMesh);

    // 2. 900 GPU Vertex-Shader Arctic Stars
    const STAR_COUNT = 900;
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(STAR_COUNT * 3);
    const starSeed = new Float32Array(STAR_COUNT * 3);
    for (let i = 0; i < STAR_COUNT; i++) {
        starPos[i * 3] = (Math.random() - 0.5) * 76;
        starPos[i * 3 + 1] = -2 + Math.random() * 26;
        starPos[i * 3 + 2] = -31 - Math.random() * 2;
        starSeed[i * 3] = Math.random();
        starSeed[i * 3 + 1] = Math.random();
        starSeed[i * 3 + 2] = Math.random();
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('aSeed', new THREE.BufferAttribute(starSeed, 3));

    const starMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uTreble: { value: 0 }
        },
        vertexShader: StarfieldShader.vertexShader,
        fragmentShader: StarfieldShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const starPoints = new THREE.Points(starGeo, starMat);
    starPoints.frustumCulled = false;
    starPoints.renderOrder = -8;
    group.add(starPoints);

    // 3. 5 Layered Volumetric Aurora Curtain Ribbons
    const curtainConfigs = [
        { y: 5.5, z: -26, h: 15.0, w: 58, low: 0x00ff99, mid: 0x00d9ff, top: 0x8b5cf6, seed: 0.4 },
        { y: 4.8, z: -22, h: 13.5, w: 52, low: 0x10f5a0, mid: 0x22d3ee, top: 0xc026d3, seed: 1.7 },
        { y: 6.2, z: -18, h: 14.2, w: 48, low: 0x00ffa8, mid: 0x38bdf8, top: 0xa855f7, seed: 3.1 },
        { y: 4.0, z: -15, h: 11.8, w: 44, low: 0x22ff99, mid: 0x06b6d4, top: 0xe879f9, seed: 4.6 },
        { y: 7.4, z: -29, h: 16.0, w: 64, low: 0x00e68a, mid: 0x0ea5e9, top: 0x7c3aed, seed: 6.2 }
    ];
    const curtainMats = [];
    const curtainMeshes = [];

    for (let i = 0; i < curtainConfigs.length; i++) {
        const cfg = curtainConfigs[i];
        const geo = new THREE.PlaneGeometry(cfg.w, cfg.h, 64, 1);
        const mat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uSeed: { value: cfg.seed },
                uBass: { value: 0 },
                uMid: { value: 0 },
                uSurge: { value: 0 },
                uColorLow: { value: new THREE.Color(cfg.low) },
                uColorMid: { value: new THREE.Color(cfg.mid) },
                uColorTop: { value: new THREE.Color(cfg.top) }
            },
            vertexShader: AuroraCurtainShader.vertexShader,
            fragmentShader: AuroraCurtainShader.fragmentShader,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(0, cfg.y, cfg.z);
        mesh.rotation.x = 0.08;
        mesh.renderOrder = 1 + i;
        group.add(mesh);
        curtainMats.push(mat);
        curtainMeshes.push(mesh);
    }

    // 4. Two Parallax Snow-Capped Arctic Mountain Ranges
    const mtnMatBack = new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uBass: { value: 0 } },
        vertexShader: MountainShader.vertexShader,
        fragmentShader: MountainShader.fragmentShader
    });
    const mtnBack = new THREE.Mesh(createMountainRidgeGeometry(70, 96, 1.3, 10.5), mtnMatBack);
    mtnBack.position.set(0, -3.4, -24);
    mtnBack.renderOrder = 8;
    group.add(mtnBack);

    const mtnFront = new THREE.Mesh(createMountainRidgeGeometry(58, 84, 4.1, 7.6), mtnMatBack);
    mtnFront.position.set(0, -5.0, -16);
    mtnFront.renderOrder = 9;
    group.add(mtnFront);

    // 5. Reflective Frozen Fjord Plane
    const fjordMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uBass: { value: 0 },
            uMid: { value: 0 }
        },
        vertexShader: FjordIceShader.vertexShader,
        fragmentShader: FjordIceShader.fragmentShader,
        transparent: true,
        depthWrite: false
    });
    const fjordMesh = new THREE.Mesh(new THREE.PlaneGeometry(58, 16), fjordMat);
    fjordMesh.rotation.x = -Math.PI * 0.44;
    fjordMesh.position.set(0, -7.8, -11);
    fjordMesh.renderOrder = 10;
    group.add(fjordMesh);

    // 6. 500 GPU Vertex-Shader Arctic Diamond Dust Motes
    const DUST_COUNT = 500;
    const dustGeo = new THREE.BufferGeometry();
    const dustPos = new Float32Array(DUST_COUNT * 3);
    const dustSeed = new Float32Array(DUST_COUNT * 3);
    for (let i = 0; i < DUST_COUNT; i++) {
        dustPos[i * 3] = (Math.random() - 0.5) * 38;
        dustPos[i * 3 + 1] = -7 + Math.random() * 19;
        dustPos[i * 3 + 2] = -20 + Math.random() * 17;
        dustSeed[i * 3] = Math.random();
        dustSeed[i * 3 + 1] = Math.random();
        dustSeed[i * 3 + 2] = Math.random();
    }
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeed, 3));

    const dustMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uTreble: { value: 0 }
        },
        vertexShader: StarfieldShader.vertexShader,
        fragmentShader: StarfieldShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    dustPoints.frustumCulled = false;
    dustPoints.renderOrder = 12;
    group.add(dustPoints);

    let smoothBass = 0;
    let smoothMid = 0;
    let smoothTreble = 0;
    let surgeEnv = 0;
    let simTime = 0;

    function update(delta, elapsedTime, audio) {
        const dt = Math.min(delta || 0.016, 0.05);
        const rawBass = audio ? (audio.bass || 0) : 0;
        const rawMid = audio ? (audio.mid || 0) : 0;
        const rawTreble = audio ? (audio.treble || audio.high || 0) : 0;
        const isBeat = audio ? !!audio.isBeat : false;

        smoothBass += (rawBass - smoothBass) * Math.min(1, dt * 7.0);
        smoothMid += (rawMid - smoothMid) * Math.min(1, dt * 9.0);
        smoothTreble += (rawTreble - smoothTreble) * Math.min(1, dt * 10.0);
        surgeEnv = Math.max(surgeEnv * Math.pow(0.12, dt), isBeat ? 1.0 : Math.max(0, rawBass - 0.56) * 1.4);
        simTime += dt * (1.0 + smoothBass * 0.65);

        skyMat.uniforms.uTime.value = simTime;
        skyMat.uniforms.uBass.value = smoothBass;
        skyMat.uniforms.uMid.value = smoothMid;

        starMat.uniforms.uTime.value = elapsedTime;
        starMat.uniforms.uTreble.value = smoothTreble;

        dustMat.uniforms.uTime.value = elapsedTime * 1.25;
        dustMat.uniforms.uTreble.value = smoothTreble;
        dustPoints.position.x = Math.sin(elapsedTime * 0.18) * 1.6;

        mtnMatBack.uniforms.uTime.value = simTime;
        mtnMatBack.uniforms.uBass.value = smoothBass;

        fjordMat.uniforms.uTime.value = simTime;
        fjordMat.uniforms.uBass.value = smoothBass;
        fjordMat.uniforms.uMid.value = smoothMid;

        for (let i = 0; i < curtainMats.length; i++) {
            const cm = curtainMats[i];
            cm.uniforms.uTime.value = simTime;
            cm.uniforms.uBass.value = smoothBass;
            cm.uniforms.uMid.value = smoothMid;
            cm.uniforms.uSurge.value = surgeEnv;
        }
    }

    function reset() {
        simTime = 0;
        smoothBass = 0;
        smoothMid = 0;
        smoothTreble = 0;
        surgeEnv = 0;
    }

    const HUE_PALETTE = ['#00ff9d', '#00d9ff', '#a855f7', '#22ffaa', '#38bdf8', '#d946ef'];
    function getHueColor(time, bpm = 120) {
        const bps = Math.max(0.5, (bpm || 120) / 60);
        const idx = Math.floor((time * bps * 0.35) % HUE_PALETTE.length);
        return HUE_PALETTE[idx] || '#00ff9d';
    }

    function dispose() {
        skyMesh.geometry.dispose();
        skyMat.dispose();
        starGeo.dispose();
        starMat.dispose();
        for (const m of curtainMeshes) { m.geometry.dispose(); m.material.dispose(); }
        mtnBack.geometry.dispose();
        mtnFront.geometry.dispose();
        mtnMatBack.dispose();
        fjordMesh.geometry.dispose();
        fjordMat.dispose();
        dustGeo.dispose();
        dustMat.dispose();
    }

    return { group, update, reset, getHueColor, dispose };
}
