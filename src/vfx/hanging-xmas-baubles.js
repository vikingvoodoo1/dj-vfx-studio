// =============================================================================
// HANGING XMAS BAUBLES (FX 27 / SCENE 28) — 60 FPS LUXURY EDITION
//   - Pure jet-black winter sky (#000000).
//   - 13 (configurable 7 / 13 / 16) varied-size baubles across the upper screen
//     in harmonizing Festive Jewel tones (Crimson Red, 24k Gold, Frost Silver,
//     Royal Amethyst Purple), hung on sleek metallic SILVER cords.
//   - Perspective-distortion compensation on every sphere so even top-edge and
//     corner baubles render perfectly circular with zero wide-angle squashing.
//   - Progressive Snow-On-Baubles layer: falling snow lands on the upper curves
//     of every bauble, starting as clinging flecks and thickening into a soft,
//     organic dusted snow cap (shared lightweight hemisphere shader, 60 FPS).
//   - Subtle, non-3D shaded 2D accumulating snow bank along the bottom edge that
//     rises smoothly and softly as big randomized snowflakes fall onto it.
// =============================================================================

import * as THREE from 'three';

// -----------------------------------------------------------------------------
// Colour Palettes (Default: Jewel Festive — Red, Gold, Silver & Royal Purple)
// -----------------------------------------------------------------------------
const HANGING_PALETTES = {
    jewel_festive: {
        a: { // Rich Crimson Ruby Red
            base: new THREE.Color(0xd20a28),
            emissive: new THREE.Color(0x4a1018),
            metalness: 0.72,
            roughness: 0.16
        },
        b: { // 24k Champagne Gold
            base: new THREE.Color(0xf2b938),
            emissive: new THREE.Color(0x463008),
            metalness: 0.88,
            roughness: 0.14
        },
        c: { // Mirror Frost Silver
            base: new THREE.Color(0xdce6f5),
            emissive: new THREE.Color(0x223044),
            metalness: 0.94,
            roughness: 0.12
        },
        d: { // Royal Amethyst Purple
            base: new THREE.Color(0x7d22d8),
            emissive: new THREE.Color(0x280c4a),
            metalness: 0.78,
            roughness: 0.15
        }
    },
    gold_red: {
        a: {
            base: new THREE.Color(0xd20a26),
            emissive: new THREE.Color(0x4e1218),
            metalness: 0.72,
            roughness: 0.16
        },
        b: {
            base: new THREE.Color(0xf2b938),
            emissive: new THREE.Color(0x4a3408),
            metalness: 0.88,
            roughness: 0.14
        },
        c: {
            base: new THREE.Color(0xb6061f),
            emissive: new THREE.Color(0x440e14),
            metalness: 0.76,
            roughness: 0.17
        },
        d: {
            base: new THREE.Color(0xe6a628),
            emissive: new THREE.Color(0x422a06),
            metalness: 0.90,
            roughness: 0.13
        }
    },
    silver_purple: {
        a: {
            base: new THREE.Color(0xdde8f8),
            emissive: new THREE.Color(0x223248),
            metalness: 0.94,
            roughness: 0.12
        },
        b: {
            base: new THREE.Color(0x7c22d8),
            emissive: new THREE.Color(0x280c4a),
            metalness: 0.80,
            roughness: 0.15
        },
        c: {
            base: new THREE.Color(0x3a52d8),
            emissive: new THREE.Color(0x101c4c),
            metalness: 0.82,
            roughness: 0.14
        },
        d: {
            base: new THREE.Color(0xc460e8),
            emissive: new THREE.Color(0x341246),
            metalness: 0.78,
            roughness: 0.15
        }
    },
    classic_festive: {
        a: {
            base: new THREE.Color(0xd20a26),
            emissive: new THREE.Color(0x4e1218),
            metalness: 0.72,
            roughness: 0.16
        },
        b: {
            base: new THREE.Color(0xf2b938),
            emissive: new THREE.Color(0x4a3408),
            metalness: 0.88,
            roughness: 0.14
        },
        c: {
            base: new THREE.Color(0x0d9848),
            emissive: new THREE.Color(0x0a3b1e),
            metalness: 0.76,
            roughness: 0.16
        },
        d: {
            base: new THREE.Color(0xdde7f4),
            emissive: new THREE.Color(0x223044),
            metalness: 0.92,
            roughness: 0.12
        }
    }
};

// Ceiling pivot cleanly above top edge of 60-deg FOV viewport (camera at z = 16)
const CEILING_Y = 12.6;
const CAM_Z = 16.0;

// 16 curated upper-screen hanging slots of varied sizes (small 0.85 -> hero 1.92)
// draped cleanly across the top half, framing the center spinning DJ logo.
// Roles cycle across a (Red), b (Gold), c (Silver), d (Purple) so matching jewel
// tones harmonize across left, center, and right at staggered heights.
const BAUBLE_SPECS = [
    // Core 7 (visible in 7, 13 [default], and 16 modes)
    { x: -10.8, y: 3.10, z: -0.6, radius: 1.62, role: 'b', spinSpeed: 0.22,  swayAmp: 0.024, swayFreq: 0.56, phase: 0.4, minCount: 7 },
    { x: -7.25, y: 1.55, z: 1.0,  radius: 1.88, role: 'a', spinSpeed: -0.24, swayAmp: 0.022, swayFreq: 0.62, phase: 1.7, minCount: 7 },
    { x: -3.65, y: 4.85, z: 0.6,  radius: 1.38, role: 'c', spinSpeed: 0.27,  swayAmp: 0.028, swayFreq: 0.58, phase: 2.9, minCount: 7 },
    { x: -0.10, y: 5.55, z: 0.8,  radius: 1.28, role: 'b', spinSpeed: -0.25, swayAmp: 0.030, swayFreq: 0.65, phase: 4.1, minCount: 7 },
    { x: 3.55,  y: 4.70, z: 0.5,  radius: 1.44, role: 'd', spinSpeed: 0.23,  swayAmp: 0.027, swayFreq: 0.60, phase: 5.3, minCount: 7 },
    { x: 7.15,  y: 1.75, z: 1.1,  radius: 1.84, role: 'b', spinSpeed: -0.21, swayAmp: 0.022, swayFreq: 0.63, phase: 1.1, minCount: 7 },
    { x: 10.95, y: 3.30, z: -0.5, radius: 1.56, role: 'a', spinSpeed: 0.26,  swayAmp: 0.025, swayFreq: 0.55, phase: 3.5, minCount: 7 },

    // Rich 13-bauble full-width varied garland (DEFAULT — adds small & mid accents)
    { x: -13.4, y: 1.45, z: -1.4, radius: 1.34, role: 'd', spinSpeed: -0.28, swayAmp: 0.023, swayFreq: 0.54, phase: 2.2, minCount: 13 },
    { x: -9.15, y: 5.40, z: -0.9, radius: 1.05, role: 'c', spinSpeed: 0.31,  swayAmp: 0.030, swayFreq: 0.68, phase: 4.6, minCount: 13 },
    { x: -5.45, y: 3.65, z: -0.8, radius: 0.96, role: 'd', spinSpeed: 0.33,  swayAmp: 0.026, swayFreq: 0.72, phase: 0.9, minCount: 13 },
    { x: 1.75,  y: 6.15, z: -0.7, radius: 0.88, role: 'a', spinSpeed: -0.34, swayAmp: 0.032, swayFreq: 0.70, phase: 3.1, minCount: 13 },
    { x: 5.35,  y: 3.45, z: -0.8, radius: 0.98, role: 'c', spinSpeed: -0.30, swayAmp: 0.026, swayFreq: 0.67, phase: 5.8, minCount: 13 },
    { x: 13.35, y: 1.30, z: -1.4, radius: 1.36, role: 'c', spinSpeed: 0.25,  swayAmp: 0.022, swayFreq: 0.57, phase: 1.4, minCount: 13 },

    // Grand 16-bauble luxury ceiling canopy (optional in Config Cog)
    { x: -1.95, y: 6.25, z: -0.9, radius: 0.86, role: 'a', spinSpeed: 0.35,  swayAmp: 0.031, swayFreq: 0.74, phase: 2.6, minCount: 16 },
    { x: 9.05,  y: 5.55, z: -1.0, radius: 1.04, role: 'd', spinSpeed: -0.32, swayAmp: 0.029, swayFreq: 0.66, phase: 4.9, minCount: 16 },
    { x: -11.7, y: -0.85, z: -2.2, radius: 1.12, role: 'c', spinSpeed: 0.29, swayAmp: 0.019, swayFreq: 0.52, phase: 0.3, minCount: 16 }
];

// -----------------------------------------------------------------------------
// Pre-baked Bauble Snowflake Filigree Map (computed ONCE at startup, 60 FPS)
// -----------------------------------------------------------------------------
function createBaubleOrnamentTextures() {
    const w = 1024;
    const h = 512;

    const etchCanvas = document.createElement('canvas');
    etchCanvas.width = w;
    etchCanvas.height = h;
    const ctx = etchCanvas.getContext('2d');

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);

    // Delicate glittering starlight specks
    for (let i = 0; i < 620; i++) {
        const px = (Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1) * w;
        const py = (0.14 + (Math.abs(Math.sin(i * 78.233) * 29731.123) % 1) * 0.72) * h;
        const sz = (i % 7 === 0) ? 2.2 : 1.25;
        const alpha = 0.24 + (i % 5) * 0.13;
        ctx.fillStyle = `rgba(255, 246, 224, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(px, py, sz, 0, Math.PI * 2);
        ctx.fill();
    }

    function drawOrnateSnowflake(cx, cy, r, lineW, alpha) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.strokeStyle = `rgba(255, 248, 232, ${alpha})`;
        ctx.fillStyle = `rgba(255, 250, 240, ${alpha})`;
        ctx.lineWidth = lineW;
        ctx.lineCap = 'round';

        for (let k = 0; k < 6; k++) {
            const ang = (k / 6) * Math.PI * 2;
            const ca = Math.cos(ang);
            const sa = Math.sin(ang);

            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(ca * r, sa * r);

            for (let b = 0; b < 2; b++) {
                const frac = b === 0 ? 0.42 : 0.72;
                const bLen = r * (b === 0 ? 0.34 : 0.22);
                const bx = ca * r * frac;
                const by = sa * r * frac;
                ctx.moveTo(bx, by);
                ctx.lineTo(bx + Math.cos(ang + 0.92) * bLen, by + Math.sin(ang + 0.92) * bLen);
                ctx.moveTo(bx, by);
                ctx.lineTo(bx + Math.cos(ang - 0.92) * bLen, by + Math.sin(ang - 0.92) * bLen);
            }
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(ca * r, sa * r, lineW * 0.8, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.beginPath();
        for (let k = 0; k <= 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            const hx = Math.cos(a) * r * 0.22;
            const hy = Math.sin(a) * r * 0.22;
            if (k === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
        }
        ctx.stroke();
        ctx.restore();
    }

    ctx.strokeStyle = 'rgba(245, 240, 225, 0.50)';
    ctx.lineWidth = 2.0;
    [h * 0.29, h * 0.71].forEach(y => {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
    });

    for (let i = 0; i < 8; i++) {
        drawOrnateSnowflake(((i + 0.5) / 8) * w, h * 0.50, 40, 2.4, 0.90);
    }
    for (let i = 0; i < 6; i++) {
        const cx = ((i + 0.25) / 6) * w;
        drawOrnateSnowflake(cx, h * 0.20, 20, 1.7, 0.72);
        drawOrnateSnowflake((cx + w / 12) % w, h * 0.80, 20, 1.7, 0.72);
    }

    const emissiveMap = new THREE.CanvasTexture(etchCanvas);
    emissiveMap.wrapS = THREE.RepeatWrapping;
    emissiveMap.wrapT = THREE.ClampToEdgeWrapping;
    emissiveMap.needsUpdate = true;

    return { emissiveMap };
}

// -----------------------------------------------------------------------------
// Pre-baked 2x2 Crystal Snowflake Texture Atlas (512x512, 4 crisp designs)
// -----------------------------------------------------------------------------
function createSnowflakeAtlasTexture() {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    const variants = [
        { cx: 128, cy: 128, r: 96, barbs: [0.32, 0.56, 0.78], angle: 0.92, hexRing: 0.20, tips: true, lw: 5.0 },
        { cx: 384, cy: 128, r: 92, barbs: [0.44, 0.74], angle: 0.78, hexRing: 0.36, tips: true, lw: 6.0 },
        { cx: 128, cy: 384, r: 98, barbs: [0.38, 0.68], angle: 1.04, hexRing: 0.16, tips: false, lw: 4.2 },
        { cx: 384, cy: 384, r: 88, barbs: [0.28, 0.52, 0.74], angle: 0.85, hexRing: 0.28, tips: true, lw: 6.8 }
    ];

    variants.forEach((v, idx) => {
        ctx.save();
        ctx.translate(v.cx, v.cy);

        const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, v.r * 1.15);
        halo.addColorStop(0.0, idx === 3 ? 'rgba(255, 255, 255, 0.52)' : 'rgba(235, 248, 255, 0.30)');
        halo.addColorStop(0.45, 'rgba(215, 238, 255, 0.10)');
        halo.addColorStop(1.0, 'rgba(200, 230, 255, 0.0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, v.r * 1.15, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
        ctx.lineWidth = v.lw;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        for (let k = 0; k < 6; k++) {
            const ang = (k / 6) * Math.PI * 2;
            const ca = Math.cos(ang);
            const sa = Math.sin(ang);

            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(ca * v.r, sa * v.r);

            v.barbs.forEach((frac, bIdx) => {
                const bx = ca * v.r * frac;
                const by = sa * v.r * frac;
                const bLen = v.r * (0.36 - bIdx * 0.08);
                ctx.moveTo(bx, by);
                ctx.lineTo(bx + Math.cos(ang + v.angle) * bLen, by + Math.sin(ang + v.angle) * bLen);
                ctx.moveTo(bx, by);
                ctx.lineTo(bx + Math.cos(ang - v.angle) * bLen, by + Math.sin(ang - v.angle) * bLen);
            });
            ctx.stroke();

            if (v.tips) {
                ctx.beginPath();
                ctx.arc(ca * v.r, sa * v.r, v.lw * 0.85, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        ctx.lineWidth = v.lw * 0.8;
        ctx.beginPath();
        for (let k = 0; k <= 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            const hx = Math.cos(a) * v.r * v.hexRing;
            const hy = Math.sin(a) * v.r * v.hexRing;
            if (k === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
        }
        ctx.stroke();
        ctx.restore();
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
}

// -----------------------------------------------------------------------------
// Ultra-Lightweight Snow-Sticking-On-Baubles Cap Shader
// Renders progressive clinging snow flecks & soft powdered snow settling onto
// the upper shoulder of every bauble as snow falls — zero loops, locked 60 FPS!
// -----------------------------------------------------------------------------
const BaubleSnowCapShader = {
    vertexShader: `
        varying vec3 vLocalPos;
        varying vec3 vNormal;

        void main() {
            vLocalPos = normalize(position);
            vNormal = normalize(normalMatrix * normal);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform float uSnowStick;
        uniform float uTime;

        varying vec3 vLocalPos;
        varying vec3 vNormal;

        float hash21(vec2 p) {
            p = fract(p * vec2(127.1, 311.7));
            p += dot(p, p + 19.19);
            return fract(p.x * p.y);
        }

        void main() {
            if (uSnowStick <= 0.005) discard;

            // Height on upper hemisphere (1.0 at crown apex, 0.0 at equator)
            float h = vLocalPos.y;
            float angle = atan(vLocalPos.z, vLocalPos.x);

            // Organic undulating snow-cap edge so snow drapes naturally on shoulders
            float organicWave = sin(angle * 3.0 + 0.7) * 0.075
                              + cos(angle * 5.0 - 1.2) * 0.045
                              + sin(angle * 9.0 + h * 6.0) * 0.025;

            // Threshold moves gently downward from crown (h=0.92) to upper shoulder (h=0.38)
            float snowLine = mix(0.94, 0.36, uSnowStick) + organicWave;

            // Soft feathered main snow cap
            float capMask = smoothstep(snowLine - 0.08, snowLine + 0.10, h);

            // Scattered individual sticking snow flecks just below the cap line!
            vec2 speckGrid = vec2(angle * 9.5, h * 26.0);
            vec2 cellId = floor(speckGrid);
            vec2 cellUv = fract(speckGrid) - 0.5;
            float rnd = hash21(cellId);
            float speckDist = length(cellUv - (vec2(rnd, fract(rnd * 7.3)) - 0.5) * 0.45);
            float speckChance = smoothstep(0.10, 0.65, h) * step(1.0 - uSnowStick * 0.62, rnd);
            float specks = smoothstep(0.26, 0.08, speckDist) * speckChance;

            // Exclude tiny collar right under the metal crown cap
            float capAperture = smoothstep(0.985, 0.93, h);

            float snowAmt = clamp(max(capMask * (0.35 + uSnowStick * 0.65), specks * 0.85) * capAperture, 0.0, 0.94);
            if (snowAmt < 0.015) discard;

            // Soft winter shading + gentle diamond frost glint
            vec3 N = normalize(vNormal);
            float diff = clamp(dot(N, normalize(vec3(-0.3, 0.85, 0.45))) * 0.5 + 0.5, 0.0, 1.0);
            vec3 shadeCol = vec3(0.66, 0.76, 0.90);
            vec3 brightCol = vec3(0.97, 0.99, 1.00);
            vec3 col = mix(shadeCol, brightCol, diff);

            float sparkle = pow(max(0.0, sin(uTime * 2.2 + rnd * 40.0)), 14.0) * step(0.84, rnd);
            col += vec3(1.0) * sparkle * 0.6;

            gl_FragColor = vec4(col, snowAmt);
        }
    `
};

// -----------------------------------------------------------------------------
// Ultra-Fast GPU Falling Snow Shader (single atlas lookup, big random flakes!)
// -----------------------------------------------------------------------------
const FastSnowfallShader = {
    vertexShader: `
        uniform float uTime;
        uniform float uPixelRatio;
        uniform float uBass;

        attribute float aSize;
        attribute float aSeed;
        attribute float aFallSpeed;
        attribute float aDriftAmp;
        attribute float aVariant;

        varying float vRot;
        varying float vAlpha;
        varying float vVariant;
        varying float vTint;

        void main() {
            vVariant = aVariant;
            vTint = fract(aSeed * 13.37);

            vec3 pos = position;
            float spanY = 23.0;
            float y = mod(pos.y - uTime * aFallSpeed + 11.0, spanY) - 11.0;
            pos.y = y;

            // Organic random winter wind gusts + individual flutter
            float gust = sin(uTime * 0.25 + pos.z * 0.14) * 1.1;
            float t = uTime * (0.42 + fract(aSeed * 3.17) * 0.58);
            pos.x += gust + sin(t + aSeed * 19.3 + y * 0.18) * aDriftAmp + cos(t * 0.62 + aSeed * 7.1) * (aDriftAmp * 0.5);
            pos.z += cos(t * 0.78 + aSeed * 11.7 + y * 0.14) * (aDriftAmp * 0.55);
            pos.x = mod(pos.x + 21.0, 42.0) - 21.0;

            float spinDir = fract(aSeed * 5.7) > 0.5 ? 1.0 : -1.0;
            vRot = uTime * (0.35 + fract(aSeed * 9.3) * 0.95) * spinDir + aSeed * 6.28318;

            vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
            float dist = max(3.0, -mvPos.z);

            float depthFade = clamp(1.0 - (dist - 5.0) / 26.0, 0.32, 1.0);
            float topFade = smoothstep(12.0, 9.6, pos.y);
            float bottomFade = smoothstep(-9.8, -7.2, pos.y);
            float glint = 0.80 + 0.20 * sin(uTime * (2.0 + fract(aSeed * 7.9) * 2.4) + aSeed * 29.0);
            vAlpha = depthFade * topFade * bottomFade * glint;

            // True crisp screen-space pixel sizing so snowflakes are bold, detailed & unmistakable!
            gl_PointSize = clamp((aSize * (1.0 + uBass * 0.08)) * uPixelRatio * (185.0 / dist), 7.0, 92.0);
            gl_Position = projectionMatrix * mvPos;
        }
    `,
    fragmentShader: `
        uniform sampler2D uAtlas;
        uniform float uOpacity;

        varying float vRot;
        varying float vAlpha;
        varying float vVariant;
        varying float vTint;

        void main() {
            vec2 centered = gl_PointCoord - 0.5;
            float c = cos(vRot);
            float s = sin(vRot);
            vec2 rotUv = mat2(c, -s, s, c) * centered + 0.5;
            if (rotUv.x < 0.02 || rotUv.x > 0.98 || rotUv.y < 0.02 || rotUv.y > 0.98) discard;

            float colIdx = mod(vVariant, 2.0);
            float rowIdx = floor(vVariant * 0.5);
            vec2 atlasUv = (vec2(colIdx, rowIdx) + rotUv) * 0.5;

            vec4 texel = texture2D(uAtlas, atlasUv);
            if (texel.a < 0.04) discard;

            vec3 col = vec3(0.95, 0.98, 1.0);
            if (vTint > 0.85) {
                col = vec3(0.92, 0.90, 1.0); // Subtle cool silver-lavender winter tint
            } else if (vTint < 0.24) {
                col = vec3(0.84, 0.93, 1.0);
            }

            gl_FragColor = vec4(col * texel.rgb, texel.a * vAlpha * uOpacity);
        }
    `
};

// -----------------------------------------------------------------------------
// Subtle, Non-3D Smooth Shaded 2D Rising Snow Bank Shader
// Flat screen-aligned bottom band — silky smooth 3-layer organic snowdrift
// curves with soft twilight-to-moonlit-white shading, powdery crest glow, and
// live landing-impact sparkle ripples as falling snowflakes pile onto the top!
// -----------------------------------------------------------------------------
const SubtleSnowBank2DShader = {
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform float uSnowRise; // 0.16 -> 1.0 progressive visible snow accumulation
        uniform float uTime;
        uniform float uOpacity;

        varying vec2 vUv;

        float hash21(vec2 p) {
            p = fract(p * vec2(234.34, 435.345));
            p += dot(p, p + 34.23);
            return fract(p.x * p.y);
        }

        // Smooth front drift silhouette height (0..1 within snow band)
        float frontDriftY(float x, float rise, float t) {
            float curve = 0.24
                + 0.11 * sin(x * 5.2 - 1.1)
                + 0.06 * cos(x * 10.5 + 0.7)
                + 0.025 * sin(x * 19.0 + t * 0.06)
                + 0.14 * pow(abs(x - 0.5) * 2.0, 1.9);
            return curve * (0.28 + rise * 0.72);
        }

        void main() {
            if (uSnowRise <= 0.004) discard;

            float x = vUv.x;
            float y = vUv.y; // 0.0 = bottom edge of screen, 1.0 = top of snow band

            // 3 silky overlapping non-3D drift silhouettes (far -> mid -> front)
            float farCurve = 0.34
                + 0.14 * sin(x * 3.8 + 0.5)
                + 0.08 * cos(x * 7.8 - 1.2)
                + 0.14 * pow(abs(x - 0.5) * 2.0, 1.6);
            float midCurve = 0.29
                + 0.12 * cos(x * 4.8 + 1.8)
                + 0.07 * sin(x * 9.4 - 0.4)
                + 0.12 * pow(abs(x - 0.5) * 2.0, 1.8);

            float farH = farCurve * (0.34 + uSnowRise * 0.74);
            float midH = midCurve * (0.30 + uSnowRise * 0.73);
            float frontH = frontDriftY(x, uSnowRise, uTime);

            // Ultra-smooth feathered edges (zero blockiness!)
            float farMask = smoothstep(farH + 0.055, farH - 0.020, y);
            float midMask = smoothstep(midH + 0.042, midH - 0.016, y);
            float frontMask = smoothstep(frontH + 0.032, frontH - 0.014, y);

            // Luminous soft snow shading (clear visual contrast against jet-black sky)
            float farNorm = clamp(y / max(0.001, farH), 0.0, 1.0);
            float midNorm = clamp(y / max(0.001, midH), 0.0, 1.0);
            float frontNorm = clamp(y / max(0.001, frontH), 0.0, 1.0);

            vec3 farCol = mix(vec3(0.24, 0.33, 0.48), vec3(0.62, 0.74, 0.88), smoothstep(0.0, 1.0, farNorm));
            vec3 midCol = mix(vec3(0.36, 0.47, 0.63), vec3(0.80, 0.88, 0.97), smoothstep(0.0, 1.0, midNorm));

            vec3 frontBase = vec3(0.48, 0.59, 0.74);
            vec3 frontMid = vec3(0.84, 0.91, 0.98);
            vec3 frontCrest = vec3(0.98, 0.995, 1.00);
            vec3 frontCol = mix(frontBase, frontMid, smoothstep(0.0, 0.65, frontNorm));
            frontCol = mix(frontCol, frontCrest, smoothstep(0.58, 1.0, frontNorm));

            // Soft powdery fresh-snow glow right along the rising snow crest
            float crestBand = smoothstep(frontH - 0.07, frontH, y) * smoothstep(frontH + 0.05, frontH, y);
            frontCol += vec3(0.16, 0.20, 0.24) * crestBand;

            // Live Snowflake Landing Impacts along the crest:
            // Soft radial snow-puff ripples bloom where flakes strike the rising blanket!
            float impactGlow = 0.0;
            for (int i = 0; i < 8; i++) {
                float fi = float(i);
                float period = 1.65 + mod(fi, 3.0) * 0.45;
                float cycle = floor((uTime + fi * 0.73) / period);
                float phase = fract((uTime + fi * 0.73) / period);
                float hitX = fract(sin(cycle * 43.17 + fi * 19.31) * 43758.5453);
                float hitY = frontDriftY(hitX, uSnowRise, uTime);

                // Expanding soft powdery puff right at the landing crest
                vec2 d = vec2((x - hitX) * 6.8, (y - hitY) * 1.35);
                float dist = length(d);
                float puffRadius = 0.05 + phase * 0.16;
                float fade = sin(phase * 3.14159) * (1.0 - phase * 0.45);
                float puff = smoothstep(puffRadius, puffRadius * 0.12, dist) * fade;
                impactGlow += puff * 0.68;
            }

            // Crisp fresh-snow diamond powder sparkle across the blanket
            vec2 cell = floor(vec2(x * 150.0, y * 38.0));
            float rnd = hash21(cell);
            float twinkle = pow(max(0.0, sin(uTime * (2.0 + rnd * 3.2) + rnd * 41.0)), 12.0);
            float sparkle = step(0.87, rnd) * twinkle * 0.65 * frontNorm;

            // Composite far -> mid -> front snow layers smoothly
            vec3 col = farCol;
            float alpha = farMask * 0.56;

            col = mix(col, midCol, midMask);
            alpha = max(alpha, midMask * 0.78);

            col = mix(col, frontCol + vec3(0.95, 0.98, 1.0) * sparkle, frontMask);
            alpha = max(alpha, frontMask * 0.95);

            // Add landing snow-puff impacts right on top of the snow crest
            col += vec3(0.96, 0.99, 1.0) * impactGlow;
            alpha = clamp(alpha + impactGlow * 0.55, 0.0, 0.98) * uOpacity;

            if (alpha < 0.008) discard;
            gl_FragColor = vec4(col, alpha);
        }
    `
};

// -----------------------------------------------------------------------------
// Lightweight Sculpted Silver Crown Cap Geometries (shared across all baubles)
// -----------------------------------------------------------------------------
function createSharedCrownGeometries() {
    const pts = [
        new THREE.Vector2(0.23, -0.04),
        new THREE.Vector2(0.245, 0.0),
        new THREE.Vector2(0.20, 0.04),
        new THREE.Vector2(0.215, 0.085),
        new THREE.Vector2(0.17, 0.145),
        new THREE.Vector2(0.185, 0.18),
        new THREE.Vector2(0.115, 0.225),
        new THREE.Vector2(0.04, 0.24),
        new THREE.Vector2(0.0, 0.24)
    ];
    const capGeo = new THREE.LatheGeometry(pts, 16);
    const eyeletGeo = new THREE.TorusGeometry(0.082, 0.017, 8, 16);
    return { capGeo, eyeletGeo };
}

// -----------------------------------------------------------------------------
// Main Scene Factory: createHangingXmasBaublesScene(parentGroup, assets)
// -----------------------------------------------------------------------------
export function createHangingXmasBaublesScene(parentGroup, assets = {}) {
    const envMap = assets.silverGlassEnvMap || null;

    const config = {
        palette: 'jewel_festive',
        baubleCount: 13,
        showSnowflakesOnBaubles: true,
        showSnow: true,
        showSnowFloor: true
    };

    // 1. Lightweight Studio Lighting Rig (2 fast lights + Ambient + PMREM envMap)
    const ambient = new THREE.AmbientLight(0x4c4654, 1.0);
    parentGroup.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.25);
    keyLight.position.set(-6.0, 10.0, 13.0);
    parentGroup.add(keyLight);

    const rimLight = new THREE.PointLight(0xd8e8ff, 2.3, 52);
    rimLight.position.set(8.5, 5.5, 11.5);
    parentGroup.add(rimLight);

    // 2. Shared Textures & Geometries
    const { emissiveMap } = createBaubleOrnamentTextures();
    const snowflakeAtlas = createSnowflakeAtlasTexture();
    const sphereGeo = new THREE.SphereGeometry(1.0, 32, 24);
    // Lightweight upper hemisphere shell for clinging snow on every bauble
    const snowCapGeo = new THREE.SphereGeometry(1.016, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.52);
    const { capGeo, eyeletGeo } = createSharedCrownGeometries();
    const unitCordGeo = new THREE.CylinderGeometry(0.020, 0.020, 1.0, 6);

    // Gleaming Sterling Silver Crown & Hanging Strings
    const crownSilverMat = new THREE.MeshStandardMaterial({
        color: 0xe6eef8,
        metalness: 0.95,
        roughness: 0.15,
        envMap,
        envMapIntensity: 2.0
    });

    const cordSilverMat = new THREE.MeshStandardMaterial({
        color: 0xeaf2fc,
        metalness: 0.94,
        roughness: 0.18,
        emissive: 0x364458,
        emissiveIntensity: 0.48,
        envMap,
        envMapIntensity: 1.8
    });

    // Shared Snow-Sticking-On-Baubles Material (1 material for all 16 baubles!)
    const baubleSnowCapMat = new THREE.ShaderMaterial({
        uniforms: {
            uSnowStick: { value: 0.0 },
            uTime: { value: 0.0 }
        },
        vertexShader: BaubleSnowCapShader.vertexShader,
        fragmentShader: BaubleSnowCapShader.fragmentShader,
        transparent: true,
        depthWrite: false
    });

    // Shared 4 role materials (a: Red, b: Gold, c: Silver, d: Purple)
    const roleMaterials = {};
    ['a', 'b', 'c', 'd'].forEach(role => {
        roleMaterials[role] = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            emissive: 0x222222,
            emissiveMap,
            emissiveIntensity: 0.9,
            metalness: 0.80,
            roughness: 0.15,
            envMap,
            envMapIntensity: 2.0
        });
    });

    // 3. Build All 16 Hanging Bauble Pendulums with Perspective Anti-Squash!
    const baubles = [];

    BAUBLE_SPECS.forEach((spec) => {
        const pivot = new THREE.Group();
        pivot.position.set(spec.x, CEILING_Y, spec.z);
        parentGroup.add(pivot);

        const dropDist = CEILING_Y - spec.y;

        // Hang anchor at the end of the silver cord
        const ornamentAnchor = new THREE.Group();
        ornamentAnchor.position.set(0, -dropDist, 0);
        pivot.add(ornamentAnchor);

        // Perspective-Distortion Compensation Group:
        // Cancels wide-angle 60-deg FOV radial stretching near screen top & corners
        // so EVERY bauble projects as a mathematically perfect circle!
        const dz = Math.max(4.0, CAM_Z - spec.z);
        const rXY = Math.hypot(spec.x, spec.y);
        const cosTheta = Math.max(0.76, dz / Math.hypot(rXY, dz));
        const radialPhi = Math.atan2(spec.y, spec.x);

        const compGroup = new THREE.Group();
        compGroup.rotation.z = radialPhi;
        compGroup.scale.set(cosTheta, 1.0, 1.0);
        ornamentAnchor.add(compGroup);

        // Un-rotate local frame inside compGroup so poles & crown stay strictly vertical
        const uprightGroup = new THREE.Group();
        uprightGroup.rotation.z = -radialPhi;
        compGroup.add(uprightGroup);

        // Spinning glass sphere
        const spinGroup = new THREE.Group();
        uprightGroup.add(spinGroup);

        const sphereMesh = new THREE.Mesh(sphereGeo, roleMaterials[spec.role]);
        sphereMesh.scale.setScalar(spec.radius);
        spinGroup.add(sphereMesh);

        // Progressive Snow Cap sticking onto the top shoulders of the bauble
        const snowCapMesh = new THREE.Mesh(snowCapGeo, baubleSnowCapMat);
        snowCapMesh.scale.setScalar(spec.radius);
        // Subtle random angular seed per bauble so each snow cap looks unique
        snowCapMesh.rotation.y = spec.phase * 1.7;
        uprightGroup.add(snowCapMesh);

        // Sculpted sterling-silver crown cap + wire hanger eyelet
        const capMesh = new THREE.Mesh(capGeo, crownSilverMat);
        capMesh.scale.setScalar(spec.radius);
        capMesh.position.y = spec.radius * 0.945;
        uprightGroup.add(capMesh);

        const eyeletMesh = new THREE.Mesh(eyeletGeo, crownSilverMat);
        eyeletMesh.scale.setScalar(spec.radius);
        eyeletMesh.position.y = spec.radius * 1.22;
        uprightGroup.add(eyeletMesh);

        // Taut gleaming SILVER hanging string from eyelet apex up to ceiling pivot
        // Compute compensated top Y so string attaches flush with the eyelet
        const sinPhi = Math.sin(radialPhi);
        const vertScale = Math.sqrt(cosTheta * cosTheta * sinPhi * sinPhi + Math.cos(radialPhi) * Math.cos(radialPhi));
        const eyeletTopY = spec.radius * 1.28 * vertScale;
        const cordLen = Math.max(0.5, dropDist - eyeletTopY);
        const cordMesh = new THREE.Mesh(unitCordGeo, cordSilverMat);
        cordMesh.scale.set(1, cordLen, 1);
        cordMesh.position.set(0, -cordLen * 0.5, 0);
        pivot.add(cordMesh);

        baubles.push({ spec, pivot, spinGroup, snowCapMesh });
    });

    // 4. Randomized Falling Snowflakes (crisp detailed flakes — fine, medium & BIG hero flakes!)
    const SNOW_COUNT = 280;
    const snowPositions = new Float32Array(SNOW_COUNT * 3);
    const snowSizes = new Float32Array(SNOW_COUNT);
    const snowSeeds = new Float32Array(SNOW_COUNT);
    const snowFallSpeeds = new Float32Array(SNOW_COUNT);
    const snowDriftAmps = new Float32Array(SNOW_COUNT);
    const snowVariants = new Float32Array(SNOW_COUNT);

    for (let i = 0; i < SNOW_COUNT; i++) {
        snowPositions[i * 3] = (Math.random() - 0.5) * 42.0;
        snowPositions[i * 3 + 1] = -11.0 + Math.random() * 23.0;
        snowPositions[i * 3 + 2] = -8.0 + Math.random() * 16.5;

        const r = Math.random();
        if (r > 0.76) {
            snowSizes[i] = 2.9 + Math.random() * 2.2; // BIG unmistakable rotating crystal snowflakes
            snowFallSpeeds[i] = 1.15 + Math.random() * 1.15;
            snowDriftAmps[i] = 0.80 + Math.random() * 1.50;
        } else if (r > 0.34) {
            snowSizes[i] = 1.5 + Math.random() * 1.25; // Medium detailed crystal flakes
            snowFallSpeeds[i] = 0.78 + Math.random() * 0.95;
            snowDriftAmps[i] = 0.55 + Math.random() * 1.20;
        } else {
            snowSizes[i] = 0.75 + Math.random() * 0.65; // Delicate distant flurries
            snowFallSpeeds[i] = 0.45 + Math.random() * 0.65;
            snowDriftAmps[i] = 0.35 + Math.random() * 0.85;
        }

        snowSeeds[i] = Math.random() * 100.0;
        snowVariants[i] = Math.floor(Math.random() * 4);
    }

    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
    snowGeo.setAttribute('aSize', new THREE.BufferAttribute(snowSizes, 1));
    snowGeo.setAttribute('aSeed', new THREE.BufferAttribute(snowSeeds, 1));
    snowGeo.setAttribute('aFallSpeed', new THREE.BufferAttribute(snowFallSpeeds, 1));
    snowGeo.setAttribute('aDriftAmp', new THREE.BufferAttribute(snowDriftAmps, 1));
    snowGeo.setAttribute('aVariant', new THREE.BufferAttribute(snowVariants, 1));

    const snowMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0.0 },
            uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.5) },
            uBass: { value: 0.0 },
            uOpacity: { value: 1.0 },
            uAtlas: { value: snowflakeAtlas }
        },
        vertexShader: FastSnowfallShader.vertexShader,
        fragmentShader: FastSnowfallShader.fragmentShader,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
    });

    const snowPoints = new THREE.Points(snowGeo, snowMat);
    parentGroup.add(snowPoints);

    // 5. Smooth Shaded 2D Rising Snow Covering along bottom of screen with impact puffs
    // Spans y: -9.65 (below bottom bezel) up to -3.25 so the rising blanket is unmistakable!
    const snowBankGeo = new THREE.PlaneGeometry(44, 6.4, 1, 1);
    const snowBankMat = new THREE.ShaderMaterial({
        uniforms: {
            uSnowRise: { value: 0.16 },
            uTime: { value: 0.0 },
            uOpacity: { value: 0.96 }
        },
        vertexShader: SubtleSnowBank2DShader.vertexShader,
        fragmentShader: SubtleSnowBank2DShader.fragmentShader,
        transparent: true,
        depthWrite: false
    });

    const snowBankMesh = new THREE.Mesh(snowBankGeo, snowBankMat);
    snowBankMesh.position.set(0, -6.45, 0.8);
    snowBankMesh.renderOrder = 2;
    parentGroup.add(snowBankMesh);

    // Progressive accumulation state (visible fresh covering immediately, rising steadily over ~45s)
    let snowProgress = 0.16;
    const SNOW_RISE_RATE = 0.0185;

    function resetSnowFloor() {
        snowProgress = 0.16;
        snowBankMat.uniforms.uSnowRise.value = snowProgress;
        baubleSnowCapMat.uniforms.uSnowStick.value = 0.0;
    }

    // 6. Apply Palette & Visibility Configuration
    function applyPaletteAndVisibility() {
        const pal = HANGING_PALETTES[config.palette] || HANGING_PALETTES.jewel_festive;
        const count = Number(config.baubleCount) || 13;
        const showEtch = config.showSnowflakesOnBaubles !== false;
        const showSnow = config.showSnow !== false;

        ['a', 'b', 'c', 'd'].forEach(role => {
            const mat = roleMaterials[role];
            const style = pal[role] || pal.a;
            mat.color.copy(style.base);
            mat.emissive.copy(style.emissive);
            mat.metalness = style.metalness;
            mat.roughness = style.roughness;
            mat.emissiveMap = showEtch ? emissiveMap : null;
            mat.emissiveIntensity = showEtch ? 0.90 : 0.16;
            mat.needsUpdate = true;
        });

        for (let i = 0; i < baubles.length; i++) {
            baubles[i].pivot.visible = (count >= baubles[i].spec.minCount);
            baubles[i].snowCapMesh.visible = showSnow;
        }

        snowPoints.visible = showSnow;
        snowBankMesh.visible = config.showSnowFloor !== false;
    }

    applyPaletteAndVisibility();

    // 7. Live Config Updater
    function updateConfig(newCfg) {
        if (!newCfg || typeof newCfg !== 'object') return;
        if (newCfg.palette !== undefined && HANGING_PALETTES[newCfg.palette]) {
            config.palette = newCfg.palette;
        }
        if (newCfg.baubleCount !== undefined) {
            const n = Number(newCfg.baubleCount);
            config.baubleCount = (n === 7 || n === 13 || n === 16) ? n : 13;
        }
        if (newCfg.showSnowflakesOnBaubles !== undefined) {
            config.showSnowflakesOnBaubles = Boolean(newCfg.showSnowflakesOnBaubles);
        }
        if (newCfg.showSnow !== undefined) {
            config.showSnow = Boolean(newCfg.showSnow);
        }
        if (newCfg.showSnowFloor !== undefined) {
            config.showSnowFloor = Boolean(newCfg.showSnowFloor);
        }
        applyPaletteAndVisibility();
    }

    // 8. Ultra-Lightweight Per-Frame Animation Loop (60 FPS locked)
    let localTime = 0.0;
    let smoothedBass = 0.0;

    function update(delta, elapsedTime, audio) {
        const dt = Math.min(delta || 0.016, 0.08);
        localTime += dt;

        const rawBass = (audio && typeof audio.bassImpact === 'number') ? audio.bassImpact : 0.0;
        smoothedBass += (rawBass - smoothedBass) * 0.14;

        rimLight.intensity = 2.2 + smoothedBass * 0.5;

        // Animate each hanging bauble pendulum & axial spin
        for (let i = 0; i < baubles.length; i++) {
            const b = baubles[i];
            if (!b.pivot.visible) continue;

            const s = b.spec;
            b.pivot.rotation.z = Math.sin(localTime * s.swayFreq + s.phase) * s.swayAmp * (1.0 + smoothedBass * 0.28);
            b.pivot.rotation.x = Math.cos(localTime * (s.swayFreq * 0.72) + s.phase * 1.4) * (s.swayAmp * 0.45);
            b.spinGroup.rotation.y += dt * s.spinSpeed * (1.0 + smoothedBass * 0.18);
        }

        // Update falling snowflakes & progressive sticking snow accumulation
        if (snowPoints.visible) {
            snowMat.uniforms.uTime.value = localTime;
            snowMat.uniforms.uBass.value = smoothedBass;

            if (snowProgress < 1.0) {
                snowProgress = Math.min(1.0, snowProgress + dt * SNOW_RISE_RATE);
            }
            // Snow sticks onto baubles progressively as flakes fall onto them
            baubleSnowCapMat.uniforms.uTime.value = localTime;
            baubleSnowCapMat.uniforms.uSnowStick.value = Math.min(0.92, Math.max(0.0, (snowProgress - 0.16) * 1.25));
        }

        // Update subtle 2D shaded rising snow floor
        if (snowBankMesh.visible) {
            snowBankMat.uniforms.uTime.value = localTime;
            snowBankMat.uniforms.uSnowRise.value = snowProgress;
        }
    }

    return {
        update,
        updateConfig,
        resetSnowFloor,
        getConfig: () => ({ ...config })
    };
}
