// =============================================================================
// TRADITIONAL COSY CHRISTMAS FIREPLACE (FX 29 / SCENE 30) — BUILT FROM SCRATCH
// Warm, Traditional Living-Room Hearth & Crackling Wood Fire Scene:
//   - Pre-baked 1280x720 traditional hearth room illustration (drawn ONCE at
//     init — zero per-frame CanvasTexture uploads!): mahogany wood-paneled room
//     walls, handmade terracotta brick chimney breast, carved oak mantelpiece,
//     lush pine & holly garland with warm fairy lights, 3 knitted Christmas
//     stockings, antique brass mantel clock, twin brass candlesticks with live
//     flickering candle flames, stacked wicker log basket, brass poker set,
//     hearthstones & black wrought-iron fire basket grate.
//   - Tightly-cropped Firebox GLSL Shader (only ~32% screen fillrate = blazing
//     60 FPS even on WebKit/integrated GPUs!): stacked split oak & birch logs,
//     glowing charcoal ember bed, and warm golden-orange crackling flames.
//   - Live flickering warm firelight wash cast across the brick surround & room
//     + 260 GPU vertex-shader rising chimney sparks & embers.
//   - Zero GC allocations in update(), 0 PointLights, 0 shadow maps!
// =============================================================================

import * as THREE from 'three';

const MOOD_PRESETS = {
    cosy_hearth: { tint: 0xff9d42, roomWarmth: 1.0, hue: ['#ff7b1c', '#ffb638', '#d93d08', '#ffe08a'] },
    cabin_amber: { tint: 0xff7b28, roomWarmth: 1.15, hue: ['#ff6210', '#ff9924', '#c22f06', '#ffcf70'] },
    winter_hearth: { tint: 0xffb866, roomWarmth: 0.92, hue: ['#ff9436', '#ffd27a', '#ff5514', '#fff0c2'] }
};

// -----------------------------------------------------------------------------
// Pre-Baked Traditional Fireplace Room & Hearth Surround (Drawn ONCE at init!)
// Transparent opening inside the firebox arch so the live wood fire shines
// naturally from inside the brick hearth behind the wrought-iron dog grate.
// -----------------------------------------------------------------------------
function createTraditionalFireplaceRoomTexture() {
    const w = 1280;
    const h = 720;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');

    // 1. Cozy Dark Mahogany Wood-Paneled Living Room Side Walls
    const wallGrad = ctx.createLinearGradient(0, 0, 0, h);
    wallGrad.addColorStop(0.0, '#140c08');
    wallGrad.addColorStop(0.55, '#24140d');
    wallGrad.addColorStop(1.0, '#120a07');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, w, h);

    // Classic Georgian wainscoted wood panels on left & right walls
    const drawWoodPanels = (x0, pw) => {
        ctx.strokeStyle = 'rgba(72, 38, 22, 0.72)';
        ctx.lineWidth = 4;
        ctx.strokeRect(x0 + 18, 48, pw - 36, 360);
        ctx.strokeRect(x0 + 18, 434, pw - 36, 210);
        ctx.strokeStyle = 'rgba(14, 7, 4, 0.85)';
        ctx.lineWidth = 3;
        ctx.strokeRect(x0 + 26, 56, pw - 52, 344);
        ctx.strokeRect(x0 + 26, 442, pw - 52, 194);
    };
    drawWoodPanels(0, 210);
    drawWoodPanels(w - 210, 210);

    // 2. Traditional Handmade Terracotta & Red-Brown Brick Chimney Breast
    const chimLeft = 210;
    const chimRight = w - 210;
    const chimW = chimRight - chimLeft;
    ctx.fillStyle = '#361a12';
    ctx.fillRect(chimLeft, 0, chimW, h - 86);

    // Subtle mortar background
    ctx.fillStyle = '#251712';
    ctx.fillRect(chimLeft, 0, chimW, h - 86);

    // Individual weathered handmade bricks with realistic colour variation
    const brickH = 28;
    const brickW = 68;
    for (let row = 0; row < Math.ceil((h - 86) / brickH); row++) {
        const y = row * brickH;
        const shift = (row % 2) * (brickW * 0.5);
        for (let x = chimLeft - shift; x < chimRight; x += brickW) {
            const bx = Math.max(chimLeft, x + 2);
            const bw = Math.min(chimRight, x + brickW - 2) - bx;
            if (bw <= 4) continue;
            const seed = Math.sin(row * 17.3 + x * 0.11) * 0.5 + 0.5;
            const seed2 = Math.cos(row * 7.9 - x * 0.07) * 0.5 + 0.5;
            const r = Math.floor(88 + seed * 42 + seed2 * 16);
            const g = Math.floor(38 + seed * 18 + seed2 * 8);
            const b = Math.floor(24 + seed * 10);
            ctx.fillStyle = `rgb(${r},${g},${b})`;
            ctx.fillRect(bx, y + 2, bw, brickH - 4);
            // Subtle warm top brick edge & bottom shadow
            ctx.fillStyle = 'rgba(255, 196, 138, 0.08)';
            ctx.fillRect(bx, y + 2, bw, 3);
            ctx.fillStyle = 'rgba(12, 5, 3, 0.32)';
            ctx.fillRect(bx, y + brickH - 4, bw, 2);
        }
    }

    // Chimney breast side shadows for 3D architectural relief
    const lShad = ctx.createLinearGradient(chimLeft, 0, chimLeft + 34, 0);
    lShad.addColorStop(0, 'rgba(6,3,2,0.72)');
    lShad.addColorStop(1, 'rgba(6,3,2,0)');
    ctx.fillStyle = lShad;
    ctx.fillRect(chimLeft, 0, 34, h - 86);

    const rShad = ctx.createLinearGradient(chimRight - 34, 0, chimRight, 0);
    rShad.addColorStop(0, 'rgba(6,3,2,0)');
    rShad.addColorStop(1, 'rgba(6,3,2,0.72)');
    ctx.fillStyle = rShad;
    ctx.fillRect(chimRight - 34, 0, 34, h - 86);

    // 3. Carved Solid Oak Mantelpiece (y: 185..238) + Corbel Brackets
    const mantelY = 186;
    const mantelH = 52;
    const mantelLeft = 174;
    const mantelW = w - 348;

    // Shadow cast beneath mantel onto brick chimney
    const underShad = ctx.createLinearGradient(0, mantelY + mantelH, 0, mantelY + mantelH + 34);
    underShad.addColorStop(0, 'rgba(8, 3, 2, 0.78)');
    underShad.addColorStop(1, 'rgba(8, 3, 2, 0.0)');
    ctx.fillStyle = underShad;
    ctx.fillRect(mantelLeft + 18, mantelY + mantelH, mantelW - 36, 34);

    // Main carved oak timber beam
    const oakGrad = ctx.createLinearGradient(0, mantelY, 0, mantelY + mantelH);
    oakGrad.addColorStop(0.0, '#6b3f22');
    oakGrad.addColorStop(0.25, '#4f2c16');
    oakGrad.addColorStop(0.75, '#3b1f0f');
    oakGrad.addColorStop(1.0, '#241208');
    ctx.fillStyle = oakGrad;
    ctx.fillRect(mantelLeft, mantelY, mantelW, mantelH);

    // Top mantel crown ledge + beveled trim moldings
    ctx.fillStyle = '#7c4b2a';
    ctx.fillRect(mantelLeft - 14, mantelY - 10, mantelW + 28, 12);
    ctx.fillStyle = 'rgba(255, 210, 152, 0.22)';
    ctx.fillRect(mantelLeft - 14, mantelY - 10, mantelW + 28, 3);
    ctx.fillStyle = '#29140a';
    ctx.fillRect(mantelLeft + 8, mantelY + mantelH - 8, mantelW - 16, 8);

    // Twin Carved Oak Corbel Brackets
    const drawCorbel = (cx) => {
        ctx.fillStyle = '#3d2010';
        ctx.fillRect(cx, mantelY + mantelH, 42, 54);
        ctx.strokeStyle = '#6b3e22';
        ctx.lineWidth = 2;
        ctx.strokeRect(cx + 3, mantelY + mantelH + 3, 36, 48);
    };
    drawCorbel(238);
    drawCorbel(w - 280);

    // 4. Traditional Mantel Decor: Antique Brass Clock + Twin Pillar Candles
    // Antique Walnut & Brass Arch Mantel Clock centered on mantel
    const clkX = w * 0.5;
    const clkY = mantelY - 10;
    ctx.fillStyle = '#2c170b';
    ctx.beginPath();
    ctx.moveTo(clkX - 48, clkY);
    ctx.lineTo(clkX - 42, clkY - 46);
    ctx.quadraticCurveTo(clkX, clkY - 76, clkX + 42, clkY - 46);
    ctx.lineTo(clkX + 48, clkY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#b98838';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Cream clock dial
    ctx.fillStyle = '#f8ecd0';
    ctx.beginPath(); ctx.arc(clkX, clkY - 34, 21, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#9c6e26';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.strokeStyle = '#1a120a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(clkX, clkY - 34); ctx.lineTo(clkX, clkY - 48);
    ctx.moveTo(clkX, clkY - 34); ctx.lineTo(clkX + 10, clkY - 28);
    ctx.stroke();

    // Twin Cream Wax Pillar Candles in Brass Candlesticks (left & right of mantel!)
    const drawCandle = (cx, ch) => {
        // Brass base
        ctx.fillStyle = '#c4933a';
        ctx.fillRect(cx - 18, clkY - 7, 36, 7);
        ctx.fillRect(cx - 10, clkY - 14, 20, 7);
        // Cream wax cylinder
        const waxG = ctx.createLinearGradient(cx - 12, 0, cx + 12, 0);
        waxG.addColorStop(0.0, '#c8b48c');
        waxG.addColorStop(0.4, '#fff6df');
        waxG.addColorStop(1.0, '#a68c64');
        ctx.fillStyle = waxG;
        ctx.fillRect(cx - 12, clkY - 14 - ch, 24, ch);
        // Wick
        ctx.fillStyle = '#1b120c';
        ctx.fillRect(cx - 1, clkY - 19 - ch, 2, 6);
    };
    drawCandle(296, 62);
    drawCandle(338, 42);
    drawCandle(w - 296, 62);
    drawCandle(w - 338, 42);

    // 5. Lush Traditional Evergreen Pine & Holly Garland Draped Along Mantel Edge
    ctx.save();
    for (let x = mantelLeft + 10; x <= mantelLeft + mantelW - 10; x += 9) {
        const sag = Math.sin(((x - mantelLeft) / mantelW) * Math.PI * 3.0) * 10;
        const gy = mantelY + 6 + Math.abs(sag);
        const seed = Math.sin(x * 0.37);
        ctx.strokeStyle = seed > 0 ? '#184a28' : '#1f5e32';
        ctx.lineWidth = 3.2;
        for (let k = -2; k <= 2; k++) {
            const ang = (k * 0.42) + seed * 0.3;
            ctx.beginPath();
            ctx.moveTo(x, gy);
            ctx.lineTo(x + Math.cos(ang) * 16, gy + Math.sin(ang) * 14 + 8);
            ctx.stroke();
        }
        // Crimson holly berries & warm fairy light bulbs tucked into garland
        if (Math.floor(x / 9) % 4 === 0) {
            ctx.fillStyle = '#c8192e';
            ctx.beginPath(); ctx.arc(x - 2, gy + 5, 3.4, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(x + 3, gy + 8, 3.1, 0, Math.PI * 2); ctx.fill();
        }
        if (Math.floor(x / 9) % 5 === 2) {
            ctx.fillStyle = 'rgba(255, 224, 130, 0.38)';
            ctx.beginPath(); ctx.arc(x, gy + 6, 9, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#fff5be';
            ctx.beginPath(); ctx.arc(x, gy + 6, 3.2, 0, Math.PI * 2); ctx.fill();
        }
    }
    ctx.restore();

    // 6. Three Knitted Traditional Christmas Stockings Hanging on Left & Right of Mantel
    const drawStocking = (sx, sy, bodyCol, trimCol) => {
        ctx.save();
        ctx.translate(sx, sy);
        // Brass hook
        ctx.strokeStyle = '#d4a342';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, -4, 5, Math.PI, 0); ctx.stroke();
        // Stocking sock body + foot
        ctx.fillStyle = bodyCol;
        ctx.beginPath();
        ctx.moveTo(-16, 10);
        ctx.lineTo(16, 10);
        ctx.lineTo(18, 72);
        ctx.quadraticCurveTo(22, 92, 34, 98);
        ctx.quadraticCurveTo(42, 114, 24, 118);
        ctx.lineTo(-10, 114);
        ctx.quadraticCurveTo(-24, 106, -18, 84);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.45)';
        ctx.lineWidth = 2;
        ctx.stroke();
        // Nordic knit band stripe
        ctx.fillStyle = trimCol;
        ctx.fillRect(-16, 42, 33, 12);
        // Fluffy cream fleece cuff
        ctx.fillStyle = '#f5ecd8';
        ctx.fillRect(-19, 2, 38, 16);
        ctx.restore();
    };
    drawStocking(318, mantelY + 34, '#9e1928', '#e8c56b');
    drawStocking(398, mantelY + 34, '#185432', '#c82032');
    drawStocking(w - 318, mantelY + 34, '#9e1928', '#f5ecd8');

    // 7. Cut Out Arched Firebox Opening (Transparent so Live Crackling Fire shines behind!)
    const fbLeft = 368;
    const fbRight = w - 368;
    const fbTop = 316;
    const fbBot = h - 86;
    const fbMid = w * 0.5;

    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.moveTo(fbLeft, fbBot);
    ctx.lineTo(fbLeft, fbTop + 56);
    ctx.quadraticCurveTo(fbMid, fbTop - 36, fbRight, fbTop + 56);
    ctx.lineTo(fbRight, fbBot);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Brick arch voussoir surround framing the firebox cutout!
    ctx.save();
    ctx.strokeStyle = '#4e2416';
    ctx.lineWidth = 20;
    ctx.beginPath();
    ctx.moveTo(fbLeft - 6, fbBot);
    ctx.lineTo(fbLeft - 6, fbTop + 56);
    ctx.quadraticCurveTo(fbMid, fbTop - 42, fbRight + 6, fbTop + 56);
    ctx.lineTo(fbRight + 6, fbBot);
    ctx.stroke();

    // Inner soot-darkened chamfer edge around brick arch
    ctx.strokeStyle = '#180c08';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.restore();

    // 8. Flagstone Hearth Slab & Cozy Woven Rug at Bottom Edge
    const slabY = h - 88;
    const slabGrad = ctx.createLinearGradient(0, slabY, 0, h);
    slabGrad.addColorStop(0.0, '#44352c');
    slabGrad.addColorStop(0.32, '#2d221c');
    slabGrad.addColorStop(1.0, '#140e0b');
    ctx.fillStyle = slabGrad;
    ctx.fillRect(140, slabY, w - 280, 56);
    ctx.strokeStyle = 'rgba(255, 198, 128, 0.16)';
    ctx.lineWidth = 2;
    ctx.strokeRect(140, slabY, w - 280, 56);

    // Traditional deep crimson & gold hearth rug along very bottom foreground
    const rugGrad = ctx.createLinearGradient(0, h - 36, 0, h);
    rugGrad.addColorStop(0.0, '#5a161e');
    rugGrad.addColorStop(1.0, '#2a090e');
    ctx.fillStyle = rugGrad;
    ctx.fillRect(220, h - 34, w - 440, 34);
    ctx.strokeStyle = '#c49642';
    ctx.lineWidth = 2;
    ctx.strokeRect(232, h - 28, w - 464, 24);

    // 9. Wicker Log Basket with Split Logs (Left Hearthstone) & Brass Fire Tools (Right)
    // Wicker log basket on left
    const bx = 258, by = slabY - 4;
    ctx.fillStyle = '#4e2f19';
    ctx.beginPath();
    ctx.moveTo(bx - 52, by);
    ctx.lineTo(bx - 62, by - 68);
    ctx.lineTo(bx + 62, by - 68);
    ctx.lineTo(bx + 52, by);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#7c4f2a';
    ctx.lineWidth = 2;
    for (let wy = by - 58; wy < by; wy += 12) {
        ctx.beginPath(); ctx.moveTo(bx - 58, wy); ctx.lineTo(bx + 58, wy); ctx.stroke();
    }
    // Stacked round log ends peeking out of basket
    const logEnds = [[-26, -74, 15], [4, -78, 16], [30, -72, 14], [-10, -90, 14], [18, -88, 13]];
    for (const [lx, ly, lr] of logEnds) {
        ctx.fillStyle = '#3a2010';
        ctx.beginPath(); ctx.arc(bx + lx, by + ly, lr, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#c49862';
        ctx.beginPath(); ctx.arc(bx + lx, by + ly, lr - 3.5, 0, Math.PI * 2); ctx.fill();
    }

    // Brass Fireplace Companion Stand (Right Hearthstone)
    const tx = w - 252, ty = slabY + 4;
    ctx.fillStyle = '#b98938';
    ctx.beginPath(); ctx.ellipse(tx, ty, 30, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(tx - 4, ty - 146, 8, 146);
    ctx.beginPath(); ctx.arc(tx, ty - 150, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#241a12';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(tx - 16, ty - 134); ctx.lineTo(tx - 16, ty - 10);
    ctx.moveTo(tx + 16, ty - 134); ctx.lineTo(tx + 16, ty - 10);
    ctx.stroke();

    // 10. Foreground Wrought-Iron Basket Grate & Twin Iron Fire Dogs (sitting across firebox bottom!)
    const gBarY = fbBot - 16;
    ctx.fillStyle = '#120d0a';
    ctx.fillRect(fbLeft + 18, gBarY, fbRight - fbLeft - 36, 12);
    // 9 forged vertical iron grate bars
    for (let i = 0; i < 9; i++) {
        const gx = fbLeft + 46 + (i / 8) * (fbRight - fbLeft - 92);
        ctx.fillStyle = '#140e0b';
        ctx.fillRect(gx - 5, gBarY - 36, 10, 48);
        ctx.fillStyle = 'rgba(255, 175, 92, 0.25)';
        ctx.fillRect(gx - 4, gBarY - 36, 3, 12);
    }
    // Twin classic iron fire dogs (andirons)
    for (const ax of [fbLeft + 22, fbRight - 22]) {
        ctx.fillStyle = '#15100d';
        ctx.fillRect(ax - 8, fbBot - 92, 16, 94);
        ctx.beginPath(); ctx.arc(ax, fbBot - 96, 13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255, 190, 110, 0.28)';
        ctx.beginPath(); ctx.arc(ax - 3, fbBot - 99, 4, 0, Math.PI * 2); ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
}

// -----------------------------------------------------------------------------
// GLSL Shader 1: Traditional Room Surround with Warm Dynamic Firelight Flicker
// & Twinkling Mantel Fairy Lights (single fast texture tap — ultra-low ALU!)
// -----------------------------------------------------------------------------
const TraditionalRoomShader = {
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform sampler2D tRoom;
        uniform float uTime;
        uniform float uBass;
        uniform float uEnergy;
        uniform float uWarmth;
        varying vec2 vUv;

        void main() {
            vec4 room = texture2D(tRoom, vUv);
            if (room.a < 0.02) discard;

            // Live warm firelight flicker radiating outward from firebox center (0.5, 0.30)
            vec2 d = (vUv - vec2(0.50, 0.30)) * vec2(1.45, 1.05);
            float r2 = dot(d, d);
            float fireReach = 1.0 / (1.0 + r2 * 4.5 + r2 * r2 * 4.0);
            float flicker = 0.88 + 0.08 * sin(uTime * 6.8) + 0.05 * cos(uTime * 11.4 + vUv.x * 4.0) + uBass * 0.24 + uEnergy * 0.14;

            vec3 warmGlow = vec3(1.0, 0.54, 0.16) * fireReach * flicker * uWarmth;
            vec3 lit = room.rgb * (0.76 + warmGlow * 1.15) + warmGlow * 0.10;

            // Subtle warm halo around left & right mantel candlesticks
            vec2 cL = (vUv - vec2(0.246, 0.855)) * vec2(9.0, 5.5);
            vec2 cR = (vUv - vec2(0.754, 0.855)) * vec2(9.0, 5.5);
            float cGlow = 1.0 / (1.0 + dot(cL, cL) * 2.5) + 1.0 / (1.0 + dot(cR, cR) * 2.5);
            lit += vec3(1.0, 0.72, 0.28) * cGlow * (0.28 + 0.06 * sin(uTime * 9.5));

            gl_FragColor = vec4(lit, room.a);
        }
    `
};

// -----------------------------------------------------------------------------
// GLSL Shader 2: Tightly-Cropped Traditional Herringbone Firebox + Split Oak
// Logs + Glowing Wood Coals + Realistic Crackling Flames (~32% screen fillrate!)
// -----------------------------------------------------------------------------
const TraditionalFireboxShader = {
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform float uTime;
        uniform float uEnergy;
        uniform float uBass;
        uniform float uTransient;
        varying vec2 vUv;

        float sdSeg(vec2 p, vec2 a, vec2 b, float r) {
            vec2 pa = p - a, ba = b - a;
            float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
            return length(pa - ba * h) - r;
        }

        float fireTurb(vec2 p, float t) {
            float w = sin(p.x * 8.5 + sin(p.y * 5.2 - t * 4.2) * 1.1 + t * 1.6) * 0.42;
            w += cos(p.x * 15.0 - p.y * 7.5 + t * 6.4) * 0.25;
            w += sin(p.x * 26.0 + p.y * 12.0 - t * 9.0) * 0.14;
            return w;
        }

        vec3 fireGradient(float h) {
            h = clamp(h, 0.0, 1.0);
            vec3 c0 = vec3(0.32, 0.03, 0.005);
            vec3 c1 = vec3(0.88, 0.20, 0.015);
            vec3 c2 = vec3(1.00, 0.56, 0.06);
            vec3 c3 = vec3(1.00, 0.88, 0.42);
            if (h < 0.34) return mix(c0, c1, h / 0.34);
            if (h < 0.76) return mix(c1, c2, (h - 0.34) / 0.42);
            return mix(c2, c3, (h - 0.76) / 0.24);
        }

        void main() {
            // 1. Soot-darkened herringbone firebrick back wall inside firebox
            float brickX = fract(vUv.x * 9.0 + floor(vUv.y * 10.0) * 0.5);
            float brickY = fract(vUv.y * 10.0);
            float mortar = step(0.06, brickX) * step(0.10, brickY);
            float wallHeat = 1.0 / (1.0 + dot((vUv - vec2(0.5, 0.26)) * vec2(1.4, 1.2), (vUv - vec2(0.5, 0.26)) * vec2(1.4, 1.2)) * 5.0);
            float flick = 0.88 + 0.12 * sin(uTime * 8.2 + vUv.y * 5.0) + uBass * 0.28;
            vec3 col = mix(vec3(0.04, 0.02, 0.015), vec3(0.22, 0.09, 0.045), mortar * (0.45 + wallHeat * 0.85));
            col += vec3(0.95, 0.36, 0.06) * wallHeat * flick * 0.42;

            // 2. Glowing red-orange wood charcoal ember bed along firebox floor
            vec2 p = vec2((vUv.x - 0.5) * 1.4, vUv.y);
            float coalEnv = clamp(1.0 - (p.x * p.x / 0.32 + pow((p.y - 0.10) / 0.11, 2.0)), 0.0, 1.0);
            float lumps = 0.55 + 0.45 * sin(p.x * 48.0) * cos(p.y * 62.0 - uTime * 1.5);
            float coalGlow = coalEnv * (0.72 + lumps * 0.42 + uBass * 0.38);
            col = mix(col, fireGradient(0.22 + coalGlow * 0.58) * 1.15, clamp(coalGlow, 0.0, 1.0));

            // 3. Layered Organic Wood Flames (Left, Main Center Spire, Right)
            float t = uTime * (1.05 + uEnergy * 0.42);
            float reach = 0.72 + uEnergy * 0.18 + uBass * 0.12;
            float yn = clamp((p.y - 0.10) / reach, 0.0, 1.0);
            float taper = mix(0.46, 0.05, pow(yn, 0.76));
            float sway = sin(uTime * 3.1 + p.y * 6.0) * 0.05 * yn;
            float turb = fireTurb(vec2(p.x + sway, p.y), t);

            float fC = 1.0 - smoothstep(0.0, taper * 0.92, abs(p.x + sway + turb * 0.12 * yn));
            float fL = 1.0 - smoothstep(0.0, taper * 0.68, abs(p.x + 0.22 + sway * 0.8 + turb * 0.10));
            float fR = 1.0 - smoothstep(0.0, taper * 0.70, abs(p.x - 0.21 + sway * 1.1 - turb * 0.09));
            float envC = smoothstep(0.0, 0.10, yn) * (1.0 - smoothstep(0.32, 1.0, yn + turb * 0.24));
            float envS = smoothstep(0.0, 0.10, yn) * (1.0 - smoothstep(0.25, 0.86, yn + turb * 0.24));

            float field = max(fC * envC, max(fL * envS * 0.86, fR * envS * 0.88));
            float flameMask = smoothstep(0.14, 0.36, field);
            float heat = clamp(field * (1.16 + uEnergy * 0.24) - yn * 0.18 + (1.0 - abs(p.x) * 1.3) * 0.16, 0.0, 1.0);
            col = mix(col, fireGradient(heat) * (1.12 + uTransient * 0.22), flameMask * 0.95);

            // 4. Stacked Split Oak & Birch Firewood Logs with Glowing Bark Cracks
            float l1 = sdSeg(p, vec2(-0.44, 0.18), vec2(0.08, 0.36), 0.058);
            float l2 = sdSeg(p, vec2(0.44, 0.19), vec2(-0.04, 0.42), 0.054);
            float l3 = sdSeg(p, vec2(-0.34, 0.13), vec2(0.36, 0.15), 0.052);
            float logD = min(min(l1, l2), l3);
            if (logD < 0.008) {
                float mask = smoothstep(0.008, -0.012, logD);
                float bark = sin(p.x * 78.0 + p.y * 42.0);
                float crack = smoothstep(0.78, 0.98, bark) * smoothstep(0.42, 0.12, p.y);
                float rim = smoothstep(-0.025, 0.004, logD);
                vec3 wood = mix(vec3(0.09, 0.045, 0.028), fireGradient(0.36 + rim * 0.32), rim * 0.56 + crack * (0.75 + uBass * 0.4));
                col = mix(col, wood, mask * 0.96);
            }

            // 5. Subtle Front Licking Flame Tongues curling naturally around lower logs (keeps logs crisp!)
            float frontFlame = smoothstep(0.44, 0.74, field) * smoothstep(0.40, 0.18, p.y) * smoothstep(0.08, 0.16, p.y);
            col = mix(col, fireGradient(min(0.92, heat + 0.08)) * 1.02, frontFlame * 0.62);

            gl_FragColor = vec4(col, 1.0);
        }
    `
};

// -----------------------------------------------------------------------------
// GLSL Shader 3: 260 GPU Vertex-Shader Rising Fireplace Sparks & Cinders
// -----------------------------------------------------------------------------
const FireplaceSparksShader = {
    vertexShader: `
        attribute float aSeed;
        attribute float aSpeed;
        uniform float uTime;
        uniform float uEnergy;
        varying float vAlpha;

        void main() {
            float life = fract(aSeed + uTime * aSpeed * (0.20 + uEnergy * 0.25));
            float x = (fract(aSeed * 19.3) - 0.5) * 6.8 + sin(uTime * (2.4 + aSpeed * 2.2) + aSeed * 62.8) * (0.4 + life * 0.8);
            float y = mix(-3.6, 1.1, life);
            float z = -0.2 + fract(aSeed * 13.7) * 0.4;

            vec4 mvPos = modelViewMatrix * vec4(x, y, z, 1.0);
            gl_Position = projectionMatrix * mvPos;
            gl_PointSize = clamp((4.5 + fract(aSeed * 29.1) * 7.5) * (1.0 - life * 0.5) * (14.0 / max(2.0, -mvPos.z)), 1.5, 16.0);
            float tw = 0.55 + 0.45 * sin(uTime * 16.0 + aSeed * 90.0);
            vAlpha = smoothstep(0.0, 0.10, life) * (1.0 - smoothstep(0.55, 1.0, life)) * tw;
        }
    `,
    fragmentShader: `
        varying float vAlpha;
        void main() {
            if (vAlpha < 0.01) discard;
            vec2 p = gl_PointCoord - 0.5;
            float d2 = dot(p, p);
            if (d2 > 0.25) discard;
            float g = 1.0 / (1.0 + d2 * 30.0 + d2 * d2 * 240.0);
            gl_FragColor = vec4(vec3(1.0, 0.72, 0.24) * 1.45, g * vAlpha);
        }
    `
};

// Tiny flickering candle flame sprite texture (baked once at init)
function createCandleFlameTexture() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 96;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 62, 2, 32, 54, 30);
    g.addColorStop(0.0, 'rgba(255, 255, 235, 1.0)');
    g.addColorStop(0.35, 'rgba(255, 200, 68, 0.92)');
    g.addColorStop(0.75, 'rgba(255, 110, 18, 0.35)');
    g.addColorStop(1.0, 'rgba(255, 80, 0, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(32, 8);
    ctx.quadraticCurveTo(54, 52, 32, 86);
    ctx.quadraticCurveTo(10, 52, 32, 8);
    ctx.closePath();
    ctx.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
}

export function createThermalFireplaceScene(rootGroup, { camera } = {}) {
    const config = {
        palette: 'cosy_hearth',
        thermalSensitivity: 1.05,
        showThermalHud: false,
        showIsotherms: false,
        emberDensity: 1.0
    };

    const roomTex = createTraditionalFireplaceRoomTexture();
    const candleTex = createCandleFlameTexture();

    // 1. Tightly-Cropped Firebox Shader Quad (behind the brick hearth cutout — only ~32% screen area!)
    const fireboxMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uEnergy: { value: 0.28 },
            uBass: { value: 0 },
            uTransient: { value: 0 }
        },
        vertexShader: TraditionalFireboxShader.vertexShader,
        fragmentShader: TraditionalFireboxShader.fragmentShader,
        depthWrite: false
    });
    const fireboxMesh = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 8.2), fireboxMat);
    fireboxMesh.position.set(0, -1.65, -0.8);
    rootGroup.add(fireboxMesh);

    // 2. Traditional Cosy Room & Brick Hearth Surround (in front of firebox with transparent hearth cutout!)
    const roomMat = new THREE.ShaderMaterial({
        uniforms: {
            tRoom: { value: roomTex },
            uTime: { value: 0 },
            uBass: { value: 0 },
            uEnergy: { value: 0.28 },
            uWarmth: { value: 1.0 }
        },
        vertexShader: TraditionalRoomShader.vertexShader,
        fragmentShader: TraditionalRoomShader.fragmentShader,
        transparent: true,
        depthWrite: false
    });
    const roomMesh = new THREE.Mesh(new THREE.PlaneGeometry(24, 13.5), roomMat);
    roomMesh.position.z = 0.0;
    rootGroup.add(roomMesh);

    // 3. 4 Live Flickering Mantel Pillar Candle Flames (tiny additive sprites)
    const candlePositions = [
        [-6.45, 4.92],
        [-5.65, 4.54],
        [6.45, 4.92],
        [5.65, 4.54]
    ];
    const candleFlames = [];
    const candleMat = new THREE.SpriteMaterial({
        map: candleTex,
        transparent: true,
        opacity: 0.94,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    for (let i = 0; i < candlePositions.length; i++) {
        const sp = new THREE.Sprite(candleMat);
        sp.position.set(candlePositions[i][0], candlePositions[i][1], 0.25);
        sp.scale.set(0.52, 0.82, 1);
        rootGroup.add(sp);
        candleFlames.push(sp);
    }

    // 4. 260 GPU Vertex-Shader Rising Fireplace Sparks
    const SPARK_COUNT = 260;
    const sparkGeo = new THREE.BufferGeometry();
    const sparkPos = new Float32Array(SPARK_COUNT * 3);
    const sparkSeeds = new Float32Array(SPARK_COUNT);
    const sparkSpeeds = new Float32Array(SPARK_COUNT);
    for (let i = 0; i < SPARK_COUNT; i++) {
        sparkSeeds[i] = Math.random();
        sparkSpeeds[i] = 0.55 + Math.random() * 1.1;
    }
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    sparkGeo.setAttribute('aSeed', new THREE.BufferAttribute(sparkSeeds, 1));
    sparkGeo.setAttribute('aSpeed', new THREE.BufferAttribute(sparkSpeeds, 1));

    const sparkMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uEnergy: { value: 0.28 }
        },
        vertexShader: FireplaceSparksShader.vertexShader,
        fragmentShader: FireplaceSparksShader.fragmentShader,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
    });
    const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
    rootGroup.add(sparkPoints);

    let smoothEnergy = 0.28;
    let smoothBass = 0.0;
    let transientEnv = 0.0;

    function fitRoom() {
        if (!camera) return;
        const dist = Math.abs(camera.position.z - roomMesh.position.z);
        const vFov = THREE.MathUtils.degToRad(camera.fov || 60);
        const h = 2 * Math.tan(vFov * 0.5) * dist * 1.02;
        const w = h * (camera.aspect || 1.77);
        // Full-bleed edge-to-edge cover on both 16:9 and 2:1 ultrawide viewports!
        const scaleX = Math.max(w / 24, h / 13.5) * 1.22;
        const scaleY = Math.max(h / 13.5, scaleX * 0.94);
        roomMesh.scale.set(scaleX, scaleY, 1);
        fireboxMesh.scale.set(scaleX, scaleY, 1);
        fireboxMesh.position.y = -1.65 * scaleY;
        for (let i = 0; i < candleFlames.length; i++) {
            candleFlames[i].position.set(candlePositions[i][0] * scaleX, candlePositions[i][1] * scaleY, 0.25);
        }
    }

    function updateConfig(cfg = {}) {
        Object.assign(config, cfg);
        const mood = MOOD_PRESETS[config.palette] || MOOD_PRESETS.cosy_hearth;
        roomMat.uniforms.uWarmth.value = mood.roomWarmth;
    }

    function update(delta, elapsedTime, audio = {}, currentBPM = 126) {
        const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
        const bpm = Math.max(60, Math.min(200, currentBPM || 126));
        const sens = config.thermalSensitivity || 1.05;

        const rawBass = audio.bassImpact || audio.smoothedBass || 0;
        const rawOverall = audio.overall || 0;
        const hasAudio = (rawBass + rawOverall) > 0.04;
        const beatPhase = (elapsedTime * (bpm / 60)) % 1.0;
        const gentleCrackle = 0.26 + 0.12 * Math.sin(elapsedTime * 3.0) + Math.pow(Math.max(0, 1.0 - beatPhase * 3.5), 2.0) * 0.18;

        const targetEnergy = hasAudio ? Math.min(1.4, (rawOverall * 0.72 + rawBass * 0.62) * sens) : gentleCrackle;
        const targetBass = hasAudio ? Math.min(1.3, rawBass * sens) : (gentleCrackle * 0.5);
        smoothEnergy = THREE.MathUtils.lerp(smoothEnergy, targetEnergy, Math.min(1, dt * 8.0));
        smoothBass = THREE.MathUtils.lerp(smoothBass, targetBass, Math.min(1, dt * 11.0));
        if (audio.isOnset || (audio.transientImpulse || 0) > 0.5) {
            transientEnv = Math.min(1.0, Math.max(transientEnv, (audio.transientImpulse || 0.55) * sens));
        }
        transientEnv = Math.max(0, transientEnv - dt * 3.2);

        fireboxMat.uniforms.uTime.value = elapsedTime;
        fireboxMat.uniforms.uEnergy.value = smoothEnergy;
        fireboxMat.uniforms.uBass.value = smoothBass;
        fireboxMat.uniforms.uTransient.value = transientEnv;

        roomMat.uniforms.uTime.value = elapsedTime;
        roomMat.uniforms.uEnergy.value = smoothEnergy;
        roomMat.uniforms.uBass.value = smoothBass;

        sparkMat.uniforms.uTime.value = elapsedTime;
        sparkMat.uniforms.uEnergy.value = smoothEnergy;

        // Subtle living flicker on mantel pillar candle flames
        for (let i = 0; i < candleFlames.length; i++) {
            const fl = 0.90 + 0.14 * Math.sin(elapsedTime * (9.0 + i * 2.1) + i * 1.7);
            candleFlames[i].scale.set(0.48 * fl, 0.80 * (0.94 + 0.12 * Math.cos(elapsedTime * 12.0 + i)), 1);
        }
    }

    function getHueColor(time, bpm = 126) {
        const mood = MOOD_PRESETS[config.palette] || MOOD_PRESETS.cosy_hearth;
        const step = Math.floor((time * (bpm / 60)) % mood.hue.length);
        return mood.hue[step];
    }

    fitRoom();
    updateConfig(config);

    return {
        update,
        onResize: fitRoom,
        updateConfig,
        getConfig: () => ({ ...config }),
        getHueColor
    };
}
