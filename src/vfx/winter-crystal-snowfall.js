// =============================================================================
// CRYSTAL SNOWFALL (FX 40 / SCENE 41)
// Full-Screen Cinematic 60 FPS WebGL/Metal Winter Scene:
//   - True Clip-Space NDC Full-Screen Arctic Twilight Sky & Atmospheric Mist
//     (100% edge-to-edge on every aspect ratio — zero centered box!).
//   - Pre-baked 1024x1024 4-variant high-resolution realistic dendritic snowflake
//     & soft depth-of-field bokeh ice crystal atlas (init-only, zero runtime uploads).
//   - 72 tumbling 3D glowing crystal snowflakes spanning full ultrawide viewport
//     (single InstancedMesh) with Fresnel specular glint & chromatic ice shimmer.
//   - 2,000 multi-depth GPU vertex-shader snowflakes (foreground bokeh, crisp
//     mid-field dendritic flakes, dense distant winter powder) with wind gusts.
//   - 6 wide soft volumetric moonbeam curtains spanning full ultrawide screen.
// =============================================================================

import * as THREE from 'three';

function createSnowflakeAtlasTexture() {
    const size = 1024;
    const cell = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    const drawDetailedBranch = (len, variant) => {
        // Main crystalline spine
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -len);
        ctx.stroke();

        if (variant === 0) {
            // Classic intricate stellar fern dendrite with secondary sub-needles
            const tiers = [0.24, 0.42, 0.60, 0.78, 0.90];
            for (let i = 0; i < tiers.length; i++) {
                const y = -len * tiers[i];
                const bl = len * (0.38 - i * 0.062);
                ctx.lineWidth = Math.max(2.2, 6.2 - i * 0.8);
                ctx.beginPath();
                ctx.moveTo(0, y);
                ctx.lineTo(-bl * 0.866, y - bl * 0.5);
                ctx.moveTo(0, y);
                ctx.lineTo(bl * 0.866, y - bl * 0.5);
                ctx.stroke();
                // Fine sub-twigs on main branches
                if (i === 1 || i === 2) {
                    const sub = bl * 0.42;
                    ctx.lineWidth = 2.0;
                    ctx.beginPath();
                    ctx.moveTo(-bl * 0.45, y - bl * 0.26);
                    ctx.lineTo(-bl * 0.45, y - bl * 0.26 - sub * 0.75);
                    ctx.moveTo(bl * 0.45, y - bl * 0.26);
                    ctx.lineTo(bl * 0.45, y - bl * 0.26 - sub * 0.75);
                    ctx.stroke();
                }
            }
        } else if (variant === 1) {
            // Faceted sectored ice plate with crystalline ribs
            ctx.lineWidth = 4.6;
            const y1 = -len * 0.34;
            const y2 = -len * 0.64;
            const y3 = -len * 0.84;
            ctx.beginPath();
            ctx.moveTo(0, y1); ctx.lineTo(-len * 0.24, y1 - len * 0.16);
            ctx.moveTo(0, y1); ctx.lineTo(len * 0.24, y1 - len * 0.16);
            ctx.moveTo(0, y2); ctx.lineTo(-len * 0.20, y2 - len * 0.15);
            ctx.moveTo(0, y2); ctx.lineTo(len * 0.20, y2 - len * 0.15);
            ctx.moveTo(0, y3); ctx.lineTo(-len * 0.10, y3 - len * 0.09);
            ctx.moveTo(0, y3); ctx.lineTo(len * 0.10, y3 - len * 0.09);
            ctx.stroke();
            // Hexagonal tip jewel
            ctx.beginPath();
            ctx.moveTo(0, -len * 0.74);
            ctx.lineTo(-len * 0.09, -len * 0.88);
            ctx.lineTo(0, -len * 1.0);
            ctx.lineTo(len * 0.09, -len * 0.88);
            ctx.closePath();
            ctx.fill();
        } else if (variant === 2) {
            // Delicate diamond filigree ice star
            ctx.lineWidth = 4.2;
            const mid = -len * 0.54;
            ctx.beginPath();
            ctx.moveTo(0, -len * 0.22);
            ctx.lineTo(-len * 0.17, mid);
            ctx.lineTo(0, -len * 0.88);
            ctx.lineTo(len * 0.17, mid);
            ctx.closePath();
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(-len * 0.26, -len * 0.42);
            ctx.lineTo(len * 0.26, -len * 0.42);
            ctx.stroke();
        }
    };

    for (let v = 0; v < 4; v++) {
        const cx = (v % 2) * cell + cell * 0.5;
        const cy = Math.floor(v / 2) * cell + cell * 0.5;

        if (v === 3) {
            // Quadrant 3: Soft photographic foreground lens-bokeh snow orb
            const bokeh = ctx.createRadialGradient(cx, cy, 8, cx, cy, 210);
            bokeh.addColorStop(0.0, 'rgba(255, 255, 255, 0.88)');
            bokeh.addColorStop(0.38, 'rgba(220, 244, 255, 0.62)');
            bokeh.addColorStop(0.76, 'rgba(168, 224, 255, 0.28)');
            bokeh.addColorStop(0.92, 'rgba(205, 242, 255, 0.14)');
            bokeh.addColorStop(1.0, 'rgba(150, 210, 255, 0.0)');
            ctx.fillStyle = bokeh;
            ctx.beginPath();
            ctx.arc(cx, cy, 210, 0, Math.PI * 2);
            ctx.fill();
            continue;
        }

        // Soft crystalline refractive aura behind snowflake
        const glow = ctx.createRadialGradient(cx, cy, 6, cx, cy, 210);
        glow.addColorStop(0.0, 'rgba(235, 250, 255, 0.78)');
        glow.addColorStop(0.24, 'rgba(165, 228, 255, 0.30)');
        glow.addColorStop(0.62, 'rgba(110, 195, 255, 0.07)');
        glow.addColorStop(1.0, 'rgba(110, 195, 255, 0.0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy, 210, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(cx, cy);
        ctx.strokeStyle = 'rgba(244, 252, 255, 0.96)';
        ctx.fillStyle = 'rgba(235, 250, 255, 0.92)';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 6.0;

        // Inner faceted hexagonal core plate
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            const r = 44;
            if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fillStyle = 'rgba(205, 240, 255, 0.35)';
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(245, 253, 255, 0.95)';
        for (let k = 0; k < 6; k++) {
            ctx.save();
            ctx.rotate((k / 6) * Math.PI * 2);
            drawDetailedBranch(195, v);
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

// TRUE CLIP-SPACE FULL-SCREEN BACKDROP (100% edge-to-edge on EVERY aspect ratio!)
const FullScreenTwilightShader = {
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
        uniform float uTreble;
        uniform float uAspect;
        varying vec2 vUv;

        void main() {
            vec3 zenith  = vec3(0.010, 0.022, 0.062);
            vec3 midSky  = vec3(0.024, 0.064, 0.145);
            vec3 horizon = vec3(0.052, 0.125, 0.228);

            vec3 col = mix(horizon, midSky, smoothstep(0.0, 0.48, vUv.y));
            col = mix(col, zenith, smoothstep(0.42, 0.98, vUv.y));

            // Aspect-corrected soft moonlit zenith scattering
            vec2 dMoon = vUv - vec2(0.5, 0.88);
            dMoon.x *= uAspect;
            float mK2 = dot(dMoon, dMoon) * 4.8;
            float moonGlow = 1.0 / (1.0 + mK2 + 0.42 * mK2 * mK2);
            col += vec3(0.28, 0.62, 0.96) * moonGlow * (0.34 + uBass * 0.22);

            // Layered cold winter atmospheric haze gliding smoothly across full screen
            float w1 = 0.5 + 0.5 * sin(vUv.x * 5.2 + uTime * 0.20 + sin(vUv.y * 6.5 - uTime * 0.14));
            float w2 = 0.5 + 0.5 * cos(vUv.x * 8.4 - uTime * 0.16 + vUv.y * 4.2);
            float mistBand = (1.0 - smoothstep(0.0, 0.52, vUv.y)) * (w1 * 0.65 + w2 * 0.35);
            col += vec3(0.14, 0.34, 0.56) * mistBand * (0.32 + uBass * 0.18 + uTreble * 0.10);

            // Subtle crisp ambient vignette at extreme screen corners for cinema depth
            vec2 vigP = (vUv - 0.5) * vec2(1.1, 1.0);
            float vig = 1.0 - smoothstep(0.45, 1.05, dot(vigP, vigP));
            col *= (0.72 + 0.28 * vig);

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
            float k2 = (across * 2.3) * (across * 2.3);
            float beam = 1.0 / (1.0 + k2 + 0.42 * k2 * k2);
            float vertical = smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.68, 1.0, vUv.y));
            float shimmer = 0.78 + 0.22 * sin(vUv.y * 10.0 - uTime * 1.1 + uSeed * 7.0);

            float alpha = beam * vertical * shimmer * uIntensity;
            if (alpha < 0.008) discard;
            vec3 col = mix(vec3(0.32, 0.74, 1.0), vec3(0.90, 0.97, 1.0), beam * 0.55);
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
        varying float vRim;
        varying float vDepthFade;
        uniform float uTime;
        uniform float uSparkle;

        void main() {
            float qx = mod(aVariant, 2.0) * 0.5;
            float qy = floor(aVariant * 0.5) * 0.5;
            vUv = uv * 0.5 + vec2(qx, qy);

            vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
            vec3 normalW = normalize(mat3(modelMatrix * instanceMatrix) * normal);
            vec3 viewDir = normalize(cameraPosition - worldPos.xyz);

            float ndotv = abs(dot(normalW, viewDir));
            // Real ice crystal catches bright grazing specular reflection as it tumbles
            vec3 L = normalize(vec3(0.15, 0.85, 0.5));
            float spec = pow(abs(dot(normalW, normalize(L + viewDir))), 14.0);
            float twinkle = 0.55 + 0.45 * sin(uTime * 3.8 + aPhase * 14.0);
            vGlint = (0.45 + 0.55 * ndotv + spec * 1.15) * (0.78 + uSparkle * twinkle * 0.95);
            vRim = pow(1.0 - ndotv, 1.8);
            vDepthFade = smoothstep(-28.0, 2.0, worldPos.z);

            gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
    `,
    fragmentShader: `
        uniform sampler2D uAtlas;
        uniform float uBass;
        varying vec2 vUv;
        varying float vGlint;
        varying float vRim;
        varying float vDepthFade;

        void main() {
            vec4 tex = texture2D(uAtlas, vUv);
            if (tex.a < 0.015) discard;
            vec3 iceBlue = vec3(0.56, 0.88, 1.0);
            vec3 prismViolet = vec3(0.78, 0.86, 1.0);
            vec3 baseTint = mix(iceBlue, prismViolet, vRim * 0.65);
            vec3 col = mix(baseTint, vec3(1.0, 1.0, 1.0), tex.r * 0.72) * (0.95 + vGlint * 0.62 + uBass * 0.22);
            float alpha = tex.a * (0.36 + 0.64 * vDepthFade);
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
            float speed = 0.042 + aSeed.y * 0.088;
            float yCycle = fract(aSeed.x - uTime * speed);
            float y = mix(-24.0, 26.0, yCycle);

            float sway = sin(uTime * (0.55 + aSeed.z * 0.85) + aSeed.x * 18.0) * (1.8 + uWind * 2.4);
            float x = position.x + sway + sin(y * 0.22 + uTime * 0.42) * 1.3;
            float z = position.z + cos(uTime * 0.40 + aSeed.y * 14.0) * 0.9;

            vec4 mvPos = modelViewMatrix * vec4(x, y, z, 1.0);
            gl_Position = projectionMatrix * mvPos;

            float pulse = 1.0 + uBass * 0.22 + uTreble * 0.14;
            gl_PointSize = clamp(aScale * pulse * (22.0 / max(3.0, -mvPos.z)), 2.2, 48.0);

            vVariant = aVariant;
            vRot = uTime * (0.35 + aSeed.z * 1.0) + aSeed.x * 6.2831;
            float edgeFade = smoothstep(0.0, 0.10, yCycle) * (1.0 - smoothstep(0.88, 1.0, yCycle));
            float zFade = smoothstep(-26.0, 4.0, z);
            vAlpha = edgeFade * (0.28 + 0.66 * zFade);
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

            vec3 col = mix(vec3(0.66, 0.90, 1.0), vec3(1.0, 1.0, 1.0), tex.r) * (1.0 + uSparkle * 0.42);
            gl_FragColor = vec4(col, tex.a * vAlpha);
        }
    `
};

export function createWinterCrystalSnowfallScene(rootGroup, { camera } = {}) {
    const group = new THREE.Group();
    rootGroup.add(group);

    const atlasTex = createSnowflakeAtlasTexture();

    // 1. True Full-Screen Clip-Space Arctic Twilight Sky (zero centered box!)
    const bgMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uBass: { value: 0 },
            uTreble: { value: 0 },
            uAspect: { value: (camera && camera.aspect) ? camera.aspect : 1.77 }
        },
        vertexShader: FullScreenTwilightShader.vertexShader,
        fragmentShader: FullScreenTwilightShader.fragmentShader,
        depthWrite: false,
        depthTest: false
    });
    const bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat);
    bgMesh.frustumCulled = false;
    bgMesh.renderOrder = -100;
    group.add(bgMesh);

    // 2. 6 Wide Volumetric Cold Moonbeams spanning full ultrawide width
    const beamMats = [];
    const beamMeshes = [];
    for (let i = 0; i < 6; i++) {
        const bMat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uIntensity: { value: 0.12 },
                uSeed: { value: i * 1.41 }
            },
            vertexShader: MoonbeamShader.vertexShader,
            fragmentShader: MoonbeamShader.fragmentShader,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide
        });
        const bMesh = new THREE.Mesh(new THREE.PlaneGeometry(18, 60), bMat);
        bMesh.position.set((i - 2.5) * 15.5, 4.0, -18 - (i % 2) * 5);
        bMesh.rotation.z = -0.24 + i * 0.10;
        bMesh.renderOrder = 2;
        group.add(bMesh);
        beamMats.push(bMat);
        beamMeshes.push(bMesh);
    }

    // 3. 72 Tumbling 3D Hero Crystal Snowflakes spanning full ultrawide screen
    const HERO_COUNT = 72;
    const heroGeo = new THREE.PlaneGeometry(2.35, 2.35);
    const heroVariants = new Float32Array(HERO_COUNT);
    const heroPhases = new Float32Array(HERO_COUNT);
    const heroState = [];

    for (let i = 0; i < HERO_COUNT; i++) {
        heroVariants[i] = i % 3; // Intricate dendritic crystal variants 0, 1, 2
        heroPhases[i] = Math.random() * Math.PI * 2;
        heroState.push({
            x: (Math.random() - 0.5) * 86,
            y: (Math.random() - 0.5) * 44,
            z: -22 + Math.random() * 28,
            fallSpeed: 0.85 + Math.random() * 1.65,
            swayAmp: 1.1 + Math.random() * 2.2,
            swayFreq: 0.32 + Math.random() * 0.50,
            rotX: Math.random() * Math.PI * 2,
            rotY: Math.random() * Math.PI * 2,
            rotZ: Math.random() * Math.PI * 2,
            spinX: (Math.random() - 0.5) * 0.78,
            spinY: (Math.random() - 0.5) * 1.05,
            spinZ: (Math.random() - 0.5) * 0.65,
            scale: 0.55 + Math.random() * 1.25,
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

    // 4. 2,000 GPU Vertex-Shader Multi-Depth Snowflakes spanning full ultrawide viewport
    const SNOW_COUNT = 2000;
    const snowGeo = new THREE.BufferGeometry();
    const snowPos = new Float32Array(SNOW_COUNT * 3);
    const snowSeed = new Float32Array(SNOW_COUNT * 3);
    const snowScale = new Float32Array(SNOW_COUNT);
    const snowVariant = new Float32Array(SNOW_COUNT);

    for (let i = 0; i < SNOW_COUNT; i++) {
        snowPos[i * 3] = (Math.random() - 0.5) * 112;
        snowPos[i * 3 + 1] = 0;
        snowPos[i * 3 + 2] = -24 + Math.random() * 34;

        snowSeed[i * 3] = Math.random();
        snowSeed[i * 3 + 1] = Math.random();
        snowSeed[i * 3 + 2] = Math.random();

        const isBokeh = i < 240;
        snowScale[i] = isBokeh ? (15.0 + Math.random() * 18.0) : (4.2 + Math.random() * 10.5);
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
        if (camera && camera.aspect) bgMat.uniforms.uAspect.value = camera.aspect;

        for (let i = 0; i < beamMeshes.length; i++) {
            const bm = beamMeshes[i];
            const mat = beamMats[i];
            bm.rotation.z = -0.24 + i * 0.10 + Math.sin(elapsedTime * 0.30 + i * 1.2) * 0.08;
            mat.uniforms.uTime.value = elapsedTime;
            mat.uniforms.uIntensity.value = 0.09 + smoothBass * 0.11 + sparkleEnv * 0.05;
        }

        snowMat.uniforms.uTime.value = simTime;
        snowMat.uniforms.uWind.value = 0.35 + smoothBass * 1.25;
        snowMat.uniforms.uBass.value = smoothBass;
        snowMat.uniforms.uTreble.value = smoothTreble;
        snowMat.uniforms.uSparkle.value = sparkleEnv;

        heroMat.uniforms.uTime.value = elapsedTime;
        heroMat.uniforms.uBass.value = smoothBass;
        heroMat.uniforms.uSparkle.value = sparkleEnv;

        const windDrift = Math.sin(elapsedTime * 0.38) * (0.65 + smoothBass * 1.4);
        for (let i = 0; i < HERO_COUNT; i++) {
            const f = heroState[i];
            f.y -= f.fallSpeed * dt * (1.0 + smoothBass * 0.65);
            if (f.y < -23.0) {
                f.y = 23.0;
                f.x = (Math.sin(i * 19.3 + elapsedTime) * 0.5) * 86;
            }
            const xPos = f.x + Math.sin(elapsedTime * f.swayFreq + f.phase) * f.swayAmp + windDrift;
            f.rotX += f.spinX * dt * (1.0 + sparkleEnv * 0.85);
            f.rotY += f.spinY * dt * (1.0 + sparkleEnv * 0.85);
            f.rotZ += f.spinZ * dt;

            const s = f.scale * (1.0 + smoothBass * 0.14 + sparkleEnv * 0.09);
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
        bgMesh.geometry.dispose();
        bgMat.dispose();
        heroGeo.dispose();
        heroMat.dispose();
        snowGeo.dispose();
        snowMat.dispose();
        for (const m of beamMeshes) { m.geometry.dispose(); m.material.dispose(); }
    }

    return { group, update, reset, getHueColor, dispose };
}
