import * as THREE from 'three';
import { BULB_PALETTE, drawNordmannTwig, drawVintageBellLight } from './textures-christmas-garland.js';
import { drawSantaHat } from './christmas-santa-hat.js';

// =========================================================================
// BOTANICAL ALPINE CONIFERS & GRAND VILLAGE CHRISTMAS TREE TEXTURE ENGINE
// Pre-rendered once at startup onto high-res CanvasTextures (0 per-frame cost!)
// Replaces flat triangular silhouettes with authentic Norway Spruce anatomy:
//   - Curved woody boughs & sub-twigs with feathered needle-spray clusters
//   - Deep interior canopy ambient occlusion & directional moonlight shading
//   - Natural branch-tip snow pillows with glacial-blue shadow undersides
//   - Hyper-detailed 1024x1536 Grand Village Christmas Tree with ~140 feathered
//     spruce limbs, inner warm glow, frosted pinecones, velvet crimson bows,
//     beaded gold/silver garlands woven into boughs, 58 luxury glass baubles,
//     3D faceted Bethlehem star & branch-matched progressive snow blanket!
// =========================================================================

function seededRand(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () {
        s = (s * 16807) % 2147483647;
        return (s - 1) / 2147483646;
    };
}

// -------------------------------------------------------------------------
// Core Botanical Primitive: Single Drooping Feathered Spruce Limb
// Draws a curving conifer branch from (x0,y0) to (x1,y1) with layered dark,
// mid, and moonlit needle-spray shoots plus optional snow cushions on top!
// -------------------------------------------------------------------------
function drawFeatheredSpruceLimb(ctx, x0, y0, x1, y1, thickness, palette, rng, opts = {}) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    if (len < 3) return;

    const sag = (opts.sag !== undefined ? opts.sag : 0.24) * len;
    const cx = (x0 + x1) * 0.5;
    const cy = (y0 + y1) * 0.5 + sag;
    const density = opts.density || 1.0;
    // Higher individual needle density (fine crisp Nordmann Fir needles instead of chunky bars!)
    const needleSteps = Math.max(8, Math.floor((len / 2.2) * density));

    // 1. Subtle inner woody twig spine
    ctx.strokeStyle = palette.wood || '#1c120c';
    ctx.lineWidth = Math.max(1.0, thickness * 0.28);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.stroke();

    // Helper: sample point & tangent along quadratic Bezier limb
    function sampleBezier(t) {
        const omt = 1 - t;
        const px = omt * omt * x0 + 2 * omt * t * cx + t * t * x1;
        const py = omt * omt * y0 + 2 * omt * t * cy + t * t * y1;
        const tx = 2 * omt * (cx - x0) + 2 * t * (x1 - cx);
        const ty = 2 * omt * (cy - y0) + 2 * t * (y1 - cy);
        const ang = Math.atan2(ty, tx);
        return { px, py, ang };
    }

    // 2. Layered Curved Nordmann Fir Pine Needle Sprays (3 tonal depth passes + dorsal sage needle sheen + tip rosette)
    const passes = [
        { col: palette.deep, scale: 1.16, yOff: thickness * 0.16, widthMul: 1.32, skip: 0.0 },
        { col: palette.mid,  scale: 0.96, yOff: 0.0,              widthMul: 1.02, skip: 0.06 },
        { col: palette.lit,  scale: 0.78, yOff: -thickness * 0.12, widthMul: 0.82, skip: 0.20 }
    ];

    for (let p = 0; p < passes.length; p++) {
        const pass = passes[p];
        ctx.strokeStyle = pass.col;
        // Fine crisp botanical needle stroke (capped <= 2.6px so hero trees show thousands of individual needles!)
        ctx.lineWidth = Math.min(2.6, Math.max(1.0, thickness * 0.068 * pass.widthMul));
        ctx.lineCap = 'round';
        ctx.beginPath();

        for (let s = 0; s <= needleSteps; s++) {
            if (pass.skip > 0 && rng() < pass.skip) continue;
            const t = s / needleSteps;
            const env = (0.48 + 0.52 * Math.sin(t * Math.PI * 0.88 + 0.22)) * (1.0 - t * 0.28);
            const { px, py, ang } = sampleBezier(t);
            const nLen = thickness * env * pass.scale * (0.80 + rng() * 0.44);

            // Organic bowed Nordmann fir needles (herringbone V-splay matching the reference garland!)
            const aUp = ang - (0.54 + rng() * 0.40);
            const aDn = ang + (0.60 + rng() * 0.44);
            const bx = px;
            const by = py + pass.yOff;

            const uLen = nLen * 0.90;
            const dLen = nLen * 1.12;
            const ux = bx + Math.cos(aUp) * uLen;
            const uy = by + Math.sin(aUp) * uLen;
            const dxN = bx + Math.cos(aDn) * dLen;
            const dyN = by + Math.sin(aDn) * dLen;

            ctx.moveTo(bx, by);
            ctx.quadraticCurveTo(
                bx + Math.cos(aUp) * uLen * 0.55 - Math.sin(aUp) * 1.8,
                by + Math.sin(aUp) * uLen * 0.55 + Math.cos(aUp) * 1.8,
                ux, uy
            );
            ctx.moveTo(bx, by);
            ctx.quadraticCurveTo(
                bx + Math.cos(aDn) * dLen * 0.55 + Math.sin(aDn) * 2.0,
                by + Math.sin(aDn) * dLen * 0.55 - Math.cos(aDn) * 2.0,
                dxN, dyN
            );
        }
        ctx.stroke();
    }

    // 2b. Crisp Pale Sage-Emerald Dorsal Needle Sheen & Feathery Tip Rosette (Nordmann Fir realism!)
    if (thickness >= 12) {
        ctx.strokeStyle = palette.needleSheen || 'rgba(134, 194, 132, 0.38)';
        ctx.lineWidth = Math.max(0.8, thickness * 0.045);
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let s = 1; s <= needleSteps; s += 2) {
            const t = s / needleSteps;
            const env = (0.48 + 0.52 * Math.sin(t * Math.PI * 0.88 + 0.22)) * (1.0 - t * 0.28);
            const { px, py, ang } = sampleBezier(t);
            const nLen = thickness * env * 0.78 * (0.8 + rng() * 0.35);
            const aUp = ang - (0.55 + rng() * 0.36);
            const aDn = ang + (0.62 + rng() * 0.38);
            ctx.moveTo(px + Math.cos(aUp) * nLen * 0.24, py - thickness * 0.1 + Math.sin(aUp) * nLen * 0.24);
            ctx.lineTo(px + Math.cos(aUp) * nLen * 0.92, py - thickness * 0.1 + Math.sin(aUp) * nLen * 0.92);
            if (rng() > 0.35) {
                ctx.moveTo(px + Math.cos(aDn) * nLen * 0.24, py + Math.sin(aDn) * nLen * 0.24);
                ctx.lineTo(px + Math.cos(aDn) * nLen * 0.96, py + Math.sin(aDn) * nLen * 0.96);
            }
        }
        ctx.stroke();

        // Crisp rosette crown of needles flaring off the limb tip
        const endSample = sampleBezier(0.99);
        ctx.strokeStyle = palette.lit;
        ctx.lineWidth = Math.max(1.0, thickness * 0.08);
        ctx.beginPath();
        for (let k = -3; k <= 3; k++) {
            const tipA = endSample.ang + k * 0.28;
            const tipL = thickness * (0.44 + rng() * 0.26) * (1.0 - Math.abs(k) * 0.08);
            ctx.moveTo(x1, y1);
            ctx.lineTo(x1 + Math.cos(tipA) * tipL, y1 + Math.sin(tipA) * tipL);
        }
        ctx.stroke();
    }

    // 3. Optional organic powdery snow pillow resting along upper spine & outer tip of the limb
    const snowAmt = opts.snowAmt || 0;
    if (snowAmt > 0.05) {
        const clumps = Math.max(2, Math.floor((len / 18) * snowAmt));
        for (let k = 0; k < clumps; k++) {
            const t = 0.18 + (k / Math.max(1, clumps - 1)) * 0.78;
            const { px, py } = sampleBezier(Math.min(0.98, t));
            const rx = Math.max(3.0, thickness * (0.44 + rng() * 0.28) * (1.0 - t * 0.30) * snowAmt);
            const ry = Math.max(1.6, rx * (0.34 + rng() * 0.14));

            // Glacial-blue underside shadow of snow cushion
            ctx.fillStyle = palette.snowShadow || 'rgba(72, 110, 158, 0.56)';
            ctx.beginPath();
            ctx.ellipse(px, py - thickness * 0.04 + ry * 0.35, rx * 1.04, ry * 0.9, (rng() - 0.5) * 0.22, 0, Math.PI * 2);
            ctx.fill();

            // Moonlit snow pillow body
            ctx.fillStyle = palette.snowBody || '#d8ebff';
            ctx.beginPath();
            ctx.ellipse(px, py - thickness * 0.14, rx, ry, (rng() - 0.5) * 0.2, 0, Math.PI * 2);
            ctx.fill();

            // Bright crisp upper snow highlight
            ctx.fillStyle = palette.snowHi || 'rgba(255, 255, 255, 0.88)';
            ctx.beginPath();
            ctx.ellipse(px - rx * 0.16, py - thickness * 0.14 - ry * 0.22, rx * 0.58, ry * 0.44, -0.1, 0, Math.PI * 2);
            ctx.fill();
        }
    }
}

// -------------------------------------------------------------------------
// Core Botanical Tree: Realistic Snow-Laden Alpine Norway Spruce
// Used for both Ski Slope Pines and 3-Depth Alpine Spruce Forest Ridges!
// -------------------------------------------------------------------------
export function drawBotanicalAlpineSpruce(ctx, cx, baseY, h, rng, opts = {}) {
    const depth = opts.depth || 0.0; // 0.0 = crisp foreground, 1.0 = distant misty ridge
    const snowAmt = opts.snowAmt !== undefined ? opts.snowAmt : 0.85;
    const maxW = h * (0.28 + rng() * 0.09);
    const lean = (rng() - 0.5) * h * 0.03;
    const detailScale = opts.detailScale || 1.0;

    // Color palettes shifting naturally into atmospheric glacial blue with distance
    const palette = depth > 0.65
        ? {
            wood: '#141d2a',
            core: '#091a28',
            deep: '#0b2030',
            mid: '#153447',
            lit: '#265066',
            snowShadow: 'rgba(58, 92, 134, 0.52)',
            snowBody: '#9fc0e2',
            snowHi: 'rgba(218, 238, 255, 0.72)'
        }
        : (depth > 0.3
            ? {
                wood: '#1b1411',
                core: '#061c19',
                deep: '#082621',
                mid: '#144136',
                lit: '#26604e',
                snowShadow: 'rgba(66, 102, 148, 0.56)',
                snowBody: '#c4def8',
                snowHi: 'rgba(244, 251, 255, 0.85)'
            }
            : {
                wood: '#281911',
                core: '#04170f',
                deep: '#062417',
                mid: '#11422a',
                lit: '#256642',
                snowShadow: 'rgba(72, 110, 158, 0.62)',
                snowBody: '#dceeff',
                snowHi: 'rgba(255, 255, 255, 0.92)'
            });

    // 1. Tapering Bark-Textured Trunk (slightly visible at base & peeking through upper boughs)
    const trunkW = Math.max(2.2, h * 0.055);
    const trunkGrad = ctx.createLinearGradient(cx - trunkW, baseY, cx + trunkW, baseY);
    trunkGrad.addColorStop(0.0, depth > 0.5 ? '#263448' : '#4a2f20');
    trunkGrad.addColorStop(0.55, palette.wood);
    trunkGrad.addColorStop(1.0, '#0c0908');
    ctx.fillStyle = trunkGrad;
    ctx.beginPath();
    ctx.moveTo(cx - trunkW * 0.72, baseY + 2);
    ctx.lineTo(cx + lean * 0.8 - trunkW * 0.14, baseY - h * 0.88);
    ctx.lineTo(cx + lean * 0.8 + trunkW * 0.14, baseY - h * 0.88);
    ctx.lineTo(cx + trunkW * 0.72, baseY + 2);
    ctx.closePath();
    ctx.fill();

    // 2. Soft Organic Interior Canopy Shadow Core (gives dense 3D mass without rigid triangle edges)
    const coreSteps = Math.max(8, Math.floor(h / 24));
    ctx.fillStyle = palette.core;
    for (let i = 0; i < coreSteps; i++) {
        const t = i / coreSteps; // 0 = bottom, 1 = top
        const y = baseY - h * (0.14 + t * 0.74);
        const x = cx + lean * t;
        const r = maxW * 0.48 * Math.pow(1 - t, 0.88) * (0.85 + rng() * 0.3);
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    // 3. Organic Overlapping Whorls of Drooping Feathered Spruce Limbs (bottom -> top)
    const whorls = Math.max(7, Math.min(20, Math.floor((h / 16) * detailScale)));
    for (let w = 0; w < whorls; w++) {
        const t = w / Math.max(1, whorls - 1); // 0 = lowest wide limbs, 1 = slender leader spire
        const wy = baseY - h * (0.12 + t * 0.83);
        const wx = cx + lean * t;
        // Natural conifer envelope: slightly fuller at lower third, gracefully tapering to slender leader
        const span = maxW * Math.pow(1.0 - t * 0.88, 0.84) * (0.86 + rng() * 0.28);
        const limbThick = Math.max(3.2, (h * 0.048) * (1.0 - t * 0.58));

        // Outward Left Limb (catches brighter moonlight)
        const leftLen = span * (0.88 + rng() * 0.28);
        const leftDrop = limbThick * (0.85 + (1 - t) * 1.1 + rng() * 0.5);
        drawFeatheredSpruceLimb(ctx, wx, wy, wx - leftLen, wy + leftDrop, limbThick, palette, rng, {
            sag: 0.22 + (1 - t) * 0.1,
            density: detailScale * 0.85,
            snowAmt: snowAmt * (0.75 + rng() * 0.45)
        });

        // Outward Right Limb (slightly deeper shadow tone)
        const rightLen = span * (0.86 + rng() * 0.28);
        const rightDrop = limbThick * (0.85 + (1 - t) * 1.1 + rng() * 0.5);
        const rightPalette = { ...palette, lit: palette.mid, snowBody: depth > 0.5 ? '#88aad0' : '#b8d6f4' };
        drawFeatheredSpruceLimb(ctx, wx, wy, wx + rightLen, wy + rightDrop, limbThick, rightPalette, rng, {
            sag: 0.24 + (1 - t) * 0.1,
            density: detailScale * 0.85,
            snowAmt: snowAmt * (0.65 + rng() * 0.4)
        });

        // Foreground Center-Sweeping Drooping Fronds (give round 3D tree depth!)
        if (span > 14 && detailScale >= 0.65) {
            const frontCount = span > 45 ? 2 : 1;
            for (let f = 0; f < frontCount; f++) {
                const side = frontCount === 2 ? (f === 0 ? -0.42 : 0.42) : (rng() - 0.5) * 0.6;
                const fx1 = wx + span * side * (0.75 + rng() * 0.35);
                const fy1 = wy + limbThick * (1.1 + rng() * 0.65);
                drawFeatheredSpruceLimb(ctx, wx, wy + 2, fx1, fy1, limbThick * 0.9, palette, rng, {
                    sag: 0.28,
                    density: detailScale * 0.8,
                    snowAmt: snowAmt * (0.7 + rng() * 0.35)
                });
            }
        }
    }

    // 4. Delicate Pointed Conifer Leader Spire Tip at Crown
    const tipX = cx + lean;
    const tipY = baseY - h;
    drawFeatheredSpruceLimb(ctx, tipX, tipY + h * 0.08, tipX + (rng() - 0.5) * 3, tipY, Math.max(2.6, h * 0.025), palette, rng, {
        sag: 0.0,
        density: detailScale,
        snowAmt: snowAmt * 0.8
    });
}

// =========================================================================
// ALPINE SPRUCE FOREST RIDGE (2048x768) — 3 Depth Layers of Genuine Spruces!
// =========================================================================
export function createBotanicalPineForestTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 2048;
    canvas.height = 768;
    const ctx = canvas.getContext('2d');
    const rng = seededRand(991225);
    ctx.clearRect(0, 0, 2048, 768);

    // Layer 1: Distant misty silver-blue alpine spruces along the back ridge
    for (let x = 18; x < 2036; x += 48) {
        const h = 230 + rng() * 175;
        drawBotanicalAlpineSpruce(ctx, x + (rng() - 0.5) * 26, 725, h, rng, {
            depth: 0.85,
            snowAmt: 0.78,
            detailScale: 0.7
        });
    }

    // Soft atmospheric mountain mist separating back forest from midground trees
    const mistGrad = ctx.createLinearGradient(0, 440, 0, 768);
    mistGrad.addColorStop(0.0, 'rgba(30, 56, 92, 0.0)');
    mistGrad.addColorStop(0.65, 'rgba(42, 74, 118, 0.24)');
    mistGrad.addColorStop(1.0, 'rgba(22, 44, 76, 0.42)');
    ctx.fillStyle = mistGrad;
    ctx.fillRect(0, 440, 2048, 328);

    // Layer 2: Midground dense evergreen spruces
    for (let x = 24; x < 2030; x += 62) {
        const centerFactor = Math.abs((x - 1024) / 1024);
        const h = (190 + centerFactor * 145) + rng() * 115;
        drawBotanicalAlpineSpruce(ctx, x + (rng() - 0.5) * 28, 746, h, rng, {
            depth: 0.42,
            snowAmt: 0.88,
            detailScale: 0.9
        });
    }

    // Layer 3: Hero foreground framing spruces flanking left & right of the village
    for (let x = 34; x < 2014; x += 88) {
        const centerFactor = Math.abs((x - 1024) / 1024);
        if (centerFactor < 0.26 && rng() < 0.55) continue; // Leave cozy visual breathing room behind village lodge!
        const h = (210 + centerFactor * 185) + rng() * 105;
        drawBotanicalAlpineSpruce(ctx, x + (rng() - 0.5) * 30, 764, h, rng, {
            depth: 0.08,
            snowAmt: 0.95,
            detailScale: 1.05
        });
    }

    // Soft horizontal alpha feather at outermost 4% edges so wide panning/rotation never shows a hard box edge
    ctx.globalCompositeOperation = 'destination-in';
    const edgeMask = ctx.createLinearGradient(0, 0, 2048, 0);
    edgeMask.addColorStop(0.0, 'rgba(255,255,255,0)');
    edgeMask.addColorStop(0.045, 'rgba(255,255,255,1)');
    edgeMask.addColorStop(0.955, 'rgba(255,255,255,1)');
    edgeMask.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = edgeMask;
    ctx.fillRect(0, 0, 2048, 768);
    ctx.globalCompositeOperation = 'source-over';

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}


// =========================================================================
// FULL-TREE FOREGROUND FRAMING SNOW-LADEN NORWAY SPRUCE (768x896)
// Built around a complete textured trunk inside the canvas with natural
// tapered feathered boughs extending BOTH left and right — ZERO flat
// rectangular canvas edges when the camera glides or rotates!
// =========================================================================
export function createBotanicalFramingBoughTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 896;
    const ctx = canvas.getContext('2d');
    const rng = seededRand(611225);
    ctx.clearRect(0, 0, 768, 896);

    const macroPalette = {
        wood: '#2e1b11',
        deep: '#041910',
        mid: '#0e3a24',
        lit: '#225e3c',
        snowShadow: 'rgba(68, 106, 152, 0.58)',
        snowBody: '#d9ecff',
        snowHi: 'rgba(255, 255, 255, 0.92)'
    };

    function drawHangingPinecone(px, py, scale) {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(0.18 + (rng() - 0.5) * 0.25);
        ctx.scale(scale, scale);

        ctx.fillStyle = '#331c10';
        ctx.beginPath();
        ctx.ellipse(0, 14, 12, 18, 0, 0, Math.PI * 2);
        ctx.fill();

        for (let row = 0; row < 5; row++) {
            const ry = 2 + row * 6;
            const cols = row === 0 || row === 4 ? 2 : 3;
            for (let c = 0; c < cols; c++) {
                const rx = (c - (cols - 1) * 0.5) * 7.5;
                ctx.fillStyle = row % 2 === 0 ? '#5c3620' : '#4a2a18';
                ctx.beginPath();
                ctx.ellipse(rx, ry, 4.4, 3.2, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = 'rgba(220, 238, 255, 0.42)';
                ctx.beginPath();
                ctx.ellipse(rx - 0.5, ry - 1.2, 3.2, 1.3, 0, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctx.restore();
    }

    // 1. Sturdy Bark-Textured Norway Spruce Trunk anchored organically inside canvas (x = 278)
    const trunkX = 278;
    const trunkGrad = ctx.createLinearGradient(trunkX - 30, 0, trunkX + 32, 0);
    trunkGrad.addColorStop(0.0, '#160d08');
    trunkGrad.addColorStop(0.35, '#3b2417');
    trunkGrad.addColorStop(0.7, '#4f3220');
    trunkGrad.addColorStop(1.0, '#1a100a');
    ctx.fillStyle = trunkGrad;
    ctx.beginPath();
    ctx.moveTo(trunkX - 36, 888);
    ctx.lineTo(trunkX - 16, 180);
    ctx.lineTo(trunkX - 4, 42);
    ctx.lineTo(trunkX + 4, 42);
    ctx.lineTo(trunkX + 18, 180);
    ctx.lineTo(trunkX + 38, 888);
    ctx.closePath();
    ctx.fill();

    // Subtle vertical bark fissures + moonlit highlight strip
    ctx.strokeStyle = 'rgba(18, 10, 6, 0.55)';
    ctx.lineWidth = 2.2;
    for (let f = 0; f < 16; f++) {
        const fx = trunkX - 18 + rng() * 36;
        const fy = 160 + rng() * 640;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx + (rng() - 0.5) * 6, fy + 38 + rng() * 55);
        ctx.stroke();
    }

    // 2. Full Organic Conifer Canopy Whorls growing BOTH Left & Right off the trunk!
    // Left side stays strictly inside x >= 24; Right side reaches gracefully toward the scene (x <= 720)
    const tiers = [
        { y0: 95,  leftLen: 105, rightLen: 165, thick: 28 },
        { y0: 175, leftLen: 160, rightLen: 265, thick: 36 },
        { y0: 270, leftLen: 205, rightLen: 365, thick: 44 },
        { y0: 380, leftLen: 228, rightLen: 410, thick: 48 },
        { y0: 500, leftLen: 232, rightLen: 395, thick: 50 },
        { y0: 625, leftLen: 225, rightLen: 360, thick: 48 },
        { y0: 750, leftLen: 210, rightLen: 325, thick: 44 }
    ];

    for (let b = 0; b < tiers.length; b++) {
        const tg = tiers[b];

        // Outward Left Boughs (natural feathered tips — ZERO clipped vertical line!)
        const lx1 = Math.max(26, trunkX - tg.leftLen);
        const ly1 = tg.y0 + 48 + (b * 6);
        drawFeatheredSpruceLimb(ctx, trunkX - 6, tg.y0, lx1, ly1, tg.thick * 0.92, macroPalette, rng, {
            sag: 0.24,
            density: 1.35,
            snowAmt: 0.44
        });
        // Secondary left Nordmann fir needle shoot
        drawNordmannTwig(ctx, trunkX - tg.leftLen * 0.42, tg.y0 + 20, Math.PI - 0.38, Math.min(130, tg.leftLen * 0.62), 2, rng);

        // Inward Right Framing Boughs (sweeping naturally into the alpine vista with lush botanical Nordmann shoots!)
        const rx1 = Math.min(728, trunkX + tg.rightLen);
        const ry1 = tg.y0 + 54 + (b * 5);
        for (let s = 0; s < 4; s++) {
            const t = 0.18 + s * 0.22;
            const sx0 = trunkX + tg.rightLen * t;
            const sy0 = tg.y0 + (ry1 - tg.y0) * t + Math.sin(t * Math.PI) * 18;
            const dir = s % 2 === 0 ? -1 : 1;
            const subLen = (108 - s * 14) + rng() * 26;
            const ang = (dir < 0 ? -0.40 : 0.58) + (rng() - 0.5) * 0.24;
            drawNordmannTwig(ctx, sx0, sy0, ang, subLen, s < 2 ? 1 : 2, rng);
        }

        drawFeatheredSpruceLimb(ctx, trunkX + 4, tg.y0, rx1, ry1, tg.thick, macroPalette, rng, {
            sag: 0.22,
            density: 1.45,
            snowAmt: 0.48
        });

        // Lush fine Nordmann Fir hero needle shoots sweeping over the lower edge of each framing bough
        drawNordmannTwig(ctx, trunkX + 24, tg.y0 + 18, 0.24 + (b % 2) * 0.12, Math.min(240, tg.rightLen * 0.72), 2, rng);

        // Foreground drooping fronds across trunk for 3D cylindrical tree fullness
        drawFeatheredSpruceLimb(ctx, trunkX, tg.y0 + 6, trunkX + (b % 2 === 0 ? 64 : -58), tg.y0 + 72, tg.thick * 0.78, macroPalette, rng, {
            sag: 0.28,
            density: 1.25,
            snowAmt: 0.38
        });

        // Natural frosted pinecones tucked beneath inner framing limbs
        if (b >= 1 && b <= 5) {
            drawHangingPinecone(trunkX + tg.rightLen * 0.38, tg.y0 + 34, 0.85 + rng() * 0.22);
            if (b >= 2 && b <= 4) {
                drawHangingPinecone(trunkX + tg.rightLen * 0.66, tg.y0 + 48, 0.74 + rng() * 0.18);
            }
        }
    }

    // Crown leader tip at top of spruce
    drawFeatheredSpruceLimb(ctx, trunkX, 118, trunkX + 4, 24, 20, macroPalette, rng, {
        sag: 0.0,
        density: 1.4,
        snowAmt: 0.42
    });

    // 3. Vintage Scalloped Crystal Bell ("Pifco") Fairy Lights woven along the foreground framing spruce!
    // Drawn cleanly in front of the frosted Nordmann Fir sprigs with local needle bounce & looped dark wiring
    const framingBellSpecs = [
        { x: trunkX + 108, y: 196, tilt:  0.22, sc: 0.84, col: 0, front: false },
        { x: trunkX + 235, y: 274, tilt: -0.26, sc: 0.92, col: 2, front: false },
        { x: trunkX + 125, y: 316, tilt:  0.18, sc: 0.96, col: 1, front: false },
        { x: trunkX + 332, y: 404, tilt: -0.30, sc: 1.02, col: 3, front: false },
        { x: trunkX + 188, y: 432, tilt:  0.00, sc: 0.98, col: 2, front: true  },
        { x: trunkX + 312, y: 530, tilt:  0.24, sc: 1.02, col: 0, front: false },
        { x: trunkX + 145, y: 562, tilt: -0.22, sc: 0.96, col: 3, front: false },
        { x: trunkX + 272, y: 662, tilt:  0.18, sc: 0.98, col: 1, front: false },
        { x: trunkX + 158, y: 765, tilt: -0.16, sc: 0.92, col: 2, front: false },
        { x: trunkX + 245, y: 815, tilt:  0.22, sc: 0.90, col: 3, front: false }
    ];

    // Draw dark twisted cable connecting the foreground bells
    ctx.save();
    ctx.strokeStyle = '#0c130f';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(trunkX + 25, 165);
    for (let i = 0; i < framingBellSpecs.length; i++) {
        const b = framingBellSpecs[i];
        const prevX = i === 0 ? trunkX + 25 : framingBellSpecs[i - 1].x;
        const prevY = i === 0 ? 165 : framingBellSpecs[i - 1].y;
        ctx.quadraticCurveTo((prevX + b.x) * 0.5, Math.max(prevY, b.y) + 22, b.x, b.y - 12);
    }
    ctx.stroke();
    ctx.restore();

    for (let i = 0; i < framingBellSpecs.length; i++) {
        const b = framingBellSpecs[i];
        drawVintageBellLight(ctx, null, b.x, b.y, b.tilt, b.sc, BULB_PALETTE[b.col % BULB_PALETTE.length], b.front);
        // Tuck a crisp foreground Nordmann fir twig partially over the top socket so the bell sits INSIDE the branch!
        drawNordmannTwig(ctx, b.x - 42, b.y - 26, 0.25 + (i % 2) * 0.22, 58, 2, rng);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}


// =========================================================================
// SHARED BRANCH BLUEPRINT FOR GRAND VILLAGE CHRISTMAS TREE (1024x1536)
// Ensures the tree texture AND its progressive snow-buildup overlay align
// branch-for-branch & shoot-for-shoot!
// =========================================================================
function generateGrandTreeBlueprint() {
    const rng = seededRand(20261231);
    const cx = 512;
    const baseY = 1320;
    const crownY = 235;
    const treeH = baseY - crownY;
    const maxRadius = 418;
    const whorls = 19;
    const limbs = [];

    for (let w = 0; w < whorls; w++) {
        const t = w / (whorls - 1); // 0 = wide bottom boughs, 1 = slender spire crown
        const wy = baseY - Math.pow(t, 0.95) * treeH;
        // Authentic lush Norway Spruce profile (slightly full lower belly, graceful taper)
        const envRadius = maxRadius * Math.pow(1.0 - t * 0.90, 0.86) * (0.94 + Math.sin(t * 7.5) * 0.05);
        const limbThick = 58 * (1.0 - t * 0.64);
        const branchCount = Math.max(3, Math.round(9 - t * 6));

        for (let b = 0; b < branchCount; b++) {
            // Distribute branches across the full 180° visible hemisphere (-1 left .. 0 front .. +1 right)
            const frac = branchCount === 1 ? 0 : (b / (branchCount - 1)) * 2.0 - 1.0;
            const jitter = (rng() - 0.5) * 0.16;
            const dir = Math.max(-1.05, Math.min(1.05, frac + jitter));
            const isEdge = Math.abs(dir) > 0.62;
            const reach = envRadius * (isEdge ? (0.86 + rng() * 0.24) : (0.58 + rng() * 0.34));
            const x0 = cx + dir * envRadius * 0.14;
            const y0 = wy + (rng() - 0.5) * 14;
            const x1 = cx + dir * reach;
            // Outer branches sweep down slightly then curl up; front branches droop naturally toward viewer
            const drop = (1.0 - t * 0.55) * (isEdge ? (48 + rng() * 34) : (64 + rng() * 36));
            const y1 = y0 + drop;
            // Sort draw order so outer/back limbs draw before foreground center-facing limbs!
            const zOrder = (1.0 - Math.abs(dir)) + t * 0.15;

            limbs.push({
                w, t, x0, y0, x1, y1,
                thick: limbThick * (0.82 + rng() * 0.32),
                dir,
                isEdge,
                zOrder,
                sag: 0.22 + (1.0 - t) * 0.12
            });
        }
    }

    // Sort bottom-to-top per whorl, with back/outer limbs drawn behind front-facing limbs
    limbs.sort((a, b) => (a.w !== b.w ? a.w - b.w : a.zOrder - b.zOrder));
    return { cx, baseY, crownY, treeH, maxRadius, limbs };
}

// =========================================================================
// HYPER-DETAILED GRAND VILLAGE SQUARE CHRISTMAS TREE (1024x1536)
// =========================================================================
export function createBotanicalChristmasTreeTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1536;
    const ctx = canvas.getContext('2d');
    const rng = seededRand(7712259);
    ctx.clearRect(0, 0, 1024, 1536);

    const bp = generateGrandTreeBlueprint();
    const { cx, baseY, crownY, maxRadius, limbs } = bp;

    // 1. Sculpted Moonlit Snow Mound Skirt + Soft Warm Ground Light Spill
    const baseSnow = ctx.createRadialGradient(cx, 1412, 40, cx, 1432, 375);
    baseSnow.addColorStop(0.0, 'rgba(246, 252, 255, 0.96)');
    baseSnow.addColorStop(0.55, 'rgba(182, 214, 246, 0.60)');
    baseSnow.addColorStop(1.0, 'rgba(80, 120, 165, 0.0)');
    ctx.fillStyle = baseSnow;
    ctx.beginPath();
    ctx.ellipse(cx, 1432, 375, 76, 0, 0, Math.PI * 2);
    ctx.fill();

    // Warm golden ambient glow cast from tree onto the snow underneath
    const warmFloor = ctx.createRadialGradient(cx, 1405, 25, cx, 1405, 290);
    warmFloor.addColorStop(0.0, 'rgba(255, 204, 108, 0.34)');
    warmFloor.addColorStop(1.0, 'rgba(255, 160, 50, 0.0)');
    ctx.fillStyle = warmFloor;
    ctx.beginPath();
    ctx.ellipse(cx, 1405, 290, 62, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Furrowed Dark Spruce Trunk with Bark Ridges & Root Flare
    const trunkGrad = ctx.createLinearGradient(cx - 48, 0, cx + 48, 0);
    trunkGrad.addColorStop(0.0, '#5a3622');
    trunkGrad.addColorStop(0.45, '#351e12');
    trunkGrad.addColorStop(1.0, '#160c07');
    ctx.fillStyle = trunkGrad;
    ctx.beginPath();
    ctx.moveTo(cx - 56, 1430);
    ctx.quadraticCurveTo(cx - 44, 1340, cx - 40, 1210);
    ctx.lineTo(cx + 40, 1210);
    ctx.quadraticCurveTo(cx + 44, 1340, cx + 56, 1430);
    ctx.closePath();
    ctx.fill();
    // Vertical bark fissures
    ctx.strokeStyle = 'rgba(12, 6, 4, 0.55)';
    ctx.lineWidth = 3;
    for (let bx = cx - 34; bx <= cx + 34; bx += 11) {
        ctx.beginPath();
        ctx.moveTo(bx, 1225);
        ctx.quadraticCurveTo(bx + (rng() - 0.5) * 6, 1320, bx + (bx - cx) * 0.15, 1425);
        ctx.stroke();
    }

    // 3. Deep Interior Evergreen Canopy Core + Soft Internal Warm Golden Glow
    for (let i = 0; i < 24; i++) {
        const t = i / 23;
        const y = baseY - t * (baseY - crownY - 30);
        const r = maxRadius * 0.58 * Math.pow(1.0 - t * 0.90, 0.85);
        ctx.fillStyle = '#04170d';
        ctx.beginPath();
        ctx.ellipse(cx, y, r, r * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
    }
    // Warm golden inner foliage illumination (so the tree genuinely radiates from within!)
    for (let g = 0; g < 16; g++) {
        const t = 0.08 + (g / 16) * 0.80;
        const gy = baseY - t * (baseY - crownY - 60);
        const maxX = maxRadius * 0.52 * (1.0 - t * 0.82);
        const gx = cx + Math.sin(g * 2.3) * maxX;
        const gr = 110 * (1.0 - t * 0.45);
        const ig = ctx.createRadialGradient(gx, gy, 8, gx, gy, gr);
        ig.addColorStop(0.0, 'rgba(255, 206, 98, 0.34)');
        ig.addColorStop(0.5, 'rgba(220, 140, 42, 0.14)');
        ig.addColorStop(1.0, 'rgba(120, 70, 20, 0.0)');
        ctx.fillStyle = ig;
        ctx.beginPath();
        ctx.arc(gx, gy, gr, 0, Math.PI * 2);
        ctx.fill();
    }

    // Helper: Paint a museum-grade 3D glass ornament (bauble or teardrop finial)
    function drawLuxuryOrnament(bx, by, r, styleIdx, isFinial = false) {
        const palettes = [
            { stops: ['#ffb8c4', '#e31432', '#6a0314'], rim: '#ff8a5c', motif: 'snowflake' }, // Ruby Crimson
            { stops: ['#fffad4', '#f4be36', '#7e4d05'], rim: '#ffe896', motif: 'band' },      // 24k Gold
            { stops: ['#bceaff', '#1782e6', '#072a64'], rim: '#8ce0ff', motif: 'stars' },     // Royal Sapphire
            { stops: ['#ffffff', '#dce8f8', '#4d6078'], rim: '#fff2cc', motif: 'snowflake' }, // Frosted Silver
            { stops: ['#edd0ff', '#8e28e6', '#2e0854'], rim: '#ffb8e8', motif: 'band' },      // Jewel Amethyst
            { stops: ['#b8ffda', '#129854', '#063a1e'], rim: '#ffe48c', motif: 'stars' }      // Emerald Glass
        ];
        const pal = palettes[styleIdx % palettes.length];

        ctx.save();
        // Cast shadow on evergreen needles behind ornament
        ctx.fillStyle = 'rgba(2, 10, 5, 0.54)';
        ctx.beginPath();
        ctx.ellipse(bx + 3, by + 6, r * 1.04, r * (isFinial ? 1.38 : 1.04), 0, 0, Math.PI * 2);
        ctx.fill();

        // Scalloped antique-gold crown cap + hanger hook
        const capY = by - r * (isFinial ? 1.32 : 1.0);
        ctx.strokeStyle = '#ffdf82';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(bx, capY - r * 0.24, r * 0.18, Math.PI, 0);
        ctx.stroke();
        const capGrad = ctx.createLinearGradient(bx - r * 0.3, capY, bx + r * 0.3, capY);
        capGrad.addColorStop(0.0, '#ffe89a');
        capGrad.addColorStop(0.5, '#d49a28');
        capGrad.addColorStop(1.0, '#78500a');
        ctx.fillStyle = capGrad;
        ctx.fillRect(bx - r * 0.3, capY - r * 0.22, r * 0.6, r * 0.32);

        // Glass body (round bauble or sculpted vintage teardrop finial)
        ctx.beginPath();
        if (isFinial) {
            ctx.moveTo(bx, capY + r * 0.05);
            ctx.bezierCurveTo(bx + r * 1.15, by - r * 0.35, bx + r * 0.95, by + r * 0.85, bx, by + r * 1.65);
            ctx.bezierCurveTo(bx - r * 0.95, by + r * 0.85, bx - r * 1.15, by - r * 0.35, bx, capY + r * 0.05);
        } else {
            ctx.arc(bx, by, r, 0, Math.PI * 2);
        }
        ctx.closePath();

        const g = ctx.createRadialGradient(bx - r * 0.34, by - r * 0.36, r * 0.08, bx, by, r * (isFinial ? 1.45 : 1.05));
        g.addColorStop(0.0, pal.stops[0]);
        g.addColorStop(0.35, pal.stops[1]);
        g.addColorStop(0.84, pal.stops[2]);
        g.addColorStop(1.0, '#0d060a');
        ctx.fillStyle = g;
        ctx.fill();

        // Clipped surface filigree & warm bounce light reflection
        ctx.save();
        ctx.clip();
        if (pal.motif === 'band') {
            ctx.strokeStyle = 'rgba(255, 232, 148, 0.72)';
            ctx.lineWidth = Math.max(1.8, r * 0.14);
            ctx.beginPath();
            ctx.arc(bx, by - r * 0.2, r * 0.95, 0.25, Math.PI - 0.25);
            ctx.stroke();
        } else if (pal.motif === 'snowflake' && r > 14) {
            ctx.strokeStyle = 'rgba(255, 245, 215, 0.62)';
            ctx.lineWidth = 1.4;
            for (let k = 0; k < 3; k++) {
                const a = (k * Math.PI) / 3;
                ctx.beginPath();
                ctx.moveTo(bx + Math.cos(a) * r * 0.45, by + Math.sin(a) * r * 0.45);
                ctx.lineTo(bx - Math.cos(a) * r * 0.45, by - Math.sin(a) * r * 0.45);
                ctx.stroke();
            }
        } else if (pal.motif === 'stars') {
            ctx.fillStyle = 'rgba(255, 250, 224, 0.72)';
            ctx.beginPath();
            ctx.arc(bx + r * 0.25, by + r * 0.12, r * 0.11, 0, Math.PI * 2);
            ctx.arc(bx - r * 0.18, by + r * 0.32, r * 0.09, 0, Math.PI * 2);
            ctx.fill();
        }
        // Warm golden bounce rim from nearby tree lights along bottom-right curve
        ctx.strokeStyle = pal.rim;
        ctx.globalAlpha = 0.42;
        ctx.lineWidth = Math.max(1.8, r * 0.16);
        ctx.beginPath();
        ctx.arc(bx, by, r * 0.88, 0.25, Math.PI * 0.72);
        ctx.stroke();
        ctx.globalAlpha = 1.0;
        ctx.restore();

        // Crisp curved glass window specular reflection
        ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.beginPath();
        ctx.ellipse(bx - r * 0.34, by - r * 0.36, r * 0.28, r * 0.16, -0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.beginPath();
        ctx.arc(bx - r * 0.16, by - r * 0.56, r * 0.09, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // Helper: Paint a lush folded crimson velvet ribbon bow with gilded edges & curled tails
    function drawVelvetBow(bx, by, sc) {
        ctx.save();
        ctx.translate(bx, by);
        ctx.scale(sc, sc);

        // Soft drop shadow
        ctx.fillStyle = 'rgba(4, 10, 6, 0.45)';
        ctx.beginPath();
        ctx.ellipse(2, 6, 26, 14, 0, 0, Math.PI * 2);
        ctx.fill();

        // Flowing ribbon tails
        ctx.fillStyle = '#9c0d20';
        ctx.strokeStyle = '#e8ba58';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-4, 4); ctx.quadraticCurveTo(-18, 22, -24, 38);
        ctx.lineTo(-12, 34); ctx.quadraticCurveTo(-8, 20, -1, 8);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(4, 4); ctx.quadraticCurveTo(18, 22, 24, 38);
        ctx.lineTo(12, 34); ctx.quadraticCurveTo(8, 20, 1, 8);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        // Pleated left & right velvet loops
        const loopGrad = ctx.createLinearGradient(-26, -12, 26, 12);
        loopGrad.addColorStop(0.0, '#df1832');
        loopGrad.addColorStop(0.5, '#a80d22');
        loopGrad.addColorStop(1.0, '#6e0614');
        ctx.fillStyle = loopGrad;
        ctx.beginPath();
        ctx.ellipse(-15, -2, 16, 10, -0.25, 0, Math.PI * 2);
        ctx.ellipse(15, -2, 16, 10, 0.25, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();

        // Center velvet knot
        ctx.fillStyle = '#e6223c';
        ctx.beginPath();
        ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.restore();
    }

    // Helper: Paint a natural frosted Alpine pinecone tucked in the needles
    function drawTreePinecone(px, py, sc) {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate((rng() - 0.5) * 0.5);
        ctx.scale(sc, sc);
        ctx.fillStyle = '#3a2012';
        ctx.beginPath();
        ctx.ellipse(0, 0, 10, 15, 0, 0, Math.PI * 2);
        ctx.fill();
        for (let r = -2; r <= 2; r++) {
            ctx.fillStyle = r % 2 === 0 ? '#683e24' : '#4f2c18';
            ctx.beginPath();
            ctx.ellipse(-3, r * 4.5, 5, 2.8, 0.2, 0, Math.PI * 2);
            ctx.ellipse(3, r * 4.5, 5, 2.8, -0.2, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.fillStyle = 'rgba(232, 245, 255, 0.55)';
        ctx.beginPath();
        ctx.ellipse(0, -10, 6.5, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // 4. Paint All ~140 Feathered Spruce Limbs (interleaving draped garlands & warm inner lights!)
    const leftPalette = {
        wood: '#2a1a10',
        deep: '#051c10',
        mid: '#12462a',
        lit: '#266b43',
        snowShadow: 'rgba(66, 102, 148, 0.50)',
        snowBody: '#cde4fa',
        snowHi: 'rgba(250, 254, 255, 0.82)'
    };
    const rightPalette = {
        wood: '#20130c',
        deep: '#03140b',
        mid: '#0c331e',
        lit: '#1b5032',
        snowShadow: 'rgba(54, 88, 130, 0.50)',
        snowBody: '#b4d2f0',
        snowHi: 'rgba(232, 246, 255, 0.72)'
    };

    // Draw back & mid foliage limbs first
    for (let i = 0; i < limbs.length; i++) {
        const L = limbs[i];
        const pal = L.dir <= 0.1 ? leftPalette : rightPalette;
        // Subtle base winter frost only — lush snow buildup is applied via the live GPU shader!
        drawFeatheredSpruceLimb(ctx, L.x0, L.y0, L.x1, L.y1, L.thick, pal, rng, {
            sag: L.sag,
            density: 1.25,
            snowAmt: 0.28
        });

        // Paint subtle warm golden needle glow pools tucked deep inside select boughs
        if (i % 5 === 0) {
            const gx = (L.x0 + L.x1) * 0.55;
            const gy = (L.y0 + L.y1) * 0.55 + L.thick * 0.2;
            const wg = ctx.createRadialGradient(gx, gy, 2, gx, gy, 42);
            wg.addColorStop(0.0, 'rgba(255, 224, 132, 0.36)');
            wg.addColorStop(1.0, 'rgba(255, 170, 50, 0.0)');
            ctx.fillStyle = wg;
            ctx.beginPath();
            ctx.arc(gx, gy, 42, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // Slender feathery conifer spire crown leading up into the golden star
    drawFeatheredSpruceLimb(ctx, cx, crownY + 88, cx, crownY - 26, 24, leftPalette, rng, {
        sag: 0.0,
        density: 1.5,
        snowAmt: 0.32
    });

    // 5. Lush Draped Metallic Gold & Pearl-Bead Garlands (9 Sweeping Catenary Swags!)
    for (let g = 0; g < 9; g++) {
        const t = 0.07 + (g / 8.5) * 0.80;
        const gy = baseY - Math.pow(t, 0.95) * (baseY - crownY) + 14;
        const span = maxRadius * Math.pow(1.0 - t * 0.88, 0.86) * 0.86;
        const xL = cx - span;
        const xR = cx + span;
        const sagY = gy + 58 * (1.0 - t * 0.5);

        // Garland drop shadow onto evergreen boughs
        ctx.strokeStyle = 'rgba(4, 12, 6, 0.45)';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(xL, gy + 5);
        ctx.quadraticCurveTo(cx, sagY + 6, xR, gy - 8);
        ctx.stroke();

        // Warm gilded cord core
        ctx.strokeStyle = g % 2 === 0 ? 'rgba(244, 198, 78, 0.9)' : 'rgba(232, 240, 252, 0.82)';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(xL, gy);
        ctx.quadraticCurveTo(cx, sagY, xR, gy - 12);
        ctx.stroke();

        // Individual glossy metallic gold/silver garland beads
        const beads = Math.max(12, Math.round(34 - t * 22));
        for (let k = 0; k <= beads; k++) {
            const u = k / beads;
            const omu = 1 - u;
            const bx = omu * omu * xL + 2 * omu * u * cx + u * u * xR;
            const by = omu * omu * gy + 2 * omu * u * sagY + u * u * (gy - 12);
            const br = (5.4 - t * 1.8) * (k % 2 === 0 ? 1.0 : 0.72);
            ctx.fillStyle = g % 2 === 0 ? (k % 2 === 0 ? '#fff4be' : '#e6a825') : (k % 2 === 0 ? '#ffffff' : '#b8cee8');
            ctx.beginPath();
            ctx.arc(bx, by, br, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // 6. Tucked Natural Frosted Pinecones (14 across the boughs)
    for (let pc = 0; pc < 14; pc++) {
        const L = limbs[(pc * 9 + 4) % limbs.length];
        drawTreePinecone(
            L.x0 + (L.x1 - L.x0) * 0.65,
            L.y0 + (L.y1 - L.y0) * 0.65 + 10,
            0.85 + (1.0 - L.t) * 0.35
        );
    }

    // 7. 58 Museum-Grade Glass Baubles & Vintage Teardrop Finials hung naturally from bough tips!
    let ornamentIdx = 0;
    for (let i = 0; i < limbs.length; i++) {
        const L = limbs[i];
        // Hang ornaments on ~45% of limbs for rich, balanced, uncluttered spacing
        if (i % 2 !== 0 && !L.isEdge) continue;
        if (ornamentIdx >= 58) break;
        const anchor = L.isEdge ? (0.68 + rng() * 0.22) : (0.52 + rng() * 0.32);
        const ox = L.x0 + (L.x1 - L.x0) * anchor;
        const oy = L.y0 + (L.y1 - L.y0) * anchor + L.thick * 0.32;
        const radius = (22.0 - L.t * 8.5) * (0.85 + rng() * 0.3);
        const isFinial = (ornamentIdx % 6 === 2) && L.t < 0.78;
        drawLuxuryOrnament(ox, oy, radius, ornamentIdx, isFinial);
        ornamentIdx++;
    }

    // 8. 12 Lush Velvet Crimson Ribbon Bows tied onto prominent foreground boughs
    for (let rb = 0; rb < 12; rb++) {
        const t = 0.10 + (rb / 12) * 0.74;
        const by = baseY - Math.pow(t, 0.95) * (baseY - crownY) + 18;
        const spread = maxRadius * Math.pow(1.0 - t * 0.88, 0.86) * 0.68;
        const bx = cx + Math.sin(rb * 2.15 + 0.6) * spread;
        drawVelvetBow(bx, by, 1.08 - t * 0.38);
    }

    // 8b. 48 Photorealistic Vintage Scalloped Crystal Bell ("Pifco") Fairy Lights & Looped Dark Wiring!
    // Woven across 8 sweeping tiers with coloured bounce light illuminating surrounding Nordmann Fir needles
    let bellCounter = 0;
    for (let tier = 0; tier < 8; tier++) {
        const t = 0.06 + (tier / 7.5) * 0.82;
        const ty = baseY - Math.pow(t, 0.95) * (baseY - crownY) + 12;
        const span = maxRadius * Math.pow(1.0 - t * 0.89, 0.86) * 0.85;
        const xL = cx - span;
        const xR = cx + span;
        const sagY = ty + 48 * (1.0 - t * 0.5);

        // Twisted dark-green fairy-light cable looping organically through this bough tier
        ctx.save();
        ctx.strokeStyle = '#0c130f';
        ctx.lineWidth = Math.max(2.0, 3.6 - t * 1.4);
        ctx.beginPath();
        ctx.moveTo(xL, ty + 6);
        ctx.quadraticCurveTo(cx, sagY + 8, xR, ty - 6);
        ctx.stroke();
        ctx.restore();

        const bellsOnTier = Math.max(3, Math.round(9 - tier * 0.85));
        for (let b = 0; b < bellsOnTier; b++) {
            const u = (b + 0.5) / bellsOnTier;
            const omu = 1 - u;
            const bx = omu * omu * xL + 2 * omu * u * cx + u * u * xR + (rng() - 0.5) * 18;
            const by = omu * omu * (ty + 6) + 2 * omu * u * (sagY + 8) + u * u * (ty - 6) + (rng() - 0.5) * 14;
            const sc = (0.90 - t * 0.26) * (0.92 + rng() * 0.18);
            const tilt = (rng() - 0.5) * 0.78;
            const isFrontRosette = (bellCounter % 8 === 3);
            const colorSpec = BULB_PALETTE[bellCounter % BULB_PALETTE.length];

            drawVintageBellLight(ctx, null, bx, by, tilt, sc, colorSpec, isFrontRosette);

            // Tuck crisp Nordmann Fir needles partially over every other socket so bells nestle inside the boughs!
            if (bellCounter % 2 === 0 && t < 0.78) {
                const twigDir = bx < cx ? Math.PI - 0.35 : 0.35;
                drawNordmannTwig(ctx, bx - Math.cos(twigDir) * 26, by - 22, twigDir, 44 * (1.0 - t * 0.3), 2, rng);
            }
            bellCounter++;
        }
    }

    // 9. 3D Faceted Beveled Golden Bethlehem Star Topper
    const sy = crownY - 46;
    const starGlow = ctx.createRadialGradient(cx, sy, 8, cx, sy, 148);
    starGlow.addColorStop(0.0, 'rgba(255, 255, 240, 1.0)');
    starGlow.addColorStop(0.28, 'rgba(255, 224, 118, 0.82)');
    starGlow.addColorStop(0.62, 'rgba(255, 172, 48, 0.28)');
    starGlow.addColorStop(1.0, 'rgba(255, 140, 20, 0.0)');
    ctx.fillStyle = starGlow;
    ctx.beginPath();
    ctx.arc(cx, sy, 148, 0, Math.PI * 2);
    ctx.fill();

    // Soft cross sunburst rays behind star
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 244, 196, 0.68)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, sy - 98); ctx.lineTo(cx, sy + 98);
    ctx.moveTo(cx - 88, sy); ctx.lineTo(cx + 88, sy);
    ctx.stroke();
    ctx.restore();

    // 8-point 3D beveled gold facets (alternating bright champagne & rich burnished gold)
    const starPoints = 8;
    for (let p = 0; p < starPoints; p++) {
        const ang = (p / starPoints) * Math.PI * 2 - Math.PI / 2;
        const outerR = p % 2 === 0 ? 74 : 52;
        const innerAngL = ang - Math.PI / starPoints;
        const innerAngR = ang + Math.PI / starPoints;
        const innerR = 20;

        const tipX = cx + Math.cos(ang) * outerR;
        const tipY = sy + Math.sin(ang) * outerR;
        const inLX = cx + Math.cos(innerAngL) * innerR;
        const inLY = sy + Math.sin(innerAngL) * innerR;
        const inRX = cx + Math.cos(innerAngR) * innerR;
        const inRY = sy + Math.sin(innerAngR) * innerR;

        // Lit left bevel facet
        ctx.fillStyle = '#fff5c2';
        ctx.beginPath();
        ctx.moveTo(cx, sy); ctx.lineTo(tipX, tipY); ctx.lineTo(inLX, inLY);
        ctx.closePath();
        ctx.fill();

        // Warm burnished-gold right bevel facet
        ctx.fillStyle = '#dfa024';
        ctx.beginPath();
        ctx.moveTo(cx, sy); ctx.lineTo(tipX, tipY); ctx.lineTo(inRX, inRY);
        ctx.closePath();
        ctx.fill();
    }
    // Luminous center jewel core
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, sy, 11, 0, Math.PI * 2);
    ctx.fill();

    // 10. Detailed Wrapped Gift Boxes Nestled in Snow Around Trunk
    const gifts = [
        { x: 256, y: 1344, w: 102, h: 78, box: '#c41c2e', side: '#7d0e1a', rib: '#ffd86b' },
        { x: 374, y: 1360, w: 84,  h: 66, box: '#1f5e9c', side: '#103862', rib: '#f5faff' },
        { x: 470, y: 1352, w: 106, h: 74, box: '#1e6e3e', side: '#0f4022', rib: '#e62e3d' },
        { x: 590, y: 1364, w: 88,  h: 64, box: '#d99824', side: '#8a5c0c', rib: '#c41c2e' },
        { x: 690, y: 1348, w: 82,  h: 72, box: '#7826b8', side: '#461270', rib: '#ffe082' }
    ];
    for (const gf of gifts) {
        // Grounded snow shadow
        ctx.fillStyle = 'rgba(18, 36, 62, 0.36)';
        ctx.beginPath();
        ctx.ellipse(gf.x + gf.w * 0.5, gf.y + gf.h + 4, gf.w * 0.58, 9, 0, 0, Math.PI * 2);
        ctx.fill();

        // Gift box body & shaded side
        ctx.fillStyle = gf.box;
        ctx.fillRect(gf.x, gf.y, gf.w, gf.h);
        ctx.fillStyle = gf.side;
        ctx.fillRect(gf.x + gf.w * 0.68, gf.y, gf.w * 0.32, gf.h);
        // Overhanging lid lip
        ctx.fillStyle = gf.box;
        ctx.fillRect(gf.x - 3, gf.y, gf.w + 6, 14);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
        ctx.fillRect(gf.x, gf.y + 14, gf.w, 4);
        // Satin cross-ribbon & multi-loop bow
        ctx.fillStyle = gf.rib;
        ctx.fillRect(gf.x + gf.w * 0.43, gf.y, gf.w * 0.14, gf.h);
        ctx.fillRect(gf.x, gf.y + gf.h * 0.42, gf.w, gf.h * 0.15);
        ctx.beginPath();
        ctx.ellipse(gf.x + gf.w * 0.38, gf.y - 6, 15, 7.5, -0.35, 0, Math.PI * 2);
        ctx.ellipse(gf.x + gf.w * 0.62, gf.y - 6, 15, 7.5, 0.35, 0, Math.PI * 2);
        ctx.fill();
        // Light snow dusting on gift top
        ctx.fillStyle = 'rgba(240, 248, 255, 0.65)';
        ctx.fillRect(gf.x - 2, gf.y - 2, gf.w * 0.38, 4);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}


// =========================================================================
// BRANCH-MATCHED PROGRESSIVE SNOW BLANKET FOR GRAND CHRISTMAS TREE (1024x1536)
// Gathers realistic fluffy snow cushions on every individual spruce limb & tip!
// =========================================================================
export function createBotanicalTreeSnowOverlayTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1536;
    const ctx = canvas.getContext('2d');
    const rng = seededRand(8812299);
    ctx.clearRect(0, 0, 1024, 1536);

    const bp = generateGrandTreeBlueprint();
    const { cx, limbs } = bp;

    // Sculpt soft powdery snow cushions resting naturally along every spruce limb!
    for (let i = 0; i < limbs.length; i++) {
        const L = limbs[i];
        const dx = L.x1 - L.x0;
        const dy = L.y1 - L.y0;
        const len = Math.hypot(dx, dy);
        if (len < 10) continue;

        const qx = (L.x0 + L.x1) * 0.5;
        const qy = (L.y0 + L.y1) * 0.5 + L.sag * len;
        const clumps = Math.max(2, Math.floor(len / 28));

        for (let k = 0; k < clumps; k++) {
            const u = 0.24 + (k / Math.max(1, clumps - 1)) * 0.72;
            const omu = 1 - u;
            const px = omu * omu * L.x0 + 2 * omu * u * qx + u * u * L.x1;
            const py = omu * omu * L.y0 + 2 * omu * u * qy + u * u * L.y1;
            const rx = Math.max(9, L.thick * (0.48 + rng() * 0.32) * (1.0 - u * 0.22));
            const ry = Math.max(4.5, rx * 0.44);

            // Soft glacial-blue underside ambient occlusion
            ctx.fillStyle = 'rgba(84, 124, 174, 0.54)';
            ctx.beginPath();
            ctx.ellipse(px, py - L.thick * 0.04 + ry * 0.32, rx * 1.05, ry * 0.88, (rng() - 0.5) * 0.22, 0, Math.PI * 2);
            ctx.fill();

            // Fluffy fresh alpine powder pillow
            ctx.fillStyle = '#e6f3ff';
            ctx.beginPath();
            ctx.ellipse(px, py - L.thick * 0.14, rx, ry, (rng() - 0.5) * 0.2, 0, Math.PI * 2);
            ctx.fill();

            // Bright crisp moonlit crest highlight
            ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
            ctx.beginPath();
            ctx.ellipse(px - rx * 0.14, py - L.thick * 0.14 - ry * 0.24, rx * 0.62, ry * 0.44, -0.08, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // Thickening snow mound around gift boxes at base of tree
    const baseDrift = ctx.createRadialGradient(cx, 1420, 40, cx, 1438, 375);
    baseDrift.addColorStop(0.0, 'rgba(255, 255, 255, 0.96)');
    baseDrift.addColorStop(0.65, 'rgba(218, 238, 255, 0.68)');
    baseDrift.addColorStop(1.0, 'rgba(180, 212, 244, 0.0)');
    ctx.fillStyle = baseDrift;
    ctx.beginPath();
    ctx.ellipse(cx, 1438, 375, 76, 0, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// =========================================================================
// EUROPEAN ALPINE RED SQUIRREL (Sciurus vulgaris) SPRITE TEXTURE (192x192)
// Russet-chestnut fur, creamy white chest, iconic tufted ears, glossy eye,
// curled fluffy snow-dusted plume tail & tiny held alpine pinecone!
// =========================================================================
export function createAlpineSquirrelTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 192;
    canvas.height = 192;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 192, 192);

    // Subtle soft warm glow so the little squirrel reads crisply against dark spruce needles
    const softRim = ctx.createRadialGradient(96, 102, 14, 96, 102, 74);
    softRim.addColorStop(0.0, 'rgba(255, 224, 176, 0.22)');
    softRim.addColorStop(1.0, 'rgba(255, 224, 176, 0.0)');
    ctx.fillStyle = softRim;
    ctx.beginPath();
    ctx.arc(96, 102, 74, 0, Math.PI * 2);
    ctx.fill();

    // 1. Lush Curled Bushy Plume Tail (sweeping up behind the squirrel's back!)
    ctx.save();
    const tailGrad = ctx.createLinearGradient(28, 36, 94, 152);
    tailGrad.addColorStop(0.0, '#e87830');
    tailGrad.addColorStop(0.45, '#be4b18');
    tailGrad.addColorStop(1.0, '#72280c');
    ctx.fillStyle = tailGrad;
    ctx.beginPath();
    ctx.moveTo(80, 144);
    ctx.bezierCurveTo(32, 144, 14, 92, 34, 52);
    ctx.bezierCurveTo(48, 26, 86, 28, 92, 54);
    ctx.bezierCurveTo(96, 72, 74, 72, 68, 92);
    ctx.bezierCurveTo(64, 108, 80, 122, 92, 134);
    ctx.closePath();
    ctx.fill();

    // Fluffy fur highlights & tiny winter snow speckles along upper curve of tail
    ctx.strokeStyle = 'rgba(255, 178, 108, 0.65)';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(36, 96);
    ctx.bezierCurveTo(28, 66, 48, 38, 74, 42);
    ctx.stroke();

    ctx.fillStyle = 'rgba(235, 246, 255, 0.78)';
    ctx.beginPath();
    ctx.ellipse(54, 38, 9, 4, -0.35, 0, Math.PI * 2);
    ctx.ellipse(36, 62, 6, 3, -1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Plump Seated Squirrel Body + Haunch
    const bodyGrad = ctx.createRadialGradient(102, 114, 6, 98, 122, 36);
    bodyGrad.addColorStop(0.0, '#df6b24');
    bodyGrad.addColorStop(0.6, '#b04215');
    bodyGrad.addColorStop(1.0, '#68230a');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(98, 122, 26, 32, 0.16, 0, Math.PI * 2);
    ctx.fill();

    // Creamy white winter chest/belly patch
    ctx.fillStyle = '#fff3e2';
    ctx.beginPath();
    ctx.ellipse(112, 124, 12, 20, 0.18, 0, Math.PI * 2);
    ctx.fill();

    // Perched hind foot & tiny toes gripping branch
    ctx.fillStyle = '#8b3110';
    ctx.beginPath();
    ctx.ellipse(104, 152, 16, 7, 0.08, 0, Math.PI * 2);
    ctx.fill();

    // 3. Expressive Head, Snout & Iconic European Red Squirrel Tufted Ears!
    const headGrad = ctx.createRadialGradient(112, 74, 4, 112, 78, 24);
    headGrad.addColorStop(0.0, '#ea7b32');
    headGrad.addColorStop(0.65, '#ba4818');
    headGrad.addColorStop(1.0, '#782a0e');
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.ellipse(112, 80, 21, 18, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Cute rounded cheek & pointed nose
    ctx.fillStyle = '#f2caa8';
    ctx.beginPath();
    ctx.ellipse(127, 84, 8, 6, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c100c';
    ctx.beginPath();
    ctx.arc(135, 81, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Back ear & front ear with winter lynx-like ear tufts
    for (const ear of [{ x: 98, y: 63, r: -0.25 }, { x: 109, y: 61, r: -0.05 }]) {
        ctx.save();
        ctx.translate(ear.x, ear.y);
        ctx.rotate(ear.r);
        ctx.fillStyle = '#9e3812';
        ctx.beginPath();
        ctx.moveTo(-6, 4);
        ctx.lineTo(0, -16);
        ctx.lineTo(6, 4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#e8a888';
        ctx.beginPath();
        ctx.moveTo(-3, 2);
        ctx.lineTo(0, -8);
        ctx.lineTo(3, 2);
        ctx.closePath();
        ctx.fill();
        // Little pointy ear tuft hairs
        ctx.strokeStyle = '#6c220a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -15);
        ctx.lineTo(-2, -22);
        ctx.moveTo(0, -15);
        ctx.lineTo(2, -21);
        ctx.stroke();
        ctx.restore();
    }

    // 3b. Festive Plush Crimson-Velvet Santa Hat perched jauntily between the squirrel's tufted ears!
    // Fur cuff hugs the top of the squirrel's crown (x=112, y=64) with pom-pom drooping cutely back!
    drawSantaHat(ctx, 111, 64, 42, -0.18, false);

    // Bright glossy dark eye with white ring & specular highlight
    ctx.fillStyle = '#fff0dc';
    ctx.beginPath();
    ctx.arc(118, 76, 5.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#110d0b';
    ctx.beginPath();
    ctx.arc(118.5, 76, 4.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(120, 74.5, 1.6, 0, Math.PI * 2);
    ctx.fill();

    // 4. Tiny Forepaws Clutching a Frosted Alpine Pinecone / Nut!
    ctx.fillStyle = '#5a331c';
    ctx.beginPath();
    ctx.ellipse(134, 110, 9, 12, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#804c2c';
    ctx.beginPath();
    ctx.ellipse(133, 108, 6, 8, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(235, 246, 255, 0.72)';
    ctx.beginPath();
    ctx.ellipse(135, 101, 5, 2.2, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Little paws hugging the nut
    ctx.fillStyle = '#b4481a';
    ctx.beginPath();
    ctx.ellipse(122, 110, 9, 4.5, 0.2, 0, Math.PI * 2);
    ctx.ellipse(125, 116, 8, 4.2, -0.1, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}
