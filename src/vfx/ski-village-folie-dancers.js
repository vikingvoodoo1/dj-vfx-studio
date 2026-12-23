// =============================================================================
// LA FOLIE DOUCE — REALISTIC ARTICULATED DANCERS & AUDIO CHOREOGRAPHY ENGINE
// Renders painterly, anatomically proportioned, multi-jointed people (Headliner
// DJ, Live Saxophonist, 2 Glam Cabaret Dancers & 38 Après-Ski Revelers in
// quilted puffer parkas, fur hoods, ski helmets, knit beanies, mirrored ski
// goggles, snow pants & chunky ski boots) dancing directly to live audio FFT,
// kick onsets, bass impact, mids, treble & BPM!
// =============================================================================

// Helper: Fast 2-pass shaded 2-segment articulated limb (cuts Canvas2D stroke API calls in HALF!)
function drawArticulatedLimb(ctx, x0, y0, mx, my, x1, y1, wUpper, wLower, mainCol, shadeCol, rimCol) {
    const avgW = (wUpper + wLower) * 0.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Single polyline underside shadow pass
    ctx.strokeStyle = shadeCol;
    ctx.lineWidth = avgW + 1.5;
    ctx.beginPath();
    ctx.moveTo(x0 + 1, y0 + 1);
    ctx.lineTo(mx + 1, my + 1);
    ctx.lineTo(x1 + 1, y1 + 1);
    ctx.stroke();

    // Single polyline main shaded garment pass
    ctx.strokeStyle = mainCol;
    ctx.lineWidth = avgW;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(mx, my);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    // Subtle club stage rim-light highlight along upper edge
    if (rimCol) {
        ctx.strokeStyle = rimCol;
        ctx.lineWidth = Math.max(1.1, wLower * 0.26);
        ctx.beginPath();
        ctx.moveTo(x0 - 0.8, y0 - 0.8);
        ctx.lineTo(mx - 0.8, my - 0.8);
        ctx.lineTo(x1 - 0.8, y1 - 0.8);
        ctx.stroke();
    }
}

// Helper: Darken a hex color cleanly for shading garments without per-frame allocations
function shadeHex(hex, factor) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * factor)));
    const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * factor)));
    const b = Math.max(0, Math.min(255, Math.round((n & 255) * factor)));
    return `rgb(${r},${g},${b})`;
}

// 4 Prominent Wooden Alpine Picnic Tables where VIP revelers visibly dance ON TOP!
const ALPINE_TABLES = [
    { x: 64,  y: 422, w: 184, h: 52 },
    { x: 288, y: 432, w: 192, h: 54 },
    { x: 542, y: 432, w: 192, h: 54 },
    { x: 774, y: 422, w: 184, h: 52 }
];

// 3 Staggered Playful Snowball Fight Pairs across the La Folie Douce snowy terrace!
const SNOWBALL_DUELS = [
    { fromX: 48,  fromY: 448, toX: 266, toY: 436, period: 3.6, offset: 0.2,  arcH: 98  },
    { fromX: 974, fromY: 446, toX: 748, toY: 434, period: 4.1, offset: 1.75, arcH: 108 },
    { fromX: 512, fromY: 468, toX: 256, toY: 448, period: 4.7, offset: 2.95, arcH: 118 }
];

// Pre-built packed alpine party crowd roster (76 unique individuals — DOUBLE the crowd!
// 30 back-row dancefloor + 20 VIP table-top dancers + 26 foreground revelers & snowball fighters!)
const CROWD_ROSTER = (() => {
    const outfits = [
        { jacket: '#e0243c', accent: '#ffffff', pants: '#171d2b', fur: '#e8dcc8' }, // Alpine Crimson
        { jacket: '#00b4e6', accent: '#ffe066', pants: '#141a26', fur: '#d8e6f2' }, // Glacier Cyan
        { jacket: '#f2b824', accent: '#1a2030', pants: '#181e2c', fur: '#f2e8d4' }, // Sunburst Gold
        { jacket: '#f05a1e', accent: '#fff4e0', pants: '#1b1d28', fur: '#e0d2be' }, // Verbier Orange
        { jacket: '#8a2be2', accent: '#00f0ff', pants: '#141724', fur: '#e8e0f5' }, // Ibiza Violet
        { jacket: '#16b874', accent: '#ffffff', pants: '#151c26', fur: '#dcece4' }, // Pine Emerald
        { jacket: '#ee2b86', accent: '#ffe478', pants: '#191826', fur: '#f5e2ec' }, // Folie Magenta
        { jacket: '#eef4fc', accent: '#d91e36', pants: '#1e283c', fur: '#ffffff' }, // Snow White & Red
        { jacket: '#1d6ce0', accent: '#ff9a2e', pants: '#141926', fur: '#dce4f0' }, // Cobalt Racer
        { jacket: '#c81c4a', accent: '#ffd866', pants: '#181c28', fur: '#efe2d2' }  // Burgundy Glam
    ];
    const skins = ['#f3ccb0', '#e6b898', '#d4a07e', '#f7d8c0', '#c48c68'];
    const hats = ['#141a28', '#ffffff', '#e0243c', '#00d8ff', '#ffd448', '#ff3b88', '#22304a'];
    const goggles = ['#00eeff', '#ff9e24', '#ff2e92', '#ffe052', '#64ffda'];
    const styles = ['hands_high', 'fist_pump', 'shoulder_groove', 'wave_sway', 'champagne_spray'];
    const drinkCycle = ['beer_stein', 'aperol_spritz', 'champagne_flute', 'mulled_wine', 'champagne'];

    function makeDancer(opts) {
        const out = outfits[opts.outfitIdx % outfits.length];
        const skin = skins[opts.skinIdx % skins.length];
        const hat = hats[opts.hatIdx % hats.length];
        return {
            x: opts.x,
            y: opts.y,
            scale: opts.scale,
            jacket: out.jacket,
            jacketDark: shadeHex(out.jacket, 0.56),
            jacketHi: shadeHex(out.jacket, 1.24),
            accent: out.accent,
            pants: out.pants,
            pantsDark: shadeHex(out.pants, 0.65),
            fur: out.fur,
            skin,
            skinDark: shadeHex(skin, 0.78),
            hat,
            hatDark: shadeHex(hat, 0.76),
            headwear: opts.headwear,
            goggleCol: goggles[opts.goggleIdx % goggles.length],
            scarfCol: opts.scarfAlt ? out.jacket : out.accent,
            hasPonytail: opts.hasPonytail,
            hairCol: opts.hairCol,
            facing: opts.facing,
            phase: opts.phase,
            style: opts.style,
            prop: opts.prop,
            onTable: !!opts.onTable,
            snowballRole: opts.snowballRole || null
        };
    }

    const backCrowd = [];
    const tableDancers = [];
    const frontCrowd = [];

    // Layer A: 30 Packed Back-Row Dancefloor Revelers in 2 dense staggered rows behind the tables!
    for (let i = 0; i < 30; i++) {
        const row = i < 15 ? 0 : 1; // Row 0 closest to DJ stage, Row 1 right behind tables
        const col = i % 15;
        const x = (row === 0 ? 48 : 34) + col * 66 + ((i % 3) - 1) * 5;
        const y = row === 0 ? (374 + (col % 2) * 7) : (396 + (col % 2) * 9);
        backCrowd.push(makeDancer({
            x,
            y,
            scale: (row === 0 ? 0.84 : 0.90) + (col % 2) * 0.03,
            outfitIdx: i * 3 + row * 2 + 1,
            skinIdx: i,
            hatIdx: i * 2 + row,
            headwear: i % 3 === 0 ? 'beanie' : (i % 3 === 1 ? 'helmet' : 'fur_hood'),
            goggleIdx: i + row,
            scarfAlt: i % 2 === 1,
            hasPonytail: i % 2 === 1,
            hairCol: i % 3 === 0 ? '#24160e' : (i % 3 === 1 ? '#c89244' : '#5e2e18'),
            facing: ((i % 3) - 1) * 0.14,
            phase: i * 0.57 + row * 0.8,
            style: styles[i % 4],
            prop: i % 2 === 0 ? drinkCycle[i % drinkCycle.length] : (i % 5 === 1 ? 'poles' : 'glowstick'),
            onTable: false
        }));
    }
    backCrowd.sort((a, b) => a.y - b.y);

    // Layer B: 20 VIP Après-Ski Revelers dancing right ON TOP of the 4 wooden alpine tables!
    // 5 exuberant dancers packed onto each table — holding drinks & jumping right on the oak planks!
    for (let tIdx = 0; tIdx < ALPINE_TABLES.length; tIdx++) {
        const tb = ALPINE_TABLES[tIdx];
        const slots = [
            { frac: 0.13, dy: 2, sc: 0.94 },
            { frac: 0.31, dy: 5, sc: 0.99 },
            { frac: 0.50, dy: 3, sc: 1.03 },
            { frac: 0.69, dy: 5, sc: 0.98 },
            { frac: 0.87, dy: 2, sc: 0.94 }
        ];
        for (let k = 0; k < slots.length; k++) {
            const idx = tIdx * 5 + k;
            const sl = slots[k];
            const isChampagne = (k === 2 && tIdx % 2 === 0) || (k === 1 && tIdx % 2 === 1);
            const drinkProp = isChampagne ? 'champagne' : drinkCycle[(idx + 1) % 4];
            tableDancers.push(makeDancer({
                x: tb.x + tb.w * sl.frac,
                y: tb.y + sl.dy, // Ski boots planted directly on top of the wooden tabletop!
                scale: sl.sc,
                outfitIdx: idx + tIdx,
                skinIdx: idx,
                hatIdx: idx * 2 + 1,
                headwear: idx % 3 === 0 ? 'helmet' : (idx % 3 === 1 ? 'beanie' : 'fur_hood'),
                goggleIdx: idx,
                scarfAlt: idx % 2 === 1,
                hasPonytail: idx % 2 === 1,
                hairCol: idx % 4 === 0 ? '#3a2214' : (idx % 4 === 1 ? '#d8a656' : '#181414'),
                facing: k < 2 ? -0.14 : (k > 2 ? 0.14 : 0.0),
                phase: idx * 0.69,
                style: isChampagne ? 'champagne_spray' : styles[idx % 4],
                prop: drinkProp,
                onTable: true
            }));
        }
    }
    tableDancers.sort((a, b) => a.y - b.y);

    // Layer C: 26 Foreground Partygoers packed tightly around the terrace flanks, gaps & lower rim
    // (still preserving crisp visual windows onto the 4 wooden tables!), plus Snowball Fight duels!
    const frontSlots = [
        // 5 Snowball Duel Throwers & Targets
        { x: 48,  y: 492, sb: { duelIdx: 0, role: 'thrower', dir: 1 } },
        { x: 266, y: 488, sb: { duelIdx: 0, role: 'target',  dir: -1 } },
        { x: 512, y: 498, sb: { duelIdx: 2, role: 'thrower', dir: -1 } },
        { x: 748, y: 488, sb: { duelIdx: 1, role: 'target',  dir: 1 } },
        { x: 974, y: 492, sb: { duelIdx: 1, role: 'thrower', dir: -1 } },
        // Dense Left Flank & Table 1-2 Gap
        { x: 18,  y: 468, sb: null },
        { x: 34,  y: 506, sb: null },
        { x: 82,  y: 508, sb: null },
        { x: 132, y: 510, sb: null },
        { x: 196, y: 508, sb: null },
        { x: 244, y: 472, sb: null },
        { x: 258, y: 504, sb: null },
        { x: 284, y: 474, sb: null },
        // Center Dancefloor Corridor & Lower Foreground
        { x: 336, y: 510, sb: null },
        { x: 416, y: 511, sb: null },
        { x: 482, y: 476, sb: null },
        { x: 496, y: 506, sb: null },
        { x: 532, y: 478, sb: null },
        { x: 548, y: 508, sb: null },
        // Table 3-4 Gap & Dense Right Flank
        { x: 612, y: 510, sb: null },
        { x: 694, y: 509, sb: null },
        { x: 734, y: 474, sb: null },
        { x: 766, y: 472, sb: null },
        { x: 826, y: 508, sb: null },
        { x: 912, y: 508, sb: null },
        { x: 1002, y: 470, sb: null }
    ];
    for (let i = 0; i < frontSlots.length; i++) {
        const slot = frontSlots[i];
        frontCrowd.push(makeDancer({
            x: slot.x,
            y: slot.y,
            scale: 1.00 + (slot.y > 494 ? 0.08 : (slot.y > 480 ? 0.04 : 0.0)),
            outfitIdx: i * 2 + 4,
            skinIdx: i + 2,
            hatIdx: i + 3,
            headwear: i % 3 === 0 ? 'beanie' : (i % 3 === 1 ? 'helmet' : 'fur_hood'),
            goggleIdx: i + 1,
            scarfAlt: i % 3 === 0,
            hasPonytail: i % 3 === 2,
            hairCol: i % 3 === 0 ? '#24160e' : (i % 3 === 1 ? '#c89244' : '#5e2e18'),
            facing: slot.sb ? slot.sb.dir * 0.25 : ((i % 3) - 1) * 0.14,
            phase: i * 0.59 + 1.1,
            style: styles[i % 4],
            prop: slot.sb && slot.sb.role === 'thrower'
                ? 'snowball'
                : (i % 2 === 0 ? drinkCycle[i % 4] : (i % 5 === 1 ? 'champagne' : 'glowstick')),
            onTable: false,
            snowballRole: slot.sb
        }));
    }
    frontCrowd.sort((a, b) => a.y - b.y);

    return { backCrowd, tableDancers, frontCrowd };
})();

// -------------------------------------------------------------------------
// Prominent Wooden Alpine Picnic Tables with Drinks, Ice Buckets & Snow Base
// Rendered cleanly in depth-order so VIP dancers stand unmistakably ON TOP!
// -------------------------------------------------------------------------
function drawAlpinePartyTables(ctx, rimCol, kickEnv) {
    for (let i = 0; i < ALPINE_TABLES.length; i++) {
        const tb = ALPINE_TABLES[i];

        ctx.save();
        // Ground shadow on snow beneath table
        ctx.fillStyle = 'rgba(8, 12, 24, 0.52)';
        ctx.beginPath();
        ctx.ellipse(tb.x + tb.w * 0.5, tb.y + tb.h + 2, tb.w * 0.54, 11, 0, 0, Math.PI * 2);
        ctx.fill();

        // Attached side wooden benches (classic Alpine beer-garden / Folie Douce table!)
        ctx.fillStyle = '#4e2d18';
        ctx.fillRect(tb.x - 10, tb.y + 30, tb.w + 20, 8);
        ctx.fillStyle = '#7c4c2b';
        ctx.fillRect(tb.x - 10, tb.y + 28, tb.w + 20, 3);

        // Chunky A-Frame Cross-Braced Alpine Timber Legs
        ctx.strokeStyle = '#381f10';
        ctx.lineWidth = 9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        // Left A-frame legs
        ctx.moveTo(tb.x + 28, tb.y + 10); ctx.lineTo(tb.x + 14, tb.y + tb.h);
        ctx.moveTo(tb.x + 28, tb.y + 10); ctx.lineTo(tb.x + 48, tb.y + tb.h);
        // Right A-frame legs
        ctx.moveTo(tb.x + tb.w - 28, tb.y + 10); ctx.lineTo(tb.x + tb.w - 14, tb.y + tb.h);
        ctx.moveTo(tb.x + tb.w - 28, tb.y + 10); ctx.lineTo(tb.x + tb.w - 48, tb.y + tb.h);
        // Lower horizontal cross-beam
        ctx.moveTo(tb.x + 22, tb.y + 36); ctx.lineTo(tb.x + tb.w - 22, tb.y + 36);
        ctx.stroke();

        // Warm lit inner bevel on A-frame wood legs
        ctx.strokeStyle = '#683d22';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(tb.x + 28, tb.y + 12); ctx.lineTo(tb.x + 16, tb.y + tb.h - 2);
        ctx.moveTo(tb.x + tb.w - 28, tb.y + 12); ctx.lineTo(tb.x + tb.w - 46, tb.y + tb.h - 2);
        ctx.stroke();

        // Heavy Rich Oak Tabletop Planks (clearly visible thick alpine timber slab!)
        const topGrad = ctx.createLinearGradient(tb.x, tb.y - 2, tb.x, tb.y + 18);
        topGrad.addColorStop(0.0, '#b87a48');
        topGrad.addColorStop(0.35, '#8c532c');
        topGrad.addColorStop(1.0, '#462614');
        ctx.fillStyle = topGrad;
        ctx.beginPath();
        ctx.roundRect(tb.x - 4, tb.y - 2, tb.w + 8, 17, 4);
        ctx.fill();

        // Crisp plank seam & bright warm club rim-highlight along front lip of table
        ctx.strokeStyle = 'rgba(34, 16, 8, 0.55)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(tb.x, tb.y + 5); ctx.lineTo(tb.x + tb.w, tb.y + 5);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 224, 152, 0.58)';
        ctx.fillRect(tb.x - 2, tb.y - 2, tb.w + 4, 3);
        // Subtle club spotlight reflection pulsing on table edge
        ctx.fillStyle = rimCol;
        ctx.globalAlpha = 0.24 + kickEnv * 0.16;
        ctx.fillRect(tb.x, tb.y + 11, tb.w, 3);
        ctx.globalAlpha = 1.0;

        // Drinks & Champagne Ice Buckets resting on the wooden table between dancers!
        const bucketX = tb.x + tb.w * 0.35;
        ctx.fillStyle = '#dbeaff';
        ctx.fillRect(bucketX - 8, tb.y - 13, 16, 13);
        ctx.fillStyle = '#8fa8c8';
        ctx.fillRect(bucketX - 8, tb.y - 4, 16, 4);
        // Gold champagne bottles chilling in the bucket
        ctx.fillStyle = '#1f5a32';
        ctx.fillRect(bucketX - 5, tb.y - 24, 5, 13);
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(bucketX - 4, tb.y - 28, 3, 5);
        ctx.fillStyle = '#1f5a32';
        ctx.fillRect(bucketX + 1, tb.y - 22, 5, 11);
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(bucketX + 2, tb.y - 26, 3, 5);

        // Tall foaming beer pitcher & bright orange Aperol Spritz glass on right side of table
        const drinkX = tb.x + tb.w * 0.65;
        ctx.fillStyle = '#f5b224';
        ctx.fillRect(drinkX - 5, tb.y - 14, 9, 13);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(drinkX - 6, tb.y - 17, 11, 4); // Beer foam head!
        ctx.fillStyle = '#ff6a14';
        ctx.beginPath();
        ctx.arc(drinkX + 12, tb.y - 11, 4.5, 0, Math.PI * 2); // Aperol Spritz!
        ctx.fill();
        ctx.strokeStyle = '#e8f4ff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(drinkX + 12, tb.y - 6); ctx.lineTo(drinkX + 12, tb.y - 1);
        ctx.stroke();

        // Fluffy snow drifts packed around the table feet
        ctx.fillStyle = 'rgba(225, 240, 255, 0.85)';
        ctx.beginPath();
        ctx.ellipse(tb.x + 18, tb.y + tb.h + 1, 18, 5.5, 0, 0, Math.PI * 2);
        ctx.ellipse(tb.x + tb.w - 18, tb.y + tb.h + 1, 18, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

// -------------------------------------------------------------------------
// Helper: Compute Snowball Flight State for a Duel at elapsedTime
// -------------------------------------------------------------------------
function getSnowballDuelState(duel, elapsedTime) {
    const cyc = ((elapsedTime + duel.offset) % duel.period) / duel.period; // 0..1
    return {
        cyc,
        isWindup: cyc < 0.22,
        windupFrac: cyc < 0.22 ? (cyc / 0.22) : 0,
        isFlight: cyc >= 0.22 && cyc < 0.72,
        flightFrac: (cyc >= 0.22 && cyc < 0.72) ? ((cyc - 0.22) / 0.50) : 0,
        isBurst: cyc >= 0.72,
        burstFrac: cyc >= 0.72 ? ((cyc - 0.72) / 0.28) : 0
    };
}

// -------------------------------------------------------------------------
// Flying Snowballs, Powdery Motion Trails & Joyful Impact Bursts!
// -------------------------------------------------------------------------
function drawSnowballFights(ctx, elapsedTime) {
    for (let i = 0; i < SNOWBALL_DUELS.length; i++) {
        const duel = SNOWBALL_DUELS[i];
        const st = getSnowballDuelState(duel, elapsedTime);

        if (st.isFlight) {
            const u = st.flightFrac;
            const sx = duel.fromX + (duel.toX - duel.fromX) * u;
            const sy = duel.fromY + (duel.toY - duel.fromY) * u - Math.sin(u * Math.PI) * duel.arcH;

            // Soft frosty parabolic trail behind flying snowball
            ctx.save();
            for (let tr = 1; tr <= 5; tr++) {
                const tu = Math.max(0, u - tr * 0.042);
                const tx = duel.fromX + (duel.toX - duel.fromX) * tu;
                const ty = duel.fromY + (duel.toY - duel.fromY) * tu - Math.sin(tu * Math.PI) * duel.arcH;
                ctx.fillStyle = `rgba(225, 244, 255, ${(0.52 - tr * 0.09).toFixed(2)})`;
                ctx.beginPath();
                ctx.arc(tx, ty, Math.max(1.8, 5.2 - tr * 0.75), 0, Math.PI * 2);
                ctx.fill();
            }

            // Crisp glowing white snowball in mid-air
            const sbGlow = ctx.createRadialGradient(sx, sy, 2, sx, sy, 14);
            sbGlow.addColorStop(0.0, 'rgba(255, 255, 255, 0.95)');
            sbGlow.addColorStop(0.5, 'rgba(186, 228, 255, 0.45)');
            sbGlow.addColorStop(1.0, 'rgba(186, 228, 255, 0.0)');
            ctx.fillStyle = sbGlow;
            ctx.beginPath();
            ctx.arc(sx, sy, 14, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(sx, sy, 6.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#bfe0ff';
            ctx.beginPath();
            ctx.arc(sx + 1.5, sy + 1.5, 3.0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        } else if (st.isBurst) {
            // Fluffy radial snow explosion puff right at impact!
            const b = st.burstFrac;
            const alpha = Math.max(0, 1.0 - b);
            ctx.save();
            ctx.translate(duel.toX, duel.toY);
            for (let p = 0; p < 10; p++) {
                const ang = (p / 10) * Math.PI * 2 + i * 0.7;
                const dist = 6 + b * (26 + (p % 3) * 8);
                const px = Math.cos(ang) * dist;
                const py = Math.sin(ang) * dist + b * b * 14;
                ctx.fillStyle = `rgba(242, 250, 255, ${(alpha * 0.92).toFixed(2)})`;
                ctx.beginPath();
                ctx.arc(px, py, Math.max(1.5, (5.2 - b * 3.2)), 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }
    }
}

// Export: Pick a prominently visible VIP table or foreground dancer for the naughty squirrels to target!
export function getSquirrelTargetInfo(throwIdx = 0) {
    const candidates = [
        { layer: 'table', idx: 2 },   // Table 1 center dancer
        { layer: 'table', idx: 12 },  // Table 3 center dancer
        { layer: 'table', idx: 7 },   // Table 2 center dancer
        { layer: 'table', idx: 17 },  // Table 4 center dancer
        { layer: 'front', idx: 10 },  // Prominent foreground dancer
        { layer: 'front', idx: 16 }   // Prominent foreground dancer
    ];
    const pick = candidates[Math.abs(throwIdx) % candidates.length];
    const arr = pick.layer === 'table' ? CROWD_ROSTER.tableDancers : CROWD_ROSTER.frontCrowd;
    const clampedIdx = Math.min(arr.length - 1, pick.idx);
    const p = arr[clampedIdx];
    if (!p) return null;
    return {
        layer: pick.layer,
        idx: clampedIdx,
        canvasX: p.x,
        canvasY: p.y,
        faceY: p.y - 66 * p.scale // Exact face center height on the 1024x512 party canvas!
    };
}

// -------------------------------------------------------------------------
// Detailed Realistic Après-Ski Reveler Renderer (Anatomical Articulated Body)
// Energetic dancing, table jumps, drinks in hands, snowball throws & squirrel face-hit reactions!
// -------------------------------------------------------------------------
function drawRealisticSkiDancer(ctx, p, anim, rimCol, rimSide, hitInfo = null, isLaughingNeighbour = false) {
    const { groovePhase, kickEnv, musicEnergy, mid, treble, elapsedTime } = anim;
    const ph = p.phase;

    // Lively unmistakable dance intensity: energetic baseline groove + huge explosion on live music!
    const energy = Math.min(1.55, 0.56 + musicEnergy * 0.98);
    const beatSin = Math.sin(groovePhase * Math.PI + ph * 0.5);
    const beatBounce = Math.abs(Math.sin(groovePhase * Math.PI + ph * 0.25));
    const halfBeat = Math.sin(groovePhase * Math.PI * 0.5 + ph);

    // Check snowball fight animation overrides (windup, throw whip, or playful target duck!)
    let sbState = null;
    if (p.snowballRole) {
        sbState = getSnowballDuelState(SNOWBALL_DUELS[p.snowballRole.duelIdx], elapsedTime);
    }
    const isDucking = sbState && p.snowballRole.role === 'target' && (sbState.isBurst || (sbState.isFlight && sbState.flightFrac > 0.85));

    // Check naughty squirrel face-hit reaction phases (0..0.55s smack recoil, 0.55..1.75s dizzy, 1.75..3.2s fist shake!)
    const hitAge = hitInfo ? hitInfo.age : -1;
    const isSmackRecoil = hitAge >= 0 && hitAge < 0.55;
    const isDizzyWobble = hitAge >= 0.55 && hitAge < 1.75;
    const isFistShake = hitAge >= 1.75 && hitAge < 3.2;

    // Big unmistakable kick-drum knee flex, energetic beat hops & rhythmic hip grooves!
    // ~20% of the floor crowd are playfully tipsy — staggering & lurching off-balance with their drinks!
    const isTipsyCrowd = !p.onTable && !p.snowballRole && ((Math.round(ph * 23) % 5) === 0);
    const tipsyLurch = isTipsyCrowd ? (Math.sin(elapsedTime * 2.4 + ph) * 0.85 + Math.sin(elapsedTime * 5.3 + ph) * 0.35) : 0.0;
    const kneeFlex = ((3.8 + beatBounce * 7.8 + kickEnv * 8.2) * energy) + (isDucking ? 12.0 : 0.0) + (isSmackRecoil ? 8.0 : 0.0) + Math.abs(tipsyLurch) * 4.0;
    const hopLift = (isDucking || isSmackRecoil || isDizzyWobble || isTipsyCrowd)
        ? (isTipsyCrowd ? Math.abs(Math.sin(elapsedTime * 4.5 + ph)) * 3.0 : 0.0)
        : (Math.pow(beatBounce, 1.5) * (p.onTable ? 8.5 : 5.2) * energy + kickEnv * (p.onTable ? 11.5 : 7.5));
    const hipSway = isDizzyWobble
        ? Math.sin(elapsedTime * 11.0) * 9.5
        : (isTipsyCrowd
            ? (tipsyLurch * 13.5)
            : (halfBeat * (7.2 + mid * 5.8) * energy));
    const torsoTilt = isSmackRecoil
        ? -0.34
        : (isDizzyWobble
            ? Math.sin(elapsedTime * 9.5) * 0.24
            : (isTipsyCrowd
                ? (tipsyLurch * 0.34)
                : (isLaughingNeighbour
                    ? 0.16 + Math.sin(elapsedTime * 14.0) * 0.08
                    : (halfBeat * (0.14 + mid * 0.08) * energy + p.facing * 0.25 + (isDucking ? 0.22 * p.snowballRole.dir : 0)))));
    const headNod = isSmackRecoil
        ? -6.5
        : (kickEnv * 4.5 * energy + beatBounce * 2.6 * energy);

    // 0. Real Dancefloor Roaming Locomotion + Dynamic 360° Body Yaw!
    // People physically step, groove-walk, mingle around the terrace & strut along the oak tables!
    const canRoam = !p.snowballRole && !isSmackRecoil && !isDizzyWobble && !isFistShake;
    const roamSpd = 0.52 + (ph % 0.42);
    const roamX = canRoam
        ? Math.sin(elapsedTime * roamSpd + ph * 1.9) * (p.onTable ? 15.0 : 34.0)
        : 0.0;
    const roamY = (canRoam && !p.onTable)
        ? Math.cos(elapsedTime * roamSpd * 0.72 + ph * 1.3) * 7.5
        : 0.0;
    const roamVelX = canRoam
        ? Math.cos(elapsedTime * roamSpd + ph * 1.9) * roamSpd * (p.onTable ? 15.0 : 34.0)
        : 0.0;

    // Lively visible 360° turning & DJ-oriented grooving:
    // ~45% continuously spin/rotate cleanly around 360°; ~55% face mostly toward the DJ while pivoting side-to-side!
    const towardDJBias = (512 - (p.x + roamX)) * 0.0014;
    const isContinuousRotator = ((Math.round(ph * 17) % 9) < 4);
    const spinDir = ((Math.round(ph * 13) % 2) === 0) ? 1 : -1;
    const smoothTurn = isContinuousRotator
        ? (elapsedTime * spinDir * (0.95 + (ph % 0.55)) + ph * 2.4)
        : (Math.sin(elapsedTime * (0.85 + (ph % 0.48)) + ph * 2.3) * 1.45 + roamVelX * 0.025);
    const yaw = (isSmackRecoil || isDizzyWobble)
        ? 0.0
        : (isFistShake
            ? ((hitInfo && hitInfo.squirrelIdx === 0) ? -0.9 : 0.9)
            : (Math.PI + towardDJBias + smoothTurn));
    const frontness = Math.cos(yaw); // -1 = facing DJ (back view), 0 = profile, +1 = facing camera
    const sideSin = Math.sin(yaw);   // -1 = turned left, +1 = turned right
    const facingDJ = frontness < -0.18;
    const isProfile = Math.abs(frontness) <= 0.34;
    const widthFactor = 0.54 + 0.46 * Math.abs(frontness);
    const hasBackpack = ((Math.round(ph * 19) % 5) < 3);

    ctx.save();
    ctx.translate(p.x + roamX, p.y + roamY);
    ctx.scale(p.scale, p.scale);

    // 1. Soft grounded contact shadow beneath chunky ski boots
    ctx.fillStyle = 'rgba(6, 10, 20, 0.52)';
    ctx.beginPath();
    ctx.ellipse(0, 2, Math.max(10, 17 - hopLift * 0.35), 4.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Foot anchor positions (real alternating walking/dancing stride + 3D yaw leg projection!)
    const walkStride = Math.sin(elapsedTime * 7.8 + ph) * (canRoam ? 7.5 : 3.2);
    const stepCycle = Math.sin(groovePhase * Math.PI + ph);
    const footLiftL = Math.max(0, stepCycle * 6.2 * energy) + hopLift;
    const footLiftR = Math.max(0, -stepCycle * 6.2 * energy) + hopLift;
    const footLX = (-8.2 * frontness) + (walkStride * sideSin) + stepCycle * 2.4;
    const footLY = -footLiftL;
    const footRX = (8.2 * frontness) - (walkStride * sideSin) + stepCycle * 2.4;
    const footRY = -footLiftR;

    // Hip pelvis center (bounces dramatically with knee flex & kick lift!)
    const hipX = hipSway * 0.8;
    const hipY = -30.5 + kneeFlex * 0.55 - hopLift;

    // Knees bend realistically outward/forward during bounce & stride
    const kneeLX = (hipX - 5.2 * frontness + footLX) * 0.5 + sideSin * 2.5 - frontness * 2.2;
    const kneeLY = (hipY + footLY) * 0.5 + 1.4;
    const kneeRX = (hipX + 5.2 * frontness + footRX) * 0.5 + sideSin * 2.5 + frontness * 2.2;
    const kneeRY = (hipY + footRY) * 0.5 + 1.4;

    // 2. Articulated Insulated Snow-Pant Legs + Chunky Alpine Ski Boots
    drawArticulatedLimb(ctx, hipX - 5.2 * frontness, hipY, kneeLX, kneeLY, footLX, footLY - 4, 7.6, 6.4, p.pants, p.pantsDark, rimSide < 0 ? rimCol : null);
    drawArticulatedLimb(ctx, hipX + 5.2 * frontness, hipY, kneeRX, kneeRY, footRX, footRY - 4, 7.6, 6.4, p.pants, p.pantsDark, rimSide > 0 ? rimCol : null);

    // Chunky molded Alpine ski boots with buckles (toe direction follows sideSin!)
    const toeShift = sideSin * 2.5;
    ctx.fillStyle = '#0e131e';
    ctx.beginPath();
    ctx.roundRect(footLX - 5.0 + toeShift, footLY - 7, 10.5, 7.5, 2.5);
    ctx.roundRect(footRX - 5.0 + toeShift, footRY - 7, 10.5, 7.5, 2.5);
    ctx.fill();
    ctx.fillStyle = p.accent;
    ctx.fillRect(footLX - 3.5 + toeShift, footLY - 4.5, 7, 1.6);
    ctx.fillRect(footRX - 3.5 + toeShift, footRY - 4.5, 7, 1.6);

    // 3. Upper Body Frame (translated to hip, tilted naturally with groove!)
    ctx.save();
    ctx.translate(hipX, hipY);
    ctx.rotate(torsoTilt);

    // True 3D shoulder projection — shoulders physically cross & swap as the dancer rotates 360°!
    const shLX = -11.5 * frontness;
    const shRX = 11.5 * frontness;
    const shY = -25.0;

    // --- Compute Articulated Arm Targets Based on Real Music, Dance Style & Snowball Throws ---
    const pump = (beatSin * 0.5 + 0.5) * (0.65 + kickEnv * 0.95) * energy;
    const altPump = (-beatSin * 0.5 + 0.5) * (0.65 + kickEnv * 0.95) * energy;
    let elbLX, elbLY, handLX, handLY;
    let elbRX, elbRY, handRX, handRY;

    if (isSmackRecoil || isDizzyWobble) {
        // Both hands fly straight up clutching & rubbing their face after getting bonked!
        const rub = Math.sin(elapsedTime * 18.0) * 2.5;
        elbLX = -20; elbLY = -26; handLX = -6.5 + rub; handLY = -35;
        elbRX = 20;  elbRY = -26; handRX = 6.5 - rub;  handRY = -35;
    } else if (isFistShake) {
        // Angrily shaking fist up toward the naughty squirrel in the tree!
        const treeDir = (hitInfo && hitInfo.squirrelIdx === 0) ? -1 : 1;
        const shake = Math.sin(elapsedTime * 22.0) * 5.5;
        elbLX = -18; elbLY = -14; handLX = -10; handLY = -6;
        elbRX = 20 * treeDir; elbRY = -36;
        handRX = 24 * treeDir + shake; handRY = -58 + Math.abs(shake) * 0.6;
    } else if (sbState && p.snowballRole.role === 'thrower') {
        const d = p.snowballRole.dir; // +1 throwing right, -1 throwing left
        if (sbState.isWindup) {
            // Winding arm far back with glowing snowball!
            const w = sbState.windupFrac;
            elbLX = -18 * d; elbLY = -22; handLX = -22 * d; handLY = -34;
            elbRX = -20 * d * w; elbRY = -32 - w * 8;
            handRX = -26 * d * w; handRY = -44 - w * 10;
        } else if (sbState.isFlight && sbState.flightFrac < 0.26) {
            // Dynamic follow-through whip forward!
            elbLX = -16 * d; elbLY = -16; handLX = -18 * d; handLY = -26;
            elbRX = 22 * d; elbRY = -34;
            handRX = 32 * d; handRY = -42;
        } else {
            // Cheering & bouncing while watching snowball fly & splash!
            elbLX = -21; elbLY = -34 - pump * 8; handLX = -19; handLY = -52 - pump * 12;
            elbRX = 21;  elbRY = -34 - altPump * 8; handRX = 19; handRY = -52 - altPump * 12;
        }
    } else if (isDucking) {
        // Playfully throwing hands up to shield head when snowball splashes!
        elbLX = -20; elbLY = -34; handLX = -10; handLY = -44;
        elbRX = 20;  elbRY = -34; handRX = 10;  handRY = -44;
    } else if (p.style === 'hands_high') {
        // Iconic La Folie Douce "Hands in the air!" pumping wide & high above head on every beat!
        elbLX = -21.5 - pump * 4.0;
        elbLY = -34.0 - pump * 10.0;
        handLX = -17.0 - halfBeat * 7.5;
        handLY = -52.0 - pump * 14.0;

        elbRX = 21.5 + altPump * 4.0;
        elbRY = -34.0 - altPump * 10.0;
        handRX = 17.0 - halfBeat * 7.5;
        handRY = -52.0 - altPump * 14.0;
    } else if (p.style === 'fist_pump') {
        // Left arm grooving, right arm thrusting drink/fist sky-high on every beat!
        elbLX = -20.0 - halfBeat * 3.0;
        elbLY = -16.0 - beatBounce * 5.0;
        handLX = -14.0 - halfBeat * 3.0;
        handLY = -28.0 - beatBounce * 6.0;

        elbRX = 21.5 + pump * 4.5;
        elbRY = -34.0 - pump * 11.0;
        handRX = 19.0 + halfBeat * 5.0;
        handRY = -54.0 - pump * 16.0;
    } else if (p.style === 'champagne_spray') {
        // Left hand pumping hype, right arm hoisting golden champagne bottle & spraying on drops!
        elbLX = -21.0;
        elbLY = -33.0 - altPump * 10.0;
        handLX = -22.5;
        handLY = -50.0 - altPump * 13.0;

        elbRX = 20.0;
        elbRY = -36.0 - pump * 9.0;
        handRX = 18.5 + Math.sin(elapsedTime * 15 + ph) * (1.8 + kickEnv * 2.8);
        handRY = -54.0 - pump * 13.0;
    } else if (p.style === 'wave_sway') {
        // Sweeping anthem arms swaying wide left-to-right across the melody!
        const waveShift = Math.sin(groovePhase * Math.PI * 0.5 + ph) * 18.5 * energy;
        elbLX = -19.0 + waveShift * 0.5;
        elbLY = -37.0 - beatBounce * 7.0;
        handLX = -14.0 + waveShift;
        handLY = -55.0 - beatBounce * 9.0;

        elbRX = 19.0 + waveShift * 0.5;
        elbRY = -37.0 - beatBounce * 7.0;
        handRX = 14.0 + waveShift;
        handRY = -55.0 - beatBounce * 9.0;
    } else {
        // 'shoulder_groove': Deep club groove — bent elbows pumping rhythmically & toasting drinks!
        elbLX = -21.0 - beatBounce * 3.5;
        elbLY = -20.0 - pump * 8.0;
        handLX = -18.5 + halfBeat * 5.0;
        handLY = -38.0 - pump * 12.0;

        elbRX = 21.0 + beatBounce * 3.5;
        elbRY = -20.0 - altPump * 8.0;
        handRX = 18.5 + halfBeat * 5.0;
        handRY = -38.0 - altPump * 12.0;
    }

    // Project both arms & held drinks through the dancer's live 3D yaw angle so arms, beers,
    // champagne bottles & shoulders physically swing around the body as the dancer turns 360°!
    if (!isSmackRecoil && !isDizzyWobble && !isFistShake && !(sbState && p.snowballRole.role === 'thrower')) {
        const fwdElb = 9.0;
        const fwdHand = 15.0;
        elbLX = elbLX * frontness + fwdElb * sideSin;
        handLX = handLX * frontness + fwdHand * sideSin;
        elbRX = elbRX * frontness + fwdElb * sideSin;
        handRX = handRX * frontness + fwdHand * sideSin;
    }

    // Helper: Draw Left Arm + Glove + Pole/Glowstick
    function drawLeftArm() {
        drawArticulatedLimb(ctx, shLX, shY + 3, elbLX, elbLY, handLX, handLY, 6.2, 5.2, p.jacket, p.jacketDark, rimSide < 0 ? rimCol : null);
        ctx.fillStyle = '#151c2a';
        ctx.beginPath();
        ctx.ellipse(handLX, handLY, 3.4, 3.8, -0.2, 0, Math.PI * 2);
        ctx.fill();
        if (p.prop === 'poles') {
            ctx.strokeStyle = '#dceeff';
            ctx.lineWidth = 1.9;
            ctx.beginPath();
            ctx.moveTo(handLX, handLY); ctx.lineTo(handLX - 8, handLY - 24);
            ctx.stroke();
            ctx.fillStyle = '#1a2436';
            ctx.beginPath();
            ctx.arc(handLX - 6.5, handLY - 19, 2.5, 0, Math.PI * 2);
            ctx.fill();
        } else if (p.prop === 'glowstick') {
            ctx.strokeStyle = rimCol;
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.moveTo(handLX, handLY); ctx.lineTo(handLX - 3, handLY - 14);
            ctx.stroke();
        }
    }

    // Helper: Draw Right Arm + Glove + Held Drinks / Snowball / Props
    function drawRightArmAndProp() {
        drawArticulatedLimb(ctx, shRX, shY + 3, elbRX, elbRY, handRX, handRY, 6.2, 5.2, p.jacket, p.jacketDark, rimSide > 0 ? rimCol : null);
        ctx.fillStyle = '#151c2a';
        ctx.beginPath();
        ctx.ellipse(handRX, handRY, 3.4, 3.8, 0.2, 0, Math.PI * 2);
        ctx.fill();

        if ((p.prop === 'snowball' && sbState && sbState.isWindup) || (isFistShake && hitAge < 2.2)) {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(handRX, handRY - 2, 5.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#bfe0ff';
            ctx.beginPath();
            ctx.arc(handRX + 1.5, handRY - 1, 2.8, 0, Math.PI * 2);
            ctx.fill();
        } else if (p.prop === 'beer_stein') {
            ctx.save();
            ctx.translate(handRX, handRY);
            ctx.rotate(0.14 + halfBeat * 0.16);
            ctx.strokeStyle = 'rgba(225, 242, 255, 0.85)';
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            ctx.arc(5.0, -9, 3.8, -Math.PI * 0.5, Math.PI * 0.5);
            ctx.stroke();
            ctx.fillStyle = '#f8b220';
            ctx.beginPath();
            ctx.roundRect(-4.8, -17, 9.6, 16, 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(255, 245, 196, 0.45)';
            ctx.fillRect(-3.4, -15, 2.4, 12);
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(-2.5, -18, 3.6, 0, Math.PI * 2);
            ctx.arc(1.5, -19, 4.0, 0, Math.PI * 2);
            ctx.arc(4.2, -17.5, 2.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        } else if (p.prop === 'aperol_spritz') {
            ctx.save();
            ctx.translate(handRX, handRY);
            ctx.rotate(-0.12 + halfBeat * 0.15);
            ctx.strokeStyle = 'rgba(232, 246, 255, 0.9)';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(0, -1); ctx.lineTo(0, -10);
            ctx.moveTo(-4, -1); ctx.lineTo(4, -1);
            ctx.stroke();
            ctx.fillStyle = '#ff6a14';
            ctx.beginPath();
            ctx.arc(0, -15, 6.2, 0, Math.PI);
            ctx.lineTo(-5.4, -20);
            ctx.lineTo(5.4, -20);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#ffb82e';
            ctx.beginPath();
            ctx.arc(4.8, -20, 3.0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
            ctx.fillRect(-2.6, -18, 2.8, 2.8);
            ctx.restore();
        } else if (p.prop === 'mulled_wine') {
            ctx.save();
            ctx.translate(handRX, handRY);
            ctx.rotate(0.1 + halfBeat * 0.12);
            ctx.fillStyle = '#9a1832';
            ctx.beginPath();
            ctx.roundRect(-4.6, -14, 9.2, 13, 2.2);
            ctx.fill();
            ctx.strokeStyle = '#ffdf88';
            ctx.lineWidth = 1.6;
            ctx.strokeRect(-4.6, -14, 9.2, 13);
            ctx.strokeStyle = 'rgba(255, 245, 238, 0.72)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(-1.5, -16);
            ctx.quadraticCurveTo(-4 + Math.sin(elapsedTime * 5 + ph) * 2.5, -22, -1, -27);
            ctx.moveTo(2.0, -16);
            ctx.quadraticCurveTo(4.5 + Math.cos(elapsedTime * 5 + ph) * 2.5, -21, 2, -26);
            ctx.stroke();
            ctx.restore();
        } else if (p.prop === 'champagne_flute') {
            ctx.save();
            ctx.translate(handRX, handRY);
            ctx.rotate(0.14 + halfBeat * 0.14);
            ctx.strokeStyle = 'rgba(235, 246, 255, 0.9)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(0, -1); ctx.lineTo(0, -10);
            ctx.moveTo(-3.5, -1); ctx.lineTo(3.5, -1);
            ctx.stroke();
            ctx.fillStyle = '#ffe57e';
            ctx.beginPath();
            ctx.moveTo(-3.6, -24);
            ctx.lineTo(3.6, -24);
            ctx.lineTo(2.4, -10);
            ctx.lineTo(-2.4, -10);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(-1, -26, 1.5, 0, Math.PI * 2);
            ctx.arc(2, -28, 1.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        } else if (p.prop === 'champagne') {
            ctx.save();
            ctx.translate(handRX, handRY);
            ctx.rotate(0.22 + halfBeat * 0.16);
            ctx.fillStyle = '#1d4d2c';
            ctx.fillRect(-3.4, -17, 6.8, 16);
            ctx.fillStyle = '#ffdf66';
            ctx.fillRect(-2.1, -23, 4.2, 8);
            if (kickEnv > 0.22 || musicEnergy > 0.35) {
                const sprayLen = 16 + kickEnv * 20 + treble * 10;
                ctx.strokeStyle = 'rgba(255, 246, 198, 0.92)';
                ctx.lineWidth = 2.2;
                ctx.beginPath();
                ctx.moveTo(0, -23); ctx.quadraticCurveTo(6, -23 - sprayLen * 0.6, 13, -23 - sprayLen);
                ctx.moveTo(0, -23); ctx.quadraticCurveTo(-4, -23 - sprayLen * 0.55, -9, -23 - sprayLen * 0.88);
                ctx.stroke();
            }
            ctx.restore();
        } else if (p.prop === 'poles') {
            ctx.strokeStyle = '#dceeff';
            ctx.lineWidth = 1.9;
            ctx.beginPath();
            ctx.moveTo(handRX, handRY); ctx.lineTo(handRX + 8, handRY - 24);
            ctx.stroke();
            ctx.fillStyle = '#1a2436';
            ctx.beginPath();
            ctx.arc(handRX + 6.5, handRY - 19, 2.5, 0, Math.PI * 2);
            ctx.fill();
        } else if (p.prop === 'glowstick') {
            ctx.strokeStyle = rimCol;
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.moveTo(handRX, handRY); ctx.lineTo(handRX + 3, handRY - 14);
            ctx.stroke();
        }
    }

    // TRUE 3D DEPTH ORDER:
    // - Facing DJ (back view): draw BOTH arms BEFORE torso so the jacket back & backpack sit in front!
    // - Side Profile: draw the far arm behind the torso, and the near arm in front!
    if (facingDJ) {
        drawLeftArm();
        drawRightArmAndProp();
    } else if (isProfile) {
        if (sideSin >= 0) drawLeftArm();
        else drawRightArmAndProp();
    }

    // 4. Sculpted Quilted Puffer Ski Jacket Torso (foreshortens cleanly as dancer rotates 360°!)
    const tw = 12.5 * widthFactor;
    const bw = 10.5 * widthFactor;
    ctx.fillStyle = p.jacket;
    ctx.beginPath();
    ctx.moveTo(-tw, shY + 1);
    ctx.quadraticCurveTo(0, shY - 3, tw, shY + 1);
    ctx.lineTo(bw, 2);
    ctx.quadraticCurveTo(0, 5, -bw, 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = p.jacketDark;
    ctx.beginPath();
    ctx.moveTo(rimSide < 0 ? 3 * widthFactor : -tw, shY + 1);
    ctx.lineTo(rimSide < 0 ? tw : -3 * widthFactor, shY + 1);
    ctx.lineTo(rimSide < 0 ? bw : -2 * widthFactor, 2);
    ctx.lineTo(rimSide < 0 ? 2 * widthFactor : -bw, 2);
    ctx.closePath();
    ctx.fill();

    // Contrasting retro alpine shoulder yoke chevron
    ctx.fillStyle = p.accent;
    ctx.beginPath();
    ctx.moveTo(-tw * 0.96, shY + 2);
    ctx.lineTo(tw * 0.96, shY + 2);
    ctx.lineTo(bw * 1.02, shY + 7.5);
    ctx.lineTo(-bw * 1.02, shY + 7.5);
    ctx.closePath();
    ctx.fill();

    // Quilted puffer down-baffle horizontal seams
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.lineWidth = 1.1;
    for (let qy = shY + 11; qy < 0; qy += 5.5) {
        ctx.beginPath();
        ctx.moveTo(-bw, qy); ctx.lineTo(bw, qy);
        ctx.stroke();
    }

    if (facingDJ) {
        // UNMISTAKABLE BACK VIEW (Facing DJ!): Rear Alpine Ski Daypack + Curved Rear Hood!
        if (hasBackpack) {
            const px = -sideSin * 2.5;
            ctx.fillStyle = '#151c2c';
            ctx.beginPath();
            ctx.roundRect(px - 6.8 * widthFactor, shY + 6.5, 13.6 * widthFactor, 16.5, 3.5);
            ctx.fill();
            ctx.strokeStyle = p.accent;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(px - 4.5 * widthFactor, shY + 12);
            ctx.lineTo(px + 4.5 * widthFactor, shY + 12);
            ctx.stroke();
        }
        // Draped rear parka hood resting across upper back shoulders
        ctx.fillStyle = p.jacketDark;
        ctx.beginPath();
        ctx.ellipse(-sideSin * 2.0, shY + 4.5, 8.8 * widthFactor, 5.5, 0, 0, Math.PI);
        ctx.fill();
        if (p.headwear === 'fur_hood') {
            ctx.strokeStyle = p.fur;
            ctx.lineWidth = 2.8;
            ctx.beginPath();
            ctx.arc(-sideSin * 2.0, shY + 3.5, 8.0 * widthFactor, 0.12, Math.PI - 0.12);
            ctx.stroke();
        }
    } else {
        // FRONT / SIDE-PROFILE VIEW: Central storm-flap zipper rotating horizontally with yaw!
        const zipX = sideSin * (bw * 0.78);
        ctx.strokeStyle = 'rgba(18, 22, 32, 0.62)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(zipX, shY + 1); ctx.lineTo(zipX * 0.9, 3);
        ctx.stroke();
    }

    // Vibrant club stage rim-light along shoulder & jacket edge
    ctx.strokeStyle = rimCol;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    if (rimSide < 0) {
        ctx.moveTo(-tw, shY + 2); ctx.lineTo(-bw, 1);
    } else {
        ctx.moveTo(tw, shY + 2); ctx.lineTo(bw, 1);
    }
    ctx.stroke();

    // Flowing cozy winter scarf fluttering dynamically with hip sway
    ctx.strokeStyle = p.scarfCol;
    ctx.lineWidth = 3.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-7 * widthFactor, shY + 1);
    ctx.quadraticCurveTo(0, shY + 4.5, 7 * widthFactor, shY + 1);
    ctx.stroke();
    const scarfAnchorX = facingDJ ? (-sideSin * 3.5) : (4.5 * widthFactor);
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(scarfAnchorX, shY + 2);
    ctx.quadraticCurveTo(scarfAnchorX + 3 - hipSway * 0.6, shY + 12, scarfAnchorX + 6 - hipSway * 1.1, shY + 19);
    ctx.stroke();

    // Draw Front / Near Arm AFTER torso for authentic 3D rotating overlap!
    if (!facingDJ) {
        if (isProfile) {
            if (sideSin >= 0) drawRightArmAndProp();
            else drawLeftArm();
        } else {
            drawLeftArm();
            drawRightArmAndProp();
        }
    }

    // 6. Detailed 360° Rotating Head, Hair, Fur Hood / Helmet / Beanie & Ski Goggles!
    const headY = shY - 9.5 + headNod * 0.45;
    // Neck (pre-computed skinDark — zero per-frame string parsing!)
    ctx.fillStyle = p.skinDark;
    ctx.fillRect(-3.0, shY - 4, 6.0, 5.5);

    // Fluffy fur parka collar hood framing head
    if (p.headwear === 'fur_hood') {
        ctx.fillStyle = p.fur;
        ctx.beginPath();
        ctx.ellipse(0, headY + 1, 11.2, 10.2, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    if (facingDJ) {
        // BACK / 3/4-BACK HEAD VIEW (Facing the DJ Booth!):
        // Back of hair / lower head silhouette
        ctx.fillStyle = p.hairCol;
        ctx.beginPath();
        ctx.ellipse(0, headY + 1.2, 7.6, 8.2, 0, 0, Math.PI * 2);
        ctx.fill();

        // Full back shell of ski helmet or ribbed winter bobble beanie!
        if (p.headwear === 'helmet') {
            ctx.fillStyle = p.hat;
            ctx.beginPath();
            ctx.arc(0, headY - 0.8, 8.6, Math.PI * 0.78, Math.PI * 0.22);
            ctx.closePath();
            ctx.fill();
            // Back gloss reflection on helmet crown
            ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
            ctx.beginPath();
            ctx.ellipse(-2.0, headY - 6.0, 3.0, 1.4, -0.25, 0, Math.PI * 2);
            ctx.fill();
        } else {
            ctx.fillStyle = p.hat;
            ctx.beginPath();
            ctx.arc(0, headY - 0.5, 8.3, Math.PI * 0.85, Math.PI * 0.15);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = p.hatDark;
            ctx.fillRect(-8.2, headY - 2.2, 16.4, 3.0);
            ctx.fillStyle = p.fur;
            ctx.beginPath();
            ctx.arc(0, headY - 10.6, 3.3, 0, Math.PI * 2);
            ctx.fill();
        }

        // Elastic ski-goggle strap wrapping cleanly across the BACK of the helmet/beanie!
        ctx.fillStyle = '#121722';
        ctx.fillRect(-8.3, headY - 3.6, 16.6, 2.6);
        ctx.fillStyle = p.goggleCol;
        ctx.fillRect(-2.6, headY - 3.6, 5.2, 2.6); // Colored rear goggle clip!

        // Swaying ponytail hanging down center-back of head when facing DJ!
        if (p.hasPonytail) {
            const ptX = -sideSin * 3.8;
            ctx.strokeStyle = p.hairCol;
            ctx.lineWidth = 4.6;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(ptX, headY + 2);
            ctx.quadraticCurveTo(ptX - hipSway * 0.45, headY + 9, ptX - hipSway * 0.9, headY + 16);
            ctx.stroke();
        }
    } else {
        // FRONT / 3/4-FRONT / SIDE-PROFILE HEAD VIEW (Turning around to cheer / glance / toast!)
        const faceShift = sideSin * 4.4;
        const goggleScaleX = 0.54 + 0.46 * Math.max(0, frontness);

        // Swaying hair / ponytail visible behind turning side of head
        if (p.hasPonytail) {
            const ptSide = sideSin >= 0 ? -5.5 : 5.5;
            ctx.strokeStyle = p.hairCol;
            ctx.lineWidth = 4.2;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(ptSide, headY - 1);
            ctx.quadraticCurveTo(ptSide * 1.6 - hipSway * 0.5, headY + 5, ptSide * 1.4 - hipSway * 0.9, headY + 12);
            ctx.stroke();
        }

        // Natural shaded face oval (fast 2-pass shading — zero gradient allocations!)
        ctx.fillStyle = p.skinDark;
        ctx.beginPath();
        ctx.ellipse(0, headY, 7.2, 8.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = p.skin;
        ctx.beginPath();
        ctx.ellipse(faceShift * 0.28 - 0.6, headY - 0.5, 5.8, 6.8, 0, 0, Math.PI * 2);
        ctx.fill();
        // Crisp protruding side-profile nose silhouette as dancer rotates sideways!
        if (isProfile && Math.abs(sideSin) > 0.55) {
            const ns = sideSin >= 0 ? 1 : -1;
            ctx.beginPath();
            ctx.moveTo(ns * 6.0, headY - 1.5);
            ctx.lineTo(ns * 9.0, headY + 1.2);
            ctx.lineTo(ns * 6.0, headY + 2.6);
            ctx.closePath();
            ctx.fill();
        }

        // Headwear: Sleek Ski Helmet or Ribbed Bobble Beanie
        if (p.headwear === 'helmet') {
            ctx.fillStyle = p.hat;
            ctx.beginPath();
            ctx.arc(0, headY - 1.5, 8.4, Math.PI * 0.92, Math.PI * 0.08);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
            ctx.beginPath();
            ctx.ellipse(-2.5, headY - 6.5, 3.2, 1.5, -0.35, 0, Math.PI * 2);
            ctx.fill();
        } else {
            ctx.fillStyle = p.hat;
            ctx.beginPath();
            ctx.arc(0, headY - 2.0, 8.0, Math.PI, 0);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = p.hatDark;
            ctx.fillRect(-8.0, headY - 4.0, 16.0, 2.8);
            ctx.fillStyle = p.fur;
            ctx.beginPath();
            ctx.arc(0, headY - 11.2, 3.2, 0, Math.PI * 2);
            ctx.fill();
        }

        // Curved Panoramic Mirrored Ski Goggles rotating smoothly across the face with yaw!
        const gw = 14.2 * goggleScaleX;
        const gx = faceShift * 0.68 - gw * 0.5;
        ctx.fillStyle = '#121722';
        ctx.beginPath();
        ctx.roundRect(gx, headY - 4.2, gw, 5.4, 2.2);
        ctx.fill();
        ctx.fillStyle = p.goggleCol;
        ctx.beginPath();
        ctx.roundRect(gx + 1.1, headY - 3.3, Math.max(3, gw - 2.2), 3.6, 1.6);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.fillRect(gx + 2.0, headY - 2.6, Math.max(1.5, gw * 0.3), 1.2);
    }

    ctx.restore(); // torso
    ctx.restore(); // root
}

// -------------------------------------------------------------------------
// Hero Stage Performers: Headliner DJ, Live Saxophonist & 2 Cabaret Dancers
// -------------------------------------------------------------------------
function drawHeroStagePerformers(ctx, anim, rimCol) {
    const { groovePhase, kickEnv, musicEnergy, mid, treble, elapsedTime } = anim;
    const energy = Math.min(1.4, 0.25 + musicEnergy * 1.2);
    const beatBounce = Math.abs(Math.sin(groovePhase * Math.PI));
    const sway = Math.sin(groovePhase * Math.PI * 0.5);

    // =========================================================================
    // A. HEADLINER DJ BEHIND CENTRAL DECKS (x = 512, y = 236)
    // =========================================================================
    const djBob = (beatBounce * 4.5 + kickEnv * 6.5) * energy;
    const djDropHype = (musicEnergy > 0.34 || kickEnv > 0.55);
    ctx.save();
    ctx.translate(512, 236 - djBob);

    // Broad quilted black-and-gold DJ bomber jacket torso
    const djGrad = ctx.createLinearGradient(-20, -40, 20, 4);
    djGrad.addColorStop(0.0, '#2e3852');
    djGrad.addColorStop(0.5, '#181e2e');
    djGrad.addColorStop(1.0, '#0d101a');
    ctx.fillStyle = djGrad;
    ctx.beginPath();
    ctx.moveTo(-18, -32);
    ctx.quadraticCurveTo(0, -37, 18, -32);
    ctx.lineTo(15, 4);
    ctx.lineTo(-15, 4);
    ctx.closePath();
    ctx.fill();
    // Gold collar lapels & stage neon shoulder rim
    ctx.strokeStyle = '#ffd458';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-7, -33); ctx.lineTo(0, -14); ctx.lineTo(7, -33);
    ctx.stroke();

    // Articulated DJ Arms: On drops/high energy throws BOTH hands sky-high;
    // during groove cues headphones with left hand while mixing/scratching CDJs with right!
    if (djDropHype) {
        const lift = kickEnv * 11.0 + beatBounce * 5.0;
        drawArticulatedLimb(ctx, -17, -28, -28, -36 - lift * 0.5, -24, -56 - lift, 7.2, 6.0, '#1c2438', '#0a0e18', '#00f0ff');
        drawArticulatedLimb(ctx, 17, -28, 28, -36 - lift * 0.5, 24, -56 - lift, 7.2, 6.0, '#1c2438', '#0a0e18', '#ff2a8e');
        ctx.fillStyle = '#f2c8a8';
        ctx.beginPath();
        ctx.arc(-24, -58 - lift, 4.0, 0, Math.PI * 2);
        ctx.arc(24, -58 - lift, 4.0, 0, Math.PI * 2);
        ctx.fill();
    } else {
        // Cueing headphones with left hand + working CDJ jogwheel with right hand!
        const mixShift = Math.sin(elapsedTime * 5.0) * 6.0;
        drawArticulatedLimb(ctx, -17, -28, -25, -36, -13, -46, 7.2, 6.0, '#1c2438', '#0a0e18', '#00f0ff');
        drawArticulatedLimb(ctx, 17, -28, 24, -14, 14 + mixShift, -2, 7.2, 6.0, '#1c2438', '#0a0e18', '#ff2a8e');
        ctx.fillStyle = '#f2c8a8';
        ctx.beginPath();
        ctx.arc(-13, -46, 3.8, 0, Math.PI * 2);
        ctx.arc(14 + mixShift, -2, 3.8, 0, Math.PI * 2);
        ctx.fill();
    }

    // DJ Head, Sunglasses & Glowing Cyan Studio Headphones
    const djHeadY = -46 + kickEnv * 2.8;
    ctx.fillStyle = '#f2c8a8';
    ctx.beginPath();
    ctx.ellipse(0, djHeadY, 9.5, 11.0, 0, 0, Math.PI * 2);
    ctx.fill();
    // Styled hair / cap
    ctx.fillStyle = '#141822';
    ctx.beginPath();
    ctx.arc(0, djHeadY - 3, 10.0, Math.PI * 0.95, Math.PI * 0.05);
    ctx.closePath();
    ctx.fill();
    // Sleek mirror club shades
    ctx.fillStyle = '#080c14';
    ctx.fillRect(-7.5, djHeadY - 2, 6.5, 3.8);
    ctx.fillRect(1.0, djHeadY - 2, 6.5, 3.8);
    ctx.fillStyle = '#00f0ff';
    ctx.fillRect(-6.5, djHeadY - 1.2, 4.5, 1.5);
    ctx.fillRect(2.0, djHeadY - 1.2, 4.5, 1.5);
    // Glowing cyan headphone band & earcups
    ctx.strokeStyle = '#00f2ff';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, djHeadY - 1, 12.2, Math.PI * 1.05, Math.PI * -0.05);
    ctx.stroke();
    ctx.fillStyle = '#00f2ff';
    ctx.beginPath();
    ctx.roundRect(-14, djHeadY - 5, 4.5, 9, 2);
    ctx.roundRect(9.5, djHeadY - 5, 4.5, 9, 2);
    ctx.fill();
    ctx.restore();

    // =========================================================================
    // B. ICONIC LA FOLIE DOUCE LIVE SAXOPHONIST (x = 324, y = 302)
    // =========================================================================
    const saxGroove = Math.sin(groovePhase * Math.PI * 0.5) * (0.12 + mid * 0.14);
    const saxKnee = (3.0 + beatBounce * 5.0 + kickEnv * 5.0) * energy;
    ctx.save();
    ctx.translate(324, 302);

    // Contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 17, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Articulated bent legs grooving on stage deck
    const sHipY = -36 + saxKnee * 0.55;
    drawArticulatedLimb(ctx, -6, sHipY, -11 - saxKnee * 0.2, -18, -8, -3, 7.4, 6.2, '#181e2c', '#0b0e16', '#00e8ff');
    drawArticulatedLimb(ctx, 6, sHipY, 11 + saxKnee * 0.2, -18, 9, -3, 7.4, 6.2, '#181e2c', '#0b0e16', '#ff2a8e');

    ctx.save();
    ctx.translate(sway * 3.0, sHipY);
    ctx.rotate(saxGroove - 0.08 * mid); // Soulful lean back on loud mid/sax solos!

    // Tailored crimson velvet stage blazer with gold trim
    ctx.fillStyle = '#c81434';
    ctx.beginPath();
    ctx.moveTo(-13, -32); ctx.lineTo(13, -32); ctx.lineTo(10, 4); ctx.lineTo(-10, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#181c28';
    ctx.beginPath();
    ctx.moveTo(-4, -32); ctx.lineTo(4, -32); ctx.lineTo(0, -10);
    ctx.closePath();
    ctx.fill();

    // Articulated arms holding curved gleaming brass saxophone
    drawArticulatedLimb(ctx, -12, -28, -4, -15, 12, -19, 6.0, 5.2, '#c81434', '#6e081a', '#ffd866');
    drawArticulatedLimb(ctx, 12, -28, 18, -14, 19, -8, 6.0, 5.2, '#c81434', '#6e081a', '#ffd866');

    // Head + cool fedora hat
    ctx.fillStyle = '#f2c8a8';
    ctx.beginPath();
    ctx.ellipse(1, -42, 8.2, 9.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#141824';
    ctx.fillRect(-11, -50, 24, 3.2);
    ctx.beginPath();
    ctx.roundRect(-7, -58, 16, 9, 3);
    ctx.fill();
    ctx.fillStyle = '#ffd458';
    ctx.fillRect(-7, -51.5, 16, 2.0);

    // Gleaming curved brass tenor saxophone + musical golden glow pulsing with mids/treble!
    ctx.strokeStyle = '#ffd858';
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(8, -38);
    ctx.quadraticCurveTo(22, -22, 16, -5);
    ctx.quadraticCurveTo(18, 4, 29, -8);
    ctx.stroke();
    // Flared brass bell
    ctx.fillStyle = '#fff0a8';
    ctx.strokeStyle = '#d49418';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(32, -12, 8.5, 5.2, -0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pulsing golden acoustic shimmer bursting out of the sax bell on mids/treble!
    if (mid > 0.18 || treble > 0.2) {
        const glowR = 14 + mid * 22 + treble * 14;
        const sg = ctx.createRadialGradient(35, -16, 2, 35, -16, glowR);
        sg.addColorStop(0.0, 'rgba(255, 246, 186, 0.78)');
        sg.addColorStop(1.0, 'rgba(255, 190, 50, 0.0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(35, -16, glowR, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
    ctx.restore();

    // =========================================================================
    // C. 2 FLAMBOYANT LA FOLIE DOUCE CABARET DANCERS (Stage Right & Stage Left)
    // =========================================================================
    const cabarets = [
        { x: 696, suit: '#ff1f86', dark: '#8a0a44', plume: '#00f2ff', ph: 0.0 },
        { x: 248, suit: '#ffba28', dark: '#945e08', plume: '#ff2a8e', ph: 1.57 }
    ];
    for (const dn of cabarets) {
        const dSin = Math.sin(groovePhase * Math.PI + dn.ph);
        const dBounce = Math.abs(dSin);
        const dSway = Math.sin(groovePhase * Math.PI * 0.5 + dn.ph) * 6.5 * energy;
        const dKnee = (2.5 + dBounce * 4.5 + kickEnv * 5.0) * energy;
        const kickLeg = (kickEnv > 0.45 && musicEnergy > 0.28) ? (kickEnv * 14.0) : (dBounce * 3.5);

        ctx.save();
        ctx.translate(dn.x, 302);

        ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
        ctx.beginPath();
        ctx.ellipse(0, 1, 15, 4, 0, 0, Math.PI * 2);
        ctx.fill();

        const cHipY = -39 + dKnee * 0.45;
        // Articulated shapely legs with white high-glam snow boots (kicking on beats!)
        drawArticulatedLimb(ctx, -4.5 + dSway * 0.3, cHipY, -8, -20, -7, -2, 5.8, 4.6, '#f4cca8', '#c69876', null);
        drawArticulatedLimb(ctx, 4.5 + dSway * 0.3, cHipY, 10 + kickLeg * 0.4, -21 - kickLeg * 0.4, 11 + kickLeg * 0.9, -3 - kickLeg, 5.8, 4.6, '#f4cca8', '#c69876', null);
        // White glam boots
        ctx.strokeStyle = '#f5faff';
        ctx.lineWidth = 5.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-7.5, -14); ctx.lineTo(-7, -2);
        ctx.moveTo(10.5 + kickLeg * 0.65, -12 - kickLeg * 0.65); ctx.lineTo(11 + kickLeg * 0.9, -3 - kickLeg);
        ctx.stroke();

        ctx.save();
        ctx.translate(dSway * 0.5, cHipY);
        ctx.rotate(dSway * 0.024);

        // Hourglass sequin cabaret bodysuit
        ctx.fillStyle = dn.suit;
        ctx.beginPath();
        ctx.moveTo(-10, -29);
        ctx.quadraticCurveTo(0, -32, 10, -29);
        ctx.quadraticCurveTo(5, -14, 9, 2);
        ctx.lineTo(0, 5);
        ctx.lineTo(-9, 2);
        ctx.quadraticCurveTo(-5, -14, -10, -29);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#fff4c8';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Expressive articulated arms waving glowing feathered cabaret fans!
        const armWave = Math.sin(groovePhase * Math.PI + dn.ph) * 12.0 * energy;
        const lHandX = -26 - kickEnv * 4;
        const lHandY = -44 - armWave * 0.65;
        const rHandX = 26 + kickEnv * 4;
        const rHandY = -44 + armWave * 0.65;
        drawArticulatedLimb(ctx, -9, -26, -18, -32, lHandX, lHandY, 4.6, 3.8, '#f4cca8', '#c89876', rimCol);
        drawArticulatedLimb(ctx, 9, -26, 18, -32, rHandX, rHandY, 4.6, 3.8, '#f4cca8', '#c89876', rimCol);

        // Glowing feathered cabaret boa / fans held in each hand!
        ctx.fillStyle = dn.plume;
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.ellipse(lHandX - 5, lHandY - 5, 11, 6, -0.5, 0, Math.PI * 2);
        ctx.ellipse(rHandX + 5, rHandY - 5, 11, 6, 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;

        // Head + Dramatic Plumed Carnival / Cabaret Headdress swaying on beat!
        const cHeadY = -39 + dBounce * 2.0;
        ctx.fillStyle = '#f4cca8';
        ctx.beginPath();
        ctx.ellipse(0, cHeadY, 7.2, 8.2, 0, 0, Math.PI * 2);
        ctx.fill();
        // Sparkling tiara band
        ctx.fillStyle = '#ffe478';
        ctx.fillRect(-7.5, cHeadY - 6, 15, 3.2);
        // Sweeping luminous headdress plumes
        ctx.strokeStyle = dn.plume;
        ctx.lineWidth = 2.6;
        for (let f = -3; f <= 3; f++) {
            const pShift = f * 8.5 + dSway * 0.6;
            ctx.beginPath();
            ctx.moveTo(0, cHeadY - 6);
            ctx.quadraticCurveTo(pShift * 0.7, cHeadY - 24, pShift * 1.15, cHeadY - 32 + Math.abs(f) * 3.5);
            ctx.stroke();
        }
        ctx.restore();
        ctx.restore();
    }
}

// -------------------------------------------------------------------------
// Live Bass-Bouncing & Vibrating Twin Line-Array PA Speaker Stacks!
// Cabinets subtly bounce & micro-vibrate with any live bass while all 6
// subwoofer cones visibly thump & radiate glowing acoustic pressure rings!
// -------------------------------------------------------------------------
function drawBassVibratingSpeakers(ctx, elapsedTime, bass, kickEnv, rimCol, fft) {
    // Combine live low-end FFT sub-bass (bins 0..5) + bassImpact + kickEnv
    let subFft = 0.0;
    if (fft && fft.length >= 8) {
        subFft = (fft[1] + fft[2] + fft[3] + fft[4]) / (4 * 255.0);
    }
    const rawBass = Math.max(bass, kickEnv * 0.92, subFft * 1.15);
    const thump = Math.min(1.25, rawBass);

    // Subtle vertical cabinet hop + micro-vibration buzz + slight harmonic cabinet swell
    const bounceY = -thump * 4.2;
    const vibX = Math.sin(elapsedTime * 58.0) * thump * 1.45;
    const vibY = Math.cos(elapsedTime * 47.0) * thump * 0.85;
    const swell = 1.0 + thump * 0.042;

    const stacks = [
        { cx: 196, baseY: 304, phase: 0.0 },
        { cx: 824, baseY: 304, phase: 1.7 }
    ];

    for (let s = 0; s < stacks.length; s++) {
        const st = stacks[s];
        const jx = Math.sin(elapsedTime * 62.0 + st.phase) * thump * 1.35 + vibX * 0.4;
        const jy = bounceY + vibY;

        ctx.save();
        // Anchor cabinet transform at its stage floor base so it bounces upward naturally!
        ctx.translate(st.cx + jx, st.baseY + jy);
        ctx.scale(swell, 1.0 + thump * 0.032);

        // Speaker cabinet body (-28..+28, -126..0)
        ctx.fillStyle = '#121722';
        ctx.fillRect(-28, -126, 56, 126);
        ctx.strokeStyle = thump > 0.28 ? rimCol : '#2d3b52';
        ctx.lineWidth = 2.2;
        ctx.strokeRect(-28, -126, 56, 126);

        // Top tweeter horn grille
        ctx.fillStyle = '#1c2436';
        ctx.fillRect(-22, -120, 44, 8);

        // 3 Pumping Subwoofer Cones per Stack!
        for (let w = 0; w < 3; w++) {
            const wy = -104 + w * 35;
            const conePush = thump * (w === 2 ? 3.8 : 2.9);

            // Subtle concentric acoustic air-pressure shockwave halo radiating off woofer on bass hits!
            if (thump > 0.14) {
                ctx.strokeStyle = w % 2 === 0 ? `rgba(255, 42, 142, ${(thump * 0.48).toFixed(2)})` : `rgba(0, 238, 255, ${(thump * 0.44).toFixed(2)})`;
                ctx.lineWidth = 1.8;
                ctx.beginPath();
                ctx.arc(0, wy, 14 + thump * 9.5, 0, Math.PI * 2);
                ctx.stroke();
            }

            // Woofer surround ring
            ctx.fillStyle = '#070a10';
            ctx.beginPath();
            ctx.arc(0, wy, 13.5 + conePush * 0.35, 0, Math.PI * 2);
            ctx.fill();

            // Glowing vibrating cone rim
            ctx.strokeStyle = w % 2 === 0 ? '#ff2a8e' : '#00eeff';
            ctx.lineWidth = 1.8 + thump * 1.2;
            ctx.stroke();

            // Inner metallic dust-cap dome visibly pumping outward on bass!
            ctx.fillStyle = thump > 0.35 ? '#354864' : '#1b2434';
            ctx.beginPath();
            ctx.arc(0, wy, 5.2 + conePush * 0.65, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
            ctx.beginPath();
            ctx.arc(-1.8, wy - 1.8, 1.8 + conePush * 0.2, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }
}

// -------------------------------------------------------------------------
// Comic Face-Hit Impact Splat, Orbiting Dizzy Stars & "HEY!" Reaction Pop!
// -------------------------------------------------------------------------
function drawSquirrelFaceImpactFX(ctx, hit, hitAge, elapsedTime) {
    if (!hit || hitAge < 0 || hitAge > 3.2) return;
    const fx = hit.canvasX;
    const fy = hit.faceY;

    ctx.save();
    // Phase 1 (0..0.75s): Dramatic Face Splat Burst (White Snowball Splash or Nut Crumbs + Comic Starburst!)
    if (hitAge < 0.75) {
        const u = hitAge / 0.75;
        const alpha = Math.max(0, 1.0 - u);
        ctx.fillStyle = hit.kind === 'nut'
            ? `rgba(255, 214, 92, ${(alpha * 0.96).toFixed(2)})`
            : `rgba(244, 252, 255, ${(alpha * 0.98).toFixed(2)})`;
        ctx.beginPath();
        for (let k = 0; k < 12; k++) {
            const ang = (k / 12) * Math.PI * 2;
            const rad = (k % 2 === 0 ? 32 : 14) * (0.55 + u * 0.85);
            const px = fx + Math.cos(ang) * rad;
            const py = fy + Math.sin(ang) * rad;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();

        // Flying snow chunks or nut crumbs spraying outward from face!
        for (let p = 0; p < 12; p++) {
            const ang = (p / 12) * Math.PI * 2 + 0.3;
            const dist = 10 + u * 44;
            const px = fx + Math.cos(ang) * dist;
            const py = fy + Math.sin(ang) * dist + u * u * 22;
            ctx.fillStyle = hit.kind === 'nut'
                ? (p % 2 === 0 ? `rgba(176, 102, 42, ${alpha.toFixed(2)})` : `rgba(255, 224, 140, ${alpha.toFixed(2)})`)
                : `rgba(248, 253, 255, ${alpha.toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(px, py, Math.max(2.2, 6.8 - u * 3.8), 0, Math.PI * 2);
            ctx.fill();
        }
        // Comic "BONK!" / "SPLAT!" text flash on impact!
        ctx.font = '900 18px "Helvetica Neue", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = `rgba(20, 12, 8, ${alpha.toFixed(2)})`;
        ctx.lineWidth = 4;
        ctx.fillStyle = hit.kind === 'nut' ? `rgba(255, 224, 88, ${alpha.toFixed(2)})` : `rgba(190, 238, 255, ${alpha.toFixed(2)})`;
        const lbl = hit.kind === 'nut' ? 'BONK!' : 'SPLAT!';
        ctx.strokeText(lbl, fx, fy - 24 - u * 12);
        ctx.fillText(lbl, fx, fy - 24 - u * 12);
    }

    // Phase 2 (0.45..1.85s): 3 Golden Comic Stars Orbiting Dizzily Around Their Head!
    if (hitAge >= 0.45 && hitAge < 1.85) {
        const starAlpha = hitAge > 1.55 ? (1.85 - hitAge) / 0.30 : 1.0;
        ctx.fillStyle = `rgba(255, 232, 74, ${starAlpha.toFixed(2)})`;
        for (let s = 0; s < 3; s++) {
            const ang = elapsedTime * 6.5 + (s * Math.PI * 2) / 3;
            const sx = fx + Math.cos(ang) * 24;
            const sy = fy - 22 + Math.sin(ang) * 8;
            ctx.beginPath();
            ctx.arc(sx, sy, 4.8, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // Phase 3 (1.75..3.15s): Cheeky "HEY!" Angry Exclamation Above Fist-Shaking Dancer!
    if (hitAge >= 1.75 && hitAge < 3.15) {
        const popAlpha = hitAge > 2.8 ? (3.15 - hitAge) / 0.35 : 1.0;
        ctx.font = '900 19px "Helvetica Neue", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = `rgba(255, 68, 92, ${popAlpha.toFixed(2)})`;
        ctx.strokeStyle = `rgba(255, 255, 255, ${popAlpha.toFixed(2)})`;
        ctx.lineWidth = 3.5;
        const bob = Math.sin(elapsedTime * 16.0) * 3.0;
        ctx.strokeText('HEY!', fx, fy - 32 + bob);
        ctx.fillText('HEY!', fx, fy - 32 + bob);
    }
    ctx.restore();
}

// =============================================================================
// MASTER DYNAMIC PARTY CANVAS RENDERER (768x384 @ ~16 FPS — 1.18 MB, 60 FPS!)
// =============================================================================
export function renderFoliePartyPerformersAndCrowd(ctx, elapsedTime, audio, bpm, danceState) {
    const cw = ctx.canvas.width;
    const ch = ctx.canvas.height;
    ctx.clearRect(0, 0, cw, ch);

    ctx.save();
    ctx.scale(cw / 1024, ch / 512);

    const bass = Math.min(1.0, (audio && (audio.bassImpact || audio.smoothedBass)) || 0.0);
    const mid = Math.min(1.0, (audio && audio.smoothedMid) || 0.0);
    const treble = Math.min(1.0, (audio && audio.smoothedTreble) || 0.0);
    const overall = Math.min(1.0, (audio && audio.overall) || 0.0);
    const fft = (audio && audio.dataArray && audio.dataArray.length >= 24) ? audio.dataArray : null;

    // Dynamic rotating stage spotlight rim-color washing over speakers, performers & crowd!
    const rimHue = (elapsedTime * 75 + danceState.kickEnv * 35) % 360;
    const rimCol = `hsla(${rimHue}, 100%, 68%, ${0.55 + danceState.kickEnv * 0.35})`;
    const rimSide = Math.sin(elapsedTime * 0.9) >= 0 ? 1 : -1;

    // 0. Live Bass-Bouncing & Vibrating Twin Line-Array PA Speaker Stacks!
    drawBassVibratingSpeakers(ctx, elapsedTime, bass, danceState.kickEnv, rimCol, fft);

    // 1. Live Real-FFT 12-Bar LED EQ Visualizer on the DJ Booth Front Panel!
    const eqBars = 12;
    for (let b = 0; b < eqBars; b++) {
        const bx = 406 + b * 18;
        let barVal = 0.0;
        if (fft && overall > 0.015) {
            const binIdx = Math.min(fft.length - 1, Math.floor(2 + b * 5.2));
            barVal = fft[binIdx] / 255.0;
        } else {
            barVal = 0.16 + 0.14 * Math.abs(Math.sin(danceState.groovePhase * Math.PI * 0.5 + b * 0.65));
        }
        const bh = Math.min(46, 6 + barVal * 40 + danceState.kickEnv * (b < 4 ? 10 : 4));
        const hue = (182 + b * 14 + elapsedTime * 58) % 360;
        ctx.fillStyle = `hsl(${hue}, 100%, 62%)`;
        ctx.fillRect(bx, 300 - bh, 12, bh);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(bx, 298 - bh, 12, 2.5);
    }

    const anim = {
        groovePhase: danceState.groovePhase,
        kickEnv: danceState.kickEnv,
        musicEnergy: danceState.musicEnergy,
        bass,
        mid,
        treble,
        elapsedTime
    };

    // Check active naughty squirrel face-hit reaction window (3.2 seconds!)
    const sqHit = danceState.squirrelHit;
    const sqHitAge = sqHit ? (elapsedTime - sqHit.hitTime) : -1;
    const activeSqHit = (sqHit && sqHitAge >= 0 && sqHitAge <= 3.2)
        ? { ...sqHit, age: sqHitAge }
        : null;

    // 2. Hero Stage Performers (Headliner DJ, Live Saxophonist, 2 Glam Cabaret Dancers)
    drawHeroStagePerformers(ctx, anim, rimCol);

    // 3a. 30 Back-Row Dancefloor Revelers between stage & wooden tables
    for (let i = 0; i < CROWD_ROSTER.backCrowd.length; i++) {
        drawRealisticSkiDancer(ctx, CROWD_ROSTER.backCrowd[i], anim, rimCol, rimSide);
    }

    // 3b. 4 Prominent Chunky Wooden Alpine Picnic Tables (with drinks & ice buckets!)
    drawAlpinePartyTables(ctx, rimCol, danceState.kickEnv);

    // 3c. 20 VIP Partygoers visibly standing, jumping & dancing RIGHT ON TOP of the tables!
    for (let i = 0; i < CROWD_ROSTER.tableDancers.length; i++) {
        const isHit = activeSqHit && activeSqHit.layer === 'table' && activeSqHit.idx === i;
        const isNeighbour = activeSqHit && activeSqHit.layer === 'table' && Math.abs(activeSqHit.idx - i) === 1;
        drawRealisticSkiDancer(ctx, CROWD_ROSTER.tableDancers[i], anim, rimCol, rimSide, isHit ? activeSqHit : null, isNeighbour);
    }

    // 3d. 26 Foreground Crowd flanking the tables (including playful Snowball Fight throwers & targets!)
    for (let i = 0; i < CROWD_ROSTER.frontCrowd.length; i++) {
        const isHit = activeSqHit && activeSqHit.layer === 'front' && activeSqHit.idx === i;
        const isNeighbour = activeSqHit && activeSqHit.layer === 'front' && Math.abs(activeSqHit.idx - i) === 1;
        drawRealisticSkiDancer(ctx, CROWD_ROSTER.frontCrowd[i], anim, rimCol, rimSide, isHit ? activeSqHit : null, isNeighbour);
    }

    // 4. Flying Parabolic Snowballs, Frosty Trails & Powdery Impact Bursts!
    drawSnowballFights(ctx, elapsedTime);

    // 5. Naughty Squirrel Face-Hit Splat, Orbiting Dizzy Stars & "HEY!" Pop!
    if (activeSqHit) {
        drawSquirrelFaceImpactFX(ctx, activeSqHit, sqHitAge, elapsedTime);
    }

    ctx.restore();
}
