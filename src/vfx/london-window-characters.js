// =============================================================================
// LONDON NYE WINDOW CHARACTERS: DRUNK POLITICIANS & PENTHOUSE RAVERS (60 FPS)
// (src/vfx/london-window-characters.js)
//
// Zero per-frame CanvasTexture uploads & zero GC allocations:
//   - Pre-bakes TWO 4x2 sprite-sheet atlases ONCE at scene init:
//       1. Drunk Parliament Politicians (backlit dark suit silhouettes wearing
//          bright striped/polka-dot NYE party hats, blowing unrolling kazoos,
//          wobbling with sloshing champagne flutes & drunken toasts!)
//       2. Portcullis House Penthouse Ravers (beat-synced backlit club dancers,
//          hands-in-the-air fist-pumpers & a silhouetted DJ behind the decks!)
//   - Renders via 2 lightweight GPU-animated InstancedMesh draw calls (~30 quads
//     total = ~60 triangles) with smooth tipsy wobble & BPM-locked dance bounce!
// =============================================================================

import * as THREE from 'three';

function createDrunkPoliticiansAtlas() {
    // 4 character types (columns) x 2 animation frames (rows) = 512x256
    const cw = 128;
    const ch = 128;
    const c = document.createElement('canvas');
    c.width = cw * 4;
    c.height = ch * 2;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);

    const drawPartyHat = (x, y, tilt, colorA, colorB) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(tilt);
        // Bright colorful NYE cone party hat (stands out vividly against warm window glow!)
        ctx.fillStyle = colorA;
        ctx.beginPath();
        ctx.moveTo(0, -34);
        ctx.lineTo(17, 2);
        ctx.lineTo(-17, 2);
        ctx.closePath();
        ctx.fill();
        // Diagonal festive stripe
        ctx.strokeStyle = colorB;
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(-10, -10);
        ctx.lineTo(10, -18);
        ctx.stroke();
        // Brim trim & bright fluffy pom-pom at peak
        ctx.fillStyle = colorB;
        ctx.fillRect(-17, -1, 34, 4);
        ctx.beginPath();
        ctx.arc(0, -35, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    };

    const drawKazoo = (x, y, angle, unrolled) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        // Mouthpiece
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(0, -3.5, 11, 7);
        if (unrolled) {
            // Unrolled party blower / kazoo shooting out!
            ctx.fillStyle = '#ff3d7f';
            ctx.fillRect(10, -4.2, 28, 8.4);
            ctx.fillStyle = '#fde047';
            ctx.fillRect(17, -4.2, 6, 8.4);
            ctx.fillRect(29, -4.2, 6, 8.4);
            // Tiny kazoo vibration toot lines!
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(41, -7); ctx.lineTo(48, -12);
            ctx.moveTo(42, 0);  ctx.lineTo(50, 0);
            ctx.moveTo(41, 7);  ctx.lineTo(48, 12);
            ctx.stroke();
        } else {
            // Curled-up party kazoo coil
            ctx.fillStyle = '#ff3d7f';
            ctx.beginPath();
            ctx.arc(16, -2, 7.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(16, -2, 4, 0, Math.PI * 1.5);
            ctx.stroke();
        }
        ctx.restore();
    };

    const drawChampagneGlass = (x, y, tilt, spill) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(tilt);
        // Glowing golden champagne flute held up in toast
        ctx.fillStyle = '#fff5b8';
        ctx.beginPath();
        ctx.moveTo(-7, -20);
        ctx.lineTo(7, -20);
        ctx.lineTo(4, -2);
        ctx.lineTo(-4, -2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, -2); ctx.lineTo(0, 12);
        ctx.moveTo(-7, 12); ctx.lineTo(7, 12);
        ctx.stroke();
        if (spill) {
            ctx.fillStyle = '#fef08a';
            ctx.beginPath(); ctx.arc(9, -24, 3.2, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(15, -18, 2.4, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
    };

    for (let row = 0; row < 2; row++) {
        const f = row; // 0 = frame A, 1 = frame B

        // ---------------------------------------------------------------------
        // COL 0: Tipsy MP in Red/Gold Party Hat Blowing Unrolling Kazoo!
        // ---------------------------------------------------------------------
        ctx.save();
        ctx.translate(cw * 0.5, row * ch);
        const lean0 = f === 0 ? -0.10 : 0.12;
        ctx.translate(0, 124);
        ctx.rotate(lean0);
        // Broad dark Westminster suit shoulders & head silhouette
        ctx.fillStyle = '#120d10';
        ctx.beginPath();
        ctx.ellipse(0, -20, 32, 34, 0, Math.PI, Math.PI * 2);
        ctx.fillRect(-32, -20, 64, 24);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, -64, 18, 0, Math.PI * 2);
        ctx.fill();
        // Crooked festive red MP tie peeking on collar
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(-4, -44); ctx.lineTo(4, -44); ctx.lineTo(8, -14); ctx.lineTo(0, -6); ctx.lineTo(-5, -14);
        ctx.closePath();
        ctx.fill();
        // Raised arm cheering
        ctx.strokeStyle = '#120d10';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-24, -26);
        ctx.lineTo(-38, f === 0 ? -52 : -66);
        ctx.stroke();
        // Party hat + Kazoo blowing out!
        drawPartyHat(-2, -79, -0.14, '#ff2a6d', '#fde047');
        drawKazoo(14, -60, f === 0 ? 0.08 : -0.12, f === 1);
        ctx.restore();

        // ---------------------------------------------------------------------
        // COL 1: Wobbling Minister in Blue/Gold Hat Hoisting Sloshing Champagne!
        // ---------------------------------------------------------------------
        ctx.save();
        ctx.translate(cw * 1.5, row * ch);
        ctx.translate(0, 124);
        ctx.rotate(f === 0 ? 0.14 : -0.10);
        ctx.fillStyle = '#120d10';
        ctx.beginPath();
        ctx.ellipse(0, -18, 34, 34, 0, Math.PI, Math.PI * 2);
        ctx.fillRect(-34, -18, 68, 22);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, -62, 18, 0, Math.PI * 2);
        ctx.fill();
        // Arm raising champagne flute high!
        ctx.strokeStyle = '#120d10';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(24, -28);
        ctx.lineTo(36, f === 0 ? -58 : -72);
        ctx.stroke();
        drawChampagneGlass(38, f === 0 ? -68 : -82, f === 0 ? 0.28 : -0.18, f === 1);
        drawPartyHat(2, -77, 0.24, '#38bdf8', '#fde047');
        ctx.restore();

        // ---------------------------------------------------------------------
        // COL 2: Two Cheeky Drunk MPs Clinking Glasses in Party Hats!
        // ---------------------------------------------------------------------
        ctx.save();
        ctx.translate(cw * 2.5, row * ch);
        ctx.translate(0, 124);
        ctx.fillStyle = '#120d10';
        // Left MP leaning right
        ctx.save();
        ctx.translate(-22, 0);
        ctx.rotate(f === 0 ? 0.10 : 0.18);
        ctx.beginPath();
        ctx.ellipse(0, -16, 22, 28, 0, Math.PI, Math.PI * 2);
        ctx.fillRect(-22, -16, 44, 20);
        ctx.fill();
        ctx.beginPath(); ctx.arc(0, -56, 14, 0, Math.PI * 2); ctx.fill();
        drawPartyHat(-2, -68, -0.18, '#a855f7', '#fef08a');
        ctx.restore();
        // Right MP leaning left
        ctx.save();
        ctx.translate(22, 0);
        ctx.rotate(f === 0 ? -0.10 : -0.18);
        ctx.beginPath();
        ctx.ellipse(0, -16, 22, 28, 0, Math.PI, Math.PI * 2);
        ctx.fillRect(-22, -16, 44, 20);
        ctx.fill();
        ctx.beginPath(); ctx.arc(0, -56, 14, 0, Math.PI * 2); ctx.fill();
        drawPartyHat(2, -68, 0.20, '#22c55e', '#fef08a');
        ctx.restore();
        // Clinking champagne flutes right between them!
        drawChampagneGlass(-4, f === 0 ? -48 : -58, 0.24, f === 1);
        drawChampagneGlass(4,  f === 0 ? -48 : -58, -0.24, f === 1);
        ctx.restore();

        // ---------------------------------------------------------------------
        // COL 3: Dancing Backbencher with Gold Hat, Bottle & Kazoo!
        // ---------------------------------------------------------------------
        ctx.save();
        ctx.translate(cw * 3.5, row * ch);
        ctx.translate(0, 124);
        ctx.rotate(f === 0 ? -0.12 : 0.14);
        ctx.fillStyle = '#120d10';
        ctx.beginPath();
        ctx.ellipse(0, -18, 30, 32, 0, Math.PI, Math.PI * 2);
        ctx.fillRect(-30, -18, 60, 22);
        ctx.fill();
        ctx.beginPath(); ctx.arc(0, -62, 17, 0, Math.PI * 2); ctx.fill();
        // Arm hoisting champagne bottle on left
        ctx.strokeStyle = '#120d10';
        ctx.lineWidth = 9.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-22, -26);
        ctx.lineTo(-34, f === 0 ? -64 : -50);
        ctx.stroke();
        // Bottle silhouette
        ctx.fillStyle = '#15803d';
        ctx.fillRect(-40, f === 0 ? -86 : -72, 11, 22);
        ctx.fillRect(-37, f === 0 ? -95 : -81, 5, 10);
        drawPartyHat(0, -76, f === 0 ? -0.16 : 0.16, '#f59e0b', '#ffffff');
        drawKazoo(13, -58, f === 0 ? -0.14 : 0.06, f === 0);
        ctx.restore();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
}

function createPenthouseRaversAtlas() {
    // 4 club silhouettes (columns) x 2 beat-synced dance frames (rows) = 512x256
    const cw = 128;
    const ch = 128;
    const c = document.createElement('canvas');
    c.width = cw * 4;
    c.height = ch * 2;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);

    const drawDancer = (x, baseY, armL, armR, tilt, headBob) => {
        ctx.save();
        ctx.translate(x, baseY + headBob);
        ctx.rotate(tilt);
        ctx.fillStyle = '#09070f';
        ctx.strokeStyle = '#09070f';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        // Torso
        ctx.beginPath();
        ctx.moveTo(-14, 0);
        ctx.lineTo(-16, -42);
        ctx.lineTo(16, -42);
        ctx.lineTo(14, 0);
        ctx.closePath();
        ctx.fill();
        // Head
        ctx.beginPath();
        ctx.arc(0, -56, 12.5, 0, Math.PI * 2);
        ctx.fill();
        // Left & Right dancing arms
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(-14, -38);
        ctx.lineTo(-28 + armL[0], -38 + armL[1]);
        ctx.lineTo(-22 + armL[2], -38 + armL[3]);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(14, -38);
        ctx.lineTo(28 + armR[0], -38 + armR[1]);
        ctx.lineTo(22 + armR[2], -38 + armR[3]);
        ctx.stroke();
        ctx.restore();
    };

    for (let row = 0; row < 2; row++) {
        const f = row; // 0 = groove downbeat, 1 = hands-up beat peak!

        // COL 0: Hands-in-the-air fist-pumping raver duo
        ctx.save();
        ctx.translate(0, row * ch);
        drawDancer(40, 124, f ? [-6, -24, 4, -46] : [-8, -14, -2, -28], f ? [6, -26, -2, -48] : [8, -16, 2, -30], f ? -0.08 : 0.08, f ? -7 : 2);
        drawDancer(90, 124, f ? [-4, -18, 2, -34] : [-8, -28, 0, -48], f ? [8, -28, 2, -48] : [6, -14, 0, -28], f ? 0.10 : -0.08, f ? 2 : -7);
        ctx.restore();

        // COL 1: Penthouse DJ behind decks (headphones + raised hand cueing!) + grooving dancer
        ctx.save();
        ctx.translate(cw * 1, row * ch);
        // Silhouetted DJ booth desk across bottom-left
        ctx.fillStyle = '#09070f';
        ctx.fillRect(10, 96, 62, 32);
        drawDancer(42, 100, [-2, 10, 6, 12], f ? [8, -24, 4, -46] : [10, -14, 6, -30], f ? -0.06 : 0.05, f ? -4 : 1);
        // Headphones arc over DJ head
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(42, (f ? 40 : 45), 14, Math.PI * 1.05, Math.PI * 1.95);
        ctx.stroke();
        drawDancer(98, 124, f ? [-6, -28, 0, -46] : [-6, -14, 0, -28], f ? [6, -26, 0, -44] : [8, -16, 2, -30], f ? 0.10 : -0.08, f ? -6 : 2);
        ctx.restore();

        // COL 2: Two swaying house dancers waving hands side-to-side
        ctx.save();
        ctx.translate(cw * 2, row * ch);
        const sway = f ? 14 : -14;
        drawDancer(42, 124, [sway - 6, -24, sway + 4, -44], [sway + 4, -22, sway + 12, -42], f ? 0.12 : -0.12, f ? -5 : 1);
        drawDancer(88, 124, [-sway - 4, -22, -sway - 12, -42], [-sway + 6, -24, -sway - 4, -44], f ? -0.12 : 0.12, f ? 1 : -5);
        ctx.restore();

        // COL 3: Center solo clubber throwing both arms wide open on the drop!
        ctx.save();
        ctx.translate(cw * 3, row * ch);
        drawDancer(64, 124, f ? [-14, -26, -18, -48] : [-10, -10, -4, -24], f ? [14, -26, 18, -48] : [10, -10, 4, -24], f ? 0.06 : -0.06, f ? -10 : 2);
        ctx.restore();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
}

// GPU Instanced Sprite-Sheet Shader (supports per-instance col/row frame, tipsy wobble & visibility fade!)
const WindowCharShader = {
    vertexShader: `
        attribute vec4 aMeta; // x: colIdx (0..3), y: phase, z: wobbleAmp, w: alpha (0..1)
        uniform float uTime;
        uniform float uBeatFrame; // 0 or 1 alternating cleanly
        uniform float uMode;      // 0 = tipsy politicians, 1 = beat-synced ravers
        varying vec2 vUv;
        varying float vAlpha;

        void main() {
            vAlpha = aMeta.w;
            if (vAlpha < 0.02) {
                gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
                vUv = vec2(0.0);
                return;
            }

            // Pick frame row (0 or 1): politicians switch lazily & independently, ravers lock to BPM!
            float frameRow = uMode < 0.5
                ? step(0.5, fract(uTime * 0.42 + aMeta.y))
                : mod(uBeatFrame + floor(aMeta.x), 2.0);

            // Map quad UV into exact 4x2 atlas cell
            float colIdx = aMeta.x;
            vUv = vec2(
                (colIdx + uv.x) * 0.25,
                (frameRow + uv.y) * 0.5
            );

            // Subtle organic motion right inside the window frame
            vec3 pos = position;
            if (uMode < 0.5) {
                // Tipsy side-to-side politician sway anchored at windowsill bottom!
                float sway = sin(uTime * 2.1 + aMeta.y * 6.283) * aMeta.z * uv.y;
                pos.x += sway;
            } else {
                // Crisp beat-locked club bounce for penthouse ravers
                float bounce = abs(sin(uTime * 6.2 + aMeta.y * 6.283)) * 0.06;
                pos.y += bounce * uv.y;
            }

            vec4 worldPos = modelMatrix * instanceMatrix * vec4(pos, 1.0);
            gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
    `,
    fragmentShader: `
        uniform sampler2D tAtlas;
        varying vec2 vUv;
        varying float vAlpha;

        void main() {
            if (vAlpha < 0.02) discard;
            vec4 texCol = texture2D(tAtlas, vUv);
            if (texCol.a < 0.08) discard;
            gl_FragColor = vec4(texCol.rgb, texCol.a * vAlpha);
        }
    `
};

export function createLondonWindowCharactersLayer(rootGroup, {
    cityWindows,
    raveWindows,
    rwRole,
    pxToWorldX,
    pyToWorldY,
    pwToWorldW,
    phToWorldH
}) {
    const _dummy = new THREE.Object3D();

    // -------------------------------------------------------------------------
    // 1. DRUNK POLITICIANS IN CURATED PARLIAMENT & SPEAKER'S HOUSE WINDOWS
    //    Select ~16 prominent windows (large Speaker's House bays + key Parliament
    //    riverfront chambers) so party hats & kazoos read clearly & stylishly!
    // -------------------------------------------------------------------------
    const polSlots = [];
    for (let i = 0; i < cityWindows.length; i++) {
        const w = cityWindows[i];
        // Large foreground Speaker's House windows (w >= 22): put drunk MPs in ~60% of them!
        const isBigSpeakersWin = w.w >= 22;
        // Parliament riverfront bays (w >= 16): curate ~20% scattered across bays
        const isParliamentBay = w.w >= 16 && w.w < 22;
        if (isBigSpeakersWin && ((i % 3) !== 1)) {
            polSlots.push({ winIdx: i, w, charCol: polSlots.length % 4 });
        } else if (isParliamentBay && ((i % 7) === 2)) {
            polSlots.push({ winIdx: i, w, charCol: polSlots.length % 4 });
        }
    }

    const polCount = Math.max(1, polSlots.length);
    const polGeo = new THREE.PlaneGeometry(1, 1);
    const polMetaArr = new Float32Array(polCount * 4);
    const polMetaAttr = new THREE.InstancedBufferAttribute(polMetaArr, 4);
    polGeo.setAttribute('aMeta', polMetaAttr);

    const polMat = new THREE.ShaderMaterial({
        uniforms: {
            tAtlas: { value: createDrunkPoliticiansAtlas() },
            uTime: { value: 0 },
            uBeatFrame: { value: 0 },
            uMode: { value: 0.0 }
        },
        vertexShader: WindowCharShader.vertexShader,
        fragmentShader: WindowCharShader.fragmentShader,
        transparent: true,
        depthWrite: false
    });
    const polInst = new THREE.InstancedMesh(polGeo, polMat, polCount);
    polInst.renderOrder = 3.2;
    rootGroup.add(polInst);

    for (let i = 0; i < polSlots.length; i++) {
        const s = polSlots[i];
        // Sit snugly inside the lower 88% of the glowing Gothic window frame
        _dummy.position.set(
            pxToWorldX(s.w.cx),
            pyToWorldY(s.w.cy + s.w.h * 0.07),
            -2.405
        );
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(pwToWorldW(s.w.w * 0.90), phToWorldH(s.w.h * 0.84), 1);
        _dummy.updateMatrix();
        polInst.setMatrixAt(i, _dummy.matrix);

        polMetaArr[i * 4 + 0] = s.charCol;
        polMetaArr[i * 4 + 1] = Math.random();
        polMetaArr[i * 4 + 2] = 0.07 + Math.random() * 0.05; // Gentle tipsy wobble
        polMetaArr[i * 4 + 3] = 0.0; // Alpha tracks live window light brightness!
    }
    polInst.instanceMatrix.needsUpdate = true;

    // -------------------------------------------------------------------------
    // 2. SILHOUETTED RAVERS IN PORTCULLIS HOUSE VIP PENTHOUSE CLUB WINDOWS
    //    Only placed inside the curated Role-2 coloured penthouse windows!
    // -------------------------------------------------------------------------
    const raverSlots = [];
    for (let i = 0; i < raveWindows.length; i++) {
        if (rwRole[i] === 2) {
            raverSlots.push({ winIdx: i, w: raveWindows[i], charCol: raverSlots.length % 4 });
        }
    }

    const raverCount = Math.max(1, raverSlots.length);
    const raverGeo = new THREE.PlaneGeometry(1, 1);
    const raverMetaArr = new Float32Array(raverCount * 4);
    const raverMetaAttr = new THREE.InstancedBufferAttribute(raverMetaArr, 4);
    raverGeo.setAttribute('aMeta', raverMetaAttr);

    const raverMat = new THREE.ShaderMaterial({
        uniforms: {
            tAtlas: { value: createPenthouseRaversAtlas() },
            uTime: { value: 0 },
            uBeatFrame: { value: 0 },
            uMode: { value: 1.0 }
        },
        vertexShader: WindowCharShader.vertexShader,
        fragmentShader: WindowCharShader.fragmentShader,
        transparent: true,
        depthWrite: false
    });
    const raverInst = new THREE.InstancedMesh(raverGeo, raverMat, raverCount);
    raverInst.renderOrder = 3.2;
    rootGroup.add(raverInst);

    for (let i = 0; i < raverSlots.length; i++) {
        const s = raverSlots[i];
        _dummy.position.set(
            pxToWorldX(s.w.cx),
            pyToWorldY(s.w.cy + s.w.h * 0.06),
            -2.395
        );
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(pwToWorldW(s.w.w * 0.88), phToWorldH(s.w.h * 0.86), 1);
        _dummy.updateMatrix();
        raverInst.setMatrixAt(i, _dummy.matrix);

        raverMetaArr[i * 4 + 0] = s.charCol;
        raverMetaArr[i * 4 + 1] = Math.random();
        raverMetaArr[i * 4 + 2] = 0.0;
        raverMetaArr[i * 4 + 3] = 0.92; // Crisp backlit silhouette against coloured club glass!
    }
    raverInst.instanceMatrix.needsUpdate = true;
    raverMetaAttr.needsUpdate = true;

    let lastAlphaSyncMs = 0;

    function update(elapsedTime, beatAccum, cwCur) {
        const beatStep = Math.floor(beatAccum * 2.0) % 2; // Crisp 1/2-beat rave bounce!
        polMat.uniforms.uTime.value = elapsedTime;
        polMat.uniforms.uBeatFrame.value = beatStep;
        raverMat.uniforms.uTime.value = elapsedTime;
        raverMat.uniforms.uBeatFrame.value = beatStep;

        // Sync drunk politician silhouette visibility to their Parliament window's warm light level (10 FPS)
        const nowMs = performance.now();
        if (nowMs - lastAlphaSyncMs >= 100 && cwCur) {
            lastAlphaSyncMs = nowMs;
            let dirty = false;
            for (let i = 0; i < polSlots.length; i++) {
                const lum = cwCur[polSlots[i].winIdx] || 0;
                // Only show silhouette when room light is warmly on (> 0.25)
                const targetAlpha = lum > 0.25 ? Math.min(0.95, (lum - 0.20) * 1.35) : 0.0;
                if (Math.abs(polMetaArr[i * 4 + 3] - targetAlpha) > 0.02) {
                    polMetaArr[i * 4 + 3] = targetAlpha;
                    dirty = true;
                }
            }
            if (dirty) polMetaAttr.needsUpdate = true;
        }
    }

    return { update };
}
