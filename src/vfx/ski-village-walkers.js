// =============================================================================
// LA FOLIE DOUCE — FOREGROUND PATH VENUE WALKERS (src/vfx/ski-village-walkers.js)
// Renders animated Alpine skiers & snowboarders walking randomly IN (from the
// front edge of the screen down the glistening snow path into the club) and
// OUT (emerging from the club, striding toward the camera off the bottom edge)!
//   - 1 single GPU draw call (640x384 CanvasTexture throttled @ 64ms -> locked 60 FPS!)
//   - True 3D perspective scaling (huge 2.0x foreground -> 0.44x at venue entrance)
//   - Realistic alternating 2-leg walking stride, swinging arms, backpacks, slung
//     skis/snowboards, back view walking IN & front view with goggles walking OUT!
// =============================================================================

import * as THREE from 'three';

const WALKER_OUTFITS = [
    { jacket: '#e0243c', dark: '#801422', accent: '#ffffff', pants: '#171d2b', hat: '#141a28', fur: '#eee2ce', goggle: '#00eeff' },
    { jacket: '#00b4e6', dark: '#006280', accent: '#ffe066', pants: '#141a26', hat: '#ffffff', fur: '#dceaf6', goggle: '#ff9e24' },
    { jacket: '#f2b824', dark: '#8c660e', accent: '#1a2030', pants: '#181e2c', hat: '#e0243c', fur: '#f4e9d6', goggle: '#ff2e92' },
    { jacket: '#ee2b86', dark: '#841448', accent: '#ffe478', pants: '#191826', hat: '#00d8ff', fur: '#f6e2ec', goggle: '#ffe052' },
    { jacket: '#16b874', dark: '#0a643e', accent: '#ffffff', pants: '#151c26', hat: '#ffd448', fur: '#dcece4', goggle: '#00eeff' },
    { jacket: '#eef4fc', dark: '#9ab0ca', accent: '#d91e36', pants: '#1e283c', hat: '#e0243c', fur: '#ffffff', goggle: '#ff9e24' },
    { jacket: '#f05a1e', dark: '#882e0b', accent: '#fff4e0', pants: '#1b1d28', hat: '#22304a', fur: '#e8d8c4', goggle: '#64ffda' },
    { jacket: '#8a2be2', dark: '#4a157c', accent: '#00f0ff', pants: '#141724', hat: '#ff3b88', fur: '#e8e0f5', goggle: '#ffe052' }
];

const SKINS = ['#f3ccb0', '#e6b898', '#d4a07e', '#f7d8c0', '#c48c68'];

function drawWalkerLimb(ctx, x0, y0, mx, my, x1, y1, wUp, wLo, col, darkCol) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = darkCol;
    ctx.lineWidth = wUp + 1.4;
    ctx.beginPath();
    ctx.moveTo(x0 + 1, y0 + 1); ctx.lineTo(mx + 1, my + 1);
    ctx.stroke();
    ctx.lineWidth = wLo + 1.2;
    ctx.beginPath();
    ctx.moveTo(mx + 1, my + 1); ctx.lineTo(x1 + 1, y1 + 1);
    ctx.stroke();

    ctx.strokeStyle = col;
    ctx.lineWidth = wUp;
    ctx.beginPath();
    ctx.moveTo(x0, y0); ctx.lineTo(mx, my);
    ctx.stroke();
    ctx.lineWidth = wLo;
    ctx.beginPath();
    ctx.moveTo(mx, my); ctx.lineTo(x1, y1);
    ctx.stroke();
}

function drawPerspectiveWalker(ctx, w, elapsedTime, beatPhase = 0, liveKick = 0.35) {
    // depthFrac: 0.0 = right at the La Folie Douce venue entrance, 1.0 = huge right at front edge of screen!
    const depthFrac = w.dir === 'in' ? (1.0 - w.progress) : w.progress;
    // Perspective quadratic easing so walkers move faster & grow naturally closer to the camera!
    const persp = depthFrac * depthFrac * 0.65 + depthFrac * 0.35;

    // Snow path runs from venue entrance (x ~ 255..335, y = 166) out to front screen edge (x ~ 130..510, y = 408)
    // Tipsy après-ski revelers weave & stagger dramatically side-to-side down the snowy path!
    const staggerWeave = w.isTipsy
        ? (Math.sin(elapsedTime * 2.6 + w.seed) * (20 + persp * 26) + Math.sin(elapsedTime * 5.7 + w.seed) * (6 + persp * 8))
        : Math.sin(w.progress * Math.PI * 2.5 + w.seed) * (8 + persp * 12);
    const cx = w.venueX + (w.frontX - w.venueX) * persp + staggerWeave;
    const cy = 164 + persp * 244;
    const scale = 0.42 + persp * 1.52;

    // Smooth entry/exit fade right at the venue doorway & front camera boundary
    const fadeIn = Math.min(1.0, w.progress * 7.0);
    const fadeOut = Math.min(1.0, (1.0 - w.progress) * 6.5);
    const alpha = Math.max(0.0, Math.min(1.0, fadeIn * fadeOut));
    if (alpha < 0.02) return;

    const out = WALKER_OUTFITS[w.outfitIdx % WALKER_OUTFITS.length];
    const skin = SKINS[w.outfitIdx % SKINS.length];
    const isWalkingIn = (w.dir === 'in'); // Walking IN = seen from BEHIND! Walking OUT = seen from FRONT!

    // Realistic rhythmic walking gait cycle locked to smooth Dance Speed beat phase!
    const bpmRad = beatPhase * Math.PI;
    const beatHop = Math.pow(Math.abs(Math.sin(bpmRad + w.seed)), 1.8) * (1.8 + liveKick * 3.0);
    const walkPhase = elapsedTime * w.strideFreq + w.seed;
    const stumbleLurch = w.isTipsy ? Math.sin(elapsedTime * 2.8 + w.seed) : 0.0;
    const stride = Math.sin(walkPhase) + (w.isTipsy ? Math.sin(walkPhase * 1.7) * 0.45 : 0.0);
    const liftL = Math.max(0, stride) * (w.isTipsy ? 8.5 : 6.8);
    const liftR = Math.max(0, -stride) * (w.isTipsy ? 8.5 : 6.8);
    const bodyBob = Math.abs(Math.cos(walkPhase)) * (w.isTipsy ? 5.8 : 3.2) + beatHop;
    const swayX = (w.isTipsy ? (stumbleLurch * 7.5 + Math.sin(walkPhase) * 3.5) : (Math.sin(walkPhase) * 2.4))
        + Math.sin(bpmRad * 0.5 + w.seed) * (1.8 + liveKick * 2.6);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    // 1. Soft grounded snow shadow under walking ski boots
    ctx.fillStyle = 'rgba(10, 18, 34, 0.44)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 16, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const hipX = swayX;
    const hipY = -31 - bodyBob;

    // Left & right walking legs (striding forward/backward cleanly!)
    const footLX = -6.8 + stride * 1.8;
    const footLY = -liftL + stride * 2.5;
    const footRX = 6.8 - stride * 1.8;
    const footRY = -liftR - stride * 2.5;

    const kneeLX = (hipX - 5.5 + footLX) * 0.5 - 1.5;
    const kneeLY = (hipY + footLY) * 0.5 + 1.0 - liftL * 0.35;
    const kneeRX = (hipX + 5.5 + footRX) * 0.5 + 1.5;
    const kneeRY = (hipY + footRY) * 0.5 + 1.0 - liftR * 0.35;

    // 2. Articulated Snow-Pant Legs + Chunky Ski Boots
    drawWalkerLimb(ctx, hipX - 5, hipY, kneeLX, kneeLY, footLX, footLY - 4, 7.6, 6.4, out.pants, '#0a0e16');
    drawWalkerLimb(ctx, hipX + 5, hipY, kneeRX, kneeRY, footRX, footRY - 4, 7.6, 6.4, out.pants, '#0a0e16');

    ctx.fillStyle = '#0e131e';
    ctx.beginPath();
    ctx.roundRect(footLX - 5.2, footLY - 6.8, 10.2, 7.2, 2.4);
    ctx.roundRect(footRX - 4.8, footRY - 6.8, 10.2, 7.2, 2.4);
    ctx.fill();
    ctx.fillStyle = out.accent;
    ctx.fillRect(footLX - 3.6, footLY - 4.5, 6.8, 1.5);
    ctx.fillRect(footRX - 3.2, footRY - 4.5, 6.8, 1.5);

    // 3. Upper Body Torso & Swinging Walking Arms (drunken lurching tilt & flailing balance arm if tipsy!)
    ctx.save();
    ctx.translate(hipX, hipY);
    ctx.rotate(w.isTipsy ? (stumbleLurch * 0.34 + Math.sin(elapsedTime * 6.2 + w.seed) * 0.08) : (swayX * 0.022));

    const shY = -25;
    const armSwingL = -stride * 7.5;
    const armSwingR = stride * 7.5;
    const elbLX = w.isTipsy ? (-18.5 - stumbleLurch * 4.0) : -14.5;
    const elbLY = w.isTipsy ? (-22 + armSwingL * 0.6) : (-12 + armSwingL * 0.55);
    const handLX = w.isTipsy ? (-22.5 - stumbleLurch * 5.0) : -13.5;
    const handLY = w.isTipsy ? (-16 + armSwingL) : (1 + armSwingL);

    const elbRX = 14.5;
    const elbRY = w.carryProp === 'drink' ? -16 : (-12 + armSwingR * 0.55);
    const handRX = w.carryProp === 'drink' ? 12.5 : 13.5;
    const handRY = w.carryProp === 'drink' ? -24 : (1 + armSwingR);

    // When walking IN (back view), draw swinging arms slightly behind torso first!
    if (isWalkingIn) {
        drawWalkerLimb(ctx, -11, shY + 3, elbLX, elbLY, handLX, handLY, 6.0, 5.0, out.jacket, out.dark);
        drawWalkerLimb(ctx, 11, shY + 3, elbRX, elbRY, handRX, handRY, 6.0, 5.0, out.jacket, out.dark);
    }

    // Quilted Alpine Ski Jacket Torso
    ctx.fillStyle = out.jacket;
    ctx.beginPath();
    ctx.moveTo(-12.2, shY + 1);
    ctx.quadraticCurveTo(0, shY - 3, 12.2, shY + 1);
    ctx.lineTo(10.4, 2);
    ctx.quadraticCurveTo(0, 5, -10.4, 2);
    ctx.closePath();
    ctx.fill();

    // Retro shoulder yoke stripe
    ctx.fillStyle = out.accent;
    ctx.fillRect(-11.4, shY + 2.5, 22.8, 4.8);

    // Quilted down baffle seams
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.lineWidth = 1.1;
    for (let qy = shY + 11; qy < 0; qy += 5.5) {
        ctx.beginPath();
        ctx.moveTo(-10, qy); ctx.lineTo(10, qy);
        ctx.stroke();
    }

    if (isWalkingIn) {
        // BACK VIEW (Walking IN toward La Folie Douce!):
        // Diagonal skis slung over shoulder OR snowboard tucked on backpack!
        if (w.carryProp === 'skis') {
            ctx.strokeStyle = '#1b2638';
            ctx.lineWidth = 4.2;
            ctx.beginPath();
            ctx.moveTo(-12, shY - 22); ctx.lineTo(14, 14);
            ctx.stroke();
            ctx.strokeStyle = out.accent;
            ctx.lineWidth = 2.0;
            ctx.beginPath();
            ctx.moveTo(-11, shY - 20); ctx.lineTo(13, 12);
            ctx.stroke();
        } else if (w.carryProp === 'board') {
            ctx.save();
            ctx.rotate(-0.32);
            ctx.fillStyle = out.goggle;
            ctx.beginPath();
            ctx.roundRect(-5, shY - 14, 10, 44, 5);
            ctx.fill();
            ctx.restore();
        }
        // Alpine Ski Daypack on Back + Draped Parka Hood!
        ctx.fillStyle = '#151c2c';
        ctx.beginPath();
        ctx.roundRect(-7.2, shY + 6.5, 14.4, 17, 3.8);
        ctx.fill();
        ctx.strokeStyle = out.accent;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-5, shY + 12.5); ctx.lineTo(5, shY + 12.5);
        ctx.stroke();
        ctx.fillStyle = out.dark;
        ctx.beginPath();
        ctx.ellipse(0, shY + 4.5, 8.6, 5.2, 0, 0, Math.PI);
        ctx.fill();
    } else {
        // FRONT VIEW (Walking OUT toward front of screen!):
        // Central storm zipper + swinging arms in front!
        ctx.strokeStyle = 'rgba(18, 22, 32, 0.6)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, shY + 1); ctx.lineTo(0, 3);
        ctx.stroke();

        // Cozy winter scarf around neck
        ctx.strokeStyle = out.accent;
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.moveTo(-7, shY + 1); ctx.quadraticCurveTo(0, shY + 5, 7, shY + 1);
        ctx.stroke();

        // Swinging walking arms drawn in front
        drawWalkerLimb(ctx, -11, shY + 3, elbLX, elbLY, handLX, handLY, 6.0, 5.0, out.jacket, out.dark);
        drawWalkerLimb(ctx, 11, shY + 3, elbRX, elbRY, handRX, handRY, 6.0, 5.0, out.jacket, out.dark);

        // Gloves
        ctx.fillStyle = '#151c2a';
        ctx.beginPath();
        ctx.ellipse(handLX, handLY, 3.2, 3.6, 0, 0, Math.PI * 2);
        ctx.ellipse(handRX, handRY, 3.2, 3.6, 0, 0, Math.PI * 2);
        ctx.fill();

        // Warm après-ski drink or skis carried out!
        if (w.carryProp === 'drink') {
            ctx.fillStyle = '#f8b220';
            ctx.fillRect(handRX - 3.5, handRY - 13, 7, 12);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(handRX - 4, handRY - 16, 8, 3.5);
        } else if (w.carryProp === 'skis') {
            ctx.strokeStyle = '#1d2b40';
            ctx.lineWidth = 4.0;
            ctx.beginPath();
            ctx.moveTo(handLX - 4, handLY - 28); ctx.lineTo(handLX + 6, handLY + 16);
            ctx.stroke();
        }
    }

    // 4. Head, Helmet / Bobble Beanie, Goggles (Front) or Rear Goggle Strap (Back)
    const headY = shY - 9.5;
    if (isWalkingIn) {
        // BACK OF HEAD (walking into venue!)
        ctx.fillStyle = '#2c1a10';
        ctx.beginPath();
        ctx.ellipse(0, headY + 1.2, 7.6, 8.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = out.hat;
        ctx.beginPath();
        ctx.arc(0, headY - 0.6, 8.4, Math.PI * 0.8, Math.PI * 0.2);
        ctx.closePath();
        ctx.fill();
        // Horizontal black goggle strap wrapping around back of helmet/beanie
        ctx.fillStyle = '#111622';
        ctx.fillRect(-8.2, headY - 3.5, 16.4, 2.6);
        ctx.fillStyle = out.goggle;
        ctx.fillRect(-2.5, headY - 3.5, 5.0, 2.6);
        if (w.hasPom) {
            ctx.fillStyle = out.fur;
            ctx.beginPath();
            ctx.arc(0, headY - 10.6, 3.3, 0, Math.PI * 2);
            ctx.fill();
        }
    } else {
        // FRONT OF HEAD (walking out toward camera!)
        ctx.fillStyle = skin;
        ctx.beginPath();
        ctx.ellipse(0, headY, 7.2, 8.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = out.hat;
        ctx.beginPath();
        ctx.arc(0, headY - 1.8, 8.2, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        if (w.hasPom) {
            ctx.fillStyle = out.fur;
            ctx.beginPath();
            ctx.arc(0, headY - 11.0, 3.2, 0, Math.PI * 2);
            ctx.fill();
        }
        // Gleaming mirrored ski goggles
        ctx.fillStyle = '#121722';
        ctx.beginPath();
        ctx.roundRect(-7.0, headY - 4.0, 14.0, 5.2, 2.2);
        ctx.fill();
        ctx.fillStyle = out.goggle;
        ctx.beginPath();
        ctx.roundRect(-5.8, headY - 3.1, 11.6, 3.4, 1.6);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.fillRect(-4.4, headY - 2.4, 4.0, 1.2);
    }

    // Playful floating comic hiccup bubbles above tipsy staggering après-ski walkers!
    if (w.isTipsy) {
        const bT = (elapsedTime * 1.4 + w.seed) % 1.0;
        ctx.strokeStyle = 'rgba(220, 244, 255, 0.72)';
        ctx.lineWidth = 1.4;
        for (let b = 0; b < 2; b++) {
            const u = (bT + b * 0.45) % 1.0;
            ctx.beginPath();
            ctx.arc(8 + Math.sin(u * 6 + b) * 4, headY - 14 - u * 18, 2.0 + u * 2.2, 0, Math.PI * 2);
            ctx.stroke();
        }
    }

    ctx.restore();
    ctx.restore();
}

export function createSkiVenueWalkersRig(parentGroup) {
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 288;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;

    const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(23.5, 14.1),
        new THREE.MeshBasicMaterial({
            map: tex,
            transparent: true,
            depthWrite: false,
            fog: false
        })
    );
    // Positioned cleanly along the snowy foreground village lane right in front of La Folie Douce!
    mesh.position.set(-0.6, -4.75, 1.35);
    mesh.renderOrder = 18;
    parentGroup.add(mesh);

    const props = ['skis', 'board', 'drink', 'none'];
    const walkers = [];
    for (let i = 0; i < 8; i++) {
        const dir = i % 2 === 0 ? 'in' : 'out';
        const isTipsy = (dir === 'out' && i % 3 !== 0) || (i === 2);
        walkers.push({
            dir,
            isTipsy,
            progress: (i * 0.14 + 0.05) % 1.0, // Staggered immediately so walkers are already on the path!
            waitTimer: 0.0,
            speed: isTipsy ? (0.062 + (i % 3) * 0.012) : (0.085 + (i % 4) * 0.018),
            strideFreq: isTipsy ? (4.8 + (i % 3) * 0.7) : (6.4 + (i % 3) * 1.1),
            venueX: 225 + (i % 5) * 32,       // Converges into La Folie Douce terrace entrance!
            frontX: 110 + ((i * 73) % 410),   // Fans naturally across the wide bottom-front snow path!
            outfitIdx: i,
            carryProp: isTipsy ? 'drink' : props[i % props.length],
            hasPom: i % 2 === 0,
            seed: i * 2.17
        });
    }

    // Reusable sort array (zero per-frame GC allocations!)
    const drawOrder = walkers.slice();
    let lastDrawMs = 32; // Offset from partyCanvas so texImage2D uploads never collide on the same frame!
    let enabled = true;

    function setEnabled(flag) {
        enabled = !!flag;
        mesh.visible = enabled;
    }

    function update(dt, elapsedTime, beatPhase = 0, liveKick = 0.35) {
        if (!enabled) return;

        // Advance each walker smoothly along the snowy path (with randomized pauses & turnarounds!)
        for (let i = 0; i < walkers.length; i++) {
            const w = walkers[i];
            if (w.waitTimer > 0.0) {
                w.waitTimer -= dt;
                continue;
            }
            w.progress += dt * w.speed;
            if (w.progress >= 1.0) {
                w.progress = 0.0;
                // Randomize next trip: randomly walk IN or walk OUT with ~45% tipsy staggerers leaving the club!
                w.dir = Math.random() < 0.5 ? 'in' : 'out';
                w.isTipsy = w.dir === 'out' ? (Math.random() < 0.55) : (Math.random() < 0.20);
                w.waitTimer = 0.6 + Math.random() * 2.8;
                w.speed = w.isTipsy ? (0.058 + Math.random() * 0.025) : (0.078 + Math.random() * 0.042);
                w.venueX = 215 + Math.random() * 145;
                w.frontX = 95 + Math.random() * 440;
                w.outfitIdx = Math.floor(Math.random() * WALKER_OUTFITS.length);
                w.carryProp = w.isTipsy ? 'drink' : props[Math.floor(Math.random() * props.length)];
                w.hasPom = Math.random() < 0.55;
            }
        }

        // Throttled ~10.5 FPS (96ms) crisp canvas upload (480x288 = 0.55 MB, 0 mipmap stalls -> locked 60 FPS!)
        const nowMs = performance.now();
        if (nowMs - lastDrawMs >= 96) {
            lastDrawMs = nowMs;
            ctx.clearRect(0, 0, 480, 288);
            ctx.save();
            ctx.scale(480 / 640, 288 / 384);

            // Sort back-to-front by perspective depth so closer walkers overlap farther walkers!
            drawOrder.sort((a, b) => {
                const da = a.dir === 'in' ? (1.0 - a.progress) : a.progress;
                const db = b.dir === 'in' ? (1.0 - b.progress) : b.progress;
                return da - db;
            });

            for (let i = 0; i < drawOrder.length; i++) {
                const w = drawOrder[i];
                if (w.waitTimer > 0.0) continue;
                drawPerspectiveWalker(ctx, w, elapsedTime, beatPhase, liveKick);
            }
            ctx.restore();
            tex.needsUpdate = true;
        }
    }

    return {
        mesh,
        setEnabled,
        update
    };
}
