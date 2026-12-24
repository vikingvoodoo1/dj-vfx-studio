// =============================================================================
// PHOTOREALISTIC CHRISTMAS PINE GARLAND & VINTAGE SCALLOPED CRYSTAL BELL LIGHTS
// (src/vfx/textures-christmas-garland.js)
//
// Pre-bakes a lush, botanical 2400x600 static evergreen Nordmann Fir garland
// woven with twisted dark-green wiring and 22 vintage scalloped flower-bell
// ("Pifco") fairy lights in classic Sapphire Blue, Emerald Green, Amber Gold,
// and Ruby Crimson — complete with individual tapered pine needles, woody brown
// stems, ruffled beaded crystal shades, inner glowing filament tips, and local
// coloured light bounce onto surrounding needles.
//
// Baked ONCE at scene init -> ZERO per-frame CanvasTexture uploads (60 FPS!).
// =============================================================================

import * as THREE from 'three';

export const BULB_PALETTE = [
    {
        name: 'blue',
        hex: 0x3b82ff,
        core: '#f4f9ff',
        inner: '#8cc4ff',
        shade: '#2668ff',
        deep: '#1034b8',
        spill: 'rgba(42, 118, 255, 0.34)',
        rgb: [0.24, 0.56, 1.0]
    },
    {
        name: 'green',
        hex: 0x1ee868,
        core: '#f2fff6',
        inner: '#7dffab',
        shade: '#16d658',
        deep: '#0a7a30',
        spill: 'rgba(26, 232, 98, 0.32)',
        rgb: [0.12, 0.94, 0.42]
    },
    {
        name: 'gold',
        hex: 0xffb319,
        core: '#fffdf0',
        inner: '#ffe678',
        shade: '#ff9e08',
        deep: '#b85a00',
        spill: 'rgba(255, 178, 24, 0.34)',
        rgb: [1.0, 0.72, 0.12]
    },
    {
        name: 'red',
        hex: 0xff261e,
        core: '#fff2e8',
        inner: '#ff7b5c',
        shade: '#f51b14',
        deep: '#8c0808',
        spill: 'rgba(255, 38, 26, 0.34)',
        rgb: [1.0, 0.18, 0.14]
    }
];

// Deterministic PRNG so the botanical pine garland renders identically every launch
function createRng(seed = 20261225) {
    let s = seed >>> 0;
    return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
    };
}

/**
 * Evaluates the graceful festive swag height across [0..1] X so the garland
 * drapes luxuriously down the corners & subtle scalloped arches while staying
 * cleanly framed across the top of the screen.
 */
function evalGarlandSpineY(u, H) {
    // Rich corners + 3 graceful festoon swags framing the top bezel cleanly above Deck 1/2 titles
    const edgeDrop = Math.pow(Math.abs(u - 0.5) * 2.0, 2.4) * (H * 0.24);
    const swagWave = Math.abs(Math.sin(u * Math.PI * 3.0)) * (H * 0.12);
    return H * 0.18 + edgeDrop + swagWave;
}

/**
 * Strokes a realistic Nordmann Fir pine twig packed with individual tapered
 * evergreen needles radiating in authentic herringbone V-whorls.
 */
export function drawNordmannTwig(ctx, x0, y0, angle, length, depthLayer, rng, tintColor = null) {
    const segs = 5;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const curveSign = (rng() - 0.5) * 0.24;

    // 1. Woody reddish-brown pine stem
    ctx.save();
    ctx.strokeStyle = depthLayer === 0 ? '#160d07' : (depthLayer === 1 ? '#2b1a0e' : '#3d2514');
    ctx.lineWidth = depthLayer === 0 ? 5.2 : (depthLayer === 1 ? 3.8 : 2.8);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    const midX = x0 + dx * length * 0.52 - dy * length * curveSign;
    const midY = y0 + dy * length * 0.52 + dx * length * curveSign;
    const endX = x0 + dx * length;
    const endY = y0 + dy * length;
    ctx.quadraticCurveTo(midX, midY, endX, endY);
    ctx.stroke();

    // 2. Dense individual tapered Nordmann Fir needles along both sides + top whorl
    const needlePairs = Math.max(14, Math.floor(length * (depthLayer === 2 ? 0.52 : 0.44)));
    const darkPalette = ['#04130a', '#061c0e', '#0a2614', '#0d3119'];
    const midPalette  = ['#0c2f18', '#124021', '#184e28', '#1f5e32', '#266a3a'];
    const heroPalette = ['#154624', '#1f5e31', '#29723c', '#378246', '#4c9457', '#66a869'];
    const pal = depthLayer === 0 ? darkPalette : (depthLayer === 1 ? midPalette : heroPalette);

    for (let i = 0; i <= needlePairs; i++) {
        const t = i / needlePairs;
        const omt = 1 - t;
        // Point along quadratic bezier stem
        const sx = omt * omt * x0 + 2 * omt * t * midX + t * t * endX;
        const sy = omt * omt * y0 + 2 * omt * t * midY + t * t * endY;
        // Tangent angle
        const tx = 2 * omt * (midX - x0) + 2 * t * (endX - midX);
        const ty = 2 * omt * (midY - y0) + 2 * t * (endY - midY);
        const tangAngle = Math.atan2(ty, tx);

        // Taper needle length near base & tip for natural fir sprig silhouette
        const env = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.92 + 0.16);
        const baseLen = (depthLayer === 0 ? 30 : (depthLayer === 1 ? 26 : 23)) * (0.58 + 0.52 * env);

        // Draw left, right, and inner forward-angled needles per whorl node
        for (let side = -1; side <= 1; side += 2) {
            const splay = (0.52 + rng() * 0.46) * side;
            const nAngle = tangAngle + splay;
            const nLen = baseLen * (0.78 + rng() * 0.40);
            const nx = sx + Math.cos(nAngle) * nLen;
            const ny = sy + Math.sin(nAngle) * nLen;
            // Subtle organic droop/bow on each needle
            const cpx = sx + Math.cos(nAngle) * nLen * 0.55 - Math.sin(nAngle) * side * 2.2;
            const cpy = sy + Math.sin(nAngle) * nLen * 0.55 + Math.cos(nAngle) * side * 2.2;

            ctx.strokeStyle = pal[Math.floor(rng() * pal.length)];
            ctx.lineWidth = (depthLayer === 0 ? 2.6 : (depthLayer === 1 ? 2.1 : 1.75)) * (0.8 + rng() * 0.35);
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.quadraticCurveTo(cpx, cpy, nx, ny);
            ctx.stroke();

            // Subtle pale sage/frosted dorsal sheen on hero & mid needles (exact reference look!)
            if (depthLayer >= 1 && rng() > 0.48) {
                ctx.strokeStyle = tintColor || (depthLayer === 2 ? 'rgba(134, 194, 132, 0.46)' : 'rgba(92, 148, 98, 0.30)');
                ctx.lineWidth = 0.85;
                ctx.beginPath();
                ctx.moveTo(sx + Math.cos(nAngle) * nLen * 0.25, sy + Math.sin(nAngle) * nLen * 0.25);
                ctx.lineTo(nx, ny);
                ctx.stroke();
            }
        }

        // Occasional center-top needle sticking slightly toward camera for 3D bottlebrush fullness
        if (depthLayer >= 1 && i % 2 === 0) {
            const fAngle = tangAngle + (rng() - 0.5) * 0.55;
            const fLen = baseLen * (0.48 + rng() * 0.32);
            ctx.strokeStyle = pal[Math.min(pal.length - 1, Math.floor(rng() * pal.length) + 1)];
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx + Math.cos(fAngle) * fLen, sy + Math.sin(fAngle) * fLen);
            ctx.stroke();
        }
    }

    // Rosette crown of crisp needles at the very tip of the twig
    for (let k = -3; k <= 3; k++) {
        const tipA = angle + k * 0.26 + (rng() - 0.5) * 0.1;
        const tipL = (12 + rng() * 11) * (1.0 - Math.abs(k) * 0.08);
        ctx.strokeStyle = pal[Math.min(pal.length - 1, pal.length - 1 - (Math.abs(k) % 2))];
        ctx.lineWidth = 1.65;
        ctx.beginPath();
        ctx.moveTo(endX, endY);
        ctx.lineTo(endX + Math.cos(tipA) * tipL, endY + Math.sin(tipA) * tipL);
        ctx.stroke();
    }
    ctx.restore();
}

/**
 * Draws a photorealistic Vintage Scalloped Crystal Bell ("Pifco" flower-shade)
 * Christmas fairy light matching the user's reference photo:
 *   - Matte charcoal-green ribbed plastic lamp holder socket + wire entry
 *   - Translucent fluted scalloped bell shade with ruffled 9-petal edge & beaded
 *     embossed crystal dimples catching specular light
 *   - Elongated pointed inner filament glass bulb protruding below the skirt
 *   - Soft colour bounce onto surrounding pine needles (painted onto both base & glow maps)
 */
export function drawVintageBellLight(baseCtx, glowCtx, x, y, tiltRad, scale, colorSpec, facingFront = false) {
    // 1. Soft coloured light spill onto the pine needles directly behind the bulb
    const targets = glowCtx ? [baseCtx, glowCtx] : [baseCtx];
    for (const targetCtx of targets) {
        const isGlow = (targetCtx === glowCtx);
        targetCtx.save();
        targetCtx.globalCompositeOperation = isGlow ? 'lighter' : 'screen';
        const spillR = (isGlow ? 92 : 98) * scale;
        const spGrad = targetCtx.createRadialGradient(x, y + 18 * scale, 4 * scale, x, y + 18 * scale, spillR);
        spGrad.addColorStop(0.0, colorSpec.spill);
        spGrad.addColorStop(0.45, colorSpec.spill);
        spGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
        targetCtx.fillStyle = spGrad;
        targetCtx.beginPath();
        targetCtx.arc(x, y + 18 * scale, spillR, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.restore();
    }

    if (facingFront) {
        // Front-facing scalloped crystal rosette bell (like the glowing amber bell on the left of the reference photo!)
        baseCtx.save();
        baseCtx.translate(x, y + 14 * scale);
        baseCtx.scale(scale, scale);

        const outerR = 30;
        const scallops = 12;

        // Outer scalloped ruffled crystal flower perimeter
        baseCtx.beginPath();
        for (let i = 0; i <= scallops * 6; i++) {
            const a = (i / (scallops * 6)) * Math.PI * 2;
            const ruffle = 1.0 + 0.12 * Math.cos(a * scallops);
            const px = Math.cos(a) * outerR * ruffle;
            const py = Math.sin(a) * outerR * ruffle;
            if (i === 0) baseCtx.moveTo(px, py);
            else baseCtx.lineTo(px, py);
        }
        baseCtx.closePath();

        const bellGrad = baseCtx.createRadialGradient(0, 0, 3, 0, 0, outerR * 1.15);
        bellGrad.addColorStop(0.0, colorSpec.core);
        bellGrad.addColorStop(0.36, colorSpec.inner);
        bellGrad.addColorStop(0.75, colorSpec.shade);
        bellGrad.addColorStop(1.0, colorSpec.deep);
        baseCtx.fillStyle = bellGrad;
        baseCtx.fill();
        baseCtx.lineWidth = 1.5;
        baseCtx.strokeStyle = colorSpec.inner;
        baseCtx.stroke();

        // Concentric rings of embossed crystal dimples / beads
        for (let ring = 0; ring < 2; ring++) {
            const rRing = ring === 0 ? 17 : 25;
            const nBeads = ring === 0 ? 10 : 12;
            for (let b = 0; b < nBeads; b++) {
                const a = (b / nBeads) * Math.PI * 2 + ring * 0.25;
                const bx = Math.cos(a) * rRing;
                const by = Math.sin(a) * rRing;
                baseCtx.fillStyle = 'rgba(255,255,255,0.58)';
                baseCtx.beginPath();
                baseCtx.arc(bx, by, ring === 0 ? 2.4 : 2.8, 0, Math.PI * 2);
                baseCtx.fill();
                baseCtx.strokeStyle = colorSpec.deep;
                baseCtx.lineWidth = 0.7;
                baseCtx.stroke();
            }
        }

        // White-hot inner glass bulb tip in dead center
        const tipGrad = baseCtx.createRadialGradient(0, 0, 1, 0, 0, 12);
        tipGrad.addColorStop(0.0, '#ffffff');
        tipGrad.addColorStop(0.55, colorSpec.core);
        tipGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
        baseCtx.fillStyle = tipGrad;
        baseCtx.beginPath();
        baseCtx.arc(0, 0, 12, 0, Math.PI * 2);
        baseCtx.fill();
        baseCtx.restore();

        // Mirror luminous core into glowCtx (when provided)
        if (glowCtx) {
            glowCtx.save();
            glowCtx.globalCompositeOperation = 'lighter';
            const gC = glowCtx.createRadialGradient(x, y + 14 * scale, 2, x, y + 14 * scale, 36 * scale);
            gC.addColorStop(0.0, '#ffffff');
            gC.addColorStop(0.32, colorSpec.inner);
            gC.addColorStop(0.75, colorSpec.shade);
            gC.addColorStop(1.0, 'rgba(0,0,0,0)');
            glowCtx.fillStyle = gC;
            glowCtx.beginPath();
            glowCtx.arc(x, y + 14 * scale, 36 * scale, 0, Math.PI * 2);
            glowCtx.fill();
            glowCtx.restore();
        }
        return;
    }

    // Standard side-angled hanging scalloped crystal bell light (exact reference silhouette!)
    baseCtx.save();
    baseCtx.translate(x, y);
    baseCtx.rotate(tiltRad);
    baseCtx.scale(scale, scale);

    // 2. Matte Dark Green/Charcoal Cylindrical Lamp Socket (top)
    const sockGrad = baseCtx.createLinearGradient(-10, -24, 10, -24);
    sockGrad.addColorStop(0.0, '#0d1411');
    sockGrad.addColorStop(0.35, '#2b3631');
    sockGrad.addColorStop(0.65, '#19221e');
    sockGrad.addColorStop(1.0, '#090e0c');
    baseCtx.fillStyle = sockGrad;
    baseCtx.beginPath();
    baseCtx.roundRect(-8.5, -24, 17, 25, [4, 4, 2, 2]);
    baseCtx.fill();

    // Subtle socket collar flange right above crystal bell
    baseCtx.fillStyle = '#1f2924';
    baseCtx.fillRect(-10.5, -2, 21, 4.5);

    // 3. Fluted Translucent Scalloped Bell / Flower Shade (flares outward with ruffled skirt)
    baseCtx.save();
    baseCtx.beginPath();
    // Left neck -> flaring bell wall -> ruffled 7-scallop wavy bottom skirt -> right wall -> right neck
    baseCtx.moveTo(-10, 2);
    baseCtx.bezierCurveTo(-11, 12, -22, 18, -28, 30);
    // Scalloped ruffled petals across the bottom skirt
    const petalCount = 7;
    for (let p = 0; p < petalCount; p++) {
        const u0 = p / petalCount;
        const u1 = (p + 1) / petalCount;
        const um = (u0 + u1) * 0.5;
        const px0 = -28 + u0 * 56;
        const px1 = -28 + u1 * 56;
        const pxm = -28 + um * 56;
        const arch0 = Math.sin(u0 * Math.PI) * 5.5;
        const arch1 = Math.sin(u1 * Math.PI) * 5.5;
        const archM = Math.sin(um * Math.PI) * 6.5;
        const py0 = 30 + arch0;
        const py1 = 30 + arch1;
        const pym = 36.5 + archM;
        baseCtx.quadraticCurveTo(pxm, pym, px1, py1);
    }
    baseCtx.bezierCurveTo(22, 18, 11, 12, 10, 2);
    baseCtx.closePath();

    // Luminous internal stained-crystal gradient (bright glowing throat -> rich jewel petals)
    const shadeGrad = baseCtx.createRadialGradient(0, 12, 2, 0, 22, 34);
    shadeGrad.addColorStop(0.0, colorSpec.core);
    shadeGrad.addColorStop(0.28, colorSpec.inner);
    shadeGrad.addColorStop(0.68, colorSpec.shade);
    shadeGrad.addColorStop(1.0, colorSpec.deep);
    baseCtx.fillStyle = shadeGrad;
    baseCtx.globalAlpha = 0.90;
    baseCtx.fill();

    // Crisp translucent crystal rim highlight
    baseCtx.globalAlpha = 0.92;
    baseCtx.lineWidth = 1.3;
    baseCtx.strokeStyle = colorSpec.inner;
    baseCtx.stroke();

    // Vertical fluted crystal ribs + beaded dewdrop dimples along each flute (iconic vintage detail!)
    for (let r = -3; r <= 3; r++) {
        const frac = r / 3.2;
        const topX = frac * 9.5;
        const botX = frac * 25.5;
        const botY = 33 + (1.0 - Math.abs(frac)) * 5.0;

        // Translucent flute highlight ridge
        baseCtx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
        baseCtx.lineWidth = 1.25;
        baseCtx.beginPath();
        baseCtx.moveTo(topX, 3);
        baseCtx.quadraticCurveTo(topX * 1.4, 17, botX, botY);
        baseCtx.stroke();

        // 3 embossed beaded crystal dimples descending each flute
        for (let d = 0; d < 3; d++) {
            const dt = 0.35 + d * 0.27;
            const bx = topX + (botX - topX) * dt;
            const by = 4 + (botY - 4) * dt;
            const br = 1.5 + d * 0.55;
            baseCtx.fillStyle = 'rgba(255, 255, 255, 0.62)';
            baseCtx.beginPath();
            baseCtx.arc(bx, by, br, 0, Math.PI * 2);
            baseCtx.fill();
            baseCtx.strokeStyle = colorSpec.deep;
            baseCtx.lineWidth = 0.55;
            baseCtx.stroke();
        }
    }
    baseCtx.restore();

    // 4. Protruding Pointed Miniature Inner Glass Filament Bulb (extends gracefully past ruffled skirt)
    baseCtx.save();
    baseCtx.beginPath();
    baseCtx.moveTo(-5.2, 10);
    baseCtx.bezierCurveTo(-6.2, 26, -4.6, 39, 0, 48.5);
    baseCtx.bezierCurveTo(4.6, 39, 6.2, 26, 5.2, 10);
    baseCtx.closePath();

    const innerBulbGrad = baseCtx.createRadialGradient(0, 22, 1, 0, 28, 22);
    innerBulbGrad.addColorStop(0.0, '#ffffff');
    innerBulbGrad.addColorStop(0.35, colorSpec.core);
    innerBulbGrad.addColorStop(0.75, colorSpec.inner);
    innerBulbGrad.addColorStop(1.0, colorSpec.shade);
    baseCtx.fillStyle = innerBulbGrad;
    baseCtx.fill();
    baseCtx.lineWidth = 0.9;
    baseCtx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    baseCtx.stroke();

    // Tiny white-hot vertical filament core inside the glass bulb
    baseCtx.strokeStyle = '#ffffff';
    baseCtx.lineWidth = 2.2;
    baseCtx.lineCap = 'round';
    baseCtx.beginPath();
    baseCtx.moveTo(0, 14);
    baseCtx.lineTo(0, 31);
    baseCtx.stroke();

    // Specular bead glint at the very pointed glass tip
    baseCtx.fillStyle = '#ffffff';
    baseCtx.beginPath();
    baseCtx.arc(0, 45.5, 1.8, 0, Math.PI * 2);
    baseCtx.fill();
    baseCtx.restore();
    baseCtx.restore();

    // 5. Mirror subtle jewel-coloured bell glow into additive glowCtx (when provided)
    if (glowCtx) {
        glowCtx.save();
        glowCtx.translate(x, y);
        glowCtx.rotate(tiltRad);
        glowCtx.scale(scale, scale);
        glowCtx.globalCompositeOperation = 'lighter';

        const gHalo = glowCtx.createRadialGradient(0, 22, 1, 0, 24, 34);
        gHalo.addColorStop(0.0, colorSpec.core);
        gHalo.addColorStop(0.28, colorSpec.inner);
        gHalo.addColorStop(0.62, colorSpec.shade);
        gHalo.addColorStop(1.0, 'rgba(0,0,0,0)');
        glowCtx.fillStyle = gHalo;
        glowCtx.beginPath();
        glowCtx.arc(0, 24, 34, 0, Math.PI * 2);
        glowCtx.fill();
        glowCtx.restore();
    }
}

/**
 * Generates the complete paired high-resolution Pine Garland & Vintage Bell Lights
 * texture set ONCE at init.
 *
 * Returns:
 *   - garlandBaseTex: 2400x600 RGBA CanvasTexture (evergreen boughs, wires, 22 detailed bells)
 *   - garlandGlowTex: 2400x600 RGBA CanvasTexture (paired emissive bell cores & needle bounce)
 *   - bulbAnchors:    Array<{ u, v, colorRgb, phase }> for GPU twinkling specular star glints
 */
export function createChristmasGarlandTextures() {
    // 1920x360 crisp 1:1 1080p bezel resolution (2.1x lower GPU texture bandwidth vs 2400x600!)
    const W = 1920;
    const H = 360;
    const rng = createRng(20261225);

    const baseCanvas = document.createElement('canvas');
    baseCanvas.width = W;
    baseCanvas.height = H;
    const ctx = baseCanvas.getContext('2d');

    const glowCanvas = document.createElement('canvas');
    glowCanvas.width = W;
    glowCanvas.height = H;
    const glowCtx = glowCanvas.getContext('2d');

    // -------------------------------------------------------------------------
    // LAYER 1: Deep Shadow Back-Boughs (Creates rich lush evergreen volume)
    // -------------------------------------------------------------------------
    for (let i = 0; i < 60; i++) {
        const u = (i + (rng() - 0.5) * 0.6) / 59;
        const bx = u * W;
        const spineY = evalGarlandSpineY(u, H);
        const by = spineY - 24 + (rng() - 0.5) * 42;
        const outAngle = (u < 0.5 ? 0.15 : Math.PI - 0.15) + (rng() - 0.5) * 1.55;
        const len = 88 + rng() * 78;
        drawNordmannTwig(ctx, bx, by, outAngle, len, 0, rng);
    }

    // Dense upper canopy fill right across the full top border (zero dark gaps along top edge!)
    for (let i = 0; i < 64; i++) {
        const u = i / 63;
        const bx = u * W;
        const by = -10 + rng() * 36;
        const angle = (Math.PI * 0.5) + (rng() - 0.5) * 1.85;
        drawNordmannTwig(ctx, bx, by, angle, 68 + rng() * 58, i % 3 === 0 ? 1 : 0, rng);
    }

    // -------------------------------------------------------------------------
    // LAYER 2: Mid-Layer Lush Nordmann Fir Branches (Sweeping festoon contour)
    // -------------------------------------------------------------------------
    for (let i = 0; i < 68; i++) {
        const u = (i + (rng() - 0.5) * 0.5) / 67;
        const bx = u * W;
        const spineY = evalGarlandSpineY(u, H);
        const by = spineY - 12 + (rng() - 0.5) * 38;
        const droop = Math.PI * 0.5 + (rng() - 0.5) * 2.15;
        const len = 76 + rng() * 68;
        drawNordmannTwig(ctx, bx, by, droop, len, 1, rng);
    }

    // Extra lush drooping evergreen corner sprays framing the left & right edges
    for (const side of [-1, 1]) {
        for (let k = 0; k < 12; k++) {
            const bx = side < 0 ? (rng() * 240) : (W - rng() * 240);
            const by = 28 + k * 14 + rng() * 20;
            const ang = (side < 0 ? 0.65 : Math.PI - 0.65) + (rng() - 0.5) * 0.85;
            drawNordmannTwig(ctx, bx, by, ang, 82 + rng() * 64, k < 6 ? 1 : 2, rng);
        }
    }

    // -------------------------------------------------------------------------
    // LAYER 3: Looped Dark-Green Twisted Fairy Light Wires weaving across boughs
    // -------------------------------------------------------------------------
    ctx.save();
    for (let strand = 0; strand < 2; strand++) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const pts = [];
        const steps = 26;
        for (let s = 0; s <= steps; s++) {
            const u = s / steps;
            const wx = u * W;
            const wy = evalGarlandSpineY(u, H) + (strand === 0 ? 8 : 30) + Math.sin(u * Math.PI * 11 + strand * 2.1) * 16;
            pts.push([wx, wy]);
        }
        // Dark wire body
        ctx.strokeStyle = '#0c130f';
        ctx.lineWidth = strand === 0 ? 4.2 : 3.4;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let s = 1; s < pts.length; s++) {
            const mx = (pts[s - 1][0] + pts[s][0]) * 0.5;
            const my = (pts[s - 1][1] + pts[s][1]) * 0.5;
            ctx.quadraticCurveTo(pts[s - 1][0], pts[s - 1][1], mx, my);
        }
        ctx.stroke();

        // Subtle glossy cable rim specular
        ctx.strokeStyle = 'rgba(72, 108, 86, 0.42)';
        ctx.lineWidth = 1.0;
        ctx.stroke();
    }
    ctx.restore();

    // -------------------------------------------------------------------------
    // LAYER 4: Hero Foreground Pine Sprigs (Crisp individual needle detail)
    // -------------------------------------------------------------------------
    for (let i = 0; i < 54; i++) {
        const u = (i + (rng() - 0.5) * 0.45) / 53;
        const bx = u * W;
        const spineY = evalGarlandSpineY(u, H);
        const by = spineY - 14 + (rng() - 0.5) * 32;
        const ang = (Math.PI * 0.5) + (rng() - 0.5) * 2.25;
        drawNordmannTwig(ctx, bx, by, ang, 60 + rng() * 54, 2, rng);
    }

    // -------------------------------------------------------------------------
    // LAYER 5: 22 Photorealistic Vintage Scalloped Crystal Bell Fairy Lights!
    // -------------------------------------------------------------------------
    const bulbAnchors = [];
    const BULB_COUNT = 22;
    for (let i = 0; i < BULB_COUNT; i++) {
        const u = 0.032 + (i / (BULB_COUNT - 1)) * 0.936 + (rng() - 0.5) * 0.016;
        const bx = u * W;
        const spineY = evalGarlandSpineY(u, H);
        const isLowerTier = (i % 2 === 1);
        const by = spineY + (isLowerTier ? 30 + rng() * 20 : 4 + rng() * 16);

        // Classic 4-colour multi cycle (Sapphire Blue, Emerald Green, Amber Gold, Ruby Crimson)
        const colorSpec = BULB_PALETTE[i % BULB_PALETTE.length];
        const tiltRad = (rng() - 0.5) * 0.88; // Natural varied angles like photo!
        const scale = (isLowerTier ? 0.96 : 0.84) + rng() * 0.12;
        const facingFront = (i === 4 || i === 15); // 2 glowing front-facing rosette bells like the reference photo!

        // Small dark wire loop feeding straight into the top of the lamp socket
        ctx.save();
        ctx.strokeStyle = '#0c130f';
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        const sockTopX = bx + Math.sin(tiltRad) * 20 * scale;
        const sockTopY = by - Math.cos(tiltRad) * 20 * scale;
        ctx.moveTo(sockTopX - 30, sockTopY - 18);
        ctx.quadraticCurveTo(sockTopX - 8, sockTopY - 28, sockTopX, sockTopY);
        ctx.quadraticCurveTo(sockTopX + 10, sockTopY - 26, sockTopX + 32, sockTopY - 15);
        ctx.stroke();
        ctx.restore();

        drawVintageBellLight(ctx, glowCtx, bx, by, tiltRad, scale, colorSpec, facingFront);

        // Compute normalized UV of the glowing filament center for GPU twinkle stars
        const filX = bx - Math.sin(tiltRad) * 24 * scale;
        const filY = by + Math.cos(tiltRad) * (facingFront ? 14 : 24) * scale;
        bulbAnchors.push({
            u: filX / W,
            v: 1.0 - (filY / H),
            colorRgb: colorSpec.rgb,
            colorOrder: i % BULB_PALETTE.length, // 0=Blue, 1=Green, 2=Gold, 3=Red
            phase: i * 1.47 + rng() * 3.14
        });
    }

    // -------------------------------------------------------------------------
    // LAYER 6: Selective Foreground Pine Needles Overlapping Upper Sockets/Wires
    // -------------------------------------------------------------------------
    for (let i = 0; i < 24; i++) {
        const u = (i + 0.35) / 24;
        const bx = u * W;
        const spineY = evalGarlandSpineY(u, H);
        const by = spineY - 20 + rng() * 16;
        const ang = (i % 2 === 0 ? 0.38 : Math.PI - 0.38) + (rng() - 0.5) * 0.45;
        drawNordmannTwig(ctx, bx, by, ang, 46 + rng() * 32, 2, rng);
    }

    const garlandBaseTex = new THREE.CanvasTexture(baseCanvas);
    garlandBaseTex.colorSpace = THREE.SRGBColorSpace;
    garlandBaseTex.minFilter = THREE.LinearMipmapLinearFilter;
    garlandBaseTex.magFilter = THREE.LinearFilter;
    garlandBaseTex.anisotropy = 4;
    garlandBaseTex.needsUpdate = true;

    const garlandGlowTex = new THREE.CanvasTexture(glowCanvas);
    garlandGlowTex.colorSpace = THREE.SRGBColorSpace;
    garlandGlowTex.minFilter = THREE.LinearFilter;
    garlandGlowTex.magFilter = THREE.LinearFilter;
    garlandGlowTex.generateMipmaps = false;
    garlandGlowTex.needsUpdate = true;

    return {
        garlandBaseTex,
        garlandGlowTex,
        bulbAnchors
    };
}
