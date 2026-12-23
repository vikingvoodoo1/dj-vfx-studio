// =============================================================================
// RETRO GLITCH XMAS (FX 25 / SCENE 26) — CYBER VHS CHRISTMAS TREE & RETRO DJ LOGO
// Features:
//   - Phase 1 (default 4.5s): Iconic retro VHS glitch Christmas tree built from
//     tiered vertical digital/equalizer columns, glowing 5-point star crown, and
//     wide-tracked "MERRY CHRISTMAS" typography with slit-scan entrance glitch.
//   - Glitch Morph Transition: Heavy horizontal slice tear, halftone stipple
//     dissolve, and RGB chromatic aberration burst.
//   - Phase 2 (default 5.5s): Iconic bracketed retro DJ logo ([JKMCLAREN]) with
//     neon magenta/violet halo and crisp wide-tracked monospace subtitle, then
//     seamless glitch loop back to the tree.
//   - Full audio reactivity: Bass kicks drive RGB split spikes, VHS tracking
//     tears, tree equalizer-bar animation, star flare, and subtle beat punch.
// =============================================================================

import * as THREE from 'three';
import { getDjProfile, getDerivedDjName, onDjProfileChange } from '../services/dj-profile.js';

// -----------------------------------------------------------------------------
// Retro Christmas Color Theme Presets & Auto-Cycle Order
// Starts on Cyber Synthwave (Cyan/Magenta), then rotates through 6 retro Xmas
// palettes every full Tree → DJ Logo cycle!
// -----------------------------------------------------------------------------
const XMAS_THEMES = {
    cyber_synthwave: {
        bgCenter: new THREE.Color(0x010005),
        bgEdge: new THREE.Color(0x3c008c),
        bgNoise: new THREE.Color(0x7c14ff),
        coreTint: new THREE.Color(0xfff5ff),
        splitLeft: new THREE.Color(0x00ffff),   // Laser electric cyan left fringe
        splitRight: new THREE.Color(0xff00dd),  // Vivid hot magenta right fringe
        glowColor: new THREE.Color(0xd900ff),   // Deep neon purple-magenta halo
        accentColor: new THREE.Color(0xff0099)  // Hyper neon pink accent
    },
    classic_retro: {
        bgCenter: new THREE.Color(0x010603),
        bgEdge: new THREE.Color(0x005226),
        bgNoise: new THREE.Color(0x00b854),
        coreTint: new THREE.Color(0xfffdf0),
        splitLeft: new THREE.Color(0x00ff66),   // Electric pine emerald left fringe
        splitRight: new THREE.Color(0xff0033),  // Vivid holly crimson right fringe
        glowColor: new THREE.Color(0x00ff77),   // Radiant emerald neon glow
        accentColor: new THREE.Color(0xffcc00)  // Rich festive gold
    },
    ice_glacier: {
        bgCenter: new THREE.Color(0x01030b),
        bgEdge: new THREE.Color(0x002d94),
        bgNoise: new THREE.Color(0x0078ff),
        coreTint: new THREE.Color(0xf2fcff),
        splitLeft: new THREE.Color(0x00f8ff),   // Razor ice cyan left fringe
        splitRight: new THREE.Color(0x2855ff),  // Hyper electric cobalt right fringe
        glowColor: new THREE.Color(0x00ccff),   // Deep glacial cyan glow
        accentColor: new THREE.Color(0x55e6ff)  // Arctic crystal highlight
    },
    gold_crimson: {
        bgCenter: new THREE.Color(0x080003),
        bgEdge: new THREE.Color(0x5e0022),
        bgNoise: new THREE.Color(0xb80842),
        coreTint: new THREE.Color(0xfff8e6),
        splitLeft: new THREE.Color(0xffcc00),   // Molten gold left fringe
        splitRight: new THREE.Color(0xff0044),  // Laser ruby red right fringe
        glowColor: new THREE.Color(0xff1855),   // Deep crimson-ruby neon glow
        accentColor: new THREE.Color(0xffd020)  // Electric champagne gold
    },
    candy_cane: {
        bgCenter: new THREE.Color(0x070004),
        bgEdge: new THREE.Color(0x54002a),
        bgNoise: new THREE.Color(0xb0004c),
        coreTint: new THREE.Color(0xffffff),
        splitLeft: new THREE.Color(0x00ffee),   // Electric peppermint cyan fringe
        splitRight: new THREE.Color(0xff002a),  // Pure candy cane red fringe
        glowColor: new THREE.Color(0xff0044),   // Vivid festive red-rose halo
        accentColor: new THREE.Color(0xff2e6e)  // Bright candy pink accent
    },
    aurora_gold: {
        bgCenter: new THREE.Color(0x01060c),
        bgEdge: new THREE.Color(0x004a60),
        bgNoise: new THREE.Color(0x009fb8),
        coreTint: new THREE.Color(0xf8fff6),
        splitLeft: new THREE.Color(0x00ffcc),   // Electric aurora teal fringe
        splitRight: new THREE.Color(0xff9900),  // Molten starlight amber fringe
        glowColor: new THREE.Color(0x00e8a8),   // Vivid aurora emerald halo
        accentColor: new THREE.Color(0xffc400)  // Rich starlight gold
    }
};

const XMAS_CYCLE_ORDER = [
    'cyber_synthwave',  // Cycle 0: Cyan / Magenta / Ultraviolet (Original)
    'classic_retro',    // Cycle 1: Neon Pine Green / Holly Crimson
    'ice_glacier',      // Cycle 2: Glacial Cyan / Electric Cobalt
    'gold_crimson',     // Cycle 3: Champagne Gold / Velvet Ruby
    'candy_cane',       // Cycle 4: Peppermint Cyan / Candy Red
    'aurora_gold'       // Cycle 5: Northern Lights Teal / Starlight Gold
];

// -----------------------------------------------------------------------------
// Master Retro VHS Glitch Compositor GLSL Shader
// -----------------------------------------------------------------------------
export const RetroXmasGlitchShader = {
    uniforms: {
        tTree: { value: null },
        tLogo: { value: null },
        uTime: { value: 0.0 },
        uAspect: { value: 16.0 / 9.0 },
        uPhaseMix: { value: 0.0 },       // 0.0 = Xmas Tree, 1.0 = Retro DJ Logo
        uGlitchBurst: { value: 0.0 },    // 0..2.2 heavy transition / beat glitch
        uSlitStretch: { value: 0.0 },    // 0..1.0 vertical VHS entrance smear
        uStippleAmt: { value: 0.0 },     // 0..1.0 halftone/pixel lock-in dissolve
        uSubtitleAlpha: { value: 1.0 },  // Smooth subtitle reveal during logo hold
        uBass: { value: 0.0 },
        uTreble: { value: 0.0 },
        uIntensity: { value: 1.0 },      // User glitch intensity multiplier
        uBgCenter: { value: new THREE.Color(0x030109) },
        uBgEdge: { value: new THREE.Color(0x280654) },
        uBgNoise: { value: new THREE.Color(0x5218a8) },
        uCoreTint: { value: new THREE.Color(0xffffff) },
        uSplitLeft: { value: new THREE.Color(0x00f0ff) },
        uSplitRight: { value: new THREE.Color(0xff00cc) },
        uGlowColor: { value: new THREE.Color(0xc818ff) },
        uAccentColor: { value: new THREE.Color(0xff2aa6) }
    },
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform sampler2D tTree;
        uniform sampler2D tLogo;
        uniform float uTime;
        uniform float uAspect;
        uniform float uPhaseMix;
        uniform float uGlitchBurst;
        uniform float uSlitStretch;
        uniform float uStippleAmt;
        uniform float uSubtitleAlpha;
        uniform float uBass;
        uniform float uTreble;
        uniform float uIntensity;
        uniform vec3 uBgCenter;
        uniform vec3 uBgEdge;
        uniform vec3 uBgNoise;
        uniform vec3 uCoreTint;
        uniform vec3 uSplitLeft;
        uniform vec3 uSplitRight;
        uniform vec3 uGlowColor;
        uniform vec3 uAccentColor;

        varying vec2 vUv;

        float hash11(float p) {
            p = fract(p * 0.1031);
            p *= p + 33.33;
            p *= p + p;
            return fract(p);
        }

        float hash21(vec2 p) {
            vec3 p3 = fract(vec3(p.xyx) * 0.1031);
            p3 += dot(p3, p3.yzx + 33.33);
            return fract((p3.x + p3.y) * p3.z);
        }

        // Aspect-fit UV to 16:9 logical canvas so tree & logo never distort
        vec2 fitCanvasUv(vec2 uv) {
            float targetAspect = 16.0 / 9.0;
            vec2 centered = uv - 0.5;
            if (uAspect > targetAspect) {
                centered.x *= (uAspect / targetAspect);
            } else {
                centered.y *= (targetAspect / max(0.25, uAspect));
            }
            return centered + 0.5;
        }

        vec4 sampleLayer(vec2 uv) {
            if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
                return vec4(0.0);
            }
            vec4 treeSample = (uPhaseMix < 0.999) ? texture2D(tTree, uv) : vec4(0.0);
            vec4 logoSample = (uPhaseMix > 0.001) ? texture2D(tLogo, uv) : vec4(0.0);

            // Fade subtitle region gently on logo entrance (bottom ~32% of logo canvas)
            if (uPhaseMix > 0.001 && uv.y < 0.36) {
                logoSample.a *= uSubtitleAlpha;
            }

            // During mid-transition glitch burst, interleave horizontal slices between tree & logo
            float sliceRnd = hash21(vec2(floor(uv.y * 26.0), floor(uTime * 28.0)));
            float mixWeight = smoothstep(0.15, 0.85, uPhaseMix + (sliceRnd - 0.5) * uGlitchBurst * 0.55);
            return mix(treeSample, logoSample, mixWeight);
        }

        void main() {
            vec2 uv = vUv;
            // Calm, cinematic retro CRT tick cadence (slowed for smooth club visuals)
            float tTick = floor(uTime * 9.5);
            float glitchPower = clamp((0.08 + uGlitchBurst * 1.05 + uBass * 0.24) * uIntensity, 0.0, 2.4);

            // -----------------------------------------------------------------
            // 1. DEEP ULTRAVIOLET CRT BACKDROP + VHS HORIZONTAL NOISE BANDS
            // -----------------------------------------------------------------
            vec2 centeredBg = uv - vec2(0.46, 0.52);
            float rad = length(centeredBg * vec2(1.15, 1.0));
            // Asymmetric right-edge & bottom-edge purple ambient glow matching video
            float edgeGlow = smoothstep(0.18, 0.95, rad);
            float rightBias = smoothstep(0.35, 1.05, uv.x) * 0.55;
            float bottomBias = smoothstep(0.32, 0.0, uv.y) * 0.35;
            vec3 bgCol = mix(uBgCenter, uBgEdge, clamp(edgeGlow * 0.82 + rightBias * 0.45 + bottomBias * 0.35, 0.0, 1.0));

            // Faint curved CRT / radar interference arcs in right-hand shadow
            float arcDist = length((uv - vec2(0.86, 0.45)) * vec2(1.4, 1.0));
            float arcRing = smoothstep(0.006, 0.0, abs(arcDist - 0.32)) * 0.10
                          + smoothstep(0.004, 0.0, abs(arcDist - 0.24)) * 0.07;
            bgCol += uAccentColor * arcRing * (0.65 + 0.35 * sin(uTime * 0.75));

            // Horizontal VHS digital static streaks (gentle slow scrolling rows)
            float rowIdx = floor(uv.y * 220.0);
            float colBlock = floor(uv.x * 160.0 + sin(rowIdx * 1.7 + uTime * 1.1) * 4.5);
            float rowBand = sin(uv.y * 14.0 - uTime * 0.65) * 0.5 + 0.5;
            float rowGate = smoothstep(0.60, 0.98, hash11(rowIdx + floor(uTime * 4.0) * 0.13));
            float pixelSpark = step(0.79 - glitchPower * 0.06, hash21(vec2(colBlock, rowIdx + tTick)));
            float staticBandMask = (0.35 + 0.65 * pow(rowBand, 2.0)) * (0.28 + 0.72 * edgeGlow);
            bgCol += uBgNoise * pixelSpark * rowGate * staticBandMask * (0.19 + uGlitchBurst * 0.30 + uBass * 0.14);

            // Fine horizontal magenta/violet tracking scan streaks
            float streakY = fract(uv.y * 3.5 + uTime * 0.09);
            float streakMask = smoothstep(0.965, 0.995, streakY) * hash11(floor(uv.x * 42.0) + tTick);
            bgCol += uSplitRight * streakMask * (0.08 + uGlitchBurst * 0.16);

            // Bottom/top digital square-wave telemetry bar strip
            float botStrip = smoothstep(0.13, 0.0, uv.y);
            float barCell = floor(uv.x * 64.0);
            float barH = 0.025 + hash11(barCell + floor(uTime * 2.2) * 0.37) * 0.075;
            float barOutline = step(abs(uv.y - barH), 0.003) + step(abs(fract(uv.x * 64.0) - 0.5), 0.04) * step(uv.y, barH);
            bgCol += uBgNoise * botStrip * clamp(barOutline, 0.0, 1.0) * (0.12 + uGlitchBurst * 0.22 + uBass * 0.12);

            // -----------------------------------------------------------------
            // 2. RETRO VHS GLITCH DISPLACEMENT & SLIT-SCAN ENTRANCE
            // -----------------------------------------------------------------
            vec2 cUv = fitCanvasUv(uv);
            vec2 gUv = cUv;

            // Detect MERRY CHRISTMAS greeting text region (bottom 32% in Tree phase)
            // Keep greeting text significantly sharper & steadier during hold for crystal clarity
            float isGreetingBand = (1.0 - smoothstep(0.28, 0.36, cUv.y)) * (1.0 - smoothstep(0.25, 0.65, uPhaseMix));
            float textStability = mix(1.0, 0.30, isGreetingBand * (1.0 - clamp(uGlitchBurst, 0.0, 1.0)));

            // Vertical slit-scan pixel smear during entrance
            if (uSlitStretch > 0.001) {
                float colNoise = hash11(floor(cUv.x * 90.0) + tTick * 0.31);
                float stretchMask = smoothstep(0.15, 0.95, colNoise);
                float pullY = (cUv.y - 0.52) * (1.0 - uSlitStretch * (0.50 + 0.32 * stretchMask));
                gUv.y = 0.52 + pullY + (colNoise - 0.5) * uSlitStretch * 0.14;
                gUv.x += (hash21(vec2(floor(cUv.y * 24.0), tTick)) - 0.5) * uSlitStretch * 0.065;
            }

            // Horizontal glitch slices (deliberate bursts on transitions & heavy beats, calm during holds)
            float sliceBand = floor(cUv.y * 32.0);
            float sliceChance = hash21(vec2(sliceBand, tTick));
            float sliceThresh = clamp(0.968 - uGlitchBurst * 0.35 - uBass * 0.045 * uIntensity, 0.36, 0.978);
            if (sliceChance > sliceThresh) {
                float dir = (hash11(sliceBand * 7.13 + tTick) - 0.5) * 2.0;
                gUv.x += dir * (0.009 + uGlitchBurst * 0.055) * uIntensity * textStability;
            }

            // Micro horizontal block tears on rapid ticks
            float fineBand = floor(cUv.y * 100.0);
            float fineNoise = hash21(vec2(fineBand, floor(uTime * 13.0)));
            if (fineNoise > 0.972 - uGlitchBurst * 0.14) {
                gUv.x += (fineNoise - 0.965) * 0.14 * (0.35 + uGlitchBurst * 1.2) * uIntensity * textStability;
            }

            // Subtle beat zoom/punch around center
            float beatZoom = 1.0 - (uBass * 0.016 + uGlitchBurst * 0.014);
            gUv = (gUv - 0.5) * beatZoom + 0.5;

            // -----------------------------------------------------------------
            // 3. VIBRANT NEON CHROMATIC SPLIT (DEEP COLOR CORE + CRISP RGB FRINGES)
            // -----------------------------------------------------------------
            float baseCa = (0.0038 + uGlitchBurst * 0.015 + uBass * 0.0040 + uSlitStretch * 0.013) * uIntensity;
            // Tighter chromatic fringe on greeting text during hold so letters stay ultra-crisp & legible
            float caOffset = baseCa * mix(1.0, 0.44, isGreetingBand * (1.0 - clamp(uGlitchBurst * 0.8, 0.0, 1.0)));
            float caVert = (uGlitchBurst * 0.0035 + uSlitStretch * 0.0068) * uIntensity * textStability;

            vec4 sampCenter = sampleLayer(gUv);
            vec4 sampLeft   = sampleLayer(gUv + vec2(caOffset, caVert * 0.4));
            vec4 sampRight  = sampleLayer(gUv - vec2(caOffset, -caVert * 0.4));

            // Optional pixelated halftone stipple lock-in
            float stippleMask = 1.0;
            if (uStippleAmt > 0.001) {
                vec2 dotGrid = floor(cUv * vec2(170.0, 96.0));
                float dotVal = hash21(dotGrid + floor(uTime * 10.0) * 0.17);
                stippleMask = mix(1.0, smoothstep(uStippleAmt * 0.52, uStippleAmt * 0.52 + 0.18, dotVal), uStippleAmt);
            }

            float coreAlpha = sampCenter.a * stippleMask;
            float leftAlpha = sampLeft.a * stippleMask;
            float rightAlpha = sampRight.a * stippleMask;

            // 2-ring procedural neon halo directly in shader for rich, deeply saturated CRT bleed
            float haloR1 = mix(0.0082, 0.0052, isGreetingBand);
            float haloR2 = mix(0.0185, 0.0115, isGreetingBand);
            float glowAcc = 0.0;
            glowAcc += sampleLayer(gUv + vec2( haloR1,  0.0)).a;
            glowAcc += sampleLayer(gUv + vec2(-haloR1,  0.0)).a;
            glowAcc += sampleLayer(gUv + vec2( 0.0,  haloR1 * 1.5)).a;
            glowAcc += sampleLayer(gUv + vec2( 0.0, -haloR1 * 1.5)).a;
            glowAcc += sampleLayer(gUv + vec2( haloR2,  haloR2)).a * 0.68;
            glowAcc += sampleLayer(gUv + vec2(-haloR2,  haloR2)).a * 0.68;
            glowAcc += sampleLayer(gUv + vec2( haloR2, -haloR2)).a * 0.68;
            glowAcc += sampleLayer(gUv + vec2(-haloR2, -haloR2)).a * 0.68;
            glowAcc /= 6.72;

            // Color-infused neon core: rich cyan-to-magenta / emerald-to-crimson neon gradient inside the silhouette
            // with bright crisp white-hot inner highlight so ACES tone mapping never washes colors to pale grey!
            float gradAxis = clamp((cUv.x - 0.25) * 1.35 + (0.65 - cUv.y) * 0.55, 0.0, 1.0);
            vec3 neonBodyTint = mix(uSplitLeft, uSplitRight, gradAxis);
            vec3 coreRgb = sampCenter.rgb * mix(neonBodyTint, uCoreTint, mix(0.58, 0.78, isGreetingBand));

            // Bold, high-chroma RGB chromatic fringes on left & right edges
            vec3 fringeLeft  = uSplitLeft  * max(0.0, leftAlpha - coreAlpha * 0.30);
            vec3 fringeRight = uSplitRight * max(0.0, rightAlpha - coreAlpha * 0.30);

            float pulseGlow = 0.85 + uBass * 0.45 + uTreble * 0.25 + uSlitStretch * 0.50;
            vec3 haloRgb = mix(uGlowColor, uAccentColor, 0.28) * glowAcc * mix(1.32, 0.82, isGreetingBand) * pulseGlow;

            vec3 fgCol = coreRgb * coreAlpha * mix(1.18, 1.28, isGreetingBand) * (1.0 + uSlitStretch * 0.30)
                       + fringeLeft * mix(1.65, 1.05, isGreetingBand)
                       + fringeRight * mix(1.65, 1.05, isGreetingBand)
                       + haloRgb;

            // Slit-scan bright vertical bloom smear burst on entrance
            if (uSlitStretch > 0.05) {
                fgCol += mix(uSplitLeft, uSplitRight, cUv.x) * glowAcc * uSlitStretch * 0.85;
            }

            // Combine deep obsidian-tinted backdrop + vibrant foreground
            vec3 finalCol = bgCol * 1.15 + fgCol;

            // -----------------------------------------------------------------
            // 4. VIBRANCE BOOST, SUBTLE CRT SCANLINES & RICH CONTRAST
            // -----------------------------------------------------------------
            float scanDepth = mix(0.060, 0.025, isGreetingBand);
            float scanline = (1.0 - scanDepth) + scanDepth * sin(uv.y * 620.0 + uTime * 2.0);
            finalCol *= scanline;

            // Luminance-preserving vibrance boost so colors stay deeply electric under ACES Filmic
            float luma = dot(finalCol, vec3(0.2126, 0.7152, 0.0722));
            finalCol = mix(vec3(luma), finalCol, 1.42);
            finalCol = max(finalCol, vec3(0.0));
            // Subtle crisp contrast curve for pitch-black shadows & punchy neon mids
            finalCol = pow(finalCol, vec3(1.08));

            // Fine analog VHS grain
            float grain = (hash21(uv * 540.0 + fract(uTime * 8.0)) - 0.5) * 0.020;
            finalCol += grain;

            // Subtle cinema vignette
            float vig = 1.0 - smoothstep(0.58, 1.28, length((uv - 0.5) * vec2(1.22, 1.04)));
            finalCol *= mix(0.66, 1.0, vig);

            gl_FragColor = vec4(max(finalCol, vec3(0.0)), 1.0);
        }
    `
};

// -----------------------------------------------------------------------------
// Scene Factory: createRetroXmasGlitchScene
// -----------------------------------------------------------------------------
export function createRetroXmasGlitchScene(fxGroup, options = {}) {
    const { camera } = options;

    const initialProfile = getDjProfile();
    const config = {
        greetingText: 'MERRY CHRISTMAS',
        logoText: getDerivedDjName(),
        subtitleText: (initialProfile && initialProfile.tagline) ? initialProfile.tagline : 'LIVE IN THE MIX',
        showBrackets: false,
        treeDuration: 5.0,   // Seconds for Retro Xmas Tree phase (calm cinematic pace)
        logoDuration: 5.5,   // Seconds for Retro DJ Logo phase
        theme: 'auto_cycle', // 'auto_cycle' starts Cyan/Magenta then switches every full cycle
        glitchIntensity: 0.85
    };

    // Local timeline & animation state
    let sceneElapsed = 0.0;
    let glitchSpike = 0.0;
    let lastTreeRedrawTime = -1.0;
    let lastEntranceMask = -1;

    // -------------------------------------------------------------------------
    // 1. Offscreen 2D Canvases (1600 x 900 crisp 16:9 graphics)
    // -------------------------------------------------------------------------
    const CANVAS_W = 1600;
    const CANVAS_H = 900;

    // Tree + Greeting Canvas (live-updated for equalizer bar shimmer & entrance letter glitch)
    const treeCanvas = document.createElement('canvas');
    treeCanvas.width = CANVAS_W;
    treeCanvas.height = CANVAS_H;
    const treeCtx = treeCanvas.getContext('2d');
    const treeTexture = new THREE.CanvasTexture(treeCanvas);
    treeTexture.minFilter = THREE.LinearFilter;
    treeTexture.magFilter = THREE.LinearFilter;
    treeTexture.generateMipmaps = false;

    // Retro DJ Logo + Subtitle Canvas (re-rendered when config/profile changes)
    const logoCanvas = document.createElement('canvas');
    logoCanvas.width = CANVAS_W;
    logoCanvas.height = CANVAS_H;
    const logoCtx = logoCanvas.getContext('2d');
    const logoTexture = new THREE.CanvasTexture(logoCanvas);
    logoTexture.minFilter = THREE.LinearFilter;
    logoTexture.magFilter = THREE.LinearFilter;
    logoTexture.generateMipmaps = false;

    // Pre-generate deterministic bar seeds for the 7 tiers of the retro glitch tree
    // Positioned slightly higher to give commanding clarity & size to MERRY CHRISTMAS below
    const TREE_TIERS = [
        { yTop: 120, h: 46, halfW: 38,  cols: 7 },
        { yTop: 172, h: 54, halfW: 72,  cols: 13 },
        { yTop: 232, h: 60, halfW: 112, cols: 19 },
        { yTop: 298, h: 66, halfW: 154, cols: 25 },
        { yTop: 370, h: 70, halfW: 196, cols: 31 },
        { yTop: 446, h: 72, halfW: 238, cols: 37 },
        { yTop: 524, h: 62, halfW: 278, cols: 43 }
    ];

    const tierSeeds = TREE_TIERS.map((tier, ti) => {
        const cols = [];
        for (let c = 0; c < tier.cols; c++) {
            const norm = tier.cols > 1 ? (c / (tier.cols - 1)) * 2 - 1 : 0; // -1..1
            const s1 = Math.abs(Math.sin((ti + 1) * 19.3 + (c + 1) * 7.13));
            const s2 = Math.abs(Math.cos((ti + 3) * 11.7 + (c + 2) * 13.4));
            cols.push({
                norm,
                baseHeightFrac: 0.58 + s1 * 0.42,
                topOffsetFrac: s2 * 0.22,
                hasNotch: s1 > 0.62,
                notchY: 0.25 + s2 * 0.45,
                phase: s1 * Math.PI * 2 + s2 * 4.0,
                freqBin: Math.min(3, Math.floor(Math.abs(norm) * 3.8))
            });
        }
        return cols;
    });

    // Helper: draw crisp 5-pointed star
    function drawStar(ctx, cx, cy, outerR, innerR) {
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
            const angle = -Math.PI / 2 + (i * Math.PI) / 5;
            const r = (i % 2 === 0) ? outerR : innerR;
            const x = cx + Math.cos(angle) * r;
            const y = cy + Math.sin(angle) * r;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
    }

    // Helper: draw wide-tracked crisp retro text (with optional dark outline for razor clarity)
    function drawTrackedText(ctx, text, cx, cy, letterSpacing, skipMask = 0, withStroke = false) {
        const chars = Array.from(text);
        if (chars.length === 0) return;
        const widths = chars.map(ch => ctx.measureText(ch).width);
        const totalW = widths.reduce((a, b) => a + b, 0) + letterSpacing * Math.max(0, chars.length - 1);
        let x = cx - totalW * 0.5;
        for (let i = 0; i < chars.length; i++) {
            const chW = widths[i];
            // Optional entrance glitch letter-dropout matching frame 00:00 ("MER  C  I  IS")
            const hidden = skipMask > 0 && (((i * 7 + skipMask) % 5) === 0 || ((i * 3 + skipMask) % 7) === 1);
            if (!hidden && chars[i] !== ' ') {
                if (withStroke) {
                    ctx.strokeText(chars[i], x + chW * 0.5, cy);
                }
                ctx.fillText(chars[i], x + chW * 0.5, cy);
            }
            x += chW + letterSpacing;
        }
    }

    // Render Phase 1: Retro Glitch Xmas Tree + "MERRY CHRISTMAS"
    function renderTreeCanvas(timeSec, bass = 0, mid = 0, treble = 0, entranceRatio = 1.0) {
        treeCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);
        const cx = CANVAS_W * 0.5;

        // 1. Crown Star (slow smooth twinkle + gentle treble/kick flare)
        const starPulse = 1.0 + treble * 0.18 + bass * 0.12 + Math.sin(timeSec * 2.6) * 0.04;
        treeCtx.save();
        treeCtx.fillStyle = '#ffffff';
        treeCtx.shadowColor = 'rgba(255, 255, 255, 0.95)';
        treeCtx.shadowBlur = 14 + treble * 14;
        drawStar(treeCtx, cx, 86, 27 * starPulse, 11.5 * starPulse);
        treeCtx.restore();

        // 2. Tiered Vertical Digital-Bar / Equalizer Christmas Tree
        const audioBands = [bass, mid, treble, (bass + treble) * 0.5];
        treeCtx.save();
        for (let ti = 0; ti < TREE_TIERS.length; ti++) {
            const tier = TREE_TIERS[ti];
            const cols = tierSeeds[ti];
            const totalTierW = tier.halfW * 2;
            const stepW = totalTierW / tier.cols;
            const barW = Math.max(4, stepW * 0.66);

            for (let c = 0; c < cols.length; c++) {
                const col = cols[c];
                const bx = cx - tier.halfW + c * stepW + (stepW - barW) * 0.5;
                const edgeTaper = 1.0 - Math.pow(Math.abs(col.norm), 1.65) * 0.34;
                const bandEnergy = audioBands[col.freqBin] || 0;

                // Calm, deliberate vertical bar shimmer + audio pulse
                const shimmer = Math.sin(timeSec * 3.1 + col.phase) * 0.5 + 0.5;
                const glitchDrop = Math.sin(timeSec * 7.5 + col.phase * 3.1) > 0.94 ? 0.62 : 1.0;

                const hFrac = Math.min(1.0, (col.baseHeightFrac * edgeTaper + bandEnergy * 0.24 + shimmer * 0.11) * glitchDrop);
                const bh = Math.max(8, tier.h * hFrac);
                const by = tier.yTop + (tier.h - bh) * (0.45 + col.topOffsetFrac * 0.45);

                // Bright luminous white-lavender core bar
                const lum = Math.min(1.0, 0.82 + shimmer * 0.16 + bandEnergy * 0.22);
                const rCol = Math.round(236 + 19 * lum);
                const gCol = Math.round(228 + 27 * lum);
                treeCtx.fillStyle = `rgb(${rCol}, ${gCol}, 255)`;
                treeCtx.fillRect(bx, by, barW, bh);

                // Internal crisp dark vertical/pixel notch cutouts
                if (col.hasNotch && bh > 22) {
                    const notchH = Math.max(4, bh * 0.16);
                    const ny = by + bh * col.notchY;
                    treeCtx.clearRect(bx + 1, ny, Math.max(2, barW - 2), notchH);
                }

                // Bright white hot tip on active equalizer bars
                if (shimmer > 0.72 || bandEnergy > 0.38) {
                    treeCtx.fillStyle = '#ffffff';
                    treeCtx.fillRect(bx, by, barW, Math.min(10, bh * 0.28));
                }
            }

            // Gentle horizontal glitch pixel accent bricks jutting slightly from tier edges
            const edgeSpark = Math.sin(timeSec * 3.8 + ti * 2.1);
            if (Math.abs(edgeSpark) > 0.45) {
                const side = edgeSpark > 0 ? 1 : -1;
                const brickW = 10 + Math.abs(Math.sin(ti * 5.2 + Math.floor(timeSec * 3))) * 14;
                const brickH = 6 + (ti % 3) * 3;
                const brickX = cx + side * (tier.halfW + 4) - (side < 0 ? brickW : 0);
                const brickY = tier.yTop + tier.h * (0.25 + ((ti * 17) % 5) * 0.12);
                treeCtx.fillStyle = 'rgba(255, 240, 255, 0.90)';
                treeCtx.fillRect(brickX, brickY, brickW, brickH);
            }
        }
        treeCtx.restore();

        // 3. Large, Ultra-Crisp Retro Greeting Text ("MERRY CHRISTMAS")
        const greeting = ((config.greetingText || 'MERRY CHRISTMAS').trim() || 'MERRY CHRISTMAS').toUpperCase().slice(0, 32);
        treeCtx.save();
        treeCtx.textAlign = 'center';
        treeCtx.textBaseline = 'middle';

        let fontSize = 94;
        let spacing = 12;
        treeCtx.font = `900 ${fontSize}px "Montserrat", "Arial Black", "Helvetica Neue", -apple-system, sans-serif`;
        // Auto-fit cleanly within 1380px width while keeping large commanding size
        const chars = Array.from(greeting);
        const rawTotalW = chars.reduce((acc, ch) => acc + treeCtx.measureText(ch).width, 0) + spacing * Math.max(0, chars.length - 1);
        const maxGreetW = 1380;
        if (rawTotalW > maxGreetW) {
            const shrink = maxGreetW / rawTotalW;
            fontSize = Math.max(48, Math.floor(fontSize * shrink));
            spacing = Math.max(4, Math.floor(spacing * shrink));
            treeCtx.font = `900 ${fontSize}px "Montserrat", "Arial Black", "Helvetica Neue", -apple-system, sans-serif`;
        }

        // Crisp dark outline backing for maximum contrast & legibility
        treeCtx.lineJoin = 'round';
        treeCtx.lineWidth = Math.max(8, Math.round(fontSize * 0.11));
        treeCtx.strokeStyle = 'rgba(6, 2, 14, 0.94)';
        treeCtx.fillStyle = '#ffffff';
        treeCtx.shadowColor = 'rgba(255, 255, 255, 0.45)';
        treeCtx.shadowBlur = 4;

        // Brief calm entrance flicker on first ~0.55s, then 100% solid sharp hold
        const skipMask = entranceRatio < 0.78 ? (Math.floor(timeSec * 10) % 9) + 1 : 0;
        drawTrackedText(treeCtx, greeting, cx, 716, spacing, skipMask, true);
        treeCtx.restore();

        treeTexture.needsUpdate = true;
    }

    // Render Phase 2: Clean Retro Neon DJ Logo (no brackets) + Subtitle
    function renderLogoCanvas() {
        logoCtx.clearRect(0, 0, CANVAS_W, CANVAS_H);
        const cx = CANVAS_W * 0.5;
        const cy = CANVAS_H * 0.45;

        const rawLogo = (config.logoText && config.logoText.trim()) ? config.logoText.trim() : getDerivedDjName();
        const logoStr = rawLogo.toUpperCase().slice(0, 22);
        const subtitleStr = (config.subtitleText || '').trim().toUpperCase().slice(0, 40);

        logoCtx.save();
        logoCtx.textAlign = 'center';
        logoCtx.textBaseline = 'middle';

        // Auto-fit bold geometric DJ logo font size cleanly across stage width (no [ ] brackets)
        const maxLogoW = 1180;
        let fontSize = 172;
        logoCtx.font = `900 ${fontSize}px "Montserrat", "Arial Black", "Helvetica Neue", -apple-system, sans-serif`;
        let measured = logoCtx.measureText(logoStr).width;
        if (measured > maxLogoW) {
            fontSize = Math.max(72, Math.floor(fontSize * (maxLogoW / measured)));
            logoCtx.font = `900 ${fontSize}px "Montserrat", "Arial Black", "Helvetica Neue", -apple-system, sans-serif`;
        }

        // Crisp dark outline + pure luminous white core for DJ Logo text
        logoCtx.lineJoin = 'round';
        logoCtx.lineWidth = Math.max(10, Math.round(fontSize * 0.08));
        logoCtx.strokeStyle = 'rgba(6, 2, 14, 0.90)';
        logoCtx.strokeText(logoStr, cx, cy);
        logoCtx.fillStyle = '#ffffff';
        logoCtx.fillText(logoStr, cx, cy);

        // Retro Monospace Subtitle underneath
        if (subtitleStr) {
            const subSize = subtitleStr.length > 26 ? 30 : 38;
            const subSpacing = subtitleStr.length > 26 ? 7 : 11;
            logoCtx.font = `800 ${subSize}px "JetBrains Mono", "SF Mono", "Courier New", monospace`;
            logoCtx.lineWidth = 6;
            logoCtx.strokeStyle = 'rgba(6, 2, 14, 0.88)';
            logoCtx.fillStyle = '#ffefff';
            drawTrackedText(logoCtx, subtitleStr, cx, cy + Math.max(155, fontSize * 1.05), subSpacing, 0, true);
        }

        logoCtx.restore();
        logoTexture.needsUpdate = true;
    }

    // -------------------------------------------------------------------------
    // 2. Full-Viewport WebGL Quad Mesh & Shader Material
    // -------------------------------------------------------------------------
    const uniforms = THREE.UniformsUtils.clone(RetroXmasGlitchShader.uniforms);
    uniforms.tTree.value = treeTexture;
    uniforms.tLogo.value = logoTexture;

    const screenMat = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: RetroXmasGlitchShader.vertexShader,
        fragmentShader: RetroXmasGlitchShader.fragmentShader,
        depthWrite: false,
        depthTest: false
    });

    const screenGeo = new THREE.PlaneGeometry(1, 1);
    const screenMesh = new THREE.Mesh(screenGeo, screenMat);
    screenMesh.position.set(0, 0, 0);
    fxGroup.add(screenMesh);

    function applyThemeColors(themeKey) {
        const resolvedKey = (themeKey === 'auto_cycle') ? XMAS_CYCLE_ORDER[0] : themeKey;
        const theme = XMAS_THEMES[resolvedKey] || XMAS_THEMES.cyber_synthwave;
        uniforms.uBgCenter.value.copy(theme.bgCenter);
        uniforms.uBgEdge.value.copy(theme.bgEdge);
        uniforms.uBgNoise.value.copy(theme.bgNoise);
        uniforms.uCoreTint.value.copy(theme.coreTint);
        uniforms.uSplitLeft.value.copy(theme.splitLeft);
        uniforms.uSplitRight.value.copy(theme.splitRight);
        uniforms.uGlowColor.value.copy(theme.glowColor);
        uniforms.uAccentColor.value.copy(theme.accentColor);
    }

    function applyBlendedThemeColors(fromKey, toKey, blendT) {
        const t = Math.max(0.0, Math.min(1.0, blendT));
        const a = XMAS_THEMES[fromKey] || XMAS_THEMES.cyber_synthwave;
        const b = XMAS_THEMES[toKey] || XMAS_THEMES.cyber_synthwave;
        uniforms.uBgCenter.value.lerpColors(a.bgCenter, b.bgCenter, t);
        uniforms.uBgEdge.value.lerpColors(a.bgEdge, b.bgEdge, t);
        uniforms.uBgNoise.value.lerpColors(a.bgNoise, b.bgNoise, t);
        uniforms.uCoreTint.value.lerpColors(a.coreTint, b.coreTint, t);
        uniforms.uSplitLeft.value.lerpColors(a.splitLeft, b.splitLeft, t);
        uniforms.uSplitRight.value.lerpColors(a.splitRight, b.splitRight, t);
        uniforms.uGlowColor.value.lerpColors(a.glowColor, b.glowColor, t);
        uniforms.uAccentColor.value.lerpColors(a.accentColor, b.accentColor, t);
    }

    function updatePlaneScale() {
        const aspect = (camera && camera.aspect) ? camera.aspect : (window.innerWidth / Math.max(1, window.innerHeight));
        const fovRad = ((camera && camera.fov) ? camera.fov : 60) * (Math.PI / 180);
        const camDist = 16.0; // Master camera rests at z = 16
        const visibleH = 2.0 * Math.tan(fovRad * 0.5) * camDist;
        const visibleW = visibleH * aspect;
        screenMesh.scale.set(visibleW * 1.02, visibleH * 1.02, 1);
        uniforms.uAspect.value = aspect;
    }

    // Subscribe to live DJ Profile changes so DJ logo & tagline stay automatically synced
    const unsubscribeDjProfile = onDjProfileChange((updatedProfile) => {
        if (!updatedProfile) return;
        const derived = getDerivedDjName();
        if (!config.logoText || config.logoText === 'jkmclaren' || config.logoText === 'DJ NAME') {
            config.logoText = derived;
        }
        if (updatedProfile.tagline && (!config.subtitleText || config.subtitleText === 'LIVE IN THE MIX')) {
            config.subtitleText = updatedProfile.tagline;
        }
        renderLogoCanvas();
    });

    // Initial setup
    applyThemeColors(config.theme);
    updatePlaneScale();
    renderTreeCanvas(0, 0, 0, 0, 1.0);
    renderLogoCanvas();

    // -------------------------------------------------------------------------
    // 3. Public API: resetTimeline, updateConfig, onResize, update, destroy
    // -------------------------------------------------------------------------
    function resetTimeline() {
        sceneElapsed = 0.0;
        glitchSpike = 0.35;
        lastTreeRedrawTime = -1.0;
        lastEntranceMask = -1;
        applyThemeColors(config.theme);
    }

    function updateConfig(nextCfg = {}) {
        if (!nextCfg || typeof nextCfg !== 'object') return;
        let logoDirty = false;
        let treeDirty = false;

        if (nextCfg.greetingText !== undefined && nextCfg.greetingText !== config.greetingText) {
            config.greetingText = String(nextCfg.greetingText);
            treeDirty = true;
        }
        if (nextCfg.logoText !== undefined && nextCfg.logoText !== config.logoText) {
            config.logoText = String(nextCfg.logoText);
            logoDirty = true;
        }
        if (nextCfg.subtitleText !== undefined && nextCfg.subtitleText !== config.subtitleText) {
            config.subtitleText = String(nextCfg.subtitleText);
            logoDirty = true;
        }
        if (nextCfg.showBrackets !== undefined && Boolean(nextCfg.showBrackets) !== config.showBrackets) {
            config.showBrackets = Boolean(nextCfg.showBrackets);
            logoDirty = true;
        }
        if (nextCfg.treeDuration !== undefined) {
            const td = Number(nextCfg.treeDuration);
            if (Number.isFinite(td)) config.treeDuration = Math.max(2.0, Math.min(12.0, td));
        }
        if (nextCfg.logoDuration !== undefined) {
            const ld = Number(nextCfg.logoDuration);
            if (Number.isFinite(ld)) config.logoDuration = Math.max(2.0, Math.min(12.0, ld));
        }
        if (nextCfg.theme !== undefined && (nextCfg.theme === 'auto_cycle' || XMAS_THEMES[nextCfg.theme])) {
            config.theme = nextCfg.theme;
            applyThemeColors(config.theme);
        }
        if (nextCfg.glitchIntensity !== undefined) {
            const gi = Number(nextCfg.glitchIntensity);
            if (Number.isFinite(gi)) config.glitchIntensity = Math.max(0.2, Math.min(2.0, gi));
        }

        if (logoDirty) renderLogoCanvas();
        if (treeDirty) renderTreeCanvas(sceneElapsed, 0, 0, 0, 1.0);
    }

    function update(delta, elapsedTime, audioData, currentBPM = 120) {
        const dt = Math.min(0.1, Math.max(0.0, delta || 0.016));
        sceneElapsed += dt;

        const bass = audioData ? (audioData.smoothedBass || audioData.bass || 0) : 0;
        const mid = audioData ? (audioData.smoothedMid || audioData.mid || 0) : 0;
        const treble = audioData ? (audioData.smoothedTreble || audioData.treble || 0) : 0;
        const transient = audioData ? (audioData.transientImpulse || 0) : 0;

        // Beat / transient glitch spike with smooth exponential decay
        glitchSpike = Math.max(0.0, glitchSpike - dt * 2.2);
        if (transient > 0.68) {
            glitchSpike = Math.min(1.1, glitchSpike + 0.36);
        }

        // Cycle choreography (calm, deliberate pacing — scales naturally with per-scene speed!)
        //   [0 .. treeDur]          -> Phase 1: Retro Xmas Tree + "MERRY CHRISTMAS"
        //   [treeDur .. totalDur]   -> Phase 2: Retro DJ Logo + Subtitle
        const treeDur = Math.max(2.0, config.treeDuration || 5.0);
        const logoDur = Math.max(2.0, config.logoDuration || 5.5);
        const totalDur = treeDur + logoDur;
        const cycleIdx = Math.floor(sceneElapsed / totalDur);
        const cycleT = sceneElapsed % totalDur;

        // Auto-Cycle retro Christmas palettes: starts on Cyan/Magenta (Cycle 0),
        // then smoothly morphs into the next retro Christmas palette during the end-of-cycle glitch burst!
        if (config.theme === 'auto_cycle') {
            const curPaletteKey = XMAS_CYCLE_ORDER[cycleIdx % XMAS_CYCLE_ORDER.length];
            const nextPaletteKey = XMAS_CYCLE_ORDER[(cycleIdx + 1) % XMAS_CYCLE_ORDER.length];
            const distToNextCycle = totalDur - cycleT;
            if (distToNextCycle < 0.65) {
                const morphT = 1.0 - (distToNextCycle / 0.65);
                const smoothT = morphT * morphT * (3.0 - 2.0 * morphT);
                applyBlendedThemeColors(curPaletteKey, nextPaletteKey, smoothT);
            } else {
                applyThemeColors(curPaletteKey);
            }
        }

        let phaseMix = 0.0;
        let slitStretch = 0.0;
        let stippleAmt = 0.0;
        let transGlitch = 0.0;
        let subtitleAlpha = 1.0;

        if (cycleT < treeDur) {
            // PHASE 1: RETRO XMAS TREE
            phaseMix = 0.0;
            // 0.00s .. 0.75s: Smooth slit-scan vertical VHS materialize
            if (cycleT < 0.75) {
                const p = cycleT / 0.75;
                slitStretch = Math.pow(1.0 - p, 1.9);
                transGlitch = Math.pow(1.0 - p, 1.4) * 1.05;
            }
            // Final 0.55s before tree->logo switch: ramp up glitch morph
            const distToSwitch = treeDur - cycleT;
            if (distToSwitch < 0.55) {
                const p = 1.0 - distToSwitch / 0.55;
                transGlitch = Math.max(transGlitch, p * 1.35);
                phaseMix = Math.pow(p, 2.2) * 0.5;
                stippleAmt = p * 0.72;
            }
        } else {
            // PHASE 2: RETRO DJ LOGO
            const logoT = cycleT - treeDur;
            phaseMix = 1.0;
            // First 0.80s: Halftone stipple & RGB lock-in
            if (logoT < 0.80) {
                const p = logoT / 0.80;
                stippleAmt = Math.pow(1.0 - p, 1.4);
                transGlitch = Math.pow(1.0 - p, 1.6) * 1.25;
                phaseMix = 0.5 + 0.5 * Math.min(1.0, p * 2.0);
                subtitleAlpha = 0.0;
            } else if (logoT < 1.35) {
                // Subtitle sweeps in smoothly
                const sp = (logoT - 0.80) / 0.55;
                subtitleAlpha = Math.min(1.0, sp);
                if (sp < 0.30) transGlitch = Math.max(transGlitch, 0.25);
            } else {
                subtitleAlpha = 1.0;
            }

            // Subtle authentic VHS horizontal slice glitch mid-hold
            const holdGlitchWindow = Math.abs(logoT - logoDur * 0.62);
            if (holdGlitchWindow < 0.18) {
                transGlitch = Math.max(transGlitch, (1.0 - holdGlitchWindow / 0.18) * 0.65);
            }

            // Final 0.52s before looping back to Xmas Tree: smooth glitch morph
            const distToLoop = logoDur - logoT;
            if (distToLoop < 0.52) {
                const p = 1.0 - distToLoop / 0.52;
                transGlitch = Math.max(transGlitch, p * 1.35);
                slitStretch = p * 0.80;
                phaseMix = 1.0 - Math.pow(p, 2.0) * 0.5;
            }
        }

        // Throttle 2D tree canvas redraws to ~18 FPS while Tree is visible for smooth calm equalizer motion
        const treeVisible = phaseMix < 0.98;
        const entranceRatio = Math.min(1.0, cycleT / 0.75);
        const curEntranceMask = entranceRatio < 0.78 ? (Math.floor(sceneElapsed * 10) % 9) + 1 : 0;
        if (treeVisible && (sceneElapsed - lastTreeRedrawTime >= 0.055 || curEntranceMask !== lastEntranceMask)) {
            lastTreeRedrawTime = sceneElapsed;
            lastEntranceMask = curEntranceMask;
            renderTreeCanvas(sceneElapsed, bass, mid, treble, entranceRatio);
        }

        // Update shader uniforms
        uniforms.uTime.value = elapsedTime;
        uniforms.uPhaseMix.value = phaseMix;
        uniforms.uGlitchBurst.value = Math.min(2.2, transGlitch + glitchSpike);
        uniforms.uSlitStretch.value = slitStretch;
        uniforms.uStippleAmt.value = stippleAmt;
        uniforms.uSubtitleAlpha.value = subtitleAlpha;
        uniforms.uBass.value = bass;
        uniforms.uTreble.value = treble;
        uniforms.uIntensity.value = config.glitchIntensity;
    }

    return {
        update,
        updateConfig,
        resetTimeline,
        onResize: updatePlaneScale,
        destroy() {
            if (typeof unsubscribeDjProfile === 'function') unsubscribeDjProfile();
            treeTexture.dispose();
            logoTexture.dispose();
            screenGeo.dispose();
            screenMat.dispose();
        },
        mesh: screenMesh
    };
}
