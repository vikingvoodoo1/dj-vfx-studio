// =============================================================================
// SNOWBELT DRIFT (FX 44 / SCENE 45)
// 3D Forward-Travelling Snowfall Belt (Midnight Headlights Through Snow!):
//   - Replaces Midnight Blizzard with a mesmerizing forward-travelling snow
//     belt effect (like travelling through a dense winter snowfall field at
//     night — purely wintry snow & atmospheric winter mist, NOT a space scene!).
//   - True Clip-Space Full-Screen Deep Winter Night Mist Backdrop with soft
//     cold distance fog ahead at the vanishing point.
//   - Pre-baked 1024x1024 4-variant ALL-SNOWFLAKE crystalline atlas (zero round
//     space dots — every rushing flake is an authentic spinning snowflake!).
//   - 3,400 GPU Vertex-Shader 3D Snowflakes flying smoothly toward and past the
//     camera in deep Z-perspective, gently banking and swirling with bass & BPM!
// =============================================================================

import * as THREE from 'three';

function createSnowbeltFlakeAtlas() {
    const size = 1024;
    const cell = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    const drawArm = (len, v) => {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -len);
        ctx.stroke();

        if (v === 0) {
            const tiers = [0.26, 0.48, 0.68, 0.85];
            for (let i = 0; i < tiers.length; i++) {
                const y = -len * tiers[i];
                const bl = len * (0.38 - i * 0.07);
                ctx.lineWidth = Math.max(2.6, 6.2 - i * 0.8);
                ctx.beginPath();
                ctx.moveTo(0, y); ctx.lineTo(-bl * 0.85, y - bl * 0.52);
                ctx.moveTo(0, y); ctx.lineTo(bl * 0.85, y - bl * 0.52);
                ctx.stroke();
            }
        } else if (v === 1) {
            ctx.lineWidth = 5.2;
            const y1 = -len * 0.36;
            const y2 = -len * 0.68;
            ctx.beginPath();
            ctx.moveTo(0, y1); ctx.lineTo(-len * 0.28, y1 - len * 0.18);
            ctx.moveTo(0, y1); ctx.lineTo(len * 0.28, y1 - len * 0.18);
            ctx.moveTo(0, y2); ctx.lineTo(-len * 0.18, y2 - len * 0.14);
            ctx.moveTo(0, y2); ctx.lineTo(len * 0.18, y2 - len * 0.14);
            ctx.stroke();
        } else if (v === 2) {
            ctx.lineWidth = 4.6;
            ctx.beginPath();
            ctx.moveTo(0, -len * 0.22);
            ctx.lineTo(-len * 0.18, -len * 0.56);
            ctx.lineTo(0, -len * 0.92);
            ctx.lineTo(len * 0.18, -len * 0.56);
            ctx.closePath();
            ctx.stroke();
        } else {
            // Crisp fine winter crystal star
            ctx.lineWidth = 5.8;
            const y1 = -len * 0.48;
            ctx.beginPath();
            ctx.moveTo(0, y1); ctx.lineTo(-len * 0.24, y1 - len * 0.22);
            ctx.moveTo(0, y1); ctx.lineTo(len * 0.24, y1 - len * 0.22);
            ctx.stroke();
        }
    };

    for (let v = 0; v < 4; v++) {
        const cx = (v % 2) * cell + cell * 0.5;
        const cy = Math.floor(v / 2) * cell + cell * 0.5;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.strokeStyle = 'rgba(242, 252, 255, 0.98)';
        ctx.fillStyle = 'rgba(215, 242, 255, 0.35)';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 6.2;

        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            const r = 34;
            if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        for (let k = 0; k < 6; k++) {
            ctx.save();
            ctx.rotate((k / 6) * Math.PI * 2);
            drawArm(196, v);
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

// Deep Midnight Winter Mist Backdrop (atmospheric cold fog ahead — NOT space!)
const WinterNightFogShader = {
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
        uniform float uPulse;
        uniform float uAspect;
        varying vec2 vUv;

        void main() {
            vec2 p = vec2((vUv.x - 0.5) * uAspect, vUv.y - 0.5);
            float r = length(p);

            // Deep cold winter-night indigo outer edges fading into misty alpine twilight ahead
            vec3 nightOuter = vec3(0.010, 0.022, 0.052);
            vec3 mistMid    = vec3(0.028, 0.072, 0.145);
            vec3 fogCenter  = vec3(0.085, 0.195, 0.325);

            float fogK2 = r * r * 3.8;
            float centerFog = 1.0 / (1.0 + fogK2 + 0.42 * fogK2 * fogK2);

            // Subtle drifting snow-mist veil rolling past in the cold distance
            float drift = 0.5 + 0.5 * sin(p.x * 4.5 + uTime * 0.32 + sin(p.y * 5.2 - uTime * 0.25));
            vec3 col = mix(nightOuter, mistMid, smoothstep(1.15, 0.18, r));
            col = mix(col, fogCenter, centerFog * (0.65 + uBass * 0.28 + uPulse * 0.15));
            col += vec3(0.14, 0.34, 0.54) * drift * centerFog * (0.28 + uBass * 0.22);

            gl_FragColor = vec4(col, 1.0);
        }
    `
};

// 3,400 GPU Vertex-Shader 3D Snowflakes flying smoothly toward & past the viewer!
const SnowbeltTravelShader = {
    vertexShader: `
        attribute vec3 aSeed;
        attribute float aVariant;
        uniform float uTime;
        uniform float uSpeed;
        uniform float uBass;
        uniform float uDriftX;
        uniform float uDriftY;
        varying float vVariant;
        varying float vRot;
        varying float vAlpha;
        varying float vDepth;

        void main() {
            // Smooth forward travel cycle from deep foggy distance (z = -95) right past camera (z = +15)
            float zCycle = fract(aSeed.z + uTime * (0.14 + aSeed.y * 0.08) * uSpeed);
            float z = mix(-96.0, 15.2, zCycle);

            // Gentle organic snow-belt air currents + soft winding curve as you travel forward
            float distFactor = 1.0 - zCycle;
            float curveX = sin(zCycle * 4.5 + uTime * 0.35) * 4.8 * distFactor + uDriftX * distFactor * 10.0;
            float curveY = cos(zCycle * 3.8 - uTime * 0.28) * 2.8 * distFactor + uDriftY * distFactor * 6.0;

            // Natural slow downward snow gravity drift mixed into forward travel
            float fallDrift = -zCycle * 4.5 + sin(uTime * 0.9 + aSeed.x * 20.0) * 1.4;

            vec3 pos = vec3(
                position.x + curveX,
                position.y + curveY + fallDrift,
                z
            );
            vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
            gl_Position = projectionMatrix * mvPos;

            // Crisp perspective growth as snowflakes fly smoothly from distance right past your eyes!
            float baseSize = 11.5 + aSeed.x * 16.5;
            gl_PointSize = clamp(baseSize * (20.0 / max(1.6, -mvPos.z)) * (1.0 + uBass * 0.16), 2.5, 58.0);

            vVariant = aVariant;
            vRot = uTime * (0.65 + aSeed.y * 1.4) * (aSeed.x > 0.5 ? 1.0 : -1.0) + aSeed.z * 6.2831;

            // Fade smoothly out of distant cold mist and gently fade right before clipping lens
            float farFade = smoothstep(0.0, 0.22, zCycle);
            float nearFade = 1.0 - smoothstep(0.92, 1.0, zCycle);
            vAlpha = farFade * nearFade * (0.48 + 0.50 * zCycle);
            vDepth = zCycle;
        }
    `,
    fragmentShader: `
        uniform sampler2D uAtlas;
        uniform float uSparkle;
        varying float vVariant;
        varying float vRot;
        varying float vAlpha;
        varying float vDepth;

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
            if (tex.a < 0.05) discard;

            // Cool icy blue-white in distance warming to bright snow-white as flakes rush past headlights
            vec3 farCol = vec3(0.54, 0.82, 1.0);
            vec3 nearCol = vec3(0.96, 0.99, 1.0);
            vec3 col = mix(farCol, nearCol, smoothstep(0.25, 0.88, vDepth)) * (1.02 + uSparkle * 0.35);

            gl_FragColor = vec4(col, tex.a * vAlpha);
        }
    `
};

export function createWinterBlizzardVortexScene(rootGroup, { camera } = {}) {
    const group = new THREE.Group();
    rootGroup.add(group);

    const atlasTex = createSnowbeltFlakeAtlas();

    // 1. Full-Screen Deep Midnight Winter Fog Backdrop
    const bgMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uBass: { value: 0 },
            uPulse: { value: 0 },
            uAspect: { value: (camera && camera.aspect) ? camera.aspect : 1.77 }
        },
        vertexShader: WinterNightFogShader.vertexShader,
        fragmentShader: WinterNightFogShader.fragmentShader,
        depthWrite: false,
        depthTest: false
    });
    const bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat);
    bgMesh.frustumCulled = false;
    bgMesh.renderOrder = -100;
    group.add(bgMesh);

    // 2. 3,400 Forward-Travelling 3D Snowflakes arranged in a deep panoramic belt
    const FLAKE_COUNT = 3400;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(FLAKE_COUNT * 3);
    const seed = new Float32Array(FLAKE_COUNT * 3);
    const variant = new Float32Array(FLAKE_COUNT);

    for (let i = 0; i < FLAKE_COUNT; i++) {
        // Cylindrical belt distribution with subtle open flight corridor right down center
        const ang = Math.random() * Math.PI * 2;
        const radial = 1.4 + Math.pow(Math.random(), 0.72) * 38.0;
        pos[i * 3] = Math.cos(ang) * radial * 1.45;
        pos[i * 3 + 1] = Math.sin(ang) * radial * 0.92 + 2.0;
        pos[i * 3 + 2] = 0;

        seed[i * 3] = Math.random();
        seed[i * 3 + 1] = Math.random();
        seed[i * 3 + 2] = Math.random();
        variant[i] = i % 4;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));
    geo.setAttribute('aVariant', new THREE.BufferAttribute(variant, 1));

    const snowMat = new THREE.ShaderMaterial({
        uniforms: {
            uAtlas: { value: atlasTex },
            uTime: { value: 0 },
            uSpeed: { value: 1.0 },
            uBass: { value: 0 },
            uDriftX: { value: 0 },
            uDriftY: { value: 0 },
            uSparkle: { value: 0 }
        },
        vertexShader: SnowbeltTravelShader.vertexShader,
        fragmentShader: SnowbeltTravelShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const snowPoints = new THREE.Points(geo, snowMat);
    snowPoints.frustumCulled = false;
    snowPoints.renderOrder = 6;
    group.add(snowPoints);

    let smoothBass = 0;
    let pulseEnv = 0;
    let simTime = 0;

    function update(delta, elapsedTime, audio, bpm = 124) {
        const dt = Math.min(delta || 0.016, 0.05);
        const rawBass = audio ? (audio.bass || 0) : 0;
        const rawTreble = audio ? (audio.treble || audio.high || 0) : 0;
        const isBeat = audio ? !!audio.isBeat : false;

        smoothBass += (rawBass - smoothBass) * Math.min(1, dt * 8.0);
        pulseEnv = Math.max(pulseEnv * Math.pow(0.06, dt), isBeat ? 0.95 : Math.min(1.0, rawTreble * 0.9 + Math.max(0, rawBass - 0.55) * 1.3));

        const bpmFactor = Math.max(0.75, Math.min(1.5, (bpm || 124) / 124));
        simTime += dt * bpmFactor * (1.0 + smoothBass * 0.85);

        bgMat.uniforms.uTime.value = simTime;
        bgMat.uniforms.uBass.value = smoothBass;
        bgMat.uniforms.uPulse.value = pulseEnv;
        if (camera && camera.aspect) bgMat.uniforms.uAspect.value = camera.aspect;

        snowMat.uniforms.uTime.value = simTime;
        snowMat.uniforms.uSpeed.value = 1.0 + smoothBass * 0.65;
        snowMat.uniforms.uBass.value = smoothBass;
        snowMat.uniforms.uDriftX.value = Math.sin(elapsedTime * 0.24) * 0.85;
        snowMat.uniforms.uDriftY.value = Math.cos(elapsedTime * 0.19) * 0.45;
        snowMat.uniforms.uSparkle.value = pulseEnv;
    }

    function reset() {
        simTime = 0;
        smoothBass = 0;
        pulseEnv = 0;
    }

    const HUE_PALETTE = ['#bae6fd', '#38bdf8', '#f0f9ff', '#7dd3fc', '#60a5fa', '#e0f2fe'];
    function getHueColor(time, bpm = 124) {
        const bps = Math.max(0.5, (bpm || 124) / 60);
        const idx = Math.floor((time * bps * 0.5) % HUE_PALETTE.length);
        return HUE_PALETTE[idx] || '#bae6fd';
    }

    function dispose() {
        atlasTex.dispose();
        bgMesh.geometry.dispose();
        bgMat.dispose();
        geo.dispose();
        snowMat.dispose();
    }

    return { group, update, reset, getHueColor, dispose };
}
