// =============================================================================
// UNDER-TREE APRÈS-SKI DANCERS & FALLING PINECONE HEAD-BONK RIG
// (src/vfx/ski-village-undertree-bonks.js)
//
// Places 6 lively après-ski partygoers dancing right underneath the snowy boughs
// of the Left Framing Spruce, Grand Village Christmas Tree, and Right Framing
// Spruce. Every few seconds (and on heavy bass drops), a textured alpine pinecone
// shakes loose from a branch above, tumbles down under gravity, BONKS someone on
// the head, bounces off into the snow, and makes them crouch & rub their sore head
// with orbiting comic stars while glancing up at the tree before resuming dancing!
//
// Performance (60 FPS locked):
//   - Single 640x320 CanvasTexture (204,800 px <= 800k px budget, mipmaps disabled)
//   - Throttled ~12 FPS (>= 84ms, staggered offset) -> 1 draw call, 0 shadowBlur,
//     0 per-frame GC allocations!
// =============================================================================

import * as THREE from 'three';

const CANVAS_W = 640;
const CANVAS_H = 320;

const DANCER_OUTFITS = [
    { jacket: '#ff2464', accent: '#ffe14d', pants: '#192238', hat: '#ff2464', pom: '#ffffff', skin: '#f6c8a8', goggles: '#00f2ff' },
    { jacket: '#14d87a', accent: '#ffffff', pants: '#1b2030', hat: '#ffd230', pom: '#ff2a55', skin: '#eeb994', goggles: '#ff48b0' },
    { jacket: '#2a8cff', accent: '#ffde59', pants: '#161d2e', hat: '#e62238', pom: '#ffffff', skin: '#f4c4a2', goggles: '#50ff99' },
    { jacket: '#ff7a18', accent: '#fff4d2', pants: '#20263a', hat: '#20c8ff', pom: '#ffe868', skin: '#d89b74', goggles: '#ffea38' },
    { jacket: '#b838ff', accent: '#44ffe0', pants: '#1a1e32', hat: '#ff3472', pom: '#ffffff', skin: '#f8ccb0', goggles: '#ffe844' },
    { jacket: '#00d2c8', accent: '#ff3878', pants: '#1a2236', hat: '#ff8a18', pom: '#ffffff', skin: '#e8b38d', goggles: '#fff060' }
];

const BONK_LABELS = ['BONK!', 'OW!!', 'OUCH!', 'HEY!'];

/**
 * Draws a crisp, detailed textured alpine pinecone with overlapping brown woody scales
 * and a tiny cap of snow (zero gradients / zero shadowBlur for ultra-fast Canvas2D).
 */
function drawAlpinePinecone(ctx, x, y, radius, rotRad) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotRad);

    // Dark woody base oval
    ctx.fillStyle = '#4a2610';
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 0.78, radius * 1.12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Layered overlapping diamond pine scales (3 staggered tiers)
    ctx.fillStyle = '#7c431d';
    const rows = 3;
    for (let r = -1; r <= 1; r++) {
        const ry = r * radius * 0.44;
        const rowW = (r === 0 ? 0.56 : 0.42) * radius;
        ctx.beginPath();
        ctx.ellipse(-rowW * 0.55, ry, radius * 0.34, radius * 0.24, -0.35, 0, Math.PI * 2);
        ctx.ellipse(rowW * 0.55, ry, radius * 0.34, radius * 0.24, 0.35, 0, Math.PI * 2);
        ctx.ellipse(0, ry + radius * 0.14, radius * 0.36, radius * 0.24, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    // Warm sunlit scale-edge tips so the pinecone reads clearly against snow & dark trees
    ctx.fillStyle = '#c47b40';
    for (let r = -1; r <= 1; r++) {
        const ry = r * radius * 0.42 - radius * 0.08;
        ctx.beginPath();
        ctx.arc(-radius * 0.22, ry, radius * 0.13, 0, Math.PI * 2);
        ctx.arc(radius * 0.22, ry, radius * 0.13, 0, Math.PI * 2);
        ctx.fill();
    }

    // Tiny dusting of fresh snow on the top tip
    ctx.fillStyle = '#eef7ff';
    ctx.beginPath();
    ctx.ellipse(0, -radius * 0.85, radius * 0.42, radius * 0.20, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

/**
 * Draws an adorable under-tree après-ski partygoer who dances enthusiastically to the
 * live music, and reacts comically when bonked on the head by a falling pinecone
 * (crouching in surprise, rubbing their sore head with both hands, orbiting golden stars,
 * and glancing annoyedly up into the tree!).
 */
function drawUnderTreeDancer(ctx, p, elapsedTime, beatPhase, liveKick) {
    const outfit = DANCER_OUTFITS[p.outfitIdx % DANCER_OUTFITS.length];
    const s = p.scale;

    const isBonk = (p.state === 'bonk');
    const isRub = (p.state === 'rub');
    const isReacting = isBonk || isRub;

    // Rhythmic beat-synced dance motion when happy & un-bonked!
    const beatAng = beatPhase * Math.PI * 2.0 + p.phase;
    const bounce = Math.abs(Math.sin(beatAng * 0.5));
    const danceAmp = 0.65 + liveKick * 0.75;

    let bodyHop = 0;
    let bodySwayX = 0;
    let torsoTilt = 0;
    let crouch = 0;

    if (isBonk) {
        // Sudden startled recoil crouch & head-jolt!
        const hitProg = Math.min(1.0, p.stateTimer / 0.42);
        crouch = Math.sin(hitProg * Math.PI) * 9.5;
        bodySwayX = Math.sin(elapsedTime * 38.0 + p.phase) * 3.0 * (1.0 - hitProg);
        torsoTilt = Math.sin(elapsedTime * 28.0) * 0.14 * (1.0 - hitProg);
    } else if (isRub) {
        // Slight sore hunched stance, swaying slightly while rubbing head & looking up at tree!
        crouch = 2.8 + Math.sin(elapsedTime * 4.5 + p.phase) * 1.1;
        bodySwayX = Math.sin(elapsedTime * 3.6 + p.phase) * 1.8;
        torsoTilt = -0.06 + Math.sin(elapsedTime * 5.2 + p.phase) * 0.05;
    } else {
        // Joyful full-energy dancing in time with the live BPM + bass!
        bodyHop = Math.pow(bounce, 1.8) * (4.5 + liveKick * 5.2);
        bodySwayX = Math.sin(beatAng * 0.25) * 4.0 * danceAmp;
        torsoTilt = Math.sin(beatAng * 0.5) * (0.11 + liveKick * 0.09);
    }

    ctx.save();
    ctx.translate(p.x + bodySwayX * s, p.y);
    ctx.scale(s, s);

    // 1. Soft snow contact shadow under boots
    ctx.fillStyle = 'rgba(8, 16, 36, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 13.5, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Vertical body origin (feet at y = 0, head near y = -48)
    const hipY = -16 - bodyHop + crouch;

    // 2. Boots & Dancing Legs (bending knees on the beat or crouching on bonk!)
    const leftStep = isReacting ? 0 : Math.sin(beatAng * 0.5) * 3.2;
    const rightStep = isReacting ? 0 : -leftStep;
    ctx.strokeStyle = outfit.pants;
    ctx.lineWidth = 5.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4.5, hipY);
    ctx.lineTo(-6.2 - leftStep * 0.35, -3 + Math.min(0, leftStep));
    ctx.moveTo(4.5, hipY);
    ctx.lineTo(6.2 + rightStep * 0.35, -3 + Math.min(0, rightStep));
    ctx.stroke();

    // Chunky winter ski boots
    ctx.fillStyle = '#101522';
    ctx.beginPath();
    ctx.roundRect(-10.5 - leftStep * 0.35, -5.5 + Math.min(0, leftStep), 7.8, 5.5, 2.2);
    ctx.roundRect(2.7 + rightStep * 0.35, -5.5 + Math.min(0, rightStep), 7.8, 5.5, 2.2);
    ctx.fill();

    // 3. Upper Body / Puffer Ski Jacket (pivots at hips)
    ctx.save();
    ctx.translate(0, hipY);
    ctx.rotate(torsoTilt);

    // Puffer ski jacket torso
    ctx.fillStyle = outfit.jacket;
    ctx.beginPath();
    ctx.roundRect(-10.5, -22, 21, 22, 6);
    ctx.fill();

    // Retro diagonal chest stripe + zipper
    ctx.fillStyle = outfit.accent;
    ctx.fillRect(-10.2, -14, 20.4, 4.2);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -21);
    ctx.lineTo(0, -1);
    ctx.stroke();

    // Cozy scarf around neck
    ctx.fillStyle = outfit.pom === '#ffffff' ? '#ffd230' : outfit.pom;
    ctx.beginPath();
    ctx.roundRect(-7.5, -24, 15, 4.5, 2);
    ctx.fill();

    // 4. Head, Face, Goggles & Bobble Beanie
    const headY = -31.5 + (isBonk ? 2.5 : 0);
    const headTilt = isRub
        ? (-0.18 + Math.sin(elapsedTime * 7.5 + p.phase) * 0.08) // Tilts head back looking up at tree while rubbing!
        : (isBonk ? 0.20 : Math.sin(beatAng * 0.5) * 0.08);

    ctx.save();
    ctx.translate(0, headY);
    ctx.rotate(headTilt);

    // Face
    ctx.fillStyle = outfit.skin;
    ctx.beginPath();
    ctx.arc(0, 0, 8.2, 0, Math.PI * 2);
    ctx.fill();

    // Rosy alpine cheeks
    ctx.fillStyle = 'rgba(255, 95, 115, 0.36)';
    ctx.beginPath();
    ctx.arc(-4.2, 2.0, 2.0, 0, Math.PI * 2);
    ctx.arc(4.2, 2.0, 2.0, 0, Math.PI * 2);
    ctx.fill();

    // Expressive Face Reaction!
    if (isBonk) {
        // Wincing "> <" eyes + surprised "O" mouth!
        ctx.strokeStyle = '#1b1418';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-4.6, -1.8); ctx.lineTo(-2.0, -0.4); ctx.lineTo(-4.6, 1.0);
        ctx.moveTo(4.6, -1.8); ctx.lineTo(2.0, -0.4); ctx.lineTo(4.6, 1.0);
        ctx.stroke();
        ctx.fillStyle = '#3a1018';
        ctx.beginPath();
        ctx.ellipse(0, 3.8, 2.2, 2.6, 0, 0, Math.PI * 2);
        ctx.fill();
    } else if (isRub) {
        // Annoyed squinty eyes looking UP + wobbly frown!
        ctx.fillStyle = '#16161c';
        ctx.beginPath();
        ctx.arc(-3.0, -1.8, 1.4, 0, Math.PI * 2);
        ctx.arc(3.0, -1.8, 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#3a1a18';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 5.2, 2.8, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
    } else {
        // Happy dancing ski-goggles grin!
        ctx.fillStyle = outfit.goggles;
        ctx.beginPath();
        ctx.roundRect(-6.8, -4.4, 13.6, 4.6, 2.2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.fillRect(-5.0, -3.6, 4.0, 1.5);
        ctx.strokeStyle = '#4a1c1c';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 2.2, 3.0, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
    }

    // Cozy Knitted Winter Beanie + Pom-Pom (slightly knocked askew when bonked!)
    ctx.save();
    if (isBonk || isRub) ctx.rotate(0.24);
    ctx.fillStyle = outfit.hat;
    ctx.beginPath();
    ctx.arc(0, -3.6, 8.4, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    // White ribbed beanie cuff
    ctx.fillStyle = '#f2f7ff';
    ctx.beginPath();
    ctx.roundRect(-8.8, -5.2, 17.6, 3.6, 1.8);
    ctx.fill();
    // Pom-pom
    ctx.fillStyle = outfit.pom;
    ctx.beginPath();
    ctx.arc(0, -13.2, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore(); // end head

    // 5. Expressive Arms! (Pumping hands in air when dancing -> RUBBING TOP OF HEAD when bonked!)
    ctx.strokeStyle = outfit.jacket;
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (isBonk || isRub) {
        // BOTH hands reach straight UP to the top of the head & vigorously RUB the sore spot!
        const rubCycle = Math.sin(elapsedTime * 17.0 + p.phase);
        const rubX = rubCycle * 4.4;
        const rubY = Math.cos(elapsedTime * 17.0 + p.phase) * 1.8;

        // Left arm bent up with glove rubbing top-left of head
        ctx.beginPath();
        ctx.moveTo(-9.5, -18);
        ctx.lineTo(-16.5, -27);
        ctx.lineTo(-4.5 + rubX, headY - 8.5 + rubY);
        ctx.stroke();

        // Right arm bent up with glove rubbing top-right of head
        ctx.beginPath();
        ctx.moveTo(9.5, -18);
        ctx.lineTo(16.5, -27);
        ctx.lineTo(4.5 - rubX * 0.75, headY - 8.5 - rubY);
        ctx.stroke();

        // Warm winter mittens visibly rubbing back-and-forth on crown of beanie!
        ctx.fillStyle = '#181e2c';
        ctx.beginPath();
        ctx.arc(-4.5 + rubX, headY - 8.5 + rubY, 3.2, 0, Math.PI * 2);
        ctx.arc(4.5 - rubX * 0.75, headY - 8.5 - rubY, 3.2, 0, Math.PI * 2);
        ctx.fill();
    } else {
        // Joyful Après-Ski Hands-Up Beat-Pumping Dance!
        const pumpL = Math.sin(beatAng) * (5.5 + liveKick * 5.0);
        const pumpR = Math.sin(beatAng + Math.PI * 0.85) * (5.5 + liveKick * 5.0);

        ctx.beginPath();
        ctx.moveTo(-9.5, -18);
        ctx.lineTo(-16.0, -25 - pumpL * 0.45);
        ctx.lineTo(-13.5, -34 - pumpL);
        ctx.moveTo(9.5, -18);
        ctx.lineTo(16.0, -25 - pumpR * 0.45);
        ctx.lineTo(13.5, -34 - pumpR);
        ctx.stroke();

        // Mittens
        ctx.fillStyle = '#181e2c';
        ctx.beginPath();
        ctx.arc(-13.5, -34 - pumpL, 3.0, 0, Math.PI * 2);
        ctx.arc(13.5, -34 - pumpR, 3.0, 0, Math.PI * 2);
        ctx.fill();

        // Festive hot drink / glow cup in right hand on alternating dancers!
        if (p.hasDrink) {
            ctx.fillStyle = '#ffd858';
            ctx.beginPath();
            ctx.roundRect(11.0, -40 - pumpR, 5.2, 6.2, 1.2);
            ctx.fill();
        }
    }

    ctx.restore(); // end torso

    // 6. Comic Impact Burst & Orbiting Golden Dizzy Stars when bonked / rubbing head!
    if (isBonk) {
        const hitProg = Math.min(1.0, p.stateTimer / 0.42);
        const burstR = 9 + hitProg * 14;
        ctx.strokeStyle = `rgba(255, 232, 96, ${(1.0 - hitProg * 0.65).toFixed(2)})`;
        ctx.lineWidth = 2.0;
        for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2 + hitProg * 1.4;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * (burstR * 0.45), hipY - 40 + Math.sin(a) * (burstR * 0.45));
            ctx.lineTo(Math.cos(a) * burstR, hipY - 40 + Math.sin(a) * burstR);
            ctx.stroke();
        }
    }

    if (isBonk || isRub) {
        // 3 orbiting golden comic stars spinning gently above the sore head!
        const starBaseY = hipY - 48;
        for (let k = 0; k < 3; k++) {
            const a = elapsedTime * 5.2 + k * ((Math.PI * 2) / 3);
            const sx = Math.cos(a) * 12.5;
            const sy = starBaseY + Math.sin(a) * 3.8;
            ctx.fillStyle = (k % 2 === 0) ? '#ffe84d' : '#fff8c8';
            ctx.beginPath();
            ctx.arc(sx, sy, 2.3, 0, Math.PI * 2);
            ctx.fill();
        }

        // Crisp comic speech pop ("BONK!" / "OW!!") during impact + first 1.2s of head-rubbing
        if (isBonk || p.stateTimer < 1.35) {
            const popAlpha = isBonk ? 1.0 : Math.max(0.0, 1.0 - (p.stateTimer / 1.35));
            ctx.save();
            ctx.globalAlpha = popAlpha;
            const bx = 0;
            const by = hipY - 62 - (isBonk ? p.stateTimer * 8 : 4);
            ctx.fillStyle = '#fff9df';
            ctx.strokeStyle = '#e62238';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.roundRect(bx - 21, by - 9, 42, 16, 6);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#c81028';
            ctx.font = 'bold 9.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(p.bonkLabel || 'BONK!', bx, by - 0.5);
            ctx.restore();
        }
    }

    ctx.restore();
}

export function createUnderTreePineconeRig(parentGroup) {
    const canvas = document.createElement('canvas');
    canvas.width = CANVAS_W;
    canvas.height = CANVAS_H;
    const ctx = canvas.getContext('2d');

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;

    const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(29.0, 14.5),
        new THREE.MeshBasicMaterial({
            map: tex,
            transparent: true,
            depthWrite: false,
            fog: false
        })
    );
    // Covers world X [-14.5..+14.5] and world Y [-10.8..+3.7] right under Left Spruce, Grand Tree & Right Spruce!
    mesh.position.set(0.0, -3.55, 2.72);
    mesh.renderOrder = 20;
    parentGroup.add(mesh);

    // 6 Festive Under-Tree Partygoers positioned squarely under all 3 prominent pine trees!
    const dancers = [
        // Under Left Framing Spruce (prominent foreground left!)
        { x: 86,  y: 256, dropStartY: 82,  scale: 1.05, outfitIdx: 0, phase: 0.2,  hasDrink: true,  state: 'dance', stateTimer: 0, bonkLabel: 'BONK!' },
        { x: 138, y: 244, dropStartY: 96,  scale: 0.94, outfitIdx: 1, phase: 1.7,  hasDrink: false, state: 'dance', stateTimer: 0, bonkLabel: 'OW!!'  },
        // Under Grand Village Christmas Tree (right side of village square!)
        { x: 422, y: 214, dropStartY: 74,  scale: 0.72, outfitIdx: 2, phase: 3.1,  hasDrink: true,  state: 'dance', stateTimer: 0, bonkLabel: 'OUCH!' },
        { x: 462, y: 222, dropStartY: 80,  scale: 0.76, outfitIdx: 3, phase: 4.5,  hasDrink: false, state: 'dance', stateTimer: 0, bonkLabel: 'HEY!'  },
        // Under Right Framing Spruce (prominent foreground right!)
        { x: 510, y: 246, dropStartY: 90,  scale: 0.96, outfitIdx: 4, phase: 0.9,  hasDrink: true,  state: 'dance', stateTimer: 0, bonkLabel: 'BONK!' },
        { x: 558, y: 258, dropStartY: 78,  scale: 1.06, outfitIdx: 5, phase: 2.4,  hasDrink: false, state: 'dance', stateTimer: 0, bonkLabel: 'OW!!'  }
    ];

    // Pool of 2 simultaneous falling/bouncing pinecones (zero per-frame allocations!)
    const cones = [
        { active: false, phase: 'idle', timer: 0, targetIdx: 0, x: 0, y: 0, startY: 0, headY: 0, groundY: 0, vx: 0, vy: 0, rot: 0, scale: 1.0 },
        { active: false, phase: 'idle', timer: 0, targetIdx: 0, x: 0, y: 0, startY: 0, headY: 0, groundY: 0, vx: 0, vy: 0, rot: 0, scale: 1.0 }
    ];

    let sceneClock = 0.0;
    let nextDropTime = 2.4; // First pinecone shakes loose quickly (~2.4s) so the gag is immediately delightful!
    let dropCounter = 0;
    let lastDrawMs = 48; // Staggered offset from partyCanvas & walkersCanvas
    let enabled = true;

    function launchPineconeDrop(forcedTargetIdx = -1) {
        // Find a free cone slot
        let cone = null;
        for (let i = 0; i < cones.length; i++) {
            if (!cones[i].active) { cone = cones[i]; break; }
        }
        if (!cone) return false;

        // Pick a dancing target who isn't currently already rubbing their head!
        let idx = forcedTargetIdx;
        if (idx < 0 || idx >= dancers.length || dancers[idx].state !== 'dance') {
            for (let attempt = 0; attempt < dancers.length; attempt++) {
                const candidate = (dropCounter + attempt * 2) % dancers.length;
                if (dancers[candidate].state === 'dance') {
                    idx = candidate;
                    break;
                }
            }
        }
        if (idx < 0 || dancers[idx].state !== 'dance') return false;

        const target = dancers[idx];
        dropCounter++;
        cone.active = true;
        cone.phase = 'wobble';
        cone.timer = 0.0;
        cone.targetIdx = idx;
        cone.x = target.x;
        cone.startY = target.dropStartY;
        cone.y = target.dropStartY;
        cone.headY = target.y - 54 * target.scale;
        cone.groundY = target.y + 1;
        cone.vx = (idx % 2 === 0 ? 1 : -1) * (36 + (dropCounter % 3) * 14);
        cone.vy = 0;
        cone.rot = 0;
        cone.scale = target.scale;
        return true;
    }

    function triggerBassDropPinecone() {
        // Heavy bass shake can knock an extra pinecone loose if cooldown has elapsed!
        if (sceneClock >= nextDropTime - 2.5) {
            if (launchPineconeDrop()) {
                nextDropTime = sceneClock + 5.5 + Math.random() * 3.5;
            }
        }
    }

    function setEnabled(flag) {
        enabled = !!flag;
        mesh.visible = enabled;
    }

    function reset() {
        sceneClock = 0.0;
        nextDropTime = 2.4;
        for (let i = 0; i < dancers.length; i++) {
            dancers[i].state = 'dance';
            dancers[i].stateTimer = 0.0;
        }
        for (let i = 0; i < cones.length; i++) {
            cones[i].active = false;
            cones[i].phase = 'idle';
        }
    }

    function update(dt, elapsedTime, beatPhase = 0, liveKick = 0.35) {
        if (!enabled) return;
        sceneClock += dt;

        // 1. Schedule periodic falling pinecone drops every ~5.5–8.5 seconds!
        if (sceneClock >= nextDropTime) {
            launchPineconeDrop();
            nextDropTime = sceneClock + 5.5 + Math.random() * 3.0;
        }

        // 2. Advance under-tree dancer reaction states (bonk -> rub head -> back to dancing!)
        for (let i = 0; i < dancers.length; i++) {
            const d = dancers[i];
            if (d.state === 'bonk') {
                d.stateTimer += dt;
                if (d.stateTimer >= 0.42) {
                    d.state = 'rub';
                    d.stateTimer = 0.0;
                }
            } else if (d.state === 'rub') {
                d.stateTimer += dt;
                if (d.stateTimer >= 3.25) {
                    d.state = 'dance';
                    d.stateTimer = 0.0;
                }
            }
        }

        // 3. Advance falling & bouncing pinecone physics!
        for (let i = 0; i < cones.length; i++) {
            const c = cones[i];
            if (!c.active) continue;
            c.timer += dt;

            if (c.phase === 'wobble') {
                // Shakes loose up on the snowy pine branch for 0.50s before dropping!
                c.rot = Math.sin(c.timer * 34.0) * 0.42;
                c.y = c.startY + Math.sin(c.timer * 24.0) * 1.5;
                if (c.timer >= 0.50) {
                    c.phase = 'fall';
                    c.timer = 0.0;
                    c.vy = 20.0;
                }
            } else if (c.phase === 'fall') {
                // Gravity-accelerated tumble straight onto the partygoer's head!
                const fallDur = 0.68;
                const u = Math.min(1.0, c.timer / fallDur);
                c.y = c.startY + (c.headY - c.startY) * (u * u);
                c.rot += dt * 9.5;
                if (u >= 1.0) {
                    // BONK!! Trigger head-rub reaction on this under-tree dancer!
                    const victim = dancers[c.targetIdx];
                    if (victim) {
                        victim.state = 'bonk';
                        victim.stateTimer = 0.0;
                        victim.bonkLabel = BONK_LABELS[dropCounter % BONK_LABELS.length];
                    }
                    c.phase = 'bounce';
                    c.timer = 0.0;
                    c.vy = -88.0; // Comical upward pop off their head!
                }
            } else if (c.phase === 'bounce') {
                // Parabolic bounce off their beanie down onto the snow, then fades out cleanly
                c.vy += 340.0 * dt;
                c.x += c.vx * dt;
                c.y += c.vy * dt;
                c.rot += dt * 11.5 * Math.sign(c.vx || 1);
                if (c.y >= c.groundY) {
                    c.y = c.groundY;
                    c.vy = -c.vy * 0.30;
                    c.vx *= 0.55;
                }
                if (c.timer >= 1.15) {
                    c.active = false;
                    c.phase = 'idle';
                }
            }
        }

        // 4. Throttled ~12 FPS Canvas2D redraw (84ms, zero mipmap rebuild -> silky 60 FPS!)
        const nowMs = performance.now();
        if (nowMs - lastDrawMs >= 84) {
            lastDrawMs = nowMs;
            ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

            // Draw all 6 under-tree partygoers locked to Ski Village's smooth Dance Reaction Speed phase!
            for (let i = 0; i < dancers.length; i++) {
                drawUnderTreeDancer(ctx, dancers[i], elapsedTime, beatPhase, liveKick);
            }

            // Draw active falling / bouncing pinecones on top!
            for (let i = 0; i < cones.length; i++) {
                const c = cones[i];
                if (!c.active) continue;
                ctx.save();
                if (c.phase === 'bounce' && c.timer > 0.72) {
                    ctx.globalAlpha = Math.max(0.0, 1.0 - (c.timer - 0.72) / 0.43);
                }
                // Little puff of snow shaking off the pine branch during wobble!
                if (c.phase === 'wobble') {
                    ctx.fillStyle = 'rgba(235, 246, 255, 0.72)';
                    const puff = c.timer * 14;
                    ctx.beginPath();
                    ctx.arc(c.x - 5 - puff * 0.4, c.y + 4 + puff, 2.2, 0, Math.PI * 2);
                    ctx.arc(c.x + 6 + puff * 0.3, c.y + 6 + puff * 1.1, 1.8, 0, Math.PI * 2);
                    ctx.fill();
                }
                drawAlpinePinecone(ctx, c.x, c.y, 7.6 * c.scale, c.rot);
                ctx.restore();
            }

            tex.needsUpdate = true;
        }
    }

    return {
        mesh,
        update,
        reset,
        setEnabled,
        triggerBassDropPinecone
    };
}
