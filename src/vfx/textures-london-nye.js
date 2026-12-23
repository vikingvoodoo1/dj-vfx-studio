// =============================================================================
// LONDON NYE ARCHITECTURAL TEXTURES (src/vfx/textures-london-nye.js)
// High-detail pre-baked architectural London skyline textures (drawn ONCE at
// scene init — zero per-frame CanvasTexture GPU uploads!):
//   - Palace of Westminster (golden floodlit Perpendicular Gothic bays, finials,
//     3 tiers of lit Gothic lancet windows & embankment floodlights)
//   - Westminster Abbey twin silver-floodlit Gothic towers behind Parliament
//   - Dark Gothic Foreground Riverfront Wing (Speaker's House silhouette contrast)
//   - Elizabeth Tower (Big Ben): richly paneled golden sandstone shaft, emerald-
//     green & gold gallery cornice, ornate Gothic spire & glowing Ayrton lantern
//   - Portcullis House (mansard roof, bronze chimney rows, lit office grid)
//   - Westminster Bridge sweeping in perspective with 4 elliptical green-iron
//     arches, stone piers, balustrade & warm glowing Victorian streetlamps
// =============================================================================

import * as THREE from 'three';

export function createLondonSkylinePanoramaTexture() {
    const w = 1600;
    const h = 720;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    const waterLine = h - 4; // Bottom edge aligns flush with River Thames waterline!

    // -------------------------------------------------------------------------
    // 1. WESTMINSTER ABBEY TWIN SILVER-WHITE FLOODLIT TOWERS (Far Left Background)
    // -------------------------------------------------------------------------
    const drawAbbeyTower = (tx) => {
        const tg = ctx.createLinearGradient(0, 395, 0, 520);
        tg.addColorStop(0.0, '#d8e4f5');
        tg.addColorStop(0.55, '#92a2bc');
        tg.addColorStop(1.0, '#4a556a');
        ctx.fillStyle = tg;
        ctx.fillRect(tx, 412, 46, 115);
        // 4 slim white Gothic corner pinnacles
        ctx.fillStyle = '#eef5ff';
        for (const px of [tx - 2, tx + 13, tx + 28, tx + 43]) {
            ctx.beginPath();
            ctx.moveTo(px, 412);
            ctx.lineTo(px + 2.5, 392);
            ctx.lineTo(px + 5, 412);
            ctx.closePath();
            ctx.fill();
        }
        // Fine Gothic lancet recesses
        ctx.fillStyle = 'rgba(22, 28, 42, 0.58)';
        for (let i = 0; i < 3; i++) {
            ctx.fillRect(tx + 7 + i * 13, 424, 6, 36);
            ctx.fillRect(tx + 7 + i * 13, 470, 6, 34);
        }
    };
    drawAbbeyTower(104);
    drawAbbeyTower(182);

    // Slim dark central spire between Parliament & Foreground Wing
    ctx.fillStyle = '#181312';
    ctx.beginPath();
    ctx.moveTo(356, 480);
    ctx.lineTo(368, 368);
    ctx.lineTo(380, 480);
    ctx.closePath();
    ctx.fill();

    // -------------------------------------------------------------------------
    // 2. PALACE OF WESTMINSTER — GOLDEN FLOODLIT PERPENDICULAR GOTHIC FACADE
    //    (Left Riverfront x: 0..428 & Inner Wing behind Big Ben x: 675..890)
    // -------------------------------------------------------------------------
    const drawGoldenParliamentWing = (xStart, xEnd, topY, bayW) => {
        const wingW = xEnd - xStart;
        const wingH = waterLine - topY;
        const stoneG = ctx.createLinearGradient(0, topY, 0, waterLine);
        stoneG.addColorStop(0.0, '#966524');
        stoneG.addColorStop(0.35, '#d49a38');
        stoneG.addColorStop(0.75, '#f2c15a');
        stoneG.addColorStop(0.94, '#fff0b2');
        stoneG.addColorStop(1.0, '#5a3d18');
        ctx.fillStyle = stoneG;
        ctx.fillRect(xStart, topY, wingW, wingH);

        // Steep slate Gothic roof above stone parapet
        ctx.fillStyle = '#251a14';
        ctx.fillRect(xStart, topY - 26, wingW, 28);

        // Repeating Perpendicular Gothic bays, pinnacles & glowing arched windows
        for (let bx = xStart; bx < xEnd; bx += bayW) {
            // Vertical projecting gilded stone buttress pier
            ctx.fillStyle = 'rgba(255, 224, 140, 0.45)';
            ctx.fillRect(bx, topY, 5, wingH - 18);
            ctx.fillStyle = 'rgba(54, 30, 10, 0.55)';
            ctx.fillRect(bx + 5, topY, 3, wingH - 18);

            // Pointed Gothic stone pinnacle rising above roofline
            ctx.fillStyle = '#d9a442';
            ctx.beginPath();
            ctx.moveTo(bx - 1, topY);
            ctx.lineTo(bx + 3, topY - 38);
            ctx.lineTo(bx + 7, topY);
            ctx.closePath();
            ctx.fill();

            // 3 tiers of detailed Gothic recessed mullioned windows
            const winX = bx + 10;
            const winW = bayW - 14;
            if (winW > 6) {
                const tiers = [topY + 14, topY + 62, topY + 114, topY + 162];
                for (let t = 0; t < tiers.length; t++) {
                    const wy = tiers[t];
                    if (wy + 34 > waterLine - 22) continue;
                    // Dark Gothic window recess
                    ctx.fillStyle = '#3c2410';
                    ctx.fillRect(winX, wy, winW, 34);
                    // Warm lit golden-amber glass panes
                    const lit = ((Math.floor(bx / bayW) + t * 3) % 5) !== 0;
                    ctx.fillStyle = lit ? 'rgba(255, 224, 138, 0.78)' : 'rgba(130, 82, 32, 0.45)';
                    const paneW = Math.max(2, (winW - 4) / 3);
                    for (let p = 0; p < 3; p++) {
                        ctx.fillRect(winX + 1.5 + p * (paneW + 1), wy + 4, paneW - 1, 26);
                    }
                    // Horizontal ornate carved stone transom band
                    ctx.fillStyle = '#e8b954';
                    ctx.fillRect(bx + 6, wy - 5, bayW - 6, 3.5);
                }
            }
        }

        // Bright warm riverfront terrace floodlights at base (just like the photo!)
        ctx.fillStyle = '#332214';
        ctx.fillRect(xStart, waterLine - 20, wingW, 20);
        for (let lx = xStart + 16; lx < xEnd; lx += 38) {
            ctx.fillStyle = 'rgba(255, 245, 200, 0.35)';
            ctx.beginPath(); ctx.arc(lx, waterLine - 16, 12, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#fffce0';
            ctx.beginPath(); ctx.arc(lx, waterLine - 16, 3.5, 0, Math.PI * 2); ctx.fill();
        }
    };
    drawGoldenParliamentWing(0, 424, 496, 32);
    drawGoldenParliamentWing(676, 868, 520, 26);

    // -------------------------------------------------------------------------
    // 3. DARK GOTHIC FOREGROUND WING (Speaker's House — Dramatic Depth Contrast!)
    //    Positioned x: 408..686 with tall flanking corner turrets & lit windows
    // -------------------------------------------------------------------------
    const fgL = 410;
    const fgR = 684;
    const fgTop = 434;
    const fgGrad = ctx.createLinearGradient(fgL, fgTop, fgR, waterLine);
    fgGrad.addColorStop(0.0, '#140f12');
    fgGrad.addColorStop(0.55, '#241815');
    fgGrad.addColorStop(1.0, '#120c0c');
    ctx.fillStyle = fgGrad;
    ctx.fillRect(fgL, fgTop, fgR - fgL, waterLine - fgTop);

    // Left & right spiky Gothic corner towers on foreground wing (matches photo!)
    const drawCornerTurret = (tx, tw) => {
        ctx.fillStyle = '#191213';
        ctx.fillRect(tx, fgTop - 52, tw, waterLine - (fgTop - 52));
        // Battlement crown & needle spires
        for (let p = 0; p < 4; p++) {
            const px = tx + 2 + p * (tw / 3.4);
            ctx.fillStyle = '#251a18';
            ctx.beginPath();
            ctx.moveTo(px - 2, fgTop - 52);
            ctx.lineTo(px + 3, fgTop - 90);
            ctx.lineTo(px + 8, fgTop - 52);
            ctx.closePath();
            ctx.fill();
            // Subtle warm rim catchlight on turret edge facing Big Ben
            ctx.fillStyle = 'rgba(255, 198, 112, 0.25)';
            ctx.fillRect(px + 5, fgTop - 52, 2, waterLine - fgTop);
        }
    };
    drawCornerTurret(fgL - 2, 72);
    drawCornerTurret(fgR - 70, 72);

    // Subtle Gothic mullion reliefs + warm glowing interior chamber windows in dark wing
    for (let col = 0; col < 5; col++) {
        const wx = fgL + 32 + col * 52;
        ctx.strokeStyle = 'rgba(210, 145, 72, 0.16)';
        ctx.lineWidth = 2;
        ctx.strokeRect(wx - 4, fgTop + 12, 34, waterLine - fgTop - 28);
        for (let row = 0; row < 3; row++) {
            const wy = fgTop + 42 + row * 72;
            const isWarm = (row === 2 || (col === 2 && row === 1) || (col === 0 && row === 1));
            ctx.fillStyle = isWarm ? 'rgba(255, 178, 72, 0.72)' : 'rgba(130, 84, 48, 0.28)';
            for (let m = 0; m < 3; m++) {
                ctx.fillRect(wx + m * 9, wy, 6.5, 36);
            }
        }
    }

    // -------------------------------------------------------------------------
    // 4. ELIZABETH TOWER (BIG BEN) — CENTER HERO (xCenter = 804)
    //    Exact tall golden-floodlit proportions, emerald gallery & steep spire!
    // -------------------------------------------------------------------------
    const benX = 804;
    const shaftW = 92;
    const shaftTop = 360;

    // 4a. Golden-Amber Floodlit Gothic Sandstone Shaft
    const benShaftG = ctx.createLinearGradient(0, shaftTop, 0, waterLine);
    benShaftG.addColorStop(0.0, '#c68a28');
    benShaftG.addColorStop(0.28, '#e8a836');
    benShaftG.addColorStop(0.72, '#f4ba42');
    benShaftG.addColorStop(1.0, '#ffb42b');
    ctx.fillStyle = benShaftG;
    ctx.fillRect(benX - shaftW * 0.5, shaftTop, shaftW, waterLine - shaftTop);

    // Deep 3D side shading along right/left edges of tower
    const benSideG = ctx.createLinearGradient(benX - shaftW * 0.5, 0, benX + shaftW * 0.5, 0);
    benSideG.addColorStop(0.0, 'rgba(65, 32, 8, 0.55)');
    benSideG.addColorStop(0.22, 'rgba(255, 224, 130, 0.16)');
    benSideG.addColorStop(0.76, 'rgba(255, 212, 110, 0.12)');
    benSideG.addColorStop(1.0, 'rgba(54, 24, 6, 0.65)');
    ctx.fillStyle = benSideG;
    ctx.fillRect(benX - shaftW * 0.5, shaftTop, shaftW, waterLine - shaftTop);

    // Intricate Perpendicular Gothic vertical stone fluting & horizontal stringcourses!
    ctx.strokeStyle = 'rgba(92, 46, 12, 0.58)';
    ctx.lineWidth = 1.6;
    for (let i = -4; i <= 4; i++) {
        const lx = benX + i * 10;
        ctx.beginPath(); ctx.moveTo(lx, shaftTop + 4); ctx.lineTo(lx, waterLine); ctx.stroke();
    }
    for (let sy = shaftTop + 18; sy < waterLine; sy += 24) {
        ctx.fillStyle = 'rgba(110, 56, 12, 0.45)';
        ctx.fillRect(benX - shaftW * 0.5, sy, shaftW, 3);
        ctx.fillStyle = 'rgba(255, 232, 150, 0.35)';
        ctx.fillRect(benX - shaftW * 0.5, sy + 3, shaftW, 1.5);
    }

    // 4b. Ornate Clock Chamber Housing (y: 252..360)
    const clkTop = 254;
    const clkH = 108;
    const clkW = 104;
    ctx.fillStyle = '#cf922c';
    ctx.fillRect(benX - clkW * 0.5, clkTop, clkW, clkH);
    ctx.strokeStyle = '#5c320d';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(benX - clkW * 0.5, clkTop, clkW, clkH);

    // Corner Gothic stone turret pilasters framing the clock chamber
    ctx.fillStyle = '#9c681c';
    ctx.fillRect(benX - clkW * 0.5 - 5, clkTop - 8, 11, clkH + 14);
    ctx.fillRect(benX + clkW * 0.5 - 6, clkTop - 8, 11, clkH + 14);
    // Warm gilded cornice trim bands above & below clock face
    ctx.fillStyle = '#ffe588';
    ctx.fillRect(benX - clkW * 0.5 - 4, clkTop + clkH - 6, clkW + 8, 5);

    // 4c. Iconic Emerald-Green & Gold Illuminated Gallery Cornice (signature detail from photo!)
    const galY = clkTop - 22;
    ctx.fillStyle = '#24b868';
    ctx.fillRect(benX - clkW * 0.5 + 2, galY, clkW - 4, 20);
    ctx.fillStyle = 'rgba(175, 255, 198, 0.52)';
    ctx.fillRect(benX - clkW * 0.5 + 4, galY + 3, clkW - 8, 6);
    // Miniature Gothic mullions along green gallery
    ctx.fillStyle = '#1b3d24';
    for (let gx = benX - clkW * 0.5 + 6; gx < benX + clkW * 0.5 - 6; gx += 9) {
        ctx.fillRect(gx, galY + 2, 3, 18);
    }
    ctx.fillStyle = '#ffd966';
    ctx.fillRect(benX - clkW * 0.5 - 3, galY - 3, clkW + 6, 4);

    // 4d. Steep Multi-Tiered Gothic Slate Spire & Golden Belfry Lantern (y: 86..232)
    // Lower belfry turret box
    ctx.fillStyle = '#2d2118';
    ctx.fillRect(benX - 42, galY - 40, 84, 40);
    // Warm golden glow inside belfry louvers
    ctx.fillStyle = 'rgba(255, 206, 98, 0.58)';
    for (let lx = benX - 34; lx <= benX + 30; lx += 12) {
        ctx.fillRect(lx, galY - 32, 6, 26);
    }
    // Lower steep slate hipped roof
    const spireG = ctx.createLinearGradient(0, 88, 0, galY - 38);
    spireG.addColorStop(0.0, '#443222');
    spireG.addColorStop(0.55, '#241b16');
    spireG.addColorStop(1.0, '#38281c');
    ctx.fillStyle = spireG;
    ctx.beginPath();
    ctx.moveTo(benX, 92);
    ctx.lineTo(benX + 9, 134);
    ctx.lineTo(benX + 26, 170);
    ctx.lineTo(benX + 46, galY - 38);
    ctx.lineTo(benX - 46, galY - 38);
    ctx.lineTo(benX - 26, 170);
    ctx.lineTo(benX - 9, 134);
    ctx.closePath();
    ctx.fill();

    // Gilded Gothic spire ribs, dormer highlights & horizontal bands
    ctx.strokeStyle = 'rgba(255, 214, 118, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(benX, 92); ctx.lineTo(benX, galY - 38);
    ctx.moveTo(benX - 24, 170); ctx.lineTo(benX + 24, 170);
    ctx.moveTo(benX - 35, 198); ctx.lineTo(benX + 35, 198);
    ctx.stroke();

    // Glowing Ayrton Peak Lantern & Golden Finial Cross at very tip
    ctx.fillStyle = 'rgba(255, 238, 165, 0.45)';
    ctx.beginPath(); ctx.arc(benX, 128, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff9d6';
    ctx.beginPath(); ctx.arc(benX, 128, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd966';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(benX, 82); ctx.lineTo(benX, 102); ctx.stroke();

    // Glowing golden tree / embankment bush right at foot of Big Ben (nice warm accent from photo!)
    const bushG = ctx.createRadialGradient(benX + 10, waterLine - 34, 4, benX + 10, waterLine - 34, 34);
    bushG.addColorStop(0.0, '#fff4ba');
    bushG.addColorStop(0.45, '#e8a432');
    bushG.addColorStop(1.0, 'rgba(60, 32, 10, 0.0)');
    ctx.fillStyle = bushG;
    ctx.beginPath(); ctx.arc(benX + 10, waterLine - 34, 34, 0, Math.PI * 2); ctx.fill();

    // -------------------------------------------------------------------------
    // 5. PORTCULLIS HOUSE & VICTORIA EMBANKMENT BUILDINGS (Right Midground)
    //    Distinctive dark mansard roof, rows of tall chimneys & lit window grid!
    // -------------------------------------------------------------------------
    const phLeft = 1046;
    const phRight = 1540;
    const phTop = 472;
    // Steep dark bronze mansard roof
    ctx.fillStyle = '#181414';
    ctx.beginPath();
    ctx.moveTo(phLeft + 26, phTop - 48);
    ctx.lineTo(phRight - 36, phTop - 52);
    ctx.lineTo(phRight, phTop + 8);
    ctx.lineTo(phLeft, phTop + 8);
    ctx.closePath();
    ctx.fill();
    // Signature Portcullis House tall bronze chimney row!
    for (let cx = phLeft + 46; cx < phRight - 50; cx += 52) {
        ctx.fillStyle = '#1e1918';
        ctx.fillRect(cx, phTop - 88, 14, 48);
        ctx.fillStyle = '#3c3028';
        ctx.fillRect(cx - 2, phTop - 92, 18, 6);
    }
    // Modern limestone & bronze grid facade with warm lit interior office windows
    ctx.fillStyle = '#241e1b';
    ctx.fillRect(phLeft, phTop + 6, phRight - phLeft, 155);
    for (let row = 0; row < 4; row++) {
        const wy = phTop + 18 + row * 28;
        for (let wx = phLeft + 14; wx < phRight - 18; wx += 22) {
            const lit = ((wx * 7 + row * 13) % 5) !== 0;
            ctx.fillStyle = lit ? 'rgba(255, 232, 178, 0.72)' : 'rgba(42, 36, 34, 0.8)';
            ctx.fillRect(wx, wy, 14, 18);
        }
    }

    // Distant warm illuminated Whitehall building between Big Ben & Portcullis House
    ctx.fillStyle = '#5c422c';
    ctx.fillRect(946, 512, 110, 120);
    ctx.fillStyle = 'rgba(255, 224, 156, 0.55)';
    for (let wx = 956; wx < 1046; wx += 14) {
        ctx.fillRect(wx, 526, 7, 16);
        ctx.fillRect(wx, 552, 7, 16);
    }

    // -------------------------------------------------------------------------
    // 6. WESTMINSTER BRIDGE — SWEEPING PERSPECTIVE ARCHES & VICTORIAN LAMPS
    //    Right foreground (x: 944..1600) angling gracefully toward Big Ben!
    // -------------------------------------------------------------------------
    // Perspective bridge deck road & stone parapet sloping upward to the right
    const brX0 = 944, brY0 = 618;
    const brX1 = 1600, brY1 = 528;

    // Solid bridge body beneath parapet
    const brGrad = ctx.createLinearGradient(0, brY1, 0, waterLine);
    brGrad.addColorStop(0.0, '#4a4c42');
    brGrad.addColorStop(0.35, '#2b3830'); // Signature Westminster Bridge heritage green!
    brGrad.addColorStop(1.0, '#0d1012');
    ctx.fillStyle = brGrad;
    ctx.beginPath();
    ctx.moveTo(brX0, brY0);
    ctx.lineTo(brX1, brY1);
    ctx.lineTo(brX1, waterLine);
    ctx.lineTo(brX0, waterLine);
    ctx.closePath();
    ctx.fill();

    // 4 Sweeping Elliptical Dark Bridge Arch Cutouts (increasing size in perspective!)
    const arches = [
        { cx: 992, rx: 32, topY: 642 },
        { cx: 1094, rx: 52, topY: 626 },
        { cx: 1252, rx: 82, topY: 604 },
        { cx: 1478, rx: 112, topY: 576 }
    ];
    for (const a of arches) {
        // Dark underside shadow beneath arch
        ctx.fillStyle = '#06080d';
        ctx.beginPath();
        ctx.moveTo(a.cx - a.rx, waterLine);
        ctx.quadraticCurveTo(a.cx, a.topY - (waterLine - a.topY) * 0.45, a.cx + a.rx, waterLine);
        ctx.closePath();
        ctx.fill();
        // Gilded-green arched cast-iron rib outline
        ctx.strokeStyle = '#7c8a6c';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(a.cx - a.rx, waterLine);
        ctx.quadraticCurveTo(a.cx, a.topY - (waterLine - a.topY) * 0.45, a.cx + a.rx, waterLine);
        ctx.stroke();
    }

    // Crisp bright limestone bridge cornice line & balustrade
    ctx.strokeStyle = '#b4aa8e';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(brX0, brY0);
    ctx.lineTo(brX1, brY1);
    ctx.stroke();

    // Glowing Victorian Lamp Standards lining Westminster Bridge (warm red tail lights + white/gold globes!)
    const lampFracs = [0.06, 0.22, 0.40, 0.62, 0.86];
    for (const f of lampFracs) {
        const lx = brX0 + (brX1 - brX0) * f;
        const ly = brY0 + (brY1 - brY0) * f;
        const postH = 26 + f * 32;
        ctx.strokeStyle = '#203026';
        ctx.lineWidth = 3 + f * 2;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx, ly - postH);
        ctx.stroke();
        // Warm luminous lamp halo
        const lg = ctx.createRadialGradient(lx, ly - postH, 2, lx, ly - postH, 16 + f * 14);
        lg.addColorStop(0.0, 'rgba(255, 252, 224, 0.98)');
        lg.addColorStop(0.4, 'rgba(255, 224, 128, 0.45)');
        lg.addColorStop(1.0, 'rgba(255, 200, 90, 0.0)');
        ctx.fillStyle = lg;
        ctx.beginPath(); ctx.arc(lx, ly - postH, 16 + f * 14, 0, Math.PI * 2); ctx.fill();
    }

    // Subtle red traffic tail-light streaks along Westminster Bridge deck
    ctx.strokeStyle = 'rgba(255, 58, 68, 0.65)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(brX0 + 60, brY0 - 12);
    ctx.lineTo(brX1 - 80, brY1 - 6);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
}

export function createBigBenDetailedDialTexture() {
    const s = 512;
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const ctx = c.getContext('2d');
    const cx = s * 0.5;
    const cy = s * 0.5;
    ctx.clearRect(0, 0, s, s);

    // Radiant luminous white-gold illuminated opal glass dial (matches bright glowing clock in photo!)
    const dialGrad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 240);
    dialGrad.addColorStop(0.0, '#ffffff');
    dialGrad.addColorStop(0.68, '#fffbe0');
    dialGrad.addColorStop(0.90, '#ffe48f');
    dialGrad.addColorStop(1.0, '#b58424');
    ctx.fillStyle = dialGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 240, 0, Math.PI * 2);
    ctx.fill();

    // Crisp Victorian iron dial rings & Gothic latticework
    ctx.strokeStyle = '#181410';
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.arc(cx, cy, 235, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(cx, cy, 206, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 146, 0, Math.PI * 2); ctx.stroke();

    for (let i = 0; i < 60; i++) {
        const ang = (i / 60) * Math.PI * 2 - Math.PI * 0.5;
        ctx.strokeStyle = '#1a1510';
        ctx.lineWidth = (i % 5 === 0) ? 4.5 : 2.0;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * 206, cy + Math.sin(ang) * 206);
        ctx.lineTo(cx + Math.cos(ang) * 233, cy + Math.sin(ang) * 233);
        ctx.stroke();
    }

    const romans = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    ctx.fillStyle = '#14110c';
    ctx.font = '900 34px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2 - Math.PI * 0.5;
        ctx.save();
        ctx.translate(cx + Math.cos(ang) * 176, cy + Math.sin(ang) * 176);
        ctx.rotate(ang + Math.PI * 0.5);
        ctx.fillText(romans[i], 0, 0);
        ctx.restore();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
}
