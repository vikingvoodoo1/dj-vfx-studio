// =============================================================================
// CRYSTAL SNOWFALL (FX 40 / SCENE 41)
// Dedicated 60 FPS WebGL/Metal Post-Holiday Winter Scene:
//   - Deep Arctic twilight gradient sky backdrop with moonlit zenith glow & cold mist.
//   - Pre-baked 512x512 4-variant dendritic 6-pointed snowflake texture atlas (init-only).
//   - 52 tumbling 3D glowing hero crystal snowflakes (single InstancedMesh draw call)
//     with specular Fresnel glint catching moonbeams & sparkling on snare/treble.
//   - 1,400 multi-depth GPU vertex-shader drifting snowflakes (zero CPU particle loops!)
//     with gentle sinusoidal wind gusts driven by live bass energy.
//   - 5 sweeping volumetric additive cold moonbeams slicing through the falling snow.
// =============================================================================

import * as THREE from 'three';

function createSnowflakeAtlasTexture() {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    const drawBranch = (len, variant) => {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -len);
        ctx.stroke();

        if (variant === 0) {
            // Classic fern dendrite
            const tiers = [0.32, 0.56, 0.78];
            for (let i = 0; i < tiers.length; i++) {
                const y = -len * tiers[i];
                const bl = len * (0.34 - i * 0.08);
                ctx.beginPath();
                ctx.moveTo(0, y);
                ctx.lineTo(-bl * 0.82, y - bl * 0.56);
                ctx.moveTo(0, y);
                ctx.lineTo(bl * 0.82, y - bl * 0.56);
                ctx.stroke();
            }
        } else if (variant === 1) {
            // Starry crystal plate
            const y1 = -len * 0.42;
            const y2 = -len * 0.74;
            ctx.beginPath();
            ctx.moveTo(0, y1);
            ctx.lineTo(-len * 0.28, y1 - len * 0.2);
            ctx.moveTo(0, y1);
            ctx.lineTo(len * 0.28, y1 - len * 0.2);
            ctx.moveTo(0, y2);
            ctx.lineTo(-len * 0.18, y2 - len * 0.16);
            ctx.moveTo(0, y2);
            ctx.lineTo(len * 0.18, y2 - len * 0.16);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(0, -len * 0.92, len * 0.075, 0, Math.PI * 2);
            ctx.fill();
        } else if (variant === 2) {
            // Filigree diamond flake
            const mid = -len * 0.55;
            ctx.beginPath();
            ctx.moveTo(0, -len * 0.25);
            ctx.lineTo(-len * 0.18, mid);
            ctx.lineTo(0, -len * 0.85);
            ctx.lineTo(len * 0.18, mid);
            ctx.closePath();
            ctx.stroke();
        } else {
            // Delicate bokeh frost star
            const y = -len * 0.55;
            ctx.beginPath();
            ctx.moveTo(-len * 0.22, y);
            ctx.lineTo(len * 0.22, y);
            ctx.stroke();
        }
    };

    for (let v = 0; v < 4; v++) {
        const cx = (v % 2) * 256 + 128;
        const cy = Math.floor(v / 2) * 256 + 128;

        // Soft ice-white core bloom
        const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 108);
        glow.addColorStop(0, 'rgba(235, 250, 255, 0.92)');
        glow.addColorStop(0.28, 'rgba(180, 232, 255, 0.42)');
        glow.addColorStop(0.68, 'rgba(120, 200, 255, 0.10)');
        glow.addColorStop(1, 'rgba(120, 200, 255, 0.0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy, 108, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(cx, cy);
        ctx.strokeStyle = 'rgba(242, 252, 255, 0.96)';
        ctx.fillStyle = 'rgba(245, 253, 255, 0.95)';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = v === 3 ? 6.5 : 5.2;

        // Hexagonal center ring
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            const r = 24;
            if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.stroke();

        for (let k = 0; k < 6; k++) {
            ctx.save();
            ctx.rotate((k / 6) * Math.PI * 2);
            drawBranch(96, v);
            ctx.restore();
        }
        ctx.restore();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
}

const TwilightBackdropShader = {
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
        varying vec2 vUv;

        void main() {
            vec3 skyTop = vec3(0.015, 0.032, 0.085);
            vec3 skyMid = vec3(0.032, 0.082, 0.175);
            vec3 skyLow = vec3(0.055, 0.135, 0.245);

            vec3 col = mix(skyLow, skyMid, smoothstep(0.0, 0.48, vUv.y));
            col = mix(col, skyTop, smoothstep(0.42, 0.96, vUv.y));

            // Soft moonlit atmospheric glow high-center
            vec2 dMoon = vUv - vec2(0.5, 0.84);
            dMoon.x *= 1.55;
            float mK2 = dot(dMoon, dMoon) * 9.5;
            float moonGlow = 1.0 / (1.0 + mK2 + 0.42 * mK2 * mK2);
            col += vec3(0.32, 0.68, 0.98) * moonGlow * (0.34 + uBass * 0.24);

            // Drifting winter mist bands near horizon
            float mistWave = 0.5 + 0.5 * sin(vUv.x * 6.5 + uTime * 0.28 + sin(vUv.y * 8.0 - uTime * 0.15));
            float mistBand = (1.0 - smoothstep(0.0, 0.45, vUv.y)) * mistWave;
            col += vec3(0.14, 0.34, 0.52) * mistBand * (0.28 + uBass * 0.18 + uTreble * 0.10);

            gl_FragColor = vec4(col, 1.0);
        }
    `
};

const MoonbeamShader = {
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
            float k2 = (across * 2.2) * (across * 2.2);
            float beam = 1.0 / (1.0 + k2 + 0.42 * k2 * k2);
            float vertical = smoothstep(0.0, 0.18, vUv.y) * (1.0 - smoothstep(0.65, 1.0, vUv.y));
            float shimmer = 0.78 + 0.22 * sin(vUv.y * 12.0 - uTime * 1.4 + uSeed * 9.0);

            float alpha = beam * vertical * shimmer * uIntensity;
            if (alpha < 0.01) discard;
            vec3 col = mix(vec3(0.35, 0.78, 1.0), vec3(0.88, 0.97, 1.0), beam * 0.6);
            gl_FragColor = vec4(col, alpha);
        }
    `
};

const HeroFlakeShader = {
    vertexShader: `
        attribute float aVariant;
        attribute float aPhase;
        varying vec2 vUv;
        varying float vGlint;
        varying float vDepthFade;
        uniform float uTime;
        uniform float uSparkle;

        void main() {
            // Pick one of 4 quadrants in the 2x2 snowflake atlas
            float qx = mod(aVariant, 2.0) * 0.5;
            float qy = floor(aVariant * 0.5) * 0.5;
            vUv = uv * 0.5 + vec2(qx, qy);

            vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
            vec3 normalW = normalize(mat3(modelMatrix * instanceMatrix) * normal);
            vec3 viewDir = normalize(cameraPosition - worldPos.xyz);

            float facing = abs(dot(normalW, viewDir));
            float twinkle = 0.55 + 0.45 * sin(uTime * 3.4 + aPhase * 12.0);
            vGlint = (0.45 + 0.55 * facing) * (0.75 + uSparkle * twinkle * 1.15);
            vDepthFade = smoothstep(-28.0, -4.0, worldPos.z);

            gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
    `,
    fragmentShader: `
        uniform sampler2D uAtlas;
        uniform float uBass;
        varying vec2 vUv;
        varying float vGlint;
        varying float vDepthFade;

        void main() {
            vec4 tex = texture2D(uAtlas, vUv);
            if (tex.a < 0.015) discard;
            vec3 iceTint = mix(vec3(0.58, 0.88, 1.0), vec3(0.96, 0.99, 1.0), tex.r);
            vec3 col = iceTint * (1.05 + vGlint * 0.65 + uBass * 0.25);
            float alpha = tex.a * (0.45 + 0.55 * vDepthFade);
            gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.96));
        }
    `
};

const GpuSnowfallShader = {
    vertexShader: `
        attribute vec3 aSeed;
        attribute float aScale;
        attribute float aVariant;
        uniform float uTime;
        uniform float uWind;
        uniform float uBass;
        uniform float uTreble;
        varying float vVariant;
        varying float vRot;
        varying float vAlpha;

        void main() {
            float speed = 0.055 + aSeed.y * 0.095;
            float yCycle = fract(aSeed.x - uTime * speed);
            float y = mix(-14.0, 15.0, yCycle);

            float sway = sin(uTime * (0.65 + aSeed.z * 0.9) + aSeed.x * 18.0) * (1.35 + uWind * 1.9);
            float x = position.x + sway + sin(y * 0.32 + uTime * 0.5) * 0.85;
            float z = position.z + cos(uTime * 0.45 + aSeed.y * 14.0) * 0.7;

            vec4 mvPos = modelViewMatrix * vec4(x, y, z, 1.0);
            gl_Position = projectionMatrix * mvPos;

            float pulse = 1.0 + uBass * 0.28 + uTreble * 0.18;
            gl_PointSize = clamp(aScale * pulse * (18.0 / max(2.5, -mvPos.z)), 2.5, 42.0);

            vVariant = aVariant;
            vRot = uTime * (0.4 + aSeed.z * 1.1) + aSeed.x * 6.2831;
            float edgeFade = smoothstep(0.0, 0.10, yCycle) * (1.0 - smoothstep(0.88, 1.0, yCycle));
            float zFade = smoothstep(-28.0, -3.0, z);
            vAlpha = edgeFade * (0.32 + 0.62 * zFade);
        }
    `,
    fragmentShader: `
        uniform sampler2D uAtlas;
        uniform float uSparkle;
        varying float vVariant;
        varying float vRot;
        varying float vAlpha;

        void main() {
            if (vAlpha < 0.01) discard;
            vec2 p = gl_PointCoord - 0.5;
            float c = cos(vRot);
            float s = sin(vRot);
            vec2 rp = vec2(p.x * c - p.y * s, p.x * s + p.y * c) + 0.5;
            if (rp.x < 0.0 || rp.x > 1.0 || rp.y < 0.0 || rp.y > 1.0) discard;

            float qx = mod(vVariant, 2.0) * 0.5;
            float qy = floor(vVariant * 0.5) * 0.5;
            vec4 tex = texture2D(uAtlas, rp * 0.5 + vec2(qx, qy));
            if (tex.a < 0.02) discard;

            vec3 col = mix(vec3(0.65, 0.90, 1.0), vec3(1.0, 1.0, 1.0), tex.r) * (1.05 + uSparkle * 0.45);
            gl_FragColor = vec4(col, tex.a * vAlpha);
        }
    `
};

export function createWinterCrystalSnowfallScene(rootGroup) {
    const group = new THREE.Group();
    rootGroup.add(group);

    const atlasTex = createSnowflakeAtlasTexture();

    // 1. Arctic Twilight Backdrop
    const bgMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uBass: { value: 0 },
            uTreble: { value: 0 }
        },
        vertexShader: TwilightBackdropShader.vertexShader,
        fragmentShader: TwilightBackdropShader.fragmentShader,
        depthWrite: false
    });
    const bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(78, 46), bgMat);
    bgMesh.position.set(0, 0, -30);
    bgMesh.renderOrder = -10;
    group.add(bgMesh);

    // 2. 5 Volumetric Cold Moonbeams
    const beamMats = [];
    const beamMeshes = [];
    for (let i = 0; i < 5; i++) {
        const bMat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uIntensity: { value: 0.16 },
                uSeed: { value: i * 1.37 }
            },
            vertexShader: MoonbeamShader.vertexShader,
            fragmentShader: MoonbeamShader.fragmentShader,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide
        });
        const bMesh = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 34), bMat);
        bMesh.position.set((i - 2) * 7.2, 2.5, -18 - (i % 2) * 4);
        bMesh.rotation.z = -0.22 + i * 0.11;
        bMesh.renderOrder = 2;
        group.add(bMesh);
        beamMats.push(bMat);
        beamMeshes.push(bMesh);
    }

    // 3. 52 Tumbling 3D Hero Crystal Snowflakes (Single InstancedMesh)
    const HERO_COUNT = 52;
    const heroGeo = new THREE.PlaneGeometry(1.75, 1.75);
    const heroVariants = new Float32Array(HERO_COUNT);
    const heroPhases = new Float32Array(HERO_COUNT);
    const heroState = [];

    for (let i = 0; i < HERO_COUNT; i++) {
        heroVariants[i] = i % 4;
        heroPhases[i] = Math.random() * Math.PI * 2;
        heroState.push({
            x: (Math.random() - 0.5) * 34,
            y: (Math.random() - 0.5) * 24,
            z: -22 + Math.random() * 20,
            fallSpeed: 0.75 + Math.random() * 1.35,
            swayAmp: 0.8 + Math.random() * 1.8,
            swayFreq: 0.35 + Math.random() * 0.55,
            rotX: Math.random() * Math.PI * 2,
            rotY: Math.random() * Math.PI * 2,
            rotZ: Math.random() * Math.PI * 2,
            spinX: (Math.random() - 0.5) * 0.85,
            spinY: (Math.random() - 0.5) * 1.15,
            spinZ: (Math.random() - 0.5) * 0.7,
            scale: 0.55 + Math.random() * 1.15,
            phase: heroPhases[i]
        });
    }
    heroGeo.setAttribute('aVariant', new THREE.InstancedBufferAttribute(heroVariants, 1));
    heroGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(heroPhases, 1));

    const heroMat = new THREE.ShaderMaterial({
        uniforms: {
            uAtlas: { value: atlasTex },
            uTime: { value: 0 },
            uBass: { value: 0 },
            uSparkle: { value: 0 }
        },
        vertexShader: HeroFlakeShader.vertexShader,
        fragmentShader: HeroFlakeShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
    });
    const heroMesh = new THREE.InstancedMesh(heroGeo, heroMat, HERO_COUNT);
    heroMesh.frustumCulled = false;
    heroMesh.renderOrder = 10;
    group.add(heroMesh);

    // 4. 1,400 GPU Vertex-Shader Multi-Depth Snowflakes
    const SNOW_COUNT = 1400;
    const snowGeo = new THREE.BufferGeometry();
    const snowPos = new Float32Array(SNOW_COUNT * 3);
    const snowSeed = new Float32Array(SNOW_COUNT * 3);
    const snowScale = new Float32Array(SNOW_COUNT);
    const snowVariant = new Float32Array(SNOW_COUNT);

    for (let i = 0; i < SNOW_COUNT; i++) {
        snowPos[i * 3] = (Math.random() - 0.5) * 44;
        snowPos[i * 3 + 1] = 0;
        snowPos[i * 3 + 2] = -26 + Math.random() * 25;

        snowSeed[i * 3] = Math.random();
        snowSeed[i * 3 + 1] = Math.random();
        snowSeed[i * 3 + 2] = Math.random();

        const isBokeh = i < 160;
        snowScale[i] = isBokeh ? (14.0 + Math.random() * 14.0) : (4.5 + Math.random() * 9.5);
        snowVariant[i] = isBokeh ? 3 : (i % 4);
    }
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
    snowGeo.setAttribute('aSeed', new THREE.BufferAttribute(snowSeed, 3));
    snowGeo.setAttribute('aScale', new THREE.BufferAttribute(snowScale, 1));
    snowGeo.setAttribute('aVariant', new THREE.BufferAttribute(snowVariant, 1));

    const snowMat = new THREE.ShaderMaterial({
        uniforms: {
            uAtlas: { value: atlasTex },
            uTime: { value: 0 },
            uWind: { value: 0 },
            uBass: { value: 0 },
            uTreble: { value: 0 },
            uSparkle: { value: 0 }
        },
        vertexShader: GpuSnowfallShader.vertexShader,
        fragmentShader: GpuSnowfallShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const snowPoints = new THREE.Points(snowGeo, snowMat);
    snowPoints.frustumCulled = false;
    snowPoints.renderOrder = 6;
    group.add(snowPoints);

    // Pre-allocated scratch objects (Zero per-frame GC)
    const dummy = new THREE.Object3D();
    let smoothBass = 0;
    let smoothTreble = 0;
    let sparkleEnv = 0;
    let simTime = 0;

    function update(delta, elapsedTime, audio) {
        const dt = Math.min(delta || 0.016, 0.05);
        const rawBass = audio ? (audio.bass || 0) : 0;
        const rawTreble = audio ? (audio.treble || audio.high || 0) : 0;
        const rawKick = audio ? (audio.isBeat ? 1.0 : Math.max(0, rawBass - 0.55) * 1.6) : 0;

        smoothBass += (rawBass - smoothBass) * Math.min(1, dt * 8.0);
        smoothTreble += (rawTreble - smoothTreble) * Math.min(1, dt * 10.0);
        sparkleEnv = Math.max(sparkleEnv * Math.pow(0.08, dt), Math.min(1.0, rawTreble * 1.15 + rawKick * 0.75));
        simTime += dt * (1.0 + smoothBass * 0.55);

        bgMat.uniforms.uTime.value = elapsedTime;
        bgMat.uniforms.uBass.value = smoothBass;
        bgMat.uniforms.uTreble.value = smoothTreble;

        // Animate moonbeam sweep & glow
        for (let i = 0; i < beamMeshes.length; i++) {
            const bm = beamMeshes[i];
            const mat = beamMats[i];
            bm.rotation.z = -0.22 + i * 0.11 + Math.sin(elapsedTime * 0.35 + i * 1.2) * 0.09;
            mat.uniforms.uTime.value = elapsedTime;
            mat.uniforms.uIntensity.value = 0.12 + smoothBass * 0.14 + sparkleEnv * 0.06;
        }

        // Update GPU snowfall uniforms
        snowMat.uniforms.uTime.value = simTime;
        snowMat.uniforms.uWind.value = 0.35 + smoothBass * 1.25;
        snowMat.uniforms.uBass.value = smoothBass;
        snowMat.uniforms.uTreble.value = smoothTreble;
        snowMat.uniforms.uSparkle.value = sparkleEnv;

        // Update 52 tumbling 3D hero crystal snowflakes
        heroMat.uniforms.uTime.value = elapsedTime;
        heroMat.uniforms.uBass.value = smoothBass;
        heroMat.uniforms.uSparkle.value = sparkleEnv;

        const windDrift = Math.sin(elapsedTime * 0.42) * (0.45 + smoothBass * 1.1);
        for (let i = 0; i < HERO_COUNT; i++) {
            const f = heroState[i];
            f.y -= f.fallSpeed * dt * (1.0 + smoothBass * 0.65);
            if (f.y < -13.5) {
                f.y = 13.5;
                f.x = (Math.sin(i * 19.3 + elapsedTime) * 0.5) * 34;
            }
            const xPos = f.x + Math.sin(elapsedTime * f.swayFreq + f.phase) * f.swayAmp + windDrift;
            f.rotX += f.spinX * dt * (1.0 + sparkleEnv * 0.9);
            f.rotY += f.spinY * dt * (1.0 + sparkleEnv * 0.9);
            f.rotZ += f.spinZ * dt;

            const s = f.scale * (1.0 + smoothBass * 0.16 + sparkleEnv * 0.10);
            dummy.position.set(xPos, f.y, f.z);
            dummy.rotation.set(f.rotX, f.rotY, f.rotZ);
            dummy.scale.set(s, s, s);
            dummy.updateMatrix();
            heroMesh.setMatrixAt(i, dummy.matrix);
        }
        heroMesh.instanceMatrix.needsUpdate = true;
    }

    function reset() {
        simTime = 0;
        smoothBass = 0;
        smoothTreble = 0;
        sparkleEnv = 0;
    }

    const HUE_PALETTE = ['#b8ecff', '#5cc8ff', '#e8f8ff', '#7aaeff', '#38bdf8', '#d6f4ff'];
    function getHueColor(time, bpm = 120) {
        const bps = Math.max(0.5, (bpm || 120) / 60);
        const idx = Math.floor((time * bps * 0.5) % HUE_PALETTE.length);
        return HUE_PALETTE[idx] || '#b8ecff';
    }

    function dispose() {
        atlasTex.dispose();
        bgGeoDispose(bgMesh);
        heroGeo.dispose();
        heroMat.dispose();
        snowGeo.dispose();
        snowMat.dispose();
        for (const m of beamMeshes) { m.geometry.dispose(); m.material.dispose(); }
    }

    function bgGeoDispose(mesh) {
        mesh.geometry.dispose();
        mesh.material.dispose();
    }

    return { group, update, reset, getHueColor, dispose };
}
