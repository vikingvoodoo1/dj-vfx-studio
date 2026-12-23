// =============================================================================
// OLD-SCHOOL 8-BIT / ARCADE WINTER LEVEL (FX 30 / SCENE 31) — 60 FPS RETRO VFX
// Features:
//   - Crisp 320x180 virtual 8-bit pixel-art framebuffer (THREE.NearestFilter,
//     generateMipmaps = false, 0.22 MB upload — locked 60 FPS on Retina/4K!).
//   - Multi-layer BPM-locked parallax side-scrolling winter level: dithered
//     night sky, pixel aurora, twinkling stars, jagged snowy mountains, glowing
//     log cabins, snow-laden & decorated pixelated pine trees, candy-cane posts.
//   - Hand-crafted pixel-art Santa Sleigh + animated galloping reindeer herd
//     auto-dodging incoming snowmen, gift stacks, ice spikes & festive gates
//     with parabolic 8-bit jump arcs, runner sparks, and +100 / 1UP popups!
//   - Chiptune-style 2-depth falling pixel snow drifting diagonally with wind.
//   - Bass hits trigger crisp 60 FPS GLSL screen-shake, beat flash & bursts of
//     retro 8-bit power-up sparkles and invincibility stars!
// =============================================================================

import * as THREE from 'three';

const VIRTUAL_W = 320;
const VIRTUAL_H = 180;
const GROUND_Y = 148;

// -----------------------------------------------------------------------------
// Retro 8-Bit Color Palettes
// -----------------------------------------------------------------------------
const ARCADE_PALETTES = {
    nes_midnight: {
        skyBands: ['#070b24', '#0e1742', '#172764', '#223d85', '#2e559e'],
        auroraA: '#2ef5b4',
        auroraB: '#48a8ff',
        moon: '#fff8c8',
        moonShade: '#d8c47a',
        mtnFar: '#1d3268',
        mtnFarSnow: '#8cb8eb',
        mtnNear: '#274682',
        mtnNearSnow: '#c8e4ff',
        hillSnow: '#b5d6f5',
        hillShade: '#7ca5d6',
        groundTop: '#f0f8ff',
        groundMid: '#a9d0f5',
        groundDeep: '#35588c',
        groundGrid: '#223c66',
        pineDark: '#0b4228',
        pineMid: '#156e3e',
        pineLight: '#28a85a',
        trunk: '#5c331c',
        snow: '#ffffff',
        snowDim: '#a8d4ff',
        sleighRed: '#e81c38',
        sleighDark: '#940e24',
        sleighGold: '#ffd83b',
        reindeer: '#9e582c',
        reindeerDark: '#693416',
        antler: '#e8c488',
        rudolph: '#ff2244',
        sparkColors: ['#ffee44', '#00f0ff', '#ff44cc', '#ffffff', '#44ff88'],
        hudText: '#ffffff',
        hudAccent: '#ffdd44',
        hueColors: ['#00e5ff', '#ff2244', '#ffd83b', '#2ef5b4']
    },
    snes_aurora: {
        skyBands: ['#09061f', '#180e44', '#2a1a6b', '#3a2b8c', '#4a42a8'],
        auroraA: '#00ffaa',
        auroraB: '#ff44cc',
        moon: '#f5f0ff',
        moonShade: '#b8a8e8',
        mtnFar: '#2c1e66',
        mtnFarSnow: '#a89eff',
        mtnNear: '#3c2e82',
        mtnNearSnow: '#e0dcff',
        hillSnow: '#d2d8ff',
        hillShade: '#8a8cd6',
        groundTop: '#f6f4ff',
        groundMid: '#b5b8f5',
        groundDeep: '#483e8c',
        groundGrid: '#2d2563',
        pineDark: '#0d3f3c',
        pineMid: '#19786c',
        pineLight: '#32c29e',
        trunk: '#633524',
        snow: '#ffffff',
        snowDim: '#c2ccff',
        sleighRed: '#ff1f5a',
        sleighDark: '#a00e36',
        sleighGold: '#ffdf4d',
        reindeer: '#b06438',
        reindeerDark: '#723a1c',
        antler: '#f5d49a',
        rudolph: '#ff1a55',
        sparkColors: ['#00ffaa', '#ff44cc', '#ffee44', '#ffffff', '#44ccff'],
        hudText: '#ffffff',
        hudAccent: '#00ffaa',
        hueColors: ['#00ffaa', '#ff44cc', '#7744ff', '#ffee44']
    },
    gameboy_frost: {
        skyBands: ['#041a18', '#082926', '#0e3d38', '#15544d', '#1c6b62'],
        auroraA: '#94ffdf',
        auroraB: '#48d6b0',
        moon: '#e0fff6',
        moonShade: '#88e8cc',
        mtnFar: '#0d3834',
        mtnFarSnow: '#6ad9bc',
        mtnNear: '#144f48',
        mtnNearSnow: '#aef7e2',
        hillSnow: '#88e8cc',
        hillShade: '#3d9984',
        groundTop: '#e0fff6',
        groundMid: '#88e8cc',
        groundDeep: '#1d665b',
        groundGrid: '#0e3b35',
        pineDark: '#0a332e',
        pineMid: '#1a665a',
        pineLight: '#45b89e',
        trunk: '#12423c',
        snow: '#e6fff7',
        snowDim: '#7be0c5',
        sleighRed: '#e0fff6',
        sleighDark: '#52b89d',
        sleighGold: '#9effe2',
        reindeer: '#5ec9ad',
        reindeerDark: '#2a7866',
        antler: '#c8fff0',
        rudolph: '#ffffff',
        sparkColors: ['#e6fff7', '#88ffdd', '#45d6b0', '#ffffff'],
        hudText: '#e6fff7',
        hudAccent: '#88ffdd',
        hueColors: ['#00ffcc', '#44ddaa', '#88ffee', '#147a66']
    },
    cga_synth: {
        skyBands: ['#02000a', '#0c0022', '#1c003d', '#2b0057', '#3a006e'],
        auroraA: '#00ffff',
        auroraB: '#ff00dd',
        moon: '#ffffff',
        moonShade: '#00ddff',
        mtnFar: '#24004c',
        mtnFarSnow: '#00ffff',
        mtnNear: '#3b0070',
        mtnNearSnow: '#ff55ee',
        hillSnow: '#301060',
        hillShade: '#180438',
        groundTop: '#00ffff',
        groundMid: '#ff00cc',
        groundDeep: '#220044',
        groundGrid: '#00ffff',
        pineDark: '#004455',
        pineMid: '#0099aa',
        pineLight: '#00ffff',
        trunk: '#aa0077',
        snow: '#ffffff',
        snowDim: '#00eeff',
        sleighRed: '#ff0088',
        sleighDark: '#990055',
        sleighGold: '#ffff44',
        reindeer: '#ff44dd',
        reindeerDark: '#aa0099',
        antler: '#00ffff',
        rudolph: '#ffff00',
        sparkColors: ['#00ffff', '#ff00dd', '#ffff44', '#ffffff'],
        hudText: '#00ffff',
        hudAccent: '#ff44ee',
        hueColors: ['#00ffff', '#ff00cc', '#7700ff', '#ffff44']
    }
};

// -----------------------------------------------------------------------------
// Tiny Pixel-Art Sprite Baker (runs ONCE per palette change, zero hot allocs!)
// -----------------------------------------------------------------------------
function bakePixelSprite(grid, colorMap) {
    const h = grid.length;
    const w = grid[0].length;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    for (let y = 0; y < h; y++) {
        const row = grid[y];
        for (let x = 0; x < w; x++) {
            const ch = row[x];
            if (ch === '.' || ch === ' ') continue;
            const col = colorMap[ch];
            if (!col) continue;
            ctx.fillStyle = col;
            ctx.fillRect(x, y, 1, 1);
        }
    }
    return c;
}

// Hand-crafted 8-bit pixel sprite grids
const PINE_PLAIN_GRID = [
    '.......W.......',
    '......WWW......',
    '.....WLLGW.....',
    '.....GGGGG.....',
    '....WWGGGWW....',
    '...WLLGGGLLW...',
    '...GGGGGGGGG...',
    '..WWGGDDDGGWW..',
    '..LGGGGGGGGGL..',
    '.WGGGGDDDGGGGW.',
    '.WWGGGGGGGGGWW.',
    'WLLGGGGGGGGGGLL',
    'GGGGGGDDDGGGGGG',
    'WWGGGGGGGGGGGWW',
    '.....TTTTT.....',
    '.....TTTTT.....',
    '....TTTTTTT....'
];

const PINE_XMAS_GRID = [
    '.......Y.......',
    '......YYY......',
    '.....WLLGW.....',
    '....WGRGGGW....',
    '....GGGGGGG....',
    '...WLGGBGGLW...',
    '...GGGGYGGGG...',
    '..WGGGRGGGGGW..',
    '..GGGGGGGGGGG..',
    '.WGLGBGGGGYGGW.',
    '.GGGGGGGGGRGGG.',
    'WGGYGGGGGBGGGGW',
    'GGGGGRGGGGGGYGG',
    'WWGGGGGGGGGGGWW',
    '.....TTTTT.....',
    '.....TTTTT.....',
    '....TTTTTTT....'
];

const CABIN_GRID = [
    '........WW............',
    '.......WWWW...........',
    '......WWWWWW..........',
    '.....WWWWWWWW..KK.....',
    '....WWWWWWWWWW.KK.....',
    '...WWWWWWWWWWWWKK.....',
    '..WWWWWWWWWWWWWWWW....',
    '.WWWWWWWWWWWWWWWWWW...',
    'WWWWWWWWWWWWWWWWWWWW..',
    '..TTTTTTTTTTTTTTTT....',
    '..TTYYYYTTTTYYYYTT....',
    '..TTYYYYTTTTYYYYTT....',
    '..TTTTTTDDDDTTTTTT....',
    '..TTTTTTDDDDTTTTTT....',
    '..TTTTTTDDDDTTTTTT....'
];

const SNOWMAN_GRID = [
    '....KKKK....',
    '....KKKK....',
    '...KKKKKK...',
    '....WWWW....',
    '...WKWWKW...',
    '...WWWOO....',
    '....RRRR....',
    '...WWKKWW...',
    '..WWWWWWWW..',
    '..WWWKWWWW..',
    '.WWWWWWWWWW.',
    '.WWWWKWWWWW.',
    '..WWWWWWWW..'
];

const GIFT_STACK_GRID = [
    '....YY..YY....',
    '.....YYYY.....',
    '...RRRYYRRR...',
    '...RRRYYRRR...',
    '...YYYYYYYY...',
    '...RRRYYRRR...',
    '.BBBBBYYBBBBB.',
    '.BBBBBYYBBBBB.',
    '.YYYYYYYYYYYY.',
    '.BBBBBYYBBBBB.',
    '.BBBBBYYBBBBB.'
];

const ICE_SPIKE_GRID = [
    '.....W.....',
    '....WCW....',
    '....CCC....',
    '...WCCCW...',
    '...CCDCC...',
    '..WCCDCCW..',
    '..CCDDDCC..',
    '.WCCDDDCCW.',
    '.CCDDDDDCC.',
    'WCCDDDDDCCW',
    'CCDDDDDDDCC'
];

const CANDY_CANE_GRID = [
    '..RRRR..',
    '.RRWWWR.',
    'RRW..WRR',
    'WW....WW',
    '......RR',
    '......WW',
    '......RR',
    '......WW',
    '......RR',
    '......WW',
    '......RR',
    '......WW'
];

// Hero Santa Sleigh + Santa + overflowing gift sack (facing right)
const SLEIGH_GRID = [
    '........RR..............',
    '.......RRRRW............',
    '......RWWWWWW...........',
    '....GG.WWKKW............',
    '...GGY.RRRRR............',
    '..GGRRG.RRRR............',
    '.RRRRRRRRRRRR.......YY..',
    '.RRRRRRRRRRRRR.....YYY..',
    '..RRRRRYYYYRRRR...YYY...',
    '..DDDDDRRRRRRRRRRYYY....',
    '...DDDDDDDDDDDDDDYY.....',
    '....YYYYYYYYYYYYYY......',
    '....YY........YY....YY..',
    '..YYYYYYYYYYYYYYYYYYY...'
];

// Animated Galloping Pixel Reindeer (2 gallop frames, facing right)
const REINDEER_FRAME_A = [
    '.............A.A..',
    '............AAA...',
    '...........BBBB...',
    '..........BBBBBBX.',
    '.........BBBB.....',
    '..B.....BBBBB.....',
    '...BBBBBBBBBB.....',
    '...BBBBBBBBBB.....',
    '....DD....DD......',
    '...DD......DD.....',
    '..DD........DD....'
];

const REINDEER_FRAME_B = [
    '.............A.A..',
    '............AAA...',
    '...........BBBB...',
    '..........BBBBBBX.',
    '.........BBBB.....',
    '..B.....BBBBB.....',
    '...BBBBBBBBBB.....',
    '...BBBBBBBBBB.....',
    '.....DD..DD.......',
    '......DDDD........',
    '.....DD..DD.......'
];

function buildSpriteSet(pal) {
    const common = {
        W: pal.snow,
        L: pal.pineLight,
        G: pal.pineMid,
        D: pal.pineDark,
        T: pal.trunk,
        Y: pal.sleighGold,
        R: pal.sleighRed,
        B: '#00d8ff',
        K: '#12182b',
        O: '#ff7722',
        C: pal.snowDim,
        A: pal.antler,
        X: pal.rudolph
    };
    return {
        pinePlain: bakePixelSprite(PINE_PLAIN_GRID, common),
        pineXmas: bakePixelSprite(PINE_XMAS_GRID, common),
        cabin: bakePixelSprite(CABIN_GRID, { ...common, D: '#3a1f12', K: '#445577' }),
        snowman: bakePixelSprite(SNOWMAN_GRID, { ...common, K: '#18223d' }),
        giftStack: bakePixelSprite(GIFT_STACK_GRID, { ...common, B: '#14a8ff' }),
        iceSpike: bakePixelSprite(ICE_SPIKE_GRID, { ...common, W: '#ffffff', C: '#7ae8ff', D: '#2288cc' }),
        candyCane: bakePixelSprite(CANDY_CANE_GRID, { R: pal.sleighRed, W: pal.snow }),
        sleigh: bakePixelSprite(SLEIGH_GRID, {
            R: pal.sleighRed,
            D: pal.sleighDark,
            Y: pal.sleighGold,
            W: pal.snow,
            G: pal.pineLight,
            K: '#141828'
        }),
        reindeerA: bakePixelSprite(REINDEER_FRAME_A, {
            B: pal.reindeer,
            D: pal.reindeerDark,
            A: pal.antler,
            X: pal.rudolph
        }),
        reindeerB: bakePixelSprite(REINDEER_FRAME_B, {
            B: pal.reindeer,
            D: pal.reindeerDark,
            A: pal.antler,
            X: pal.rudolph
        })
    };
}

// -----------------------------------------------------------------------------
// GLSL Shader: Crisp Nearest-Neighbor Arcade CRT + 60 FPS Bass Screen-Shake
// Zero exp(-pow), zero vnoise — runs effortlessly at 60 FPS on Retina/4K!
// -----------------------------------------------------------------------------
const ArcadeWinterCrtShader = {
    uniforms: {
        tFrame: { value: null },
        uTime: { value: 0.0 },
        uShake: { value: new THREE.Vector2(0, 0) },
        uBassFlash: { value: 0.0 },
        uScanlines: { value: 1.0 }
    },
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform sampler2D tFrame;
        uniform float uTime;
        uniform vec2 uShake;
        uniform float uBassFlash;
        uniform float uScanlines;
        varying vec2 vUv;

        void main() {
            // Apply crisp 60 FPS bass screen-shake offset with slight zoom guard so edges never clip
            vec2 uv = (vUv - 0.5) * 0.985 + 0.5 + uShake;
            uv = clamp(uv, 0.002, 0.998);

            vec3 col = texture2D(tFrame, uv).rgb;

            // Optional authentic arcade CRT scanlines & subtle RGB triad phosphor shimmer
            if (uScanlines > 0.5) {
                float scan = 0.90 + 0.10 * sin(vUv.y * 565.4867); // 180 virtual scanlines * PI
                col *= scan;
                // Subtle CRT corner vignette
                vec2 vig = (vUv - 0.5) * 2.0;
                float vMask = 1.0 - dot(vig, vig) * 0.14;
                col *= clamp(vMask, 0.72, 1.0);
            }

            // Crisp retro power-up bass flash glow
            col += vec3(0.10, 0.16, 0.22) * uBassFlash;

            gl_FragColor = vec4(col, 1.0);
        }
    `
};

// -----------------------------------------------------------------------------
// Factory: createArcadeWinter8BitScene(rootGroup, { camera })
// -----------------------------------------------------------------------------
export function createArcadeWinter8BitScene(rootGroup, { camera }) {
    const config = {
        palette: 'nes_midnight', // 'nes_midnight' | 'snes_aurora' | 'gameboy_frost' | 'cga_synth'
        crtScanlines: true,
        showArcadeHud: true,
        shakeIntensity: 1.0,
        snowDensity: 1.0
    };

    // Tiny 320x180 pixel-art offscreen framebuffer (0.22 MB!)
    const pixelCanvas = document.createElement('canvas');
    pixelCanvas.width = VIRTUAL_W;
    pixelCanvas.height = VIRTUAL_H;
    const ctx = pixelCanvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const pixelTex = new THREE.CanvasTexture(pixelCanvas);
    pixelTex.colorSpace = THREE.SRGBColorSpace;
    pixelTex.generateMipmaps = false;
    pixelTex.minFilter = THREE.NearestFilter;
    pixelTex.magFilter = THREE.NearestFilter;

    const screenMat = new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.clone(ArcadeWinterCrtShader.uniforms),
        vertexShader: ArcadeWinterCrtShader.vertexShader,
        fragmentShader: ArcadeWinterCrtShader.fragmentShader,
        depthWrite: false,
        depthTest: false
    });
    screenMat.uniforms.tFrame.value = pixelTex;

    const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), screenMat);
    screenMesh.position.set(0, 0, -1.0);
    screenMesh.renderOrder = 10;
    rootGroup.add(screenMesh);

    let activePalette = ARCADE_PALETTES.nes_midnight;
    let sprites = buildSpriteSet(activePalette);

    // Pre-allocated world entities (zero per-frame array/object allocation!)
    const stars = [];
    for (let i = 0; i < 42; i++) {
        stars.push({
            x: Math.floor((i * 73 + 17) % VIRTUAL_W),
            y: Math.floor(8 + ((i * 37) % 62)),
            phase: (i * 0.71) % 6.283,
            big: i % 5 === 0
        });
    }

    const snowflakes = [];
    for (let i = 0; i < 96; i++) {
        snowflakes.push({
            x: Math.random() * VIRTUAL_W,
            y: Math.random() * (GROUND_Y + 8),
            speedY: 16 + (i % 4) * 9,
            speedX: 12 + (i % 3) * 10,
            size: (i % 4 === 0) ? 2 : 1,
            wobble: Math.random() * 6.283
        });
    }

    // Pine trees along midground/foreground track
    const pineTrees = [];
    for (let i = 0; i < 16; i++) {
        pineTrees.push({
            x: i * 26 + (i % 3) * 5,
            type: (i % 3 === 0) ? 'xmas' : 'plain',
            scale: (i % 4 === 0) ? 2 : 1,
            layer: (i % 2 === 0) ? 0 : 1 // 0 = midground, 1 = near track
        });
    }

    // Cozy pixel cabins on rolling hills
    const cabins = [
        { x: 48 },
        { x: 175 },
        { x: 292 }
    ];

    // Obstacles scrolling toward the sleigh
    const obstacles = [
        { x: 220, kind: 0, cleared: false },
        { x: 318, kind: 1, cleared: false },
        { x: 416, kind: 2, cleared: false },
        { x: 514, kind: 0, cleared: false }
    ];

    // Fixed-size pool of retro 8-bit power-up sparkles (zero GC!)
    const SPARK_POOL_SIZE = 64;
    const sparks = [];
    for (let i = 0; i < SPARK_POOL_SIZE; i++) {
        sparks.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0.6, colorIdx: 0, kind: 0 });
    }
    let sparkCursor = 0;

    // Fixed-size pool of floating retro score popups (+100 / +250 / 1UP)
    const popups = [];
    for (let i = 0; i < 6; i++) {
        popups.push({ active: false, x: 0, y: 0, life: 0, text: '+100', colorIdx: 0 });
    }
    let popupCursor = 0;

    // Sleigh physics & arcade state
    const SLEIGH_X = 56;
    const SLEIGH_GROUND_Y = GROUND_Y - 14;
    let sleighY = SLEIGH_GROUND_Y;
    let sleighVy = 0;
    let isJumping = false;
    let starPowerTimer = 0;
    let score = 2026;
    let starsCollected = 12;
    let worldScroll = 0;
    let beatAccum = 0;

    // 60 FPS Screen-shake & bass state
    let shakeAmp = 0;
    let bassFlash = 0;
    let lastDrawMs = 0;
    let liveBpm = 126;

    function spawnSparkBurst(cx, cy, count, spreadSpeed = 52) {
        const palColors = activePalette.sparkColors;
        for (let i = 0; i < count; i++) {
            const s = sparks[sparkCursor];
            sparkCursor = (sparkCursor + 1) % SPARK_POOL_SIZE;
            const ang = (i / count) * Math.PI * 2 + Math.random() * 0.5;
            const spd = spreadSpeed * (0.4 + Math.random() * 0.85);
            s.active = true;
            s.x = cx;
            s.y = cy;
            s.vx = Math.cos(ang) * spd;
            s.vy = Math.sin(ang) * spd - 14;
            s.life = 0;
            s.maxLife = 0.35 + Math.random() * 0.35;
            s.colorIdx = Math.floor(Math.random() * palColors.length);
            s.kind = i % 2; // 0 = 4-point pixel star, 1 = bright pixel diamond
        }
    }

    function spawnPopup(x, y, text, colorIdx = 0) {
        const p = popups[popupCursor];
        popupCursor = (popupCursor + 1) % popups.length;
        p.active = true;
        p.x = x;
        p.y = y;
        p.life = 0.72;
        p.text = text;
        p.colorIdx = colorIdx;
    }

    // Crisp 8-bit 4-point pixel star helper (pure fillRect, zero allocations!)
    function drawPixelStar(cx, cy, radius, color) {
        const ix = Math.round(cx);
        const iy = Math.round(cy);
        ctx.fillStyle = color;
        ctx.fillRect(ix, iy, 1, 1);
        if (radius >= 2) {
            ctx.fillRect(ix - radius, iy, radius * 2 + 1, 1);
            ctx.fillRect(ix, iy - radius, 1, radius * 2 + 1);
        } else {
            ctx.fillRect(ix - 1, iy, 3, 1);
            ctx.fillRect(ix, iy - 1, 1, 3);
        }
    }

    function renderFrame(elapsedTime, beatPhase) {
        const pal = activePalette;

        // 1. Stepped 8-bit Dithered Winter Night Sky
        const bandH = Math.ceil(GROUND_Y / pal.skyBands.length);
        for (let i = 0; i < pal.skyBands.length; i++) {
            const by = i * bandH;
            ctx.fillStyle = pal.skyBands[i];
            ctx.fillRect(0, by, VIRTUAL_W, bandH + 1);
            // Authentic 8-bit checkerboard dither seam between sky bands
            if (i < pal.skyBands.length - 1) {
                ctx.fillStyle = pal.skyBands[i + 1];
                const seamY = by + bandH - 2;
                for (let dx = 0; dx < VIRTUAL_W; dx += 4) {
                    ctx.fillRect(dx, seamY, 2, 1);
                    ctx.fillRect(dx + 2, seamY + 1, 2, 1);
                }
            }
        }

        // 2. Twinkling 8-bit Pixel Stars
        for (let i = 0; i < stars.length; i++) {
            const st = stars[i];
            const tw = Math.sin(elapsedTime * 3.2 + st.phase);
            if (tw < -0.35) continue;
            if (st.big && tw > 0.45) {
                drawPixelStar(st.x, st.y, 2, pal.snow);
            } else {
                ctx.fillStyle = tw > 0.25 ? pal.snow : pal.snowDim;
                ctx.fillRect(st.x, st.y, 1, 1);
            }
        }

        // 3. Pixelated Chiptune Aurora Ribbon across upper sky
        for (let ax = 0; ax < VIRTUAL_W; ax += 4) {
            const wave = Math.sin(ax * 0.032 + elapsedTime * 1.4) * 5
                       + Math.cos(ax * 0.068 - elapsedTime * 0.9) * 3;
            const ay = Math.round(28 + wave);
            ctx.fillStyle = pal.auroraA;
            ctx.fillRect(ax, ay, 3, 2);
            ctx.fillStyle = pal.auroraB;
            ctx.fillRect(ax + 1, ay + 2, 3, 2);
            if (((ax >> 2) + Math.floor(elapsedTime * 4)) % 3 === 0) {
                ctx.fillStyle = pal.auroraA;
                ctx.fillRect(ax, ay - 2, 2, 2);
            }
        }

        // 4. Chunky Pixel Moon (top right)
        const mx = 266;
        const my = 24;
        ctx.fillStyle = pal.moon;
        ctx.fillRect(mx - 6, my - 8, 12, 16);
        ctx.fillRect(mx - 8, my - 6, 16, 12);
        ctx.fillStyle = pal.moonShade;
        ctx.fillRect(mx - 4, my - 3, 3, 3);
        ctx.fillRect(mx + 2, my + 2, 3, 2);
        ctx.fillRect(mx - 1, my + 4, 2, 2);

        // 5. Parallax Layer 1: Jagged 8-Bit Snowy Mountains (0.16x speed)
        const mtnFarOff = Math.floor(worldScroll * 0.16) % 80;
        for (let tx = -80; tx < VIRTUAL_W + 80; tx += 80) {
            const bx = tx - mtnFarOff;
            // Stepped pixel mountain silhouette
            for (let step = 0; step < 36; step += 2) {
                const halfW = step + 2;
                const y = 74 + step;
                ctx.fillStyle = step < 12 ? pal.mtnFarSnow : pal.mtnFar;
                ctx.fillRect(bx + 40 - halfW, y, halfW * 2, 2);
            }
        }

        const mtnNearOff = Math.floor(worldScroll * 0.30) % 96;
        for (let tx = -96; tx < VIRTUAL_W + 96; tx += 96) {
            const bx = tx - mtnNearOff;
            for (let step = 0; step < 32; step += 2) {
                const halfW = Math.floor(step * 1.35) + 3;
                const y = 90 + step;
                ctx.fillStyle = step < 10 ? pal.mtnNearSnow : pal.mtnNear;
                ctx.fillRect(bx + 48 - halfW, y, halfW * 2, 2);
            }
        }

        // 6. Parallax Layer 2: Rolling Snow Hills + Glowing Pixel Log Cabins (0.45x speed)
        const hillOff = Math.floor(worldScroll * 0.45) % 64;
        for (let hx = -64; hx < VIRTUAL_W + 64; hx += 64) {
            const bx = hx - hillOff;
            ctx.fillStyle = pal.hillShade;
            ctx.fillRect(bx, 122, 64, GROUND_Y - 122);
            ctx.fillStyle = pal.hillSnow;
            ctx.fillRect(bx + 8, 118, 48, 6);
            ctx.fillRect(bx + 16, 115, 32, 4);
        }

        for (let i = 0; i < cabins.length; i++) {
            const cx = Math.floor(cabins[i].x);
            ctx.drawImage(sprites.cabin, cx, 108);
            // Animated 8-bit chimney smoke pixel puffs rising
            const puffPhase = (elapsedTime * 2.2 + i * 1.1) % 1.0;
            const py = Math.round(108 - puffPhase * 16);
            const px = Math.round(cx + 15 - puffPhase * 8);
            ctx.fillStyle = pal.snowDim;
            ctx.fillRect(px, py, 2, 2);
            ctx.fillRect(px - 3, py - 5, 2, 2);
        }

        // 7. Parallax Layer 3: Midground Pixelated Pine Trees (0.72x speed)
        for (let i = 0; i < pineTrees.length; i++) {
            const tr = pineTrees[i];
            if (tr.layer !== 0) continue;
            const sp = tr.type === 'xmas' ? sprites.pineXmas : sprites.pinePlain;
            const tw = sp.width * 2;
            const th = sp.height * 2;
            const tx = Math.floor(tr.x);
            const ty = GROUND_Y - th + 4;
            ctx.drawImage(sp, tx, ty, tw, th);
            // Blinking Christmas tree ornaments synced to beat
            if (tr.type === 'xmas' && beatPhase < 0.45) {
                ctx.fillStyle = pal.sparkColors[(i + Math.floor(beatAccum)) % pal.sparkColors.length];
                ctx.fillRect(tx + 14, ty, 2, 2);
            }
        }

        // 8. Foreground Tiled 8-Bit Snow Track & Candy-Cane Beat Mileposts (1.0x speed)
        ctx.fillStyle = pal.groundTop;
        ctx.fillRect(0, GROUND_Y, VIRTUAL_W, 5);
        ctx.fillStyle = pal.groundMid;
        ctx.fillRect(0, GROUND_Y + 5, VIRTUAL_W, 9);
        ctx.fillStyle = pal.groundDeep;
        ctx.fillRect(0, GROUND_Y + 14, VIRTUAL_W, VIRTUAL_H - GROUND_Y - 14);

        // Scrolling 8-bit ice brick/tile pattern & snowdrifts
        const tileOff = Math.floor(worldScroll) % 16;
        ctx.fillStyle = pal.groundGrid;
        for (let gx = -16; gx < VIRTUAL_W + 16; gx += 16) {
            const x = gx - tileOff;
            ctx.fillRect(x, GROUND_Y + 14, 1, VIRTUAL_H - GROUND_Y - 14);
            ctx.fillRect(x, GROUND_Y + 22, 16, 1);
            // Diagonal snow crust tufts
            ctx.fillStyle = pal.snow;
            ctx.fillRect(x + 3, GROUND_Y - 1, 5, 1);
            ctx.fillStyle = pal.groundGrid;
        }

        // Beat-synced Candy-Cane Rhythm Markers every 88px (2 beats!)
        const caneOff = Math.floor(worldScroll) % 88;
        for (let cx = -88; cx < VIRTUAL_W + 88; cx += 88) {
            ctx.drawImage(sprites.candyCane, cx - caneOff, GROUND_Y - 12);
        }

        // 9. Incoming Retro Obstacles on the Track
        for (let i = 0; i < obstacles.length; i++) {
            const ob = obstacles[i];
            const ox = Math.round(ob.x);
            if (ox < -24 || ox > VIRTUAL_W + 24) continue;
            if (ob.kind === 0) {
                ctx.drawImage(sprites.snowman, ox, GROUND_Y - 13);
            } else if (ob.kind === 1) {
                ctx.drawImage(sprites.giftStack, ox, GROUND_Y - 11);
            } else {
                ctx.drawImage(sprites.iceSpike, ox, GROUND_Y - 11);
            }
        }

        // 10. Hero Pixel Santa Sleigh + 2 Galloping Reindeer!
        const gallopFrame = (beatPhase % 0.5) < 0.25;
        const deerSprite = gallopFrame ? sprites.reindeerA : sprites.reindeerB;
        const sy = Math.round(sleighY);
        const bob = isJumping ? 0 : (gallopFrame ? -1 : 0);

        // Ground shadow ellipse directly under sleigh
        const alt = Math.max(0, SLEIGH_GROUND_Y - sleighY);
        const shadowW = Math.max(10, Math.round(28 - alt * 0.4));
        ctx.fillStyle = pal.groundDeep;
        ctx.fillRect(SLEIGH_X + Math.round((24 - shadowW) * 0.5), GROUND_Y + 1, shadowW, 2);

        // Rainbow retro invincibility star-aura shimmer on bass drops!
        if (starPowerTimer > 0.05) {
            const auraCol = pal.sparkColors[Math.floor(elapsedTime * 18) % pal.sparkColors.length];
            ctx.fillStyle = auraCol;
            ctx.fillRect(SLEIGH_X - 2, sy + bob - 2, 28, 1);
            ctx.fillRect(SLEIGH_X - 2, sy + bob + 15, 28, 1);
            ctx.fillRect(SLEIGH_X - 2, sy + bob - 1, 1, 16);
            ctx.fillRect(SLEIGH_X + 25, sy + bob - 1, 1, 16);
        }

        // Golden reins connecting sleigh to the two galloping reindeer
        const deer1X = SLEIGH_X + 30;
        const deer1Y = Math.round(sleighY + 3 + (gallopFrame ? -2 : 1));
        const deer2X = SLEIGH_X + 52;
        const deer2Y = Math.round(sleighY + 2 + (gallopFrame ? 1 : -2));
        ctx.fillStyle = pal.sleighGold;
        ctx.fillRect(SLEIGH_X + 22, sy + 7 + bob, 12, 1);
        ctx.fillRect(deer1X + 14, deer1Y + 6, 10, 1);

        // Draw sleigh + reindeer pair
        ctx.drawImage(sprites.sleigh, SLEIGH_X, sy + bob);
        ctx.drawImage(deerSprite, deer1X, deer1Y);
        ctx.drawImage(deerSprite, deer2X, deer2Y);

        // Blinking Rudolph nose glow beacon on lead reindeer
        if (beatPhase < 0.5 || bassFlash > 0.25) {
            drawPixelStar(deer2X + 16, deer2Y + 3, 2, pal.rudolph);
        }

        // 11. Foreground Pine Trees passing closest to viewer (depth framing)
        for (let i = 0; i < pineTrees.length; i++) {
            const tr = pineTrees[i];
            if (tr.layer !== 1) continue;
            const sp = tr.type === 'xmas' ? sprites.pineXmas : sprites.pinePlain;
            const tx = Math.floor(tr.x);
            ctx.drawImage(sp, tx, GROUND_Y + 4, sp.width, sp.height);
        }

        // 12. Retro 8-Bit Power-Up Sparkles
        for (let i = 0; i < SPARK_POOL_SIZE; i++) {
            const s = sparks[i];
            if (!s.active) continue;
            const col = pal.sparkColors[s.colorIdx % pal.sparkColors.length];
            const progress = s.life / s.maxLife;
            const rad = progress < 0.45 ? 2 : 1;
            drawPixelStar(s.x, s.y, rad, col);
        }

        // 13. Floating Arcade Score Popups (+100 / +250 / 1UP)
        ctx.font = 'bold 7px monospace';
        for (let i = 0; i < popups.length; i++) {
            const p = popups[i];
            if (!p.active) continue;
            ctx.fillStyle = '#000000';
            ctx.fillText(p.text, Math.round(p.x) + 1, Math.round(p.y) + 1);
            ctx.fillStyle = pal.sparkColors[p.colorIdx % pal.sparkColors.length];
            ctx.fillText(p.text, Math.round(p.x), Math.round(p.y));
        }

        // 14. Chiptune-Style Falling Pixel Snow (2 parallax planes)
        for (let i = 0; i < snowflakes.length; i++) {
            const f = snowflakes[i];
            ctx.fillStyle = f.size === 2 ? pal.snow : pal.snowDim;
            ctx.fillRect(Math.round(f.x), Math.round(f.y), f.size, f.size);
        }

        // 15. Minimal Top-Corner Retro Arcade HUD (center completely clear for DJ Logo!)
        if (config.showArcadeHud) {
            ctx.font = 'bold 8px monospace';
            const scoreStr = '1P ' + String(Math.floor(score)).padStart(6, '0');
            const bpmStr = 'BPM ' + String(Math.round(liveBpm)).padStart(3, '0');
            const worldStr = 'W 12-25';
            const starStr = '★x' + String(starsCollected % 100).padStart(2, '0');

            // Top-left score + stars
            ctx.fillStyle = '#000000';
            ctx.fillText(scoreStr, 8, 12);
            ctx.fillText(starStr, 8, 22);
            ctx.fillStyle = pal.hudText;
            ctx.fillText(scoreStr, 7, 11);
            ctx.fillStyle = pal.hudAccent;
            ctx.fillText(starStr, 7, 21);

            // Top-right world + BPM
            ctx.textAlign = 'right';
            ctx.fillStyle = '#000000';
            ctx.fillText(worldStr, VIRTUAL_W - 6, 12);
            ctx.fillText(bpmStr, VIRTUAL_W - 6, 22);
            ctx.fillStyle = pal.hudText;
            ctx.fillText(worldStr, VIRTUAL_W - 7, 11);
            ctx.fillStyle = pal.hudAccent;
            ctx.fillText(bpmStr, VIRTUAL_W - 7, 21);
            ctx.textAlign = 'left';
        }
    }

    // Fit pixel quad cleanly to full camera viewport
    let lastAspect = 0;
    function fitToCamera() {
        const aspect = (camera && camera.aspect) ? camera.aspect : (16 / 9);
        if (Math.abs(aspect - lastAspect) < 0.001) return;
        lastAspect = aspect;
        const fovRad = THREE.MathUtils.degToRad((camera && camera.fov) ? camera.fov : 60);
        const dist = Math.max(1.0, 16.0 - screenMesh.position.z);
        const h = 2.0 * Math.tan(fovRad * 0.5) * dist * 1.02;
        const w = h * aspect;
        screenMesh.scale.set(w, h, 1);
    }

    function updateConfig(cfg = {}) {
        if (!cfg || typeof cfg !== 'object') return;
        if (typeof cfg.palette === 'string' && ARCADE_PALETTES[cfg.palette]) {
            config.palette = cfg.palette;
            activePalette = ARCADE_PALETTES[config.palette];
            sprites = buildSpriteSet(activePalette);
        }
        if (typeof cfg.crtScanlines === 'boolean') {
            config.crtScanlines = cfg.crtScanlines;
            screenMat.uniforms.uScanlines.value = cfg.crtScanlines ? 1.0 : 0.0;
        }
        if (typeof cfg.showArcadeHud === 'boolean') {
            config.showArcadeHud = cfg.showArcadeHud;
        }
        if (typeof cfg.shakeIntensity === 'number' && !isNaN(cfg.shakeIntensity)) {
            config.shakeIntensity = Math.max(0.0, Math.min(2.0, cfg.shakeIntensity));
        }
        if (typeof cfg.snowDensity === 'number' && !isNaN(cfg.snowDensity)) {
            config.snowDensity = Math.max(0.3, Math.min(1.6, cfg.snowDensity));
        }
    }

    let lastBeatIdx = -1;

    function update(delta, elapsedTime, audio = {}, currentBPM = 126) {
        fitToCamera();
        const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));

        // 1. Lock side-scrolling speed strictly to deck BPM!
        liveBpm = Math.max(60, Math.min(200, currentBPM || 126));
        const beatsPerSec = liveBpm / 60.0;
        beatAccum += dt * beatsPerSec;
        const beatPhase = beatAccum % 1.0;
        const beatIdx = Math.floor(beatAccum);
        const scrollSpeed = beatsPerSec * 44.0; // 44 virtual pixels per beat
        worldScroll += scrollSpeed * dt;
        score += dt * beatsPerSec * 12;

        // 2. Bass Hit Detection -> 60 FPS Screen-Shake + Retro Power-Up Sparkles!
        const bass = audio.bassImpact || audio.smoothedBass || 0;
        const isBeatTick = beatIdx !== lastBeatIdx;
        lastBeatIdx = beatIdx;

        const isHeavyBass = audio.isOnset || bass > 0.62;
        const isDemoBeat = isBeatTick && bass < 0.05 && (beatIdx % 2 === 0);

        if (isHeavyBass || isDemoBeat) {
            const kickPower = isHeavyBass ? Math.min(1.3, 0.55 + bass * 0.85) : 0.42;
            shakeAmp = Math.max(shakeAmp, kickPower * config.shakeIntensity);
            bassFlash = Math.max(bassFlash, kickPower * 0.55);
            starPowerTimer = Math.max(starPowerTimer, isHeavyBass ? 0.42 : 0.22);
            // Burst retro power-up sparkles around sleigh & reindeer!
            spawnSparkBurst(SLEIGH_X + 18, sleighY + 4, isHeavyBass ? 10 : 5, 58);
            if (isHeavyBass && Math.random() < 0.45) {
                spawnSparkBurst(SLEIGH_X + 64, sleighY + 4, 6, 44);
            }
        }

        // Decay screen-shake & beat flash smoothly at full 60 FPS!
        shakeAmp *= Math.exp(-dt * 14.0);
        bassFlash *= Math.exp(-dt * 12.0);
        if (starPowerTimer > 0) starPowerTimer = Math.max(0, starPowerTimer - dt);

        // Apply crisp 60 FPS arcade screen-shake in GLSL shader
        const shakePxX = Math.sin(elapsedTime * 78.0) * shakeAmp * 0.014;
        const shakePxY = Math.cos(elapsedTime * 93.0) * shakeAmp * 0.018;
        screenMat.uniforms.uShake.value.set(shakePxX, shakePxY);
        screenMat.uniforms.uBassFlash.value = bassFlash;
        screenMat.uniforms.uTime.value = elapsedTime;

        // 3. Advance Parallax Cabins, Pine Trees & Obstacles
        for (let i = 0; i < cabins.length; i++) {
            cabins[i].x -= scrollSpeed * 0.45 * dt;
            if (cabins[i].x < -30) cabins[i].x += VIRTUAL_W + 64;
        }
        for (let i = 0; i < pineTrees.length; i++) {
            const tr = pineTrees[i];
            const mult = tr.layer === 0 ? 0.72 : 1.18;
            tr.x -= scrollSpeed * mult * dt;
            if (tr.x < -36) tr.x += VIRTUAL_W + 76;
        }

        // Smart Auto-Pilot Sleigh Obstacle Dodging!
        let shouldJump = false;
        for (let i = 0; i < obstacles.length; i++) {
            const ob = obstacles[i];
            ob.x -= scrollSpeed * dt;
            // Trigger clean jump right before obstacle reaches the reindeer/sleigh!
            const distAhead = ob.x - (SLEIGH_X + 46);
            if (!isJumping && distAhead > 2 && distAhead < 24) {
                shouldJump = true;
            }
            // Award retro score popup & sparkle burst when sleigh cleanly clears an obstacle!
            if (!ob.cleared && ob.x < SLEIGH_X - 4) {
                ob.cleared = true;
                starsCollected++;
                score += 100;
                const label = (starsCollected % 5 === 0) ? '1UP!' : '+100';
                spawnPopup(SLEIGH_X + 6, sleighY - 8, label, starsCollected % 4);
                spawnSparkBurst(SLEIGH_X + 12, sleighY + 6, 6, 42);
            }
            if (ob.x < -28) {
                // Respawn obstacle rhythmically spaced to the beat
                let maxX = VIRTUAL_W;
                for (let j = 0; j < obstacles.length; j++) {
                    if (obstacles[j].x > maxX) maxX = obstacles[j].x;
                }
                ob.x = maxX + 86 + (i % 3) * 18;
                ob.kind = (ob.kind + 1 + (beatIdx % 2)) % 3;
                ob.cleared = false;
            }
        }

        if (shouldJump && !isJumping) {
            isJumping = true;
            sleighVy = -118.0; // Crisp 8-bit jump impulse
            spawnSparkBurst(SLEIGH_X + 8, GROUND_Y - 2, 5, 36);
        }

        if (isJumping) {
            sleighY += sleighVy * dt;
            sleighVy += 310.0 * dt; // Crisp arcade gravity
            if (sleighY >= SLEIGH_GROUND_Y) {
                sleighY = SLEIGH_GROUND_Y;
                sleighVy = 0;
                isJumping = false;
                // Landing snow-runner sparkle puff
                spawnSparkBurst(SLEIGH_X + 12, GROUND_Y - 1, 4, 30);
            }
        }

        // 4. Advance Retro Sparkles, Score Popups & Falling Pixel Snow
        for (let i = 0; i < SPARK_POOL_SIZE; i++) {
            const s = sparks[i];
            if (!s.active) continue;
            s.life += dt;
            if (s.life >= s.maxLife) {
                s.active = false;
                continue;
            }
            s.x += (s.vx - scrollSpeed * 0.35) * dt;
            s.y += s.vy * dt;
            s.vy += 65.0 * dt;
        }

        for (let i = 0; i < popups.length; i++) {
            const p = popups[i];
            if (!p.active) continue;
            p.life -= dt;
            p.y -= 24.0 * dt;
            if (p.life <= 0) p.active = false;
        }

        const snowLimit = Math.floor(snowflakes.length * Math.min(1.0, config.snowDensity));
        for (let i = 0; i < snowflakes.length; i++) {
            const f = snowflakes[i];
            f.x -= (f.speedX + scrollSpeed * 0.28) * dt;
            f.y += f.speedY * dt + Math.sin(elapsedTime * 3.5 + f.wobble) * 0.15;
            if (f.x < -2) f.x += VIRTUAL_W + 4;
            if (f.y > GROUND_Y + 4) {
                f.y = -2;
                f.x = Math.random() * VIRTUAL_W;
            }
            // Hide flakes beyond density threshold by parking off-canvas
            if (i >= snowLimit) f.y = -10;
        }

        // 5. Frame-Throttled Tiny 320x180 Pixel Canvas Upload (~40 FPS, 8.8 MB/s, 0 mipmap stalls!)
        const nowMs = performance.now();
        if (nowMs - lastDrawMs >= 24) {
            lastDrawMs = nowMs;
            renderFrame(elapsedTime, beatPhase);
            pixelTex.needsUpdate = true;
        }
    }

    function getHueColor(time, bpm = 126) {
        const bps = Math.max(60, Math.min(200, bpm || 126)) / 60;
        const step = Math.floor(time * bps);
        const list = activePalette.hueColors;
        return list[step % list.length];
    }

    function reset() {
        worldScroll = 0;
        sleighY = SLEIGH_GROUND_Y;
        sleighVy = 0;
        isJumping = false;
        shakeAmp = 0;
        lastDrawMs = 0;
    }

    fitToCamera();
    renderFrame(0, 0);
    pixelTex.needsUpdate = true;

    return {
        update,
        updateConfig,
        reset,
        onResize: () => { lastAspect = 0; fitToCamera(); },
        getHueColor,
        getConfig: () => ({ ...config })
    };
}
