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
    // 4. ELIZABETH TOWER (BIG BEN) — PHOTOREALISTIC ARCHITECTURAL CENTER HERO
    //    Post-2022 Restored Golden Anston Limestone, Cantilevered Clock Stage,
    //    Gilded Latin Frieze, Open Belfry Arcade, Slate Spire & Ayrton Lantern!
    // -------------------------------------------------------------------------
    const benX = 804;
    const shaftW = 94;
    const shaftTop = 362;
    const shaftL = benX - shaftW * 0.5;
    const shaftR = benX + shaftW * 0.5;

    // 4a. Floodlit Golden Anston Limestone Shaft (Directional Up-Lighting + 3D Side Relief)
    const benShaftG = ctx.createLinearGradient(0, shaftTop, 0, waterLine);
    benShaftG.addColorStop(0.0, '#b57b28');
    benShaftG.addColorStop(0.24, '#d99a38');
    benShaftG.addColorStop(0.64, '#efba52');
    benShaftG.addColorStop(0.92, '#ffd67a');
    benShaftG.addColorStop(1.0, '#a86b1c');
    ctx.fillStyle = benShaftG;
    ctx.fillRect(shaftL, shaftTop, shaftW, waterLine - shaftTop);

    // Sculpted 3D cylindrical/chamfered side shading across shaft width
    const benSideG = ctx.createLinearGradient(shaftL, 0, shaftR, 0);
    benSideG.addColorStop(0.0, 'rgba(42, 20, 6, 0.72)');
    benSideG.addColorStop(0.14, 'rgba(255, 232, 165, 0.24)');
    benSideG.addColorStop(0.50, 'rgba(255, 224, 145, 0.08)');
    benSideG.addColorStop(0.84, 'rgba(72, 34, 8, 0.34)');
    benSideG.addColorStop(1.0, 'rgba(28, 12, 4, 0.80)');
    ctx.fillStyle = benSideG;
    ctx.fillRect(shaftL, shaftTop, shaftW, waterLine - shaftTop);

    // Projecting left & right corner chamfered stone piers with narrow dark staircase slit windows
    ctx.fillStyle = 'rgba(255, 218, 132, 0.22)';
    ctx.fillRect(shaftL + 2, shaftTop, 9, waterLine - shaftTop);
    ctx.fillStyle = 'rgba(44, 22, 8, 0.42)';
    ctx.fillRect(shaftR - 11, shaftTop, 9, waterLine - shaftTop);

    // 6 Deeply Carved Perpendicular Gothic Vertical Lancet Bays + 7 Horizontal Stringcourses!
    const bayCols = 6;
    const innerL = shaftL + 12;
    const innerW = shaftW - 24;
    const bayStep = innerW / bayCols;
    const tierHeights = [374, 414, 456, 498, 540, 582, 624, 666];

    for (let ti = 0; ti < tierHeights.length; ti++) {
        const ty = tierHeights[ti];
        const th = 34;

        // Carved horizontal stringcourse stone molding + shadow undercut
        ctx.fillStyle = 'rgba(66, 32, 8, 0.62)';
        ctx.fillRect(shaftL, ty - 5, shaftW, 3.5);
        ctx.fillStyle = 'rgba(255, 234, 164, 0.56)';
        ctx.fillRect(shaftL + 1, ty - 2, shaftW - 2, 2.2);

        // Recessed pointed Gothic lancet niches across the 6 bays
        for (let bi = 0; bi < bayCols; bi++) {
            const bx = innerL + bi * bayStep + 1.8;
            const bw = bayStep - 3.6;
            ctx.fillStyle = 'rgba(72, 36, 10, 0.48)';
            ctx.beginPath();
            ctx.moveTo(bx, ty + th);
            ctx.lineTo(bx, ty + 7);
            ctx.quadraticCurveTo(bx + bw * 0.5, ty - 1, bx + bw, ty + 7);
            ctx.lineTo(bx + bw, ty + th);
            ctx.closePath();
            ctx.fill();

            // Delicate sunlit stone mullion rib on left side of each bay
            ctx.fillStyle = 'rgba(255, 232, 162, 0.36)';
            ctx.fillRect(bx - 1.2, ty + 2, 1.4, th - 2);
        }

        // Authentic dark vertical staircase slit windows in left & right corner piers
        ctx.fillStyle = 'rgba(24, 14, 8, 0.78)';
        ctx.fillRect(shaftL + 5, ty + 8, 2.5, 16);
        ctx.fillRect(shaftR - 7.5, ty + 8, 2.5, 16);
    }

    // 4b. Stepped Corbelled Overhang & Ornate Clock Chamber (y: 248..362, clkW = 112)
    const clkTop = 248;
    const clkH = 114;
    const clkW = 112;
    const clkL = benX - clkW * 0.5;
    const clkR = benX + clkW * 0.5;

    // Flared Gothic carved corbel table supporting the wider clock room above the shaft
    ctx.fillStyle = '#a46c1f';
    ctx.beginPath();
    ctx.moveTo(shaftL, shaftTop + 10);
    ctx.lineTo(clkL, clkTop + clkH);
    ctx.lineTo(clkR, clkTop + clkH);
    ctx.lineTo(shaftR, shaftTop + 10);
    ctx.closePath();
    ctx.fill();
    for (let cx = clkL + 4; cx < clkR - 4; cx += 7) {
        ctx.fillStyle = 'rgba(54, 24, 6, 0.55)';
        ctx.fillRect(cx, clkTop + clkH, 3.2, 7);
    }

    // Main gilded limestone clock housing with 3D shading
    const clkFaceG = ctx.createLinearGradient(clkL, clkTop, clkR, clkTop);
    clkFaceG.addColorStop(0.0, '#8f5b17');
    clkFaceG.addColorStop(0.16, '#dda13a');
    clkFaceG.addColorStop(0.50, '#eec058');
    clkFaceG.addColorStop(0.84, '#c78a28');
    clkFaceG.addColorStop(1.0, '#6e4210');
    ctx.fillStyle = clkFaceG;
    ctx.fillRect(clkL, clkTop, clkW, clkH);

    // Recessed ornate gilded Gothic spandrel square around the circular clock dial
    ctx.fillStyle = '#2d1c0c';
    ctx.fillRect(benX - 42, clkTop + 12, 84, 84);
    ctx.strokeStyle = '#ffd966';
    ctx.lineWidth = 2.0;
    ctx.strokeRect(benX - 42, clkTop + 12, 84, 84);
    // 4 Corner gilded trefoil spandrel bosses surrounding the dial circle
    ctx.fillStyle = '#f2c85b';
    for (const [sx, sy] of [[benX - 35, clkTop + 19], [benX + 35, clkTop + 19], [benX - 35, clkTop + 89], [benX + 35, clkTop + 89]]) {
        ctx.beginPath(); ctx.arc(sx, sy, 4.2, 0, Math.PI * 2); ctx.fill();
    }

    // Iconic Gilded Latin Inscription Frieze Band right beneath the clock face
    // ("DOMINE SALVAM FAC REGINAM NOSTRAM VICTORIAM PRIMAM")
    ctx.fillStyle = '#22150a';
    ctx.fillRect(clkL + 10, clkTop + clkH - 15, clkW - 20, 10);
    ctx.fillStyle = '#ffd966';
    ctx.fillRect(clkL + 8, clkTop + clkH - 16, clkW - 16, 1.8);
    ctx.fillRect(clkL + 8, clkTop + clkH - 5, clkW - 16, 2.2);
    for (let ix = clkL + 14; ix < clkR - 14; ix += 4) {
        ctx.fillStyle = (ix % 8 === 0) ? '#ffe899' : '#c9932c';
        ctx.fillRect(ix, clkTop + clkH - 12, 2.2, 4.5);
    }

    // Projecting Corner Octagonal Turret Pilasters flanking the clock chamber + Crocketed Pinnacles!
    for (const px of [clkL - 4, clkR - 8]) {
        const pg = ctx.createLinearGradient(px, 0, px + 12, 0);
        pg.addColorStop(0.0, '#ffe088');
        pg.addColorStop(0.45, '#bf8526');
        pg.addColorStop(1.0, '#4f2c0a');
        ctx.fillStyle = pg;
        ctx.fillRect(px, clkTop - 16, 12, clkH + 22);
        // Pointed Gothic corner pinnacle crowning each turret pilaster
        ctx.fillStyle = '#e5b246';
        ctx.beginPath();
        ctx.moveTo(px + 1, clkTop - 16);
        ctx.lineTo(px + 6, clkTop - 44);
        ctx.lineTo(px + 11, clkTop - 16);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fff0b2';
        ctx.beginPath(); ctx.arc(px + 6, clkTop - 45, 1.8, 0, Math.PI * 2); ctx.fill();
    }

    // 4c. Restored Shield Frieze & Illuminated Emerald-Verdigris Gallery Stage (y: 224..248)
    const galY = clkTop - 24;
    // Heraldic Tudor shield cornice directly above clock face
    ctx.fillStyle = '#332214';
    ctx.fillRect(clkL + 6, clkTop - 6, clkW - 12, 8);
    for (let sx = clkL + 12; sx < clkR - 12; sx += 11) {
        ctx.fillStyle = (sx % 22 === 0) ? '#d93848' : '#ffd966';
        ctx.fillRect(sx, clkTop - 5, 6, 5);
    }
    // Glowing emerald-teal & gold Gothic gallery arcade
    const galGrad = ctx.createLinearGradient(0, galY, 0, clkTop - 5);
    galGrad.addColorStop(0.0, '#187d4c');
    galGrad.addColorStop(0.45, '#29ba72');
    galGrad.addColorStop(1.0, '#135736');
    ctx.fillStyle = galGrad;
    ctx.fillRect(clkL + 6, galY, clkW - 12, 18);
    ctx.fillStyle = 'rgba(195, 255, 218, 0.44)';
    ctx.fillRect(clkL + 8, galY + 3, clkW - 16, 5);
    // Fine carved Gothic gallery arcade mullions
    ctx.fillStyle = '#142d1d';
    for (let gx = clkL + 10; gx < clkR - 10; gx += 7.5) {
        ctx.fillRect(gx, galY + 1, 2.4, 17);
    }
    // Gilded upper cornice ledge
    ctx.fillStyle = '#ffe082';
    ctx.fillRect(clkL + 2, galY - 3, clkW - 4, 3.5);

    // 4d. Authentic Open-Work Cast-Iron Belfry Stage (y: 180..224 — Where Big Ben's Bell Hangs!)
    const belfryTop = galY - 44;
    const belfryW = 84;
    const belfryL = benX - belfryW * 0.5;
    ctx.fillStyle = '#201816';
    ctx.fillRect(belfryL, belfryTop, belfryW, 44);
    // Warm golden glow emanating from the floodlit Great Bell chamber inside 6 pointed Gothic belfry arches
    for (let bi = 0; bi < 6; bi++) {
        const ax = belfryL + 7 + bi * 12;
        const ag = ctx.createLinearGradient(0, belfryTop + 6, 0, galY - 4);
        ag.addColorStop(0.0, 'rgba(255, 224, 132, 0.78)');
        ag.addColorStop(0.55, 'rgba(235, 158, 52, 0.62)');
        ag.addColorStop(1.0, 'rgba(110, 62, 18, 0.35)');
        ctx.fillStyle = ag;
        ctx.beginPath();
        ctx.moveTo(ax, galY - 4);
        ctx.lineTo(ax, belfryTop + 12);
        ctx.quadraticCurveTo(ax + 4, belfryTop + 4, ax + 8, belfryTop + 12);
        ctx.lineTo(ax + 8, galY - 4);
        ctx.closePath();
        ctx.fill();
    }
    // 4 Corner stepped Gothic spire pinnacles flanking the belfry roof
    for (const pOff of [-44, -28, 28, 44]) {
        const px = benX + pOff;
        const tall = Math.abs(pOff) > 35;
        ctx.fillStyle = tall ? '#3c3128' : '#2e2620';
        ctx.beginPath();
        ctx.moveTo(px - 3.5, belfryTop + 2);
        ctx.lineTo(px, belfryTop - (tall ? 26 : 18));
        ctx.lineTo(px + 3.5, belfryTop + 2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffd966';
        ctx.fillRect(px - 1, belfryTop - (tall ? 28 : 20), 2, 3);
    }

    // 4e. Iconic Steep Curved Blue-Slate Gothic Roof, Dormers & Ayrton Light Lantern (y: 74..180)
    const spireG = ctx.createLinearGradient(benX - 44, 78, benX + 44, belfryTop);
    spireG.addColorStop(0.0, '#4a5568'); // Moonlit cast-iron blue-slate left slope
    spireG.addColorStop(0.38, '#283142');
    spireG.addColorStop(0.75, '#171c26');
    spireG.addColorStop(1.0, '#0e1118');
    ctx.fillStyle = spireG;
    ctx.beginPath();
    ctx.moveTo(benX, 82);
    ctx.lineTo(benX + 6, 114);
    ctx.lineTo(benX + 12, 134); // Ayrton lantern collar
    ctx.lineTo(benX + 27, 158); // Upper hipped slate tier
    ctx.lineTo(benX + 45, belfryTop + 2);
    ctx.lineTo(benX - 45, belfryTop + 2);
    ctx.lineTo(benX - 27, 158);
    ctx.lineTo(benX - 12, 134);
    ctx.lineTo(benX - 6, 114);
    ctx.closePath();
    ctx.fill();

    // Vertical gilded bronze spire ribs + 2 ornate horizontal gilded crown crestings
    ctx.strokeStyle = 'rgba(255, 218, 122, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(benX, 82); ctx.lineTo(benX, belfryTop + 2);
    ctx.moveTo(benX - 12, 134); ctx.lineTo(benX - 30, belfryTop + 2);
    ctx.moveTo(benX + 12, 134); ctx.lineTo(benX + 30, belfryTop + 2);
    ctx.moveTo(benX - 27, 158); ctx.lineTo(benX + 27, 158);
    ctx.moveTo(benX - 44, belfryTop + 1); ctx.lineTo(benX + 44, belfryTop + 1);
    ctx.stroke();

    // Tiny glowing Gothic roof dormer windows tucked into the lower slate spire
    ctx.fillStyle = 'rgba(255, 224, 148, 0.78)';
    for (const dx of [-18, 0, 18]) {
        ctx.fillRect(benX + dx - 2.2, 165, 4.4, 9);
    }

    // Authentic Glazed Octagonal Ayrton Light Lantern (Parliament-in-Session Beacon, y: 118..134)
    const ayrtonGlow = ctx.createRadialGradient(benX, 125, 2, benX, 125, 20);
    ayrtonGlow.addColorStop(0.0, 'rgba(255, 254, 232, 0.96)');
    ayrtonGlow.addColorStop(0.35, 'rgba(255, 232, 152, 0.48)');
    ayrtonGlow.addColorStop(1.0, 'rgba(255, 210, 90, 0.0)');
    ctx.fillStyle = ayrtonGlow;
    ctx.beginPath(); ctx.arc(benX, 125, 20, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fffde6';
    ctx.fillRect(benX - 5, 118, 10, 14);
    ctx.strokeStyle = '#3b2b14';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(benX - 5, 118, 10, 14);
    ctx.beginPath(); ctx.moveTo(benX, 118); ctx.lineTo(benX, 132); ctx.stroke();

    // Gilded Spire Needle Finial, Orb & Cross crowning Elizabeth Tower
    ctx.strokeStyle = '#ffe082';
    ctx.lineWidth = 2.0;
    ctx.beginPath(); ctx.moveTo(benX, 66); ctx.lineTo(benX, 88); ctx.stroke();
    ctx.fillStyle = '#fff4ba';
    ctx.beginPath(); ctx.arc(benX, 82, 3.0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffe082';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(benX - 4, 71); ctx.lineTo(benX + 4, 71); ctx.stroke();

    // Subtle warm floodlit embankment foliage right at the foot of Big Ben
    const bushG = ctx.createRadialGradient(benX + 10, waterLine - 30, 3, benX + 10, waterLine - 30, 28);
    bushG.addColorStop(0.0, 'rgba(255, 240, 178, 0.78)');
    bushG.addColorStop(0.50, 'rgba(210, 142, 42, 0.42)');
    bushG.addColorStop(1.0, 'rgba(60, 32, 10, 0.0)');
    ctx.fillStyle = bushG;
    ctx.beginPath(); ctx.arc(benX + 10, waterLine - 30, 28, 0, Math.PI * 2); ctx.fill();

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

    // Distant warm illuminated Whitehall / Bridge Street buildings behind Westminster Bridge abutment
    // Connects seamlessly right up to Big Ben's right side (benX + 46 = 850) — ZERO empty gap!
    const whGrad = ctx.createLinearGradient(0, 494, 0, waterLine);
    whGrad.addColorStop(0.0, '#6e4e2c');
    whGrad.addColorStop(0.55, '#463222');
    whGrad.addColorStop(1.0, '#1e1612');
    ctx.fillStyle = whGrad;
    ctx.fillRect(846, 496, 206, waterLine - 496);
    // Classical cornice & warm lit Victorian windows behind bridge abutment
    ctx.fillStyle = '#241b16';
    ctx.fillRect(846, 482, 206, 16);
    ctx.fillStyle = 'rgba(255, 224, 152, 0.58)';
    for (let wx = 860; wx < 1044; wx += 15) {
        ctx.fillRect(wx, 512, 8, 18);
        ctx.fillRect(wx, 540, 8, 18);
        ctx.fillRect(wx, 568, 8, 18);
    }

    // -------------------------------------------------------------------------
    // 6. WESTMINSTER BRIDGE — RICH VICTORIAN CAST-IRON & GRANITE ARCHITECTURE
    //    Starts flush at Big Ben's embankment abutment (x: 836..1600) — ZERO gap!
    // -------------------------------------------------------------------------
    const brX0 = 836, brY0 = 626;
    const brX1 = 1600, brY1 = 524;
    const deckYAt = (x) => brY0 + ((x - brX0) / (brX1 - brX0)) * (brY1 - brY0);

    // 6a. Left Granite Bridge Abutment & Embankment Wall locking flush into Big Ben's base (x: 832..926)
    const abGrad = ctx.createLinearGradient(832, 608, 926, waterLine);
    abGrad.addColorStop(0.0, '#8d7a5e');
    abGrad.addColorStop(0.45, '#594b3b');
    abGrad.addColorStop(1.0, '#1c1816');
    ctx.fillStyle = abGrad;
    ctx.fillRect(832, 616, 94, waterLine - 616);
    // Carved rusticated ashlar stone block courses on abutment wall
    ctx.strokeStyle = 'rgba(20, 16, 14, 0.52)';
    ctx.lineWidth = 1.4;
    for (let sy = 626; sy < waterLine; sy += 12) {
        ctx.beginPath(); ctx.moveTo(832, sy); ctx.lineTo(926, sy); ctx.stroke();
        const stagger = ((sy / 12) % 2) * 10;
        for (let sx = 836 + stagger; sx < 922; sx += 20) {
            ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx, sy + 12); ctx.stroke();
        }
    }

    // 6b. Main Heritage-Green Cast-Iron & Textured Stone Bridge Body
    const brGrad = ctx.createLinearGradient(0, brY1, 0, waterLine);
    brGrad.addColorStop(0.0, '#3e5e4b'); // Authentic Westminster Bridge heritage green
    brGrad.addColorStop(0.32, '#224032');
    brGrad.addColorStop(0.72, '#13241d');
    brGrad.addColorStop(1.0, '#090e0e');
    ctx.fillStyle = brGrad;
    ctx.beginPath();
    ctx.moveTo(brX0, brY0);
    ctx.lineTo(brX1, brY1);
    ctx.lineTo(brX1, waterLine);
    ctx.lineTo(brX0, waterLine);
    ctx.closePath();
    ctx.fill();

    // Fine riveted cast-iron spandrel panel grid & Gothic quatrefoil relief texture across bridge fascia
    ctx.strokeStyle = 'rgba(135, 178, 148, 0.24)';
    ctx.lineWidth = 1.2;
    for (let sx = brX0 + 18; sx < brX1 - 8; sx += 18) {
        const dy = deckYAt(sx);
        ctx.beginPath();
        ctx.moveTo(sx, dy + 8);
        ctx.lineTo(sx, Math.min(waterLine, dy + 56));
        ctx.stroke();
        // Delicate Victorian pierced quatrefoil circle inside spandrel bay
        ctx.beginPath();
        ctx.arc(sx + 9, dy + 22, 4.2, 0, Math.PI * 2);
        ctx.stroke();
    }

    // 6c. 5 Sweeping Perspective Elliptical Bridge Arches + Warm Under-Arch Soffit Uplighting!
    const arches = [
        { cx: 924,  rx: 28, topY: 646 },
        { cx: 1006, rx: 38, topY: 634 },
        { cx: 1118, rx: 56, topY: 616 },
        { cx: 1274, rx: 78, topY: 594 },
        { cx: 1486, rx: 104, topY: 566 }
    ];
    for (let ai = 0; ai < arches.length; ai++) {
        const a = arches[ai];
        const ctrlY = a.topY - (waterLine - a.topY) * 0.44;

        // Deep river shadow under arch opening
        ctx.fillStyle = '#05080e';
        ctx.beginPath();
        ctx.moveTo(a.cx - a.rx, waterLine);
        ctx.quadraticCurveTo(a.cx, ctrlY, a.cx + a.rx, waterLine);
        ctx.closePath();
        ctx.fill();

        // Warm nocturnal emerald/amber soffit uplighting glowing inside each arch ceiling!
        const soffitG = ctx.createRadialGradient(a.cx, a.topY + 14, 4, a.cx, a.topY + 18, a.rx * 0.92);
        soffitG.addColorStop(0.0, 'rgba(110, 224, 168, 0.34)');
        soffitG.addColorStop(0.50, 'rgba(245, 184, 88, 0.16)');
        soffitG.addColorStop(1.0, 'rgba(5, 8, 14, 0.0)');
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(a.cx - a.rx, waterLine);
        ctx.quadraticCurveTo(a.cx, ctrlY, a.cx + a.rx, waterLine);
        ctx.closePath();
        ctx.clip();
        ctx.fillStyle = soffitG;
        ctx.fillRect(a.cx - a.rx, a.topY - 20, a.rx * 2, waterLine - a.topY + 24);
        ctx.restore();

        // Double molded heritage-green & gilded-bronze arch ribs
        ctx.strokeStyle = '#5f7e68';
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.moveTo(a.cx - a.rx, waterLine);
        ctx.quadraticCurveTo(a.cx, ctrlY, a.cx + a.rx, waterLine);
        ctx.stroke();

        ctx.strokeStyle = '#d4b46a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(a.cx - a.rx + 2, waterLine);
        ctx.quadraticCurveTo(a.cx, ctrlY + 3, a.cx + a.rx - 2, waterLine);
        ctx.stroke();
    }

    // 6d. Carved Ashlar Granite River Piers with Cutwater Prows & Gilded Victorian Shields between Arches!
    const pierXs = [888, 960, 1054, 1186, 1368];
    for (let pi = 0; pi < pierXs.length; pi++) {
        const px = pierXs[pi];
        const py = deckYAt(px);
        const pw = 12 + pi * 3.5;

        // Tapered granite pier body with 3D sunlit left bevel & dark shadow right face
        const pg = ctx.createLinearGradient(px - pw * 0.5, 0, px + pw * 0.5, 0);
        pg.addColorStop(0.0, '#9a8e76');
        pg.addColorStop(0.45, '#685f50');
        pg.addColorStop(1.0, '#2a2724');
        ctx.fillStyle = pg;
        ctx.fillRect(px - pw * 0.5, py + 4, pw, waterLine - py - 4);

        // Horizontal ashlar stone mortar joints on pier
        ctx.strokeStyle = 'rgba(18, 16, 14, 0.55)';
        ctx.lineWidth = 1.2;
        for (let sy = py + 14; sy < waterLine; sy += 11) {
            ctx.beginPath(); ctx.moveTo(px - pw * 0.5, sy); ctx.lineTo(px + pw * 0.5, sy); ctx.stroke();
        }

        // Gilded Victorian medallion crest cap near top of each pier
        ctx.fillStyle = '#e5c165';
        ctx.beginPath();
        ctx.arc(px, py + 16, 3.2 + pi * 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#3c2a10';
        ctx.lineWidth = 1;
        ctx.stroke();
    }

    // 6e. Open-Work Victorian Gothic Iron Parapet Balustrade & Molded Gilded Cornice
    ctx.strokeStyle = '#2e4a3b';
    ctx.lineWidth = 11;
    ctx.beginPath(); ctx.moveTo(brX0, brY0 - 6); ctx.lineTo(brX1, brY1 - 6); ctx.stroke();

    // Open-work vertical Gothic parapet pickets along the bridge top
    ctx.strokeStyle = 'rgba(186, 206, 184, 0.45)';
    ctx.lineWidth = 1.4;
    for (let bx = brX0 + 6; bx < brX1; bx += 9) {
        const by = deckYAt(bx);
        ctx.beginPath(); ctx.moveTo(bx, by - 12); ctx.lineTo(bx, by - 1); ctx.stroke();
    }

    // Crisp gilded-limestone deck cornice & upper handrail
    ctx.strokeStyle = '#d4c39a';
    ctx.lineWidth = 4.2;
    ctx.beginPath(); ctx.moveTo(brX0, brY0 + 1); ctx.lineTo(brX1, brY1 + 1); ctx.stroke();
    ctx.strokeStyle = '#8fa38c';
    ctx.lineWidth = 2.0;
    ctx.beginPath(); ctx.moveTo(brX0, brY0 - 12); ctx.lineTo(brX1, brY1 - 12); ctx.stroke();

    // 6f. Ornate Victorian Heritage-Green Lamp Standards + Warm Luminous Globes
    const lampFracs = [0.05, 0.17, 0.31, 0.47, 0.66, 0.87];
    for (const f of lampFracs) {
        const lx = brX0 + (brX1 - brX0) * f;
        const ly = deckYAt(lx) - 10;
        const postH = 24 + f * 34;
        // Cast-iron fluted pedestal & column
        ctx.strokeStyle = '#1b3629';
        ctx.lineWidth = 2.8 + f * 2.2;
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx, ly - postH); ctx.stroke();
        // Gilded cross-arm finial beneath lantern
        ctx.strokeStyle = '#d4b46a';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(lx - (4 + f * 3), ly - postH + 6); ctx.lineTo(lx + (4 + f * 3), ly - postH + 6); ctx.stroke();
        // Warm glowing Victorian globe halo
        const lg = ctx.createRadialGradient(lx, ly - postH, 1.5, lx, ly - postH, 15 + f * 16);
        lg.addColorStop(0.0, 'rgba(255, 254, 232, 0.98)');
        lg.addColorStop(0.35, 'rgba(255, 224, 134, 0.52)');
        lg.addColorStop(1.0, 'rgba(255, 196, 84, 0.0)');
        ctx.fillStyle = lg;
        ctx.beginPath(); ctx.arc(lx, ly - postH, 15 + f * 16, 0, Math.PI * 2); ctx.fill();
    }

    // Subtle warm double-decker bus headlights & red tail-light motion streaks along bridge roadway
    ctx.strokeStyle = 'rgba(255, 62, 72, 0.62)';
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(brX0 + 28, brY0 - 16); ctx.lineTo(brX1 - 60, brY1 - 16); ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 240, 190, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(brX0 + 50, brY0 - 20); ctx.lineTo(brX1 - 110, brY1 - 20); ctx.stroke();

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

    // 1. Ornate Gilded Outer Bezel Ring framing the Elizabeth Tower clock dial
    const bezelG = ctx.createRadialGradient(cx, cy, 224, cx, cy, 254);
    bezelG.addColorStop(0.0, '#5a360d');
    bezelG.addColorStop(0.35, '#e5b848');
    bezelG.addColorStop(0.70, '#fff2b0');
    bezelG.addColorStop(1.0, '#784812');
    ctx.fillStyle = bezelG;
    ctx.beginPath();
    ctx.arc(cx, cy, 252, 0, Math.PI * 2);
    ctx.fill();

    // 2. High-Luminance Opalescent Milk-Glass Illuminated Dial Backdrop (crisp high contrast for hands & numerals!)
    const dialGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 236);
    dialGrad.addColorStop(0.0, '#ffffff');
    dialGrad.addColorStop(0.68, '#fffef4');
    dialGrad.addColorStop(0.88, '#fff5d0');
    dialGrad.addColorStop(1.0, '#eccb74');
    ctx.fillStyle = dialGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 236, 0, Math.PI * 2);
    ctx.fill();

    // 3. Delicate Opalescent Glass Lead-Came Fretwork & Inner Gothic Rosette (kept subtle so hands stay razor-clear!)
    ctx.strokeStyle = 'rgba(28, 52, 92, 0.14)';
    ctx.lineWidth = 1.6;
    for (const r of [56, 98, 134]) {
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    }
    for (let i = 0; i < 24; i++) {
        const ang = (i / 24) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * 34, cy + Math.sin(ang) * 34);
        ctx.lineTo(cx + Math.cos(ang) * 140, cy + Math.sin(ang) * 140);
        ctx.stroke();
    }
    // Delicate Victorian Gothic 12-petal inner rosette ring
    ctx.strokeStyle = 'rgba(24, 58, 112, 0.34)';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 12; i++) {
        const a0 = (i / 12) * Math.PI * 2;
        const a1 = ((i + 0.5) / 12) * Math.PI * 2;
        const a2 = ((i + 1) / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a0) * 134, cy + Math.sin(a0) * 134);
        ctx.quadraticCurveTo(cx + Math.cos(a1) * 108, cy + Math.sin(a1) * 108, cx + Math.cos(a2) * 134, cy + Math.sin(a2) * 134);
        ctx.stroke();
    }

    // 4. Crisp Deep Prussian-Blue & Gilded Concentric Chapter Rings
    ctx.strokeStyle = '#091833';
    ctx.lineWidth = 10.5;
    ctx.beginPath(); ctx.arc(cx, cy, 232, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#e5b848';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(cx, cy, 224, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#091833';
    ctx.lineWidth = 5.5;
    ctx.beginPath(); ctx.arc(cx, cy, 206, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(14, 34, 70, 0.65)';
    ctx.lineWidth = 4.0;
    ctx.beginPath(); ctx.arc(cx, cy, 138, 0, Math.PI * 2); ctx.stroke();

    // 60 Minute Track Squares + Bold 5-Minute Hour Markers
    for (let i = 0; i < 60; i++) {
        const ang = (i / 60) * Math.PI * 2 - Math.PI * 0.5;
        const isHour = (i % 5 === 0);
        const isCardinal = (i % 15 === 0);
        ctx.strokeStyle = '#091833';
        ctx.lineWidth = isCardinal ? 9.5 : (isHour ? 7.0 : 2.6);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * (isHour ? 204 : 208), cy + Math.sin(ang) * (isHour ? 204 : 208));
        ctx.lineTo(cx + Math.cos(ang) * 229, cy + Math.sin(ang) * 229);
        ctx.stroke();
        if (isHour) {
            ctx.fillStyle = isCardinal ? '#ffe078' : '#e5b848';
            ctx.beginPath();
            ctx.arc(cx + Math.cos(ang) * 217, cy + Math.sin(ang) * 217, isCardinal ? 5.2 : 3.8, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // 5. High-Contrast Bold Prussian-Blue Gothic Roman Numerals (instantly legible from distance!)
    const romans = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < 12; i++) {
        const isCardinal = (i % 3 === 0);
        const ang = (i / 12) * Math.PI * 2 - Math.PI * 0.5;
        ctx.save();
        ctx.translate(cx + Math.cos(ang) * 171, cy + Math.sin(ang) * 171);
        ctx.rotate(ang + Math.PI * 0.5);
        ctx.font = isCardinal ? '900 46px Georgia, "Times New Roman", serif' : '900 41px Georgia, "Times New Roman", serif';
        ctx.lineWidth = 4.0;
        ctx.strokeStyle = 'rgba(255, 254, 244, 0.92)';
        ctx.strokeText(romans[i], 0, 0);
        ctx.fillStyle = '#081732';
        ctx.fillText(romans[i], 0, 0);
        ctx.restore();
    }

    // Central gilded rosette medallion
    ctx.fillStyle = '#f0c450';
    ctx.beginPath(); ctx.arc(cx, cy, 20, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#081732';
    ctx.lineWidth = 4.0;
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
}
