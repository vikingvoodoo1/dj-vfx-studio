// =============================================================================
// CHRISTMAS SKI VILLAGE (FX 28 / SCENE 29) — 60 FPS GPU-OPTIMIZED ALPINE DIORAMA
// Features:
//   - Realistic multi-octave ridged-multifractal Alpine mountain ranges & haze
//   - Undulating GLSL Aurora Borealis & glowing winter full moon corona
//   - Santa Claus & 6 Reindeer Sleigh (with glowing Rudolph nose & stardust trail)
//     gliding gracefully across the twilight sky on periodic flybys
//   - Animated vintage ski bubbles (gondolas) with growing snow caps & skiers
//   - 100% unobstructed Timber Alpine Ski Lodge, Village Church & cozy chalets
//   - Fast 10 FPS 512x340 dynamic windows (0.68 MB GPU upload — zero stutters!)
//   - Big hero Village Square Christmas tree with glossy baubles & 64 GPU lights
//   - GPU Dual-Texture Snow-Buildup Shader across mountains, slopes, roofs & tree
//     (zero extra full-screen overdraw quads!)
//   - 100% GPU Vertex-Shader Falling Snowfall (900 flakes, 0 CPU buffer uploads!)
//   - Batched GPU Chimney Smoke, Fairy Lights & String-Light Snow Caps (~29 draw calls!)
// =============================================================================

import * as THREE from 'three';
import {
    createSkiAlpineSkyTexture,
    createSkiWinterMoonTexture,
    createSkiFarMountainsTexture,
    createSkiSlopeMountainTexture,
    createSkiPineForestTexture,
    createSkiVillageArchitectureTexture,
    renderSkiVillageWindows,
    createSkiVillageTreeTexture,
    createSkiSnowGroundTexture,
    createSkiStreetLanternTexture,
    createSkiGondolaTexture,
    createSkierTexture,
    createSnowboarderTexture,
    createFallenSkierTexture,
    createSquirrelProjectileTexture,
    createSkiPisteBasherTexture,
    createSkiSnowparkTexture,
    createSkiSantaSleighTexture,
    createSkiSignpostAndSnowmanTexture,
    createGroovingSnowmanTexture,
    createSkiFramingBoughTexture,
    createSkiSmokePuffTexture,
    createSkiSnowflakeTexture,
    createSkiWarmBulbGlowTexture,
    createSkiVillageRoofSnowOverlayTexture,
    createSkiTreeSnowOverlayTexture,
    createSkiMountainSnowOverlayTexture,
    createSkiSnowCapPuffTexture,
    createSkiForegroundSnowbankTexture,
    createAlpineSquirrelTexture
} from './textures-ski-village.js';
import { createLaFolieDoucePartyRig } from './ski-village-folie-party.js';
import { createSkiVenueWalkersRig } from './ski-village-walkers.js';
import { createUnderTreePineconeRig } from './ski-village-undertree-bonks.js';

// -----------------------------------------------------------------------------
// GLSL Shader 1: Undulating Alpine Northern Lights (Aurora Borealis)
// -----------------------------------------------------------------------------
export const SkiVillageAuroraShader = {
    uniforms: {
        uTime: { value: 0.0 },
        uAudio: { value: 0.0 },
        uOpacity: { value: 0.55 },
        uColorA: { value: new THREE.Color(0x2af5b4) },
        uColorB: { value: new THREE.Color(0x5588ff) },
        uColorC: { value: new THREE.Color(0xc266ff) }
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
        uniform float uAudio;
        uniform float uOpacity;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform vec3 uColorC;
        varying vec2 vUv;

        void main() {
            if (vUv.y < 0.14 || vUv.y > 0.88) discard;

            float t = uTime * 0.22;
            float wave1 = sin(vUv.x * 5.2 + t * 1.3) * 0.14 + sin(vUv.x * 11.5 - t * 0.9) * 0.05;
            float wave2 = cos(vUv.x * 7.8 - t * 1.1) * 0.12 + sin(vUv.x * 3.4 + t * 0.7) * 0.08;

            float y1 = vUv.y - 0.42 - wave1;
            float y2 = vUv.y - 0.54 - wave2;

            // Fast algebraic curtain rays & bell curves (zero per-pixel hash noise or exp/pow!)
            float rays1 = 0.5 + 0.32 * sin(vUv.x * 26.0 + t * 1.6 + vUv.y * 2.4)
                              + 0.18 * cos(vUv.x * 53.0 - t * 1.1);
            float rays2 = 0.5 + 0.30 * cos(vUv.x * 34.0 - t * 1.9 + vUv.y * 3.0)
                              + 0.20 * sin(vUv.x * 61.0 + t * 0.85);
            float shimmer = 0.55 + 0.45 * sin(vUv.x * 24.0 + uTime * 1.4 + rays1 * 4.2);

            float k1 = y1 * 5.2;
            float k2 = y2 * 4.5;
            float k1sq = k1 * k1;
            float k2sq = k2 * k2;
            float bell1 = 1.0 / (1.0 + k1sq + 0.42 * k1sq * k1sq);
            float bell2 = 1.0 / (1.0 + k2sq + 0.42 * k2sq * k2sq);

            float band1 = bell1 * smoothstep(-0.18, 0.28, y1) * (0.45 + 0.55 * rays1);
            float band2 = bell2 * smoothstep(-0.15, 0.32, y2) * (0.40 + 0.60 * rays2);

            float edgeX = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
            float edgeY = smoothstep(0.14, 0.28, vUv.y) * smoothstep(0.88, 0.68, vUv.y);

            vec3 col1 = mix(uColorA, uColorB, clamp(y1 * 2.5 + 0.35, 0.0, 1.0));
            vec3 col2 = mix(uColorB, uColorC, clamp(y2 * 2.2 + 0.45, 0.0, 1.0));

            vec3 finalCol = (col1 * band1 * 1.15 + col2 * band2 * 0.85) * (0.85 + 0.35 * shimmer + uAudio * 0.38);
            float alpha = clamp((band1 + band2 * 0.85) * edgeX * edgeY * uOpacity * (0.88 + uAudio * 0.32), 0.0, 0.92);
            if (alpha < 0.01) discard;

            gl_FragColor = vec4(finalCol, alpha);
        }
    `
};

// -----------------------------------------------------------------------------
// GLSL Shader 2: Organic Wind-Drifted Snow Blend + Live Aurora Reflections on Snow!
// Uses procedural multi-octave wind-drift noise so snow gathers naturally in
// sheltered hollows & patchy ridges (ZERO uniform "cake-icing" look!) and catches
// live shimmering Northern Lights color reflections on snowy mountain slopes!
// -----------------------------------------------------------------------------
const SkiSnowBlendShader = {
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform sampler2D tBase;
        uniform sampler2D tSnow;
        uniform float uSnowMix;
        uniform float uAuroraReflect;
        uniform float uTime;
        uniform vec3 uAuroraColorA;
        uniform vec3 uAuroraColorB;
        varying vec2 vUv;

        float hash21(vec2 p) {
            return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        void main() {
            vec4 baseCol = texture2D(tBase, vUv);
            vec4 snowCol = texture2D(tSnow, vUv);
            // Early transparent pixel discard — skips 60%+ empty sky pixels across all 4 layered quads!
            if (baseCol.a < 0.01 && snowCol.a < 0.01) discard;

            float outAlpha = baseCol.a;
            vec3 rgb = baseCol.rgb;
            float drift = 0.5;

            if (snowCol.a > 0.01 && uSnowMix > 0.005) {
                // Fast trigonometric multi-scale wind-drift mask (~8x faster than 3-octave 12-sin vnoise!)
                float d1 = sin(vUv.x * 43.0 + vUv.y * 19.0) * cos(vUv.y * 31.0 - vUv.x * 13.0);
                float d2 = sin(vUv.x * 107.0 - vUv.y * 79.0);
                drift = clamp(0.5 + 0.34 * d1 + 0.16 * d2, 0.0, 1.0);
                float patchMask = smoothstep(drift * 0.85 - 0.16, drift * 0.85 + 0.24, uSnowMix * 1.12);
                float snowAlpha = snowCol.a * patchMask * (0.72 + 0.28 * uSnowMix);
                outAlpha = max(baseCol.a, snowAlpha);
                if (outAlpha < 0.01) discard;

                if (snowAlpha > 0.01) {
                    float grain = hash21(floor(vUv * 420.0));
                    vec3 texturedSnow = snowCol.rgb * (0.91 + 0.11 * drift + step(0.955, grain) * 0.14);
                    rgb = mix(baseCol.rgb, texturedSnow, clamp(snowAlpha / max(outAlpha, 0.001), 0.0, 1.0));
                }
            } else if (outAlpha < 0.01) {
                discard;
            }

            // Live Shimmering Aurora Borealis Color Reflections on Bright Snowy Mountain Faces!
            if (uAuroraReflect > 0.005 && vUv.y > 0.18) {
                float lum = dot(rgb, vec3(0.299, 0.587, 0.114));
                if (lum > 0.32) {
                    float snowSurface = smoothstep(0.32, 0.72, lum) * smoothstep(0.18, 0.65, vUv.y);
                    float wave = 0.5 + 0.5 * sin(vUv.x * 7.5 + uTime * 0.42 + drift * 3.8);
                    float shimmer = 0.55 + 0.45 * sin(vUv.x * 18.0 - uTime * 0.75 + vUv.y * 6.0);
                    vec3 aurCol = mix(uAuroraColorA, uAuroraColorB, wave);
                    rgb += aurCol * snowSurface * shimmer * uAuroraReflect;
                }
            }

            gl_FragColor = vec4(rgb, outAlpha);
        }
    `
};

// -----------------------------------------------------------------------------
// GLSL Shader 2b: Single-Draw-Call Bass-Hit Snow Shake-Off Powder Cascade!
// -----------------------------------------------------------------------------
const SkiSnowShakeBurstShader = {
    vertexShader: `
        attribute vec3 aVel; // x: driftX, y: fallSpeed, z: size
        uniform float uBurstT;
        varying float vAlpha;

        void main() {
            float t = clamp(uBurstT, 0.0, 1.0);
            vec3 pos = position;
            pos.x += aVel.x * t * 3.2;
            pos.y += (0.55 * t - 3.6 * t * t) * aVel.y;

            vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
            gl_Position = projectionMatrix * mvPosition;
            float sz = aVel.z * (0.75 + t * 0.85);
            gl_PointSize = clamp(sz * (310.0 / max(-mvPosition.z, 1.0)), 4.0, 52.0);
            vAlpha = smoothstep(0.0, 0.09, t) * (1.0 - smoothstep(0.48, 1.0, t)) * 0.88;
        }
    `,
    fragmentShader: `
        uniform sampler2D uMap;
        varying float vAlpha;

        void main() {
            vec4 tex = texture2D(uMap, gl_PointCoord);
            float a = tex.a * vAlpha;
            if (a < 0.015) discard;
            gl_FragColor = vec4(tex.rgb, a);
        }
    `
};

// -----------------------------------------------------------------------------
// GLSL Shader 3: 100% GPU Vertex-Animated 3D Falling Snowfall (0 CPU Loops!)
// -----------------------------------------------------------------------------
const SkiSnowfallShader = {
    vertexShader: `
        attribute vec3 aSeed;   // x: phase, y: driftAmp, z: speedMul
        attribute float aSize;
        uniform float uTime;
        uniform float uWind;
        uniform float uFallSpeed;
        uniform float uMinY;
        uniform float uSpanY;
        uniform float uMinX;
        uniform float uSpanX;
        varying float vAlpha;

        void main() {
            vec3 pos = position;
            float fall = uTime * uFallSpeed * aSeed.z;
            pos.y = uMinY + mod((position.y - uMinY) - fall, uSpanY);
            float drift = uTime * uWind * 0.55 + sin(uTime * 1.15 + aSeed.x + pos.y * 0.35) * aSeed.y;
            pos.x = uMinX + mod((position.x - uMinX) + drift, uSpanX);

            vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
            gl_Position = projectionMatrix * mvPosition;
            gl_PointSize = clamp(aSize * (300.0 / max(-mvPosition.z, 1.0)), 2.0, 34.0);
            vAlpha = smoothstep(uMinY, uMinY + 2.2, pos.y) * smoothstep(uMinY + uSpanY, uMinY + uSpanY - 2.2, pos.y);
        }
    `,
    fragmentShader: `
        uniform sampler2D uMap;
        uniform float uOpacity;
        varying float vAlpha;

        void main() {
            vec4 tex = texture2D(uMap, gl_PointCoord);
            float a = tex.a * uOpacity * vAlpha;
            if (a < 0.015) discard;
            gl_FragColor = vec4(tex.rgb, a);
        }
    `
};

// -----------------------------------------------------------------------------
// GLSL Shader 4: Single-Draw-Call Batched Twinkling Fairy Lights (112 Bulbs in 1 Call!)
// -----------------------------------------------------------------------------
const SkiTwinklePointsShader = {
    vertexShader: `
        attribute vec3 aColor;
        attribute vec3 aAnim;   // x: phase, y: speed, z: baseSize
        uniform float uTime;
        uniform float uBeat;
        uniform float uTreble;
        varying vec3 vColor;
        varying float vTwinkle;

        void main() {
            float tw = 0.44 + 0.56 * (0.5 + 0.5 * sin(uTime * aAnim.y + aAnim.x));
            vTwinkle = min(1.15, tw * (0.86 + uTreble * 0.35 + uBeat * 0.25));
            vColor = aColor;
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mvPosition;
            float sz = aAnim.z * (0.82 + tw * 0.38 + uBeat * 0.16);
            gl_PointSize = clamp(sz * (320.0 / max(-mvPosition.z, 1.0)), 3.0, 48.0);
        }
    `,
    fragmentShader: `
        uniform sampler2D uMap;
        varying vec3 vColor;
        varying float vTwinkle;

        void main() {
            vec4 tex = texture2D(uMap, gl_PointCoord);
            float a = tex.a * vTwinkle;
            if (a < 0.015) discard;
            gl_FragColor = vec4(tex.rgb * vColor, a);
        }
    `
};

// -----------------------------------------------------------------------------
// GLSL Shader 5: Single-Draw-Call GPU Curling Chimney Smoke Plumes (28 Puffs in 1 Call!)
// -----------------------------------------------------------------------------
const SkiChimneySmokeShader = {
    vertexShader: `
        attribute vec3 aMeta; // x: lifeOffset, y: speed, z: phase
        uniform float uTime;
        uniform float uBreeze;
        varying float vAlpha;

        void main() {
            float l = fract(aMeta.x + uTime * aMeta.y);
            vec3 pos = position;
            pos.x += l * 3.1 * uBreeze + sin(uTime * 1.2 + aMeta.z + l * 4.0) * 0.42;
            pos.y += l * 5.6;

            vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
            gl_Position = projectionMatrix * mvPosition;
            float sz = 0.72 + l * 2.45;
            gl_PointSize = clamp(sz * (310.0 / max(-mvPosition.z, 1.0)), 6.0, 96.0);
            vAlpha = sin(l * 3.14159265) * 0.42 * (1.0 - l * 0.35);
        }
    `,
    fragmentShader: `
        uniform sampler2D uMap;
        varying float vAlpha;

        void main() {
            vec4 tex = texture2D(uMap, gl_PointCoord);
            float a = tex.a * vAlpha;
            if (a < 0.01) discard;
            gl_FragColor = vec4(tex.rgb, a);
        }
    `
};

const MOOD_PRESETS = {
    cozy_twilight: {
        auroraOpacity: 0.46,
        auroraColorA: 0x2af5b4,
        auroraColorB: 0x4b8eff,
        auroraColorC: 0xb66eff,
        warmth: 1.08,
        groundTint: 0xdcecfb
    },
    northern_lights: {
        auroraOpacity: 0.88,
        auroraColorA: 0x1effb8,
        auroraColorB: 0x26d0ff,
        auroraColorC: 0xd45cff,
        warmth: 0.96,
        groundTint: 0xc6e8f8
    },
    apres_ski: {
        auroraOpacity: 0.84,
        auroraColorA: 0x1cf5b8,
        auroraColorB: 0x38a6ff,
        auroraColorC: 0xd85aff,
        warmth: 1.25,
        groundTint: 0xdde8fc
    }
};

function createSnowBlendMaterial(baseTex, snowTex, initialMix = 0.06, auroraReflect = 0.0) {
    return new THREE.ShaderMaterial({
        uniforms: {
            tBase: { value: baseTex },
            tSnow: { value: snowTex },
            uSnowMix: { value: initialMix },
            uAuroraReflect: { value: auroraReflect },
            uTime: { value: 0.0 },
            uAuroraColorA: { value: new THREE.Color(0x1cf5b8) },
            uAuroraColorB: { value: new THREE.Color(0xd85aff) }
        },
        vertexShader: SkiSnowBlendShader.vertexShader,
        fragmentShader: SkiSnowBlendShader.fragmentShader,
        transparent: true,
        depthWrite: false,
        fog: false
    });
}

export function createChristmasSkiVillageScene(parentGroup, options = {}) {
    // -------------------------------------------------------------------------
    // 1. Live Configuration & Slow Subtle Progressive Snow Buildup State
    // -------------------------------------------------------------------------
    const config = {
        mood: 'apres_ski',
        snowIntensity: 1.0,
        showAurora: true,
        showSkiersAndLift: true,
        cameraGlide: true,
        folieParty: true,
        danceSpeed: 0.50 // Smooth relaxed half-time musical groove by default (adjustable 0.20x..1.50x!)
    };
    let snowAccum = 0.06; // Starts light & gathers slowly and subtly as snow falls!
    let danceBeatPhase = 0.0; // Continuous integrated beat phase -> zero jumps when dragging Dance Speed slider!

    // -------------------------------------------------------------------------
    // 2. Procedural Painterly Textures
    // -------------------------------------------------------------------------
    const skyTex = createSkiAlpineSkyTexture();
    const moonTex = createSkiWinterMoonTexture();
    const farMtnTex = createSkiFarMountainsTexture();
    const farMtnSnowTex = createSkiMountainSnowOverlayTexture(true);
    const skiSlopeTex = createSkiSlopeMountainTexture();
    const skiSlopeSnowTex = createSkiMountainSnowOverlayTexture(false);
    const pineForestTex = createSkiPineForestTexture();
    const villageArchTex = createSkiVillageArchitectureTexture();
    const villageRoofSnowTex = createSkiVillageRoofSnowOverlayTexture();
    const treeTex = createSkiVillageTreeTexture();
    const treeSnowTex = createSkiTreeSnowOverlayTexture();
    const snowGroundTex = createSkiSnowGroundTexture();
    const lanternTex = createSkiStreetLanternTexture();
    const gondolaWhiteTex = createSkiGondolaTexture('white');
    const gondolaBlackTex = createSkiGondolaTexture('black');
    const gondolaPinkTex = createSkiGondolaTexture('pink');
    const squirrelTex = createAlpineSquirrelTexture();
    const skierRedTex = createSkierTexture('#dc2638');
    const skierBlueTex = createSkierTexture('#2280d6');
    const skierGoldTex = createSkierTexture('#e8a322');
    const skierTealTex = createSkierTexture('#18a898');
    const snowboardOrangeTex = createSnowboarderTexture('#ff5a1f', '#00e5ff');
    const snowboardPinkTex = createSnowboarderTexture('#ee2b86', '#ffe45e');
    const snowboardGreenTex = createSnowboarderTexture('#18c27a', '#ffffff');
    const snowboardVioletTex = createSnowboarderTexture('#8a2be2', '#00ffcc');
    const fallenRedTex = createFallenSkierTexture('#dc2638');
    const fallenBlueTex = createFallenSkierTexture('#2280d6');
    const fallenGoldTex = createFallenSkierTexture('#e8a322');
    const squirrelNutTex = createSquirrelProjectileTexture('nut');
    const squirrelSnowballTex = createSquirrelProjectileTexture('snowball');
    const pisteBasherTex = createSkiPisteBasherTexture();
    const snowparkTex = createSkiSnowparkTexture();
    const santaSleighTex = createSkiSantaSleighTexture();
    const signpostSnowmanTex = createSkiSignpostAndSnowmanTexture();
    const snowmanClassicTex = createGroovingSnowmanTexture('classic');
    const snowmanApresTex = createGroovingSnowmanTexture('apres');
    const framingBoughTex = createSkiFramingBoughTexture();
    const smokePuffTex = createSkiSmokePuffTexture();
    const snowflakeTex = createSkiSnowflakeTexture();
    const warmBulbTex = createSkiWarmBulbGlowTexture();
    const snowCapPuffTex = createSkiSnowCapPuffTexture();
    const fgSnowbankTex = createSkiForegroundSnowbankTexture();

    // Fast 384x256 Dynamic Disco Windows Canvas (0.39 MB upload @ ~7 FPS, generateMipmaps=false!)
    const windowsCanvas = document.createElement('canvas');
    windowsCanvas.width = 384;
    windowsCanvas.height = 256;
    const windowsCtx = windowsCanvas.getContext('2d');
    const windowsTex = new THREE.CanvasTexture(windowsCanvas);
    windowsTex.colorSpace = THREE.SRGBColorSpace;
    windowsTex.generateMipmaps = false;
    windowsTex.minFilter = THREE.LinearFilter;
    windowsTex.magFilter = THREE.LinearFilter;
    renderSkiVillageWindows(windowsCtx, 0, null, { mood: config.mood, cozyWarmth: 1.08 });
    windowsTex.needsUpdate = true;

    // -------------------------------------------------------------------------
    // 3. LAYER 1 (Order 1..4) — SKY, AURORA, WINTER MOON & SANTA SLEIGH FLYBY
    // -------------------------------------------------------------------------
    const skyMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(210.0, 96.0),
        new THREE.MeshBasicMaterial({ map: skyTex, depthWrite: false, fog: false })
    );
    skyMesh.position.set(0, 3.8, -28.0);
    skyMesh.renderOrder = 1;
    parentGroup.add(skyMesh);

    const auroraMat = new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.clone(SkiVillageAuroraShader.uniforms),
        vertexShader: SkiVillageAuroraShader.vertexShader,
        fragmentShader: SkiVillageAuroraShader.fragmentShader,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false
    });
    const auroraMesh = new THREE.Mesh(new THREE.PlaneGeometry(148.0, 38.0), auroraMat);
    auroraMesh.position.set(0.5, 11.4, -24.5);
    auroraMesh.renderOrder = 2;
    parentGroup.add(auroraMesh);

    const moonPos = new THREE.Vector3(-12.5, 11.0, -23.0);
    const moonMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(7.2, 7.2),
        new THREE.MeshBasicMaterial({ map: moonTex, transparent: true, depthWrite: false, fog: false })
    );
    moonMesh.position.copy(moonPos);
    moonMesh.renderOrder = 3;
    parentGroup.add(moonMesh);

    const moonCoronaMat = new THREE.MeshBasicMaterial({
        map: moonTex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0.42,
        fog: false
    });
    const moonCoronaMesh = new THREE.Mesh(new THREE.PlaneGeometry(15.5, 15.5), moonCoronaMat);
    moonCoronaMesh.position.set(moonPos.x, moonPos.y, moonPos.z - 0.15);
    moonCoronaMesh.renderOrder = 3;
    parentGroup.add(moonCoronaMesh);

    // Santa Claus & 6 Flying Reindeer Sleigh + Magical Golden Stardust Trail
    const santaGroup = new THREE.Group();
    const santaMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(10.8, 2.7),
        new THREE.MeshBasicMaterial({
            map: santaSleighTex,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            fog: false
        })
    );
    santaMesh.renderOrder = 4;
    santaGroup.add(santaMesh);
    santaGroup.visible = false;
    parentGroup.add(santaGroup);

    // Batched Santa Stardust Trail (24 golden sparkles behind sleigh in 1 draw call!)
    const stardustCount = 24;
    const stardustPositions = new Float32Array(stardustCount * 3);
    const stardustGeo = new THREE.BufferGeometry();
    stardustGeo.setAttribute('position', new THREE.BufferAttribute(stardustPositions, 3));
    const stardustMat = new THREE.PointsMaterial({
        map: warmBulbTex,
        size: 0.55,
        color: 0xffe488,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false
    });
    const santaStardust = new THREE.Points(stardustGeo, stardustMat);
    santaStardust.renderOrder = 4;
    santaStardust.visible = false;
    parentGroup.add(santaStardust);

    let santaActive = false;
    let santaProgress = 0.0;
    let santaDir = 1; // 1 = left-to-right, -1 = right-to-left
    let santaNextLaunchTime = 3.2; // First magical flyby arrives ~3.2s after opening scene!
    const SANTA_FLIGHT_DURATION = 11.5;

    // -------------------------------------------------------------------------
    // 4. LAYER 2 (Order 5..7) — REALISTIC FRACTAL MOUNTAINS & SKI SLOPE
    // Single-pass GPU dual-texture snow-buildup blend (ZERO duplicate full-screen quads!)
    // -------------------------------------------------------------------------
    // Far Alpine Peaks & Midground Ski Slopes with Organic Wind-Drift Snow + Live Aurora Snow Reflections!
    const farMtnMat = createSnowBlendMaterial(farMtnTex, farMtnSnowTex, 0.06, 0.28);
    const farMtnMesh = new THREE.Mesh(new THREE.PlaneGeometry(156.0, 58.0), farMtnMat);
    farMtnMesh.position.set(0, 4.2, -21.0);
    farMtnMesh.renderOrder = 5;
    parentGroup.add(farMtnMesh);

    const skiSlopeMat = createSnowBlendMaterial(skiSlopeTex, skiSlopeSnowTex, 0.05, 0.22);
    const skiSlopeMesh = new THREE.Mesh(new THREE.PlaneGeometry(124.0, 44.0), skiSlopeMat);
    skiSlopeMesh.position.set(0, 1.4, -16.4);
    skiSlopeMesh.renderOrder = 6;
    parentGroup.add(skiSlopeMesh);

    // -------------------------------------------------------------------------
    // 4b. LAYER 2b (Order 7) — VAL D'ISÈRE 3S OLYMPIQUE GONDOLAS + SKIERS
    // Climbs continuously from lower-left valley ALL THE WAY past the TOP-RIGHT summit!
    // -------------------------------------------------------------------------
    const skiActivityGroup = new THREE.Group();
    parentGroup.add(skiActivityGroup);

    const liftStart = new THREE.Vector3(-40.0, -3.4, -15.2);
    const liftEnd = new THREE.Vector3(44.0, 17.8, -15.2);
    const _cableScratch = new THREE.Vector3(); // Pre-allocated scratch (0 GC!)

    function sampleCablePointInto(outVec, t, sag = 0.44) {
        outVec.lerpVectors(liftStart, liftEnd, t);
        const spanFrac = (t * 5.0) % 1.0;
        outVec.y -= Math.sin(spanFrac * Math.PI) * sag;
        return outVec;
    }

    // 3S Twin-Track Carrying Cables (uphill pair + downhill pair!)
    const cableOffsets = [0.22, 0.12, -0.10, -0.20];
    for (let cIdx = 0; cIdx < cableOffsets.length; cIdx++) {
        const pts = [];
        for (let i = 0; i <= 56; i++) {
            const p = sampleCablePointInto(new THREE.Vector3(), i / 56, 0.44);
            p.y += cableOffsets[cIdx];
            pts.push(p);
        }
        const cableLine = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(pts),
            new THREE.LineBasicMaterial({ color: cIdx < 2 ? 0x4b6482 : 0x324660, transparent: true, opacity: 0.78, fog: false })
        );
        cableLine.renderOrder = 7;
        skiActivityGroup.add(cableLine);
    }

    const pylonStops = [0.18, 0.36, 0.54, 0.72, 0.90];
    const pylonMat = new THREE.MeshBasicMaterial({ color: 0x1b2b40, fog: false });
    const pylonCrossMat = new THREE.MeshBasicMaterial({ color: 0x2c425e, fog: false });
    for (const pt of pylonStops) {
        sampleCablePointInto(_cableScratch, pt, 0.0);
        const mast = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 6.0), pylonMat);
        mast.position.set(_cableScratch.x, _cableScratch.y - 2.8, _cableScratch.z - 0.08);
        mast.renderOrder = 7;
        skiActivityGroup.add(mast);

        const crossBar = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.20), pylonCrossMat);
        crossBar.position.set(_cableScratch.x, _cableScratch.y + 0.18, _cableScratch.z - 0.06);
        crossBar.renderOrder = 7;
        skiActivityGroup.add(crossBar);
    }

    // Fleet: 8 Val d'Isère 3S Olympique Cabins — White, Black & ONE signature Pink rotating evenly!
    // Continuous 2-way loopPos in [0, 2): [0, 1) climbs all the way to top-right, [1, 2) descends back down!
    const gondolaFleetTex = [
        gondolaWhiteTex,
        gondolaBlackTex,
        gondolaWhiteTex,
        gondolaPinkTex,   // The 1 iconic Pink Val d'Isère Olympique cabin!
        gondolaBlackTex,
        gondolaWhiteTex,
        gondolaBlackTex,
        gondolaWhiteTex
    ];
    const gondolas = [];
    const gondolaSnowCapGeo = new THREE.PlaneGeometry(1.36, 0.44);
    const gondolaSnowCapMat = new THREE.MeshBasicMaterial({
        map: snowCapPuffTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.15,
        fog: false
    });
    for (let i = 0; i < gondolaFleetTex.length; i++) {
        const gMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(2.38, 2.98),
            new THREE.MeshBasicMaterial({
                map: gondolaFleetTex[i],
                transparent: true,
                depthWrite: false,
                fog: false
            })
        );
        gMesh.renderOrder = 7;

        const gSnowCap = new THREE.Mesh(gondolaSnowCapGeo, gondolaSnowCapMat);
        gSnowCap.position.set(0, -1.04, 0.04);
        gSnowCap.renderOrder = 7;

        const gPivot = new THREE.Group();
        // Align 3S bogie pulley wheels (top 11% of texture) directly onto the twin cables!
        gMesh.position.y = -1.18;
        gPivot.add(gMesh);
        gPivot.add(gSnowCap);
        skiActivityGroup.add(gPivot);
        gondolas.push({
            pivot: gPivot,
            snowCap: gSnowCap,
            loopPos: (i * (2.0 / gondolaFleetTex.length) + 0.08) % 2.0,
            speed: 0.036,
            swayPhase: i * 1.15
        });
    }

    const leftSlopeCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-34.0, 6.8, -15.6),
        new THREE.Vector3(-23.5, 3.6, -15.6),
        new THREE.Vector3(-12.5, 0.1, -15.6),
        new THREE.Vector3(-3.0, -3.6, -15.6),
        new THREE.Vector3(6.5, -8.2, -15.6)
    ]);
    const rightSlopeCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(35.5, 2.2, -15.6),
        new THREE.Vector3(26.5, -1.8, -15.6),
        new THREE.Vector3(18.5, -5.2, -15.6),
        new THREE.Vector3(12.2, -8.4, -15.6)
    ]);
    const _skierPosScratch = new THREE.Vector3();

    // Active Alpine Piste Basher (PistenBully Snowcat Groomer) locked 100% onto the snowy right hill!
    // Coordinates verified strictly below sampleSkiSlopeHorizonY so tracks NEVER leave the snow!
    const pisteBasherCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(15.2, -1.15, -15.45),
        new THREE.Vector3(19.6, -0.05, -15.45),
        new THREE.Vector3(24.0,  1.05, -15.45),
        new THREE.Vector3(28.2,  2.05, -15.45)
    ]);
    const _basherPosScratch = new THREE.Vector3();
    const _basherTanScratch = new THREE.Vector3();

    const pisteBasherGroup = new THREE.Group();
    const pisteBasherMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(4.2, 2.1),
        new THREE.MeshBasicMaterial({
            map: pisteBasherTex,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            fog: false
        })
    );
    pisteBasherMesh.renderOrder = 7;
    pisteBasherGroup.add(pisteBasherMesh);

    // Flashing Amber-Orange Rooftop Warning Beacon Halo on top of Piste Basher cab!
    const basherBeaconMat = new THREE.MeshBasicMaterial({
        map: warmBulbTex,
        color: 0xff8c00,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.9,
        fog: false
    });
    const basherBeaconMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 1.65), basherBeaconMat);
    basherBeaconMesh.position.set(0.03, 0.42, 0.05);
    basherBeaconMesh.renderOrder = 7;
    pisteBasherGroup.add(basherBeaconMesh);

    // Subtle Headlight Glare Flare at front of cab
    const basherHeadlightMat = new THREE.MeshBasicMaterial({
        map: warmBulbTex,
        color: 0xfff5d4,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.72,
        fog: false
    });
    const basherHeadlightMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.25), basherHeadlightMat);
    basherHeadlightMesh.position.set(0.55, -0.08, 0.05);
    basherHeadlightMesh.renderOrder = 7;
    pisteBasherGroup.add(basherHeadlightMesh);

    skiActivityGroup.add(pisteBasherGroup);
    let pisteBasherCycle = 0.18; // Starts visibly mid-lower slope climbing very slowly up!

    // 12 Lively Alpine Slope Riders with varied random styles:
    // agile tight carvers, wide sweeping cruisers, freestyle snowboarders & comical wipeout skiers!
    const skierTexPool = [skierRedTex, skierBlueTex, skierGoldTex, skierTealTex];
    const fallenTexPool = [fallenRedTex, fallenBlueTex, fallenGoldTex, fallenRedTex];
    const snowboardTexPool = [snowboardOrangeTex, snowboardPinkTex, snowboardGreenTex, snowboardVioletTex];
    const skiers = [];
    for (let i = 0; i < 12; i++) {
        const role = i < 4 ? 'carver' : (i < 8 ? 'snowboarder' : 'faller');
        const isRightRun = (i === 3 || i === 6 || i === 7 || i === 10 || i === 11);
        const baseTex = role === 'snowboarder'
            ? snowboardTexPool[i % snowboardTexPool.length]
            : skierTexPool[i % skierTexPool.length];
        const sMat = new THREE.MeshBasicMaterial({
            map: baseTex,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            fog: false
        });
        const sMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(role === 'snowboarder' ? 1.32 : 1.24, role === 'snowboarder' ? 1.32 : 1.24),
            sMat
        );
        sMesh.renderOrder = 7;
        if (isRightRun) sMesh.scale.x = -1.0;
        skiActivityGroup.add(sMesh);
        skiers.push({
            mesh: sMesh,
            mat: sMat,
            role,
            baseTex,
            fallenTex: fallenTexPool[i % fallenTexPool.length],
            curve: isRightRun ? rightSlopeCurve : leftSlopeCurve,
            isRightRun,
            t: (i * 0.13 + (role === 'faller' ? 0.07 : 0.0)) % 1.0,
            speed: role === 'carver'
                ? (0.054 + (i % 3) * 0.015)
                : (role === 'snowboarder' ? (0.052 + (i % 3) * 0.014) : (0.046 + (i % 2) * 0.012)),
            carveAmp: role === 'carver' ? (1.15 + (i % 3) * 0.42) : (role === 'snowboarder' ? (0.95 + (i % 2) * 0.45) : (0.65 + (i % 3) * 0.25)),
            carveFreq: role === 'carver' ? (14.0 + (i % 3) * 5.5) : (role === 'snowboarder' ? (9.5 + (i % 3) * 3.0) : (8.5 + (i % 2) * 3.5)),
            phase: i * 1.95,
            fallAtT: 0.34 + (i % 4) * 0.12,
            fallTimer: 0.0,
            hasFallenThisRun: false
        });
    }

    // -------------------------------------------------------------------------
    // 4c. VAL D'ISÈRE FREESTYLE SNOWPARK (Big Kicker Jump + Rainbow Jib Rail + Tricksters!)
    // Positioned cleanly on the left snowy hillside strictly below wyHorizon (+4.15)!
    // -------------------------------------------------------------------------
    const snowparkMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(14.8, 7.4),
        new THREE.MeshBasicMaterial({
            map: snowparkTex,
            transparent: true,
            depthWrite: false,
            fog: false
        })
    );
    snowparkMesh.position.set(-18.2, 1.55, -15.48);
    snowparkMesh.renderOrder = 7;
    skiActivityGroup.add(snowparkMesh);

    // 4 Freestyle Park Riders: 2 Big-Air Kicker Tricksters + 2 Rainbow Rail Grinders!
    const parkRiderConfigs = [
        { type: 'kicker', trick: 'backflip',    tex: snowboardOrangeTex, phase: 0.00, speed: 0.17 },
        { type: 'kicker', trick: 'double_cork', tex: skierRedTex,        phase: 0.50, speed: 0.16 },
        { type: 'rail',   trick: 'rail_360',    tex: snowboardPinkTex,   phase: 0.25, speed: 0.19 },
        { type: 'rail',   trick: 'rail_grab',   tex: skierGoldTex,       phase: 0.75, speed: 0.18 }
    ];
    const parkRiders = [];
    const trickSparkGeo = new THREE.PlaneGeometry(1.15, 1.15);
    for (let i = 0; i < parkRiderConfigs.length; i++) {
        const cfg = parkRiderConfigs[i];
        const pMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(1.36, 1.36),
            new THREE.MeshBasicMaterial({
                map: cfg.tex,
                transparent: true,
                depthWrite: false,
                side: THREE.DoubleSide,
                fog: false
            })
        );
        pMesh.renderOrder = 7;
        skiActivityGroup.add(pMesh);

        // Sparkling neon/gold trick aura flash when hitting apex big-air or grinding the rainbow rail!
        const sparkMat = new THREE.MeshBasicMaterial({
            map: warmBulbTex,
            color: i % 2 === 0 ? 0x00f0ff : 0xffdf58,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            opacity: 0.0,
            fog: false
        });
        const sparkMesh = new THREE.Mesh(trickSparkGeo, sparkMat);
        sparkMesh.renderOrder = 7;
        skiActivityGroup.add(sparkMesh);

        parkRiders.push({
            mesh: pMesh,
            sparkMesh,
            sparkMat,
            type: cfg.type,
            trick: cfg.trick,
            t: cfg.phase,
            speed: cfg.speed,
            runCount: i
        });
    }

    // -------------------------------------------------------------------------
    // 5. LAYER 3 (Order 8..9) — PINE FOREST RIDGE & LIGHTWEIGHT SNOW VALLEY FLOOR
    // -------------------------------------------------------------------------
    const pineForestMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(112.0, 26.0),
        new THREE.MeshBasicMaterial({ map: pineForestTex, transparent: true, depthWrite: false, fog: false })
    );
    pineForestMesh.position.set(0, -0.35, -12.6);
    pineForestMesh.renderOrder = 8;
    parentGroup.add(pineForestMesh);

    // Lightweight MeshBasicMaterial (pre-lit with moonlight & warm lantern pools -> 10x faster!)
    // Positioned strictly in front of village foundation line (renderOrder 9 < buildings 11)
    const snowGroundMat = new THREE.MeshBasicMaterial({
        map: snowGroundTex,
        color: 0xdcecfb,
        transparent: true,
        depthWrite: false,
        fog: false
    });
    const snowGroundMesh = new THREE.Mesh(new THREE.PlaneGeometry(136.0, 28.0), snowGroundMat);
    snowGroundMesh.position.set(0.0, -9.1, 3.2);
    snowGroundMesh.rotation.x = -Math.PI / 2 + 0.035;
    snowGroundMesh.renderOrder = 9;
    parentGroup.add(snowGroundMesh);

    // -------------------------------------------------------------------------
    // 6. LAYER 4 (Order 10..12) — GPU CHIMNEY SMOKE, VILLAGE CHALETS + ROOF SNOW & WINDOWS
    // -------------------------------------------------------------------------
    const villageCenterX = -0.5;
    const villageCenterY = 0.95;
    const villageZ = -9.2;
    const villageW = 34.0;
    const villageH = 22.6;

    // Single-Draw-Call GPU Chimney Smoke Plumes (28 puffs -> 1 draw call, 0 CPU loops!)
    const chimneyOrigins = [
        [-15.07, 2.19, -9.32],
        [-6.90, 5.50, -9.32],
        [0.05, 4.91, -9.32],
        [13.73, 2.24, -9.32]
    ];
    const smokeTotal = chimneyOrigins.length * 7;
    const smokePosArr = new Float32Array(smokeTotal * 3);
    const smokeMetaArr = new Float32Array(smokeTotal * 3);
    let smIdx = 0;
    for (let c = 0; c < chimneyOrigins.length; c++) {
        for (let p = 0; p < 7; p++) {
            smokePosArr[smIdx * 3] = chimneyOrigins[c][0];
            smokePosArr[smIdx * 3 + 1] = chimneyOrigins[c][1];
            smokePosArr[smIdx * 3 + 2] = chimneyOrigins[c][2];
            smokeMetaArr[smIdx * 3] = p / 7;
            smokeMetaArr[smIdx * 3 + 1] = 0.14 + (c % 2) * 0.025;
            smokeMetaArr[smIdx * 3 + 2] = c * 2.1 + p * 0.85;
            smIdx++;
        }
    }
    const smokeGeo = new THREE.BufferGeometry();
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePosArr, 3));
    smokeGeo.setAttribute('aMeta', new THREE.BufferAttribute(smokeMetaArr, 3));
    const smokeShaderMat = new THREE.ShaderMaterial({
        uniforms: {
            uMap: { value: smokePuffTex },
            uTime: { value: 0.0 },
            uBreeze: { value: 0.7 }
        },
        vertexShader: SkiChimneySmokeShader.vertexShader,
        fragmentShader: SkiChimneySmokeShader.fragmentShader,
        transparent: true,
        depthWrite: false,
        fog: false
    });
    const chimneySmokePoints = new THREE.Points(smokeGeo, smokeShaderMat);
    chimneySmokePoints.renderOrder = 10;
    parentGroup.add(chimneySmokePoints);

    // Village Architecture + Rooftop/Balcony/Spire Progressive Snow Blend (1 quad!)
    const villageArchMat = createSnowBlendMaterial(villageArchTex, villageRoofSnowTex, 0.15);
    const villageArchMesh = new THREE.Mesh(new THREE.PlaneGeometry(villageW, villageH), villageArchMat);
    villageArchMesh.position.set(villageCenterX, villageCenterY, villageZ);
    villageArchMesh.renderOrder = 11;
    parentGroup.add(villageArchMesh);

    const villageWindowsMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(villageW, villageH),
        new THREE.MeshBasicMaterial({ map: windowsTex, transparent: true, depthWrite: false, fog: false })
    );
    villageWindowsMesh.position.set(villageCenterX, villageCenterY, villageZ + 0.08);
    villageWindowsMesh.renderOrder = 12;
    parentGroup.add(villageWindowsMesh);

    // La Folie Douce Après-Ski Mountain Club Stage, Dancing Crowd, Moving Beams, Confetti & CO2/Champagne Rig
    const foliePartyRig = createLaFolieDoucePartyRig(parentGroup, {
        warmBulbTex,
        smokePuffTex
    });
    // Foreground Snowy-Path Walkers randomly walking IN (from screen front into venue) & OUT (back toward front)!
    const venueWalkersRig = createSkiVenueWalkersRig(parentGroup);
    // 6 Under-Tree Dancing Après-Ski Partygoers + Falling Pinecones that BONK them & make them rub their heads!
    const underTreeBonksRig = createUnderTreePineconeRig(parentGroup);

    // -------------------------------------------------------------------------
    // 7. LAYER 5 (Order 13..15) — BIG HERO VILLAGE SQUARE CHRISTMAS TREE
    // Single-pass GPU tree + snow bough blend + batched twinkling spiral fairy lights!
    // Positioned cleanly beside the La Folie Douce party terrace so both shine unobstructed!
    // -------------------------------------------------------------------------
    const treeX = 7.4;
    const treeY = -2.35;
    const treeZ = -6.3;
    const treeW = 9.2;
    const treeH = 13.8;

    const villageTreeMat = createSnowBlendMaterial(treeTex, treeSnowTex, 0.14);
    const villageTreeMesh = new THREE.Mesh(new THREE.PlaneGeometry(treeW, treeH), villageTreeMat);
    villageTreeMesh.position.set(treeX, treeY, treeZ);
    villageTreeMesh.renderOrder = 13;
    parentGroup.add(villageTreeMesh);

    const treeStarMat = new THREE.MeshBasicMaterial({
        map: warmBulbTex,
        color: 0xffe688,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.94,
        fog: false
    });
    const treeStarHalo = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), treeStarMat);
    treeStarHalo.position.set(treeX, treeY + 5.22, treeZ + 0.14);
    treeStarHalo.renderOrder = 14;
    parentGroup.add(treeStarHalo);

    // -------------------------------------------------------------------------
    // 8. LAYER 6 (Order 15) — STREET LANTERNS, OVERHEAD STRING LIGHTS & BATCHED LIGHTS
    // -------------------------------------------------------------------------
    const lanternPlacements = [
        { x: -12.0, y: -5.55, z: -6.8, scale: 0.88 },
        { x: -3.6,  y: -5.75, z: -5.8, scale: 0.96 },
        { x: 10.6,  y: -5.55, z: -6.6, scale: 0.90 },
        { x: -6.6,  y: -5.95, z: -2.2, scale: 1.12 },
        { x: 7.4,   y: -6.00, z: -1.9, scale: 1.14 },
        { x: 12.0,  y: -6.20, z: 0.9,  scale: 1.24 }
    ];
    const lanternSnowCaps = [];
    const lanternGeo = new THREE.PlaneGeometry(2.1, 5.6);
    const lanternMat = new THREE.MeshBasicMaterial({ map: lanternTex, transparent: true, depthWrite: false, fog: false });
    const lanternSnowCapGeo = new THREE.PlaneGeometry(0.95, 0.44);
    const lanternSnowCapMat = new THREE.MeshBasicMaterial({
        map: snowCapPuffTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.16,
        fog: false
    });

    const lanternGlowHalos = [];
    const lanternHaloGeo = new THREE.PlaneGeometry(3.4, 3.4);
    for (let i = 0; i < lanternPlacements.length; i++) {
        const lp = lanternPlacements[i];
        const lMesh = new THREE.Mesh(lanternGeo, lanternMat);
        lMesh.position.set(lp.x, lp.y, lp.z);
        lMesh.scale.setScalar(lp.scale);
        lMesh.renderOrder = 15;
        parentGroup.add(lMesh);

        // Dedicated Flickering / Glowing Warm Gas-Filament Street Lantern Halo!
        const lGlowMat = new THREE.MeshBasicMaterial({
            map: warmBulbTex,
            color: i % 2 === 0 ? 0xffcf70 : 0xffb84d,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            opacity: 0.85,
            fog: false
        });
        const lGlowMesh = new THREE.Mesh(lanternHaloGeo, lGlowMat);
        lGlowMesh.position.set(lp.x, lp.y + 1.62 * lp.scale, lp.z + 0.10);
        lGlowMesh.scale.setScalar(lp.scale);
        lGlowMesh.renderOrder = 16;
        parentGroup.add(lGlowMesh);
        lanternGlowHalos.push({
            mesh: lGlowMesh,
            mat: lGlowMat,
            baseScale: lp.scale,
            phase: i * 1.73 + 0.4,
            flickerRate: 5.5 + (i % 3) * 2.8
        });

        const lSnowCap = new THREE.Mesh(lanternSnowCapGeo, lanternSnowCapMat);
        lSnowCap.position.set(lp.x, lp.y + 2.24 * lp.scale, lp.z + 0.12);
        lSnowCap.scale.setScalar(lp.scale);
        lSnowCap.renderOrder = 15;
        parentGroup.add(lSnowCap);
        lanternSnowCaps.push({ mesh: lSnowCap, baseScale: lp.scale, baseY: lp.y + 2.22 * lp.scale });
    }

    // Build ALL 118 glowing/twinkling lights (64 tree bulbs + 48 string bulbs + 6 lantern halos)
    // into ONE SINGLE batched GPU Points draw call!!
    const stringSpans = [
        { a: new THREE.Vector3(-12.0, -3.7, -6.7), b: new THREE.Vector3(-3.6, -3.8, -5.7),  sag: 1.15, bulbs: 12 },
        { a: new THREE.Vector3(-3.6, -3.8, -5.7),  b: new THREE.Vector3(7.4, -1.2, -6.2),   sag: 1.15, bulbs: 12 },
        { a: new THREE.Vector3(7.4, -1.2, -6.2),   b: new THREE.Vector3(10.6, -3.65, -6.5), sag: 0.75, bulbs: 8 },
        { a: new THREE.Vector3(-6.6, -3.75, -2.1), b: new THREE.Vector3(7.4, -3.75, -1.8),  sag: 1.45, bulbs: 16 }
    ];

    const wireMat = new THREE.LineBasicMaterial({ color: 0x1c2838, transparent: true, opacity: 0.65, fog: false });
    const lightPositions = [];
    const lightColors = [];
    const lightAnims = [];
    const bulbSnowCapPositions = [];
    const _tmpColor = new THREE.Color();

    // A) 64 Christmas Tree jewel filament twinkles tuned to classic 4-colour vintage crystal bell palette
    //    (delicate size 0.42 so the painted scalloped crystal bell shades stay razor-sharp & jewel-saturated!)
    const treeBulbPalette = [0x3b82ff, 0x1ee868, 0xffb319, 0xff261e];
    for (let i = 0; i < 64; i++) {
        const row = (i + 0.5) / 64;
        const yOff = -4.35 + row * 8.65;
        const maxSpread = Math.pow(1.0 - row * 0.88, 0.86) * 3.35;
        const xOff = Math.sin(i * 1.38) * maxSpread;
        lightPositions.push(treeX + xOff, treeY + yOff, treeZ + 0.16);
        _tmpColor.setHex(treeBulbPalette[i % treeBulbPalette.length]);
        lightColors.push(_tmpColor.r, _tmpColor.g, _tmpColor.b);
        lightAnims.push(i * 0.62, 2.0 + (i % 6) * 0.58, 0.42);
    }

    // B) 48 Overhead Catenary String Lights + 48 Batched Bulb Snow Caps
    const stringPalette = [0xffde82, 0xfff4cf, 0xffaa42, 0xff5a68, 0xffe48c];
    for (let s = 0; s < stringSpans.length; s++) {
        const sp = stringSpans[s];
        const curvePts = [];
        for (let k = 0; k <= 16; k++) {
            const t = k / 16;
            const pt = new THREE.Vector3().lerpVectors(sp.a, sp.b, t);
            pt.y -= Math.sin(t * Math.PI) * sp.sag;
            curvePts.push(pt);
        }
        const wireLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(curvePts), wireMat);
        wireLine.renderOrder = 15;
        parentGroup.add(wireLine);

        for (let b = 1; b <= sp.bulbs; b++) {
            const t = b / (sp.bulbs + 1);
            const pt = new THREE.Vector3().lerpVectors(sp.a, sp.b, t);
            pt.y -= Math.sin(t * Math.PI) * sp.sag + 0.08;
            lightPositions.push(pt.x, pt.y, pt.z);
            _tmpColor.setHex(stringPalette[(s * 5 + b) % stringPalette.length]);
            lightColors.push(_tmpColor.r, _tmpColor.g, _tmpColor.b);
            lightAnims.push(s * 2.1 + b * 0.72, 2.8, 0.56);
            bulbSnowCapPositions.push(pt.x, pt.y + 0.14, pt.z + 0.02);
        }
    }

    // C) 6 Warm Street Lantern Halos in the same single draw call!
    _tmpColor.setHex(0xffc668);
    for (let i = 0; i < lanternPlacements.length; i++) {
        const lp = lanternPlacements[i];
        lightPositions.push(lp.x, lp.y + 1.65 * lp.scale, lp.z + 0.08);
        lightColors.push(_tmpColor.r, _tmpColor.g, _tmpColor.b);
        lightAnims.push(i * 1.3, 3.2, 2.4 * lp.scale);
    }

    const allLightsGeo = new THREE.BufferGeometry();
    allLightsGeo.setAttribute('position', new THREE.Float32BufferAttribute(lightPositions, 3));
    allLightsGeo.setAttribute('aColor', new THREE.Float32BufferAttribute(lightColors, 3));
    allLightsGeo.setAttribute('aAnim', new THREE.Float32BufferAttribute(lightAnims, 3));
    const allLightsMat = new THREE.ShaderMaterial({
        uniforms: {
            uMap: { value: warmBulbTex },
            uTime: { value: 0.0 },
            uBeat: { value: 0.0 },
            uTreble: { value: 0.0 }
        },
        vertexShader: SkiTwinklePointsShader.vertexShader,
        fragmentShader: SkiTwinklePointsShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false
    });
    const allLightsPoints = new THREE.Points(allLightsGeo, allLightsMat);
    allLightsPoints.renderOrder = 16;
    parentGroup.add(allLightsPoints);

    // Single-draw-call batched snow caps resting on top of the 48 string-light bulbs!
    const bulbSnowGeo = new THREE.BufferGeometry();
    bulbSnowGeo.setAttribute('position', new THREE.Float32BufferAttribute(bulbSnowCapPositions, 3));
    const bulbSnowMat = new THREE.PointsMaterial({
        map: snowCapPuffTex,
        size: 0.28,
        color: 0xf4faff,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
        fog: false
    });
    const bulbSnowPoints = new THREE.Points(bulbSnowGeo, bulbSnowMat);
    bulbSnowPoints.renderOrder = 16;
    parentGroup.add(bulbSnowPoints);

    // -------------------------------------------------------------------------
    // 9. LAYER 7 (Order 17..19) — SKI SIGNPOST, 2 GROOVING SNOWMEN, SNOWBANK & BOUGHS
    // -------------------------------------------------------------------------
    const signpostSnowmanMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(6.6, 6.6),
        new THREE.MeshBasicMaterial({ map: signpostSnowmanTex, transparent: true, depthWrite: false, fog: false })
    );
    signpostSnowmanMesh.position.set(-10.2, -5.75, -1.8);
    signpostSnowmanMesh.renderOrder = 17;
    parentGroup.add(signpostSnowmanMesh);

    // 2 Live Musical Grooving Snowmen (anchored at feet so they squash, stretch, tilt & hop on the beat!)
    const groovingSnowmen = [];
    const snowmanConfigs = [
        { tex: snowmanClassicTex, x: -7.85, y: -7.65, z: -1.45, scale: 3.15, phase: 0.0, flip: 1 },
        { tex: snowmanApresTex,   x:  8.55, y: -7.60, z: -1.45, scale: 3.05, phase: 1.55, flip: -1 }
    ];
    for (let i = 0; i < snowmanConfigs.length; i++) {
        const sc = snowmanConfigs[i];
        const pivot = new THREE.Group();
        pivot.position.set(sc.x, sc.y, sc.z);
        const sMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(sc.scale, sc.scale),
            new THREE.MeshBasicMaterial({ map: sc.tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })
        );
        // Shift sprite upward so pivot sits squarely under the snowman's snowy base!
        sMesh.position.y = sc.scale * 0.44;
        sMesh.scale.x = sc.flip;
        sMesh.renderOrder = 17;
        pivot.add(sMesh);
        parentGroup.add(pivot);
        groovingSnowmen.push({ pivot, baseX: sc.x, baseY: sc.y, phase: sc.phase });
    }

    // 1-Draw-Call GPU Bass-Hit Snow Shake-Off Powder Cascade (150 puffs cascading off trees & roofs!)
    const shakePuffCount = 150;
    const shakePosArr = new Float32Array(shakePuffCount * 3);
    const shakeVelArr = new Float32Array(shakePuffCount * 3);
    for (let i = 0; i < shakePuffCount; i++) {
        let ox, oy, oz;
        if (i < 55) {
            // Grand Village Christmas Tree boughs
            const row = Math.random();
            const spread = (1.0 - row * 0.85) * 3.8;
            ox = treeX + (Math.random() * 2 - 1) * spread;
            oy = treeY - 3.8 + row * 8.2;
            oz = treeZ + 0.3;
        } else if (i < 95) {
            // Left & Right Foreground Framing Spruce Boughs!
            const left = i % 2 === 0;
            ox = (left ? -13.2 : 13.2) + (Math.random() - 0.5) * 5.2;
            oy = -2.2 + Math.random() * 8.8;
            oz = 2.8;
        } else {
            // Chalet Rooftops & Street Lantern eaves!
            ox = -13.5 + Math.random() * 27.0;
            oy = -3.0 + Math.random() * 6.8;
            oz = -8.6;
        }
        shakePosArr[i * 3] = ox;
        shakePosArr[i * 3 + 1] = oy;
        shakePosArr[i * 3 + 2] = oz;
        shakeVelArr[i * 3] = (Math.random() - 0.5) * 1.4;
        shakeVelArr[i * 3 + 1] = 1.2 + Math.random() * 1.5;
        shakeVelArr[i * 3 + 2] = 0.65 + Math.random() * 0.85;
    }
    const shakeBurstGeo = new THREE.BufferGeometry();
    shakeBurstGeo.setAttribute('position', new THREE.BufferAttribute(shakePosArr, 3));
    shakeBurstGeo.setAttribute('aVel', new THREE.BufferAttribute(shakeVelArr, 3));
    const shakeBurstMat = new THREE.ShaderMaterial({
        uniforms: {
            uMap: { value: smokePuffTex },
            uBurstT: { value: 1.0 }
        },
        vertexShader: SkiSnowShakeBurstShader.vertexShader,
        fragmentShader: SkiSnowShakeBurstShader.fragmentShader,
        transparent: true,
        depthWrite: false,
        fog: false
    });
    const snowShakeBurstPoints = new THREE.Points(shakeBurstGeo, shakeBurstMat);
    snowShakeBurstPoints.renderOrder = 21;
    snowShakeBurstPoints.visible = false;
    parentGroup.add(snowShakeBurstPoints);

    let snowShakeTimer = 0.0;
    let snowShakeCooldown = 14.0; // Allows first bass snow-clear once snow has gently gathered!
    let treeShakeEnv = 0.0;

    const fgSnowbankMat = new THREE.MeshBasicMaterial({
        map: fgSnowbankTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.45,
        fog: false
    });
    const fgSnowbankMesh = new THREE.Mesh(new THREE.PlaneGeometry(84.0, 6.2), fgSnowbankMat);
    fgSnowbankMesh.position.set(0.0, -10.8, 2.2);
    fgSnowbankMesh.renderOrder = 18;
    parentGroup.add(fgSnowbankMesh);

    // Full uncut Norway Spruce foreground framing trees (natural feathered boughs on BOTH sides
    // of the trunk -> ZERO flat vertical cutoff edge even when rotating or panning wide!)
    const boughMat = new THREE.MeshBasicMaterial({
        map: framingBoughTex,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false
    });
    const leftBoughMesh = new THREE.Mesh(new THREE.PlaneGeometry(13.6, 16.0), boughMat);
    leftBoughMesh.position.set(-14.6, 0.55, 2.6);
    leftBoughMesh.renderOrder = 19;
    parentGroup.add(leftBoughMesh);

    const rightBoughMesh = new THREE.Mesh(new THREE.PlaneGeometry(13.6, 16.0), boughMat);
    rightBoughMesh.position.set(14.6, 0.4, 2.6);
    rightBoughMesh.scale.x = -1.0;
    rightBoughMesh.renderOrder = 19;
    parentGroup.add(rightBoughMesh);

    // 3 Adorable Animated European Alpine Red Squirrels (wearing Christmas Santa Hats!) perched on snowy tree boughs!
    const squirrelMat = new THREE.MeshBasicMaterial({
        map: squirrelTex,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false
    });
    const squirrelGeo = new THREE.PlaneGeometry(1.72, 1.72);
    const squirrels = [];

    // Squirrel 1: Perched prominently inside the 16:9 full-screen frame on a snowy inner bough of the left spruce!
    const sqLeft = new THREE.Mesh(squirrelGeo, squirrelMat);
    sqLeft.position.set(4.55, 0.55, 0.08);
    sqLeft.renderOrder = 19;
    leftBoughMesh.add(sqLeft);
    squirrels.push({ mesh: sqLeft, baseX: 4.55, baseY: 0.55, baseScale: 1.08, phase: 0.4, hopAmp: 0.14, stunTimer: 0.0 });
    sqLeft.scale.setScalar(1.08);

    // Squirrel 2: Perched prominently inside the 16:9 full-screen frame on an upper snowy inner bough of the right spruce!
    const sqRight = new THREE.Mesh(squirrelGeo, squirrelMat);
    sqRight.position.set(4.45, 1.75, 0.08);
    sqRight.renderOrder = 19;
    rightBoughMesh.add(sqRight);
    squirrels.push({ mesh: sqRight, baseX: 4.45, baseY: 1.75, baseScale: 1.04, phase: 2.3, hopAmp: 0.13, stunTimer: 0.0 });
    sqRight.scale.setScalar(1.04);

    // Squirrel 3: Peeking happily out from a snowy bough of the Grand Village Christmas Tree!
    const sqTree = new THREE.Mesh(squirrelGeo, squirrelMat);
    sqTree.position.set(treeX - 2.45, treeY + 0.30, treeZ + 0.24);
    sqTree.scale.set(1.02, 1.02, 1.0);
    sqTree.renderOrder = 15;
    parentGroup.add(sqTree);
    squirrels.push({ mesh: sqTree, baseX: treeX - 2.45, baseY: treeY + 0.30, baseScale: 1.02, phase: 4.1, hopAmp: 0.10, stunTimer: 0.0 });

    // Crowd Snowball Revenge Rig! (2 crowd snowballs fired straight BACK UP at the naughty squirrel!)
    const revengeBallMat = new THREE.MeshBasicMaterial({
        map: squirrelSnowballTex,
        transparent: true,
        depthWrite: false,
        fog: false
    });
    const revengeBallGeo = new THREE.PlaneGeometry(1.32, 1.32);
    const revengeBalls = [];
    for (let rIdx = 0; rIdx < 2; rIdx++) {
        const rbMesh = new THREE.Mesh(revengeBallGeo, revengeBallMat);
        rbMesh.renderOrder = 21;
        rbMesh.visible = false;
        parentGroup.add(rbMesh);
        revengeBalls.push({
            mesh: rbMesh,
            active: false,
            delay: 0.0,
            timer: 0.0,
            dur: 1.15,
            squirrelIdx: 0,
            start: new THREE.Vector3(),
            end: new THREE.Vector3()
        });
    }
    const squirrelSplatMat = new THREE.MeshBasicMaterial({
        map: snowCapPuffTex,
        color: 0xffffff,
        transparent: true,
        depthWrite: false,
        opacity: 0.0,
        fog: false
    });
    const squirrelSplatMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.2), squirrelSplatMat);
    squirrelSplatMesh.renderOrder = 22;
    squirrelSplatMesh.visible = false;
    parentGroup.add(squirrelSplatMesh);
    let squirrelSplatTimer = 0.0;

    // Naughty Squirrel Projectile Rig (Hurls a bold Nut or Snowball every 30s smack into a dancer's face!)
    const squirrelProjMat = new THREE.MeshBasicMaterial({
        map: squirrelNutTex,
        transparent: true,
        depthWrite: false,
        fog: false
    });
    const squirrelProjMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 1.65), squirrelProjMat);
    squirrelProjMesh.renderOrder = 21;
    squirrelProjMesh.visible = false;
    parentGroup.add(squirrelProjMesh);

    // Crisp 14-point glowing frost/golden motion trail arcing behind squirrel's thrown nut/snowball!
    const sqTrailCount = 14;
    const sqTrailPositions = new Float32Array(sqTrailCount * 3);
    const sqTrailGeo = new THREE.BufferGeometry();
    sqTrailGeo.setAttribute('position', new THREE.BufferAttribute(sqTrailPositions, 3));
    const sqTrailMat = new THREE.PointsMaterial({
        map: warmBulbTex,
        size: 0.62,
        color: 0xffe8b0,
        transparent: true,
        opacity: 0.90,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false
    });
    const sqTrailPoints = new THREE.Points(sqTrailGeo, sqTrailMat);
    sqTrailPoints.renderOrder = 21;
    sqTrailPoints.visible = false;
    parentGroup.add(sqTrailPoints);

    // Pre-allocated vectors for squirrel throw trajectory (zero per-frame GC allocations!)
    const _sqThrowStart = new THREE.Vector3();
    const _sqThrowEnd = new THREE.Vector3();
    const _sqThrowPos = new THREE.Vector3();
    let sceneTime = 0.0; // Scene-local clock (resets on scene entry so first cheeky throw always fires in ~3.5s!)
    const squirrelThrowState = {
        nextLaunchTime: 3.5, // First cheeky throw after 3.5s on scene entry, then strictly every 30.0s!
        phase: 'idle',       // 'idle' | 'windup' | 'flight'
        timer: 0.0,
        throwCount: 0,
        squirrelIdx: 0,
        kind: 'nut',
        targetInfo: null
    };

    // -------------------------------------------------------------------------
    // 10. LAYER 8 (Order 20) — 100% GPU VERTEX-SHADER 3D FALLING SNOWFALL (1 Call!)
    // 900 snowflakes across 3 parallax depth bands with ZERO CPU per-frame loop!
    // -------------------------------------------------------------------------
    const totalFlakes = 900;
    const flakePositions = new Float32Array(totalFlakes * 3);
    const flakeSeeds = new Float32Array(totalFlakes * 3);
    const flakeSizes = new Float32Array(totalFlakes);
    for (let i = 0; i < totalFlakes; i++) {
        let minX, maxX, minY, maxY, minZ, maxZ, sz, spd;
        if (i < 350) {
            minX = -34; maxX = 34; minY = -11; maxY = 21; minZ = -20; maxZ = -11; sz = 0.34; spd = 0.72;
        } else if (i < 740) {
            minX = -24; maxX = 24; minY = -10; maxY = 16; minZ = -9.5; maxZ = 2.5; sz = 0.48; spd = 1.05;
        } else {
            minX = -16; maxX = 16; minY = -9; maxY = 11; minZ = 3.0; maxZ = 11.0; sz = 0.68; spd = 1.32;
        }
        flakePositions[i * 3] = minX + Math.random() * (maxX - minX);
        flakePositions[i * 3 + 1] = minY + Math.random() * (maxY - minY);
        flakePositions[i * 3 + 2] = minZ + Math.random() * (maxZ - minZ);
        flakeSeeds[i * 3] = Math.random() * Math.PI * 2;
        flakeSeeds[i * 3 + 1] = 0.38 + Math.random() * 1.05;
        flakeSeeds[i * 3 + 2] = spd * (0.72 + Math.random() * 0.56);
        flakeSizes[i] = sz * (0.8 + Math.random() * 0.45);
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(flakePositions, 3));
    snowGeo.setAttribute('aSeed', new THREE.BufferAttribute(flakeSeeds, 3));
    snowGeo.setAttribute('aSize', new THREE.BufferAttribute(flakeSizes, 1));

    const snowShaderMat = new THREE.ShaderMaterial({
        uniforms: {
            uMap: { value: snowflakeTex },
            uTime: { value: 0.0 },
            uWind: { value: 0.4 },
            uFallSpeed: { value: 1.75 },
            uOpacity: { value: 0.78 },
            uMinY: { value: -11.0 },
            uSpanY: { value: 32.0 },
            uMinX: { value: -34.0 },
            uSpanX: { value: 68.0 }
        },
        vertexShader: SkiSnowfallShader.vertexShader,
        fragmentShader: SkiSnowfallShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false
    });
    const gpuSnowfall = new THREE.Points(snowGeo, snowShaderMat);
    gpuSnowfall.renderOrder = 20;
    parentGroup.add(gpuSnowfall);

    // -------------------------------------------------------------------------
    // 11. SMOOTH CINEMATIC ALPINE OVERLOOK CAMERA & SNOW ACCUMULATION UPDATER
    // -------------------------------------------------------------------------
    const camCurrentPos = new THREE.Vector3(0.0, 0.35, 17.2);
    const camCurrentLookAt = new THREE.Vector3(0.0, 0.0, -9.2);
    const camTargetPos = new THREE.Vector3(0.0, 0.35, 17.2);
    const camTargetLookAt = new THREE.Vector3(0.0, 0.0, -9.2);

    let lastWindowDrawMs = 64;
    let lastAppliedSnowAccum = -1;
    let windGust = 0.35;

    function applySnowAccumVisuals(force = false) {
        const a = Math.max(0.0, Math.min(1.0, snowAccum));
        if (!force && Math.abs(a - lastAppliedSnowAccum) < 0.004) return;
        lastAppliedSnowAccum = a;
        const smooth = a * a * (3.0 - 2.0 * a);

        // 1. Mountains & Ski Slopes fresh snow blanket (GPU shader uniform — 0 extra overdraw!)
        farMtnMat.uniforms.uSnowMix.value = 0.08 + smooth * 0.80;
        skiSlopeMat.uniforms.uSnowMix.value = 0.06 + smooth * 0.70;

        // 2. Chalet Rooftops, Chimneys, Balconies, Church Spire & Sills (GPU shader uniform!)
        villageArchMat.uniforms.uSnowMix.value = 0.12 + smooth * 0.88;

        // 3. Big Village Square Christmas Tree snow bough cushions (GPU shader uniform!)
        villageTreeMat.uniforms.uSnowMix.value = 0.10 + smooth * 0.86;

        // 4. Val d'Isère 3S Olympique Gondola growing roof snow caps
        gondolaSnowCapMat.opacity = 0.14 + smooth * 0.86;
        const gScaleX = 0.84 + smooth * 0.30;
        const gScaleY = 0.55 + smooth * 0.78;
        const gCapY = -1.06 + smooth * 0.09;
        for (let i = 0; i < gondolas.length; i++) {
            gondolas[i].snowCap.scale.set(gScaleX, gScaleY, 1.0);
            gondolas[i].snowCap.position.y = gCapY;
        }

        // 5. Street Lantern roofs & Batched String-Light bulb snow caps
        lanternSnowCapMat.opacity = 0.14 + smooth * 0.86;
        for (let i = 0; i < lanternSnowCaps.length; i++) {
            const lc = lanternSnowCaps[i];
            lc.mesh.scale.set(lc.baseScale * (0.85 + smooth * 0.34), lc.baseScale * (0.55 + smooth * 0.85), 1.0);
            lc.mesh.position.y = lc.baseY + smooth * 0.09 * lc.baseScale;
        }
        bulbSnowMat.opacity = 0.10 + smooth * 0.84;
        bulbSnowMat.size = 0.22 + smooth * 0.16;

        // 6. Rising Bottom Foreground Snowbank Drift (stays below buildings!)
        fgSnowbankMat.opacity = 0.28 + smooth * 0.72;
        fgSnowbankMesh.position.y = -11.4 + smooth * 3.1;
        fgSnowbankMesh.scale.y = 0.65 + smooth * 0.55;
    }

    function applyMoodSettings() {
        const preset = MOOD_PRESETS[config.mood] || MOOD_PRESETS.cozy_twilight;
        auroraMat.uniforms.uColorA.value.setHex(preset.auroraColorA);
        auroraMat.uniforms.uColorB.value.setHex(preset.auroraColorB);
        auroraMat.uniforms.uColorC.value.setHex(preset.auroraColorC);
        auroraMat.uniforms.uOpacity.value = config.showAurora ? preset.auroraOpacity : 0.0;
        auroraMesh.visible = !!config.showAurora;

        // Sync live shimmering Aurora Borealis reflections onto the snowy mountain slopes!
        const reflAmt = config.showAurora ? 1.0 : 0.0;
        farMtnMat.uniforms.uAuroraColorA.value.setHex(preset.auroraColorA);
        farMtnMat.uniforms.uAuroraColorB.value.setHex(preset.auroraColorC);
        farMtnMat.uniforms.uAuroraReflect.value = 0.28 * reflAmt;
        skiSlopeMat.uniforms.uAuroraColorA.value.setHex(preset.auroraColorA);
        skiSlopeMat.uniforms.uAuroraColorB.value.setHex(preset.auroraColorC);
        skiSlopeMat.uniforms.uAuroraReflect.value = 0.22 * reflAmt;
        snowGroundMat.color.setHex(preset.groundTint);
        skiActivityGroup.visible = !!config.showSkiersAndLift;
        foliePartyRig.setEnabled(!!config.folieParty);
        venueWalkersRig.setEnabled(!!config.folieParty);
        underTreeBonksRig.setEnabled(true);
    }

    function updateConfig(newCfg = {}) {
        if (!newCfg || typeof newCfg !== 'object') return;
        if (typeof newCfg.mood === 'string' && MOOD_PRESETS[newCfg.mood]) {
            config.mood = newCfg.mood;
        }
        if (typeof newCfg.snowIntensity === 'number' && !Number.isNaN(newCfg.snowIntensity)) {
            config.snowIntensity = Math.max(0.0, Math.min(2.0, newCfg.snowIntensity));
        }
        if (typeof newCfg.showAurora === 'boolean') {
            config.showAurora = newCfg.showAurora;
        }
        if (typeof newCfg.showSkiersAndLift === 'boolean') {
            config.showSkiersAndLift = newCfg.showSkiersAndLift;
        }
        if (typeof newCfg.cameraGlide === 'boolean') {
            config.cameraGlide = newCfg.cameraGlide;
        }
        if (typeof newCfg.folieParty === 'boolean') {
            config.folieParty = newCfg.folieParty;
        }
        if (typeof newCfg.danceSpeed === 'number' && !Number.isNaN(newCfg.danceSpeed)) {
            config.danceSpeed = Math.max(0.20, Math.min(1.50, newCfg.danceSpeed));
        }
        applyMoodSettings();
    }

    function resetSnowAccumulation() {
        snowAccum = 0.08;
        lastAppliedSnowAccum = -1;
        applySnowAccumVisuals(true);
    }

    function reset() {
        camCurrentPos.set(0.0, 0.35, 17.2);
        camCurrentLookAt.set(0.0, 0.0, -9.2);
        camTargetPos.set(0.0, 0.35, 17.2);
        camTargetLookAt.set(0.0, 0.0, -9.2);
        lastWindowDrawMs = 64;
        lastAppliedSnowAccum = -1;
        snowAccum = 0.06;
        snowShakeTimer = 0.0;
        snowShakeCooldown = 14.0;
        treeShakeEnv = 0.0;
        snowShakeBurstPoints.visible = false;
        santaActive = false;
        santaGroup.visible = false;
        santaStardust.visible = false;
        santaNextLaunchTime = 3.2;
        sceneTime = 0.0;
        danceBeatPhase = 0.0;
        squirrelThrowState.phase = 'idle';
        squirrelThrowState.timer = 0.0;
        squirrelThrowState.nextLaunchTime = 3.5;
        squirrelProjMesh.visible = false;
        sqTrailPoints.visible = false;
        underTreeBonksRig.reset();
        applyMoodSettings();
        applySnowAccumVisuals();
    }

    function getHueColor(elapsedTime, bpm) {
        const bps = Math.max(0.5, (bpm || 112) / 60.0);
        const step = Math.floor(elapsedTime * bps * 0.5);
        if (config.mood === 'northern_lights') {
            const pal = ['#2af5b4', '#ffd06e', '#4b9cff', '#ffaa44', '#b66eff', '#cce8ff'];
            return pal[step % pal.length];
        }
        if (config.folieParty || config.mood === 'apres_ski') {
            const pal = ['#ff2a8e', '#00eeff', '#ffd858', '#9e44ff', '#ff6832', '#22ff99'];
            return pal[step % pal.length];
        }
        const pal = ['#ffb854', '#ffe296', '#7cb8ff', '#ff9838', '#d92b3a', '#cce6ff'];
        return pal[step % pal.length];
    }

    // -------------------------------------------------------------------------
    // 12. PER-FRAME MASTER ANIMATION UPDATE (SILKY 60 FPS — ZERO ALLOCATIONS!)
    // -------------------------------------------------------------------------
    function update(delta, elapsedTime, audio, bpm, beatPulse = 0) {
        const dt = Math.min(delta || 0.016, 0.05);
        sceneTime += dt;
        const bass = Math.min(1.0, (audio && (audio.bassImpact || audio.smoothedBass)) || 0.0);
        const mid = Math.min(1.0, (audio && audio.smoothedMid) || 0.0);
        const treble = Math.min(1.0, (audio && audio.smoothedTreble) || 0.0);
        const effectiveBpm = (bpm && bpm > 40) ? bpm : ((audio && audio.currentBPM > 40) ? audio.currentBPM : 112);
        const preset = MOOD_PRESETS[config.mood] || MOOD_PRESETS.cozy_twilight;

        // Unified live musical groove driver (smoothly scaled by config.danceSpeed & Performance Deck Speed!)
        const dSpeed = config.danceSpeed;
        danceBeatPhase += dt * (effectiveBpm / 60.0) * dSpeed;
        const beatPhase = danceBeatPhase;
        const beatRad = beatPhase * Math.PI * 2.0;
        const beatGlow = Math.pow(0.5 + 0.5 * Math.cos(beatRad), 2.2);
        const beatBounce = Math.abs(Math.sin(beatPhase * Math.PI));
        const liveKick = Math.min(1.05, Math.max(bass * 0.85, (beatPulse || 0) * 0.72, beatGlow * 0.52));
        const liveGroove = 0.48 + liveKick * 0.62 + mid * 0.32 + treble * 0.20;

        // 0. Slow, Subtle Progressive Snow Accumulation + Occasional Bass-Hit Snow Shake-Off!
        if (config.snowIntensity > 0.02 && snowAccum < 1.0) {
            snowAccum = Math.min(1.0, snowAccum + dt * 0.0052 * config.snowIntensity);
            applySnowAccumVisuals();
        }
        snowShakeCooldown -= dt;
        const isHeavyBassDrop = (bass > 0.68) || (audio && audio.isOnset && bass > 0.52);
        const isPeriodicDrop = (snowAccum > 0.34 && snowShakeCooldown <= -12.0);
        if ((isHeavyBassDrop && snowAccum > 0.18 && snowShakeCooldown <= 0.0) || isPeriodicDrop) {
            // BASS HIT SHAKES SNOW & PINECONES OFF THE TREES!
            snowShakeCooldown = 26.0 + Math.random() * 10.0;
            snowShakeTimer = 1.65;
            treeShakeEnv = 1.0;
            snowAccum = Math.max(0.05, snowAccum * 0.28);
            applySnowAccumVisuals();
            snowShakeBurstPoints.visible = true;
            shakeBurstMat.uniforms.uBurstT.value = 0.0;
            underTreeBonksRig.triggerBassDropPinecone();
        }
        if (snowShakeTimer > 0.0) {
            snowShakeTimer = Math.max(0.0, snowShakeTimer - dt);
            shakeBurstMat.uniforms.uBurstT.value = 1.0 - (snowShakeTimer / 1.65);
            if (snowShakeTimer <= 0.0) {
                snowShakeBurstPoints.visible = false;
            }
        }
        // Grand Christmas Tree dances with rhythmic squash/stretch & side-to-side sway (+ snow-shake shudder!)
        const treeDanceSway = Math.sin(beatPhase * Math.PI) * (0.028 + liveKick * 0.026);
        const treeBounceScaleY = 1.0 + Math.pow(beatBounce, 2.0) * (0.032 + liveKick * 0.042);
        const treeSquashScaleX = 1.0 + (1.0 - beatBounce) * (0.022 + liveKick * 0.028);
        if (treeShakeEnv > 0.0) {
            treeShakeEnv = Math.max(0.0, treeShakeEnv - dt * 1.6);
            villageTreeMesh.rotation.z = treeDanceSway + Math.sin(elapsedTime * 36.0) * 0.048 * treeShakeEnv;
        } else {
            villageTreeMesh.rotation.z = treeDanceSway;
        }
        villageTreeMesh.scale.set(treeSquashScaleX, treeBounceScaleY, 1.0);
        villageTreeMesh.position.y = treeY + (treeBounceScaleY - 1.0) * (treeH * 0.44);

        // Village Chalets, La Folie Douce Lodge, Windows & Pine Forest subtly groove & thump to the beat!
        const archPulseY = 1.0 + liveKick * 0.022 + Math.pow(beatBounce, 2.4) * 0.012;
        const archPulseX = 1.0 + (1.0 - beatBounce) * 0.008 + liveKick * 0.008;
        const archLiftY = (archPulseY - 1.0) * (villageH * 0.36);
        villageArchMesh.scale.set(archPulseX, archPulseY, 1.0);
        villageArchMesh.position.y = villageCenterY + archLiftY;
        villageWindowsMesh.scale.set(archPulseX, archPulseY, 1.0);
        villageWindowsMesh.position.y = villageCenterY + archLiftY;
        pineForestMesh.scale.set(1.0 + liveKick * 0.014, 1.0 + Math.pow(beatBounce, 2.0) * (0.022 + liveKick * 0.024), 1.0);
        pineForestMesh.rotation.z = Math.sin(beatPhase * Math.PI * 0.5) * 0.010 * liveGroove;

        // Ski Lift / Village Signpost bobs & sways playfully on the beat!
        signpostSnowmanMesh.rotation.z = Math.sin(beatPhase * Math.PI) * (0.055 + liveKick * 0.055);
        signpostSnowmanMesh.position.y = -5.75 + Math.pow(beatBounce, 2.0) * (0.08 + liveKick * 0.14);

        // 1. Aurora Borealis, Mountain Snow Aurora Reflections & Moon Corona
        if (config.showAurora) {
            auroraMat.uniforms.uTime.value = elapsedTime;
            auroraMat.uniforms.uAudio.value = mid * 0.7 + treble * 0.5;
            auroraMat.uniforms.uOpacity.value = preset.auroraOpacity;
            farMtnMat.uniforms.uTime.value = elapsedTime;
            skiSlopeMat.uniforms.uTime.value = elapsedTime;
            const reflBoost = 1.0 + mid * 0.38 + treble * 0.28;
            farMtnMat.uniforms.uAuroraReflect.value = 0.28 * reflBoost;
            skiSlopeMat.uniforms.uAuroraReflect.value = 0.22 * reflBoost;
        }
        moonCoronaMat.opacity = 0.38 + 0.08 * Math.sin(elapsedTime * 0.85) + treble * 0.12;

        // 2. Periodic Santa Claus & Reindeer Sleigh Flyby across the twilight sky!
        if (!santaActive && elapsedTime >= santaNextLaunchTime) {
            santaActive = true;
            santaProgress = 0.0;
            santaDir = Math.random() < 0.5 ? 1 : -1;
            santaGroup.visible = true;
            santaStardust.visible = true;
            santaMesh.scale.x = santaDir; // Flip horizontally when flying right-to-left
        }
        if (santaActive) {
            santaProgress += dt / SANTA_FLIGHT_DURATION;
            if (santaProgress >= 1.0) {
                santaActive = false;
                santaGroup.visible = false;
                santaStardust.visible = false;
                santaNextLaunchTime = elapsedTime + 16.0 + Math.random() * 10.0;
            } else {
                const u = santaProgress;
                const sx = santaDir > 0 ? THREE.MathUtils.lerp(-38.0, 38.0, u) : THREE.MathUtils.lerp(38.0, -38.0, u);
                // Graceful soaring arc passing near the winter moon & northern lights!
                const arcY = 8.4 + Math.sin(u * Math.PI) * 5.2 + Math.sin(u * Math.PI * 5.0) * 0.45;
                const slopeY = Math.cos(u * Math.PI) * 0.14 * santaDir;
                santaGroup.position.set(sx, arcY, -22.2);
                santaGroup.rotation.z = slopeY;

                // Update trailing golden stardust behind sleigh runners
                const trailSign = -santaDir;
                for (let i = 0; i < stardustCount; i++) {
                    const frac = (i + 1) / stardustCount;
                    const wave = Math.sin(elapsedTime * 7.5 + i * 0.9) * 0.25 * frac;
                    stardustPositions[i * 3] = sx + trailSign * (3.6 + frac * 11.5);
                    stardustPositions[i * 3 + 1] = arcY - 0.35 + wave - frac * 1.1;
                    stardustPositions[i * 3 + 2] = -22.25;
                }
                stardustGeo.attributes.position.needsUpdate = true;
                stardustMat.opacity = Math.sin(u * Math.PI) * (0.72 + treble * 0.25);
            }
        }

        // 3. Fast ~7 FPS 384x256 Disco Windows Animator (0.39 MB upload, staggered 64ms offset, zero mipmap rebuild!)
        const nowMs = performance.now();
        if (nowMs - lastWindowDrawMs >= 140) {
            lastWindowDrawMs = nowMs;
            renderSkiVillageWindows(windowsCtx, elapsedTime, audio, {
                mood: config.mood,
                cozyWarmth: preset.warmth
            });
            windowsTex.needsUpdate = true;
        }

        // 4. Val d'Isère 3S Olympique Gondolas (Continuous Even 2-Way Loop!) & Carving Skiers
        if (config.showSkiersAndLift) {
            for (let i = 0; i < gondolas.length; i++) {
                const g = gondolas[i];
                g.loopPos = (g.loopPos + dt * g.speed) % 2.0;
                const ascending = g.loopPos < 1.0;
                const t = ascending ? g.loopPos : (2.0 - g.loopPos);
                sampleCablePointInto(_cableScratch, t, 0.44);
                // Uphill track sits slightly higher & closer; downhill track sits slightly lower & recessed
                g.pivot.position.set(
                    _cableScratch.x,
                    _cableScratch.y + (ascending ? 0.17 : -0.15),
                    _cableScratch.z + (ascending ? 0.09 : -0.07)
                );
                const depthScale = ascending ? 1.0 : 0.90;
                g.pivot.scale.setScalar(depthScale * (1.0 + liveKick * 0.045));
                // Gondola cabins swing rhythmically in sync with the live BPM beat!
                g.pivot.rotation.z = Math.sin(beatPhase * Math.PI + g.swayPhase) * (0.085 + liveKick * 0.09);
            }

            const skiSpeedBoost = 1.0 + bass * 0.35;
            for (let i = 0; i < skiers.length; i++) {
                const sk = skiers[i];

                // Wipeout / Falling Skier State Machine: tumbles in powder cloud then gets back up!
                if (sk.role === 'faller' && sk.fallTimer > 0.0) {
                    sk.fallTimer -= dt;
                    // Slowly slide & tumble down the hill in a big poof of snow!
                    sk.t = (sk.t + dt * sk.speed * 0.18) % 1.0;
                    sk.curve.getPoint(sk.t, _skierPosScratch);
                    const depthScale = 0.64 + sk.t * 0.54;
                    const wobble = Math.sin(elapsedTime * 16.0 + sk.phase) * 0.28;
                    sk.mesh.position.set(_skierPosScratch.x, _skierPosScratch.y + Math.abs(Math.sin(elapsedTime * 9.0)) * 0.14, _skierPosScratch.z);
                    sk.mesh.scale.set((sk.isRightRun ? -1 : 1) * depthScale * 1.18, depthScale * 1.18, 1.0);
                    sk.mesh.rotation.z = sk.fallTimer > 0.7 ? (elapsedTime * 6.5 * (sk.isRightRun ? -1 : 1)) : wobble;
                    if (sk.fallTimer <= 0.0) {
                        // Dust off and hop back onto skis!
                        sk.mat.map = sk.baseTex;
                        sk.mat.needsUpdate = true;
                        sk.mesh.rotation.z = 0;
                    }
                    continue;
                }

                const prevT = sk.t;
                sk.t = (sk.t + dt * sk.speed * skiSpeedBoost) % 1.0;
                if (sk.t < prevT) {
                    sk.hasFallenThisRun = false;
                }

                // Trigger mid-slope comical wipeout for 'faller' skiers!
                if (sk.role === 'faller' && !sk.hasFallenThisRun && sk.t >= sk.fallAtT) {
                    sk.hasFallenThisRun = true;
                    sk.fallTimer = 2.1;
                    sk.mat.map = sk.fallenTex;
                    sk.mat.needsUpdate = true;
                    continue;
                }

                sk.curve.getPoint(sk.t, _skierPosScratch);
                const carvePhase = sk.t * sk.carveFreq + sk.phase;
                const carve = Math.sin(carvePhase) * sk.carveAmp;
                const carveVel = Math.cos(carvePhase);
                const depthScale = 0.62 + sk.t * 0.54;

                // Snowboarders pop playful mid-slope 360° air jumps off snow rollers!
                let airHop = 0.0;
                let spinZ = 0.0;
                if (sk.role === 'snowboarder') {
                    const jumpDist = Math.abs(sk.t - 0.52);
                    if (jumpDist < 0.09) {
                        const jFrac = 1.0 - jumpDist / 0.09; // 0..1..0
                        airHop = Math.sin(jFrac * Math.PI) * 1.25;
                        spinZ = ((sk.t - 0.43) / 0.18) * Math.PI * 2.0 * (sk.isRightRun ? -1 : 1);
                    }
                }

                sk.mesh.position.set(
                    _skierPosScratch.x + carve,
                    _skierPosScratch.y + Math.abs(Math.sin(carvePhase * 2.0)) * 0.09 + airHop,
                    _skierPosScratch.z
                );

                // Carvers dynamically flip direction & bank cleanly through random organic S-turns!
                const faceSign = sk.role === 'carver'
                    ? (carveVel >= 0 ? 1 : -1)
                    : (sk.isRightRun ? -1 : 1);
                sk.mesh.scale.set(faceSign * depthScale, depthScale, 1.0);
                sk.mesh.rotation.z = sk.role === 'snowboarder' && airHop > 0.02
                    ? spinZ
                    : (carveVel * (sk.role === 'carver' ? 0.30 : 0.22));
            }

            // Active Piste Basher crawling VERY SLOWLY up and down the right alpine hill!
            // Full up-and-down cycle takes ~48 seconds (slow, realistic heavy snowcat grooming speed!)
            pisteBasherCycle = (pisteBasherCycle + dt * 0.021) % 2.0;
            const goingUp = pisteBasherCycle < 1.0;
            const rawT = goingUp ? pisteBasherCycle : (2.0 - pisteBasherCycle);
            // Smooth turnaround ease at summit crest & valley base
            const smoothT = rawT * rawT * (3.0 - 2.0 * rawT);
            pisteBasherCurve.getPoint(smoothT, _basherPosScratch);
            pisteBasherCurve.getTangent(smoothT, _basherTanScratch);

            // Subtle scale perspective + musical beat bounce on the caterpillar tracks!
            const basherDepthScale = 0.96 - smoothT * 0.20;
            const basherHop = Math.pow(beatBounce, 2.2) * (0.06 + liveKick * 0.12);
            pisteBasherGroup.position.set(
                _basherPosScratch.x,
                _basherPosScratch.y + basherHop,
                _basherPosScratch.z
            );
            const slopeAngle = Math.atan2(_basherTanScratch.y, _basherTanScratch.x);
            const basherSquashY = basherDepthScale * (1.0 + liveKick * 0.07);
            pisteBasherGroup.scale.set(goingUp ? basherDepthScale : -basherDepthScale, basherSquashY, 1.0);
            pisteBasherGroup.rotation.z = slopeAngle + Math.sin(beatPhase * Math.PI) * (0.04 + liveKick * 0.04);

            // Beat-synced Double-Flash Amber Rooftop Warning Beacon!
            const beaconFlash = Math.max(beatGlow, liveKick * 0.85);
            basherBeaconMat.opacity = 0.24 + beaconFlash * 0.76;
            basherBeaconMesh.scale.setScalar(0.68 + beaconFlash * 0.82);
            basherHeadlightMat.opacity = 0.65 + 0.12 * Math.sin(elapsedTime * 5.0);

            // 4c. Freestyle Snowpark Trick Riders (Big-Air Backflips, Double Cork 720s & Rainbow Rail Grinds!)
            for (let i = 0; i < parkRiders.length; i++) {
                const pr = parkRiders[i];
                const prevPt = pr.t;
                pr.t = (pr.t + dt * pr.speed * (1.0 + bass * 0.25)) % 1.0;
                if (pr.t < prevPt) pr.runCount++;

                let px, py, rotZ = 0.0, scX = 1.0, sparkAlpha = 0.0;
                if (pr.type === 'kicker') {
                    // Big Air Kicker Ramp: drop-in (0..0.28) -> huge soaring trick arc (0.28..0.76) -> stomp landing (0.76..1.0)!
                    if (pr.t < 0.28) {
                        const u = pr.t / 0.28;
                        px = THREE.MathUtils.lerp(-25.8, -20.5, u);
                        py = THREE.MathUtils.lerp(4.0, 2.55, u) + Math.pow(u, 2.2) * 0.85;
                        rotZ = -0.22 + u * 0.62;
                    } else if (pr.t < 0.76) {
                        const u = (pr.t - 0.28) / 0.48; // 0..1 mid-air flight!
                        px = THREE.MathUtils.lerp(-20.5, -14.2, u);
                        py = THREE.MathUtils.lerp(3.4, 0.35, u) + Math.sin(u * Math.PI) * 3.85;
                        // Alternate awesome freestyle aerial tricks each lap!
                        const trickIdx = (pr.runCount + i) % 3;
                        if (trickIdx === 0) {
                            // Clean Backflip!
                            rotZ = u * Math.PI * 2.0;
                        } else if (trickIdx === 1) {
                            // Double Cork 720° Flip + Spin!
                            rotZ = -u * Math.PI * 4.0;
                            scX = Math.cos(u * Math.PI * 2.0) >= 0 ? 1.0 : -1.0;
                        } else {
                            // Stylish Frontflip Method Grab!
                            rotZ = -u * Math.PI * 2.0;
                        }
                        sparkAlpha = Math.sin(u * Math.PI) * (0.72 + treble * 0.28);
                    } else {
                        const u = (pr.t - 0.76) / 0.24;
                        px = THREE.MathUtils.lerp(-14.2, -10.4, u);
                        py = THREE.MathUtils.lerp(0.35, -1.55, u);
                        rotZ = -0.32;
                    }
                } else {
                    // Rainbow Neon Freestyle Jib Rail: approach (0..0.22) -> rail grind (0.22..0.70) -> 360° pop-off (0.70..1.0)!
                    if (pr.t < 0.22) {
                        const u = pr.t / 0.22;
                        px = THREE.MathUtils.lerp(-19.0, -16.3, u);
                        py = THREE.MathUtils.lerp(1.45, 0.28, u);
                        rotZ = -0.24;
                    } else if (pr.t < 0.70) {
                        const u = (pr.t - 0.22) / 0.48;
                        px = THREE.MathUtils.lerp(-16.3, -12.0, u);
                        // Follows arched rainbow jib rail smoothly!
                        py = THREE.MathUtils.lerp(0.28, -0.35, u) + Math.sin(u * Math.PI) * 0.78;
                        rotZ = (0.5 - u) * 0.55 + Math.sin(elapsedTime * 18.0 + i) * 0.08;
                        scX = Math.sin(u * Math.PI * 2.0) >= 0 ? 1.0 : -1.0; // Boardslide switch!
                        sparkAlpha = 0.58 + 0.35 * Math.sin(elapsedTime * 22.0 + i);
                    } else {
                        const u = (pr.t - 0.70) / 0.30;
                        px = THREE.MathUtils.lerp(-12.0, -9.2, u);
                        py = THREE.MathUtils.lerp(-0.35, -2.05, u) + Math.sin(u * Math.PI) * 1.1;
                        rotZ = -u * Math.PI * 2.0; // Stylish 360° spin off the rail!
                        sparkAlpha = Math.sin(u * Math.PI) * 0.55;
                    }
                }

                const fade = Math.min(1.0, pr.t * 8.0) * Math.min(1.0, (1.0 - pr.t) * 8.0);
                pr.mesh.position.set(px, py, -15.42);
                pr.mesh.scale.set(scX * 0.94, 0.94, 1.0);
                pr.mesh.rotation.z = rotZ;
                pr.mesh.material.opacity = fade;

                pr.sparkMesh.position.set(px, py - 0.15, -15.44);
                pr.sparkMat.opacity = sparkAlpha * fade;
                pr.sparkMesh.scale.setScalar(0.75 + sparkAlpha * 0.65);
            }
        }

        // 5. GPU Chimney Smoke, Tree Star, Flickering Street Lanterns & 118 Batched Twinkling Lights
        smokeShaderMat.uniforms.uTime.value = elapsedTime;
        smokeShaderMat.uniforms.uBreeze.value = 0.65 + Math.sin(elapsedTime * 0.45) * 0.35 + bass * 0.35;

        // Organic Flickering / Glowing Alpine Street Lanterns!
        for (let i = 0; i < lanternGlowHalos.length; i++) {
            const lh = lanternGlowHalos[i];
            const f1 = Math.sin(elapsedTime * lh.flickerRate + lh.phase);
            const f2 = Math.sin(elapsedTime * (lh.flickerRate * 2.37) + lh.phase * 1.9);
            const f3 = Math.sin(elapsedTime * 19.3 + lh.phase * 3.1);
            // Occasional quick cold-wind gas-lamp dip & bright warm flare!
            const dip = (f3 > 0.88 && f2 > 0.3) ? -0.32 : 0.0;
            const flicker = Math.max(0.45, Math.min(1.25, 0.82 + f1 * 0.12 + f2 * 0.08 + dip + beatGlow * 0.24 + liveKick * 0.22 + treble * 0.16));
            lh.mat.opacity = Math.min(1.0, flicker * 0.90);
            lh.mesh.scale.setScalar(lh.baseScale * (0.86 + flicker * 0.34));
        }

        treeStarHalo.position.set(treeX + Math.sin(villageTreeMesh.rotation.z) * -5.2, villageTreeMesh.position.y + 5.22 * treeBounceScaleY, treeZ + 0.14);
        treeStarHalo.rotation.z = Math.sin(beatPhase * Math.PI * 0.5) * 0.24;
        treeStarHalo.scale.setScalar(0.94 + 0.15 * Math.sin(elapsedTime * 2.4) + beatGlow * 0.34 + liveKick * 0.24 + treble * 0.26);
        treeStarMat.opacity = Math.min(1.0, 0.82 + beatGlow * 0.2 + treble * 0.2);

        allLightsMat.uniforms.uTime.value = elapsedTime;
        allLightsMat.uniforms.uBeat.value = Math.max(beatGlow, liveKick * 0.85);
        allLightsMat.uniforms.uTreble.value = treble;

        // 5b. La Folie Douce Party Stage, Grooving Path Walkers & Under-Tree Falling Pinecone Bonks!
        if (config.folieParty) {
            foliePartyRig.update(elapsedTime, audio, effectiveBpm * dSpeed);
            venueWalkersRig.update(dt, elapsedTime, beatPhase, liveKick);
        }
        underTreeBonksRig.update(dt, elapsedTime, beatPhase, liveKick);

        // 6. Foreground Spruce Trees Dance to the Beat (+ Snow-Shake Shudder!), Grooving Snowmen & Squirrels!
        const boughShake = treeShakeEnv > 0.0 ? (Math.sin(elapsedTime * 38.0) * 0.065 * treeShakeEnv) : 0.0;
        const boughBeatSway = Math.sin(beatPhase * Math.PI) * (0.026 + liveKick * 0.022);
        const boughBeatHop = Math.pow(beatBounce, 2.0) * (0.09 + liveKick * 0.14);
        leftBoughMesh.rotation.z = boughBeatSway + boughShake;
        leftBoughMesh.position.y = 0.55 + boughBeatHop;
        leftBoughMesh.scale.set(1.0 + (1.0 - beatBounce) * 0.018, 1.0 + liveKick * 0.024, 1.0);
        rightBoughMesh.rotation.z = -boughBeatSway - boughShake;
        rightBoughMesh.position.y = 0.40 + Math.pow(Math.abs(Math.cos(beatPhase * Math.PI)), 2.0) * (0.09 + liveKick * 0.14);
        rightBoughMesh.scale.set(-(1.0 + (1.0 - beatBounce) * 0.018), 1.0 + liveKick * 0.024, 1.0);

        // Both Village Snowmen Joyfully Groove, Squash/Stretch, Lean & Bounce to the Live Music!
        const smEnergy = 0.52 + liveKick * 0.72 + mid * 0.28;
        for (let i = 0; i < groovingSnowmen.length; i++) {
            const sm = groovingSnowmen[i];
            const smBeat = beatPhase * Math.PI + sm.phase;
            const bounce = Math.abs(Math.sin(smBeat));
            const lean = Math.sin(smBeat * 0.5) * (0.12 + liveKick * 0.12);
            const hop = Math.pow(bounce, 1.8) * (0.15 + liveKick * 0.26);
            const squashX = 1.0 + (0.06 * (1.0 - bounce) + liveKick * 0.08) * smEnergy * 0.68;
            const stretchY = 1.0 + (0.08 * bounce + liveKick * 0.09) * smEnergy * 0.68 - 0.04;
            sm.pivot.position.set(sm.baseX + Math.sin(smBeat * 0.5) * 0.12, sm.baseY + hop, sm.pivot.position.z);
            sm.pivot.rotation.z = lean;
            sm.pivot.scale.set(squashX, stretchY, 1.0);
        }

        // Naughty Squirrel Throw Scheduler — uses sceneTime (first throw at 3.5s, then strictly every 30s!)
        if (config.folieParty && squirrelThrowState.phase === 'idle' && sceneTime >= squirrelThrowState.nextLaunchTime) {
            const throwIdx = squirrelThrowState.throwCount;
            squirrelThrowState.throwCount++;
            squirrelThrowState.squirrelIdx = throwIdx % squirrels.length;
            squirrelThrowState.kind = (throwIdx % 2 === 0) ? 'nut' : 'snowball';
            squirrelThrowState.phase = 'windup';
            squirrelThrowState.timer = 0.0;
            squirrelThrowState.nextLaunchTime = sceneTime + 30.0; // Strictly every 30 seconds!
            squirrelThrowState.targetInfo = foliePartyRig.pickSquirrelTarget(throwIdx);
        }

        for (let i = 0; i < squirrels.length; i++) {
            const sq = squirrels[i];
            const tSq = elapsedTime * 2.4 + sq.phase;
            const isThrowingThis = (squirrelThrowState.phase !== 'idle' && squirrelThrowState.squirrelIdx === i);
            if (sq.stunTimer > 0.0) {
                // Hit by crowd's revenge snowball!! Comically spins & ducks behind the snowy pine branch!
                sq.stunTimer = Math.max(0.0, sq.stunTimer - dt);
                const duckAmt = Math.sin(Math.min(1.0, sq.stunTimer / 1.8) * Math.PI);
                sq.mesh.position.x = sq.baseX + Math.sin(elapsedTime * 24.0) * 0.18;
                sq.mesh.position.y = sq.baseY - duckAmt * 0.68;
                sq.mesh.rotation.z = sq.stunTimer > 1.1 ? (elapsedTime * 15.0) : (Math.sin(elapsedTime * 12.0) * 0.32);
                continue;
            }
            const windupBoost = (isThrowingThis && squirrelThrowState.phase === 'windup') ? 0.42 : 0.0;
            // Squirrels hop & head-bop right on the live BPM beat!
            const sqBeat = beatPhase * Math.PI + sq.phase;
            const sqBounce = Math.abs(Math.sin(sqBeat));
            const hop = Math.pow(sqBounce, 2.0) * (sq.hopAmp + 0.14 + liveKick * 0.24 + windupBoost);
            const scurryX = Math.sin(beatPhase * Math.PI * 0.5 + sq.phase) * 0.24;
            const nibbleTilt = isThrowingThis
                ? (squirrelThrowState.phase === 'windup' ? -0.45 : 0.32 * Math.sin(elapsedTime * 18.0))
                : (Math.sin(sqBeat) * (0.14 + liveKick * 0.12));
            sq.mesh.position.x = sq.baseX + scurryX;
            sq.mesh.position.y = sq.baseY + hop;
            sq.mesh.rotation.z = nibbleTilt;
            sq.mesh.scale.set(
                sq.baseScale * (1.0 + (1.0 - sqBounce) * 0.08),
                sq.baseScale * (1.0 + sqBounce * (0.08 + liveKick * 0.08)),
                1.0
            );
        }

        // Advance Naughty Squirrel Windup -> Slow Readable High-Lob Parabolic Arc -> Smack-in-the-Face Hit!
        if (squirrelThrowState.phase === 'windup') {
            squirrelThrowState.timer += dt;
            if (squirrelThrowState.timer >= 0.55) {
                squirrelThrowState.phase = 'flight';
                squirrelThrowState.timer = 0.0;
                const sIdx = squirrelThrowState.squirrelIdx;
                if (sIdx === 0) {
                    _sqThrowStart.set(leftBoughMesh.position.x + squirrels[0].mesh.position.x, leftBoughMesh.position.y + squirrels[0].mesh.position.y, leftBoughMesh.position.z + 0.15);
                } else if (sIdx === 1) {
                    _sqThrowStart.set(rightBoughMesh.position.x - squirrels[1].mesh.position.x, rightBoughMesh.position.y + squirrels[1].mesh.position.y, rightBoughMesh.position.z + 0.15);
                } else {
                    _sqThrowStart.set(squirrels[2].mesh.position.x, squirrels[2].mesh.position.y, squirrels[2].mesh.position.z + 0.15);
                }
                const tgt = squirrelThrowState.targetInfo;
                if (tgt) {
                    _sqThrowEnd.set(tgt.worldX, tgt.worldY, tgt.worldZ);
                } else {
                    _sqThrowEnd.set(-2.4, -4.8, -7.0);
                }
                squirrelProjMat.map = squirrelThrowState.kind === 'nut' ? squirrelNutTex : squirrelSnowballTex;
                squirrelProjMat.needsUpdate = true;
                sqTrailMat.color.setHex(squirrelThrowState.kind === 'nut' ? 0xffe488 : 0xd8f4ff);
                squirrelProjMesh.visible = true;
                sqTrailPoints.visible = true;
            }
        } else if (squirrelThrowState.phase === 'flight') {
            squirrelThrowState.timer += dt;
            const flightDur = 1.65;
            const u = Math.min(1.0, squirrelThrowState.timer / flightDur);
            _sqThrowPos.lerpVectors(_sqThrowStart, _sqThrowEnd, u);
            _sqThrowPos.y += Math.sin(u * Math.PI) * 4.4;
            squirrelProjMesh.position.copy(_sqThrowPos);
            squirrelProjMesh.rotation.z = elapsedTime * 11.0;
            const pScale = 1.15 - u * 0.20;
            squirrelProjMesh.scale.setScalar(pScale);

            for (let tIdx = 0; tIdx < sqTrailCount; tIdx++) {
                const tu = Math.max(0.0, u - (tIdx + 1) * 0.025);
                const tx = THREE.MathUtils.lerp(_sqThrowStart.x, _sqThrowEnd.x, tu);
                const ty = THREE.MathUtils.lerp(_sqThrowStart.y, _sqThrowEnd.y, tu) + Math.sin(tu * Math.PI) * 4.4;
                const tz = THREE.MathUtils.lerp(_sqThrowStart.z, _sqThrowEnd.z, tu);
                sqTrailPositions[tIdx * 3] = tx;
                sqTrailPositions[tIdx * 3 + 1] = ty;
                sqTrailPositions[tIdx * 3 + 2] = tz;
            }
            sqTrailGeo.attributes.position.needsUpdate = true;

            if (u >= 1.0) {
                squirrelThrowState.phase = 'idle';
                squirrelProjMesh.visible = false;
                sqTrailPoints.visible = false;
                if (squirrelThrowState.targetInfo) {
                    foliePartyRig.triggerSquirrelFaceHit(
                        squirrelThrowState.targetInfo,
                        squirrelThrowState.kind,
                        squirrelThrowState.squirrelIdx,
                        elapsedTime
                    );
                    // Launch a 2-snowball REVENGE VOLLEY from the crowd straight BACK UP at the naughty squirrel!
                    const sIdx = squirrelThrowState.squirrelIdx;
                    for (let rIdx = 0; rIdx < revengeBalls.length; rIdx++) {
                        const rb = revengeBalls[rIdx];
                        rb.active = true;
                        rb.delay = 1.75 + rIdx * 0.36; // Fires right as crowd shakes fist & shouts "HEY!"
                        rb.timer = 0.0;
                        rb.squirrelIdx = sIdx;
                        rb.start.set(
                            _sqThrowEnd.x + (rIdx === 0 ? 0.0 : 1.35),
                            _sqThrowEnd.y - 0.15,
                            _sqThrowEnd.z + 0.12
                        );
                        rb.end.copy(_sqThrowStart);
                        rb.mesh.visible = false;
                    }
                }
            }
        }

        // Advance Crowd's Revenge Snowballs Flying Back Up Into the Naughty Squirrel's Tree!
        for (let rIdx = 0; rIdx < revengeBalls.length; rIdx++) {
            const rb = revengeBalls[rIdx];
            if (!rb.active) continue;
            if (rb.delay > 0.0) {
                rb.delay -= dt;
                if (rb.delay <= 0.0) {
                    rb.mesh.visible = true;
                }
                continue;
            }
            rb.timer += dt;
            const u = Math.min(1.0, rb.timer / rb.dur);
            _sqThrowPos.lerpVectors(rb.start, rb.end, u);
            _sqThrowPos.y += Math.sin(u * Math.PI) * 3.4;
            rb.mesh.position.copy(_sqThrowPos);
            rb.mesh.rotation.z = -elapsedTime * 14.0;
            rb.mesh.scale.setScalar(0.85 + u * 0.38);

            if (u >= 1.0) {
                rb.active = false;
                rb.mesh.visible = false;
                // SMACK! Snowball explodes right on the naughty squirrel, making it spin & duck!
                squirrels[rb.squirrelIdx].stunTimer = 1.85;
                squirrelSplatMesh.position.copy(rb.end);
                squirrelSplatMesh.position.z += 0.12;
                squirrelSplatMesh.visible = true;
                squirrelSplatTimer = 0.65;
            }
        }

        if (squirrelSplatTimer > 0.0) {
            squirrelSplatTimer = Math.max(0.0, squirrelSplatTimer - dt);
            const frac = 1.0 - squirrelSplatTimer / 0.65;
            squirrelSplatMat.opacity = (1.0 - frac) * 0.95;
            squirrelSplatMesh.scale.setScalar(0.65 + frac * 1.15);
            if (squirrelSplatTimer <= 0.0) {
                squirrelSplatMesh.visible = false;
            }
        }

        // 7. 100% GPU Vertex-Shader 3D Snowfall (0 JS particle loops!)
        const snowMul = config.snowIntensity;
        gpuSnowfall.visible = snowMul > 0.02;
        if (gpuSnowfall.visible) {
            const targetWind = Math.sin(elapsedTime * 0.32) * 0.9 + bass * 1.1;
            windGust = THREE.MathUtils.lerp(windGust, targetWind, 0.04);
            snowShaderMat.uniforms.uTime.value = elapsedTime;
            snowShaderMat.uniforms.uWind.value = windGust;
            snowShaderMat.uniforms.uFallSpeed.value = 1.65 * (0.75 + 0.45 * Math.min(1.6, snowMul));
            snowShaderMat.uniforms.uOpacity.value = Math.min(1.0, 0.78 * Math.min(1.3, snowMul));
        }

        // 8. Smooth Cinematic Alpine Overlook Camera Glide (keeps framing spruces & all 3 squirrels cleanly inside 16:9!)
        if (config.cameraGlide) {
            const swayX = Math.sin(elapsedTime * 0.11) * 0.95;
            const swayY = 0.35 + Math.sin(elapsedTime * 0.17 + 0.8) * 0.28;
            const pushZ = 17.2 - (0.5 + 0.5 * Math.sin(elapsedTime * 0.075 - Math.PI * 0.5)) * 0.85;
            camTargetPos.set(swayX, swayY, pushZ);
            camTargetLookAt.set(swayX * 0.35, 0.0 + Math.sin(elapsedTime * 0.13) * 0.12, -9.2);
        } else {
            camTargetPos.set(0.0, 0.35, 17.2);
            camTargetLookAt.set(0.0, 0.0, -9.2);
        }
        camCurrentPos.lerp(camTargetPos, 0.08);
        camCurrentLookAt.lerp(camTargetLookAt, 0.08);
    }

    function applyCamera(camera) {
        if (!camera) return;
        camera.position.copy(camCurrentPos);
        camera.lookAt(camCurrentLookAt);
    }

    applyMoodSettings();
    applySnowAccumVisuals();

    return {
        update,
        applyCamera,
        updateConfig,
        reset,
        resetSnowAccumulation,
        getHueColor
    };
}
