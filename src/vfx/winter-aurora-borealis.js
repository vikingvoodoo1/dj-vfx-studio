// =============================================================================
// AURORA BOREALIS (FX 42 / SCENE 43)
// Pure Photorealistic Full-Screen 60 FPS Volumetric Northern Lights Night Sky:
//   - Zero blocky mountains or flat floor — 100% pure ethereal cosmic aurora!
//   - True Clip-Space Full-Screen Volumetric Ray-Integrated Aurora Shader
//     with physically-inspired geomagnetic altitude ionization gradients:
//     luminous 557.7nm emerald-green lower edge -> electric turquoise mid-curtain
//     -> diaphanous 630nm royal violet & crimson-magenta upper crown fading
//     organically into deep starry polar night sky.
//   - 1,400 crisp GPU vertex-shader Arctic stars spanning 100% of the sky
//     with natural color temperatures & audio-reactive atmospheric scintillation.
//   - 3 wide high-tessellation 3D silk parallax aurora ribbons drifting overhead
//     for living depth, reacting fluidly to bass swells, mids & kick surges.
// =============================================================================

import * as THREE from 'three';

// PURE FULL-SCREEN VOLUMETRIC AURORA BOREALIS SHADER (ZERO vnoise, ZERO exp(-pow), 60 FPS!)
const VolumetricAuroraSkyShader = {
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = vec4(position.xy, 0.9999, 1.0);
        }
    `,
    fragmentShader: `
        uniform float uTime;
        uniform float uBass;
        uniform float uMid;
        uniform float uSurge;
        uniform float uAspect;
        varying vec2 vUv;

        // Smooth multi-harmonic folded ribbon path (fast pure trig, zero hash noise!)
        float ribbonFold(vec2 p, float t, float layer) {
            float x = p.x * (1.15 + layer * 0.28) + layer * 2.1;
            float w1 = sin(x * 1.45 + t * (0.28 + layer * 0.06));
            float w2 = cos(x * 2.75 - t * (0.36 - layer * 0.04) + w1 * 1.25);
            float w3 = sin(x * 5.20 + t * 0.48 + w2 * 0.85);
            return w1 * 0.50 + w2 * 0.34 + w3 * 0.16;
        }

        void main() {
            // Deep Arctic polar night sky base (velvety zenith to subtle cold teal low glow)
            vec3 zenith = vec3(0.004, 0.009, 0.024);
            vec3 lowSky = vec3(0.012, 0.036, 0.064);
            vec3 col = mix(lowSky, zenith, smoothstep(0.0, 0.92, vUv.y));

            // Aspect-normalized sky coordinates centered slightly below zenith
            vec2 p = vec2((vUv.x - 0.5) * uAspect, vUv.y);

            // Perspective projection onto overhead atmospheric dome (~100-300km altitude)
            // Gives real photographic sweeping upward convergence of aurora curtains!
            float persp = 1.0 / (0.32 + max(0.0, p.y) * 1.35);
            vec2 skyP = vec2(p.x * persp * 0.95, p.y);

            vec3 auroraAccum = vec3(0.0);

            // Integrate 6 stacked atmospheric emission altitudes along organic curling folds
            for (int i = 0; i < 6; i++) {
                float fi = float(i);
                float layerT = uTime * (0.75 + fi * 0.07);
                float curveY = 0.24 + fi * 0.075 + ribbonFold(skyP, layerT, fi) * (0.14 + uBass * 0.05);

                // Vertical distance above the sharp lower ionization edge of this curtain
                float dy = p.y - curveY;

                // Sharp glowing lower edge (oxygen 557.7nm peak), silky tall upward fade
                float lowerSharp = smoothstep(-0.045, 0.035, dy);
                float upperTrail = 1.0 / (1.0 + max(0.0, dy * 3.4) * max(0.0, dy * 3.4));
                float curtainMask = lowerSharp * upperTrail * (1.0 - smoothstep(0.52, 0.95, dy));

                // Fine shimmering geomagnetic vertical striations (solar wind curtains)
                float rayCoord = skyP.x * (16.0 + fi * 3.5) + ribbonFold(skyP * 1.6, layerT * 1.2, fi + 3.0) * 2.2;
                float ray1 = 0.5 + 0.5 * sin(rayCoord + uTime * (1.2 + fi * 0.25));
                float ray2 = 0.5 + 0.5 * sin(rayCoord * 2.35 - uTime * 1.65 + fi * 4.0);
                float rays = 0.28 + 0.72 * pow(ray1 * 0.62 + ray2 * 0.38, 1.45);

                // Organic folding brightness intensification where curtain turns edge-on
                float foldBright = 0.62 + 0.58 * abs(cos(skyP.x * 2.2 + layerT * 0.45 + fi));

                float density = curtainMask * rays * foldBright * (0.28 + uBass * 0.16 + uMid * 0.12 + uSurge * 0.14);

                // Physically-inspired geomagnetic altitude color transition
                float altNorm = clamp(dy * 2.1, 0.0, 1.0);
                vec3 emerald = vec3(0.04, 0.98, 0.58);
                vec3 cyanMid = vec3(0.06, 0.78, 0.96);
                vec3 violet  = vec3(0.58, 0.16, 0.92);
                vec3 crimson = vec3(0.88, 0.14, 0.58);

                vec3 bandCol = mix(emerald, cyanMid, smoothstep(0.05, 0.40, altNorm));
                bandCol = mix(bandCol, violet, smoothstep(0.36, 0.74, altNorm));
                bandCol = mix(bandCol, crimson, smoothstep(0.68, 1.0, altNorm));

                // Luminous intense emerald bottom lip (classic photographic aurora signature)
                float lipK2 = (dy * 20.0) * (dy * 20.0);
                float lip = 1.0 / (1.0 + lipK2 + 0.42 * lipK2 * lipK2);
                bandCol += vec3(0.35, 1.0, 0.72) * lip * (0.55 + uSurge * 0.55);

                auroraAccum += bandCol * density;
            }

            // Soft atmospheric airglow bounce near lower horizon
            float airglow = (1.0 - smoothstep(0.0, 0.38, vUv.y));
            col += vec3(0.02, 0.22, 0.18) * airglow * (0.45 + uBass * 0.35);

            // Soft filmic roll-off so brightest aurora curtains stay silky & rich, never clipped
            col += auroraAccum / (1.0 + auroraAccum * 0.38);

            gl_FragColor = vec4(col, 1.0);
        }
    `
};

// High-Resolution 3D Parallax Silk Veil Ribbons for live depth motion over the volumetric sky
const SilkVeilRibbonShader = {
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
            float w1 = sin(pos.x * 0.085 + uTime * (0.36 + uSeed * 0.06) + uSeed * 4.0);
            float w2 = cos(pos.x * 0.175 - uTime * 0.52 + uSeed * 2.1);
            pos.z += (w1 * 5.2 + w2 * 2.4) * (1.0 + uBass * 0.35);
            pos.y += (w2 * 1.85 + sin(pos.x * 0.05 + uTime * 0.22) * 1.4) * (0.9 + uMid * 0.4);
            vFold = 0.5 + 0.5 * (w1 * 0.6 + w2 * 0.4);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
    `,
    fragmentShader: `
        uniform float uTime;
        uniform float uSeed;
        uniform float uBass;
        uniform float uSurge;
        varying vec2 vUv;
        varying float vFold;

        void main() {
            float edgeX = smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));
            float lowerRise = smoothstep(0.0, 0.18, vUv.y);
            float upperFade = pow(max(0.0, 1.0 - smoothstep(0.22, 1.0, vUv.y)), 1.55);

            float xC = vUv.x * 52.0 + sin(vUv.x * 9.0 + uTime * 0.4 + uSeed) * 2.5;
            float r1 = 0.5 + 0.5 * sin(xC + uTime * 1.3 + uSeed * 5.0);
            float r2 = 0.5 + 0.5 * sin(xC * 2.1 - uTime * 1.8 + uSeed * 9.0);
            float rays = 0.25 + 0.75 * pow(r1 * 0.6 + r2 * 0.4, 1.6);

            float alpha = edgeX * lowerRise * upperFade * rays * (0.18 + vFold * 0.24) * (0.85 + uBass * 0.45 + uSurge * 0.45);
            if (alpha < 0.008) discard;

            vec3 col = mix(vec3(0.05, 1.0, 0.62), vec3(0.10, 0.80, 1.0), smoothstep(0.12, 0.46, vUv.y));
            col = mix(col, vec3(0.68, 0.22, 0.96), smoothstep(0.45, 0.88, vUv.y));
            gl_FragColor = vec4(col * 1.15, clamp(alpha, 0.0, 0.72));
        }
    `
};

const ArcticStarfieldShader = {
    vertexShader: `
        attribute vec3 aSeed;
        uniform float uTime;
        uniform float uTreble;
        varying float vTwinkle;
        varying float vTemp;

        void main() {
            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mvPos;
            float tw = 0.48 + 0.52 * sin(uTime * (1.2 + aSeed.x * 3.6) + aSeed.y * 28.0);
            vTwinkle = tw * (0.72 + uTreble * 0.45);
            vTemp = aSeed.z;
            gl_PointSize = clamp((1.6 + pow(aSeed.x, 2.2) * 5.2) * (0.85 + tw * 0.30), 1.3, 8.5);
        }
    `,
    fragmentShader: `
        varying float vTwinkle;
        varying float vTemp;

        void main() {
            vec2 p = gl_PointCoord - 0.5;
            float r2 = dot(p, p) * 20.0;
            float core = 1.0 / (1.0 + r2 + 0.42 * r2 * r2);
            float alpha = core * vTwinkle;
            if (alpha < 0.015) discard;
            vec3 col = mix(vec3(0.72, 0.88, 1.0), vec3(1.0, 0.94, 0.84), vTemp);
            gl_FragColor = vec4(col * 1.3, clamp(alpha, 0.0, 0.94));
        }
    `
};

export function createWinterAuroraBorealisScene(rootGroup, { camera } = {}) {
    const group = new THREE.Group();
    rootGroup.add(group);

    // 1. Full-Screen Clip-Space Volumetric Aurora Borealis Night Sky
    const skyMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uBass: { value: 0 },
            uMid: { value: 0 },
            uSurge: { value: 0 },
            uAspect: { value: (camera && camera.aspect) ? camera.aspect : 1.77 }
        },
        vertexShader: VolumetricAuroraSkyShader.vertexShader,
        fragmentShader: VolumetricAuroraSkyShader.fragmentShader,
        depthWrite: false,
        depthTest: false
    });
    const skyMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), skyMat);
    skyMesh.frustumCulled = false;
    skyMesh.renderOrder = -100;
    group.add(skyMesh);

    // 2. 1,400 Crisp Twinkling Arctic Stars spanning entire full-screen cosmos
    const STAR_COUNT = 1400;
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(STAR_COUNT * 3);
    const starSeed = new Float32Array(STAR_COUNT * 3);
    for (let i = 0; i < STAR_COUNT; i++) {
        starPos[i * 3] = (Math.random() - 0.5) * 140;
        starPos[i * 3 + 1] = (Math.random() - 0.5) * 76;
        starPos[i * 3 + 2] = -32 - Math.random() * 6;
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
        vertexShader: ArcticStarfieldShader.vertexShader,
        fragmentShader: ArcticStarfieldShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const starPoints = new THREE.Points(starGeo, starMat);
    starPoints.frustumCulled = false;
    starPoints.renderOrder = -20;
    group.add(starPoints);

    // 3. 3 Wide High-Resolution 3D Parallax Silk Aurora Veils overhead
    const veilConfigs = [
        { y: 2.0, z: -22, w: 120, h: 28, seed: 0.7 },
        { y: 4.5, z: -16, w: 112, h: 26, seed: 2.4 },
        { y: -1.5, z: -26, w: 132, h: 30, seed: 4.9 }
    ];
    const veilMats = [];
    const veilMeshes = [];
    for (let i = 0; i < veilConfigs.length; i++) {
        const cfg = veilConfigs[i];
        const geo = new THREE.PlaneGeometry(cfg.w, cfg.h, 88, 12);
        const mat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uSeed: { value: cfg.seed },
                uBass: { value: 0 },
                uMid: { value: 0 },
                uSurge: { value: 0 }
            },
            vertexShader: SilkVeilRibbonShader.vertexShader,
            fragmentShader: SilkVeilRibbonShader.fragmentShader,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(0, cfg.y, cfg.z);
        mesh.rotation.x = 0.14;
        mesh.renderOrder = 2 + i;
        group.add(mesh);
        veilMats.push(mat);
        veilMeshes.push(mesh);
    }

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
        surgeEnv = Math.max(surgeEnv * Math.pow(0.10, dt), isBeat ? 1.0 : Math.max(0, rawBass - 0.56) * 1.45);
        simTime += dt * (1.0 + smoothBass * 0.55);

        skyMat.uniforms.uTime.value = simTime;
        skyMat.uniforms.uBass.value = smoothBass;
        skyMat.uniforms.uMid.value = smoothMid;
        skyMat.uniforms.uSurge.value = surgeEnv;
        if (camera && camera.aspect) skyMat.uniforms.uAspect.value = camera.aspect;

        starMat.uniforms.uTime.value = elapsedTime;
        starMat.uniforms.uTreble.value = smoothTreble;

        for (let i = 0; i < veilMats.length; i++) {
            const vm = veilMats[i];
            vm.uniforms.uTime.value = simTime;
            vm.uniforms.uBass.value = smoothBass;
            vm.uniforms.uMid.value = smoothMid;
            vm.uniforms.uSurge.value = surgeEnv;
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
        for (const m of veilMeshes) { m.geometry.dispose(); m.material.dispose(); }
    }

    return { group, update, reset, getHueColor, dispose };
}
