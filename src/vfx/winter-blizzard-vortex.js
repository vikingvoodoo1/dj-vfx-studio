// =============================================================================
// MIDNIGHT BLIZZARD VORTEX (FX 44 / SCENE 45)
// Full-Screen Atmospheric 60 FPS WebGL/Metal Howling Snowstorm:
//   - True Clip-Space Full-Screen Turbulent Storm Sky & Blowing Snow Squall
//     Shader (100% edge-to-edge — zero centered box!) with dark Arctic thunderhead
//     clouds, diagonal howling wind whiteout waves & kick-triggered sheet lightning.
//   - Pre-baked 512x512 Soft Photographic Blowing Snow-Plume & Gust Cloud Texture
//     driving 10 wide parallax wind-sheared snow squall fog banks.
//   - 6 Sweeping Volumetric Arctic Club Searchlights slicing through dense blowing snow.
//   - 3,200 GPU Vertex-Shader Wind-Driven Blizzard Snow Particles (motion-elongated
//     driving sleet streaks + rushing foreground depth-of-field bokeh snowflakes
//     + turbulent swirling eddies across the full ultrawide viewport!).
// =============================================================================

import * as THREE from 'three';

function createSnowSquallTexture() {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    // Paint soft overlapping diagonal wind-sheared snow cloud puffs (organic whiteout veil)
    for (let i = 0; i < 42; i++) {
        const cx = 80 + ((i * 97) % 352);
        const cy = 90 + ((i * 61) % 332);
        const rx = 68 + (i % 5) * 28;
        const ry = 22 + (i % 4) * 14;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-0.22);
        ctx.scale(1.0, ry / rx);
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
        g.addColorStop(0.0, 'rgba(220, 242, 255, 0.24)');
        g.addColorStop(0.45, 'rgba(155, 210, 245, 0.10)');
        g.addColorStop(1.0, 'rgba(120, 185, 235, 0.0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
}

// TRUE FULL-SCREEN CLIP-SPACE HOWLING ARCTIC STORM SKY & WHITEOUT SQUALL SHADER
const FullScreenStormSkyShader = {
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
        uniform float uFlash;
        uniform float uAspect;
        varying vec2 vUv;

        // Multi-layer wind-sheared turbulent storm clouds & blowing snow sheets (fast trig)
        float stormCloud(vec2 p, float t) {
            // Diagonal gale-force shear
            vec2 q = vec2(p.x * 1.15 - p.y * 0.42 - t * 0.65, p.y * 1.65 + p.x * 0.18);
            float a = sin(q.x * 2.6 + sin(q.y * 2.2 - t * 0.35)) * cos(q.y * 2.9 + cos(q.x * 1.8));
            float b = sin(q.x * 5.8 - q.y * 3.1 - t * 1.15) * cos(q.y * 5.4 + q.x * 2.2);
            float c = sin(q.x * 11.5 + q.y * 4.5 - t * 2.1);
            return 0.5 + 0.5 * (a * 0.52 + b * 0.32 + c * 0.16);
        }

        void main() {
            vec2 p = vec2((vUv.x - 0.5) * uAspect, vUv.y - 0.5);

            // Deep brooding storm-slate night base
            vec3 stormAbyss = vec3(0.008, 0.018, 0.042);
            vec3 stormSlate = vec3(0.032, 0.088, 0.175);
            vec3 squallMist = vec3(0.22, 0.54, 0.78);

            float cloud1 = stormCloud(p * 1.35, uTime);
            float cloud2 = stormCloud(p * 2.4 + vec2(cloud1 * 0.35, -0.25), uTime * 1.35);

            vec3 col = mix(stormAbyss, stormSlate, smoothstep(0.18, 0.85, cloud1));
            col += squallMist * pow(cloud2, 2.2) * (0.32 + uBass * 0.35);

            // Subtle swirling polar vortex depth pull toward upper center
            float r = length(p * vec2(0.85, 1.15));
            float ang = atan(p.y, p.x);
            float eddy = 0.5 + 0.5 * sin(ang * 3.0 - r * 7.5 + uTime * 1.9);
            col += vec3(0.14, 0.48, 0.76) * eddy * (1.0 - smoothstep(0.1, 1.1, r)) * (0.20 + uBass * 0.25);

            // Realistic cloud-illuminated winter sheet lightning + crisp forked discharge flash
            if (uFlash > 0.02) {
                float boltX = sin(vUv.y * 18.0 + uTime * 7.0) * 0.08 + sin(vUv.y * 42.0) * 0.025;
                float boltDist = abs(p.x - boltX - sin(uTime * 13.0) * 0.38);
                float bK2 = (boltDist * 48.0) * (boltDist * 48.0);
                float boltCore = 1.0 / (1.0 + bK2 + 0.42 * bK2 * bK2);
                float cloudFlash = smoothstep(0.32, 0.88, cloud1) * (0.45 + 0.55 * cloud2);
                col += vec3(0.68, 0.92, 1.0) * uFlash * (cloudFlash * 0.65 + boltCore * 1.45);
            }

            gl_FragColor = vec4(col, 1.0);
        }
    `
};

const BlizzardSearchlightShader = {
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
        uniform vec3 uColor;
        varying vec2 vUv;

        void main() {
            float across = abs(vUv.x - 0.5) * 2.0;
            float k2 = (across * 2.6) * (across * 2.6);
            float beam = 1.0 / (1.0 + k2 + 0.42 * k2 * k2);
            float along = smoothstep(0.0, 0.14, vUv.y) * (1.0 - smoothstep(0.64, 1.0, vUv.y));
            // Swirling snow-drift dust visibility caught inside the searchlight cone
            float snowDrift = 0.72 + 0.28 * sin(vUv.x * 16.0 + vUv.y * 20.0 - uTime * 7.5);

            float alpha = beam * along * snowDrift * uIntensity;
            if (alpha < 0.008) discard;
            vec3 col = mix(uColor, vec3(0.95, 0.99, 1.0), beam * 0.62);
            gl_FragColor = vec4(col * 1.35, clamp(alpha, 0.0, 0.88));
        }
    `
};

// 3,200 GPU VERTEX-SHADER WIND-SHEARED BLIZZARD SNOW & SLEET PARTICLES
const DrivingBlizzardParticlesShader = {
    vertexShader: `
        attribute vec3 aSeed;
        attribute float aLayer;
        uniform float uTime;
        uniform float uBass;
        uniform float uFlash;
        varying float vAlpha;
        varying float vBokeh;
        varying float vAngle;

        void main() {
            // Driving diagonal gale wind + helical storm gusts across entire ultrawide frame
            float speed = (0.34 + aSeed.y * 0.56) * (1.0 + uBass * 0.75);
            float xCycle = fract(aSeed.x + uTime * speed);
            float yCycle = fract(aSeed.y - uTime * (speed * 0.48 + 0.08));

            float gust = sin(uTime * 2.4 + aSeed.z * 18.0 + yCycle * 6.0) * (1.8 + uBass * 2.6);
            float x = mix(-62.0, 62.0, xCycle);
            float y = mix(-28.0, 30.0, yCycle) + gust;
            float z = mix(-24.0, 12.0, aSeed.z);

            vec4 mvPos = modelViewMatrix * vec4(x, y, z, 1.0);
            gl_Position = projectionMatrix * mvPos;

            // Foreground snowflakes near camera become large soft bokeh streaks; distant snow is fine dense flurry
            float isClose = smoothstep(2.0, 11.5, z);
            float baseSz = mix(3.2 + aLayer * 6.5, 16.0 + aLayer * 22.0, isClose);
            gl_PointSize = clamp(baseSz * (1.0 + uBass * 0.25 + uFlash * 0.28) * (18.0 / max(2.2, -mvPos.z)), 1.5, 44.0);

            float fadeX = smoothstep(0.0, 0.08, xCycle) * (1.0 - smoothstep(0.92, 1.0, xCycle));
            float fadeY = smoothstep(0.0, 0.08, yCycle) * (1.0 - smoothstep(0.92, 1.0, yCycle));
            vAlpha = fadeX * fadeY * mix(0.32, 0.86, smoothstep(-24.0, 6.0, z));
            vBokeh = isClose;
            vAngle = -0.34 + sin(uTime * 1.8 + aSeed.z * 9.0) * 0.14;
        }
    `,
    fragmentShader: `
        uniform float uFlash;
        varying float vAlpha;
        varying float vBokeh;
        varying float vAngle;

        void main() {
            if (vAlpha < 0.01) discard;
            vec2 p = gl_PointCoord - 0.5;
            float c = cos(vAngle);
            float s = sin(vAngle);
            vec2 rp = vec2(p.x * c - p.y * s, p.x * s + p.y * c);

            // Motion-blurred wind streak for mid/far snow; rounder soft lens bokeh for close flakes
            float stretchX = mix(0.46, 0.88, vBokeh);
            float stretchY = mix(2.35, 1.15, vBokeh);
            vec2 sp = vec2(rp.x * stretchX, rp.y * stretchY);
            float r2 = dot(sp, sp) * 16.0;
            float glow = 1.0 / (1.0 + r2 + 0.42 * r2 * r2);
            if (glow < 0.03) discard;

            vec3 col = mix(vec3(0.66, 0.90, 1.0), vec3(1.0, 1.0, 1.0), glow * 0.72 + uFlash * 0.28);
            gl_FragColor = vec4(col * (1.08 + uFlash * 0.55), clamp(glow * vAlpha, 0.0, 0.92));
        }
    `
};

export function createWinterBlizzardVortexScene(rootGroup, { camera } = {}) {
    const group = new THREE.Group();
    rootGroup.add(group);

    const squallTex = createSnowSquallTexture();

    // 1. True Full-Screen Clip-Space Storm Sky & Blowing Snow Squall Backdrop
    const bgMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uBass: { value: 0 },
            uFlash: { value: 0 },
            uAspect: { value: (camera && camera.aspect) ? camera.aspect : 1.77 }
        },
        vertexShader: FullScreenStormSkyShader.vertexShader,
        fragmentShader: FullScreenStormSkyShader.fragmentShader,
        depthWrite: false,
        depthTest: false
    });
    const bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat);
    bgMesh.frustumCulled = false;
    bgMesh.renderOrder = -100;
    group.add(bgMesh);

    // 2. 10 Wide Parallax Drifting Snow-Squall Cloud Banks racing across full screen
    const squallMeshes = [];
    const squallStates = [];
    const squallGeo = new THREE.PlaneGeometry(54, 24);
    for (let i = 0; i < 10; i++) {
        const mat = new THREE.MeshBasicMaterial({
            map: squallTex,
            color: new THREE.Color(i % 2 === 0 ? 0x99d6ff : 0xdbf4ff),
            transparent: true,
            opacity: 0.16 + (i % 3) * 0.05,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const mesh = new THREE.Mesh(squallGeo, mat);
        const st = {
            x: -55 + (i * 14),
            y: (i % 3 - 1) * 9.5 + (Math.random() - 0.5) * 4,
            z: -16 + (i % 5) * 5.2,
            speed: 14 + (i % 4) * 7.5
        };
        mesh.position.set(st.x, st.y, st.z);
        mesh.renderOrder = 2 + (i % 3);
        group.add(mesh);
        squallMeshes.push(mesh);
        squallStates.push(st);
    }

    // 3. 6 Sweeping Cold Arctic Club Searchlights slicing through the blizzard
    const beamColors = [0x00e5ff, 0xe0f7ff, 0x38bdf8, 0x00e5ff, 0xe0f7ff, 0x60a5fa];
    const searchMats = [];
    const searchMeshes = [];
    for (let i = 0; i < 6; i++) {
        const mat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uIntensity: { value: 0.18 },
                uColor: { value: new THREE.Color(beamColors[i]) }
            },
            vertexShader: BlizzardSearchlightShader.vertexShader,
            fragmentShader: BlizzardSearchlightShader.fragmentShader,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide
        });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(12, 62), mat);
        const isLeft = i < 3;
        mesh.position.set(isLeft ? -28 : 28, -14 + (i % 3) * 6, -16 - (i % 2) * 4);
        mesh.renderOrder = 5;
        group.add(mesh);
        searchMats.push(mat);
        searchMeshes.push(mesh);
    }

    // 4. 3,200 GPU Vertex-Shader Driving Blizzard Snow Particles spanning full screen
    const SNOW_COUNT = 3200;
    const snowGeo = new THREE.BufferGeometry();
    const snowPos = new Float32Array(SNOW_COUNT * 3);
    const snowSeed = new Float32Array(SNOW_COUNT * 3);
    const snowLayer = new Float32Array(SNOW_COUNT);
    for (let i = 0; i < SNOW_COUNT; i++) {
        snowSeed[i * 3] = Math.random();
        snowSeed[i * 3 + 1] = Math.random();
        snowSeed[i * 3 + 2] = Math.random();
        snowLayer[i] = Math.random();
    }
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
    snowGeo.setAttribute('aSeed', new THREE.BufferAttribute(snowSeed, 3));
    snowGeo.setAttribute('aLayer', new THREE.BufferAttribute(snowLayer, 1));

    const snowMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uBass: { value: 0 },
            uFlash: { value: 0 }
        },
        vertexShader: DrivingBlizzardParticlesShader.vertexShader,
        fragmentShader: DrivingBlizzardParticlesShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const snowPoints = new THREE.Points(snowGeo, snowMat);
    snowPoints.frustumCulled = false;
    snowPoints.renderOrder = 8;
    group.add(snowPoints);

    let smoothBass = 0;
    let flashEnv = 0;
    let simTime = 0;

    function update(delta, elapsedTime, audio, bpm = 126) {
        const dt = Math.min(delta || 0.016, 0.05);
        const rawBass = audio ? (audio.bass || 0) : 0;
        const rawTreble = audio ? (audio.treble || audio.high || 0) : 0;
        const isBeat = audio ? !!audio.isBeat : false;

        smoothBass += (rawBass - smoothBass) * Math.min(1, dt * 10.0);
        const triggerFlash = isBeat ? 0.92 : (rawBass > 0.72 ? 0.72 : (rawTreble > 0.78 ? 0.52 : 0));
        flashEnv = Math.max(flashEnv * Math.pow(0.012, dt), triggerFlash);

        const bpmFactor = Math.max(0.75, Math.min(1.6, (bpm || 126) / 126));
        simTime += dt * bpmFactor * (1.0 + smoothBass * 1.05);

        bgMat.uniforms.uTime.value = simTime;
        bgMat.uniforms.uBass.value = smoothBass;
        bgMat.uniforms.uFlash.value = flashEnv;
        if (camera && camera.aspect) bgMat.uniforms.uAspect.value = camera.aspect;

        snowMat.uniforms.uTime.value = simTime;
        snowMat.uniforms.uBass.value = smoothBass;
        snowMat.uniforms.uFlash.value = flashEnv;

        // Drift snow-squall fog banks swiftly across the full ultrawide frame
        const windBoost = 1.0 + smoothBass * 1.35;
        for (let i = 0; i < squallMeshes.length; i++) {
            const st = squallStates[i];
            const mesh = squallMeshes[i];
            st.x += st.speed * dt * windBoost;
            if (st.x > 64) st.x = -64;
            mesh.position.x = st.x;
            mesh.position.y = st.y + Math.sin(elapsedTime * 0.9 + i) * 1.8;
            mesh.material.opacity = 0.14 + smoothBass * 0.10 + flashEnv * 0.14;
        }

        // Sweep arctic club searchlights on BPM cadence
        const beatPhase = elapsedTime * ((bpm || 126) / 60) * Math.PI;
        for (let i = 0; i < searchMeshes.length; i++) {
            const isLeft = i < 3;
            const baseAngle = isLeft ? -0.92 : 0.92;
            const sweep = Math.sin(beatPhase * 0.5 + i * 1.05) * 0.55;
            searchMeshes[i].rotation.z = baseAngle + sweep;
            searchMats[i].uniforms.uTime.value = simTime;
            searchMats[i].uniforms.uIntensity.value = 0.13 + smoothBass * 0.20 + flashEnv * 0.28;
        }
    }

    function reset() {
        simTime = 0;
        smoothBass = 0;
        flashEnv = 0;
    }

    const HUE_PALETTE = ['#00e5ff', '#ffffff', '#38bdf8', '#93c5fd', '#e0f7ff', '#0284c7'];
    function getHueColor(time, bpm = 126) {
        const bps = Math.max(0.5, (bpm || 126) / 60);
        const idx = Math.floor((time * bps) % HUE_PALETTE.length);
        return HUE_PALETTE[idx] || '#00e5ff';
    }

    function dispose() {
        squallTex.dispose();
        squallGeo.dispose();
        bgMesh.geometry.dispose();
        bgMat.dispose();
        for (const m of squallMeshes) m.material.dispose();
        for (const m of searchMeshes) { m.geometry.dispose(); m.material.dispose(); }
        snowGeo.dispose();
        snowMat.dispose();
    }

    return { group, update, reset, getHueColor, dispose };
}
