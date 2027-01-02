// =============================================================================
// MOONLIT FROZEN LAKE (FX 45 / SCENE 46)
// Full-Screen Photorealistic 60 FPS WebGL/Metal Nordic Winter Nightscape:
//   - Unified Clip-Space Full-Screen Nordic Sky + Perspective-Correct Glassy
//     Black-Ice Frozen Lake Shader (100% edge-to-edge on EVERY aspect ratio —
//     ZERO boxiness on the sides!):
//     * Deep midnight Arctic sky with atmospheric moon-corona & 22-deg ice halo
//     * Seamless dark reflective black-ice frozen lake mirroring the silver moon,
//       starlight, realistic subsurface pressure cracks, wind-swept snow drifts,
//       and luminous concentric audio-reactive ice-resonance ripples!
//   - Pre-baked 512x512 Detailed Silver Winter Moon disc (lunar maria & craters).
//   - Pre-baked 1024x512 4-Variant Photorealistic Snow-Laden Nordic Pine Tree
//     Atlas (feathery layered evergreen boughs, irregular snowy crowns & silver
//     moonlight rim highlights — NOT primitive cones!) instanced along both left
//     & right shorelines + subtle mirrored tree reflections in the black ice!
//   - 1,100 Crisp GPU Winter Stars + 900 Gentle Lakeside Snowflakes + Low Ice Fog.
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
    const r = size * 0.40;

    // Soft atmospheric lunar corona
    const outerGlow = ctx.createRadialGradient(cx, cy, r * 0.85, cx, cy, size * 0.5);
    outerGlow.addColorStop(0.0, 'rgba(225, 244, 255, 0.58)');
    outerGlow.addColorStop(0.45, 'rgba(145, 205, 255, 0.18)');
    outerGlow.addColorStop(1.0, 'rgba(120, 185, 255, 0.0)');
    ctx.fillStyle = outerGlow;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.5, 0, Math.PI * 2);
    ctx.fill();

    // Moon disc
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();

    const discGrad = ctx.createRadialGradient(cx - r * 0.22, cy - r * 0.22, r * 0.08, cx, cy, r * 1.15);
    discGrad.addColorStop(0.0, '#ffffff');
    discGrad.addColorStop(0.55, '#e6f2ff');
    discGrad.addColorStop(0.86, '#bad5ee');
    discGrad.addColorStop(1.0, '#80a6cc');
    ctx.fillStyle = discGrad;
    ctx.fillRect(0, 0, size, size);

    // Realistic lunar maria shading
    const maria = [
        { x: -0.24, y: -0.18, rx: 0.28, ry: 0.22, a: 0.16 },
        { x: 0.15, y: -0.25, rx: 0.22, ry: 0.17, a: 0.13 },
        { x: 0.24, y: 0.09, rx: 0.26, ry: 0.22, a: 0.15 },
        { x: -0.16, y: 0.24, rx: 0.30, ry: 0.19, a: 0.12 },
        { x: -0.36, y: 0.06, rx: 0.18, ry: 0.16, a: 0.12 },
        { x: 0.03, y: -0.04, rx: 0.19, ry: 0.16, a: 0.10 }
    ];
    for (let i = 0; i < maria.length; i++) {
        const m = maria[i];
        ctx.fillStyle = `rgba(88, 118, 152, ${m.a})`;
        ctx.beginPath();
        ctx.ellipse(cx + m.x * r, cy + m.y * r, m.rx * r, m.ry * r, i * 0.45, 0, Math.PI * 2);
        ctx.fill();
    }

    // Subtle crater details & Tycho rays
    for (let i = 0; i < 24; i++) {
        const ang = i * 2.3999;
        const dist = (0.12 + ((i * 37) % 100) / 140) * r;
        const cr = 4 + (i % 6) * 3.2;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 1.2;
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

// Pre-bake 4 Photorealistic Snow-Laden Nordic Spruce/Pine Tree Silhouettes (init-only!)
function createRealisticPineAtlasTexture() {
    const w = 1024;
    const h = 512;
    const cellW = 256;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    for (let v = 0; v < 4; v++) {
        const cx = v * cellW + cellW * 0.5;
        const baseY = h - 18;
        const topY = 26 + (v % 2) * 18;
        const treeH = baseY - topY;

        // Deterministic PRNG per variant
        let seed = 1337 + v * 997;
        const rand = () => {
            seed = (seed * 16807) % 2147483647;
            return (seed - 1) / 2147483646;
        };

        // Dark organic trunk
        ctx.strokeStyle = '#07111e';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx, baseY);
        ctx.lineTo(cx + (rand() - 0.5) * 6, topY + 24);
        ctx.stroke();

        // Paint 15 organic drooping bough tiers from bottom to crown with needle clusters & heavy snow caps
        const tiers = 15;
        for (let t = 0; t < tiers; t++) {
            const prog = t / (tiers - 1); // 0 = bottom wide boughs, 1 = spire crown
            const y = baseY - 26 - prog * (treeH - 36);
            const maxSpan = (1.0 - Math.pow(prog, 0.85)) * (94 + (v % 3) * 8) + 12;

            // Left & right drooping spruce branches with jagged feathery needle clusters
            for (const side of [-1, 1]) {
                const span = maxSpan * (0.82 + rand() * 0.34);
                const droop = 10 + (1.0 - prog) * 18 + rand() * 6;
                const tipX = cx + side * span;
                const tipY = y + droop;

                // Dark evergreen shadow foliage
                ctx.fillStyle = '#05101e';
                ctx.beginPath();
                ctx.moveTo(cx, y - 10);
                const segs = 7;
                for (let s = 1; s <= segs; s++) {
                    const st = s / segs;
                    const bx = cx + side * span * st;
                    const by = y + droop * Math.pow(st, 1.25) - 6 * (1 - st) + (rand() - 0.5) * 8;
                    ctx.lineTo(bx, by);
                    // Hanging needle fringe tooth
                    ctx.lineTo(bx - side * 4, by + 10 + rand() * 10 * (1 - prog * 0.5));
                }
                ctx.lineTo(tipX, tipY + 4);
                ctx.lineTo(cx, y + 14);
                ctx.closePath();
                ctx.fill();

                // Soft moonlit frost & snow pillow resting organically along upper edge of each pine bough!
                const snowGrad = ctx.createLinearGradient(cx, y - 12, tipX, tipY);
                snowGrad.addColorStop(0.0, 'rgba(185, 220, 248, 0.62)');
                snowGrad.addColorStop(0.55, 'rgba(218, 240, 255, 0.78)');
                snowGrad.addColorStop(1.0, 'rgba(165, 210, 245, 0.45)');
                ctx.fillStyle = snowGrad;
                ctx.beginPath();
                ctx.moveTo(cx, y - 9);
                for (let s = 1; s <= 6; s++) {
                    const st = s / 6;
                    const bx = cx + side * span * st * 0.96;
                    const by = y + droop * Math.pow(st, 1.25) - 7 * (1 - st * 0.4) + (rand() - 0.5) * 4;
                    ctx.lineTo(bx, by);
                }
                for (let s = 6; s >= 1; s--) {
                    const st = s / 6;
                    const bx = cx + side * span * st * 0.92;
                    const by = y + droop * Math.pow(st, 1.25) - 1 + (rand() - 0.5) * 3;
                    ctx.lineTo(bx, by);
                }
                ctx.closePath();
                ctx.fill();
            }
        }

        // Delicate snowy pine needle spire tip
        ctx.fillStyle = '#071426';
        ctx.beginPath();
        ctx.moveTo(cx, topY);
        ctx.lineTo(cx - 10, topY + 28);
        ctx.lineTo(cx + 10, topY + 28);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(220, 242, 255, 0.72)';
        ctx.beginPath();
        ctx.moveTo(cx, topY);
        ctx.lineTo(cx - 5, topY + 18);
        ctx.lineTo(cx + 5, topY + 18);
        ctx.closePath();
        ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
}

// UNIFIED SEAMLESS FULL-SCREEN NORDIC SKY + PERSPECTIVE BLACK-ICE FROZEN LAKE SHADER
// Eliminates ALL side-boxiness — sky, horizon mist & reflective frozen lake span 100% edge-to-edge!
const UnifiedNordicLakeShader = {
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
        uniform float uTreble;
        uniform float uPulse;
        uniform float uAspect;
        varying vec2 vUv;

        void main() {
            float horizonY = 0.43;
            vec2 moonCenter = vec2(0.5, 0.73);

            // Distance mountain-ridge horizon contour across full screen width (gentle natural Nordic hills)
            float hx = (vUv.x - 0.5) * uAspect;
            float farHill = horizonY + 0.028 * (0.5 + 0.5 * sin(hx * 2.4 + 0.8))
                                     + 0.014 * (0.5 + 0.5 * cos(hx * 5.8 - 1.2));
            // Open valley directly under the moon for dramatic unobstructed moonlight path
            float valleyOpen = smoothstep(0.08, 0.55, abs(hx));
            float hillLine = mix(horizonY + 0.004, farHill, valleyOpen);

            if (vUv.y >= horizonY) {
                // --- UPPER HALF: SERENE NORDIC MOONLIT NIGHT SKY ---
                float skyT = clamp((vUv.y - horizonY) / (1.0 - horizonY), 0.0, 1.0);
                vec3 zenith  = vec3(0.008, 0.016, 0.042);
                vec3 midSky  = vec3(0.024, 0.060, 0.128);
                vec3 horGlow = vec3(0.082, 0.165, 0.275);

                vec3 col = mix(horGlow, midSky, smoothstep(0.0, 0.42, skyT));
                col = mix(col, zenith, smoothstep(0.38, 0.96, skyT));

                // Soft silver moon corona + subtle 22-degree winter ice-crystal moon dog halo
                vec2 mD = vUv - moonCenter;
                mD.x *= uAspect;
                float mR = length(mD);
                float mk2 = mR * mR * 6.5;
                float halo = 1.0 / (1.0 + mk2 + 0.42 * mk2 * mk2);
                col += vec3(0.50, 0.76, 1.0) * halo * (0.42 + uMid * 0.20 + uBass * 0.16);

                float ringD = abs(mR - 0.25);
                float rk2 = (ringD * 34.0) * (ringD * 34.0);
                float moonDog = 1.0 / (1.0 + rk2 + 0.42 * rk2 * rk2);
                col += vec3(0.62, 0.86, 1.0) * moonDog * (0.11 + uBass * 0.14);

                // Subtle high wispy winter cirrus clouds catching moonlight
                float cirrus = 0.5 + 0.5 * sin(hx * 3.8 + uTime * 0.08 + sin(vUv.y * 12.0));
                float cirrusMask = smoothstep(0.45, 0.92, cirrus) * smoothstep(0.08, 0.45, skyT) * (1.0 - smoothstep(0.65, 0.98, skyT));
                col += vec3(0.24, 0.42, 0.64) * cirrusMask * (0.16 + halo * 0.35);

                // Soft distant snow-covered Nordic shoreline hills along horizon
                if (vUv.y < hillLine) {
                    float hillShade = smoothstep(horizonY, hillLine, vUv.y);
                    vec3 hillDark = vec3(0.018, 0.038, 0.072);
                    vec3 hillSnow = vec3(0.14, 0.26, 0.42);
                    col = mix(hillDark, hillSnow, hillShade * (0.45 + 0.55 * halo));
                }

                // Soft shoreline mist seam
                float mistSeam = 1.0 - smoothstep(0.0, 0.065, vUv.y - horizonY);
                col += vec3(0.22, 0.44, 0.66) * mistSeam * (0.28 + uMid * 0.15);

                gl_FragColor = vec4(col, 1.0);
            } else {
                // --- LOWER HALF: PHOTOREALISTIC PERSPECTIVE GLASSY BLACK-ICE FROZEN LAKE ---
                float down = clamp((horizonY - vUv.y) / horizonY, 0.001, 1.0); // 0 at horizon -> 1 at camera bottom
                // True perspective ground-plane projection onto the frozen lake!
                float iceZ = 0.55 / (down + 0.045);
                float iceX = hx * iceZ * 1.15;

                // Deep obsidian-navy frozen water under clear black ice + Fresnel sky reflection near horizon
                float fresnel = pow(1.0 - down, 2.2);
                vec3 deepBlackIce = vec3(0.010, 0.024, 0.052);
                vec3 skyRefCol    = vec3(0.085, 0.175, 0.295);
                vec3 col = mix(deepBlackIce, skyRefCol, fresnel * 0.82);

                // Subtle organic ice surface roughness & gentle frozen ripples
                float surfRipple = sin(iceZ * 4.2 + sin(iceX * 1.4) * 1.2) * 0.5 + 0.5;
                float fineGrain  = sin(iceX * 9.5 + iceZ * 6.5) * cos(iceZ * 8.2 - iceX * 5.2);

                // Photorealistic Moon Reflection Column shimmering naturally on the black ice
                float moonWobble = sin(iceZ * 3.4 - uTime * 0.9) * 0.012 * (0.4 + down)
                                 + cos(iceZ * 7.2 + uTime * 0.6) * 0.006;
                float mx = abs(hx + moonWobble);
                float spread = mix(0.042, 0.165, pow(down, 0.85));
                float mk2 = (mx / spread) * (mx / spread);
                float moonPath = 1.0 / (1.0 + mk2 + 0.42 * mk2 * mk2);
                float sparkle = 0.68 + 0.32 * sin(iceZ * 11.0 - uTime * 1.4 + fineGrain * 2.5);
                col += vec3(0.76, 0.90, 1.0) * moonPath * sparkle * (0.72 + uTreble * 0.32);

                // Realistic branching subsurface black-ice pressure cracks catching silver moonlight!
                float cr1 = abs(sin(iceX * 1.45 + iceZ * 0.85 + sin(iceZ * 0.9 + iceX * 0.6) * 1.6));
                float cr2 = abs(cos(iceX * 1.15 - iceZ * 1.35 + cos(iceX * 0.8) * 1.4));
                float crackHair = (smoothstep(0.032, 0.0, cr1) + smoothstep(0.026, 0.0, cr2) * 0.8)
                                * smoothstep(0.04, 0.32, down);
                col += vec3(0.58, 0.84, 1.0) * crackHair * (0.30 + moonPath * 0.45 + uPulse * 0.25);

                // Subtle wind-swept powdery snow drifts resting across parts of the frozen lake
                float snowPatch = 0.5 + 0.5 * sin(iceX * 0.55 + sin(iceZ * 0.45) * 1.5)
                                            * cos(iceZ * 0.38 - iceX * 0.28);
                float snowMask = smoothstep(0.68, 0.92, snowPatch) * smoothstep(0.08, 0.65, down) * (1.0 - moonPath * 0.55);
                col = mix(col, vec3(0.24, 0.38, 0.56) * (0.75 + 0.25 * surfRipple), snowMask * 0.48);

                // Expanding concentric acoustic ice-resonance ripples radiating smoothly on bass & beats
                vec2 lakeCenter = vec2(iceX * 0.38, (iceZ - 3.6) * 0.42);
                float rDist = length(lakeCenter);
                float ringWave = sin(rDist * 5.8 - uTime * 3.2);
                float ringGlow = smoothstep(0.76, 0.99, ringWave) * (1.0 - smoothstep(0.6, 4.8, rDist)) * smoothstep(0.04, 0.22, down);
                col += vec3(0.40, 0.84, 1.0) * ringGlow * (0.14 + uBass * 0.45 + uPulse * 0.35);

                // Soft atmospheric mist blending the far shoreline into the horizon
                float farFog = 1.0 - smoothstep(0.0, 0.14, down);
                col = mix(col, vec3(0.14, 0.28, 0.44), farFog * 0.58);

                gl_FragColor = vec4(col, 1.0);
            }
        }
    `
};

const PineBillboardShader = {
    vertexShader: `
        attribute float aVariant;
        attribute float aFlip;
        attribute float aIsRef;
        varying vec2 vUv;
        varying float vIsRef;
        varying float vDepth;

        void main() {
            float u = aFlip > 0.5 ? (1.0 - uv.x) : uv.x;
            float v = aIsRef > 0.5 ? (1.0 - uv.y) : uv.y;
            vUv = vec2((aVariant + u) * 0.25, v);
            vIsRef = aIsRef;

            vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
            vDepth = smoothstep(-28.0, 0.0, worldPos.z);
            gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
    `,
    fragmentShader: `
        uniform sampler2D uAtlas;
        uniform float uMid;
        varying vec2 vUv;
        varying float vIsRef;
        varying float vDepth;

        void main() {
            vec4 tex = texture2D(uAtlas, vUv);
            if (tex.a < 0.08) discard;

            // Atmospheric depth haze softens distant shoreline pines naturally
            vec3 mistTint = vec3(0.09, 0.19, 0.32);
            vec3 col = mix(mistTint, tex.rgb * (1.0 + uMid * 0.18), 0.45 + 0.55 * vDepth);

            if (vIsRef > 0.5) {
                // Soft dark mirror reflection on the black ice fading toward bottom
                float refAlpha = tex.a * 0.28 * (1.0 - vUv.y * 0.72);
                if (refAlpha < 0.02) discard;
                gl_FragColor = vec4(col * 0.45, refAlpha);
            } else {
                gl_FragColor = vec4(col, tex.a);
            }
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
            float fog = 0.5 + 0.5 * sin(vUv.x * 8.0 + uTime * (0.24 + uSeed * 0.05) + sin(vUv.y * 5.0));
            float fadeY = smoothstep(0.0, 0.38, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
            float alpha = fog * fadeY * (0.10 + uMid * 0.11);
            if (alpha < 0.008) discard;
            gl_FragColor = vec4(vec3(0.58, 0.80, 1.0), alpha);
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
            float yCycle = fract(aSeed.x - uTime * (0.028 + aSeed.y * 0.050));
            float x = position.x + sin(uTime * (0.42 + aSeed.z * 0.5) + aSeed.x * 16.0) * (1.5 + uBass * 1.3);
            float y = mix(-18.0, 22.0, yCycle);
            vec4 mvPos = modelViewMatrix * vec4(x, y, position.z, 1.0);
            gl_Position = projectionMatrix * mvPos;

            gl_PointSize = clamp((3.2 + aSeed.z * 7.8) * (18.0 / max(3.0, -mvPos.z)), 1.5, 22.0);
            vAlpha = smoothstep(0.0, 0.14, yCycle) * (1.0 - smoothstep(0.86, 1.0, yCycle)) * 0.72;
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
            float tw = 0.52 + 0.48 * sin(uTime * (1.1 + aSeed.x * 3.0) + aSeed.y * 22.0);
            vTwinkle = tw * (0.72 + uTreble * 0.42);
            gl_PointSize = clamp(1.8 + pow(aSeed.x, 2.0) * 4.5, 1.4, 7.2);
        }
    `,
    fragmentShader: `
        varying float vTwinkle;
        void main() {
            vec2 p = gl_PointCoord - 0.5;
            float r2 = dot(p, p) * 18.0;
            float c = 1.0 / (1.0 + r2 + 0.42 * r2 * r2);
            if (c * vTwinkle < 0.015) discard;
            gl_FragColor = vec4(vec3(0.84, 0.93, 1.0) * 1.25, c * vTwinkle);
        }
    `
};

export function createWinterFrozenLakeScene(rootGroup, { camera } = {}) {
    const group = new THREE.Group();
    rootGroup.add(group);

    const moonTex = createWinterMoonTexture();
    const pineAtlasTex = createRealisticPineAtlasTexture();

    // 1. Unified Full-Screen Clip-Space Nordic Sky + Perspective Black-Ice Frozen Lake
    const bgMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uBass: { value: 0 },
            uMid: { value: 0 },
            uTreble: { value: 0 },
            uPulse: { value: 0 },
            uAspect: { value: (camera && camera.aspect) ? camera.aspect : 1.77 }
        },
        vertexShader: UnifiedNordicLakeShader.vertexShader,
        fragmentShader: UnifiedNordicLakeShader.fragmentShader,
        depthWrite: false,
        depthTest: false
    });
    const bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat);
    bgMesh.frustumCulled = false;
    bgMesh.renderOrder = -100;
    group.add(bgMesh);

    // 2. 1,100 Crisp Winter Stars across full upper sky
    const STAR_COUNT = 1100;
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(STAR_COUNT * 3);
    const starSeed = new Float32Array(STAR_COUNT * 3);
    for (let i = 0; i < STAR_COUNT; i++) {
        starPos[i * 3] = (Math.random() - 0.5) * 135;
        starPos[i * 3 + 1] = -1.5 + Math.random() * 34;
        starPos[i * 3 + 2] = -30 - Math.random() * 4;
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
    starPoints.renderOrder = -20;
    group.add(starPoints);

    // 3. Giant Detailed Silver Winter Moon Disc aligned with horizon & reflection
    const moonMat = new THREE.MeshBasicMaterial({
        map: moonTex,
        transparent: true,
        depthWrite: false
    });
    const moonMesh = new THREE.Mesh(new THREE.PlaneGeometry(10.8, 10.8), moonMat);
    moonMesh.position.set(0, 11.4, -28);
    moonMesh.renderOrder = -10;
    group.add(moonMesh);

    // 4. 44 Photorealistic Snow-Laden Nordic Pines + 44 Subtle Ice Reflections (Single InstancedMesh!)
    const TREE_COUNT = 44;
    const TOTAL_INSTANCES = TREE_COUNT * 2;
    const pineGeo = new THREE.PlaneGeometry(5.6, 11.2);
    const pineVar = new Float32Array(TOTAL_INSTANCES);
    const pineFlip = new Float32Array(TOTAL_INSTANCES);
    const pineRef = new Float32Array(TOTAL_INSTANCES);

    const pineMat = new THREE.ShaderMaterial({
        uniforms: {
            uAtlas: { value: pineAtlasTex },
            uMid: { value: 0 }
        },
        vertexShader: PineBillboardShader.vertexShader,
        fragmentShader: PineBillboardShader.fragmentShader,
        transparent: true,
        depthWrite: false
    });

    const dummy = new THREE.Object3D();
    const pineMesh = new THREE.InstancedMesh(pineGeo, pineMat, TOTAL_INSTANCES);
    pineMesh.frustumCulled = false;
    pineMesh.renderOrder = 3;

    // Horizon plane in world space at z = -22 corresponds to y ≈ -2.65
    for (let i = 0; i < TREE_COUNT; i++) {
        const isLeft = i < TREE_COUNT / 2;
        const idx = isLeft ? i : (i - TREE_COUNT / 2);
        const side = isLeft ? -1 : 1;

        // Frame left & right shorelines seamlessly out to ultrawide edges while keeping moon lake open!
        const row = Math.floor(idx / 11); // 0 = back shoreline, 1 = closer framing pines
        const colIdx = idx % 11;
        const x = side * (11.5 + colIdx * 4.4 + (row * 1.9) + Math.sin(idx * 3.1) * 1.1);
        const z = -24 + row * 7.5 + (colIdx % 3) * 1.4;
        const scale = (0.72 + ((idx * 13) % 9) * 0.11) * (row === 1 ? 1.24 : 0.92);
        const horizonAtZ = -0.14 * (16.0 - z) * 0.577; // matches vUv.y = 0.43 horizon line cleanly!
        const treeH = 11.2 * scale;
        const variant = (i * 3) % 4;
        const flip = (i % 2 === 0) ? 0.0 : 1.0;

        // Standing pine tree
        pineVar[i] = variant;
        pineFlip[i] = flip;
        pineRef[i] = 0.0;
        dummy.position.set(x, horizonAtZ + treeH * 0.44, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(scale, scale, 1.0);
        dummy.updateMatrix();
        pineMesh.setMatrixAt(i, dummy.matrix);

        // Mirrored reflection on the frozen lake below the horizon line
        const ri = TREE_COUNT + i;
        pineVar[ri] = variant;
        pineFlip[ri] = flip;
        pineRef[ri] = 1.0;
        dummy.position.set(x, horizonAtZ - treeH * 0.34, z);
        dummy.scale.set(scale, scale * 0.78, 1.0);
        dummy.updateMatrix();
        pineMesh.setMatrixAt(ri, dummy.matrix);
    }
    pineGeo.setAttribute('aVariant', new THREE.InstancedBufferAttribute(pineVar, 1));
    pineGeo.setAttribute('aFlip', new THREE.InstancedBufferAttribute(pineFlip, 1));
    pineGeo.setAttribute('aIsRef', new THREE.InstancedBufferAttribute(pineRef, 1));
    pineMesh.instanceMatrix.needsUpdate = true;
    group.add(pineMesh);

    // 5. 4 Seamless Full-Width Drifting Low Ice Fog Veils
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
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(130, 9.5), mat);
        mesh.position.set(0, -3.2 + i * 0.45, -18 + i * 4.5);
        mesh.renderOrder = 6 + i;
        group.add(mesh);
        fogMats.push(mat);
        fogMeshes.push(mesh);
    }

    // 6. 900 GPU Vertex-Shader Peaceful Lakeside Snowflakes spanning full ultrawide screen
    const SNOW_COUNT = 900;
    const snowGeo = new THREE.BufferGeometry();
    const snowPos = new Float32Array(SNOW_COUNT * 3);
    const snowSeed = new Float32Array(SNOW_COUNT * 3);
    for (let i = 0; i < SNOW_COUNT; i++) {
        snowPos[i * 3] = (Math.random() - 0.5) * 108;
        snowPos[i * 3 + 1] = 0;
        snowPos[i * 3 + 2] = -22 + Math.random() * 28;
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

        bgMat.uniforms.uTime.value = simTime;
        bgMat.uniforms.uBass.value = smoothBass;
        bgMat.uniforms.uMid.value = smoothMid;
        bgMat.uniforms.uTreble.value = smoothTreble;
        bgMat.uniforms.uPulse.value = pulseEnv;
        if (camera && camera.aspect) bgMat.uniforms.uAspect.value = camera.aspect;

        starMat.uniforms.uTime.value = elapsedTime;
        starMat.uniforms.uTreble.value = smoothTreble;

        const moonScale = 1.0 + smoothBass * 0.04;
        moonMesh.scale.set(moonScale, moonScale, 1.0);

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
        pineAtlasTex.dispose();
        bgMesh.geometry.dispose();
        bgMat.dispose();
        starGeo.dispose();
        starMat.dispose();
        moonMesh.geometry.dispose();
        moonMat.dispose();
        pineGeo.dispose();
        pineMat.dispose();
        for (const m of fogMeshes) { m.geometry.dispose(); m.material.dispose(); }
        snowGeo.dispose();
        snowMat.dispose();
    }

    return { group, update, reset, getHueColor, dispose };
}
