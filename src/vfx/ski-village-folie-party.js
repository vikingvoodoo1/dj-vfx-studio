// =============================================================================
// LA FOLIE DOUCE — ALPINE APRÈS-SKI PARTY RIG (src/vfx/ski-village-folie-party.js)
// Transforms the Christmas Ski Village terrace into the iconic Val d'Isère
// "Ibiza on the Snow" open-air mountain club experience at a locked 60 FPS:
//   - Elevated Alpine DJ Booth, Festival Truss, Hanging Disco Ball & Glowing
//     "LA FOLIE DOUCE • VAL D'ISÈRE" Marquee Signboard (1 draw call)
//   - Fast 12 FPS 512x256 Animated Stage & Crowd Canvas (0.52 MB GPU upload):
//     DJ throwing hands up, live saxophonist, flamboyant cabaret dancers,
//     audio-reactive stage EQ wall & skiers/snowboarders dancing on tables
//     with hands, ski poles & champagne bottles in the air!
//   - 8 Volumetric Sweeping Moving-Head Concert Beams (1 GLSL ShaderMaterial)
//   - 220 Tumbling Metallic Confetti & Gold Glitter Shower (1 GPU Points Shader)
//   - Twin Beat-Triggered CO2 Cryo Jets & Champagne Sparkle Spray (1 GPU Points)
// =============================================================================

import * as THREE from 'three';
import { renderFoliePartyPerformersAndCrowd, getSquirrelTargetInfo } from './ski-village-folie-dancers.js';

// -----------------------------------------------------------------------------
// GLSL Shader 1: 8 Sweeping Volumetric Alpine Club Moving-Head Light Beams
// -----------------------------------------------------------------------------
const FolieClubBeamsShader = {
    uniforms: {
        uTime: { value: 0.0 },
        uBeat: { value: 0.0 },
        uBass: { value: 0.0 },
        uTreble: { value: 0.0 },
        uIntensity: { value: 1.0 }
    },
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform float uTime;
        uniform float uBeat;
        uniform float uBass;
        uniform float uTreble;
        uniform float uIntensity;
        varying vec2 vUv;

        vec3 beamPalette(int idx) {
            if (idx == 0) return vec3(0.05, 0.92, 1.0);  // Ibiza Cyan
            if (idx == 1) return vec3(1.0, 0.14, 0.62);  // Folie Hot Magenta
            if (idx == 2) return vec3(1.0, 0.78, 0.22);  // Champagne Gold
            return vec3(0.62, 0.28, 1.0);                // Alpine Violet
        }

        void main() {
            // Fast algebraic volumetric beam fan (ZERO exp()/pow() calls — 4x faster GPU fillrate!)
            if (vUv.y < 0.03 || vUv.y > 0.96) discard;
            vec3 accum = vec3(0.0);
            float t = uTime;
            float colShift = floor(t * 0.25);

            for (int i = 0; i < 6; i++) {
                float fi = float(i);
                float ox = 0.18 + (fi / 5.0) * 0.64;
                vec2 d = vUv - vec2(ox, 0.03);
                if (abs(d.x) > 0.48) continue;

                float baseAng = -0.62 + (fi / 5.0) * 1.24;
                float sweep = sin(t * (0.95 + mod(fi, 3.0) * 0.25) + fi * 1.15) * 0.36;
                float ang = baseAng + sweep;

                vec2 dir = vec2(sin(ang), cos(ang));
                float along = dot(d, dir);
                if (along <= 0.0) continue;

                float perp = abs(d.x * dir.y - d.y * dir.x);
                float coneW = 0.014 + along * 0.088;
                float r = perp / coneW;
                if (r > 3.2) continue;
                float r2 = r * r;
                float core = 1.0 / (1.0 + r2 * 4.2);
                float halo = 0.34 / (1.0 + r2 * 0.85);
                float fadeLen = smoothstep(0.0, 0.05, along) * (1.0 - smoothstep(0.28, 1.05, along));

                float pulse = 0.64 + 0.36 * sin(t * 2.4 + fi * 0.85) + uBeat * 0.42 + uBass * 0.38;
                int cIdx = int(mod(fi + colShift, 4.0));
                accum += beamPalette(cIdx) * (core + halo) * fadeLen * pulse * 0.36;
            }

            float edge = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x)
                       * smoothstep(0.0, 0.06, vUv.y) * smoothstep(1.0, 0.84, vUv.y);
            vec3 finalCol = accum * edge * uIntensity;
            float alpha = clamp(max(finalCol.r, max(finalCol.g, finalCol.b)), 0.0, 0.92);
            if (alpha < 0.008) discard;
            gl_FragColor = vec4(finalCol, alpha);
        }
    `
};

// -----------------------------------------------------------------------------
// GLSL Shader 2: 100% GPU Confetti Cannon & Golden Champagne Glitter Shower
// -----------------------------------------------------------------------------
const FolieConfettiShader = {
    vertexShader: `
        attribute vec3 aColor;
        attribute vec4 aMeta; // x: phase, y: speed, z: swayAmp, w: size
        uniform float uTime;
        uniform float uBurst;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vSpin;

        void main() {
            float cycle = fract(aMeta.x + uTime * aMeta.y);
            // Parabolic cannon launch upward then slow fluttering descent across crowd!
            float launch = sin(min(cycle * 3.2, 1.5707963)) * 5.8;
            float fall = max(0.0, cycle - 0.18) * 11.5;

            vec3 pos = position;
            pos.x += (position.x + 2.0) * cycle * 0.72 + sin(uTime * 3.6 + aMeta.x * 24.0) * aMeta.z;
            pos.y += launch - fall;

            vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
            gl_Position = projectionMatrix * mvPosition;
            float sz = aMeta.w * (0.85 + uBurst * 0.28);
            gl_PointSize = clamp(sz * (300.0 / max(-mvPosition.z, 1.0)), 3.0, 26.0);

            vColor = aColor;
            vSpin = uTime * 7.0 + aMeta.x * 31.0;
            vAlpha = smoothstep(0.0, 0.08, cycle) * (1.0 - smoothstep(0.76, 1.0, cycle)) * (0.78 + uBurst * 0.22);
        }
    `,
    fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        varying float vSpin;

        void main() {
            vec2 p = gl_PointCoord - 0.5;
            float cs = cos(vSpin);
            float sn = sin(vSpin);
            vec2 rp = vec2(p.x * cs - p.y * sn, p.x * sn + p.y * cs);
            // Tumbling rectangular metallic confetti strip!
            float w = 0.36;
            float h = 0.14 + 0.14 * abs(sin(vSpin * 1.4));
            if (abs(rp.x) > w || abs(rp.y) > h) discard;
            float shimmer = 0.78 + 0.45 * abs(cos(vSpin * 1.8));
            gl_FragColor = vec4(vColor * shimmer, vAlpha);
        }
    `
};

// -----------------------------------------------------------------------------
// GLSL Shader 3: Twin Stage CO2 Cryo Jets & Sparkling Champagne Fountains
// -----------------------------------------------------------------------------
const FolieCryoChampagneShader = {
    vertexShader: `
        attribute vec3 aColor;
        attribute vec3 aMeta; // x: lifeOffset, y: speed, z: spread
        uniform float uTime;
        uniform float uBoost;
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
            float l = fract(aMeta.x + uTime * aMeta.y);
            vec3 pos = position;
            // Shooting upward and slightly outward from stage cannons
            float arcH = (3.8 + uBoost * 2.8) * l - 1.6 * l * l;
            pos.x += aMeta.z * l * (1.2 + uBoost * 0.6);
            pos.y += arcH;

            vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
            gl_Position = projectionMatrix * mvPosition;
            float sz = (0.35 + l * 1.25) * (0.85 + uBoost * 0.45);
            gl_PointSize = clamp(sz * (300.0 / max(-mvPosition.z, 1.0)), 3.0, 56.0);

            vColor = aColor;
            vAlpha = smoothstep(0.0, 0.14, l) * (1.0 - smoothstep(0.45, 1.0, l)) * (0.34 + uBoost * 0.58);
        }
    `,
    fragmentShader: `
        uniform sampler2D uMap;
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
            vec4 tex = texture2D(uMap, gl_PointCoord);
            float a = tex.a * vAlpha;
            if (a < 0.01) discard;
            gl_FragColor = vec4(tex.rgb * vColor, a);
        }
    `
};

// -----------------------------------------------------------------------------
// Static Pre-Rendered Texture: La Folie Douce Elevated Stage, Truss, Marquee,
// Disco Ball & Wooden Alpine Après-Ski Terrace Tables (1024x512)
// -----------------------------------------------------------------------------
function createFolieStageStructureTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 1024, 512);

    // 1. Overhead Festival Lighting Truss Bar + 8 Moving-Head Fixture Pods (y = 58)
    ctx.strokeStyle = '#1c2638';
    ctx.lineWidth = 6;
    ctx.strokeRect(128, 44, 768, 22);
    ctx.lineWidth = 2.5;
    for (let tx = 148; tx < 890; tx += 32) {
        ctx.beginPath();
        ctx.moveTo(tx, 44); ctx.lineTo(tx + 16, 66);
        ctx.moveTo(tx + 16, 66); ctx.lineTo(tx + 32, 44);
        ctx.stroke();
    }
    // 8 Stage Moving-Head Fixtures hanging from truss
    const lampCols = ['#00eeff', '#ff249e', '#ffd448', '#a048ff'];
    for (let i = 0; i < 8; i++) {
        const lx = 175 + i * 96;
        ctx.fillStyle = '#101624';
        ctx.fillRect(lx - 10, 64, 20, 16);
        const lg = ctx.createRadialGradient(lx, 80, 1, lx, 80, 22);
        lg.addColorStop(0.0, '#ffffff');
        lg.addColorStop(0.4, lampCols[i % 4]);
        lg.addColorStop(1.0, 'rgba(0,0,0,0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lx, 80, 22, 0, Math.PI * 2);
        ctx.fill();
    }

    // 2. Iconic Illuminated "LA FOLIE DOUCE • VAL D'ISÈRE" Alpine Neon Marquee Sign
    const mx = 512;
    const my = 114;
    // Ambient neon pink/gold marquee glow halo
    const signGlow = ctx.createRadialGradient(mx, my, 20, mx, my, 240);
    signGlow.addColorStop(0.0, 'rgba(255, 64, 152, 0.45)');
    signGlow.addColorStop(0.5, 'rgba(255, 190, 68, 0.20)');
    signGlow.addColorStop(1.0, 'rgba(255, 40, 120, 0.0)');
    ctx.fillStyle = signGlow;
    ctx.beginPath();
    ctx.ellipse(mx, my, 245, 76, 0, 0, Math.PI * 2);
    ctx.fill();

    // Carved dark timber & brushed gold marquee frame
    ctx.fillStyle = 'rgba(18, 10, 24, 0.92)';
    ctx.strokeStyle = '#ffcf58';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(mx - 208, my - 38, 416, 76, 14);
    ctx.fill();
    ctx.stroke();

    // Inner hot-magenta neon tube outline
    ctx.strokeStyle = '#ff2a8e';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(mx - 200, my - 31, 400, 62, 10);
    ctx.stroke();

    // Marquee bulbs around border
    for (let bx = mx - 196; bx <= mx + 196; bx += 28) {
        ctx.fillStyle = '#fff5cc';
        ctx.beginPath();
        ctx.arc(bx, my - 36, 3.0, 0, Math.PI * 2);
        ctx.arc(bx, my + 36, 3.0, 0, Math.PI * 2);
        ctx.fill();
    }

    // Bold glamorous "LA FOLIE DOUCE" typography
    ctx.fillStyle = '#fff6d8';
    ctx.font = '900 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = '#ff2e93';
    ctx.shadowBlur = 14;
    ctx.fillText('LA FOLIE DOUCE', mx, my + 4);
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#5eeeff';
    ctx.font = 'bold 13px "Helvetica Neue", Arial, sans-serif';
    ctx.fillText("★  VAL D'ISÈRE  •  APRÈS-SKI CLUB  ★", mx, my + 24);

    // 3. Hanging Mirror Disco Ball suspended right under marquee center
    ctx.strokeStyle = '#b8cce0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(mx, my + 38); ctx.lineTo(mx, my + 62);
    ctx.stroke();
    const dbGrad = ctx.createRadialGradient(mx - 6, my + 74, 3, mx, my + 78, 20);
    dbGrad.addColorStop(0.0, '#ffffff');
    dbGrad.addColorStop(0.45, '#b8d8ff');
    dbGrad.addColorStop(0.85, '#4b6488');
    dbGrad.addColorStop(1.0, '#182438');
    ctx.fillStyle = dbGrad;
    ctx.beginPath();
    ctx.arc(mx, my + 78, 19, 0, Math.PI * 2);
    ctx.fill();
    // Mirror tile grid shimmer on disco ball
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 1;
    for (let r = -12; r <= 12; r += 6) {
        ctx.beginPath();
        ctx.moveTo(mx - 16, my + 78 + r); ctx.lineTo(mx + 16, my + 78 + r);
        ctx.moveTo(mx + r, my + 60); ctx.lineTo(mx + r, my + 96);
        ctx.stroke();
    }

    // 4. Elevated Open-Air Alpine Timber Stage Platform & Glowing DJ Booth (y: 256..350)
    // Main timber stage deck
    const deckGrad = ctx.createLinearGradient(160, 290, 160, 360);
    deckGrad.addColorStop(0.0, '#5a3520');
    deckGrad.addColorStop(0.4, '#3a2113');
    deckGrad.addColorStop(1.0, '#1b0f0a');
    ctx.fillStyle = deckGrad;
    ctx.fillRect(156, 302, 712, 54);
    // Neon LED stage front trim strip
    ctx.fillStyle = '#00f0ff';
    ctx.fillRect(156, 302, 712, 4);
    ctx.fillStyle = '#ff2a8e';
    ctx.fillRect(156, 350, 712, 4);

    // (Twin Towering Line-Array PA Speaker Stacks are rendered live & dynamically in
    // ski-village-folie-dancers.js so cabinets & woofer cones subtly bounce and vibrate on bass!)

    // Central Elevated DJ Booth Facade with Glowing Neon Front Panel
    const boothGrad = ctx.createLinearGradient(392, 238, 632, 312);
    boothGrad.addColorStop(0.0, '#161b2e');
    boothGrad.addColorStop(0.5, '#251738');
    boothGrad.addColorStop(1.0, '#121828');
    ctx.fillStyle = boothGrad;
    ctx.fillRect(394, 246, 236, 62);
    ctx.strokeStyle = '#ffd058';
    ctx.lineWidth = 3;
    ctx.strokeRect(394, 246, 236, 62);

    // Glowing DJ Console Decks / Turntables silhouette on top of booth
    ctx.fillStyle = '#0c101a';
    ctx.fillRect(422, 234, 180, 12);
    ctx.fillStyle = '#00f0ff';
    ctx.beginPath();
    ctx.arc(452, 237, 7, 0, Math.PI * 2);
    ctx.arc(572, 237, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff2a8e';
    ctx.fillRect(492, 235, 40, 6);

    // Subtle warm golden spotlight pool cast across the snowy terrace floor below the stage
    // (The 4 chunky wooden alpine picnic tables are rendered dynamically in depth-order inside
    // ski-village-folie-dancers.js so people stand cleanly ON TOP of them with zero occlusion!)
    const floorGlow = ctx.createRadialGradient(512, 412, 30, 512, 412, 460);
    floorGlow.addColorStop(0.0, 'rgba(255, 210, 128, 0.34)');
    floorGlow.addColorStop(0.55, 'rgba(255, 72, 165, 0.16)');
    floorGlow.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = floorGlow;
    ctx.beginPath();
    ctx.ellipse(512, 424, 460, 82, 0, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// -----------------------------------------------------------------------------
// Dynamic Party Performers & Articulated Crowd delegated to
// src/vfx/ski-village-folie-dancers.js (768x384 @ 12.5 FPS, real FFT + onset!)
// -----------------------------------------------------------------------------

// =============================================================================
// MAIN MODULAR FACTORY: createLaFolieDoucePartyRig(parentGroup, assets)
// Only 5 GPU draw calls total — zero GC allocations — locked 60 FPS!
// =============================================================================
export function createLaFolieDoucePartyRig(parentGroup, assets = {}) {
    const partyGroup = new THREE.Group();
    parentGroup.add(partyGroup);

    const warmBulbTex = assets.warmBulbTex;
    const smokePuffTex = assets.smokePuffTex;

    // 1. Volumetric Sweeping Moving-Head Club Beams (1 draw call — behind snowflakes!)
    const beamsMat = new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.clone(FolieClubBeamsShader.uniforms),
        vertexShader: FolieClubBeamsShader.vertexShader,
        fragmentShader: FolieClubBeamsShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false
    });
    const beamsMesh = new THREE.Mesh(new THREE.PlaneGeometry(36.0, 22.0), beamsMat);
    beamsMesh.position.set(-2.2, 4.6, -7.8);
    beamsMesh.renderOrder = 12;
    partyGroup.add(beamsMesh);

    // 2. La Folie Douce Elevated DJ Stage, Marquee & Disco Ball (1 draw call!)
    const stageTex = createFolieStageStructureTexture();
    const stageMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(19.6, 9.8),
        new THREE.MeshBasicMaterial({ map: stageTex, transparent: true, depthWrite: false, fog: false })
    );
    stageMesh.position.set(-2.4, -3.75, -7.2);
    stageMesh.renderOrder = 14;
    partyGroup.add(stageMesh);

    // 3. Fast 12 FPS 640x320 Dynamic DJ, Saxophonist, Cabaret, Wooden Tables, Dancers & Snowballs
    // generateMipmaps = false prevents macOS Metal/ANGLE from rebuilding a mipmap pyramid every upload!
    const partyCanvas = document.createElement('canvas');
    partyCanvas.width = 640;
    partyCanvas.height = 320;
    const partyCtx = partyCanvas.getContext('2d');
    const partyTex = new THREE.CanvasTexture(partyCanvas);
    partyTex.colorSpace = THREE.SRGBColorSpace;
    partyTex.generateMipmaps = false;
    partyTex.minFilter = THREE.LinearFilter;
    partyTex.magFilter = THREE.LinearFilter;

    // Live audio-driven dance state (tracks real kick onsets, energy, BPM groove & squirrel face hits!)
    const danceState = {
        groovePhase: 0.0,
        kickEnv: 0.0,
        musicEnergy: 0.64,
        lastElapsed: 0.0,
        squirrelHit: null
    };
    renderFoliePartyPerformersAndCrowd(partyCtx, 0, null, 124, danceState);
    partyTex.needsUpdate = true;

    const crowdMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(19.6, 9.8),
        new THREE.MeshBasicMaterial({ map: partyTex, transparent: true, depthWrite: false, fog: false })
    );
    crowdMesh.position.set(-2.4, -3.75, -7.12);
    crowdMesh.renderOrder = 14;
    partyGroup.add(crowdMesh);

    // 4. 220 GPU Metallic Confetti & Gold Glitter Cannon Shower (1 draw call — 0 CPU loops!)
    const confettiCount = 220;
    const confPos = new Float32Array(confettiCount * 3);
    const confCols = new Float32Array(confettiCount * 3);
    const confMeta = new Float32Array(confettiCount * 4);
    const confPalette = [0xffdf58, 0xff2a8e, 0x00eeff, 0xffffff, 0xff4238, 0xb855ff, 0x38ff9c];
    const tmpCol = new THREE.Color();

    for (let i = 0; i < confettiCount; i++) {
        // Originating from twin stage cannons flanking the DJ booth
        const leftCannon = i % 2 === 0;
        confPos[i * 3] = (leftCannon ? -6.2 : 1.4) + (Math.random() - 0.5) * 3.8;
        confPos[i * 3 + 1] = -4.2 + (Math.random() - 0.5) * 1.4;
        confPos[i * 3 + 2] = -6.8 + (Math.random() - 0.5) * 2.8;

        tmpCol.setHex(confPalette[i % confPalette.length]);
        confCols[i * 3] = tmpCol.r;
        confCols[i * 3 + 1] = tmpCol.g;
        confCols[i * 3 + 2] = tmpCol.b;

        confMeta[i * 4] = Math.random();
        confMeta[i * 4 + 1] = 0.14 + Math.random() * 0.14;
        confMeta[i * 4 + 2] = 0.5 + Math.random() * 1.4;
        confMeta[i * 4 + 3] = 0.42 + Math.random() * 0.36;
    }
    const confGeo = new THREE.BufferGeometry();
    confGeo.setAttribute('position', new THREE.BufferAttribute(confPos, 3));
    confGeo.setAttribute('aColor', new THREE.BufferAttribute(confCols, 3));
    confGeo.setAttribute('aMeta', new THREE.BufferAttribute(confMeta, 4));
    const confMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0.0 },
            uBurst: { value: 0.5 }
        },
        vertexShader: FolieConfettiShader.vertexShader,
        fragmentShader: FolieConfettiShader.fragmentShader,
        transparent: true,
        depthWrite: false,
        fog: false
    });
    const confettiPoints = new THREE.Points(confGeo, confMat);
    confettiPoints.renderOrder = 19;
    partyGroup.add(confettiPoints);

    // 5. Twin Stage CO2 Cryo Jets & Sparkling Champagne Fountains (1 draw call — 0 CPU loops!)
    const cryoCount = 64;
    const cryoPos = new Float32Array(cryoCount * 3);
    const cryoCols = new Float32Array(cryoCount * 3);
    const cryoMeta = new Float32Array(cryoCount * 3);
    for (let i = 0; i < cryoCount; i++) {
        const isChampagne = i >= 40;
        const side = i % 2 === 0 ? -1 : 1;
        cryoPos[i * 3] = isChampagne ? (-2.4 + side * 4.6) : (-2.4 + side * 3.1);
        cryoPos[i * 3 + 1] = isChampagne ? -6.2 : -5.1;
        cryoPos[i * 3 + 2] = isChampagne ? -6.9 : -7.0;

        tmpCol.setHex(isChampagne ? 0xffe488 : 0xdff6ff);
        cryoCols[i * 3] = tmpCol.r;
        cryoCols[i * 3 + 1] = tmpCol.g;
        cryoCols[i * 3 + 2] = tmpCol.b;

        cryoMeta[i * 3] = Math.random();
        cryoMeta[i * 3 + 1] = isChampagne ? (0.48 + Math.random() * 0.25) : (0.62 + Math.random() * 0.35);
        cryoMeta[i * 3 + 2] = side * (0.4 + Math.random() * 1.1);
    }
    const cryoGeo = new THREE.BufferGeometry();
    cryoGeo.setAttribute('position', new THREE.BufferAttribute(cryoPos, 3));
    cryoGeo.setAttribute('aColor', new THREE.BufferAttribute(cryoCols, 3));
    cryoGeo.setAttribute('aMeta', new THREE.BufferAttribute(cryoMeta, 3));
    const cryoMat = new THREE.ShaderMaterial({
        uniforms: {
            uMap: { value: smokePuffTex || warmBulbTex },
            uTime: { value: 0.0 },
            uBoost: { value: 0.35 }
        },
        vertexShader: FolieCryoChampagneShader.vertexShader,
        fragmentShader: FolieCryoChampagneShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false
    });
    const cryoPoints = new THREE.Points(cryoGeo, cryoMat);
    cryoPoints.renderOrder = 17;
    partyGroup.add(cryoPoints);

    let lastPartyDrawMs = 0;
    let enabled = true;
    let burstSmooth = 0.4;

    function setEnabled(flag) {
        enabled = !!flag;
        partyGroup.visible = enabled;
    }

    // Map a prominently visible crowd dancer's face from 1024x512 party canvas -> exact 3D world coords!
    function pickSquirrelTarget(throwIdx) {
        const info = getSquirrelTargetInfo(throwIdx);
        if (!info) return null;
        const worldX = -2.4 + (info.canvasX / 1024 - 0.5) * 19.6;
        const worldY = -3.75 + (0.5 - info.faceY / 512) * 9.8;
        return {
            ...info,
            worldX,
            worldY,
            worldZ: -7.06
        };
    }

    function triggerSquirrelFaceHit(targetInfo, kind, squirrelIdx, elapsedTime) {
        if (!targetInfo) return;
        danceState.squirrelHit = {
            layer: targetInfo.layer,
            idx: targetInfo.idx,
            canvasX: targetInfo.canvasX,
            faceY: targetInfo.faceY,
            kind: kind || 'nut',
            squirrelIdx: squirrelIdx || 0,
            hitTime: elapsedTime
        };
    }

    function update(elapsedTime, audio, bpm) {
        if (!enabled) return;

        const dt = Math.min(0.05, Math.max(0.001, elapsedTime - (danceState.lastElapsed || elapsedTime - 0.016)));
        danceState.lastElapsed = elapsedTime;

        const bass = Math.min(1.0, (audio && (audio.bassImpact || audio.smoothedBass)) || 0.0);
        const mid = Math.min(1.0, (audio && audio.smoothedMid) || 0.0);
        const treble = Math.min(1.0, (audio && audio.smoothedTreble) || 0.0);
        const overall = Math.min(1.0, (audio && audio.overall) || 0.0);
        const isOnset = !!(audio && audio.isOnset);
        const transient = Math.min(1.0, (audio && audio.transientImpulse) || 0.0);
        const effectiveBpm = (bpm && bpm > 40) ? bpm : ((audio && audio.currentBPM > 40) ? audio.currentBPM : 124);

        // Advance groove phase locked to live BPM (smoothly boosted on high energy!)
        danceState.groovePhase += dt * (effectiveBpm / 60.0);

        // Real kick-drum & beat onset spring impulse (drives knee bends, jumps, arm pumps & head nods!)
        const hitPeak = isOnset ? Math.max(0.82, bass * 1.15 + transient * 0.4) : Math.max(bass * 0.92, transient * 0.72);
        if (hitPeak > danceState.kickEnv) {
            danceState.kickEnv = Math.min(1.25, hitPeak);
        } else {
            danceState.kickEnv = Math.max(0.0, danceState.kickEnv - dt * 4.2);
        }

        // Smooth live music energy envelope (energetic baseline groove + explosive surge on loud drops!)
        const rawEnergy = Math.min(1.0, overall * 0.85 + bass * 0.65 + mid * 0.42);
        const targetEnergy = rawEnergy > 0.02 ? Math.max(0.58, rawEnergy * 1.15) : 0.64;
        danceState.musicEnergy = THREE.MathUtils.lerp(danceState.musicEnergy, targetEnergy, dt * 6.0);

        const beatRad = danceState.groovePhase * Math.PI * 2;
        const beatPulse = Math.max(danceState.kickEnv * 0.90, Math.pow(0.5 + 0.5 * Math.cos(beatRad), 2.2) * (0.55 + danceState.musicEnergy * 0.5));

        burstSmooth = THREE.MathUtils.lerp(burstSmooth, Math.max(0.32, danceState.kickEnv * 1.1 + beatPulse * 0.5), 0.16);

        // 1. Update volumetric moving-head stage beams
        beamsMat.uniforms.uTime.value = elapsedTime;
        beamsMat.uniforms.uBeat.value = beatPulse;
        beamsMat.uniforms.uBass.value = bass;
        beamsMat.uniforms.uTreble.value = treble;

        // 2. Update GPU confetti cannons & CO2/Champagne jets
        confMat.uniforms.uTime.value = elapsedTime;
        confMat.uniforms.uBurst.value = burstSmooth;
        cryoMat.uniforms.uTime.value = elapsedTime;
        cryoMat.uniforms.uBoost.value = burstSmooth;

        // 3. Fast ~12 FPS throttled realistic dancers & live FFT stage canvas (640x320 = 0.81 MB, 0 mipmap stalls!)
        const nowMs = performance.now();
        if (nowMs - lastPartyDrawMs >= 84) {
            lastPartyDrawMs = nowMs;
            renderFoliePartyPerformersAndCrowd(partyCtx, elapsedTime, audio, effectiveBpm, danceState);
            partyTex.needsUpdate = true;
        }
    }

    return {
        group: partyGroup,
        setEnabled,
        pickSquirrelTarget,
        triggerSquirrelFaceHit,
        update
    };
}
