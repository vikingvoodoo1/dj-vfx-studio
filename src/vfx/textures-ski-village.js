import * as THREE from 'three';
import {
    drawBotanicalAlpineSpruce,
    createBotanicalPineForestTexture,
    createBotanicalFramingBoughTexture,
    createBotanicalChristmasTreeTexture,
    createBotanicalTreeSnowOverlayTexture,
    createAlpineSquirrelTexture
} from './textures-ski-village-trees.js';
import { BULB_PALETTE, drawNordmannTwig, drawVintageBellLight } from './textures-christmas-garland.js';

export { createAlpineSquirrelTexture };

// =========================================================================
// CHRISTMAS SKI VILLAGE — PAINTERLY PROCEDURAL TEXTURES & DYNAMIC WINDOWS
// Crafted in the layered painterly shading style of Haunted Manor (FX 21):
//   - Multi-octave ridged-multifractal Alpine mountain ranges & atmospheric mist
//   - Directional cool silver-blue moonlight highlights & glacier-cobalt shadows
//   - Warm golden-amber tungsten window/lantern light spill on snowdrifts
//   - Santa Claus & 6 Reindeer Sleigh silhouette with glowing Rudolph nose
//   - Fast 10 FPS 512x340 dynamic cozy window animator (0.68 MB GPU upload)
//   - Dedicated progressive snow-buildup overlay textures for GPU dual-blend
// =========================================================================

function seededRand(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () {
        s = (s * 16807) % 2147483647;
        return (s - 1) / 2147483646;
    };
}

// Smooth 1D value noise + multi-octave ridged multifractal generator for
// authentic jagged Alpine mountain silhouettes (Matterhorn / Chamonix crags!)
function hash1D(n, seed) {
    const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453123;
    return x - Math.floor(x);
}

function smoothNoise1D(x, seed) {
    const i = Math.floor(x);
    const f = x - i;
    const u = f * f * (3.0 - 2.0 * f);
    return hash1D(i, seed) * (1.0 - u) + hash1D(i + 1, seed) * u;
}

function ridgedAlpineProfile(nx, seed, octaves = 6) {
    let sum = 0.0;
    let amp = 0.54;
    let freq = 2.6;
    let weight = 1.0;
    for (let o = 0; o < octaves; o++) {
        let n = smoothNoise1D(nx * freq, seed + o * 19.7);
        // Fold into sharp craggy alpine ridge crests
        n = 1.0 - Math.abs(n * 2.0 - 1.0);
        n = n * n * weight;
        weight = Math.max(0.25, Math.min(1.0, n * 1.65));
        sum += n * amp;
        freq *= 2.08;
        amp *= 0.48;
    }
    return sum;
}

// Shared exact ridge sampler so far mountains & their fresh-snow buildup mantle align 100%
function sampleFarRangeY(x, width, rangeIdx) {
    const nx = x / width;
    if (rangeIdx === 0) {
        // Distant misty high-altitude glacier range (tall sweeping Alps backdrop)
        const macro = 0.5 + 0.5 * Math.sin(nx * Math.PI * 2.2 - 0.55);
        const ridge = ridgedAlpineProfile(nx + 0.14, 17, 6);
        return 560 - (ridge * 335 + macro * 115);
    }
    // Hero midground-far dramatic jagged massif (framed with central valley saddle!)
    const valleyDip = 1.0 - 0.36 * Math.exp(-Math.pow((nx - 0.48) * 3.1, 2.0));
    const ridge = ridgedAlpineProfile(nx * 1.15 + 0.42, 83, 6);
    const crag = smoothNoise1D(nx * 24.0, 149) * 26;
    return 670 - (ridge * 380 * valleyDip + crag);
}

// Shared exact ski-slope horizon sampler so ski mountain & its snow buildup align 100%
function sampleSkiSlopeHorizonY(x, width) {
    const nx = x / width;
    // Sweeping organic alpine bowl: higher snowy shoulder on left, cozy saddle in center, snowy ridge on right
    const leftSlope = Math.exp(-Math.pow((nx - 0.06) * 2.4, 2.0)) * 275;
    const rightSlope = Math.exp(-Math.pow((nx - 0.96) * 2.7, 2.0)) * 215;
    const midRoll = Math.sin(nx * Math.PI * 3.1) * 34 + ridgedAlpineProfile(nx * 1.4, 307, 4) * 68;
    return 655 - (leftSlope + rightSlope + midRoll);
}

// Helper: Draw authentic wind-sculpted, irregular powdery snowdrift along a roof ridge / eave
// (Replaces uniform smooth "cake-icing" tubes with patchy, varied-depth Alpine snowdrifts!)
function drawSnowRoofCap(ctx, points, thickness = 22, icicleStep = 28, rng = Math.random) {
    if (!points || points.length < 2) return;
    ctx.save();

    for (let i = 0; i < points.length - 1; i++) {
        const [x1, y1] = points[i];
        const [x2, y2] = points[i + 1];
        const segLen = Math.hypot(x2 - x1, y2 - y1);
        const angle = Math.atan2(y2 - y1, x2 - x1);
        const puffs = Math.max(4, Math.floor(segLen / Math.max(7, thickness * 0.42)));

        for (let p = 0; p <= puffs; p++) {
            const t = p / puffs;
            // Natural wind-drift modulation: deeper pockets near eaves & leeward slopes, thinner wind-scoured spots!
            const driftWave = 0.48 + 0.52 * Math.sin(t * Math.PI * (2.2 + (i % 2)) + i * 1.7);
            if (driftWave < 0.34 && rng() < 0.55) continue; // Authentic wind-blown bare timber/slate peek!
            const px = x1 + (x2 - x1) * t + (rng() - 0.5) * 4.5;
            const py = y1 + (y2 - y1) * t + (rng() - 0.5) * 3.5;
            const rx = Math.max(4.5, thickness * (0.48 + rng() * 0.44) * driftWave);
            const ry = Math.max(2.6, thickness * (0.28 + rng() * 0.28) * driftWave);

            // Soft glacial-blue crevice underside shadow
            ctx.fillStyle = `rgba(54, 88, 134, ${(0.34 + rng() * 0.24).toFixed(2)})`;
            ctx.beginPath();
            ctx.ellipse(px + 1.2, py + ry * 0.55, rx * 1.06, ry * 0.92, angle + (rng() - 0.5) * 0.16, 0, Math.PI * 2);
            ctx.fill();

            // Powdery wind-blown snow body (varying cool moonlight to crisp white tone)
            const shade = rng();
            ctx.fillStyle = shade > 0.62 ? '#eef6ff' : (shade > 0.25 ? '#d0e6fc' : '#a8c9ec');
            ctx.beginPath();
            ctx.ellipse(px, py, rx, ry, angle + (rng() - 0.5) * 0.14, 0, Math.PI * 2);
            ctx.fill();

            // Crisp windward powder crest highlight + subtle wind-blown drift tail
            if (rng() > 0.28) {
                ctx.fillStyle = `rgba(255, 255, 255, ${(0.55 + rng() * 0.35).toFixed(2)})`;
                ctx.beginPath();
                ctx.ellipse(px - rx * 0.18, py - ry * 0.28, rx * 0.56, ry * 0.42, angle - 0.08, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    }

    // Subtle delicate hanging icicles along irregular roof eaves
    if (icicleStep > 0) {
        for (let i = 0; i < points.length - 1; i++) {
            const [x1, y1] = points[i];
            const [x2, y2] = points[i + 1];
            const dist = Math.hypot(x2 - x1, y2 - y1);
            const steps = Math.max(1, Math.floor(dist / icicleStep));
            for (let s = 1; s < steps; s++) {
                if (rng() < 0.35) continue; // Irregular natural icicle clusters!
                const t = s / steps;
                const ix = x1 + (x2 - x1) * t + (rng() - 0.5) * 6;
                const iy = y1 + (y2 - y1) * t + thickness * 0.28;
                const len = 7 + rng() * 19;
                const w = 1.4 + rng() * 2.1;
                const icGrad = ctx.createLinearGradient(ix, iy, ix, iy + len);
                icGrad.addColorStop(0.0, 'rgba(232, 248, 255, 0.88)');
                icGrad.addColorStop(0.55, 'rgba(170, 218, 255, 0.65)');
                icGrad.addColorStop(1.0, 'rgba(140, 200, 255, 0.10)');
                ctx.fillStyle = icGrad;
                ctx.beginPath();
                ctx.moveTo(ix - w, iy);
                ctx.lineTo(ix + w, iy);
                ctx.lineTo(ix + (rng() - 0.5) * 1.4, iy + len);
                ctx.closePath();
                ctx.fill();
            }
        }
    }
    ctx.restore();
}

function drawFestiveWreath(ctx, cx, cy, r) {
    ctx.save();
    ctx.strokeStyle = 'rgba(4, 10, 18, 0.65)';
    ctx.lineWidth = r * 0.55;
    ctx.beginPath();
    ctx.arc(cx, cy + 2, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#184429';
    ctx.lineWidth = r * 0.48;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#2d6e41';
    ctx.lineWidth = r * 0.22;
    ctx.beginPath();
    ctx.arc(cx - 1, cy - 1, r * 0.96, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const lx = cx + Math.cos(a) * r;
        const ly = cy + Math.sin(a) * r;
        ctx.fillStyle = i % 2 === 0 ? '#ffd878' : '#e62e3d';
        ctx.beginPath();
        ctx.arc(lx, ly, Math.max(1.5, r * 0.13), 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.fillStyle = '#c4162d';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.36, cy + r * 0.85, r * 0.34, r * 0.2, -0.35, 0, Math.PI * 2);
    ctx.ellipse(cx + r * 0.36, cy + r * 0.85, r * 0.34, r * 0.2, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff4757';
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.85, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

function drawPineGarland(ctx, x1, y1, x2, y2, sag = 14, bulbCount = 7) {
    ctx.save();
    const mx = (x1 + x2) * 0.5;
    const my = (y1 + y2) * 0.5 + sag;
    const spanLen = Math.hypot(x2 - x1, y2 - y1);
    const rng = seededRand(Math.floor(Math.abs(x1 * 31 + y1 * 17 + x2 * 13)) + 1225);

    // 1. Soft evergreen shadow beneath garland
    ctx.strokeStyle = 'rgba(4, 10, 14, 0.55)';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1 + 3);
    ctx.quadraticCurveTo(mx, my + 3, x2, y2 + 3);
    ctx.stroke();

    // 2. Layered Individual Nordmann Fir Pine Sprigs (shadow backing + crisp foreground needles!)
    const sprigCount = Math.max(7, Math.floor(spanLen / 14));
    for (let s = 0; s <= sprigCount; s++) {
        const t = s / sprigCount;
        const omt = 1 - t;
        const px = omt * omt * x1 + 2 * omt * t * mx + t * t * x2;
        const py = omt * omt * y1 + 2 * omt * t * my + t * t * y2;
        const tx = 2 * omt * (mx - x1) + 2 * t * (x2 - mx);
        const ty = 2 * omt * (my - y1) + 2 * t * (y2 - my);
        const ang = Math.atan2(ty, tx);
        drawNordmannTwig(ctx, px, py - 3, ang + (rng() - 0.5) * 0.65, 24 + rng() * 12, 0, rng);
        drawNordmannTwig(ctx, px, py - 1, ang + (rng() - 0.5) * 0.50, 20 + rng() * 10, s % 2 === 0 ? 1 : 2, rng);
    }

    // 3. Dark twisted fairy-light wire along swag
    ctx.strokeStyle = '#0c130f';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(x1, y1 + 2);
    ctx.quadraticCurveTo(mx, my + 2, x2, y2 + 2);
    ctx.stroke();

    // 4. Miniature Vintage Scalloped Crystal Bell Fairy Lights (Blue, Green, Gold, Red)
    const bellScale = Math.max(0.24, Math.min(0.42, spanLen / 280));
    for (let i = 1; i <= bulbCount; i++) {
        const t = i / (bulbCount + 1);
        const omt = 1 - t;
        const bx = omt * omt * x1 + 2 * omt * t * mx + t * t * x2;
        const by = omt * omt * y1 + 2 * omt * t * my + t * t * y2 + 3;
        const tilt = (rng() - 0.5) * 0.65;
        drawVintageBellLight(ctx, null, bx, by, tilt, bellScale, BULB_PALETTE[i % BULB_PALETTE.length], false);
    }
    ctx.restore();
}

// =========================================================================
// 1. DEEP ALPINE TWILIGHT SKY & STARFIELD (1024x1024)
// =========================================================================
export function createSkiAlpineSkyTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');
    const rng = seededRand(20261225);

    const skyGrad = ctx.createLinearGradient(0, 0, 0, 1024);
    skyGrad.addColorStop(0.0, '#030815');
    skyGrad.addColorStop(0.24, '#08152d');
    skyGrad.addColorStop(0.50, '#10274c');
    skyGrad.addColorStop(0.74, '#1d3e6a');
    skyGrad.addColorStop(0.89, '#2e5280');
    skyGrad.addColorStop(1.0, '#3f5a7e');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, 1024, 1024);

    // Subtle warm village glow reflecting into low alpine clouds
    const horizonGlow = ctx.createRadialGradient(512, 870, 40, 512, 870, 520);
    horizonGlow.addColorStop(0.0, 'rgba(255, 182, 96, 0.24)');
    horizonGlow.addColorStop(0.45, 'rgba(180, 132, 98, 0.11)');
    horizonGlow.addColorStop(1.0, 'rgba(20, 45, 80, 0.0)');
    ctx.fillStyle = horizonGlow;
    ctx.fillRect(0, 340, 1024, 684);

    for (let i = 0; i < 400; i++) {
        const sx = rng() * 1024;
        const sy = Math.pow(rng(), 1.35) * 680;
        const radius = 0.6 + rng() * 1.9;
        const alpha = (0.3 + rng() * 0.7) * Math.max(0.15, 1 - sy / 720);
        const tint = rng();
        ctx.fillStyle = tint < 0.22
            ? `rgba(255, 232, 195, ${alpha})`
            : (tint < 0.55 ? `rgba(215, 238, 255, ${alpha})` : `rgba(255, 255, 255, ${alpha})`);
        ctx.beginPath();
        ctx.arc(sx, sy, radius, 0, Math.PI * 2);
        ctx.fill();

        if (radius > 1.95 && sy < 460) {
            ctx.strokeStyle = `rgba(235, 248, 255, ${alpha * 0.55})`;
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(sx - 6, sy); ctx.lineTo(sx + 6, sy);
            ctx.moveTo(sx, sy - 6); ctx.lineTo(sx, sy + 6);
            ctx.stroke();
        }
    }

    for (let c = 0; c < 18; c++) {
        const cx = rng() * 1024;
        const cy = 120 + rng() * 440;
        const rx = 110 + rng() * 190;
        const ry = 18 + rng() * 34;
        const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
        cg.addColorStop(0.0, 'rgba(135, 178, 224, 0.14)');
        cg.addColorStop(0.55, 'rgba(72, 114, 168, 0.08)');
        cg.addColorStop(1.0, 'rgba(16, 36, 68, 0.0)');
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1.0, ry / rx);
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// =========================================================================
// 2. CRISP WINTER FULL MOON WITH FROST HALO (512x512)
// =========================================================================
export function createSkiWinterMoonTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const rng = seededRand(881225);
    ctx.clearRect(0, 0, 512, 512);

    const halo = ctx.createRadialGradient(256, 256, 56, 256, 256, 248);
    halo.addColorStop(0.0, 'rgba(255, 252, 238, 0.95)');
    halo.addColorStop(0.26, 'rgba(218, 238, 255, 0.52)');
    halo.addColorStop(0.58, 'rgba(130, 185, 240, 0.18)');
    halo.addColorStop(1.0, 'rgba(70, 120, 195, 0.0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(256, 256, 248, 0, Math.PI * 2);
    ctx.fill();

    const discGrad = ctx.createRadialGradient(232, 230, 10, 256, 256, 76);
    discGrad.addColorStop(0.0, '#ffffff');
    discGrad.addColorStop(0.65, '#f2f7ff');
    discGrad.addColorStop(0.92, '#d2e4f8');
    discGrad.addColorStop(1.0, '#b5cfe9');
    ctx.fillStyle = discGrad;
    ctx.beginPath();
    ctx.arc(256, 256, 74, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(256, 256, 73, 0, Math.PI * 2);
    ctx.clip();
    for (let i = 0; i < 16; i++) {
        const cx = 195 + rng() * 122;
        const cy = 195 + rng() * 122;
        const cr = 7 + rng() * 22;
        ctx.fillStyle = `rgba(145, 174, 208, ${0.09 + rng() * 0.14})`;
        ctx.beginPath();
        ctx.arc(cx, cy, cr, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// =========================================================================
// 3. REALISTIC FRACTAL ALPINE MOUNTAIN RANGES & ATMOSPHERIC MIST (2048x1024)
// Multi-octave ridged multifractal ridges with craggy snow couloirs, glacial
// rock faces, moonlit rim shading, and soft alpine valley cloud haze!
// =========================================================================
export function createSkiFarMountainsTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 2048;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');
    const rng = seededRand(20261299);
    ctx.clearRect(0, 0, 2048, 1024);

    // Helper: Render a realistic ridged Alpine range with directional lighting,
    // rock/snow couloirs, craggy strata, and atmospheric depth fog!
    function paintRealisticAlpineRange(rangeIdx, palette) {
        const step = 4;
        const ridgeY = new Float32Array(Math.ceil(2048 / step) + 1);

        // 1. Sample exact multi-octave ridged profile
        ctx.beginPath();
        ctx.moveTo(0, 1024);
        for (let i = 0; i < ridgeY.length; i++) {
            const x = i * step;
            const y = sampleFarRangeY(x, 2048, rangeIdx);
            ridgeY[i] = y;
            ctx.lineTo(x, y);
        }
        ctx.lineTo(2048, 1024);
        ctx.closePath();

        // Clip inside mountain silhouette for painterly rock/snow facets & mist!
        ctx.save();
        ctx.clip();

        // Base atmospheric rock-to-valley gradient
        const baseGrad = ctx.createLinearGradient(0, 140, 0, 980);
        baseGrad.addColorStop(0.0, palette.peakSnow);
        baseGrad.addColorStop(0.32, palette.upperRock);
        baseGrad.addColorStop(0.68, palette.midRock);
        baseGrad.addColorStop(1.0, palette.valleyMist);
        ctx.fillStyle = baseGrad;
        ctx.fillRect(0, 0, 2048, 1024);

        // 2. Painterly directional slope lighting & diagonal glacial ridges/couloirs
        // Moon sits upper-left: slopes rising right (dy/dx < 0) catch bright silver-blue moonlight;
        // slopes descending right (dy/dx > 0) fall into deep alpine cobalt-slate shadow!
        for (let i = 1; i < ridgeY.length - 1; i += 2) {
            const x = i * step;
            const y = ridgeY[i];
            const slope = (ridgeY[i + 1] - ridgeY[i - 1]) / (step * 2);
            const isLit = slope < 0.08;

            // Cast realistic diagonal spur facet down from the ridge crest
            const spurLen = 190 + (1.0 - y / 760) * 340;
            const slantX = isLit ? -spurLen * 0.42 : spurLen * 0.48;
            const fg = ctx.createLinearGradient(x, y, x + slantX, y + spurLen);
            if (isLit) {
                const intensity = Math.min(0.68, 0.22 + Math.abs(slope) * 0.42);
                fg.addColorStop(0.0, `rgba(${palette.litRgb}, ${intensity})`);
                fg.addColorStop(0.45, `rgba(${palette.litMidRgb}, ${intensity * 0.52})`);
                fg.addColorStop(1.0, `rgba(${palette.litMidRgb}, 0.0)`);
            } else {
                const depth = Math.min(0.76, 0.24 + Math.abs(slope) * 0.46);
                fg.addColorStop(0.0, `rgba(${palette.shadRgb}, ${depth})`);
                fg.addColorStop(0.55, `rgba(${palette.shadRgb}, ${depth * 0.48})`);
                fg.addColorStop(1.0, `rgba(${palette.shadRgb}, 0.0)`);
            }
            ctx.fillStyle = fg;
            ctx.beginPath();
            ctx.moveTo(x - 10, y);
            ctx.lineTo(x + 14, y);
            ctx.lineTo(x + slantX + 46, y + spurLen);
            ctx.lineTo(x + slantX - 38, y + spurLen);
            ctx.closePath();
            ctx.fill();
        }

        // 3. Sculpted wind-drifted snow gullies, rocky crags & glacier streaks
        for (let s = 0; s < 56; s++) {
            const idx = Math.floor(rng() * (ridgeY.length - 4)) + 2;
            const sx = idx * step;
            const sy = ridgeY[idx] + 18 + rng() * 190;
            const len = 70 + rng() * 180;
            const isSnowChute = rng() < 0.56;
            ctx.strokeStyle = isSnowChute
                ? `rgba(228, 243, 255, ${0.14 + rng() * 0.24})`
                : `rgba(12, 26, 48, ${0.16 + rng() * 0.26})`;
            ctx.lineWidth = 3 + rng() * 11;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.quadraticCurveTo(
                sx + (isSnowChute ? -28 : 34) + (rng() - 0.5) * 30,
                sy + len * 0.5,
                sx + (isSnowChute ? -65 : 75) + (rng() - 0.5) * 40,
                sy + len
            );
            ctx.stroke();
        }

        // 4. Crisp moonlit alpine snow cornice rim right along the upper ridge crest
        ctx.beginPath();
        for (let i = 0; i < ridgeY.length; i++) {
            const x = i * step;
            const y = ridgeY[i];
            if (i === 0) ctx.moveTo(x, y + 3);
            else ctx.lineTo(x, y + 3);
        }
        ctx.strokeStyle = palette.crestHighlight;
        ctx.lineWidth = rangeIdx === 0 ? 5 : 7;
        ctx.stroke();

        // 5. Atmospheric depth haze blending lower slopes seamlessly into the next range
        const hazeGrad = ctx.createLinearGradient(0, 480, 0, 1024);
        hazeGrad.addColorStop(0.0, 'rgba(34, 66, 108, 0.0)');
        hazeGrad.addColorStop(0.45, palette.hazeMid);
        hazeGrad.addColorStop(1.0, palette.hazeBot);
        ctx.fillStyle = hazeGrad;
        ctx.fillRect(0, 480, 2048, 544);

        ctx.restore();
    }

    // Back Range: Distant ethereal blue-silver high-altitude Alps
    paintRealisticAlpineRange(0, {
        peakSnow: '#c8def6',
        upperRock: '#648ab8',
        midRock: '#335582',
        valleyMist: '#1b375e',
        litRgb: '234, 246, 255',
        litMidRgb: '175, 208, 242',
        shadRgb: '24, 48, 84',
        crestHighlight: 'rgba(232, 245, 255, 0.65)',
        hazeMid: 'rgba(54, 92, 138, 0.34)',
        hazeBot: 'rgba(30, 58, 96, 0.78)'
    });

    // Soft wispy alpine cloud bank drifting between back & front mountain ranges
    for (let m = 0; m < 16; m++) {
        const mx = rng() * 2048;
        const my = 460 + rng() * 190;
        const rx = 180 + rng() * 260;
        const ry = 28 + rng() * 44;
        const mg = ctx.createRadialGradient(mx, my, 10, mx, my, rx);
        mg.addColorStop(0.0, 'rgba(182, 214, 246, 0.24)');
        mg.addColorStop(0.55, 'rgba(110, 152, 204, 0.10)');
        mg.addColorStop(1.0, 'rgba(40, 74, 120, 0.0)');
        ctx.save();
        ctx.translate(mx, my);
        ctx.scale(1.0, ry / rx);
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // Front Hero Alpine Massif: Deeper contrast, crisp snow ledges & dark glacier granite crags
    paintRealisticAlpineRange(1, {
        peakSnow: '#e6f3ff',
        upperRock: '#567ca8',
        midRock: '#213c63',
        valleyMist: '#142a4a',
        litRgb: '248, 253, 255',
        litMidRgb: '180, 214, 246',
        shadRgb: '12, 26, 50',
        crestHighlight: 'rgba(248, 253, 255, 0.88)',
        hazeMid: 'rgba(36, 68, 110, 0.36)',
        hazeBot: 'rgba(20, 42, 74, 0.90)'
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// =========================================================================
// 4. MIDGROUND ILLUMINATED SKI SLOPE & ORGANIC ALPINE BOWL (2048x1024)
// =========================================================================
export function createSkiSlopeMountainTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 2048;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');
    const rng = seededRand(441225);
    ctx.clearRect(0, 0, 2048, 1024);

    // Organic sculpted alpine ski mountain silhouette (using shared fractal horizon!)
    ctx.beginPath();
    ctx.moveTo(0, 1024);
    for (let x = 0; x <= 2048; x += 8) {
        ctx.lineTo(x, sampleSkiSlopeHorizonY(x, 2048));
    }
    ctx.lineTo(2048, 1024);
    ctx.closePath();

    ctx.save();
    ctx.clip();

    const slopeGrad = ctx.createLinearGradient(0, 280, 0, 1024);
    slopeGrad.addColorStop(0.0, '#cfe5fb');
    slopeGrad.addColorStop(0.28, '#90b7df');
    slopeGrad.addColorStop(0.62, '#4c74a6');
    slopeGrad.addColorStop(1.0, '#1f3b64');
    ctx.fillStyle = slopeGrad;
    ctx.fillRect(0, 0, 2048, 1024);

    // Sculpted rolling snowdrifts, glacial shadow hollows & sunlit ridges
    for (let h = 0; h < 14; h++) {
        const hx = rng() * 2048;
        const hy = 380 + rng() * 520;
        const hr = 180 + rng() * 320;
        const hg = ctx.createRadialGradient(hx, hy, 18, hx, hy + 80, hr);
        if (h % 2 === 0) {
            hg.addColorStop(0.0, 'rgba(240, 250, 255, 0.30)');
            hg.addColorStop(1.0, 'rgba(180, 212, 245, 0.0)');
        } else {
            hg.addColorStop(0.0, 'rgba(26, 52, 92, 0.28)');
            hg.addColorStop(1.0, 'rgba(26, 52, 92, 0.0)');
        }
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.ellipse(hx, hy, hr, hr * 0.42, (rng() - 0.5) * 0.35, 0, Math.PI * 2);
        ctx.fill();
    }

    // Main Winding Floodlit Left Ski Piste
    ctx.beginPath();
    ctx.moveTo(60, 352);
    ctx.bezierCurveTo(360, 415, 580, 475, 860, 602);
    ctx.bezierCurveTo(1060, 690, 1220, 760, 1420, 865);
    ctx.lineTo(1040, 915);
    ctx.bezierCurveTo(880, 785, 720, 690, 520, 582);
    ctx.bezierCurveTo(310, 476, 140, 422, 0, 398);
    ctx.closePath();

    const pisteGrad = ctx.createLinearGradient(100, 350, 1240, 890);
    pisteGrad.addColorStop(0.0, 'rgba(248, 253, 255, 0.94)');
    pisteGrad.addColorStop(0.45, 'rgba(255, 244, 222, 0.88)');
    pisteGrad.addColorStop(0.82, 'rgba(228, 240, 255, 0.82)');
    pisteGrad.addColorStop(1.0, 'rgba(176, 206, 238, 0.65)');
    ctx.fillStyle = pisteGrad;
    ctx.fill();

    // Groomed ski tracks
    ctx.strokeStyle = 'rgba(124, 162, 208, 0.32)';
    ctx.lineWidth = 2.2;
    for (let t = 0; t < 4; t++) {
        ctx.beginPath();
        ctx.moveTo(95 + t * 24, 376 + t * 6);
        ctx.bezierCurveTo(340 + t * 18, 442 + t * 8, 630 + t * 25, 548 + t * 10, 1140 + t * 35, 840);
        ctx.stroke();
    }

    // Secondary Right Alpine Ski Run
    ctx.beginPath();
    ctx.moveTo(2048, 468);
    ctx.bezierCurveTo(1820, 535, 1600, 630, 1360, 746);
    ctx.lineTo(1480, 840);
    ctx.bezierCurveTo(1720, 715, 1900, 616, 2048, 556);
    ctx.closePath();
    const pisteGrad2 = ctx.createLinearGradient(2048, 468, 1380, 815);
    pisteGrad2.addColorStop(0.0, 'rgba(242, 250, 255, 0.85)');
    pisteGrad2.addColorStop(0.55, 'rgba(255, 242, 216, 0.78)');
    pisteGrad2.addColorStop(1.0, 'rgba(195, 218, 244, 0.55)');
    ctx.fillStyle = pisteGrad2;
    ctx.fill();

    // Warm golden floodlight poles along both ski runs
    const floodlights = [
        [240, 400, 0.55], [460, 470, 0.68], [690, 556, 0.80],
        [930, 656, 0.92], [1160, 748, 1.0],
        [1860, 530, 0.65], [1640, 626, 0.80], [1440, 720, 0.92]
    ];
    for (const [px, py, sc] of floodlights) {
        const poleH = 44 * sc;
        ctx.strokeStyle = '#1d2d44';
        ctx.lineWidth = Math.max(2, 3.2 * sc);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px, py - poleH);
        ctx.stroke();

        const lg = ctx.createRadialGradient(px, py - poleH, 1, px, py - poleH + 14 * sc, 58 * sc);
        lg.addColorStop(0.0, 'rgba(255, 248, 218, 0.95)');
        lg.addColorStop(0.28, 'rgba(255, 208, 122, 0.45)');
        lg.addColorStop(1.0, 'rgba(255, 180, 80, 0.0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(px, py - poleH + 10 * sc, 58 * sc, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fff9df';
        ctx.beginPath();
        ctx.arc(px, py - poleH, 3.2 * sc, 0, Math.PI * 2);
        ctx.fill();
    }

    // Botanical snow-laden alpine spruces lining both flanks of the illuminated ski slopes
    for (let i = 0; i < 34; i++) {
        const tx = 40 + i * 28 + (rng() - 0.5) * 14;
        const ty = 500 + i * 11 + (rng() - 0.5) * 28;
        if (ty < 940) {
            drawBotanicalAlpineSpruce(ctx, tx, ty, 44 + rng() * 38, rng, {
                depth: 0.55,
                snowAmt: 0.85,
                detailScale: 0.72
            });
        }
    }
    for (let i = 0; i < 28; i++) {
        const tx = 1380 + i * 24 + (rng() - 0.5) * 14;
        const ty = 675 - i * 6.5 + (rng() - 0.5) * 32;
        drawBotanicalAlpineSpruce(ctx, tx, ty, 42 + rng() * 38, rng, {
            depth: 0.55,
            snowAmt: 0.85,
            detailScale: 0.72
        });
    }

    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// =========================================================================
// 5. SNOW-LADEN ALPINE SPRUCE FOREST RIDGE (2048x768 — Botanical Conifers)
// =========================================================================
export function createSkiPineForestTexture() {
    return createBotanicalPineForestTexture();
}

// =========================================================================
// 6. HERO GRAND ALPINE SKI LODGE & COZY VILLAGE CHALETS (1536x1024)
// =========================================================================
export function createSkiVillageArchitectureTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1536;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');
    const rng = seededRand(12252026);
    ctx.clearRect(0, 0, 1536, 1024);

    function drawStonePlinth(x, y, w, h) {
        const g = ctx.createLinearGradient(x, y, x + w, y);
        g.addColorStop(0.0, '#45546a');
        g.addColorStop(0.55, '#334054');
        g.addColorStop(1.0, '#222c3c');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, w, h);

        const rows = Math.max(3, Math.floor(h / 16));
        for (let r = 0; r < rows; r++) {
            const ry = y + r * (h / rows);
            let cx = x + (r % 2 === 0 ? 0 : -10);
            while (cx < x + w) {
                const bw = 20 + rng() * 24;
                const bh = h / rows - 2;
                const shade = Math.floor(46 + rng() * 34);
                ctx.fillStyle = `rgb(${shade}, ${shade + 10}, ${shade + 24})`;
                ctx.fillRect(Math.max(x, cx + 1), ry + 1, Math.min(bw - 2, x + w - cx - 1), bh);
                ctx.fillStyle = 'rgba(185, 212, 240, 0.22)';
                ctx.fillRect(Math.max(x, cx + 1), ry + 1, Math.min(bw - 2, x + w - cx - 1), 2);
                cx += bw;
            }
        }
    }

    function drawTimberWall(x, y, w, h, topCol = '#5c3b28', midCol = '#472c1d', darkCol = '#2a1810') {
        const g = ctx.createLinearGradient(x, y, x + w, y + h);
        g.addColorStop(0.0, topCol);
        g.addColorStop(0.55, midCol);
        g.addColorStop(1.0, darkCol);
        ctx.fillStyle = g;
        ctx.fillRect(x, y, w, h);

        ctx.strokeStyle = 'rgba(20, 10, 6, 0.45)';
        ctx.lineWidth = 1.6;
        for (let py = y + 12; py < y + h; py += 12) {
            ctx.beginPath();
            ctx.moveTo(x, py);
            ctx.lineTo(x + w, py);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(210, 165, 120, 0.10)';
            ctx.beginPath();
            ctx.moveTo(x, py + 2);
            ctx.lineTo(x + w, py + 2);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(20, 10, 6, 0.45)';
        }
    }

    function drawStoneChimney(x, topY, botY, w) {
        drawStonePlinth(x, topY, w, botY - topY);
        ctx.fillStyle = '#5c6e86';
        ctx.fillRect(x - 5, topY - 4, w + 10, 9);
        ctx.fillStyle = '#222d3e';
        ctx.fillRect(x + 4, topY - 12, w - 8, 8);
        drawSnowRoofCap(ctx, [[x - 5, topY - 4], [x + w + 5, topY - 4]], 10, 0, rng);
    }

    function drawAlpineBalcony(x, y, w, h) {
        ctx.fillStyle = 'rgba(10, 12, 22, 0.52)';
        ctx.fillRect(x + 4, y + h, w - 8, 12);
        ctx.fillStyle = '#331e14';
        ctx.fillRect(x - 6, y + h - 6, w + 12, 9);
        for (let bx = x + 10; bx < x + w - 10; bx += 42) {
            ctx.fillStyle = '#26150d';
            ctx.fillRect(bx, y + h + 3, 8, 12);
        }
        ctx.fillStyle = '#4e301e';
        ctx.fillRect(x, y, w, 6);
        for (let ux = x + 6; ux < x + w - 4; ux += 14) {
            ctx.fillStyle = '#3f2517';
            ctx.fillRect(ux, y + 6, 7, h - 12);
            ctx.fillStyle = 'rgba(220, 175, 130, 0.18)';
            ctx.fillRect(ux, y + 6, 2, h - 12);
        }
        drawSnowRoofCap(ctx, [[x - 4, y], [x + w + 4, y]], 9, 26, rng);
        drawPineGarland(ctx, x + 6, y + 10, x + w * 0.5, y + 10, 13, 5);
        drawPineGarland(ctx, x + w * 0.5, y + 10, x + w - 6, y + 10, 13, 5);
    }

    function drawFoundationSnowbank(cx, baseY, rx, ry) {
        const g = ctx.createRadialGradient(cx, baseY - ry * 0.35, rx * 0.1, cx, baseY, rx);
        g.addColorStop(0.0, '#eef7ff');
        g.addColorStop(0.55, '#bdd8f5');
        g.addColorStop(1.0, 'rgba(72, 108, 152, 0.0)');
        ctx.save();
        ctx.translate(cx, baseY);
        ctx.scale(1.0, ry / rx);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rx, Math.PI, 0);
        ctx.fill();
        ctx.restore();
    }

    // A. LEFT COZY APRES-SKI CAFE CHALET
    drawStoneChimney(94, 468, 560, 32);
    drawTimberWall(64, 650, 274, 240, '#623d28', '#482b1b', '#2b180f');
    drawStonePlinth(56, 845, 290, 92);

    ctx.beginPath();
    ctx.moveTo(46, 652); ctx.lineTo(201, 508); ctx.lineTo(356, 652);
    ctx.closePath();
    const lGableGrad = ctx.createLinearGradient(50, 510, 350, 650);
    lGableGrad.addColorStop(0.0, '#784c33');
    lGableGrad.addColorStop(1.0, '#3e2417');
    ctx.fillStyle = lGableGrad;
    ctx.fill();

    ctx.strokeStyle = '#2d1910';
    ctx.lineWidth = 6;
    ctx.strokeRect(68, 652, 266, 194);
    ctx.beginPath();
    ctx.moveTo(201, 515); ctx.lineTo(201, 652);
    ctx.moveTo(132, 575); ctx.lineTo(132, 652);
    ctx.moveTo(270, 575); ctx.lineTo(270, 652);
    ctx.stroke();

    ctx.fillStyle = '#1b273a';
    ctx.beginPath();
    ctx.moveTo(24, 668); ctx.lineTo(201, 496); ctx.lineTo(378, 668);
    ctx.lineTo(354, 672); ctx.lineTo(201, 524); ctx.lineTo(48, 672);
    ctx.closePath();
    ctx.fill();
    drawSnowRoofCap(ctx, [[22, 660], [201, 492], [380, 660]], 26, 26, rng);

    drawAlpineBalcony(92, 700, 218, 38);
    drawFestiveWreath(ctx, 201, 616, 17);

    ctx.fillStyle = '#7e1a24';
    ctx.fillRect(88, 766, 224, 16);
    ctx.fillStyle = '#d9b574';
    for (let sx = 92; sx < 306; sx += 24) ctx.fillRect(sx, 766, 10, 16);
    drawSnowRoofCap(ctx, [[86, 766], [314, 766]], 10, 24, rng);

    // B. CENTER-LEFT HERO: GRAND ALPINE SKI LODGE
    drawStoneChimney(458, 318, 460, 42);
    drawStoneChimney(774, 345, 480, 38);
    drawStonePlinth(390, 825, 480, 128);
    drawTimberWall(398, 640, 464, 188, '#6b422a', '#4d2e1d', '#2f1a10');

    const stuccoGrad = ctx.createLinearGradient(398, 495, 862, 645);
    stuccoGrad.addColorStop(0.0, '#d7cbb9');
    stuccoGrad.addColorStop(0.55, '#b8a894');
    stuccoGrad.addColorStop(1.0, '#7c7168');
    ctx.fillStyle = stuccoGrad;
    ctx.fillRect(402, 498, 456, 144);

    ctx.beginPath();
    ctx.moveTo(378, 502); ctx.lineTo(630, 288); ctx.lineTo(882, 502);
    ctx.closePath();
    const gableGrad = ctx.createLinearGradient(390, 290, 870, 502);
    gableGrad.addColorStop(0.0, '#784c32');
    gableGrad.addColorStop(0.55, '#543320');
    gableGrad.addColorStop(1.0, '#311c11');
    ctx.fillStyle = gableGrad;
    ctx.fill();

    ctx.strokeStyle = '#331d12';
    ctx.lineWidth = 8;
    ctx.strokeRect(402, 498, 456, 144);
    for (let tx = 478; tx <= 782; tx += 76) {
        ctx.beginPath(); ctx.moveTo(tx, 498); ctx.lineTo(tx, 642); ctx.stroke();
    }
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(404, 640); ctx.lineTo(476, 502);
    ctx.moveTo(856, 640); ctx.lineTo(784, 502);
    ctx.stroke();

    ctx.strokeStyle = '#3a2215';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(630, 305); ctx.lineTo(630, 498);
    ctx.moveTo(520, 396); ctx.lineTo(740, 396);
    ctx.moveTo(548, 396); ctx.lineTo(630, 326); ctx.lineTo(712, 396);
    ctx.stroke();

    ctx.fillStyle = '#182436';
    ctx.beginPath();
    ctx.moveTo(344, 526); ctx.lineTo(630, 272); ctx.lineTo(916, 526);
    ctx.lineTo(884, 534); ctx.lineTo(630, 306); ctx.lineTo(376, 534);
    ctx.closePath();
    ctx.fill();
    drawSnowRoofCap(ctx, [[340, 514], [630, 266], [920, 514]], 34, 24, rng);

    drawAlpineBalcony(418, 616, 424, 42);
    drawAlpineBalcony(562, 464, 136, 32);
    drawFestiveWreath(ctx, 630, 376, 22);

    ctx.fillStyle = '#2d1a10';
    ctx.fillRect(566, 770, 128, 170);
    ctx.fillStyle = '#192538';
    ctx.beginPath();
    ctx.moveTo(540, 778); ctx.lineTo(630, 718); ctx.lineTo(720, 778);
    ctx.closePath();
    ctx.fill();
    drawSnowRoofCap(ctx, [[538, 774], [630, 716], [722, 774]], 18, 22, rng);

    ctx.fillStyle = '#4e2c18';
    ctx.fillRect(588, 788, 84, 126);
    ctx.strokeStyle = '#2a160b';
    ctx.lineWidth = 4;
    ctx.strokeRect(588, 788, 84, 126);
    ctx.beginPath(); ctx.moveTo(630, 788); ctx.lineTo(630, 914); ctx.stroke();
    ctx.fillStyle = '#ffbe58';
    ctx.fillRect(598, 798, 24, 34);
    ctx.fillRect(638, 798, 24, 34);
    drawFestiveWreath(ctx, 630, 846, 15);

    for (let st = 0; st < 4; st++) {
        const sw = 128 + st * 20;
        ctx.fillStyle = st % 2 === 0 ? '#506078' : '#3d4c62';
        ctx.fillRect(630 - sw / 2, 914 + st * 10, sw, 9);
        ctx.fillStyle = '#d2e6fb';
        ctx.fillRect(630 - sw / 2, 914 + st * 10, 22, 4);
        ctx.fillRect(630 + sw / 2 - 22, 914 + st * 10, 22, 4);
    }

    const skiColors = ['#c9202e', '#d99a26', '#21659e', '#c9202e'];
    for (let s = 0; s < 4; s++) {
        ctx.save();
        ctx.translate(744 + s * 11, 882);
        ctx.rotate(-0.14 + s * 0.04);
        ctx.fillStyle = skiColors[s];
        ctx.beginPath();
        ctx.roundRect(-3.5, -74, 7, 74, [4, 4, 1, 1]);
        ctx.fill();
        ctx.fillStyle = '#f2f6fc';
        ctx.fillRect(-3.5, -52, 7, 6);
        ctx.fillStyle = '#181c24';
        ctx.fillRect(-4, -36, 8, 9);
        ctx.restore();
    }

    ctx.fillStyle = '#331c10';
    ctx.strokeStyle = '#d9a44a';
    ctx.lineWidth = 2.5;
    ctx.fillRect(558, 668, 144, 30);
    ctx.strokeRect(558, 668, 144, 30);
    ctx.fillStyle = '#ffdf9a';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('ALPINE LODGE', 630, 688);

    // C. CENTER-RIGHT LANDMARK: ALPINE VILLAGE CHURCH & CLOCKTOWER
    const towerGrad = ctx.createLinearGradient(960, 240, 1086, 240);
    towerGrad.addColorStop(0.0, '#c7d3e2');
    towerGrad.addColorStop(0.55, '#99aac0');
    towerGrad.addColorStop(1.0, '#5a6d87');
    ctx.fillStyle = towerGrad;
    ctx.fillRect(962, 330, 124, 570);

    for (let qy = 340; qy < 860; qy += 28) {
        ctx.fillStyle = 'rgba(235, 245, 255, 0.32)';
        ctx.fillRect(962, qy, 16, 14);
        ctx.fillStyle = 'rgba(30, 46, 68, 0.45)';
        ctx.fillRect(1070, qy + 10, 16, 14);
    }

    const spireGrad = ctx.createLinearGradient(946, 85, 1102, 345);
    spireGrad.addColorStop(0.0, '#36586e');
    spireGrad.addColorStop(0.52, '#20384c');
    spireGrad.addColorStop(1.0, '#101e2e');
    ctx.fillStyle = spireGrad;
    ctx.beginPath();
    ctx.moveTo(944, 342); ctx.lineTo(1024, 92); ctx.lineTo(1104, 342);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(225, 242, 255, 0.85)';
    ctx.beginPath();
    ctx.moveTo(944, 342); ctx.lineTo(1024, 92); ctx.lineTo(1018, 342);
    ctx.closePath();
    ctx.fill();
    drawSnowRoofCap(ctx, [[942, 342], [1106, 342]], 14, 24, rng);

    ctx.strokeStyle = '#ffdf84';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(1024, 94); ctx.lineTo(1024, 52);
    ctx.moveTo(1010, 68); ctx.lineTo(1038, 68);
    ctx.stroke();

    const clockGlow = ctx.createRadialGradient(1024, 412, 8, 1024, 412, 48);
    clockGlow.addColorStop(0.0, 'rgba(255, 232, 165, 0.85)');
    clockGlow.addColorStop(0.55, 'rgba(255, 190, 90, 0.28)');
    clockGlow.addColorStop(1.0, 'rgba(255, 160, 60, 0.0)');
    ctx.fillStyle = clockGlow;
    ctx.beginPath();
    ctx.arc(1024, 412, 48, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fff3cf';
    ctx.strokeStyle = '#3a2b1c';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(1024, 412, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#251a12';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(1024, 412); ctx.lineTo(1012, 402);
    ctx.moveTo(1024, 412); ctx.lineTo(1038, 398);
    ctx.stroke();

    const naveGrad = ctx.createLinearGradient(906, 620, 1152, 920);
    naveGrad.addColorStop(0.0, '#b9c8da');
    naveGrad.addColorStop(0.6, '#879ab3');
    naveGrad.addColorStop(1.0, '#4f627c');
    ctx.fillStyle = naveGrad;
    ctx.fillRect(916, 650, 224, 286);

    ctx.fillStyle = '#1b283c';
    ctx.beginPath();
    ctx.moveTo(896, 658); ctx.lineTo(1028, 535); ctx.lineTo(1160, 658);
    ctx.closePath();
    ctx.fill();
    drawSnowRoofCap(ctx, [[894, 654], [1028, 532], [1162, 654]], 24, 24, rng);

    ctx.fillStyle = '#3c2113';
    ctx.beginPath();
    ctx.arc(1028, 848, 28, Math.PI, 0);
    ctx.lineTo(1056, 932); ctx.lineTo(1000, 932);
    ctx.closePath();
    ctx.fill();
    drawFestiveWreath(ctx, 1028, 862, 13);

    // D. RIGHT COZY SKI SHOP & ALPINE BAKERY CHALET
    drawStoneChimney(1394, 466, 560, 34);
    drawTimberWall(1188, 636, 286, 260, '#6a412a', '#4a2c1c', '#29170e');
    drawStonePlinth(1180, 845, 302, 96);

    ctx.beginPath();
    ctx.moveTo(1170, 640); ctx.lineTo(1331, 496); ctx.lineTo(1492, 640);
    ctx.closePath();
    const rGableGrad = ctx.createLinearGradient(1170, 496, 1492, 640);
    rGableGrad.addColorStop(0.0, '#c8baa7');
    rGableGrad.addColorStop(1.0, '#7c7065');
    ctx.fillStyle = rGableGrad;
    ctx.fill();

    ctx.strokeStyle = '#311b10';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(1331, 502); ctx.lineTo(1331, 640);
    ctx.moveTo(1256, 568); ctx.lineTo(1256, 640);
    ctx.moveTo(1406, 568); ctx.lineTo(1406, 640);
    ctx.stroke();

    ctx.fillStyle = '#182438';
    ctx.beginPath();
    ctx.moveTo(1148, 654); ctx.lineTo(1331, 484); ctx.lineTo(1514, 654);
    ctx.lineTo(1490, 660); ctx.lineTo(1331, 512); ctx.lineTo(1172, 660);
    ctx.closePath();
    ctx.fill();
    drawSnowRoofCap(ctx, [[1146, 646], [1331, 480], [1516, 646]], 26, 26, rng);

    drawAlpineBalcony(1214, 692, 234, 38);
    drawFestiveWreath(ctx, 1331, 608, 17);

    drawPineGarland(ctx, 868, 646, 922, 672, 22, 5);
    drawPineGarland(ctx, 1138, 668, 1192, 652, 20, 5);

    drawFoundationSnowbank(200, 955, 195, 58);
    drawFoundationSnowbank(505, 962, 180, 52);
    drawFoundationSnowbank(780, 960, 175, 50);
    drawFoundationSnowbank(1028, 956, 165, 48);
    drawFoundationSnowbank(1330, 956, 200, 58);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// =========================================================================
// 7. DYNAMIC 10 FPS COZY VILLAGE WINDOWS ANIMATOR (512x340 — 9x FASTER GPU UPLOAD!)
// Renders in virtual 1536x1024 coordinate space scaled cleanly to 512x340 so
// gl.texImage2D uploads only 0.68 MB instead of 6.3 MB — silky 60 FPS!
// =========================================================================
export function renderSkiVillageWindows(ctx, elapsedTime, audio, options = {}) {
    const cw = ctx.canvas.width;
    const ch = ctx.canvas.height;
    ctx.clearRect(0, 0, cw, ch);

    ctx.save();
    ctx.scale(cw / 1536, ch / 1024);

    const bpm = (audio && audio.currentBPM > 40) ? audio.currentBPM : 122;
    const beatPhase = (elapsedTime * bpm / 60.0);
    const beatStep = Math.floor(beatPhase);
    const beatPulse = Math.pow(0.5 + 0.5 * Math.cos(beatPhase * Math.PI * 2), 2.2);
    const bass = Math.min(1.0, (audio && (audio.bassImpact || audio.smoothedBass)) || 0);
    const mid = Math.min(1.0, (audio && audio.smoothedMid) || 0);
    const treble = Math.min(1.0, (audio && audio.smoothedTreble) || 0);
    const warmth = typeof options.cozyWarmth === 'number' ? options.cozyWarmth : 1.0;

    // Vibrant indoor club disco hues cycling smoothly & popping on beats across all chalet windows!
    const discoHues = [325, 190, 275, 42, 145, 212, 352, 175];

    function drawCozyWindow(x, y, w, h, style = 'hearth', phase = 0) {
        const flicker = 0.88 + 0.12 * Math.sin(elapsedTime * 5.2 + phase)
            + 0.08 * Math.sin(elapsedTime * 11.7 + phase * 2.1)
            + bass * 0.28 + beatPulse * 0.16;
        const glowAmt = Math.min(1.55, flicker * warmth);
        const cx = x + w * 0.5;
        const cy = y + h * 0.5;

        // Per-room shifting indoor disco colors (beat-stepped + smooth sweep so every room parties!)
        const roomSlot = Math.abs(Math.floor(phase * 3.1));
        const hueA = (discoHues[(beatStep + roomSlot) % discoHues.length] + Math.sin(elapsedTime * 1.1 + phase) * 24 + 360) % 360;
        const hueB = (discoHues[(beatStep + roomSlot + 3) % discoHues.length] + Math.cos(elapsedTime * 1.4 + phase) * 24 + 360) % 360;
        const sat = 92;
        const lightA = Math.min(76, 54 + beatPulse * 14 + bass * 14);
        const lightB = Math.min(72, 46 + mid * 14 + treble * 12);

        // 1. Vibrant Color-Changing Exterior Disco Light Spill Halo (zero createRadialGradient allocs!)
        const spillR = Math.max(w, h) * 1.25;
        ctx.fillStyle = `hsla(${hueB}, ${sat}%, 55%, ${(Math.min(0.26, 0.16 * glowAmt)).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(cx, cy + h * 0.1, spillR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `hsla(${hueA}, ${sat}%, ${Math.min(78, lightA + 6)}%, ${(Math.min(0.45, 0.28 * glowAmt)).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(cx, cy + h * 0.1, spillR * 0.62, 0, Math.PI * 2);
        ctx.fill();

        // 2. Dual-Color Rotating Indoor Disco Wash Filling the Window Panes (zero gradient allocs!)
        ctx.fillStyle = `hsl(${hueA}, ${sat}%, ${lightA}%)`;
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = `hsla(${hueB}, ${sat}%, ${lightB}%, 0.55)`;
        ctx.beginPath();
        ctx.moveTo(x + w, y);
        ctx.lineTo(x + w, y + h);
        ctx.lineTo(x, y + h);
        ctx.closePath();
        ctx.fill();

        // 3. Sweeping Indoor Disco Spotlight Beams & Mirrorball Glints (clamped in-bounds — zero ctx.clip()!)
        const beamSweep1 = Math.sin(elapsedTime * 3.4 + phase) * w * 0.32;
        const beamSweep2 = Math.cos(elapsedTime * 2.8 + phase * 1.6) * w * 0.32;
        const b1L = Math.max(x, cx + beamSweep1 - w * 0.18);
        const b1R = Math.min(x + w, cx + beamSweep1 + w * 0.18);
        ctx.fillStyle = `hsla(${(hueA + 40) % 360}, 100%, 84%, ${(0.38 + beatPulse * 0.25).toFixed(2)})`;
        ctx.beginPath();
        ctx.moveTo(cx + beamSweep1 * 0.2, y);
        ctx.lineTo(b1L, y + h);
        ctx.lineTo(b1R, y + h);
        ctx.closePath();
        ctx.fill();

        const b2L = Math.max(x, cx - beamSweep2 - w * 0.14);
        const b2R = Math.min(x + w, cx - beamSweep2 + w * 0.14);
        ctx.fillStyle = `hsla(${(hueB + 30) % 360}, 100%, 86%, ${(0.32 + treble * 0.28).toFixed(2)})`;
        ctx.beginPath();
        ctx.moveTo(cx - beamSweep2 * 0.2, y);
        ctx.lineTo(b2L, y + h);
        ctx.lineTo(b2R, y + h);
        ctx.closePath();
        ctx.fill();

        // Sparkling indoor mirrorball dots drifting across the room ceiling/wall
        ctx.fillStyle = `rgba(255, 255, 255, ${(0.55 + beatPulse * 0.35).toFixed(2)})`;
        const dotSz = 4.2 + treble * 2.0;
        for (let d = 0; d < 4; d++) {
            const dx = x + 3 + ((elapsedTime * 24 + phase * 19 + d * 27) % Math.max(6, w - 8));
            const dy = y + h * (0.20 + (d % 3) * 0.24);
            ctx.fillRect(dx, dy, dotSz, dotSz);
        }

        // Subtle indoor silhouettes (hearth glow, indoor Christmas tree, or dancing partygoers!)
        if (style === 'hearth') {
            const fh = h * (0.42 + 0.16 * Math.sin(elapsedTime * 7.8 + phase) + bass * 0.18);
            ctx.fillStyle = 'rgba(255, 248, 224, 0.42)';
            ctx.fillRect(x + w * 0.14, y + h - fh, w * 0.72, fh);
        } else if (style === 'tree') {
            ctx.fillStyle = 'rgba(14, 22, 18, 0.62)';
            ctx.beginPath();
            ctx.moveTo(cx, y + h * 0.16);
            ctx.lineTo(cx + w * 0.32, y + h * 0.92);
            ctx.lineTo(cx - w * 0.32, y + h * 0.92);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#fff9d6';
            ctx.fillRect(cx - 4, y + h * 0.16 - 4, 8, 8);
            const cols = ['#ff3b4e', '#ffe066', '#48e5ff', '#ffffff'];
            const osz = 4.5 + treble * 1.8;
            for (let i = 0; i < 6; i++) {
                const row = (i + 1) / 7;
                const ox = cx + Math.sin(i * 2.4) * row * w * 0.24;
                const oy = y + h * (0.24 + row * 0.60);
                ctx.fillStyle = cols[i % cols.length];
                ctx.fillRect(ox - osz * 0.5, oy - osz * 0.5, osz, osz);
            }
        } else if (style === 'apres') {
            const sway1 = Math.sin(beatPhase * Math.PI + phase) * 3.5;
            const sway2 = Math.sin(beatPhase * Math.PI + phase + 1.4) * 3.5;
            ctx.fillStyle = 'rgba(18, 10, 26, 0.58)';
            ctx.beginPath();
            ctx.arc(x + w * 0.30 + sway1 * 0.4, y + h * 0.62, w * 0.08, 0, Math.PI * 2);
            ctx.arc(x + w * 0.68 + sway2 * 0.4, y + h * 0.60, w * 0.08, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillRect(x + w * 0.20 + sway1 * 0.2, y + h * 0.72, w * 0.20, h * 0.28);
            ctx.fillRect(x + w * 0.58 + sway2 * 0.2, y + h * 0.70, w * 0.20, h * 0.30);
        }

        // Timber frame & cross mullions
        ctx.strokeStyle = '#2d1910';
        ctx.lineWidth = 5;
        ctx.strokeRect(x, y, w, h);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx, y); ctx.lineTo(cx, y + h);
        ctx.moveTo(x, cy); ctx.lineTo(x + w, cy);
        ctx.stroke();

        // Snow sill catching the colored disco glow from inside the window!
        ctx.fillStyle = `hsla(${hueA}, 60%, 88%, 0.94)`;
        ctx.fillRect(x - 5, y + h - 1, w + 10, 6);
    }

    drawCozyWindow(116, 668, 56, 46, 'cozy', 0.4);
    drawCozyWindow(230, 668, 56, 46, 'hearth', 1.7);
    drawCozyWindow(108, 788, 84, 52, 'apres', 2.3);
    drawCozyWindow(212, 788, 84, 52, 'tree', 3.1);

    drawCozyWindow(590, 412, 80, 56, 'cozy', 0.9);
    drawCozyWindow(424, 534, 68, 74, 'hearth', 1.2);
    drawCozyWindow(524, 534, 72, 74, 'apres', 2.0);
    drawCozyWindow(664, 534, 72, 74, 'hearth', 3.4);
    drawCozyWindow(768, 534, 68, 74, 'cozy', 4.1);
    drawCozyWindow(424, 696, 112, 92, 'tree', 0.2);
    drawCozyWindow(724, 696, 112, 92, 'apres', 1.5);

    // Church stained-glass rose window & lancets (zero radial gradient allocs!)
    const rx = 1028;
    const ry = 696;
    const rPulse = 0.85 + 0.15 * Math.sin(elapsedTime * 2.2) + bass * 0.22;
    ctx.fillStyle = `rgba(255, 196, 98, ${(0.24 * rPulse).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(rx, ry, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 224, 138, ${(0.42 * rPulse).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(rx, ry, 36, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffcb56';
    ctx.beginPath();
    ctx.arc(rx, ry, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#242b38';
    ctx.lineWidth = 3;
    ctx.stroke();

    const lancets = [[952, 748], [1104, 748], [1024, 488]];
    for (const [lx, ly] of lancets) {
        ctx.fillStyle = '#ffd57a';
        ctx.beginPath();
        ctx.arc(lx, ly + 14, 14, Math.PI, 0);
        ctx.lineTo(lx + 14, ly + 56);
        ctx.lineTo(lx - 14, ly + 56);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#252d3c';
        ctx.lineWidth = 3;
        ctx.stroke();
    }

    drawCozyWindow(1238, 654, 62, 52, 'hearth', 2.8);
    drawCozyWindow(1362, 654, 62, 52, 'cozy', 3.9);
    drawCozyWindow(1224, 764, 92, 64, 'tree', 4.6);
    drawCozyWindow(1344, 764, 92, 64, 'apres', 5.2);

    ctx.restore();
}

// =========================================================================
// 8. GRAND VILLAGE SQUARE CHRISTMAS TREE (1024x1536 — Hyper-Detailed Botanical)
// =========================================================================
export function createSkiVillageTreeTexture() {
    return createBotanicalChristmasTreeTexture();
}

// =========================================================================
// 9. GLISTENING SNOW VALLEY FLOOR & WINDING VILLAGE LANE (2048x1024)
// =========================================================================
export function createSkiSnowGroundTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 2048;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');
    const rng = seededRand(551225);

    const baseGrad = ctx.createLinearGradient(0, 0, 0, 1024);
    baseGrad.addColorStop(0.0, '#7ea2cc');
    baseGrad.addColorStop(0.28, '#b5d2ef');
    baseGrad.addColorStop(0.62, '#d6e9fc');
    baseGrad.addColorStop(1.0, '#96b8de');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, 2048, 1024);

    for (let i = 0; i < 42; i++) {
        const dx = rng() * 2048;
        const dy = rng() * 1024;
        const dr = 110 + rng() * 240;
        const dg = ctx.createRadialGradient(dx, dy, 10, dx, dy, dr);
        if (i % 2 === 0) {
            dg.addColorStop(0.0, 'rgba(255, 255, 255, 0.34)');
            dg.addColorStop(1.0, 'rgba(220, 238, 255, 0.0)');
        } else {
            dg.addColorStop(0.0, 'rgba(65, 102, 148, 0.24)');
            dg.addColorStop(1.0, 'rgba(65, 102, 148, 0.0)');
        }
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.ellipse(dx, dy, dr, dr * 0.45, (rng() - 0.5) * 0.4, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(960, 40);
    ctx.bezierCurveTo(1060, 280, 860, 560, 990, 1024);
    ctx.lineTo(1235, 1024);
    ctx.bezierCurveTo(1090, 560, 1265, 280, 1110, 40);
    ctx.closePath();

    const roadGrad = ctx.createLinearGradient(0, 40, 0, 1024);
    roadGrad.addColorStop(0.0, '#62738c');
    roadGrad.addColorStop(0.45, '#7e8fa6');
    roadGrad.addColorStop(1.0, '#5a6b84');
    ctx.fillStyle = roadGrad;
    ctx.fill();

    ctx.clip();
    for (let i = 0; i < 480; i++) {
        const cx = 820 + rng() * 480;
        const cy = 40 + rng() * 980;
        ctx.fillStyle = rng() < 0.35
            ? 'rgba(225, 240, 255, 0.35)'
            : `rgba(${78 + Math.floor(rng() * 40)}, ${92 + Math.floor(rng() * 38)}, ${114 + Math.floor(rng() * 36)}, 0.45)`;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 8 + rng() * 14, 4 + rng() * 6, (rng() - 0.5) * 0.3, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();

    const warmPools = [
        [450, 210, 240], [880, 195, 310], [1180, 220, 260],
        [1560, 240, 250], [920, 520, 200], [1170, 560, 200],
        [975, 780, 220], [1220, 810, 210]
    ];
    for (const [wx, wy, wr] of warmPools) {
        const wg = ctx.createRadialGradient(wx, wy, 10, wx, wy, wr);
        wg.addColorStop(0.0, 'rgba(255, 208, 124, 0.44)');
        wg.addColorStop(0.55, 'rgba(255, 168, 72, 0.16)');
        wg.addColorStop(1.0, 'rgba(255, 140, 50, 0.0)');
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.ellipse(wx, wy, wr, wr * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    for (let s = 0; s < 580; s++) {
        ctx.fillStyle = `rgba(255, 255, 255, ${0.3 + rng() * 0.55})`;
        ctx.fillRect(rng() * 2048, rng() * 1024, 2, 2);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// =========================================================================
// 10. WROUGHT-IRON ALPINE STREET LANTERN WITH CHRISTMAS WREATH (192x512)
// =========================================================================
export function createSkiStreetLanternTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 192;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 192, 512);
    const cx = 96;

    const halo = ctx.createRadialGradient(cx, 102, 8, cx, 102, 88);
    halo.addColorStop(0.0, 'rgba(255, 248, 210, 0.96)');
    halo.addColorStop(0.28, 'rgba(255, 196, 86, 0.58)');
    halo.addColorStop(0.65, 'rgba(255, 148, 36, 0.18)');
    halo.addColorStop(1.0, 'rgba(255, 120, 20, 0.0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, 102, 88, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#121a26';
    ctx.fillRect(cx - 6, 146, 12, 336);
    ctx.fillStyle = '#2a3a52';
    ctx.fillRect(cx - 5, 146, 3, 336);
    ctx.fillStyle = '#101824';
    ctx.beginPath();
    ctx.moveTo(cx - 22, 492); ctx.lineTo(cx - 12, 438);
    ctx.lineTo(cx + 12, 438); ctx.lineTo(cx + 22, 492);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#182230';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 28, 160); ctx.lineTo(cx + 28, 160);
    ctx.stroke();

    const glassGrad = ctx.createRadialGradient(cx, 104, 4, cx, 104, 26);
    glassGrad.addColorStop(0.0, '#ffffff');
    glassGrad.addColorStop(0.45, '#ffe188');
    glassGrad.addColorStop(1.0, '#f2992c');
    ctx.fillStyle = glassGrad;
    ctx.beginPath();
    ctx.moveTo(cx - 22, 78); ctx.lineTo(cx + 22, 78);
    ctx.lineTo(cx + 15, 134); ctx.lineTo(cx - 15, 134);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#121a26';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, 78); ctx.lineTo(cx, 134); ctx.stroke();

    ctx.fillStyle = '#101824';
    ctx.beginPath();
    ctx.moveTo(cx - 29, 78); ctx.lineTo(cx, 48); ctx.lineTo(cx + 29, 78);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e5f3ff';
    ctx.beginPath();
    ctx.moveTo(cx - 26, 73);
    ctx.quadraticCurveTo(cx, 44, cx + 26, 73);
    ctx.quadraticCurveTo(cx, 62, cx - 26, 73);
    ctx.fill();

    drawFestiveWreath(ctx, cx, 188, 15);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// =========================================================================
// 11. VAL D'ISÈRE OLYMPIQUE 3S TÉLÉPHÉRIQUE GONDOLA CABIN (256x320)
// Faithfully modeled on the iconic 3S Olympique cabins in Val d'Isère:
//   - Twin-cable 3S mechanical bogie carriage with 4 silver roller pulleys
//   - Sculpted sweeping curved gunmetal hanger arm
//   - Wide panoramic curved tinted-glass cabin with sleek vertical mullions
//   - Lower hull fairing in 'white', 'black', or iconic 'pink' livery with
//     dark bumper trim, centered "Val d'Isère" lettering & winged eagle crests!
// =========================================================================
export function createSkiGondolaTexture(variant = 'white') {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 320;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 256, 320);
    const cx = 128;

    const styles = {
        white: {
            hullTop: '#f6f9fd',
            hullMid: '#e6eef6',
            hullBot: '#cdd9e6',
            roofCol: '#cfd9e4',
            textCol: '#c61c22',
            eagleCol: '#cc1e24',
            trimCol: '#171e29',
            rimGlow: 'rgba(220, 240, 255, 0.28)'
        },
        black: {
            hullTop: '#2c3442',
            hullMid: '#181e28',
            hullBot: '#0d1118',
            roofCol: '#242b38',
            textCol: '#f6f8fc',
            eagleCol: '#e4252e',
            trimCol: '#070a10',
            rimGlow: 'rgba(130, 185, 255, 0.24)'
        },
        pink: {
            hullTop: '#ff6eb8',
            hullMid: '#e82985',
            hullBot: '#b61664',
            roofCol: '#ff8cc8',
            textCol: '#ffffff',
            eagleCol: '#ffffff',
            trimCol: '#241022',
            rimGlow: 'rgba(255, 110, 195, 0.42)'
        }
    };
    const st = styles[variant] || styles.white;

    // 1. Subtle Ambient Alpine Glow Behind Cabin (helps black/white/pink pop against dark peaks!)
    const ambGlow = ctx.createRadialGradient(cx, 206, 18, cx, 206, 108);
    ambGlow.addColorStop(0.0, st.rimGlow);
    ambGlow.addColorStop(0.55, 'rgba(255, 224, 152, 0.16)');
    ambGlow.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = ambGlow;
    ctx.beginPath();
    ctx.arc(cx, 206, 108, 0, Math.PI * 2);
    ctx.fill();

    // 2. Iconic 3S Twin-Cable Mechanical Bogie Carriage with 4 Gleaming Roller Pulleys!
    ctx.save();
    ctx.translate(cx - 4, 34);
    ctx.rotate(-0.24); // Matches the diagonal ascent angle of the Olympique 3S cableway

    // Metallic bogie frame beam
    ctx.fillStyle = '#202b38';
    ctx.strokeStyle = '#6f859e';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-52, -13, 104, 24, 7);
    ctx.fill();
    ctx.stroke();

    // Central clamp & hydraulic damper struts
    ctx.fillStyle = '#3c4c60';
    ctx.fillRect(-38, -7, 76, 11);

    // 4 Prominent Circular Silver Roller Wheels riding the dual 3S cables
    const wheelXs = [-36, -12, 12, 36];
    for (const wx of wheelXs) {
        ctx.fillStyle = '#d4e2f0';
        ctx.beginPath();
        ctx.arc(wx, -1, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#263445';
        ctx.beginPath();
        ctx.arc(wx, -1, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#eef6ff';
        ctx.beginPath();
        ctx.arc(wx - 1.5, -2.5, 2.4, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();

    // 3. Sculpted Sweeping Curved Hanger Arm (3S Signature Swan-Neck Arm!)
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#18212e';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(cx - 10, 42);
    ctx.bezierCurveTo(cx - 16, 86, cx - 14, 122, cx + 2, 144);
    ctx.stroke();

    // Metallic brushed-steel highlight edge on curved arm
    ctx.strokeStyle = '#5d738d';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx - 13, 45);
    ctx.bezierCurveTo(cx - 18, 86, cx - 16, 120, cx - 2, 140);
    ctx.stroke();

    // Roof mount housing bracket
    ctx.fillStyle = '#18202c';
    ctx.beginPath();
    ctx.roundRect(cx - 32, 134, 64, 15, 6);
    ctx.fill();
    ctx.restore();

    // 4. Wide Aerodynamic Olympique 3S Cabin Silhouette (Curved Panoramic Profile!)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(56, 146);                        // Top-left roof corner
    ctx.quadraticCurveTo(cx, 139, 200, 146);    // Gently arched cabin roof
    ctx.bezierCurveTo(222, 160, 232, 206, 224, 240); // Swept right panoramic glass flank
    ctx.quadraticCurveTo(217, 272, 200, 286);   // Tapered lower right hull
    ctx.quadraticCurveTo(cx, 294, 56, 286);     // Sleek curved underside
    ctx.quadraticCurveTo(39, 272, 32, 240);     // Tapered lower left hull
    ctx.bezierCurveTo(24, 206, 34, 160, 56, 146); // Swept left panoramic glass flank
    ctx.closePath();

    // Fill entire cabin shell with lower-hull livery gradient first
    const hullGrad = ctx.createLinearGradient(32, 144, 224, 290);
    hullGrad.addColorStop(0.0, st.hullTop);
    hullGrad.addColorStop(0.55, st.hullMid);
    hullGrad.addColorStop(1.0, st.hullBot);
    ctx.fillStyle = hullGrad;
    ctx.fill();

    // Clip interior details cleanly inside the curved Olympique silhouette
    ctx.clip();

    // 4a. Sleek Roof Cap Rim
    ctx.fillStyle = st.roofCol;
    ctx.fillRect(24, 136, 208, 17);

    // 4b. Wide Dark Panoramic Tinted Glass Band (y: 152 .. 232)
    const glassGrad = ctx.createLinearGradient(30, 152, 220, 232);
    glassGrad.addColorStop(0.0, '#16263b');
    glassGrad.addColorStop(0.35, '#243c59');
    glassGrad.addColorStop(0.7, '#121d2d');
    glassGrad.addColorStop(1.0, '#0a101a');
    ctx.fillStyle = glassGrad;
    ctx.fillRect(22, 152, 212, 82);

    // Subtle warm cozy interior cabin illumination + silhouettes of happy skiers inside!
    const cabLight = ctx.createRadialGradient(cx, 198, 12, cx, 198, 76);
    cabLight.addColorStop(0.0, 'rgba(255, 224, 148, 0.42)');
    cabLight.addColorStop(0.7, 'rgba(255, 180, 92, 0.14)');
    cabLight.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = cabLight;
    ctx.fillRect(42, 156, 172, 78);

    // Skier passenger silhouettes inside panoramic glass
    ctx.fillStyle = 'rgba(12, 18, 28, 0.72)';
    for (const px of [78, 108, 142, 174]) {
        ctx.beginPath();
        ctx.arc(px, 194, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(px - 11, 203, 22, 28, 7);
        ctx.fill();
    }

    // Crisp Alpine Sky / Snow Specular Reflection Streak across Curved Glass!
    const glareGrad = ctx.createLinearGradient(50, 152, 185, 224);
    glareGrad.addColorStop(0.0, 'rgba(220, 244, 255, 0.34)');
    glareGrad.addColorStop(0.35, 'rgba(255, 255, 255, 0.08)');
    glareGrad.addColorStop(0.6, 'rgba(180, 220, 255, 0.20)');
    glareGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = glareGrad;
    ctx.beginPath();
    ctx.moveTo(46, 154);
    ctx.lineTo(132, 154);
    ctx.lineTo(94, 232);
    ctx.lineTo(36, 232);
    ctx.closePath();
    ctx.fill();

    // Sleek Vertical Structural Glass Mullions (exactly matching the 3S Olympique curved front windows!)
    ctx.strokeStyle = '#0e1520';
    ctx.lineWidth = 4.5;
    for (const mx of [62, 95, 161, 194]) {
        ctx.beginPath();
        const curveOff = mx < cx ? -10 : 10;
        ctx.moveTo(mx, 150);
        ctx.quadraticCurveTo(mx + curveOff * 0.4, 192, mx + curveOff * 0.15, 235);
        ctx.stroke();
    }
    // Horizontal window beltline & dark trim frame
    ctx.fillStyle = '#111824';
    ctx.fillRect(20, 230, 216, 6);

    // 4c. Dark Lower Protective Bumper Stripe & Subtle Panel Line
    ctx.fillStyle = st.trimCol;
    ctx.fillRect(28, 279, 200, 8);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(32, 238);
    ctx.lineTo(224, 238);
    ctx.stroke();

    // 4d. Iconic Val d'Isère Winged Eagle Crests Flanking "Val d'Isère" Livery!
    function drawValDisereEagle(ex, ey) {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.fillStyle = st.eagleCol;
        // Spread stylized alpine eagle wings
        ctx.beginPath();
        ctx.moveTo(0, -2);
        ctx.lineTo(-14, -7);
        ctx.lineTo(-10, -1);
        ctx.lineTo(-12, 2);
        ctx.lineTo(-4, 2);
        ctx.lineTo(0, 10);
        ctx.lineTo(4, 2);
        ctx.lineTo(12, 2);
        ctx.lineTo(10, -1);
        ctx.lineTo(14, -7);
        ctx.closePath();
        ctx.fill();
        // Tiny crown/head dot
        ctx.beginPath();
        ctx.arc(0, -5, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
    drawValDisereEagle(58, 258);
    drawValDisereEagle(198, 258);

    // Bold Centered "Val d'Isère" Serif Livery Text (exactly like the Olympique 3S photo!)
    ctx.fillStyle = st.textCol;
    ctx.font = 'bold 21px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText("Val d'Isère", cx, 258);

    ctx.restore(); // end cabin clip

    // Crisp outer silhouette edge rim so cabin reads sharply against both snow & twilight sky
    ctx.strokeStyle = variant === 'black' ? 'rgba(180, 214, 255, 0.42)' : 'rgba(18, 28, 42, 0.55)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(56, 146);
    ctx.quadraticCurveTo(cx, 139, 200, 146);
    ctx.bezierCurveTo(222, 160, 232, 206, 224, 240);
    ctx.quadraticCurveTo(217, 272, 200, 286);
    ctx.quadraticCurveTo(cx, 294, 56, 286);
    ctx.quadraticCurveTo(39, 272, 32, 240);
    ctx.bezierCurveTo(24, 206, 34, 160, 56, 146);
    ctx.closePath();
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// =========================================================================
// 12. CARVING SKIER SILHOUETTE (128x128)
// =========================================================================
export function createSkierTexture(jacketColor = '#d62839') {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);

    const spray = ctx.createRadialGradient(34, 98, 2, 34, 98, 28);
    spray.addColorStop(0.0, 'rgba(245, 252, 255, 0.85)');
    spray.addColorStop(0.6, 'rgba(210, 234, 255, 0.35)');
    spray.addColorStop(1.0, 'rgba(200, 225, 255, 0.0)');
    ctx.fillStyle = spray;
    ctx.beginPath();
    ctx.arc(34, 98, 28, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#182438';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(28, 102); ctx.lineTo(94, 114);
    ctx.moveTo(34, 95); ctx.lineTo(100, 107);
    ctx.stroke();

    ctx.strokeStyle = '#1c2b42';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(62, 74); ctx.lineTo(70, 88); ctx.lineTo(62, 103);
    ctx.moveTo(68, 72); ctx.lineTo(78, 86); ctx.lineTo(72, 100);
    ctx.stroke();

    ctx.fillStyle = jacketColor;
    ctx.beginPath();
    ctx.ellipse(66, 62, 13, 18, 0.32, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ffd666';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(64, 48); ctx.quadraticCurveTo(46, 44, 34, 52);
    ctx.stroke();

    ctx.fillStyle = '#f5d2b5';
    ctx.beginPath();
    ctx.arc(73, 40, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = jacketColor;
    ctx.beginPath();
    ctx.arc(72, 37, 8.5, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(67, 29, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#b8cce0';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(76, 60); ctx.lineTo(40, 80);
    ctx.moveTo(82, 58); ctx.lineTo(48, 76);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// =========================================================================
// 12a-2. CARVING SNOWBOARDER TEXTURE (128x128)
// Sideways athletic snowboard stance, wide graphic board, big powder spray!
// =========================================================================
export function createSnowboarderTexture(jacketColor = '#ff5a1f', boardColor = '#00e5ff') {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);

    // Big roostertail powder spray arcing behind carving snowboard edge
    const spray = ctx.createRadialGradient(34, 96, 3, 32, 94, 34);
    spray.addColorStop(0.0, 'rgba(250, 254, 255, 0.92)');
    spray.addColorStop(0.55, 'rgba(205, 234, 255, 0.45)');
    spray.addColorStop(1.0, 'rgba(200, 225, 255, 0.0)');
    ctx.fillStyle = spray;
    ctx.beginPath();
    ctx.arc(32, 94, 34, 0, Math.PI * 2);
    ctx.fill();

    // Wide twin-tip freestyle snowboard angled across slope
    ctx.save();
    ctx.translate(66, 102);
    ctx.rotate(0.24);
    ctx.fillStyle = '#141a26';
    ctx.beginPath();
    ctx.roundRect(-38, -5, 76, 11, 5.5);
    ctx.fill();
    ctx.fillStyle = boardColor;
    ctx.beginPath();
    ctx.roundRect(-34, -3.5, 68, 7.5, 4);
    ctx.fill();
    // Bindings
    ctx.fillStyle = '#101520';
    ctx.fillRect(-16, -6, 8, 9);
    ctx.fillRect(10, -6, 8, 9);
    ctx.restore();

    // Wide bent-knee sideways snowboard stance legs (baggy snow pants)
    ctx.strokeStyle = '#1a2334';
    ctx.lineWidth = 9.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(60, 72); ctx.lineTo(50, 86); ctx.lineTo(54, 98);
    ctx.moveTo(72, 74); ctx.lineTo(78, 88); ctx.lineTo(76, 102);
    ctx.stroke();

    // Outstretched balancing snowboarder arms!
    ctx.strokeStyle = jacketColor;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(58, 56); ctx.lineTo(36, 52);
    ctx.moveTo(74, 58); ctx.lineTo(96, 66);
    ctx.stroke();
    ctx.fillStyle = '#121824';
    ctx.beginPath();
    ctx.arc(35, 52, 3.8, 0, Math.PI * 2);
    ctx.arc(97, 66, 3.8, 0, Math.PI * 2);
    ctx.fill();

    // Baggy freestyle snowboard jacket torso + stripe
    ctx.fillStyle = jacketColor;
    ctx.beginPath();
    ctx.ellipse(66, 61, 13, 17, 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(54, 58, 24, 4);

    // Head, knit snowboard beanie & bright mirrored goggles
    ctx.fillStyle = '#f3ceb0';
    ctx.beginPath();
    ctx.arc(68, 39, 8.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#182234';
    ctx.beginPath();
    ctx.arc(68, 36, 8.8, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = boardColor;
    ctx.fillRect(62, 36, 13, 4.2);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// =========================================================================
// 12a-3. WIPED-OUT / FALLEN TUMBLING SKIER TEXTURE (128x128)
// Big snowy crash poof cloud with skis & poles flying wildly akimbo!
// =========================================================================
export function createFallenSkierTexture(jacketColor = '#dc2638') {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);

    // Fluffy comic powder-crash explosion cloud!
    const poof = ctx.createRadialGradient(64, 72, 8, 64, 72, 48);
    poof.addColorStop(0.0, 'rgba(255, 255, 255, 0.96)');
    poof.addColorStop(0.55, 'rgba(220, 240, 255, 0.72)');
    poof.addColorStop(1.0, 'rgba(195, 224, 255, 0.0)');
    ctx.fillStyle = poof;
    ctx.beginPath();
    ctx.arc(64, 72, 48, 0, Math.PI * 2);
    ctx.fill();

    // Detached/crossed skis sticking up wildly into the air!
    ctx.strokeStyle = '#182438';
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(22, 46); ctx.lineTo(94, 88);
    ctx.moveTo(36, 94); ctx.lineTo(106, 36);
    ctx.stroke();

    // Tumbled skier legs & boots sticking up out of the snowbank
    ctx.strokeStyle = '#1c2b42';
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.moveTo(58, 72); ctx.lineTo(44, 52);
    ctx.moveTo(68, 74); ctx.lineTo(82, 50);
    ctx.stroke();

    // Sprawled bright ski jacket torso & waving arms
    ctx.fillStyle = jacketColor;
    ctx.beginPath();
    ctx.ellipse(64, 76, 16, 11, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = jacketColor;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(52, 76); ctx.lineTo(36, 66);
    ctx.moveTo(76, 78); ctx.lineTo(96, 72);
    ctx.stroke();

    // Head peeking out of snow with flying ski pole!
    ctx.fillStyle = '#f5d2b5';
    ctx.beginPath();
    ctx.arc(54, 82, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = jacketColor;
    ctx.beginPath();
    ctx.arc(52, 79, 7.8, Math.PI * 0.9, Math.PI * 0.1);
    ctx.fill();

    // Flying ski pole & snowy puffs
    ctx.strokeStyle = '#d4e8ff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(88, 28); ctx.lineTo(112, 62);
    ctx.stroke();

    // Extra crisp white snowballs/puffs popping off the tumble
    ctx.fillStyle = '#ffffff';
    for (const [px, py, pr] of [[30, 62, 6], [96, 56, 7], [48, 38, 5], [82, 94, 6.5]]) {
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// =========================================================================
// 12a-4. NAUGHTY SQUIRREL THROWN PROJECTILE TEXTURE (64x64: 'nut' or 'snowball')
// =========================================================================
export function createSquirrelProjectileTexture(kind = 'nut') {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 64, 64);

    if (kind === 'snowball') {
        const g = ctx.createRadialGradient(28, 28, 4, 32, 32, 26);
        g.addColorStop(0.0, '#ffffff');
        g.addColorStop(0.55, '#d8eeff');
        g.addColorStop(0.82, 'rgba(165, 215, 255, 0.55)');
        g.addColorStop(1.0, 'rgba(165, 215, 255, 0.0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(32, 32, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(32, 32, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#b4daff';
        ctx.beginPath();
        ctx.arc(36, 36, 8, 0, Math.PI * 2);
        ctx.fill();
    } else {
        // Gleaming frosted Alpine Acorn / Pinecone Nut with bright warm rim so it's super visible in flight!
        const halo = ctx.createRadialGradient(32, 32, 6, 32, 32, 28);
        halo.addColorStop(0.0, 'rgba(255, 224, 150, 0.65)');
        halo.addColorStop(1.0, 'rgba(255, 200, 100, 0.0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(32, 32, 28, 0, Math.PI * 2);
        ctx.fill();

        // Nut body
        const nutGrad = ctx.createRadialGradient(28, 30, 3, 32, 34, 16);
        nutGrad.addColorStop(0.0, '#d88c42');
        nutGrad.addColorStop(0.6, '#8b4a1c');
        nutGrad.addColorStop(1.0, '#4a220a');
        ctx.fillStyle = nutGrad;
        ctx.beginPath();
        ctx.ellipse(32, 35, 13, 16, 0.18, 0, Math.PI * 2);
        ctx.fill();
        // Textured acorn cap + twig stem
        ctx.fillStyle = '#5c3114';
        ctx.beginPath();
        ctx.ellipse(30, 22, 14, 7.5, 0.18, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#3a1d0c';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(29, 15); ctx.lineTo(27, 8);
        ctx.stroke();
        // Frost glint
        ctx.fillStyle = 'rgba(255, 248, 232, 0.85)';
        ctx.beginPath();
        ctx.ellipse(27, 32, 3.2, 5.5, 0.2, 0, Math.PI * 2);
        ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// =========================================================================
// 12b. VAL D'ISÈRE PISTENBULLY PISTE BASHER / SNOWCAT GROOMER (320x160)
// Iconic crimson-red alpine snow groomer facing right:
//   - Heavy serrated black caterpillar tracks with 5 road bogie wheels
//   - Angular crimson-red cab with tinted windshield & warm dash glow
//   - Steel hydraulic front snow-plow blade + rear corduroy tiller finisher
//   - Twin piercing LED floodlight beams projecting ahead onto the snow
//   - Amber rooftop warning beacon housing (flashed live in 3D!)
// =========================================================================
export function createSkiPisteBasherTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 320, 160);

    // 1. Twin Piercing Volumetric Headlight Beams projecting forward (to the right!)
    const beamGrad = ctx.createLinearGradient(204, 82, 318, 128);
    beamGrad.addColorStop(0.0, 'rgba(255, 250, 224, 0.88)');
    beamGrad.addColorStop(0.35, 'rgba(255, 236, 172, 0.42)');
    beamGrad.addColorStop(0.75, 'rgba(215, 238, 255, 0.14)');
    beamGrad.addColorStop(1.0, 'rgba(215, 238, 255, 0.0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(192, 68);
    ctx.lineTo(318, 86);
    ctx.lineTo(316, 142);
    ctx.lineTo(196, 102);
    ctx.closePath();
    ctx.fill();

    // Soft snow-glow reflection puddle under tracks & front blade
    const underGlow = ctx.createRadialGradient(168, 126, 12, 168, 126, 98);
    underGlow.addColorStop(0.0, 'rgba(255, 230, 165, 0.34)');
    underGlow.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = underGlow;
    ctx.beginPath();
    ctx.ellipse(168, 130, 96, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Trailing Rear Groomed-Powder Mist & Rear Hydraulic Corduroy Tiller Finisher
    const sprayGrad = ctx.createRadialGradient(48, 118, 4, 46, 118, 34);
    sprayGrad.addColorStop(0.0, 'rgba(236, 248, 255, 0.72)');
    sprayGrad.addColorStop(0.6, 'rgba(200, 226, 252, 0.28)');
    sprayGrad.addColorStop(1.0, 'rgba(200, 226, 252, 0.0)');
    ctx.fillStyle = sprayGrad;
    ctx.beginPath();
    ctx.arc(46, 118, 34, 0, Math.PI * 2);
    ctx.fill();

    // Rear tiller arm & red/black corduroy snow finisher
    ctx.strokeStyle = '#1e2836';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(86, 108); ctx.lineTo(54, 120);
    ctx.stroke();
    ctx.fillStyle = '#b61926';
    ctx.beginPath();
    ctx.roundRect(38, 114, 34, 14, 4);
    ctx.fill();
    ctx.fillStyle = '#151b24';
    ctx.fillRect(36, 124, 38, 6);

    // 3. Heavy Wide Black Serrated Caterpillar Snow Tracks + 5 Road Wheels
    ctx.fillStyle = '#0f141d';
    ctx.strokeStyle = '#38465a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(78, 104, 116, 28, 13);
    ctx.fill();
    ctx.stroke();

    // Grouser tread teeth along top & bottom of track
    ctx.fillStyle = '#253142';
    for (let tx = 86; tx <= 186; tx += 10) {
        ctx.fillRect(tx, 101, 5, 4);
        ctx.fillRect(tx, 130, 5, 4);
    }

    // 5 Metallic Bogie Road Wheels inside track belt
    for (let w = 0; w < 5; w++) {
        const wx = 92 + w * 22;
        const wy = 118;
        ctx.fillStyle = '#3a4a60';
        ctx.beginPath();
        ctx.arc(wx, wy, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = w === 0 || w === 4 ? '#c81c2b' : '#7b8fa8';
        ctx.beginPath();
        ctx.arc(wx, wy, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#10151e';
        ctx.beginPath();
        ctx.arc(wx, wy, 2.2, 0, Math.PI * 2);
        ctx.fill();
    }

    // 4. Engine Deck / Rear Cargo Platform (Crimson Red & Brushed Steel Exhaust Stack)
    const deckGrad = ctx.createLinearGradient(84, 78, 84, 106);
    deckGrad.addColorStop(0.0, '#e62434');
    deckGrad.addColorStop(1.0, '#8f121e');
    ctx.fillStyle = deckGrad;
    ctx.beginPath();
    ctx.roundRect(84, 82, 64, 24, 5);
    ctx.fill();
    // Engine louver vents + vertical steel exhaust pipe
    ctx.fillStyle = '#181e28';
    ctx.fillRect(92, 87, 36, 12);
    ctx.strokeStyle = '#9db2c8';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(124, 82); ctx.lineTo(122, 62); ctx.lineTo(116, 58);
    ctx.stroke();

    // 5. Iconic Angular PistenBully Crimson-Red Operator Cab!
    const cabGrad = ctx.createLinearGradient(136, 52, 204, 106);
    cabGrad.addColorStop(0.0, '#ff3444');
    cabGrad.addColorStop(0.55, '#d61928');
    cabGrad.addColorStop(1.0, '#860e19');
    ctx.fillStyle = cabGrad;
    ctx.beginPath();
    ctx.moveTo(136, 106);
    ctx.lineTo(138, 60);
    ctx.lineTo(182, 58);
    ctx.lineTo(204, 84);
    ctx.lineTo(202, 106);
    ctx.closePath();
    ctx.fill();

    // Crisp white/silver racing stripe across cab side
    ctx.fillStyle = '#f2f7fc';
    ctx.fillRect(138, 92, 62, 5);

    // Wide Angled Panoramic Tinted Cab Windows + Warm Amber Operator Dashboard Glow
    const winGrad = ctx.createLinearGradient(144, 62, 196, 88);
    winGrad.addColorStop(0.0, '#162436');
    winGrad.addColorStop(0.55, '#2b4462');
    winGrad.addColorStop(1.0, '#ffba52');
    ctx.fillStyle = winGrad;
    ctx.beginPath();
    ctx.moveTo(144, 86);
    ctx.lineTo(146, 64);
    ctx.lineTo(179, 63);
    ctx.lineTo(196, 84);
    ctx.closePath();
    ctx.fill();
    // Window mullion bar & bright specular streak
    ctx.strokeStyle = '#11161f';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(172, 63); ctx.lineTo(174, 86);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(220, 244, 255, 0.55)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(150, 67); ctx.lineTo(166, 66);
    ctx.stroke();

    // 6. Roof Lightbar & Amber Warning Beacon Dome
    ctx.fillStyle = '#18202c';
    ctx.fillRect(150, 53, 30, 5);
    ctx.fillStyle = '#ff9814';
    ctx.beginPath();
    ctx.roundRect(156, 44, 12, 10, 4);
    ctx.fill();
    ctx.fillStyle = '#fff0a8';
    ctx.beginPath();
    ctx.arc(162, 48, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Bright Roof & Front Cab LED Headlight Pods
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(185, 59, 4.2, 0, Math.PI * 2);
    ctx.arc(201, 88, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // 7. Heavy Steel Hydraulic Front Snow-Plow Blade (curving forward to push snow!)
    ctx.strokeStyle = '#243040';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(194, 108); ctx.lineTo(224, 114);
    ctx.moveTo(198, 98); ctx.lineTo(222, 106);
    ctx.stroke();

    const bladeGrad = ctx.createLinearGradient(218, 94, 240, 134);
    bladeGrad.addColorStop(0.0, '#dce8f6');
    bladeGrad.addColorStop(0.45, '#8fa6be');
    bladeGrad.addColorStop(1.0, '#3a4a5e');
    ctx.fillStyle = bladeGrad;
    ctx.beginPath();
    ctx.moveTo(222, 92);
    ctx.quadraticCurveTo(234, 108, 242, 130);
    ctx.lineTo(228, 134);
    ctx.quadraticCurveTo(220, 114, 214, 96);
    ctx.closePath();
    ctx.fill();
    // Bright crimson blade top edge & freshly pushed snow curl in front of blade!
    ctx.fillStyle = '#d61928';
    ctx.fillRect(216, 91, 9, 4);
    ctx.fillStyle = 'rgba(244, 250, 255, 0.9)';
    ctx.beginPath();
    ctx.ellipse(244, 131, 10, 5.5, 0.12, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// =========================================================================
// 12c. VAL D'ISÈRE FREESTYLE SNOWPARK — BIG KICKER JUMP & RAINBOW JIB RAIL (512x256)
// Sculpted groomed snow tabletop kicker ramp, snowpark banner flags, bright
// takeoff lip markers, snowy landing transition & arched neon rainbow rail!
// =========================================================================
export function createSkiSnowparkTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 512, 256);

    // 1. Subtle floodlit snowpark ambience puddle along the groomed run
    const parkGlow = ctx.createRadialGradient(256, 150, 30, 256, 150, 235);
    parkGlow.addColorStop(0.0, 'rgba(220, 245, 255, 0.32)');
    parkGlow.addColorStop(0.65, 'rgba(0, 224, 255, 0.12)');
    parkGlow.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = parkGlow;
    ctx.beginPath();
    ctx.ellipse(256, 156, 235, 72, 0.16, 0, Math.PI * 2);
    ctx.fill();

    // 2. Sculpted Groomed Snow Kicker Jump Ramp (Left side, launching uphill-to-right!)
    // Deep blue-glacial side shadow wall of the kicker
    const sideGrad = ctx.createLinearGradient(72, 62, 198, 155);
    sideGrad.addColorStop(0.0, '#78a6d8');
    sideGrad.addColorStop(1.0, '#365a8a');
    ctx.fillStyle = sideGrad;
    ctx.beginPath();
    ctx.moveTo(46, 106);
    ctx.quadraticCurveTo(132, 92, 184, 52);  // Swept curved kicker takeoff lip!
    ctx.lineTo(208, 128);                     // Vertical back face of kicker lip
    ctx.lineTo(54, 126);
    ctx.closePath();
    ctx.fill();

    // Crisp moonlit snowy top deck of kicker ramp
    const deckGrad = ctx.createLinearGradient(46, 52, 188, 106);
    deckGrad.addColorStop(0.0, '#e8f5ff');
    deckGrad.addColorStop(0.55, '#ffffff');
    deckGrad.addColorStop(1.0, '#c6e2ff');
    ctx.fillStyle = deckGrad;
    ctx.beginPath();
    ctx.moveTo(42, 104);
    ctx.quadraticCurveTo(126, 86, 178, 46);
    ctx.lineTo(188, 54);
    ctx.quadraticCurveTo(136, 94, 52, 110);
    ctx.closePath();
    ctx.fill();

    // High-vis freestyle park orange/cyan takeoff lip edge paint & lip marker poles
    ctx.strokeStyle = '#ff5a1f';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(174, 48); ctx.lineTo(194, 58);
    ctx.stroke();
    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(184, 50); ctx.lineTo(184, 24);
    ctx.stroke();
    // Little bright orange takeoff pennant flag
    ctx.fillStyle = '#ff3b5c';
    ctx.beginPath();
    ctx.moveTo(184, 24); ctx.lineTo(204, 30); ctx.lineTo(184, 36);
    ctx.closePath();
    ctx.fill();

    // 3. Sculpted Snowy Landing Transition Mound (right-center)
    const landGrad = ctx.createLinearGradient(255, 118, 365, 194);
    landGrad.addColorStop(0.0, '#eef7ff');
    landGrad.addColorStop(0.5, '#b6d6f4');
    landGrad.addColorStop(1.0, 'rgba(62, 98, 146, 0.0)');
    ctx.fillStyle = landGrad;
    ctx.beginPath();
    ctx.moveTo(248, 148);
    ctx.quadraticCurveTo(286, 122, 342, 162);
    ctx.lineTo(395, 198);
    ctx.lineTo(256, 178);
    ctx.closePath();
    ctx.fill();

    // 4. Overhead "SNOWPARK" Start Gate Banner Poles (left of kicker)
    ctx.strokeStyle = '#182436';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(46, 108); ctx.lineTo(46, 36);
    ctx.moveTo(126, 98); ctx.lineTo(126, 26);
    ctx.stroke();
    // Vibrant neon-trimmed Snowpark banner stretching between poles
    const banGrad = ctx.createLinearGradient(46, 34, 126, 52);
    banGrad.addColorStop(0.0, '#ff1f7a');
    banGrad.addColorStop(0.5, '#ff7b1c');
    banGrad.addColorStop(1.0, '#00d8ff');
    ctx.fillStyle = banGrad;
    ctx.beginPath();
    ctx.moveTo(46, 38);
    ctx.lineTo(126, 28);
    ctx.lineTo(126, 48);
    ctx.lineTo(46, 58);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 10px "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.save();
    ctx.translate(86, 46);
    ctx.rotate(-0.12);
    ctx.fillText('SNOWPARK', 0, 2);
    ctx.restore();

    // 5. Arched Neon Rainbow Freestyle Jib / Grinding Rail (lower-right park lane!)
    // Rail support legs planted in snow
    ctx.strokeStyle = '#24344c';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(318, 178); ctx.lineTo(318, 206);
    ctx.moveTo(382, 166); ctx.lineTo(382, 212);
    ctx.moveTo(446, 204); ctx.lineTo(446, 226);
    ctx.stroke();

    // Glowing rainbow steel jib box rail arch!
    const railGrad = ctx.createLinearGradient(304, 175, 462, 205);
    railGrad.addColorStop(0.0, '#ff2a8e');
    railGrad.addColorStop(0.35, '#ffbe2e');
    railGrad.addColorStop(0.68, '#00f0ff');
    railGrad.addColorStop(1.0, '#8844ff');
    ctx.strokeStyle = railGrad;
    ctx.lineWidth = 9.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(304, 182);
    ctx.quadraticCurveTo(382, 146, 462, 206);
    ctx.stroke();

    // Gleaming polished steel top grind edge highlight
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(305, 179);
    ctx.quadraticCurveTo(382, 143, 461, 203);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// =========================================================================
// 13. SANTA CLAUS & 6 FLYING REINDEER SLEIGH (1024x256, Facing Right)
// Painterly moonlit-rim-lit sleigh with Santa, gift sack, golden harness
// reins, 6 galloping antlered reindeer & Rudolph's glowing red nose!
// =========================================================================
export function createSkiSantaSleighTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 1024, 256);

    // Subtle magical golden stardust aura behind sleigh
    const sleighAura = ctx.createRadialGradient(185, 148, 12, 185, 148, 140);
    sleighAura.addColorStop(0.0, 'rgba(255, 224, 132, 0.36)');
    sleighAura.addColorStop(1.0, 'rgba(255, 180, 60, 0.0)');
    ctx.fillStyle = sleighAura;
    ctx.beginPath();
    ctx.arc(185, 148, 140, 0, Math.PI * 2);
    ctx.fill();

    // --- A. CLASSIC VICTORIAN SANTA SLEIGH (x: 40..280) ---
    // Curved gilded steel sleigh runners
    ctx.strokeStyle = '#ffd872';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(58, 198);
    ctx.lineTo(246, 198);
    ctx.bezierCurveTo(286, 198, 294, 158, 268, 148);
    ctx.stroke();
    // Runner struts
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(106, 198); ctx.lineTo(116, 168);
    ctx.moveTo(198, 198); ctx.lineTo(208, 168);
    ctx.stroke();

    // Santa's bulging toy sack & wrapped gift boxes in rear of sleigh
    ctx.fillStyle = '#5c341d';
    ctx.beginPath();
    ctx.ellipse(122, 126, 36, 30, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1f7a44';
    ctx.fillRect(136, 106, 22, 22);
    ctx.fillStyle = '#ffd86b';
    ctx.fillRect(145, 106, 4, 22);
    ctx.fillStyle = '#2468b8';
    ctx.fillRect(92, 114, 18, 18);

    // Santa Claus seated in sleigh (iconic crimson coat, white fur trim, beard & hat)
    // Coat body
    ctx.fillStyle = '#c41428';
    ctx.beginPath();
    ctx.ellipse(184, 122, 22, 28, 0.14, 0, Math.PI * 2);
    ctx.fill();
    // Raised arm holding reins
    ctx.strokeStyle = '#c41428';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(192, 114);
    ctx.lineTo(226, 108);
    ctx.stroke();
    // Head & flowing snowy white beard
    ctx.fillStyle = '#f5d2b5';
    ctx.beginPath();
    ctx.arc(188, 86, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f4f8ff';
    ctx.beginPath();
    ctx.moveTo(180, 90);
    ctx.quadraticCurveTo(198, 114, 206, 94);
    ctx.quadraticCurveTo(196, 86, 180, 90);
    ctx.fill();
    // Santa hat with pom-pom streaming back in winter wind
    ctx.fillStyle = '#d4182e';
    ctx.beginPath();
    ctx.moveTo(175, 80);
    ctx.quadraticCurveTo(182, 58, 152, 68);
    ctx.quadraticCurveTo(176, 74, 200, 80);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(174, 77, 26, 6);
    ctx.beginPath();
    ctx.arc(150, 68, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Sculpted crimson & gold sleigh hull
    const hullGrad = ctx.createLinearGradient(70, 124, 260, 188);
    hullGrad.addColorStop(0.0, '#d91c32');
    hullGrad.addColorStop(0.55, '#9e0e20');
    hullGrad.addColorStop(1.0, '#5a0812');
    ctx.fillStyle = hullGrad;
    ctx.beginPath();
    ctx.moveTo(76, 120);
    ctx.bezierCurveTo(64, 158, 92, 178, 146, 178);
    ctx.lineTo(234, 178);
    ctx.bezierCurveTo(266, 178, 272, 142, 248, 130);
    ctx.quadraticCurveTo(224, 148, 186, 146);
    ctx.quadraticCurveTo(132, 146, 76, 120);
    ctx.closePath();
    ctx.fill();

    // Gilded upper sleigh trim & moonlit rim highlight
    ctx.strokeStyle = '#ffdf78';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // --- B. GOLDEN HARNESS REINS STRETCHING FROM SANTA TO ALL REINDEER ---
    ctx.strokeStyle = 'rgba(255, 224, 138, 0.82)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(226, 110);
    ctx.quadraticCurveTo(470, 152, 872, 116);
    ctx.moveTo(246, 146);
    ctx.quadraticCurveTo(510, 168, 868, 126);
    ctx.stroke();

    // --- C. 6 GRACEFUL LEAPING REINDEER (3 Paired Teams + Rudolph in Lead!) ---
    function drawFlyingReindeer(rx, ry, scale, phase, isRudolph) {
        ctx.save();
        ctx.translate(rx, ry);
        ctx.scale(scale, scale);

        // Deep moonlit silhouette body with subtle silver-frost upper rim
        ctx.fillStyle = '#18141a';
        ctx.strokeStyle = '#9ec4eb';
        ctx.lineWidth = 1.6;

        // Torso
        ctx.beginPath();
        ctx.ellipse(0, 0, 28, 12, -0.14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Arched neck & proud head
        ctx.beginPath();
        ctx.moveTo(16, -6);
        ctx.quadraticCurveTo(28, -22, 36, -32);
        ctx.lineTo(48, -26);
        ctx.lineTo(45, -18);
        ctx.quadraticCurveTo(34, -12, 26, 2);
        ctx.closePath();
        ctx.fill();

        // Sweeping branching antlers
        ctx.strokeStyle = '#c8ddf2';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(33, -30); ctx.lineTo(24, -52); ctx.lineTo(14, -58);
        ctx.moveTo(28, -42); ctx.lineTo(34, -54);
        ctx.moveTo(36, -31); ctx.lineTo(31, -50); ctx.lineTo(39, -57);
        ctx.stroke();

        // Galloping legs (alternating stride phase)
        const stride = phase === 0 ? 1 : -1;
        ctx.strokeStyle = '#161218';
        ctx.lineWidth = 5.2;
        ctx.beginPath();
        // Front leaping legs
        ctx.moveTo(18, 6);
        ctx.lineTo(34 + stride * 4, 22);
        ctx.lineTo(48 + stride * 4, 16);
        ctx.moveTo(14, 8);
        ctx.lineTo(24 - stride * 4, 26);
        ctx.lineTo(36 - stride * 4, 28);
        // Rear kicking legs
        ctx.moveTo(-20, 4);
        ctx.lineTo(-42, 16 + stride * 3);
        ctx.lineTo(-54, 10 + stride * 3);
        ctx.moveTo(-16, 7);
        ctx.lineTo(-34, 24 - stride * 3);
        ctx.lineTo(-46, 24 - stride * 3);
        ctx.stroke();

        // Festive red-and-gold collar with tiny jingle bell
        ctx.strokeStyle = '#d91e32';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(18, -8); ctx.lineTo(29, 2);
        ctx.stroke();
        ctx.fillStyle = '#ffe078';
        ctx.beginPath();
        ctx.arc(27, 4, 3.2, 0, Math.PI * 2);
        ctx.fill();

        // Rudolph's famous glowing red beacon nose!
        if (isRudolph) {
            const noseGlow = ctx.createRadialGradient(50, -24, 1, 50, -24, 26);
            noseGlow.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
            noseGlow.addColorStop(0.24, 'rgba(255, 42, 58, 0.95)');
            noseGlow.addColorStop(0.6, 'rgba(255, 20, 40, 0.42)');
            noseGlow.addColorStop(1.0, 'rgba(255, 0, 20, 0.0)');
            ctx.fillStyle = noseGlow;
            ctx.beginPath();
            ctx.arc(50, -24, 26, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#ff263a';
            ctx.beginPath();
            ctx.arc(49, -24, 4.5, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    // Back team, middle team, front team (slightly staggered in depth & leap!)
    drawFlyingReindeer(395, 152, 0.88, 1, false);
    drawFlyingReindeer(445, 138, 0.96, 0, false);
    drawFlyingReindeer(565, 146, 0.90, 0, false);
    drawFlyingReindeer(618, 130, 0.98, 1, false);
    drawFlyingReindeer(745, 138, 0.92, 1, false);
    drawFlyingReindeer(815, 122, 1.04, 0, true); // Rudolph leading the flight!

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// =========================================================================
// 14. FOREGROUND COZY SNOWMAN & VINTAGE WOODEN SKI SIGNPOST (512x512)
// =========================================================================
export function createSkiSignpostAndSnowmanTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const rng = seededRand(331225);
    ctx.clearRect(0, 0, 512, 512);

    const postGrad = ctx.createLinearGradient(120, 120, 148, 120);
    postGrad.addColorStop(0.0, '#6b4228');
    postGrad.addColorStop(1.0, '#2e1a0f');
    ctx.fillStyle = postGrad;
    ctx.fillRect(126, 128, 22, 340);

    ctx.save();
    ctx.translate(136, 178);
    ctx.rotate(-0.07);
    ctx.fillStyle = '#4e2e1b';
    ctx.strokeStyle = '#25140b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-78, -22); ctx.lineTo(74, -22); ctx.lineTo(98, 0);
    ctx.lineTo(74, 22); ctx.lineTo(-78, 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffebc2';
    ctx.font = 'bold 21px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('SKI LIFT', 4, 7);
    drawSnowRoofCap(ctx, [[-76, -22], [74, -22]], 10, 26, rng);
    ctx.restore();

    ctx.save();
    ctx.translate(136, 242);
    ctx.rotate(0.06);
    ctx.fillStyle = '#5c3620';
    ctx.strokeStyle = '#25140b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(82, -20); ctx.lineTo(-72, -20); ctx.lineTo(-96, 0);
    ctx.lineTo(-72, 20); ctx.lineTo(82, 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffebc2';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('VILLAGE', 0, 7);
    drawSnowRoofCap(ctx, [[-70, -20], [80, -20]], 9, 28, rng);
    ctx.restore();

    const sx = 356;
    // (Snowmen are now rendered as two dedicated live music-grooving sprites via createGroovingSnowmanTexture!)
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// =========================================================================
// 14b. LIVE GROOVING ALPINE SNOWMEN TEXTURES (256x256 — 'classic' & 'apres')
// =========================================================================
export function createGroovingSnowmanTexture(variant = 'classic') {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);
    const sx = 128;

    // Ground contact shadow
    ctx.fillStyle = 'rgba(16, 32, 60, 0.45)';
    ctx.beginPath();
    ctx.ellipse(sx, 232, 54, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    function drawSnowSphere(x, y, r) {
        const sg = ctx.createRadialGradient(x - r * 0.32, y - r * 0.32, r * 0.12, x, y, r);
        sg.addColorStop(0.0, '#ffffff');
        sg.addColorStop(0.55, '#dcecff');
        sg.addColorStop(0.90, '#8fb2d9');
        sg.addColorStop(1.0, '#5a7ea8');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
    }
    drawSnowSphere(sx, 190, 44);
    drawSnowSphere(sx, 128, 33);
    drawSnowSphere(sx, 78, 24);

    // Expressive raised grooving twig arms!
    ctx.strokeStyle = '#3b2416';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx - 28, 126); ctx.lineTo(sx - 66, 94);
    ctx.moveTo(sx - 52, 106); ctx.lineTo(sx - 60, 88);
    ctx.moveTo(sx + 28, 124); ctx.lineTo(sx + 66, 92);
    ctx.moveTo(sx + 52, 104); ctx.lineTo(sx + 62, 84);
    ctx.stroke();

    // Cozy Scarf
    const scarfMain = variant === 'apres' ? '#ff2a8e' : '#c4162d';
    const scarfStripe = variant === 'apres' ? '#00eeff' : '#ffd970';
    ctx.fillStyle = scarfMain;
    ctx.beginPath();
    ctx.roundRect(sx - 25, 94, 50, 12, 6);
    ctx.fill();
    ctx.fillStyle = scarfStripe;
    ctx.fillRect(sx - 14, 94, 6, 12);
    ctx.fillRect(sx + 8, 94, 6, 12);
    ctx.fillStyle = scarfMain;
    ctx.beginPath();
    ctx.moveTo(sx + 10, 103); ctx.lineTo(sx + 25, 144);
    ctx.lineTo(sx + 10, 147); ctx.lineTo(sx + 2, 103);
    ctx.closePath();
    ctx.fill();

    // Coal buttons & jolly smiling face
    ctx.fillStyle = '#18202c';
    ctx.beginPath();
    ctx.arc(sx, 120, 3.2, 0, Math.PI * 2);
    ctx.arc(sx, 138, 3.2, 0, Math.PI * 2);
    ctx.arc(sx, 156, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Rosy cheeks + happy curved coal smile
    ctx.fillStyle = 'rgba(255, 118, 136, 0.55)';
    ctx.beginPath();
    ctx.arc(sx - 12, 82, 4.2, 0, Math.PI * 2);
    ctx.arc(sx + 12, 82, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#18202c';
    for (let s = -2; s <= 2; s++) {
        ctx.beginPath();
        ctx.arc(sx + s * 4.2, 87 + Math.abs(s) * -1.1, 1.8, 0, Math.PI * 2);
        ctx.fill();
    }

    // Bright Carrot Nose
    ctx.fillStyle = '#f27820';
    ctx.beginPath();
    ctx.moveTo(sx, 77); ctx.lineTo(sx + 19, 81); ctx.lineTo(sx, 85);
    ctx.closePath();
    ctx.fill();

    if (variant === 'apres') {
        // Funky La Folie Douce Après-Ski Snowman: Neon Striped Bobble Beanie + Mirrored Ski Goggles!
        ctx.fillStyle = '#00b4e6';
        ctx.beginPath();
        ctx.arc(sx, 62, 23, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ff2a8e';
        ctx.fillRect(sx - 23, 56, 46, 7);
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(sx - 24, 61, 48, 5);
        // Fluffy white pom-pom on beanie
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(sx, 36, 8.5, 0, Math.PI * 2);
        ctx.fill();
        // Cool glowing mirrored ski goggles on his face!
        ctx.fillStyle = '#121722';
        ctx.beginPath();
        ctx.roundRect(sx - 19, 66, 38, 13, 5);
        ctx.fill();
        ctx.fillStyle = '#00f0ff';
        ctx.beginPath();
        ctx.roundRect(sx - 16, 68, 32, 9, 4);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.fillRect(sx - 12, 70, 10, 3);
    } else {
        // Classic Jolly Village Snowman: Eyes + Black Top Hat with Holly & Snow Dusting!
        ctx.fillStyle = '#18202c';
        ctx.beginPath();
        ctx.arc(sx - 8, 72, 3.0, 0, Math.PI * 2);
        ctx.arc(sx + 8, 72, 3.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#141a24';
        ctx.fillRect(sx - 28, 54, 56, 8);
        ctx.fillRect(sx - 18, 22, 36, 34);
        ctx.fillStyle = '#c4162d';
        ctx.fillRect(sx - 18, 46, 36, 7);
        // Little green holly leaves & red berries on hat band
        ctx.fillStyle = '#22a854';
        ctx.beginPath();
        ctx.ellipse(sx + 10, 48, 6, 3, -0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff2842';
        ctx.beginPath();
        ctx.arc(sx + 12, 48, 2.4, 0, Math.PI * 2);
        ctx.fill();
        // Fresh powder dusting on top of hat
        ctx.fillStyle = '#e8f4ff';
        ctx.beginPath();
        ctx.ellipse(sx, 22, 16, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// =========================================================================
// 15. FOREGROUND FRAMING PINE BOUGH, SMOKE PUFF, SNOWFLAKE & BULB GLOW
// =========================================================================
export function createSkiFramingBoughTexture() {
    return createBotanicalFramingBoughTexture();
}

export function createSkiSmokePuffTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);

    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 58);
    g.addColorStop(0.0, 'rgba(220, 234, 250, 0.55)');
    g.addColorStop(0.45, 'rgba(175, 198, 226, 0.28)');
    g.addColorStop(1.0, 'rgba(120, 150, 190, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(64, 64, 58, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

export function createSkiSnowflakeTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);

    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 56);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    g.addColorStop(0.32, 'rgba(232, 245, 255, 0.82)');
    g.addColorStop(0.7, 'rgba(180, 218, 255, 0.26)');
    g.addColorStop(1.0, 'rgba(160, 205, 255, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(64, 64, 56, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(64, 64);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(0, -34);
        ctx.moveTo(0, -18); ctx.lineTo(9, -26);
        ctx.moveTo(0, -18); ctx.lineTo(-9, -26);
        ctx.stroke();
    }
    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

export function createSkiWarmBulbGlowTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);

    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 60);
    g.addColorStop(0.0, 'rgba(255, 255, 245, 1.0)');
    g.addColorStop(0.22, 'rgba(255, 232, 165, 0.88)');
    g.addColorStop(0.55, 'rgba(255, 180, 72, 0.34)');
    g.addColorStop(1.0, 'rgba(255, 140, 35, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(64, 64, 60, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// =========================================================================
// 16. PROGRESSIVE SNOW ACCUMULATION OVERLAY TEXTURES (GPU DUAL-TEXTURE BLEND)
// =========================================================================

// 16a. Village Rooftops, Chimneys, Balconies, Church Spire & Window Sills (1536x1024)
export function createSkiVillageRoofSnowOverlayTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1536;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');
    const rng = seededRand(20261226);
    ctx.clearRect(0, 0, 1536, 1024);

    drawSnowRoofCap(ctx, [[16, 650], [201, 478], [386, 650]], 42, 22, rng);
    drawSnowRoofCap(ctx, [[88, 460], [132, 460]], 18, 0, rng);
    drawSnowRoofCap(ctx, [[86, 694], [316, 694]], 18, 22, rng);
    drawSnowRoofCap(ctx, [[84, 760], [316, 760]], 18, 20, rng);

    drawSnowRoofCap(ctx, [[334, 502], [630, 250], [926, 502]], 54, 20, rng);
    drawSnowRoofCap(ctx, [[452, 310], [506, 310]], 20, 0, rng);
    drawSnowRoofCap(ctx, [[768, 336], [818, 336]], 20, 0, rng);
    drawSnowRoofCap(ctx, [[556, 458], [704, 458]], 16, 22, rng);
    drawSnowRoofCap(ctx, [[412, 608], [848, 608]], 20, 20, rng);
    drawSnowRoofCap(ctx, [[534, 766], [630, 706], [726, 766]], 28, 20, rng);

    drawSnowRoofCap(ctx, [[946, 332], [1024, 86], [1102, 332]], 26, 0, rng);
    drawSnowRoofCap(ctx, [[938, 336], [1110, 336]], 22, 22, rng);
    drawSnowRoofCap(ctx, [[890, 646], [1028, 520], [1166, 646]], 38, 22, rng);

    drawSnowRoofCap(ctx, [[1140, 636], [1331, 466], [1522, 636]], 44, 22, rng);
    drawSnowRoofCap(ctx, [[1388, 458], [1434, 458]], 18, 0, rng);
    drawSnowRoofCap(ctx, [[1208, 686], [1454, 686]], 18, 22, rng);

    const sills = [
        [112, 712, 64], [226, 712, 64], [104, 838, 92], [208, 838, 92],
        [586, 466, 88], [420, 606, 76], [520, 606, 80], [660, 606, 80], [764, 606, 76],
        [420, 786, 120], [720, 786, 120],
        [1234, 704, 70], [1358, 704, 70], [1220, 826, 100], [1340, 826, 100]
    ];
    for (const [sx, sy, sw] of sills) {
        drawSnowRoofCap(ctx, [[sx, sy], [sx + sw, sy]], 11, 0, rng);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// 16b. Big Village Square Christmas Tree Snow Blanket (1024x1536 — Branch-Matched)
export function createSkiTreeSnowOverlayTexture() {
    return createBotanicalTreeSnowOverlayTexture();
}

// 16c. Authentic Patchy Wind-Blown Alpine Mountain & Ski Slope Snow Mantle (2048x1024)
// Painted with wind-scoured rock streaks, diagonal couloir drifts & sastrugi ripples (ZERO flat icing!)
export function createSkiMountainSnowOverlayTexture(isFarPeaks = false) {
    const canvas = document.createElement('canvas');
    canvas.width = 2048;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');
    const rng = seededRand(isFarPeaks ? 441226 : 551226);
    ctx.clearRect(0, 0, 2048, 1024);

    if (isFarPeaks) {
        for (let r = 0; r < 2; r++) {
            ctx.save();
            // Clip strictly inside the mountain ridge silhouette
            ctx.beginPath();
            ctx.moveTo(0, 1024);
            for (let x = 0; x <= 2048; x += 8) {
                ctx.lineTo(x, sampleFarRangeY(x, 2048, r));
            }
            ctx.lineTo(2048, 1024);
            ctx.closePath();
            ctx.clip();

            // Paint irregular wind-packed snowfields, diagonal glacial drifts & ridges (leaving dark rocky facets!)
            for (let p = 0; p < 165; p++) {
                const px = rng() * 2048;
                const ry = sampleFarRangeY(px, 2048, r);
                const dy = 8 + rng() * (r === 0 ? 155 : 230);
                const rx = 22 + rng() * 88;
                const h = 8 + rng() * 26;
                const ang = (rng() < 0.5 ? -0.35 : 0.28) + (rng() - 0.5) * 0.22;
                const alpha = (0.28 + rng() * 0.54) * Math.max(0.15, 1.0 - dy / 260);
                ctx.fillStyle = rng() > 0.35
                    ? `rgba(238, 248, 255, ${alpha.toFixed(2)})`
                    : `rgba(182, 214, 246, ${(alpha * 0.85).toFixed(2)})`;
                ctx.beginPath();
                ctx.ellipse(px, ry + dy, rx, h, ang, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }
    } else {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, 1024);
        for (let x = 0; x <= 2048; x += 8) {
            ctx.lineTo(x, sampleSkiSlopeHorizonY(x, 2048));
        }
        ctx.lineTo(2048, 1024);
        ctx.closePath();
        ctx.clip();

        // Irregular wind-sculpted Alpine snow drifts & sastrugi ridges across the ski hillside!
        for (let p = 0; p < 220; p++) {
            const px = rng() * 2048;
            const hy = sampleSkiSlopeHorizonY(px, 2048);
            const dy = 6 + rng() * 340;
            const rx = 26 + rng() * 115;
            const h = 8 + rng() * 24;
            const ang = (px < 1024 ? 0.24 : -0.22) + (rng() - 0.5) * 0.2;
            const alpha = (0.24 + rng() * 0.52) * Math.max(0.12, 1.0 - dy / 390);
            ctx.fillStyle = rng() > 0.3
                ? `rgba(242, 250, 255, ${alpha.toFixed(2)})`
                : `rgba(190, 220, 248, ${(alpha * 0.8).toFixed(2)})`;
            ctx.beginPath();
            ctx.ellipse(px, hy + dy, rx, h, ang, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// 16d. Sculpted Plump Snow Cap Pillow (for Ski Bubbles, Street Lamps & Fairy Bulbs) (256x128)
export function createSkiSnowCapPuffTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 256, 128);

    ctx.fillStyle = 'rgba(72, 112, 162, 0.65)';
    ctx.beginPath();
    ctx.moveTo(22, 96);
    ctx.quadraticCurveTo(128, 34, 234, 96);
    ctx.quadraticCurveTo(128, 118, 22, 96);
    ctx.closePath();
    ctx.fill();

    const g = ctx.createLinearGradient(0, 24, 0, 104);
    g.addColorStop(0.0, '#ffffff');
    g.addColorStop(0.55, '#e6f3ff');
    g.addColorStop(1.0, '#a4c7ec');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(18, 88);
    ctx.bezierCurveTo(42, 28, 92, 18, 128, 22);
    ctx.bezierCurveTo(168, 18, 214, 30, 238, 88);
    ctx.quadraticCurveTo(184, 104, 128, 92);
    ctx.quadraticCurveTo(72, 104, 18, 88);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.ellipse(116, 44, 62, 14, -0.06, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// 16e. Wide Rolling Foreground Snowbank Drift (Rises smoothly at bottom!) (2048x512)
export function createSkiForegroundSnowbankTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 2048;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const rng = seededRand(911226);
    ctx.clearRect(0, 0, 2048, 512);

    ctx.beginPath();
    ctx.moveTo(0, 512);
    ctx.lineTo(0, 155);
    ctx.bezierCurveTo(280, 105, 560, 195, 860, 238);
    ctx.bezierCurveTo(1060, 260, 1220, 245, 1460, 185);
    ctx.bezierCurveTo(1720, 125, 1890, 120, 2048, 148);
    ctx.lineTo(2048, 512);
    ctx.closePath();

    const bankGrad = ctx.createLinearGradient(0, 110, 0, 512);
    bankGrad.addColorStop(0.0, '#ffffff');
    bankGrad.addColorStop(0.28, '#e3f1ff');
    bankGrad.addColorStop(0.68, '#b4d2f2');
    bankGrad.addColorStop(1.0, '#7ba2ce');
    ctx.fillStyle = bankGrad;
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(0, 158);
    ctx.bezierCurveTo(280, 108, 560, 198, 860, 241);
    ctx.bezierCurveTo(1060, 263, 1220, 248, 1460, 188);
    ctx.bezierCurveTo(1720, 128, 1890, 123, 2048, 151);
    ctx.stroke();

    const warmRefl = ctx.createRadialGradient(1024, 310, 30, 1024, 310, 420);
    warmRefl.addColorStop(0.0, 'rgba(255, 212, 128, 0.28)');
    warmRefl.addColorStop(1.0, 'rgba(255, 180, 80, 0.0)');
    ctx.fillStyle = warmRefl;
    ctx.fillRect(520, 150, 1000, 362);

    // Wind-carved sastrugi snow-drift ripples & shadowed hollows (natural powdery snow, not smooth icing!)
    for (let d = 0; d < 28; d++) {
        const dx = rng() * 2048;
        const dy = 180 + rng() * 280;
        const rx = 55 + rng() * 145;
        const ry = 10 + rng() * 24;
        ctx.fillStyle = d % 2 === 0 ? 'rgba(96, 134, 182, 0.24)' : 'rgba(255, 255, 255, 0.36)';
        ctx.beginPath();
        ctx.ellipse(dx, dy, rx, ry, (rng() - 0.5) * 0.22, 0, Math.PI * 2);
        ctx.fill();
    }

    for (let i = 0; i < 420; i++) {
        ctx.fillStyle = `rgba(255, 255, 255, ${0.35 + rng() * 0.6})`;
        ctx.beginPath();
        ctx.arc(rng() * 2048, 155 + rng() * 340, 1.0 + rng() * 2.0, 0, Math.PI * 2);
        ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}
