// =============================================================================
// GOLDEN EMBER DRIFT (FX 46 / SCENE 47)
// Warm Cozy Winter Counterpoint — 60 FPS WebGL/Metal Hearth & Candlelight Glow:
//   - True Clip-Space Full-Screen Velvety Mahogany, Molten Amber & Copper-Gold
//     Atmospheric Shader (100% edge-to-edge) with organic flickering candlelight
//     radiance & silky rising warm heat-haze ribbons.
//   - 2,000 GPU Vertex-Shader Rising Golden Embers & Firefly Cinders drifting
//     gracefully upward in warm convection currents, brightening on bass & beats.
//   - 5 Soft Volumetric Warm Amber Light Shafts swaying gently across the stage.
// =============================================================================

import * as THREE from 'three';

const WarmHearthBackdropShader = {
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
        uniform float uPulse;
        uniform float uAspect;
        varying vec2 vUv;

        void main() {
            vec2 p = vec2((vUv.x - 0.5) * uAspect, vUv.y);

            // Deep velvety mahogany-espresso top transitioning to warm hearth amber glow below
            vec3 topCol  = vec3(0.032, 0.012, 0.008);
            vec3 midCol  = vec3(0.145, 0.048, 0.014);
            vec3 lowCol  = vec3(0.360, 0.125, 0.024);

            vec3 col = mix(lowCol, midCol, smoothstep(0.0, 0.48, vUv.y));
            col = mix(col, topCol, smoothstep(0.42, 0.96, vUv.y));

            // Organic candlelight hearth radiance pulsing warmly near bottom center
            float flicker = 0.92 + 0.08 * sin(uTime * 4.2) * cos(uTime * 2.7 + 1.1);
            vec2 hearthD = vec2(p.x * 0.72, vUv.y + 0.06);
            float hK2 = dot(hearthD, hearthD) * 4.2;
            float hearthGlow = 1.0 / (1.0 + hK2 + 0.42 * hK2 * hK2);
            col += vec3(0.95, 0.46, 0.10) * hearthGlow * flicker * (0.52 + uBass * 0.34 + uPulse * 0.18);

            // Warm rising silk heat-shimmer & golden smoke ribbons
            float plume1 = 0.5 + 0.5 * sin(p.x * 3.8 + sin(vUv.y * 5.5 - uTime * 0.55) * 1.4);
            float plume2 = 0.5 + 0.5 * cos(p.x * 6.4 - vUv.y * 4.2 + uTime * 0.42);
            float plumeMask = (1.0 - smoothstep(0.05, 0.88, vUv.y)) * (plume1 * 0.6 + plume2 * 0.4);
            col += vec3(0.88, 0.38, 0.08) * plumeMask * (0.22 + uMid * 0.22 + uBass * 0.16);

            // Golden amber warm zenith sunset tint
            float cornerVig = 1.0 - smoothstep(0.35, 1.15, dot((vUv - 0.5) * vec2(1.1, 1.0), (vUv - 0.5) * vec2(1.1, 1.0)));
            col *= (0.72 + 0.28 * cornerVig);

            gl_FragColor = vec4(col, 1.0);
        }
    `
};

const WarmLightShaftShader = {
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform float uTime;
        uniform float uIntensity;
        uniform float uSeed;
        varying vec2 vUv;

        void main() {
            float across = abs(vUv.x - 0.5) * 2.0;
            float k2 = (across * 2.3) * (across * 2.3);
            float beam = 1.0 / (1.0 + k2 + 0.42 * k2 * k2);
            float along = smoothstep(0.0, 0.24, vUv.y) * (1.0 - smoothstep(0.62, 1.0, vUv.y));
            float shimmer = 0.78 + 0.22 * sin(vUv.y * 9.0 - uTime * 1.2 + uSeed * 6.0);

            float alpha = beam * along * shimmer * uIntensity;
            if (alpha < 0.008) discard;
            vec3 col = mix(vec3(1.0, 0.52, 0.12), vec3(1.0, 0.88, 0.58), beam * 0.6);
            gl_FragColor = vec4(col, alpha);
        }
    `
};

const RisingEmbersShader = {
    vertexShader: `
        attribute vec3 aSeed;
        attribute float aTemp;
        uniform float uTime;
        uniform float uBass;
        uniform float uPulse;
        varying float vAlpha;
        varying float vTemp;
        varying float vTwinkle;
        varying vec2 vRot;
        varying float vStretch;

        void main() {
            // Smooth warm convection rising from hearth floor toward ceiling
            float speed = 0.048 + aSeed.y * 0.095;
            float yCycle = fract(aSeed.x + uTime * speed);
            float y = mix(-23.0, 25.0, yCycle);

            // Organic thermal swirl as embers rise
            float phase = uTime * (0.75 + aSeed.z * 1.1) + aSeed.x * 20.0 + yCycle * 5.0;
            float swirlAmp = 2.6 + uBass * 2.8;
            float swirlX = sin(phase) * swirlAmp;
            float swirlZ = cos(uTime * (0.62 + aSeed.y * 0.9) + aSeed.z * 15.0) * 1.8;

            vec3 pos = vec3(position.x + swirlX, y, position.z + swirlZ);
            vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
            gl_Position = projectionMatrix * mvPos;

            // Gentle drift-aligned tumble angle (computed in vertex shader = zero fragment trig)
            float tilt = cos(phase) * 0.42 + sin(uTime * (1.2 + aSeed.y * 1.8) + aSeed.z * 18.0) * 0.35;
            vRot = vec2(cos(tilt), sin(tilt));
            // Mix of soft round firefly sparks (1.05) and slender rising wood-cinder streaks (2.15)
            vStretch = mix(1.08, 2.15, smoothstep(0.25, 0.95, aSeed.y));

            float flicker = 0.55 + 0.45 * sin(uTime * (3.2 + aSeed.z * 6.0) + aSeed.x * 32.0);
            float sz = (4.2 + pow(aSeed.z, 1.55) * 14.5) * (0.86 + flicker * 0.32 + uBass * 0.30 + uPulse * 0.24);
            gl_PointSize = clamp(sz * (21.0 / max(3.0, -mvPos.z)), 2.2, 42.0);

            float riseFade = smoothstep(0.0, 0.12, yCycle) * (1.0 - smoothstep(0.78, 1.0, yCycle));
            vAlpha = riseFade * (0.44 + 0.54 * smoothstep(-24.0, 6.0, pos.z));
            vTemp = aTemp;
            vTwinkle = flicker * (0.85 + uPulse * 0.65);
        }
    `,
    fragmentShader: `
        varying float vAlpha;
        varying float vTemp;
        varying float vTwinkle;
        varying vec2 vRot;
        varying float vStretch;

        void main() {
            if (vAlpha < 0.01) discard;
            vec2 p = gl_PointCoord - 0.5;

            // Strict inscribed circle envelope: alpha smoothly reaches 0.0 well before the
            // point-sprite square boundary (0.5), completely eliminating any boxy/square edges.
            float d = length(p);
            if (d >= 0.48) discard;
            float edgeFade = smoothstep(0.48, 0.12, d);
            float edgeMask = edgeFade * edgeFade;

            // Rotate into ember drift space for natural tapered cinder cores (zero fragment trig)
            vec2 rp = vec2(p.x * vRot.x - p.y * vRot.y, p.x * vRot.y + p.y * vRot.x);
            vec2 ep = vec2(rp.x * vStretch, rp.y);

            // Tight molten cinder core + velvety circular outer glow (fast algebraic bell curves)
            float cK2 = dot(ep, ep) * 64.0;
            float hotCore = 1.0 / (1.0 + cK2 + 0.42 * cK2 * cK2);

            float hK2 = (d * 4.6) * (d * 4.6);
            float softHalo = (1.0 / (1.0 + hK2 + 0.42 * hK2 * hK2)) * edgeMask;

            float glow = hotCore * edgeFade * 0.92 + softHalo * 0.46;
            if (glow < 0.012) discard;

            vec3 rubyEmber = vec3(0.95, 0.24, 0.04);
            vec3 goldenAmb = vec3(1.00, 0.64, 0.16);
            vec3 whiteHot  = vec3(1.00, 0.96, 0.80);

            vec3 base = mix(rubyEmber, goldenAmb, vTemp);
            vec3 col = mix(base, whiteHot, smoothstep(0.38, 0.92, hotCore)) * (1.10 + vTwinkle * 0.50);
            gl_FragColor = vec4(col, clamp(glow * vAlpha, 0.0, 0.95));
        }
    `
};

export function createWinterGoldenEmbersScene(rootGroup, { camera } = {}) {
    const group = new THREE.Group();
    rootGroup.add(group);

    // 1. True Full-Screen Warm Hearth & Candlelight Backdrop
    const bgMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uBass: { value: 0 },
            uMid: { value: 0 },
            uPulse: { value: 0 },
            uAspect: { value: (camera && camera.aspect) ? camera.aspect : 1.77 }
        },
        vertexShader: WarmHearthBackdropShader.vertexShader,
        fragmentShader: WarmHearthBackdropShader.fragmentShader,
        depthWrite: false,
        depthTest: false
    });
    const bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat);
    bgMesh.frustumCulled = false;
    bgMesh.renderOrder = -100;
    group.add(bgMesh);

    // 2. 5 Soft Volumetric Warm Amber Light Shafts
    const shaftMats = [];
    const shaftMeshes = [];
    for (let i = 0; i < 5; i++) {
        const mat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uIntensity: { value: 0.11 },
                uSeed: { value: i * 1.53 }
            },
            vertexShader: WarmLightShaftShader.vertexShader,
            fragmentShader: WarmLightShaftShader.fragmentShader,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide
        });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(20, 56), mat);
        mesh.position.set((i - 2) * 16.5, -2.0, -18 - (i % 2) * 4);
        mesh.rotation.z = (i - 2) * 0.12;
        mesh.renderOrder = 2;
        group.add(mesh);
        shaftMats.push(mat);
        shaftMeshes.push(mesh);
    }

    // 3. 2,000 GPU Vertex-Shader Rising Golden Embers & Firefly Cinders
    const EMBER_COUNT = 2000;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(EMBER_COUNT * 3);
    const seed = new Float32Array(EMBER_COUNT * 3);
    const temp = new Float32Array(EMBER_COUNT);
    for (let i = 0; i < EMBER_COUNT; i++) {
        pos[i * 3] = (Math.random() - 0.5) * 108;
        pos[i * 3 + 1] = 0;
        pos[i * 3 + 2] = -24 + Math.random() * 34;
        seed[i * 3] = Math.random();
        seed[i * 3 + 1] = Math.random();
        seed[i * 3 + 2] = Math.random();
        temp[i] = Math.random();
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));
    geo.setAttribute('aTemp', new THREE.BufferAttribute(temp, 1));

    const emberMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uBass: { value: 0 },
            uPulse: { value: 0 }
        },
        vertexShader: RisingEmbersShader.vertexShader,
        fragmentShader: RisingEmbersShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const emberPoints = new THREE.Points(geo, emberMat);
    emberPoints.frustumCulled = false;
    emberPoints.renderOrder = 6;
    group.add(emberPoints);

    let smoothBass = 0;
    let smoothMid = 0;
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
        pulseEnv = Math.max(pulseEnv * Math.pow(0.08, dt), isBeat ? 1.0 : Math.min(1.0, rawTreble * 0.85 + Math.max(0, rawBass - 0.52) * 1.4));
        simTime += dt * (1.0 + smoothBass * 0.65);

        bgMat.uniforms.uTime.value = simTime;
        bgMat.uniforms.uBass.value = smoothBass;
        bgMat.uniforms.uMid.value = smoothMid;
        bgMat.uniforms.uPulse.value = pulseEnv;
        if (camera && camera.aspect) bgMat.uniforms.uAspect.value = camera.aspect;

        emberMat.uniforms.uTime.value = simTime;
        emberMat.uniforms.uBass.value = smoothBass;
        emberMat.uniforms.uPulse.value = pulseEnv;

        for (let i = 0; i < shaftMeshes.length; i++) {
            shaftMeshes[i].rotation.z = (i - 2) * 0.12 + Math.sin(elapsedTime * 0.35 + i * 1.3) * 0.07;
            shaftMats[i].uniforms.uTime.value = elapsedTime;
            shaftMats[i].uniforms.uIntensity.value = 0.08 + smoothBass * 0.11 + pulseEnv * 0.05;
        }
    }

    function reset() {
        simTime = 0;
        smoothBass = 0;
        smoothMid = 0;
        pulseEnv = 0;
    }

    const HUE_PALETTE = ['#f59e0b', '#ff6b1a', '#fbbf24', '#ea580c', '#fde68a', '#f97316'];
    function getHueColor(time, bpm = 120) {
        const bps = Math.max(0.5, (bpm || 120) / 60);
        const idx = Math.floor((time * bps * 0.4) % HUE_PALETTE.length);
        return HUE_PALETTE[idx] || '#f59e0b';
    }

    function dispose() {
        bgMesh.geometry.dispose();
        bgMat.dispose();
        for (const m of shaftMeshes) { m.geometry.dispose(); m.material.dispose(); }
        geo.dispose();
        emberMat.dispose();
    }

    return { group, update, reset, getHueColor, dispose };
}
