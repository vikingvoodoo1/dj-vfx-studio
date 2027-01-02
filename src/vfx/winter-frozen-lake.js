// =============================================================================
// MOONLIT FROZEN LAKE (FX 45 / SCENE 46)
// Dedicated 60 FPS WebGL/Metal Post-Holiday Winter Scene:
//   - Serene Nordic moonlit night sky with 700 GPU vertex-shader winter stars.
//   - Pre-baked high-res Giant Silver Winter Moon (init-only CanvasTexture) +
//     soft atmospheric ice-halo corona breathing gently with the audio mids.
//   - Glassy Black-Ice Frozen Lake Surface shader mirroring the silver moon
//     column with delicate frozen cracks & expanding sound-reactive concentric
//     ice-resonance ripples triggered by bass & beats!
//   - 56 Frost-Rimmed Nordic Pine Silhouettes (single InstancedMesh) framing
//     both left & right shorelines.
//   - 4 Drifting Low Ice Fog Veils + 650 GPU vertex-shader peaceful lakeside flakes.
// =============================================================================

import * as THREE from 'three';

function createWinterMoonTexture() {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    const cx = size * 0.5;
    const cy = size * 0.5;
    const r = size * 0.42;

    // Outer soft icy corona
    const outerGlow = ctx.createRadialGradient(cx, cy, r * 0.88, cx, cy, size * 0.5);
    outerGlow.addColorStop(0, 'rgba(210, 238, 255, 0.55)');
    outerGlow.addColorStop(0.55, 'rgba(130, 196, 255, 0.16)');
    outerGlow.addColorStop(1, 'rgba(130, 196, 255, 0.0)');
    ctx.fillStyle = outerGlow;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.5, 0, Math.PI * 2);
    ctx.fill();

    // Lunar disc base gradient
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();

    const discGrad = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.1, cx, cy, r * 1.15);
    discGrad.addColorStop(0, '#ffffff');
    discGrad.addColorStop(0.58, '#e3f1ff');
    discGrad.addColorStop(0.88, '#b6d4f0');
    discGrad.addColorStop(1, '#84accf');
    ctx.fillStyle = discGrad;
    ctx.fillRect(0, 0, size, size);

    // Subtle realistic lunar maria (seas & craters)
    const maria = [
        { x: -0.22, y: -0.18, rx: 0.26, ry: 0.20, a: 0.14 },
        { x: 0.16, y: -0.24, rx: 0.22, ry: 0.16, a: 0.12 },
        { x: 0.22, y: 0.08, rx: 0.24, ry: 0.22, a: 0.13 },
        { x: -0.14, y: 0.22, rx: 0.28, ry: 0.18, a: 0.10 },
        { x: -0.35, y: 0.08, rx: 0.16, ry: 0.14, a: 0.11 },
        { x: 0.02, y: -0.04, rx: 0.18, ry: 0.15, a: 0.09 }
    ];
    for (let i = 0; i < maria.length; i++) {
        const m = maria[i];
        ctx.fillStyle = `rgba(96, 128, 162, ${m.a})`;
        ctx.beginPath();
        ctx.ellipse(cx + m.x * r, cy + m.y * r, m.rx * r, m.ry * r, i * 0.4, 0, Math.PI * 2);
        ctx.fill();
    }

    // Fine bright crater rims
    for (let i = 0; i < 18; i++) {
        const ang = i * 2.3999;
        const dist = (0.15 + ((i * 37) % 100) / 145) * r;
        const cr = 5 + (i % 5) * 3.5;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist, cr, 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
}

const NordicSkyShader = {
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform float uTime;
        uniform float uMid;
        uniform float uBass;
        varying vec2 vUv;

        void main() {
            vec3 topCol = vec3(0.010, 0.020, 0.048);
            vec3 midCol = vec3(0.026, 0.064, 0.132);
            vec3 horCol = vec3(0.075, 0.155, 0.255);

            vec3 col = mix(horCol, midCol, smoothstep(0.18, 0.52, vUv.y));
            col = mix(col, topCol, smoothstep(0.48, 0.96, vUv.y));

            // Atmospheric silver moon-halo glow behind the moon disc
            vec2 mD = vUv - vec2(0.5, 0.72);
            mD.x *= 1.65;
            float mk2 = dot(mD, mD) * 7.5;
            float halo = 1.0 / (1.0 + mk2 + 0.42 * mk2 * mk2);
            col += vec3(0.48, 0.74, 0.98) * halo * (0.42 + uMid * 0.22 + uBass * 0.18);

            // Subtle icy halo ring (22-degree winter moon dog ring!)
            float ringD = abs(length(mD) - 0.28);
            float rk2 = (ringD * 32.0) * (ringD * 32.0);
            float moonDog = 1.0 / (1.0 + rk2 + 0.42 * rk2 * rk2);
            col += vec3(0.58, 0.84, 1.0) * moonDog * (0.12 + uBass * 0.16);

            gl_FragColor = vec4(col, 1.0);
        }
    `
};

const BlackIceLakeShader = {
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
        uniform float uTreble;
        uniform float uPulse;
        varying vec2 vUv;

        void main() {
            // vUv.y: 0 near viewer, 1 at far horizon
            vec2 centered = vec2((vUv.x - 0.5) * 2.2, vUv.y - 0.46);
            float r = length(centered);

            // Deep glossy obsidian/navy black-ice base
            vec3 iceNear = vec3(0.014, 0.032, 0.068);
            vec3 iceFar  = vec3(0.055, 0.132, 0.228);
            vec3 col = mix(iceNear, iceFar, smoothstep(0.0, 1.0, vUv.y));

            // Shimmering silver moon reflection column down center of lake
            float shimmerWobble = sin(vUv.y * 42.0 - uTime * 1.8) * 0.012 + cos(vUv.y * 24.0 + uTime * 1.1) * 0.008;
            float moonX = abs((vUv.x - 0.5) + shimmerWobble);
            float widthFactor = mix(4.8, 13.5, vUv.y);
            float mK2 = (moonX * widthFactor) * (moonX * widthFactor);
            float moonRef = 1.0 / (1.0 + mK2 + 0.42 * mK2 * mK2);
            float glintBand = 0.65 + 0.35 * sin(vUv.y * 70.0 - uTime * 2.5);
            col += vec3(0.76, 0.90, 1.0) * moonRef * glintBand * (0.68 + uTreble * 0.38);

            // Expanding concentric audio-reactive ice-resonance ripples across black ice
            float wave1 = sin(r * 24.0 - uTime * 3.4);
            float wave2 = sin(r * 15.0 - uTime * 2.2);
            float ringPulse = smoothstep(0.72, 0.98, wave1 * 0.6 + wave2 * 0.4) * (1.0 - smoothstep(0.15, 1.15, r));
            col += vec3(0.36, 0.84, 1.0) * ringPulse * (0.20 + uBass * 0.58 + uPulse * 0.42);

            // Delicate sub-surface frozen fracture veins
            float crackA = abs(sin(centered.x * 11.0 + centered.y * 7.5 + sin(centered.y * 5.0)));
            float crackB = abs(cos(centered.x * 8.0 - centered.y * 12.0));
            float crackLine = smoothstep(0.06, 0.0, min(crackA, crackB)) * (1.0 - smoothstep(0.4, 1.0, vUv.y));
            col += vec3(0.55, 0.85, 1.0) * crackLine * (0.22 + uPulse * 0.28);

            // Soft misty shoreline glow along far horizon
            float horizonMist = smoothstep(0.84, 1.0, vUv.y);
            col += vec3(0.38, 0.66, 0.88) * horizonMist * 0.32;

            gl_FragColor = vec4(col, 1.0);
        }
    `
};

const FrostPineShader = {
    vertexShader: `
        attribute float aFrost;
        varying float vY;
        varying float vFrost;
        varying vec3 vNormalW;
        void main() {
            vY = position.y;
            vFrost = aFrost;
            vNormalW = normalize(mat3(modelMatrix * instanceMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform float uMid;
        varying float vY;
        varying float vFrost;
        varying vec3 vNormalW;

        void main() {
            // Silhouette Nordic pine with silver-blue moonlight frost rim on upper boughs
            vec3 L = normalize(vec3(0.0, 0.65, 0.76));
            float rim = max(dot(normalize(vNormalW), L), 0.0);
            float snowTip = smoothstep(-0.3, 1.35, vY);
            vec3 darkPine = vec3(0.012, 0.028, 0.050);
            vec3 frostCol = vec3(0.52, 0.78, 0.96);
            vec3 col = mix(darkPine, frostCol * (0.48 + uMid * 0.22), snowTip * (0.25 + rim * 0.55) * (0.55 + vFrost * 0.45));
            gl_FragColor = vec4(col, 1.0);
        }
    `
};

const LakeFogShader = {
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform float uTime;
        uniform float uSeed;
        uniform float uMid;
        varying vec2 vUv;

        void main() {
            float fog = 0.5 + 0.5 * sin(vUv.x * 7.0 + uTime * (0.28 + uSeed * 0.06) + sin(vUv.y * 5.0));
            float fadeX = smoothstep(0.0, 0.22, vUv.x) * (1.0 - smoothstep(0.78, 1.0, vUv.x));
            float fadeY = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
            float alpha = fog * fadeX * fadeY * (0.14 + uMid * 0.14);
            if (alpha < 0.008) discard;
            gl_FragColor = vec4(vec3(0.62, 0.84, 1.0), alpha);
        }
    `
};

const LakeSnowShader = {
    vertexShader: `
        attribute vec3 aSeed;
        uniform float uTime;
        uniform float uBass;
        varying float vAlpha;

        void main() {
            float yCycle = fract(aSeed.x - uTime * (0.032 + aSeed.y * 0.055));
            float x = position.x + sin(uTime * (0.45 + aSeed.z * 0.5) + aSeed.x * 16.0) * (1.1 + uBass * 1.0);
            float y = mix(-8.0, 14.0, yCycle);
            vec4 mvPos = modelViewMatrix * vec4(x, y, position.z, 1.0);
            gl_Position = projectionMatrix * mvPos;

            gl_PointSize = clamp((3.5 + aSeed.z * 7.5) * (15.0 / max(2.5, -mvPos.z)), 1.5, 22.0);
            vAlpha = smoothstep(0.0, 0.15, yCycle) * (1.0 - smoothstep(0.86, 1.0, yCycle)) * 0.78;
        }
    `,
    fragmentShader: `
        varying float vAlpha;
        void main() {
            if (vAlpha < 0.01) discard;
            vec2 p = gl_PointCoord - 0.5;
            float r2 = dot(p, p) * 14.0;
            float soft = 1.0 / (1.0 + r2 + 0.42 * r2 * r2);
            if (soft < 0.04) discard;
            gl_FragColor = vec4(vec3(0.86, 0.96, 1.0), soft * vAlpha);
        }
    `
};

const LakeStarShader = {
    vertexShader: `
        attribute vec3 aSeed;
        uniform float uTime;
        uniform float uTreble;
        varying float vTwinkle;
        void main() {
            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mvPos;
            float tw = 0.55 + 0.45 * sin(uTime * (1.2 + aSeed.x * 3.0) + aSeed.y * 22.0);
            vTwinkle = tw * (0.72 + uTreble * 0.45);
            gl_PointSize = clamp(2.0 + aSeed.x * 3.6, 1.5, 7.0);
        }
    `,
    fragmentShader: `
        varying float vTwinkle;
        void main() {
            vec2 p = gl_PointCoord - 0.5;
            float r2 = dot(p, p) * 18.0;
            float c = 1.0 / (1.0 + r2 + 0.42 * r2 * r2);
            if (c * vTwinkle < 0.015) discard;
            gl_FragColor = vec4(vec3(0.82, 0.92, 1.0) * 1.25, c * vTwinkle);
        }
    `
};

export function createWinterFrozenLakeScene(rootGroup) {
    const group = new THREE.Group();
    rootGroup.add(group);

    const moonTex = createWinterMoonTexture();

    // 1. Nordic Night Sky Backdrop
    const skyMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uMid: { value: 0 },
            uBass: { value: 0 }
        },
        vertexShader: NordicSkyShader.vertexShader,
        fragmentShader: NordicSkyShader.fragmentShader,
        depthWrite: false
    });
    const skyMesh = new THREE.Mesh(new THREE.PlaneGeometry(86, 50), skyMat);
    skyMesh.position.set(0, 2, -34);
    skyMesh.renderOrder = -12;
    group.add(skyMesh);

    // 2. 700 Crisp Winter Stars
    const STAR_COUNT = 700;
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(STAR_COUNT * 3);
    const starSeed = new Float32Array(STAR_COUNT * 3);
    for (let i = 0; i < STAR_COUNT; i++) {
        starPos[i * 3] = (Math.random() - 0.5) * 74;
        starPos[i * 3 + 1] = -0.5 + Math.random() * 24;
        starPos[i * 3 + 2] = -31 - Math.random() * 2;
        starSeed[i * 3] = Math.random();
        starSeed[i * 3 + 1] = Math.random();
        starSeed[i * 3 + 2] = Math.random();
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('aSeed', new THREE.BufferAttribute(starSeed, 3));

    const starMat = new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uTreble: { value: 0 } },
        vertexShader: LakeStarShader.vertexShader,
        fragmentShader: LakeStarShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const starPoints = new THREE.Points(starGeo, starMat);
    starPoints.frustumCulled = false;
    starPoints.renderOrder = -8;
    group.add(starPoints);

    // 3. Giant Silver Winter Moon Disc
    const moonMat = new THREE.MeshBasicMaterial({
        map: moonTex,
        transparent: true,
        depthWrite: false
    });
    const moonMesh = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 9.6), moonMat);
    moonMesh.position.set(0, 8.8, -28);
    moonMesh.renderOrder = -4;
    group.add(moonMesh);

    // 4. Glassy Black-Ice Frozen Lake Surface
    const lakeMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uBass: { value: 0 },
            uTreble: { value: 0 },
            uPulse: { value: 0 }
        },
        vertexShader: BlackIceLakeShader.vertexShader,
        fragmentShader: BlackIceLakeShader.fragmentShader
    });
    const lakeMesh = new THREE.Mesh(new THREE.PlaneGeometry(68, 28), lakeMat);
    lakeMesh.rotation.x = -Math.PI * 0.44;
    lakeMesh.position.set(0, -6.4, -14);
    lakeMesh.renderOrder = 2;
    group.add(lakeMesh);

    // 5. 56 Frost-Rimmed Nordic Pine Silhouettes (Single InstancedMesh)
    const PINE_COUNT = 56;
    const pineGeo = new THREE.ConeGeometry(1.15, 4.6, 6);
    const pineFrost = new Float32Array(PINE_COUNT);
    for (let i = 0; i < PINE_COUNT; i++) pineFrost[i] = Math.random();
    pineGeo.setAttribute('aFrost', new THREE.InstancedBufferAttribute(pineFrost, 1));

    const pineMat = new THREE.ShaderMaterial({
        uniforms: { uMid: { value: 0 } },
        vertexShader: FrostPineShader.vertexShader,
        fragmentShader: FrostPineShader.fragmentShader
    });
    const pineMesh = new THREE.InstancedMesh(pineGeo, pineMat, PINE_COUNT);
    pineMesh.frustumCulled = false;
    pineMesh.renderOrder = 4;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < PINE_COUNT; i++) {
        const isLeft = i < 28;
        const idx = isLeft ? i : (i - 28);
        const side = isLeft ? -1 : 1;
        // Frame left & right shorelines, leaving the central moon & reflection channel open
        const x = side * (6.8 + (idx % 10) * 1.95 + Math.sin(idx * 2.1) * 0.8);
        const z = -25 + Math.floor(idx / 10) * 3.8 + (idx % 3) * 0.9;
        const s = 0.72 + ((idx * 13) % 10) * 0.13;
        dummy.position.set(x, -4.1 + s * 1.25, z);
        dummy.rotation.set(0, idx * 0.9, 0);
        dummy.scale.set(s * 0.92, s * 1.35, s * 0.92);
        dummy.updateMatrix();
        pineMesh.setMatrixAt(i, dummy.matrix);
    }
    pineMesh.instanceMatrix.needsUpdate = true;
    group.add(pineMesh);

    // 6. 4 Drifting Low Ice Fog Veils
    const fogMats = [];
    const fogMeshes = [];
    for (let i = 0; i < 4; i++) {
        const mat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uSeed: { value: i * 1.9 },
                uMid: { value: 0 }
            },
            vertexShader: LakeFogShader.vertexShader,
            fragmentShader: LakeFogShader.fragmentShader,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(56, 7.5), mat);
        mesh.position.set(0, -4.8 + i * 0.65, -20 + i * 3.5);
        mesh.renderOrder = 6 + i;
        group.add(mesh);
        fogMats.push(mat);
        fogMeshes.push(mesh);
    }

    // 7. 650 GPU Vertex-Shader Gentle Lakeside Snowflakes
    const SNOW_COUNT = 650;
    const snowGeo = new THREE.BufferGeometry();
    const snowPos = new Float32Array(SNOW_COUNT * 3);
    const snowSeed = new Float32Array(SNOW_COUNT * 3);
    for (let i = 0; i < SNOW_COUNT; i++) {
        snowPos[i * 3] = (Math.random() - 0.5) * 44;
        snowPos[i * 3 + 1] = 0;
        snowPos[i * 3 + 2] = -24 + Math.random() * 22;
        snowSeed[i * 3] = Math.random();
        snowSeed[i * 3 + 1] = Math.random();
        snowSeed[i * 3 + 2] = Math.random();
    }
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
    snowGeo.setAttribute('aSeed', new THREE.BufferAttribute(snowSeed, 3));

    const snowMat = new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uBass: { value: 0 } },
        vertexShader: LakeSnowShader.vertexShader,
        fragmentShader: LakeSnowShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const snowPoints = new THREE.Points(snowGeo, snowMat);
    snowPoints.frustumCulled = false;
    snowPoints.renderOrder = 11;
    group.add(snowPoints);

    let smoothBass = 0;
    let smoothMid = 0;
    let smoothTreble = 0;
    let pulseEnv = 0;
    let simTime = 0;

    function update(delta, elapsedTime, audio) {
        const dt = Math.min(delta || 0.016, 0.05);
        const rawBass = audio ? (audio.bass || 0) : 0;
        const rawMid = audio ? (audio.mid || 0) : 0;
        const rawTreble = audio ? (audio.treble || audio.high || 0) : 0;
        const isBeat = audio ? !!audio.isBeat : false;

        smoothBass += (rawBass - smoothBass) * Math.min(1, dt * 7.5);
        smoothMid += (rawMid - smoothMid) * Math.min(1, dt * 8.5);
        smoothTreble += (rawTreble - smoothTreble) * Math.min(1, dt * 9.5);
        pulseEnv = Math.max(pulseEnv * Math.pow(0.08, dt), isBeat ? 1.0 : Math.max(0, rawBass - 0.52) * 1.4);
        simTime += dt * (1.0 + smoothBass * 0.45);

        skyMat.uniforms.uTime.value = simTime;
        skyMat.uniforms.uMid.value = smoothMid;
        skyMat.uniforms.uBass.value = smoothBass;

        starMat.uniforms.uTime.value = elapsedTime;
        starMat.uniforms.uTreble.value = smoothTreble;

        // Subtle breathing moon scale on low-end
        const moonScale = 1.0 + smoothBass * 0.045;
        moonMesh.scale.set(moonScale, moonScale, 1.0);

        lakeMat.uniforms.uTime.value = simTime;
        lakeMat.uniforms.uBass.value = smoothBass;
        lakeMat.uniforms.uTreble.value = smoothTreble;
        lakeMat.uniforms.uPulse.value = pulseEnv;

        pineMat.uniforms.uMid.value = smoothMid;

        for (let i = 0; i < fogMats.length; i++) {
            fogMats[i].uniforms.uTime.value = simTime;
            fogMats[i].uniforms.uMid.value = smoothMid;
        }

        snowMat.uniforms.uTime.value = simTime;
        snowMat.uniforms.uBass.value = smoothBass;
    }

    function reset() {
        simTime = 0;
        smoothBass = 0;
        smoothMid = 0;
        smoothTreble = 0;
        pulseEnv = 0;
    }

    const HUE_PALETTE = ['#a5c8ff', '#dbeafe', '#60a5fa', '#93c5fd', '#e2f0ff', '#3b82f6'];
    function getHueColor(time, bpm = 120) {
        const bps = Math.max(0.5, (bpm || 120) / 60);
        const idx = Math.floor((time * bps * 0.35) % HUE_PALETTE.length);
        return HUE_PALETTE[idx] || '#a5c8ff';
    }

    function dispose() {
        moonTex.dispose();
        skyMesh.geometry.dispose();
        skyMat.dispose();
        starGeo.dispose();
        starMat.dispose();
        moonMesh.geometry.dispose();
        moonMat.dispose();
        lakeMesh.geometry.dispose();
        lakeMat.dispose();
        pineGeo.dispose();
        pineMat.dispose();
        for (const m of fogMeshes) { m.geometry.dispose(); m.material.dispose(); }
        snowGeo.dispose();
        snowMat.dispose();
    }

    return { group, update, reset, getHueColor, dispose };
}
