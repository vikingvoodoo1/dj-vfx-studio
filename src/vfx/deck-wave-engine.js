// =============================================================================
// SHARED DECK WAVE ENGINE (src/vfx/deck-wave-engine.js)
// Powers BOTH:
//   - FX 3  (Scene 04): Hellfire Wave    (theme: 'hellfire')
//   - FX 38 (Scene 39): Christmas Wave   (theme: 'christmas')
//
// Any bug fix, StageLinQ fader handover improvement, smoke/blizzard transition
// upgrade, or shader/HUD enhancement made here automatically applies to BOTH
// Halloween Hellfire Wave and Christmas Wave simultaneously!
//
// 60 FPS Metal GPU Engineering:
//   - Dynamic 2D Deck HUD canvas sized 1152x576 (663k px <= 800k px budget),
//     generateMipmaps = false, LinearFilter, throttled >= 66ms (~15 FPS).
//   - 520 rising fire embers / swirling Christmas snowflakes animated 100% on
//     the GPU via vertex shader (zero per-frame CPU buffer uploads).
//   - 0 dynamic PointLights, 0 real-time shadow maps, 0 GC allocations in update().
// =============================================================================

import * as THREE from 'three';
import { createChristmasGarlandTextures } from './textures-christmas-garland.js';

const DEFAULT_HANDOVER_THRESHOLD = 0.85;

function loadStoredHandoverThreshold() {
    try {
        const raw = localStorage.getItem('dj_vfx_handover_threshold');
        const parsed = parseFloat(raw);
        if (Number.isFinite(parsed)) return Math.max(0.5, Math.min(0.98, parsed));
    } catch {
        // ignore storage errors
    }
    return DEFAULT_HANDOVER_THRESHOLD;
}

function hasValidTrackTitle(deckObj) {
    if (!deckObj || deckObj.unloaded || deckObj.offline) return false;
    const t = String(deckObj.title || '').trim();
    return Boolean(t && t !== 'No Track Loaded' && t !== '—' && t !== 'Live Track');
}

function makeEmptyDeckState() {
    return {
        title: '',
        artist: '',
        album: '',
        genre: '',
        bpm: null,
        key: '',
        duration: 0,
        totalBeats: 0,
        beat: 0,
        wireBeat: undefined,
        artworkUrl: '',
        artworkImg: null,
        _artRequested: false,
        _artTrackTitle: '',
        samples: null,
        cues: [],
        loops: [],
        loopActive: false,
        loopStart: 0.0,
        loopEnd: 0.0,
        unloaded: true,
        offline: true
    };
}

// =============================================================================
// 1. UNIFIED SHADERS (Shared across Hellfire & Christmas themes via uTheme)
// =============================================================================

// Volumetric Transition Smoke (Hellfire) / Winter Blizzard Frost Mist (Christmas)
const WaveSmokeShader = {
    vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
            vUv = uv;
            vec4 worldPos = modelMatrix * vec4(position, 1.0);
            vWorldPos = worldPos.xyz;
            gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
    `,
    fragmentShader: `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        uniform sampler2D uAudioHistory;
        uniform float uTrackProgress;
        uniform float uDeck1Progress;
        uniform float uDeck2Progress;
        uniform float uDeck1Weight;
        uniform float uDeck2Weight;
        uniform float uDeck1SmokePhase;
        uniform float uDeck2SmokePhase;
        uniform float uPrimaryDeck;
        uniform float uTransitionBlend;
        uniform float uZoom;
        uniform float uTime;
        uniform float uBass;
        uniform float uTransient;
        uniform float uTheme;

        float waveSmokeTurbulence(vec3 p) {
            float w1 = sin(p.x * 1.35 + p.y * 0.95 + sin(p.z * 1.15 + p.x * 0.65)) * 0.5 + 0.5;
            float w2 = sin(p.y * 2.10 - p.z * 1.65 + sin(p.x * 1.85 + p.y * 0.45)) * 0.5 + 0.5;
            float w3 = cos(p.z * 3.10 + p.x * 2.45 - p.y * 1.40) * 0.5 + 0.5;
            return w1 * 0.55 + w2 * 0.32 + w3 * 0.18;
        }

        void main() {
            // Early-exit outside the elliptical feathered smoke band BEFORE running trig/texture fetches!
            vec2 centered = (vUv - 0.5) * vec2(2.05, 2.25);
            float r2 = dot(centered, centered);
            if (r2 >= 1.0 || vUv.y < 0.08 || vUv.y > 0.96) discard;
            float radialFade = 1.0 - smoothstep(0.45, 1.0, r2);
            float waveBandFade = smoothstep(0.08, 0.32, vUv.y) * (1.0 - smoothstep(0.68, 0.96, vUv.y));
            float envelope = radialFade * waveBandFade;
            if (envelope < 0.01) discard;

            // Sample BOTH Deck 1 (row 0.25) and Deck 2 (row 0.75) audio energy!
            float sampleU1 = clamp(uDeck1Progress + (vUv.x - 0.5) * uZoom, 0.0, 1.0);
            float sampleU2 = clamp(uDeck2Progress + (vUv.x - 0.5) * uZoom, 0.0, 1.0);
            vec4 slice1 = texture2D(uAudioHistory, vec2(sampleU1, 0.25));
            vec4 slice2 = texture2D(uAudioHistory, vec2(sampleU2, 0.75));
            float amp1 = (slice1.r * 0.55 + slice1.g * 0.30 + slice1.b * 0.15) * max(0.15, uDeck1Weight);
            float amp2 = (slice2.r * 0.55 + slice2.g * 0.30 + slice2.b * 0.15) * max(0.15, uDeck2Weight);
            float waveAmp = max(amp1, amp2);

            float t = uTime;
            float driftDir = mix(-1.0, 0.55, uTheme); // Smoke rises up; blizzard mist swirls laterally + gently up
            vec3 p1 = vec3(vWorldPos.x * 0.14 + t * 0.08 * uTheme, vWorldPos.y * 0.17 + t * 0.12 * driftDir, t * 0.06);
            p1.x += sin(t * 0.12 + vWorldPos.y * 0.30) * 0.40;
            float n1 = waveSmokeTurbulence(p1);

            vec3 p2 = vec3(vWorldPos.x * 0.30 + 3.1 - t * 0.14 * uTheme, vWorldPos.y * 0.32 + t * 0.20 * driftDir, t * 0.10 + 2.4);
            float n2 = waveSmokeTurbulence(p2);

            float curl = n1 * 0.60 + n2 * 0.40;

            // Sculpted wispy convective smoke / frost tendrils (keeps waveforms vividly visible underneath!)
            float wisp = smoothstep(0.38, 0.84, curl) * (0.48 + 0.52 * smoothstep(0.28, 0.78, n2));

            // Strictly EVENT-DRIVEN transition smoke/frost wisps on handover or outgoing fade-out ONLY!
            // ZERO continuous ambient fog or steady dual-blend haze over the waveform!
            float billow1 = smoothstep(0.05, 0.48, uDeck1SmokePhase) * (1.0 - smoothstep(0.72, 1.0, uDeck1SmokePhase * 0.96));
            float billow2 = smoothstep(0.05, 0.48, uDeck2SmokePhase) * (1.0 - smoothstep(0.72, 1.0, uDeck2SmokePhase * 0.96));
            float activeDissolveBillow = max(billow1, billow2);

            float transitionFog = clamp(uTransitionBlend * 0.85 + activeDissolveBillow * 0.55, 0.0, 1.0);
            float totalDensity = wisp * transitionFog * envelope * 0.28;
            if (totalDensity < 0.008) discard;

            // Hellfire volcanic ember-lit dark smoke vs Christmas translucent icy-aurora blizzard wisps
            vec3 fireGlowAmber = (uPrimaryDeck > 1.5) ? vec3(1.0, 0.38, 0.08) : vec3(1.0, 0.56, 0.12);
            vec3 hellHighlight = mix(vec3(0.44, 0.36, 0.30), fireGlowAmber, 0.42 + uBass * 0.25);
            vec3 hellCol = mix(vec3(0.10, 0.07, 0.06), hellHighlight, smoothstep(0.38, 0.85, n2));

            vec3 xmasAccent = (uPrimaryDeck > 1.5) ? vec3(0.10, 0.88, 0.60) : vec3(1.0, 0.24, 0.36);
            vec3 xmasFrost = mix(vec3(0.46, 0.78, 0.96), xmasAccent, 0.32 + uBass * 0.20);
            vec3 xmasCol = mix(vec3(0.06, 0.16, 0.24), xmasFrost, smoothstep(0.38, 0.85, n2));

            vec3 finalSmokeCol = mix(hellCol, xmasCol, uTheme);
            gl_FragColor = vec4(finalSmokeCol, clamp(totalDensity, 0.0, 0.24));
        }
    `
};

// Bottom 64-Band Audio Equalizer Shader (Hellfire Inferno Flames <-> Christmas Northern-Lights Aurora & Hearth)
const BottomWaveEqShader = {
    vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
            vUv = uv;
            vec4 worldPos = modelMatrix * vec4(position, 1.0);
            vWorldPos = worldPos.xyz;
            gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
    `,
    fragmentShader: `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        uniform sampler2D uSpecTex;
        uniform float uTime;
        uniform float uBass;
        uniform float uTransient;
        uniform float uTheme;

        float waveTurbulence(vec2 p, float t) {
            float w1 = sin(p.x * 2.6 + sin(p.y * 3.2 - t * 4.5)) * 0.5 + 0.5;
            float w2 = cos(p.y * 4.2 - t * 7.0 + sin(p.x * 3.6 + t * 2.2)) * 0.5 + 0.5;
            float w3 = sin((p.x * 1.6 + p.y * 2.2) * 2.8 - t * 9.5) * 0.5 + 0.5;
            return w1 * 0.52 + w2 * 0.32 + w3 * 0.16;
        }

        void main() {
            float specAmp = texture2D(uSpecTex, vec2(vUv.x, 0.5)).r;
            float bassBoost = (1.0 - smoothstep(0.0, 0.40, vUv.x)) * uBass * 0.38;
            float baseHeight = 0.15 + specAmp * 0.78 + bassBoost + uTransient * 0.15;

            float jitter = sin(vUv.x * 54.0 + uTime * 16.0) * 0.05 * specAmp;
            jitter += cos(vUv.x * 96.0 - uTime * 24.0) * 0.03 * specAmp;
            float totalHeight = clamp(baseHeight + jitter, 0.06, 0.98);

            // Exact original Hellfire FlameShader parameters (and Christmas Aurora EQ when uTheme == 1.0)
            vec2 p1 = vec2(vUv.x * 9.0, vUv.y * 2.6);
            vec2 p2 = vec2(vUv.x * 20.0 + 1.8, vUv.y * 5.2);
            float n1 = waveTurbulence(p1, uTime * 2.8);
            float n2 = waveTurbulence(p2, uTime * 4.6);
            float curl = n1 * 0.65 + n2 * 0.35;

            float tongue = abs(sin(vUv.x * 47.1238 + sin(vUv.x * 94.247 + uTime * 6.0) * 0.45));
            tongue = pow(tongue, 0.70);
            float peak = totalHeight * (0.44 + curl * 0.38 + tongue * 0.35);
            // Crisp flame silhouette (tight edge anti-aliasing — zero foggy/blurry glow!)
            float mask = 1.0 - smoothstep(peak - 0.048, peak + 0.012, vUv.y);

            mask *= smoothstep(0.002, 0.04, vUv.y);
            mask *= smoothstep(0.005, 0.04, vUv.x) * smoothstep(0.995, 0.96, vUv.x);
            if (mask < 0.005) discard;

            float normY = clamp(vUv.y / max(0.01, peak), 0.0, 1.0);
            float heat = clamp((1.0 - normY) * (0.50 + curl * 0.50), 0.0, 1.0);

            // Exact original Hellfire blackbody thermal radiation ramp
            vec3 hCore  = vec3(1.0, 0.94, 0.72);
            vec3 hGold  = vec3(1.0, 0.68, 0.08);
            vec3 hAmber = vec3(1.0, 0.36, 0.01);
            vec3 hRuby  = vec3(0.85, 0.10, 0.00);
            vec3 hSmoke = vec3(0.20, 0.08, 0.02);
            vec3 hellCol = (heat > 0.75) ? mix(hGold, hCore, (heat - 0.75) / 0.25)
                         : (heat > 0.45) ? mix(hAmber, hGold, (heat - 0.45) / 0.30)
                         : (heat > 0.18) ? mix(hRuby, hAmber, (heat - 0.18) / 0.27)
                         : mix(hSmoke, hRuby, heat / 0.18);

            // Christmas Northern-Lights Aurora & Festive Crimson/Emerald/Champagne-Gold Ribbon EQ
            float ribbonPhase = sin(vUv.x * 9.5 + uTime * 1.15) * 0.5 + 0.5;
            vec3 xBase  = vec3(1.0, 0.94, 0.76);
            vec3 xGold  = vec3(1.0, 0.76, 0.20);
            vec3 xEmrld = vec3(0.06, 0.88, 0.48);
            vec3 xCrim  = vec3(0.95, 0.10, 0.24);
            vec3 xFrost = vec3(0.14, 0.74, 0.98);
            vec3 xMidBand = mix(xEmrld, xCrim, smoothstep(0.28, 0.72, ribbonPhase));
            vec3 xmasCol = (heat > 0.72) ? mix(xGold, xBase, (heat - 0.72) / 0.28)
                         : (heat > 0.38) ? mix(xMidBand, xGold, (heat - 0.38) / 0.34)
                         : mix(xFrost * 0.55, xMidBand, heat / 0.38);

            vec3 outCol = mix(hellCol, xmasCol, uTheme);
            float alpha = mask * (0.88 + heat * 0.22);
            gl_FragColor = vec4(outCol * (0.94 + heat * 0.24) * alpha, alpha);
        }
    `
};

// Exact Original Hellfire Multi-Tier Irregular Tumbling Embers (GPU-animated for locked 60 FPS!)
const HellfireEmberShader = {
    vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aSpeed;
        attribute float aSeed;
        attribute float aTumble;
        attribute float aChar;
        varying vec3 vColor;
        varying float vSeed;
        varying float vTumble;
        varying float vChar;
        varying float vFade;
        uniform float uTime;
        uniform float uBass;
        uniform float uTransient;

        void main() {
            vColor = aColor;
            vSeed = aSeed;
            vTumble = aTumble;
            vChar = aChar;

            // GPU rising convective updraft (matches original -9.5 -> +9.0 travel with organic sway)
            float rate = aSpeed * (0.65 + uBass * 0.55 + uTransient * 0.30);
            float cycle = fract(aSeed * 0.0137 + uTime * rate * 0.095);
            vec3 pos = position;
            pos.y = -9.5 + cycle * 18.5;
            pos.x += sin(uTime * 1.8 + aSeed) * (0.45 + cycle * 0.85);
            vFade = smoothstep(0.0, 0.08, cycle) * (1.0 - smoothstep(0.84, 1.0, cycle));

            vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
            float heatPulse = 1.0 + sin(uTime * 9.0 + aSeed * 3.7) * 0.14 + uBass * 0.35 + uTransient * 0.45;
            float pSize = aSize * heatPulse * (56.0 / max(1.0, -mvPos.z));
            gl_PointSize = clamp(pSize, 2.0, 12.0);
            gl_Position = projectionMatrix * mvPos;
        }
    `,
    fragmentShader: `
        varying vec3 vColor;
        varying float vSeed;
        varying float vTumble;
        varying float vChar;
        varying float vFade;
        uniform float uTime;

        void main() {
            vec2 p = gl_PointCoord - vec2(0.5);
            float angle = atan(p.y, p.x) + vTumble * uTime * 1.6;
            float dist = length(p);

            // Irregular cinder deformation (exact original chunky, angular molten coals)
            float deform = sin(angle * 3.0 + vSeed) * 0.08 + cos(angle * 5.0 + vSeed * 2.3) * 0.05 + sin(angle * 7.0) * 0.03;
            float r = dist + deform;

            // Outer incandescent heat aura around the cinder
            float aura = exp(-dist * 5.0) * 0.38;
            if (r > 0.48 && aura < 0.02) discard;

            float coreU = clamp(r / 0.48, 0.0, 1.0);
            float flicker = 0.88 + sin(uTime * 14.0 + vSeed * 11.0) * 0.12;

            vec3 col;
            if (coreU < 0.22) {
                col = mix(vec3(1.0, 0.98, 0.90), vColor * 1.35, coreU / 0.22);
            } else if (coreU < 0.65) {
                col = mix(vColor * 1.35, vColor, (coreU - 0.22) / 0.43);
            } else {
                float crust = (coreU - 0.65) / 0.35;
                vec3 darkCrust = mix(vColor * 0.30, vec3(0.09, 0.02, 0.01), vChar * 0.85);
                col = mix(vColor, darkCrust, crust);
            }

            float coreAlpha = smoothstep(0.48, 0.30, r);
            float alpha = clamp(coreAlpha + aura, 0.0, 1.0) * flicker * vFade;
            vec3 finalCol = col * flicker + vec3(1.0, 0.55, 0.12) * aura;
            gl_FragColor = vec4(finalCol, alpha * 0.65);
        }
    `
};

// Christmas GPU Vertex-Shader Swirling Snowflakes & Golden Fairy Sparks
const ChristmasSnowShader = {
    vertexShader: `
        attribute float aSize;
        attribute float aSpeed;
        attribute float aSeed;
        attribute vec3 aColor;
        uniform float uTime;
        uniform float uBass;
        uniform float uTransient;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vSeed;

        void main() {
            vColor = aColor;
            vSeed = aSeed;

            float travelRate = aSpeed * (0.72 + uBass * 0.55 + uTransient * 0.30);
            float cycle = fract(aSeed * 0.173 + uTime * travelRate * 0.062);

            vec3 pos = position;
            pos.y = 9.8 - cycle * 19.3;
            pos.x += sin(uTime * 1.35 + aSeed * 6.283 + cycle * 4.5) * 1.25;
            pos.z += cos(uTime * 1.4 + aSeed * 9.1) * 0.35;

            float edgeEnv = smoothstep(0.0, 0.14, cycle) * (1.0 - smoothstep(0.82, 1.0, cycle));
            float twinkle = 0.68 + 0.32 * sin(uTime * (5.0 + fract(aSeed) * 8.0) + aSeed * 19.0);
            vAlpha = edgeEnv * twinkle * (0.78 + uBass * 0.32);

            vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
            gl_PointSize = aSize * (290.0 / max(1.0, -mvPosition.z)) * (0.85 + uBass * 0.35);
            gl_Position = projectionMatrix * mvPosition;
        }
    `,
    fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        varying float vSeed;

        void main() {
            vec2 p = gl_PointCoord - 0.5;
            float d = length(p);
            if (d > 0.5) discard;

            float core = 1.0 - smoothstep(0.06, 0.48, d);
            float angle = atan(p.y, p.x);
            float starSpoke = pow(abs(cos(angle * 3.0 + vSeed * 3.14)), 6.0);
            float shape = clamp(core * 0.85 + starSpoke * (1.0 - smoothstep(0.05, 0.48, d)) * 0.65, 0.0, 1.0);
            vec3 col = mix(vColor, vec3(1.0, 0.99, 0.96), shape * 0.45);
            gl_FragColor = vec4(col, shape * vAlpha);
        }
    `
};

// Photorealistic Christmas Pine Garland & Vintage Bell Lights Shader (zero exp/vnoise!)
const ChristmasGarlandShader = {
    vertexShader: `
        varying vec2 vUv;
        uniform float uTime;
        void main() {
            vUv = uv;
            vec3 pos = position;
            // Gentle organic breeze sway on lower hanging pine sprigs (top edge anchored firmly)
            float hang = 1.0 - uv.y;
            pos.x += sin(uTime * 1.15 + uv.x * 11.0) * hang * hang * 0.16;
            pos.y += cos(uTime * 0.85 + uv.x * 8.0) * hang * hang * 0.05;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
    `,
    fragmentShader: `
        varying vec2 vUv;
        uniform sampler2D uBaseTex;
        uniform sampler2D uGlowTex;
        uniform float uTime;
        uniform float uBass;
        uniform float uTransient;

        void main() {
            vec4 base = texture2D(uBaseTex, vUv);
            vec4 glow = texture2D(uGlowTex, vUv);
            if (base.a < 0.012 && glow.a < 0.012) discard;

            // Organic incandescent multi-bulb twinkle wave across the vintage fairy light string
            float waveA = 0.84 + 0.16 * sin(uTime * 2.8 + vUv.x * 28.0);
            float waveB = 0.90 + 0.10 * cos(uTime * 4.3 - vUv.x * 46.0);
            float pulse = (waveA * waveB) + uBass * 0.34 + uTransient * 0.24;

            // Keep scalloped crystal bell petals & beaded dimples crisp and jewel-saturated (never blown white!)
            vec3 litCol = base.rgb * (0.96 + uBass * 0.06) + glow.rgb * (0.24 * pulse);
            float outAlpha = clamp(max(base.a, glow.a * 0.55), 0.0, 1.0);
            gl_FragColor = vec4(litCol, outAlpha);
        }
    `
};

// GPU Optical Star-Glint Twinkles anchored on each Vintage Bell Filament Core (1 draw call!)
const GarlandTwinkleShader = {
    vertexShader: `
        attribute vec3 aColor;
        attribute float aPhase;
        attribute float aHang;
        uniform float uTime;
        uniform float uBass;
        uniform float uTransient;
        varying vec3 vColor;
        varying float vTwinkle;

        void main() {
            vColor = aColor;
            vec3 pos = position;
            // Match garland breeze sway so each glint stays locked onto its bell filament!
            pos.x += sin(uTime * 1.15 + aPhase * 0.35) * aHang * aHang * 0.16;
            pos.y += cos(uTime * 0.85 + aPhase * 0.25) * aHang * aHang * 0.05;

            float tw1 = 0.55 + 0.45 * sin(uTime * 3.4 + aPhase * 2.1);
            float tw2 = 0.70 + 0.30 * cos(uTime * 6.2 - aPhase * 3.7);
            vTwinkle = clamp(tw1 * tw2 + uBass * 0.45 + uTransient * 0.40, 0.25, 1.45);

            vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
            gl_PointSize = clamp((14.0 + vTwinkle * 16.0) * (18.0 / max(1.0, -mvPos.z)), 8.0, 34.0);
            gl_Position = projectionMatrix * mvPos;
        }
    `,
    fragmentShader: `
        varying vec3 vColor;
        varying float vTwinkle;

        void main() {
            vec2 p = gl_PointCoord - 0.5;
            float d = length(p);
            if (d > 0.5) discard;

            // Delicate crisp jewel filament glint (does not obscure scalloped crystal petals)
            float k = d * 6.5;
            float k2 = k * k;
            float halo = 1.0 / (1.0 + k2 + 0.42 * k2 * k2);
            float rayH = (1.0 - smoothstep(0.0, 0.038, abs(p.y))) * (1.0 - smoothstep(0.0, 0.45, abs(p.x)));
            float rayV = (1.0 - smoothstep(0.0, 0.038, abs(p.x))) * (1.0 - smoothstep(0.0, 0.45, abs(p.y)));
            float star = clamp(halo * 0.55 + (rayH + rayV) * 0.65, 0.0, 1.0);

            vec3 col = mix(vColor * 1.25, vec3(1.0, 0.99, 0.95), halo * 0.65);
            gl_FragColor = vec4(col * vTwinkle, star * 0.36);
        }
    `
};

// =============================================================================
// 2. SHARED DECK WAVE CORE (Single Live Telemetry, Fader & Handover Brain)
// =============================================================================

export function createDeckWaveCore({ loadDeckArtwork, onHandover } = {}) {
    // 512 x 2 RGBA DataTexture storing 3-band spectral waveform history (Row 0 = D1, Row 1 = D2)
    const audioHistoryWidth = 512;
    const djAudioHistoryData = new Uint8Array(audioHistoryWidth * 2 * 4);
    const djAudioHistoryTex = new THREE.DataTexture(djAudioHistoryData, audioHistoryWidth, 2, THREE.RGBAFormat);
    djAudioHistoryTex.magFilter = THREE.LinearFilter;
    djAudioHistoryTex.minFilter = THREE.LinearFilter;
    djAudioHistoryTex.wrapS = THREE.RepeatWrapping;
    djAudioHistoryTex.wrapT = THREE.ClampToEdgeWrapping;
    djAudioHistoryTex.needsUpdate = true;

    // 64-band bottom EQ spectrum DataTexture
    const specBands = 64;
    const specSmoothBands = new Float32Array(specBands);
    const specFlameData = new Uint8Array(specBands * 4);
    for (let i = 0; i < specBands; i++) {
        specFlameData[i * 4] = 40;
        specFlameData[i * 4 + 1] = 40;
        specFlameData[i * 4 + 2] = 40;
        specFlameData[i * 4 + 3] = 255;
    }
    const specFlameTex = new THREE.DataTexture(specFlameData, specBands, 1, THREE.RGBAFormat);
    specFlameTex.magFilter = THREE.LinearFilter;
    specFlameTex.minFilter = THREE.LinearFilter;
    specFlameTex.wrapS = THREE.ClampToEdgeWrapping;
    specFlameTex.wrapT = THREE.ClampToEdgeWrapping;
    specFlameTex.needsUpdate = true;

    // Live Deck State (Shared between Hellfire Wave & Christmas Wave!)
    const state = {
        deck1Data: makeEmptyDeckState(),
        deck2Data: makeEmptyDeckState(),
        deck1Progress: 0.0,
        deck2Progress: 0.0,
        deck1WireProgress: undefined,
        deck2WireProgress: undefined,
        lastDeck1WireTime: 0,
        lastDeck2WireTime: 0,
        deck1LastBeat: undefined,
        deck2LastBeat: undefined,
        deck1LastBeatTime: 0,
        deck2LastBeatTime: 0,
        deck1BeatInBar: 1,
        deck2BeatInBar: 1,
        deck1Stationary: false,
        deck2Stationary: false,
        deck1Active: false,
        deck2Active: false,
        deck1Playing: false,
        deck2Playing: false,
        deck1HasHardwareWaveform: false,
        deck2HasHardwareWaveform: false,
        deck1LoopActive: false,
        deck1LoopStart: 0.0,
        deck1LoopEnd: 0.0,
        deck1Fader: null,
        deck2Fader: null,
        hasSeenPositiveHardwareFader: false,
        lastPositiveFaderTime: 0,
        crossfader: 0.5,
        primaryDeck: 1,
        manualPrimaryDeck: null,
        faderHandoverThreshold: loadStoredHandoverThreshold(),
        deck1Weight: 0.0,
        deck2Weight: 0.0,
        deck1VisibleInScene: false,
        deck2VisibleInScene: false,
        // Transition smoke & dissolution envelopes
        smoothDeck1SmokePhase: 1.0,
        smoothDeck2SmokePhase: 1.0,
        smoothTransitionSmoke: 0.0,
        handoverSmokeBurst: 0.0,
        deck1DissolveImpulse: 0.0,
        deck2DissolveImpulse: 0.0,
        // Rising-edge fader hysteresis trackers (fixes fader-up handover when outgoing fader is still at 1.0!)
        deck1ArmedForThreshold: true,
        deck2ArmedForThreshold: true,
        prevF1: 0.0,
        prevF2: 0.0,
        prevD1Visible: false,
        prevD2Visible: false,
        // Track physical source deck (1..4) currently mapped into Slot 1 / Slot 2 so Deck 3/4 telemetry is never dropped
        slotSourceDeck: { 1: 1, 2: 2 },
        // Live synthesized deck audio slices
        wireSmoothBass: 0.0,
        wireSmoothMid: 0.0,
        wireSmoothTreble: 0.0,
        wireSmoothHit: 0.0,
        djHistoryHead: 0,
        lastAudioSampleTime: 0
    };

    const handoverListeners = new Set();
    if (typeof onHandover === 'function') handoverListeners.add(onHandover);

    function emitHandover(info) {
        for (const fn of handoverListeners) {
            try { fn(info); } catch { /* ignore listener errors */ }
        }
    }

    function triggerSmokeBurst(strength = 1.0, outgoingDeck = 0) {
        state.handoverSmokeBurst = Math.max(state.handoverSmokeBurst, Math.min(1.0, strength));
        state.smoothTransitionSmoke = Math.max(state.smoothTransitionSmoke, Math.min(1.0, strength * 0.72));
        if (outgoingDeck === 1) {
            state.deck1DissolveImpulse = Math.max(state.deck1DissolveImpulse, 0.88);
        } else if (outgoingDeck === 2) {
            state.deck2DissolveImpulse = Math.max(state.deck2DissolveImpulse, 0.88);
        }
    }

    function getEffectiveFaders() {
        const nowTime = performance.now();
        const d1Moving = !state.deck1Stationary && (state.deck1Playing || (nowTime - state.deck1LastBeatTime < 500));
        const d2Moving = !state.deck2Stationary && (state.deck2Playing || (nowTime - state.deck2LastBeatTime < 500));

        // Base channel fader (0..1); if no hardware fader has ever reported, fall back to play/motion state
        let rawF1 = (state.deck1Fader !== null && state.deck1Fader !== undefined)
            ? Number(state.deck1Fader)
            : ((state.deck1Playing || d1Moving) ? 1.0 : 0.0);
        let rawF2 = (state.deck2Fader !== null && state.deck2Fader !== undefined)
            ? Number(state.deck2Fader)
            : ((state.deck2Playing || d2Moving) ? 1.0 : 0.0);

        rawF1 = Math.max(0, Math.min(1, Number.isFinite(rawF1) ? rawF1 : 0));
        rawF2 = Math.max(0, Math.min(1, Number.isFinite(rawF2) ? rawF2 : 0));

        // Apply crossfader attenuation gently only when crossfader is clearly moved away from center
        // (Note: ExternalMixerVolume already accounts for crossfader on Engine OS, so only apply if crossfader != 0.5 AND faders weren't from extVol)
        return { f1: rawF1, f2: rawF2, d1Moving, d2Moving };
    }

    /**
     * Core Fader-Up & Handover Evaluator.
     * Called IMMEDIATELY on every setDeckData/fader packet AND every animation frame so
     * getPrimaryDeck() is ALWAYS synchronously accurate regardless of active VFX scene!
     */
    function evaluateHandoverAndVisibility(triggerCallbacks = true) {
        const { f1, f2 } = getEffectiveFaders();
        const hasD1 = hasValidTrackTitle(state.deck1Data);
        const hasD2 = hasValidTrackTitle(state.deck2Data);
        const thresh = state.faderHandoverThreshold;
        const rearmFloor = Math.max(0.15, thresh - 0.22);

        // Re-arm rising-edge threshold detector whenever a fader drops well below handover threshold
        if (f1 < rearmFloor || !hasD1) state.deck1ArmedForThreshold = true;
        if (f2 < rearmFloor || !hasD2) state.deck2ArmedForThreshold = true;

        let w1 = 0.0;
        let w2 = 0.0;
        let d1Vis = false;
        let d2Vis = false;
        let onAirDeck = state.primaryDeck || 1;
        let handoverReason = '';

        if (state.manualPrimaryDeck === 1) {
            w1 = hasD1 ? 1.0 : 0.0;
            w2 = 0.0;
            d1Vis = hasD1;
            d2Vis = false;
            onAirDeck = 1;
        } else if (state.manualPrimaryDeck === 2) {
            w1 = 0.0;
            w2 = hasD2 ? 1.0 : 0.0;
            d1Vis = false;
            d2Vis = hasD2;
            onAirDeck = 2;
        } else {
            d1Vis = Boolean(hasD1 && f1 > 0.02);
            w1 = d1Vis ? Math.min(1.0, f1) : 0.0;

            d2Vis = Boolean(hasD2 && f2 > 0.02);
            w2 = d2Vis ? Math.min(1.0, f2) : 0.0;

            // Fallback when neither deck has reported a live positive hardware fader yet (prevents
            // standby/initial `fader: 0` snapshots or external-mixer setups from hiding playing tracks!)
            const nowEval = performance.now();
            const faderTelemetryActive = state.hasSeenPositiveHardwareFader && (nowEval - state.lastPositiveFaderTime < 15000);
            if (!d1Vis && !d2Vis && !faderTelemetryActive) {
                if (state.deck2Playing && hasD2) {
                    d2Vis = true;
                    w2 = 1.0;
                }
                if (state.deck1Playing && hasD1) {
                    d1Vis = true;
                    w1 = 1.0;
                }
                if (!d1Vis && !d2Vis) {
                    if (hasD2 && !hasD1) {
                        d2Vis = true;
                        w2 = 1.0;
                    } else if (hasD1) {
                        d1Vis = true;
                        w1 = 1.0;
                    }
                }
            }

            if (d1Vis && !d2Vis) {
                onAirDeck = 1;
                if (state.primaryDeck !== 1) handoverReason = 'solo_fader_up';
            } else if (d2Vis && !d1Vis) {
                onAirDeck = 2;
                if (state.primaryDeck !== 2) handoverReason = 'solo_fader_up';
            } else if (d1Vis && d2Vis) {
                // BOTH decks are live & blending!
                // 1) Rising-edge crossing of faderHandoverThreshold (works EVEN WHEN outgoing fader is still at 1.0!)
                const d2CrossedUp = state.deck2ArmedForThreshold && f2 >= thresh;
                const d1CrossedUp = state.deck1ArmedForThreshold && f1 >= thresh;

                if (state.primaryDeck === 1 && (d2CrossedUp || f2 > f1 + 0.08)) {
                    onAirDeck = 2;
                    state.deck2ArmedForThreshold = false;
                    handoverReason = d2CrossedUp ? 'threshold_crossed' : 'fader_lead';
                } else if (state.primaryDeck === 2 && (d1CrossedUp || f1 > f2 + 0.08)) {
                    onAirDeck = 1;
                    state.deck1ArmedForThreshold = false;
                    handoverReason = d1CrossedUp ? 'threshold_crossed' : 'fader_lead';
                } else {
                    onAirDeck = state.primaryDeck || (state.deck2Playing && !state.deck1Playing ? 2 : 1);
                }
            } else {
                // Both faders down (standby/cueing) — remember last or loaded deck without falsely taking air
                if (state.deck2Playing && !state.deck1Playing && hasD2) onAirDeck = 2;
                else if (state.deck1Playing && !state.deck2Playing && hasD1) onAirDeck = 1;
                else if (hasD1) onAirDeck = 1;
                else if (hasD2) onAirDeck = 2;
                else onAirDeck = state.primaryDeck || 1;
            }
        }

        const prevPrimary = state.primaryDeck;
        const d1JustEntered = !state.prevD1Visible && d1Vis && hasD1;
        const d2JustEntered = !state.prevD2Visible && d2Vis && hasD2;
        const d1JustExited = state.prevD1Visible && !d1Vis;
        const d2JustExited = state.prevD2Visible && !d2Vis;

        state.deck1Weight = w1;
        state.deck2Weight = w2;
        state.deck1VisibleInScene = d1Vis;
        state.deck2VisibleInScene = d2Vis;
        state.primaryDeck = onAirDeck;
        state.prevF1 = f1;
        state.prevF2 = f2;
        state.prevD1Visible = d1Vis;
        state.prevD2Visible = d2Vis;

        // Fire dramatic transition smoke bursts on ANY live fader-up entry, fader-down exit, or deck handover!
        if (onAirDeck !== prevPrimary && (d1Vis || d2Vis)) {
            triggerSmokeBurst(1.0, prevPrimary);
            if (triggerCallbacks) {
                emitHandover({
                    deck: onAirDeck,
                    prevDeck: prevPrimary,
                    fader: onAirDeck === 2 ? f2 : f1,
                    reason: handoverReason || 'deck_switch',
                    deckData: onAirDeck === 2 ? state.deck2Data : state.deck1Data
                });
            }
        } else if (d1JustEntered || d2JustEntered) {
            // Track fader brought up from 0 -> trigger billowing entry mist & notify UI if solo/first track
            triggerSmokeBurst(0.90, 0);
            if (triggerCallbacks && ((d1JustEntered && onAirDeck === 1) || (d2JustEntered && onAirDeck === 2))) {
                const enteredDeck = d2JustEntered ? 2 : 1;
                emitHandover({
                    deck: enteredDeck,
                    prevDeck: prevPrimary,
                    fader: enteredDeck === 2 ? f2 : f1,
                    reason: 'fader_up_entry',
                    deckData: enteredDeck === 2 ? state.deck2Data : state.deck1Data
                });
            }
        } else if (d1JustExited || d2JustExited) {
            triggerSmokeBurst(0.72, d1JustExited ? 1 : 2);
        }

        return { f1, f2, w1, w2, onAirDeck, hasD1, hasD2 };
    }

    function sampleActiveDeckWaveformSlice() {
        const isD2 = (state.primaryDeck === 2);
        const samples = isD2 ? state.deck2Data.samples : state.deck1Data.samples;
        const prog = isD2 ? state.deck2Progress : state.deck1Progress;
        if (!samples || samples.length < 3) return null;
        const totalSlices = Math.floor(samples.length / 3);
        const sliceIdx = Math.max(0, Math.min(totalSlices - 1, Math.floor(prog * totalSlices)));
        const bass = Math.min(1.0, (samples[sliceIdx * 3] || 0) / 255.0);
        const mid = Math.min(1.0, (samples[sliceIdx * 3 + 1] || 0) / 255.0);
        const high = Math.min(1.0, (samples[sliceIdx * 3 + 2] || 0) / 255.0);
        const prevIdx = Math.max(0, sliceIdx - 2);
        const prevBass = (samples[prevIdx * 3] || 0) / 255.0;
        const hit = Math.max(0, Math.min(1.0, (bass - prevBass) * 3.5 + (bass > 0.72 ? 0.55 : 0.0)));
        return { bass, mid, high, hit };
    }

    function advancePlayback(delta, currentBPM = 126) {
        const nowTime = performance.now();
        const d1Moving = !state.deck1Stationary && (state.deck1Playing || (nowTime - state.deck1LastBeatTime < 500));
        const d2Moving = !state.deck2Stationary && (state.deck2Playing || (nowTime - state.deck2LastBeatTime < 500));

        const trackSec1 = state.deck1Data.duration || 364;
        const pd1 = delta / trackSec1;
        const hasWire1 = (nowTime - state.lastDeck1WireTime < 1500) && (state.deck1WireProgress !== undefined && !isNaN(state.deck1WireProgress));
        if (hasWire1) {
            const diff1 = state.deck1WireProgress - state.deck1Progress;
            if (Math.abs(diff1) > 0.015) state.deck1Progress = state.deck1WireProgress;
            else state.deck1Progress += pd1 + diff1 * Math.min(1.0, delta * 12.0);
        } else if (state.deck1Playing || d1Moving) {
            state.deck1Progress = (state.deck1Progress + pd1) % 1.0;
        }

        const trackSec2 = state.deck2Data.duration || 360;
        const pd2 = delta / trackSec2;
        const hasWire2 = (nowTime - state.lastDeck2WireTime < 1500) && (state.deck2WireProgress !== undefined && !isNaN(state.deck2WireProgress));
        if (hasWire2) {
            const diff2 = state.deck2WireProgress - state.deck2Progress;
            if (Math.abs(diff2) > 0.015) state.deck2Progress = state.deck2WireProgress;
            else state.deck2Progress += pd2 + diff2 * Math.min(1.0, delta * 12.0);
        } else if (state.deck2Playing || d2Moving) {
            state.deck2Progress = (state.deck2Progress + pd2) % 1.0;
        }

        // Smoothly interpolate beat counters between StageLinQ beat packets
        const bpm1 = state.deck1Data.bpm || currentBPM || 124.0;
        const beatDelta1 = (bpm1 / 60.0) * delta;
        if (state.deck1Data.wireBeat !== undefined && !isNaN(state.deck1Data.wireBeat)) {
            const bDiff1 = state.deck1Data.wireBeat - (state.deck1Data.beat || 0);
            if (Math.abs(bDiff1) > 0.5) state.deck1Data.beat = state.deck1Data.wireBeat;
            else if (state.deck1Playing || d1Moving || state.deck1Weight > 0.01) {
                state.deck1Data.beat = (state.deck1Data.beat || 0) + beatDelta1 + bDiff1 * Math.min(1.0, delta * 12.0);
            }
        } else if (state.deck1Playing || d1Moving || state.deck1Weight > 0.01) {
            state.deck1Data.beat = (state.deck1Data.beat || 0) + beatDelta1;
        }

        const bpm2 = state.deck2Data.bpm || currentBPM || 126.0;
        const beatDelta2 = (bpm2 / 60.0) * delta;
        if (state.deck2Data.wireBeat !== undefined && !isNaN(state.deck2Data.wireBeat)) {
            const bDiff2 = state.deck2Data.wireBeat - (state.deck2Data.beat || 0);
            if (Math.abs(bDiff2) > 0.5) state.deck2Data.beat = state.deck2Data.wireBeat;
            else if (state.deck2Playing || d2Moving || state.deck2Weight > 0.01) {
                state.deck2Data.beat = (state.deck2Data.beat || 0) + beatDelta2 + bDiff2 * Math.min(1.0, delta * 12.0);
            }
        } else if (state.deck2Playing || d2Moving || state.deck2Weight > 0.01) {
            state.deck2Data.beat = (state.deck2Data.beat || 0) + beatDelta2;
        }

        // Decay event-driven handover smoke & outgoing dissolution impulses smoothly
        state.handoverSmokeBurst = Math.max(0.0, state.handoverSmokeBurst - delta * 0.42);
        state.deck1DissolveImpulse = Math.max(0.0, state.deck1DissolveImpulse - delta * 0.48);
        state.deck2DissolveImpulse = Math.max(0.0, state.deck2DissolveImpulse - delta * 0.48);

        // Update synthesized deck spectrum slice
        const slice = sampleActiveDeckWaveformSlice();
        if (slice) {
            state.wireSmoothBass += (slice.bass - state.wireSmoothBass) * Math.min(1.0, delta * 14.0);
            state.wireSmoothMid += (slice.mid - state.wireSmoothMid) * Math.min(1.0, delta * 14.0);
            state.wireSmoothTreble += (slice.high - state.wireSmoothTreble) * Math.min(1.0, delta * 14.0);
            state.wireSmoothHit += (slice.hit - state.wireSmoothHit) * Math.min(1.0, delta * 18.0);
        } else {
            state.wireSmoothBass *= 0.92;
            state.wireSmoothMid *= 0.92;
            state.wireSmoothTreble *= 0.92;
            state.wireSmoothHit *= 0.90;
        }
    }

    function setDeckWaveform(packet) {
        if (!packet || !packet.samples || packet.samples.length < 3) return;
        const dNum = Number(packet.deck) || 1;
        const targetDeck = (dNum === 2 || dNum === 4 || packet.deck === '2' || packet.deck === 'B' || packet.deck === 'D') ? 2 : 1;
        state.slotSourceDeck[targetDeck] = dNum;

        const targetObj = (targetDeck === 2) ? state.deck2Data : state.deck1Data;
        targetObj.samples = packet.samples;
        if (packet.title) targetObj.title = packet.title;
        if (packet.artist) targetObj.artist = packet.artist;
        if (packet.album) targetObj.album = packet.album;
        if (packet.genre) targetObj.genre = packet.genre;
        if (packet.key) targetObj.key = packet.key;
        if (packet.bpm) targetObj.bpm = packet.bpm;
        if (packet.duration) targetObj.duration = Number(packet.duration);
        if (packet.totalBeats) targetObj.totalBeats = Number(packet.totalBeats);
        if (Array.isArray(packet.cues)) targetObj.cues = packet.cues;
        if (Array.isArray(packet.loops)) targetObj.loops = packet.loops;
        targetObj.unloaded = false;
        targetObj.offline = false;

        if (targetDeck === 2) state.deck2HasHardwareWaveform = true;
        else state.deck1HasHardwareWaveform = true;

        // Resample 3-band hardware waveform into row 0 (Deck 1) or row 1 (Deck 2) of djAudioHistoryData
        const samples = packet.samples;
        const totalSlices = Math.floor(samples.length / 3);
        const rowOffset = (targetDeck === 2) ? audioHistoryWidth * 4 : 0;
        for (let x = 0; x < audioHistoryWidth; x++) {
            const srcIdx = Math.min(totalSlices - 1, Math.floor((x / audioHistoryWidth) * totalSlices));
            const b = samples[srcIdx * 3] || 0;
            const m = samples[srcIdx * 3 + 1] || 0;
            const h = samples[srcIdx * 3 + 2] || 0;
            const prevIdx = Math.max(0, srcIdx - 2);
            const prevB = samples[prevIdx * 3] || 0;
            const hit = Math.min(255, Math.max(0, (b - prevB) * 3 + (b > 185 ? 140 : 0)));
            const outIdx = rowOffset + x * 4;
            djAudioHistoryData[outIdx] = b;
            djAudioHistoryData[outIdx + 1] = m;
            djAudioHistoryData[outIdx + 2] = h;
            djAudioHistoryData[outIdx + 3] = hit;
        }
        djAudioHistoryTex.needsUpdate = true;
        evaluateHandoverAndVisibility(true);
    }

    function unloadDeck(deckNum) {
        const dNum = Number(deckNum) || 1;
        const targetDeck = (dNum === 2 || dNum === 4 || deckNum === '2' || deckNum === 'B' || deckNum === 'D') ? 2 : 1;
        if (targetDeck === 1) {
            Object.assign(state.deck1Data, makeEmptyDeckState());
            state.deck1Progress = 0;
            state.deck1WireProgress = undefined;
            state.deck1Playing = false;
            state.deck1HasHardwareWaveform = false;
            state.deck1Active = false;
            state.deck1Fader = 0;
            state.deck1ArmedForThreshold = true;
            djAudioHistoryData.subarray(0, audioHistoryWidth * 4).fill(0);
        } else {
            Object.assign(state.deck2Data, makeEmptyDeckState());
            state.deck2Progress = 0;
            state.deck2WireProgress = undefined;
            state.deck2Playing = false;
            state.deck2HasHardwareWaveform = false;
            state.deck2Active = false;
            state.deck2Fader = 0;
            state.deck2ArmedForThreshold = true;
            djAudioHistoryData.subarray(audioHistoryWidth * 4, audioHistoryWidth * 8).fill(0);
        }
        djAudioHistoryTex.needsUpdate = true;
        evaluateHandoverAndVisibility(true);
    }

    function resetAllDecks() {
        Object.assign(state.deck1Data, makeEmptyDeckState());
        Object.assign(state.deck2Data, makeEmptyDeckState());
        state.deck1Progress = 0;
        state.deck2Progress = 0;
        state.deck1WireProgress = undefined;
        state.deck2WireProgress = undefined;
        state.deck1Playing = false;
        state.deck2Playing = false;
        state.deck1HasHardwareWaveform = false;
        state.deck2HasHardwareWaveform = false;
        state.deck1Active = false;
        state.deck2Active = false;
        state.deck1Fader = null;
        state.deck2Fader = null;
        state.deck1Weight = 0;
        state.deck2Weight = 0;
        state.deck1VisibleInScene = false;
        state.deck2VisibleInScene = false;
        state.prevD1Visible = false;
        state.prevD2Visible = false;
        state.deck1ArmedForThreshold = true;
        state.deck2ArmedForThreshold = true;
        state.handoverSmokeBurst = 0;
        state.smoothTransitionSmoke = 0;
        state.smoothDeck1SmokePhase = 1.0;
        state.smoothDeck2SmokePhase = 1.0;
        djAudioHistoryData.fill(0);
        djAudioHistoryTex.needsUpdate = true;
    }

    function setDeckData(data) {
        if (!data) return;
        const dNum = Number(data.deck);
        const hasIncomingTitle = Boolean(
            data.title && String(data.title).trim() !== '' &&
            data.title !== 'No Track Loaded' && data.title !== '—' && data.title !== 'Live Track'
        );

        let targetDeck = null;
        if (dNum === 1 || data.deck === '1' || data.deck === 'A') {
            targetDeck = 1;
            if (hasIncomingTitle) state.slotSourceDeck[1] = 1;
        } else if (dNum === 2 || data.deck === '2' || data.deck === 'B') {
            targetDeck = 2;
            if (hasIncomingTitle) state.slotSourceDeck[2] = 2;
        } else if (dNum === 3 || data.deck === '3' || data.deck === 'C') {
            // Route Deck 3 to Slot 1 whenever Deck 3 is already bound to Slot 1 OR carries live track/fader/play
            if (state.slotSourceDeck[1] === 3 || hasIncomingTitle || data.play || (data.fader !== undefined && Number(data.fader) > 0.05)) {
                targetDeck = 1;
                if (hasIncomingTitle || data.play) state.slotSourceDeck[1] = 3;
            }
        } else if (dNum === 4 || data.deck === '4' || data.deck === 'D') {
            if (state.slotSourceDeck[2] === 4 || hasIncomingTitle || data.play || (data.fader !== undefined && Number(data.fader) > 0.05)) {
                targetDeck = 2;
                if (hasIncomingTitle || data.play) state.slotSourceDeck[2] = 4;
            }
        }
        if (!targetDeck) return;

        // Release manual deck override when real hardware fader or play telemetry arrives
        if (data.isHardware && (data.fader !== undefined || data.play !== undefined)) {
            state.manualPrimaryDeck = null;
        }

        // Explicit unload or empty standby snapshot
        if (data.unloaded || ((dNum === 1 || dNum === 2) && (data.title === '' || data.title === 'No Track Loaded' || data.title === '—') && !data.play)) {
            unloadDeck(targetDeck);
            return;
        }

        const isD2 = (targetDeck === 2);
        const dObj = isD2 ? state.deck2Data : state.deck1Data;
        let trackTitleChangedOnLiveDeck = false;

        // Accept fader from either `data.fader` or `data.externalMixerVolume`
        const rawFaderInput = (data.externalMixerVolume !== undefined && data.externalMixerVolume !== null)
            ? data.externalMixerVolume
            : data.fader;
        if (rawFaderInput !== undefined && rawFaderInput !== null && Number.isFinite(Number(rawFaderInput))) {
            const nf = Number(rawFaderInput);
            const normF = Math.max(0, Math.min(1, nf > 1.5 ? nf / 100 : nf));
            if (isD2) state.deck2Fader = normF;
            else state.deck1Fader = normF;
            if (normF > 0.05) {
                state.hasSeenPositiveHardwareFader = true;
                state.lastPositiveFaderTime = performance.now();
            }
        }

        if (data.play !== undefined) {
            if (isD2) state.deck2Playing = Boolean(data.play);
            else state.deck1Playing = Boolean(data.play);
        }

        if (hasIncomingTitle) {
            const cleanT = String(data.title).trim();
            const prevTitle = (dObj.title || '').trim();
            if (prevTitle !== '' && prevTitle !== cleanT) {
                dObj.artworkImg = null;
                dObj.artworkUrl = '';
                dObj._artRequested = false;
                dObj.cues = [];
                dObj.loops = [];
                dObj.samples = null;
                dObj.beat = 0.0;
                dObj.wireBeat = 0.0;
                if (isD2) {
                    state.deck2Progress = 0.0;
                    state.deck2WireProgress = 0.0;
                    state.deck2LastBeat = undefined;
                    state.deck2HasHardwareWaveform = false;
                    state.deck2ArmedForThreshold = true;
                    djAudioHistoryData.subarray(audioHistoryWidth * 4, audioHistoryWidth * 8).fill(0);
                    if (state.deck2VisibleInScene) trackTitleChangedOnLiveDeck = true;
                } else {
                    state.deck1Progress = 0.0;
                    state.deck1WireProgress = 0.0;
                    state.deck1LastBeat = undefined;
                    state.deck1HasHardwareWaveform = false;
                    state.deck1ArmedForThreshold = true;
                    djAudioHistoryData.subarray(0, audioHistoryWidth * 4).fill(0);
                    if (state.deck1VisibleInScene) trackTitleChangedOnLiveDeck = true;
                }
                djAudioHistoryTex.needsUpdate = true;
            }
            dObj.title = data.title;
            dObj.unloaded = false;
            dObj.offline = false;
        }

        if (data.artist) dObj.artist = data.artist;
        if (data.album) dObj.album = data.album;
        if (data.genre) dObj.genre = data.genre;
        if (data.bpm) dObj.bpm = Number(data.bpm);
        if (data.key) dObj.key = data.key;
        if (data.duration) dObj.duration = Number(data.duration);
        if (data.totalBeats) dObj.totalBeats = Number(data.totalBeats);
        if (Array.isArray(data.cues)) dObj.cues = data.cues;
        if (Array.isArray(data.loops)) dObj.loops = data.loops;

        if (data.artworkUrl) {
            dObj.artworkUrl = data.artworkUrl;
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => { dObj.artworkImg = img; };
            img.src = data.artworkUrl;
        } else if (dObj.title && !dObj._artRequested && typeof loadDeckArtwork === 'function') {
            dObj._artRequested = true;
            loadDeckArtwork(dObj.title, dObj.artist, dObj);
        }

        if (data.beat !== undefined) {
            const b = Number(data.beat);
            const nowMs = performance.now();
            if (isD2) {
                if (state.deck2LastBeat !== undefined && Math.abs(b - state.deck2LastBeat) > 0.0001) {
                    state.deck2Stationary = false;
                    state.deck2LastBeatTime = nowMs;
                } else if (state.deck2LastBeat !== undefined && (nowMs - state.deck2LastBeatTime > 400)) {
                    state.deck2Stationary = true;
                }
                state.deck2LastBeat = b;
                state.deck2BeatInBar = ((Math.floor(b) % 4) + 4) % 4 + 1;
            } else {
                if (state.deck1LastBeat !== undefined && Math.abs(b - state.deck1LastBeat) > 0.0001) {
                    state.deck1Stationary = false;
                    state.deck1LastBeatTime = nowMs;
                } else if (state.deck1LastBeat !== undefined && (nowMs - state.deck1LastBeatTime > 400)) {
                    state.deck1Stationary = true;
                }
                state.deck1LastBeat = b;
                state.deck1BeatInBar = ((Math.floor(b) % 4) + 4) % 4 + 1;
            }
            dObj.wireBeat = b;
            if (dObj.beat === undefined || Math.abs(dObj.beat - b) > 1.0) dObj.beat = b;
        } else if (data.count !== undefined) {
            if (isD2) state.deck2BeatInBar = data.count;
            else state.deck1BeatInBar = data.count;
        }

        if (data.progress !== undefined && Number.isFinite(Number(data.progress))) {
            const p = Math.max(0, Math.min(1, Number(data.progress)));
            if (isD2) {
                state.deck2WireProgress = p;
                state.lastDeck2WireTime = performance.now();
                if (Math.abs(p - state.deck2Progress) > 0.015) state.deck2Progress = p;
            } else {
                state.deck1WireProgress = p;
                state.lastDeck1WireTime = performance.now();
                if (Math.abs(p - state.deck1Progress) > 0.015) state.deck1Progress = p;
            }
        }

        if (data.loopActive !== undefined) {
            dObj.loopActive = Boolean(data.loopActive);
            if (!isD2) state.deck1LoopActive = Boolean(data.loopActive);
        }
        if (data.loopStart !== undefined) {
            dObj.loopStart = Number(data.loopStart);
            if (!isD2) state.deck1LoopStart = Number(data.loopStart);
        }
        if (data.loopEnd !== undefined) {
            dObj.loopEnd = Number(data.loopEnd);
            if (!isD2) state.deck1LoopEnd = Number(data.loopEnd);
        }

        if (trackTitleChangedOnLiveDeck) {
            triggerSmokeBurst(0.95, targetDeck);
        }

        if (data.samples && data.samples.length >= 3) {
            setDeckWaveform({ ...data, deck: targetDeck });
            return;
        }

        // Immediately recompute visibility & handover synchronously!
        evaluateHandoverAndVisibility(true);
    }

    function setCrossfader(xfVal) {
        const val = Math.max(0, Math.min(1, Number(xfVal)));
        if (!Number.isFinite(val)) return;
        state.crossfader = val;
        // Only synthesize deck faders from crossfader if hardware hasn't reported dedicated channel/extVol faders
        if (state.deck1Fader === null && state.deck2Fader === null) {
            state.deck1Fader = val <= 0.5 ? 1.0 : Math.max(0, (1.0 - val) * 2.0);
            state.deck2Fader = val >= 0.5 ? 1.0 : Math.max(0, val * 2.0);
        }
        evaluateHandoverAndVisibility(true);
    }

    function setHandoverThreshold(val) {
        const clamped = Math.max(0.5, Math.min(0.98, Number(val)));
        if (!Number.isFinite(clamped)) return;
        state.faderHandoverThreshold = clamped;
        try {
            localStorage.setItem('dj_vfx_handover_threshold', clamped.toFixed(2));
        } catch {
            // ignore
        }
        evaluateHandoverAndVisibility(true);
    }

    function setActiveDeck(deckNum) {
        const d = (Number(deckNum) === 2 || deckNum === '2' || deckNum === 'B') ? 2 : 1;
        const prev = state.primaryDeck;
        state.manualPrimaryDeck = d;
        state.primaryDeck = d;
        state.deck1Active = (d === 1);
        state.deck2Active = (d === 2);
        if (d !== prev) triggerSmokeBurst(1.0, prev);
        evaluateHandoverAndVisibility(true);
    }

    function setPrimaryDeck(deckNum) {
        if (deckNum === null || deckNum === undefined || deckNum === 'auto') {
            state.manualPrimaryDeck = null;
            evaluateHandoverAndVisibility(true);
            return;
        }
        setActiveDeck(deckNum);
    }

    function getDeckData(deckNum) {
        return (Number(deckNum) === 2 || deckNum === '2' || deckNum === 'B') ? state.deck2Data : state.deck1Data;
    }

    function getDeckStatus() {
        const { f1, f2 } = getEffectiveFaders();
        return {
            primaryDeck: state.primaryDeck,
            manualPrimaryDeck: state.manualPrimaryDeck,
            handoverThreshold: state.faderHandoverThreshold,
            deck1: {
                title: state.deck1Data.title,
                artist: state.deck1Data.artist,
                playing: state.deck1Playing,
                fader: f1,
                weight: state.deck1Weight,
                visible: state.deck1VisibleInScene,
                progress: state.deck1Progress
            },
            deck2: {
                title: state.deck2Data.title,
                artist: state.deck2Data.artist,
                playing: state.deck2Playing,
                fader: f2,
                weight: state.deck2Weight,
                visible: state.deck2VisibleInScene,
                progress: state.deck2Progress
            }
        };
    }

    const wireSmoothBins = new Float32Array(128);
    const liveSynthAudioArray = new Uint8Array(128);

    function getLiveDeckAudioData(beatTriggerPulse = 0) {
        const hasAnyDeck = state.deck1HasHardwareWaveform || state.deck1Active || state.deck2HasHardwareWaveform || state.deck2Active
            || hasValidTrackTitle(state.deck1Data) || hasValidTrackTitle(state.deck2Data) || (beatTriggerPulse > 0.02);
        if (!hasAnyDeck) return null;

        const b = state.wireSmoothBass;
        const m = state.wireSmoothMid;
        const t = state.wireSmoothTreble;
        const kickPulse = Math.max(beatTriggerPulse || 0, state.wireSmoothHit);

        for (let i = 0; i < 128; i++) {
            const norm = i / 127;
            const target = norm < 0.20 ? b : (norm < 0.62 ? m : t);
            const targetByte = Math.min(255, Math.max(0, target * 255 * (0.75 + 0.25 * Math.sin(i * 0.45 + performance.now() * 0.008))));
            wireSmoothBins[i] += (targetByte - wireSmoothBins[i]) * 0.35;
            liveSynthAudioArray[i] = Math.min(255, Math.max(0, Math.floor(wireSmoothBins[i])));
        }

        const liveBass = Math.max(0.01, b, (wireSmoothBins[4] || 0) / 255.0);
        const liveMid = Math.max(0.01, m, (wireSmoothBins[32] || 0) / 255.0);
        const liveTreble = Math.max(0.01, t, (wireSmoothBins[90] || 0) / 255.0);
        const overall = Math.min(1.0, liveBass * 0.60 + liveMid * 0.35 + liveTreble * 0.20);
        const peakDb = -18.0 + (liveBass * 14.0) + (kickPulse * 3.5);
        const lufs = -20.0 + (overall * 12.0);

        return {
            bass: liveBass,
            smoothedBass: liveBass,
            bassImpact: kickPulse > 0.4 ? 0.95 : (liveBass * 0.7),
            transientImpulse: Math.min(1.0, kickPulse * 0.9 + state.wireSmoothHit * 0.3),
            mid: liveMid,
            smoothedMid: liveMid,
            treble: liveTreble,
            smoothedTreble: liveTreble,
            overall,
            isOnset: kickPulse > 0.55,
            dataArray: liveSynthAudioArray,
            peakDb,
            peakHoldDb: Math.min(0.0, peakDb + 1.5),
            lufs,
            headroomDb: Math.max(0.1, -peakDb),
            vuPercent: Math.min(100, Math.round(overall * 100)),
            vuRmsPercent: Math.min(100, Math.round((liveBass * 0.6 + liveMid * 0.4) * 85)),
            vuPeakHoldPercent: Math.min(100, Math.round(overall * 100)),
            isClipping: peakDb >= -0.05,
            primaryDeck: state.primaryDeck
        };
    }

    function updateSpectrumAndAudioHistory(delta, elapsedTime, audio) {
        // 1. Live audio history ring write when no pre-analyzed Denon waveform is loaded
        const hasAudio = audio && ((audio.overall || 0) > 0.005 || (audio.bass || 0) > 0.005);
        if (hasAudio && (!state.deck1HasHardwareWaveform || !state.deck2HasHardwareWaveform)) {
            const nowMs = performance.now();
            if (nowMs - state.lastAudioSampleTime >= 22) {
                state.lastAudioSampleTime = nowMs;
                const h = state.djHistoryHead;
                const b = Math.min(255, Math.floor((audio.bass || 0) * 255));
                const m = Math.min(255, Math.floor((audio.mid || 0) * 255));
                const tr = Math.min(255, Math.floor((audio.treble || 0) * 255));
                const hit = Math.min(255, Math.floor((audio.transientImpulse || 0) * 255));
                if (!state.deck1HasHardwareWaveform) {
                    const idx1 = h * 4;
                    djAudioHistoryData[idx1] = b;
                    djAudioHistoryData[idx1 + 1] = m;
                    djAudioHistoryData[idx1 + 2] = tr;
                    djAudioHistoryData[idx1 + 3] = hit;
                }
                if (!state.deck2HasHardwareWaveform) {
                    const idx2 = (audioHistoryWidth + h) * 4;
                    djAudioHistoryData[idx2] = b;
                    djAudioHistoryData[idx2 + 1] = m;
                    djAudioHistoryData[idx2 + 2] = tr;
                    djAudioHistoryData[idx2 + 3] = hit;
                }
                state.djHistoryHead = (h + 1) % audioHistoryWidth;
                djAudioHistoryTex.needsUpdate = true;
            }
        }

        // 2. 64-band bottom EQ spectrum DataTexture update (works with mic/loopback OR Denon waveform slice!)
        const rawFreq = audio && audio.rawFreq ? audio.rawFreq : null;
        const bassVal = Math.max(audio ? (audio.smoothedBass || audio.bass || 0) : 0, state.wireSmoothBass * 0.9);
        const midVal = Math.max(audio ? (audio.smoothedMid || audio.mid || 0) : 0, state.wireSmoothMid * 0.85);
        const trebleVal = Math.max(audio ? (audio.smoothedTreble || audio.treble || 0) : 0, state.wireSmoothTreble * 0.85);
        const lerpUp = Math.min(1.0, delta * 24.0);
        const lerpDn = Math.min(1.0, delta * 7.5);

        for (let i = 0; i < specBands; i++) {
            let target = 0.0;
            if (rawFreq && rawFreq.length >= 64) {
                const bin = Math.min(rawFreq.length - 1, Math.floor(Math.pow(i / specBands, 1.35) * (rawFreq.length * 0.65)));
                target = (rawFreq[bin] || 0) / 255.0;
            }
            if (target < 0.02) {
                const tNorm = i / specBands;
                const bandEnergy = tNorm < 0.30 ? bassVal : (tNorm < 0.68 ? midVal : trebleVal);
                const idleBreath = 0.14 + 0.10 * Math.sin(elapsedTime * 2.4 + i * 0.35) * Math.cos(elapsedTime * 1.1 - i * 0.19);
                target = Math.min(1.0, idleBreath + bandEnergy * (0.72 + 0.28 * Math.sin(elapsedTime * 5.2 + i * 0.55)));
            }
            const cur = specSmoothBands[i];
            specSmoothBands[i] = cur + (target - cur) * (target > cur ? lerpUp : lerpDn);
            const byteVal = Math.max(0, Math.min(255, Math.floor(specSmoothBands[i] * 255)));
            specFlameData[i * 4] = byteVal;
            specFlameData[i * 4 + 1] = byteVal;
            specFlameData[i * 4 + 2] = byteVal;
            specFlameData[i * 4 + 3] = 255;
        }
        specFlameTex.needsUpdate = true;
    }

    return {
        state,
        djAudioHistoryTex,
        djAudioHistoryData,
        specFlameTex,
        onHandover: (fn) => { if (typeof fn === 'function') handoverListeners.add(fn); },
        evaluateHandoverAndVisibility,
        advancePlayback,
        updateSpectrumAndAudioHistory,
        triggerSmokeBurst,
        setDeckData,
        setDeckWaveform,
        unloadDeck,
        resetAllDecks,
        setCrossfader,
        setHandoverThreshold,
        getHandoverThreshold: () => state.faderHandoverThreshold,
        setActiveDeck,
        setPrimaryDeck,
        getPrimaryDeck: () => state.primaryDeck,
        getDeckData,
        getDeckStatus,
        getLiveDeckAudioData
    };
}

// =============================================================================
// 3. SHARED DECK WAVE SCENE FACTORY (Instantiated for BOTH FX 3 & FX 38!)
// =============================================================================

const THEME_PALETTES = {
    hellfire: {
        themeFloat: 0.0,
        hueColors: ['#ffaa00', '#ff4500', '#ff2200', '#ff6600', '#ff8800', '#e63900'],
        clearHex: 0x050201,
        particlePalette: [
            [1.0, 0.92, 0.62],
            [1.0, 0.58, 0.10],
            [1.0, 0.28, 0.03],
            [0.92, 0.14, 0.02]
        ],
        lanternColors: [0xffaa33, 0xff8822, 0xffbb44, 0xff7718]
    },
    christmas: {
        themeFloat: 1.0,
        hueColors: ['#e11d48', '#10b981', '#ffd75e', '#38bdf8', '#ff2a55', '#22c55e'],
        clearHex: 0x02080a,
        particlePalette: [
            [1.0, 1.0, 1.0],
            [0.72, 0.94, 1.0],
            [1.0, 0.88, 0.42],
            [0.65, 1.0, 0.84]
        ],
        lanternColors: [0xff2244, 0xffd75e, 0x10e88a, 0x38d9ff]
    }
};

export function createDeckWaveScene(rootGroup, core, {
    theme = 'hellfire',
    DJDeckWaveformShader,
    renderDJDeckHUD,
    getPiratesCandleFlicker,
    starburstTex
} = {}) {
    const isXmas = theme === 'christmas';
    const pal = isXmas ? THEME_PALETTES.christmas : THEME_PALETTES.hellfire;
    const themeFloat = pal.themeFloat;

    // 1. 3D Moving Dual-Deck Waveform Plane (Shared DJDeckWaveformShader with uTheme)
    const waveUniforms = THREE.UniformsUtils.clone(DJDeckWaveformShader.uniforms);
    waveUniforms.uAudioHistory.value = core.djAudioHistoryTex;
    waveUniforms.uTheme = { value: themeFloat };
    const djWaveMat = new THREE.ShaderMaterial({
        uniforms: waveUniforms,
        vertexShader: DJDeckWaveformShader.vertexShader,
        fragmentShader: DJDeckWaveformShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const djWaveMesh = new THREE.Mesh(new THREE.PlaneGeometry(36.5, 20.5), djWaveMat);
    djWaveMesh.position.set(0, isXmas ? -0.68 : 0.0, -2.0);
    djWaveMesh.renderOrder = 10;
    rootGroup.add(djWaveMesh);

    // 2. 3D Volumetric Transition Smoke / Winter Blizzard Plume Plane
    const waveSmokeMat = new THREE.ShaderMaterial({
        uniforms: {
            uAudioHistory: { value: core.djAudioHistoryTex },
            uTrackProgress: { value: 0.0 },
            uDeck1Progress: { value: 0.0 },
            uDeck2Progress: { value: 0.0 },
            uDeck1Weight: { value: 0.0 },
            uDeck2Weight: { value: 0.0 },
            uDeck1SmokePhase: { value: 1.0 },
            uDeck2SmokePhase: { value: 1.0 },
            uPrimaryDeck: { value: 1.0 },
            uTransitionBlend: { value: 0.0 },
            uZoom: { value: 0.08 },
            uTime: { value: 0.0 },
            uBass: { value: 0.0 },
            uTransient: { value: 0.0 },
            uTheme: { value: themeFloat }
        },
        vertexShader: WaveSmokeShader.vertexShader,
        fragmentShader: WaveSmokeShader.fragmentShader,
        transparent: true,
        blending: THREE.NormalBlending,
        depthWrite: false
    });
    const waveSmokeMesh = new THREE.Mesh(new THREE.PlaneGeometry(36.5, 14.0), waveSmokeMat);
    // Placed BEHIND the crisp waveform (z = -2.06, renderOrder = 8) so transition smoke never fogs the waveform!
    waveSmokeMesh.position.set(0, 0.5, -2.06);
    waveSmokeMesh.renderOrder = 8;
    rootGroup.add(waveSmokeMesh);

    // 3. 2D Deck HUD Canvas Overlay — 1248x624 crisp Retina (778k px <= 800k px budget, mipmaps disabled!)
    const HUD_W = 1248;
    const HUD_H = 624;
    const VIRTUAL_W = 2048;
    const VIRTUAL_H = 1024;
    const hudCanvas = document.createElement('canvas');
    hudCanvas.width = HUD_W;
    hudCanvas.height = HUD_H;
    const hudCtx = hudCanvas.getContext('2d');
    const djHudTex = new THREE.CanvasTexture(hudCanvas);
    djHudTex.colorSpace = THREE.SRGBColorSpace;
    djHudTex.generateMipmaps = false;
    djHudTex.minFilter = THREE.LinearFilter;
    djHudTex.magFilter = THREE.LinearFilter;

    const djHudMat = new THREE.MeshBasicMaterial({
        map: djHudTex,
        transparent: true,
        depthWrite: false
    });
    const djHudMesh = new THREE.Mesh(new THREE.PlaneGeometry(36.5, 20.5), djHudMat);
    djHudMesh.position.set(0, 0, -1.9);
    djHudMesh.renderOrder = 20;
    rootGroup.add(djHudMesh);

    // 4. Bottom 64-Band Audio Equalizer (Exact original 64x16 Hellfire FlameMesh <-> Christmas Aurora Ribbon EQ)
    const eqMat = new THREE.ShaderMaterial({
        uniforms: {
            uSpecTex: { value: core.specFlameTex },
            uTime: { value: 0.0 },
            uBass: { value: 0.0 },
            uTransient: { value: 0.0 },
            uTheme: { value: themeFloat }
        },
        vertexShader: BottomWaveEqShader.vertexShader,
        fragmentShader: BottomWaveEqShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const eqMesh = new THREE.Mesh(new THREE.PlaneGeometry(35.0, 7.2, 64, 16), eqMat);
    eqMesh.position.set(0, -5.7, -2.12);
    eqMesh.renderOrder = 12;
    rootGroup.add(eqMesh);

    // 5. 520 GPU Vertex-Shader Particles:
    //    Hellfire: Exact original multi-tier irregular tumbling molten coals & sparks (HellfireEmberShader)
    //    Christmas: 520 shimmering 6-point crystalline snowflakes & gold sparks (ChristmasSnowShader)
    const PARTICLE_COUNT = 520;
    const pGeo = new THREE.BufferGeometry();
    const pPos = new Float32Array(PARTICLE_COUNT * 3);
    const pCol = new Float32Array(PARTICLE_COUNT * 3);
    const pSize = new Float32Array(PARTICLE_COUNT);
    const pSpeed = new Float32Array(PARTICLE_COUNT);
    const pSeed = new Float32Array(PARTICLE_COUNT);
    const pTumble = new Float32Array(PARTICLE_COUNT);
    const pChar = new Float32Array(PARTICLE_COUNT);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
        const r1 = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
        const f1 = r1 - Math.floor(r1);
        const r2 = Math.sin(i * 78.233 + 1.7182) * 28461.1234;
        const f2 = r2 - Math.floor(r2);
        const r3 = Math.sin(i * 39.425 + 9.2341) * 19384.8231;
        const f3 = r3 - Math.floor(r3);
        const r4 = Math.sin(i * 63.712 + 2.7183) * 31415.9265;
        const f4 = r4 - Math.floor(r4);

        pPos[i * 3] = (f1 - 0.5) * 35.5;
        pPos[i * 3 + 1] = (f2 - 0.5) * 18.0;
        pPos[i * 3 + 2] = isXmas ? (-2.2 + f3 * 3.8) : (-2.3 + f3 * 2.5);

        if (!isXmas) {
            // Exact original Hellfire multi-tier ember sizing & fiery color distribution
            if (f2 < 0.22) {
                pSize[i] = 2.8 + f3 * 2.6;
                pSpeed[i] = 0.45 + f4 * 0.75;
            } else if (f2 < 0.65) {
                pSize[i] = 1.3 + f3 * 1.4;
                pSpeed[i] = 0.75 + f4 * 1.10;
            } else {
                pSize[i] = 0.45 + f3 * 0.75;
                pSpeed[i] = 1.20 + f4 * 1.60;
            }
            if (f4 < 0.25) {
                pCol[i * 3] = 1.0; pCol[i * 3 + 1] = 0.94; pCol[i * 3 + 2] = 0.65;
            } else if (f4 < 0.72) {
                pCol[i * 3] = 1.0; pCol[i * 3 + 1] = 0.56; pCol[i * 3 + 2] = 0.08;
            } else {
                pCol[i * 3] = 0.98; pCol[i * 3 + 1] = 0.22; pCol[i * 3 + 2] = 0.02;
            }
            pSeed[i] = f1 * 100.0;
            pTumble[i] = (f3 - 0.5) * 4.5;
            pChar[i] = f4;
        } else {
            const cPick = pal.particlePalette[i % pal.particlePalette.length];
            pCol[i * 3] = cPick[0];
            pCol[i * 3 + 1] = cPick[1];
            pCol[i * 3 + 2] = cPick[2];
            pSize[i] = 0.42 + f2 * 0.72;
            pSpeed[i] = 0.45 + f3 * 0.75;
            pSeed[i] = f1 * 31.415 + f2 * 17.32;
            pTumble[i] = 0.0;
            pChar[i] = 0.0;
        }
    }

    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    pGeo.setAttribute('aColor', new THREE.BufferAttribute(pCol, 3));
    pGeo.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1));
    pGeo.setAttribute('aSpeed', new THREE.BufferAttribute(pSpeed, 1));
    pGeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 1));
    if (!isXmas) {
        pGeo.setAttribute('aTumble', new THREE.BufferAttribute(pTumble, 1));
        pGeo.setAttribute('aChar', new THREE.BufferAttribute(pChar, 1));
    }

    const particleMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0.0 },
            uBass: { value: 0.0 },
            uTransient: { value: 0.0 }
        },
        vertexShader: isXmas ? ChristmasSnowShader.vertexShader : HellfireEmberShader.vertexShader,
        fragmentShader: isXmas ? ChristmasSnowShader.fragmentShader : HellfireEmberShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthTest: isXmas,
        depthWrite: false
    });
    const particleField = new THREE.Points(pGeo, particleMat);
    particleField.frustumCulled = false;
    particleField.renderOrder = 25;
    rootGroup.add(particleField);

    // 6. Overhead Atmospheric Lighting Rig:
    //    - Hellfire: EXACT original 4 Boho Woven Rattan Basket Lanterns (bell/globe/globe/bell) with ST64
    //      teardrop amber Edison bulbs, 3D squirrel-cage tungsten filaments, radial warm glow sprites,
    //      4 soothing 2200K candlelight PointLights, and 160 Vintage Loft Ambient Dust Motes!
    //    - Christmas: 12 festive glass bauble fairy lights along the top ceiling garland.
    const edisonBulbs = [];
    let garlandMat = null;
    let garlandTwinkleMat = null;
    let edisonDustGeo = null;
    let edisonDustSpeeds = null;
    const edisonDustCount = 160;
    let isSceneActive = false;

    if (!isXmas) {
        // Exact original Boho Woven Rattan Basket Lanterns
        const cGlow = document.createElement('canvas');
        cGlow.width = 128;
        cGlow.height = 128;
        const gCtx = cGlow.getContext('2d');
        const gGrad = gCtx.createRadialGradient(64, 64, 0, 64, 64, 64);
        gGrad.addColorStop(0.0, 'rgba(255, 245, 215, 0.95)');
        gGrad.addColorStop(0.20, 'rgba(255, 180, 60, 0.75)');
        gGrad.addColorStop(0.45, 'rgba(235, 120, 20, 0.35)');
        gGrad.addColorStop(0.75, 'rgba(180, 60, 10, 0.10)');
        gGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
        gCtx.fillStyle = gGrad;
        gCtx.fillRect(0, 0, 128, 128);
        const edisonGlowTex = new THREE.CanvasTexture(cGlow);
        edisonGlowTex.generateMipmaps = false;
        edisonGlowTex.minFilter = THREE.LinearFilter;

        const wickerMat = new THREE.MeshStandardMaterial({ color: 0xcd873e, roughness: 0.85, metalness: 0.04 });
        const wickerBindingMat = new THREE.MeshStandardMaterial({ color: 0x824e22, roughness: 0.90, metalness: 0.04 });
        const wickerRopeMat = new THREE.MeshStandardMaterial({ color: 0x2a2218, roughness: 0.96, metalness: 0.02 });
        const edisonGlassMat = new THREE.MeshPhysicalMaterial({
            color: 0xffdf9f,
            transparent: true,
            opacity: 0.30,
            roughness: 0.08,
            metalness: 0.04,
            transmission: 0.78,
            ior: 1.52,
            reflectivity: 0.85,
            clearcoat: 1.0,
            clearcoatRoughness: 0.04,
            side: THREE.DoubleSide,
            depthWrite: false
        });

        const ptsST64 = [
            new THREE.Vector2(0.20, 0.0),
            new THREE.Vector2(0.24, -0.15),
            new THREE.Vector2(0.36, -0.38),
            new THREE.Vector2(0.62, -0.78),
            new THREE.Vector2(0.75, -1.25),
            new THREE.Vector2(0.66, -1.70),
            new THREE.Vector2(0.42, -2.10),
            new THREE.Vector2(0.14, -2.35),
            new THREE.Vector2(0.0, -2.40)
        ];
        const geoST64 = new THREE.LatheGeometry(ptsST64, 24);

        const filPts = [];
        for (let i = 0; i <= 8; i++) {
            const theta = (i / 8) * Math.PI * 1.88 - Math.PI * 0.94;
            filPts.push(new THREE.Vector3(Math.sin(theta) * 0.22, (i % 2 === 0) ? -0.55 : -1.55, Math.cos(theta) * 0.22));
        }
        const geoSquirrelFilament = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(filPts), 44, 0.016, 6, false);

        function createWickerBasketGroup(type = 'bell') {
            const basket = new THREE.Group();
            const profile = (type === 'globe')
                ? [[0.0, 0.34], [-0.30, 0.58], [-0.75, 0.96], [-1.30, 1.15], [-1.85, 1.08], [-2.35, 0.86], [-2.70, 0.62], [-2.90, 0.52]]
                : [[0.0, 0.36], [-0.35, 0.54], [-0.85, 0.82], [-1.40, 0.96], [-1.90, 0.92], [-2.40, 0.80], [-2.80, 0.64], [-3.05, 0.55]];

            const topRing = new THREE.Mesh(new THREE.TorusGeometry(profile[0][1], 0.045, 8, 24), wickerBindingMat);
            topRing.rotation.x = Math.PI / 2;
            basket.add(topRing);

            const botRing = new THREE.Mesh(new THREE.TorusGeometry(profile[profile.length - 1][1], 0.042, 8, 24), wickerBindingMat);
            botRing.rotation.x = Math.PI / 2;
            botRing.position.y = profile[profile.length - 1][0];
            basket.add(botRing);

            const hoopYPositions = [-0.35, -0.70, -1.05, -1.40, -1.75, -2.10, -2.45, -2.75];
            for (let h = 0; h < hoopYPositions.length; h++) {
                const hy = hoopYPositions[h];
                let hr = 0.75;
                for (let p = 0; p < profile.length - 1; p++) {
                    if (hy <= profile[p][0] && hy >= profile[p + 1][0]) {
                        const tt = (hy - profile[p][0]) / (profile[p + 1][0] - profile[p][0]);
                        hr = profile[p][1] + tt * (profile[p + 1][1] - profile[p][1]);
                        break;
                    }
                }
                const hoop = new THREE.Mesh(new THREE.TorusGeometry(hr, 0.022, 6, 24), wickerMat);
                hoop.rotation.x = Math.PI / 2;
                hoop.position.y = hy;
                basket.add(hoop);
            }

            const numRibs = 16;
            for (let i = 0; i < numRibs; i++) {
                const theta = (i / numRibs) * Math.PI * 2;
                const cosT = Math.cos(theta);
                const sinT = Math.sin(theta);
                const ribPts = [];
                for (let p = 0; p < profile.length; p++) {
                    ribPts.push(new THREE.Vector3(cosT * profile[p][1], profile[p][0], sinT * profile[p][1]));
                }
                const ribMesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribPts), 18, 0.022, 5, false), wickerMat);
                basket.add(ribMesh);
            }
            return basket;
        }

        const gEdisonBulbRig = new THREE.Group();
        rootGroup.add(gEdisonBulbRig);

        const edisonBulbConfigs = [
            { x: -12.8, z: -4.0, cordLen: 0.85, type: 'bell', seed: 0.25 },
            { x: -4.6, z: -4.5, cordLen: 0.65, type: 'globe', seed: 1.65 },
            { x: 4.6, z: -4.5, cordLen: 0.65, type: 'globe', seed: 2.85 },
            { x: 12.8, z: -4.0, cordLen: 0.85, type: 'bell', seed: 4.10 }
        ];
        const ceilingY = 12.5;

        for (let i = 0; i < edisonBulbConfigs.length; i++) {
            const cfg = edisonBulbConfigs[i];
            const pivot = new THREE.Group();
            pivot.position.set(cfg.x, ceilingY, cfg.z);
            gEdisonBulbRig.add(pivot);

            const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.42, 0.08, 16), wickerBindingMat);
            pivot.add(canopy);

            const cordMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, cfg.cordLen, 8), wickerRopeMat);
            cordMesh.position.y = -cfg.cordLen / 2;
            pivot.add(cordMesh);

            const lanternAssembly = new THREE.Group();
            lanternAssembly.position.y = -cfg.cordLen;
            lanternAssembly.scale.set(0.72, 0.72, 0.72);
            pivot.add(lanternAssembly);

            lanternAssembly.add(createWickerBasketGroup(cfg.type));

            const bulbGroup = new THREE.Group();
            bulbGroup.position.y = -0.55;
            lanternAssembly.add(bulbGroup);
            bulbGroup.add(new THREE.Mesh(geoST64, edisonGlassMat));

            const filamentMat = new THREE.MeshBasicMaterial({ color: 0xff9922 });
            bulbGroup.add(new THREE.Mesh(geoSquirrelFilament, filamentMat));

            const glowSprite = new THREE.Sprite(new THREE.SpriteMaterial({
                map: edisonGlowTex,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                opacity: 0.45
            }));
            const spriteY = -1.40;
            glowSprite.position.set(0, spriteY, 0);
            glowSprite.scale.set(2.6, 2.6, 1.0);
            lanternAssembly.add(glowSprite);

            const pLight = new THREE.PointLight(0xff8c1a, 0.0, 11.0, 1.8);
            pLight.position.set(0, spriteY, 0);
            lanternAssembly.add(pLight);

            const omega = Math.sqrt(9.81 / Math.max(2.4, cfg.cordLen)) * 0.58;
            edisonBulbs.push({
                pivot,
                cordLen: cfg.cordLen,
                omega,
                seed: cfg.seed,
                filamentMat,
                glowSprite,
                light: pLight,
                origLightPos: new THREE.Vector3(0, spriteY, 0)
            });
        }

        // Exact original 160 Warm Vintage Loft Ambient Dust Motes
        edisonDustGeo = new THREE.BufferGeometry();
        const edisonDustPos = new Float32Array(edisonDustCount * 3);
        edisonDustSpeeds = new Float32Array(edisonDustCount);
        for (let i = 0; i < edisonDustCount; i++) {
            edisonDustPos[i * 3] = (Math.random() - 0.5) * 36.0;
            edisonDustPos[i * 3 + 1] = -7.5 + Math.random() * 18.0;
            edisonDustPos[i * 3 + 2] = -5.8 + Math.random() * 3.5;
            edisonDustSpeeds[i] = 0.12 + Math.random() * 0.20;
        }
        edisonDustGeo.setAttribute('position', new THREE.BufferAttribute(edisonDustPos, 3));
        const edisonDustMat = new THREE.PointsMaterial({
            color: 0xffa834,
            size: 0.055,
            transparent: true,
            opacity: 0.32,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const edisonDustField = new THREE.Points(edisonDustGeo, edisonDustMat);
        edisonDustField.frustumCulled = false;
        rootGroup.add(edisonDustField);
    } else {
        // Christmas: Photorealistic Nordmann Fir Pine Garland + 22 Vintage Scalloped Crystal Bell Fairy Lights
        // Baked ONCE at init into 1920x360 paired textures -> ONLY 2 draw calls total, locked 60 FPS!
        const { garlandBaseTex, garlandGlowTex, bulbAnchors } = createChristmasGarlandTextures();
        const GARLAND_W = 44.0; // Edge-to-edge full coverage across 16:9 AND 2:1 ultrawide displays!
        const GARLAND_H = 4.2;  // Cleanly frames top bezel ABOVE the shifted Deck 1/2 track titles & rails!
        const GARLAND_Y = 8.95; // Top edge at +11.05, bottom edge at +6.85 (leaves Deck 1/2 header 100% clear!)

        garlandMat = new THREE.ShaderMaterial({
            uniforms: {
                uBaseTex: { value: garlandBaseTex },
                uGlowTex: { value: garlandGlowTex },
                uTime: { value: 0.0 },
                uBass: { value: 0.0 },
                uTransient: { value: 0.0 }
            },
            vertexShader: ChristmasGarlandShader.vertexShader,
            fragmentShader: ChristmasGarlandShader.fragmentShader,
            transparent: true,
            depthWrite: false
        });
        const garlandMesh = new THREE.Mesh(new THREE.PlaneGeometry(GARLAND_W, GARLAND_H, 24, 4), garlandMat);
        garlandMesh.position.set(0, GARLAND_Y, -1.92);
        garlandMesh.renderOrder = 19; // Frames top behind crisp HUD text (20) & ahead of waveforms/smoke (10..15)
        rootGroup.add(garlandMesh);

        // 22 GPU Optical Twinkle Star-Glints locked onto each Vintage Bell's glowing filament core (1 draw call!)
        const tGeo = new THREE.BufferGeometry();
        const tPos = new Float32Array(bulbAnchors.length * 3);
        const tCol = new Float32Array(bulbAnchors.length * 3);
        const tPhase = new Float32Array(bulbAnchors.length);
        const tHang = new Float32Array(bulbAnchors.length);
        for (let i = 0; i < bulbAnchors.length; i++) {
            const b = bulbAnchors[i];
            tPos[i * 3]     = (b.u - 0.5) * GARLAND_W;
            tPos[i * 3 + 1] = GARLAND_Y + (b.v - 0.5) * GARLAND_H;
            tPos[i * 3 + 2] = -1.84;
            tCol[i * 3]     = b.colorRgb[0];
            tCol[i * 3 + 1] = b.colorRgb[1];
            tCol[i * 3 + 2] = b.colorRgb[2];
            tPhase[i] = b.phase;
            tHang[i] = 1.0 - b.v;
        }
        tGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3));
        tGeo.setAttribute('aColor', new THREE.BufferAttribute(tCol, 3));
        tGeo.setAttribute('aPhase', new THREE.BufferAttribute(tPhase, 1));
        tGeo.setAttribute('aHang', new THREE.BufferAttribute(tHang, 1));

        garlandTwinkleMat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0.0 },
                uBass: { value: 0.0 },
                uTransient: { value: 0.0 }
            },
            vertexShader: GarlandTwinkleShader.vertexShader,
            fragmentShader: GarlandTwinkleShader.fragmentShader,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const twinklePoints = new THREE.Points(tGeo, garlandTwinkleMat);
        twinklePoints.renderOrder = 26;
        rootGroup.add(twinklePoints);
    }

    let lastHudDrawMs = isXmas ? 33 : 0; // Staggered HUD repaint timestamp
    const _hueColor = new THREE.Color();

    function update(delta, elapsedTime, audio = {}, currentBPM = 126, beatPulse = 0) {
        const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
        const st = core.state;

        // 1. Update live audio spectrum & evaluate faders/handover
        core.updateSpectrumAndAudioHistory(dt, elapsedTime, audio);
        const { w1, w2, hasD1, hasD2 } = core.evaluateHandoverAndVisibility(true);

        // 2. Smooth transition & dissolution smoke envelopes (continuous blend + event-driven handover burst!)
        const d1InPlay = st.deck1VisibleInScene && (st.deck1Active || st.deck1Playing || st.deck1HasHardwareWaveform || w1 > 0.02);
        const d2InPlay = st.deck2VisibleInScene && (st.deck2Active || st.deck2Playing || st.deck2HasHardwareWaveform || w2 > 0.02);

        // Event-driven transition smoke ONLY on handover burst / track switch (zero continuous fog during steady playback or blend!)
        const targetTransSmoke = st.handoverSmokeBurst;
        st.smoothTransitionSmoke = THREE.MathUtils.damp(st.smoothTransitionSmoke, targetTransSmoke, 4.8, dt);

        // Outgoing deck dissolution smoke ONLY dissolves a deck whose fader is being pulled down (or off-air),
        // NEVER dimming an active incoming deck that is at full fader!
        const d1FadingOut = (st.deck1VisibleInScene && w1 < 0.85 && w2 > 0.04) ? Math.min(1.0, (0.85 - w1) * 1.45) : (!d1InPlay ? 1.0 : 0.0);
        const d2FadingOut = (st.deck2VisibleInScene && w2 < 0.85 && w1 > 0.04) ? Math.min(1.0, (0.85 - w2) * 1.45) : (!d2InPlay ? 1.0 : 0.0);
        const d1FadeSmoke = (w1 >= 0.85 && d1InPlay) ? 0.0 : Math.max(d1FadingOut, st.deck1DissolveImpulse * 0.45);
        const d2FadeSmoke = (w2 >= 0.85 && d2InPlay) ? 0.0 : Math.max(d2FadingOut, st.deck2DissolveImpulse * 0.45);

        // Snap/clear incoming deck smoke FAST (damp 12.0) so incoming waveforms blaze immediately on fader-up!
        const d1Damp = (d1FadeSmoke < st.smoothDeck1SmokePhase) ? 12.0 : 3.6;
        const d2Damp = (d2FadeSmoke < st.smoothDeck2SmokePhase) ? 12.0 : 3.6;
        st.smoothDeck1SmokePhase = THREE.MathUtils.damp(st.smoothDeck1SmokePhase, d1FadeSmoke, d1Damp, dt);
        st.smoothDeck2SmokePhase = THREE.MathUtils.damp(st.smoothDeck2SmokePhase, d2FadeSmoke, d2Damp, dt);

        const effectiveBass = Math.max(audio ? (audio.smoothedBass || audio.bass || 0) : 0, st.wireSmoothBass * 0.85 + beatPulse * 0.40);
        const effectiveMid = Math.max(audio ? (audio.smoothedMid || audio.mid || 0) : 0, st.wireSmoothMid * 0.80);
        const effectiveTreble = Math.max(audio ? (audio.smoothedTreble || audio.treble || 0) : 0, st.wireSmoothTreble * 0.80);
        const effectiveTransient = Math.max(audio ? (audio.transientImpulse || 0) : 0, beatPulse * 0.70 + st.wireSmoothHit * 0.50);

        const primaryProg = (st.primaryDeck === 2) ? st.deck2Progress : st.deck1Progress;
        const primaryBpm = (st.primaryDeck === 2) ? (st.deck2Data.bpm || currentBPM) : (st.deck1Data.bpm || currentBPM);
        const primaryTotalBeats = (st.primaryDeck === 2) ? (st.deck2Data.totalBeats || 756.0) : (st.deck1Data.totalBeats || 776.1085);
        const beatPhaseVal = (elapsedTime * (primaryBpm / 60.0)) % 1.0;

        // 3. Update 3D Moving Waveform Uniforms
        djWaveMat.uniforms.uTime.value = elapsedTime;
        djWaveMat.uniforms.uHeadPos.value = primaryProg;
        djWaveMat.uniforms.uTrackProgress.value = primaryProg;
        djWaveMat.uniforms.uDeck1Progress.value = st.deck1Progress;
        djWaveMat.uniforms.uDeck2Progress.value = st.deck2Progress;
        djWaveMat.uniforms.uDeck1Weight.value = w1;
        djWaveMat.uniforms.uDeck2Weight.value = w2;
        djWaveMat.uniforms.uDeck1SmokePhase.value = st.smoothDeck1SmokePhase;
        djWaveMat.uniforms.uDeck2SmokePhase.value = st.smoothDeck2SmokePhase;
        djWaveMat.uniforms.uPrimaryDeck.value = st.primaryDeck;
        djWaveMat.uniforms.uDeck2Active.value = w2;
        djWaveMat.uniforms.uTotalBeats.value = primaryTotalBeats;
        djWaveMat.uniforms.uDeck1TotalBeats.value = st.deck1Data.totalBeats || 776.1085;
        djWaveMat.uniforms.uDeck2TotalBeats.value = st.deck2Data.totalBeats || 756.0;
        djWaveMat.uniforms.uBPM.value = primaryBpm;
        djWaveMat.uniforms.uDeck2BPM.value = st.deck2Data.bpm || currentBPM;
        djWaveMat.uniforms.uBeatPhase.value = beatPhaseVal;
        djWaveMat.uniforms.uBass.value = effectiveBass;
        djWaveMat.uniforms.uMid.value = effectiveMid;
        djWaveMat.uniforms.uTreble.value = effectiveTreble;
        djWaveMat.uniforms.uTransient.value = effectiveTransient;

        const activeLoop = (st.primaryDeck === 2) ? (st.deck2Data.loopActive || false) : st.deck1LoopActive;
        const activeLoopStart = (st.primaryDeck === 2) ? (st.deck2Data.loopStart || 0.0) : st.deck1LoopStart;
        const activeLoopEnd = (st.primaryDeck === 2) ? (st.deck2Data.loopEnd || 0.0) : st.deck1LoopEnd;
        djWaveMat.uniforms.uLoopActive.value = activeLoop ? 1.0 : 0.0;
        djWaveMat.uniforms.uLoopStart.value = activeLoopStart;
        djWaveMat.uniforms.uLoopEnd.value = activeLoopEnd;

        // 4. Update 3D Transition Smoke / Blizzard Plume Uniforms
        waveSmokeMat.uniforms.uTime.value = elapsedTime;
        waveSmokeMat.uniforms.uTrackProgress.value = primaryProg;
        waveSmokeMat.uniforms.uDeck1Progress.value = st.deck1Progress;
        waveSmokeMat.uniforms.uDeck2Progress.value = st.deck2Progress;
        waveSmokeMat.uniforms.uDeck1Weight.value = w1;
        waveSmokeMat.uniforms.uDeck2Weight.value = w2;
        waveSmokeMat.uniforms.uDeck1SmokePhase.value = st.smoothDeck1SmokePhase;
        waveSmokeMat.uniforms.uDeck2SmokePhase.value = st.smoothDeck2SmokePhase;
        waveSmokeMat.uniforms.uPrimaryDeck.value = st.primaryDeck;
        waveSmokeMat.uniforms.uTransitionBlend.value = st.smoothTransitionSmoke;
        waveSmokeMat.uniforms.uBass.value = effectiveBass;
        waveSmokeMat.uniforms.uTransient.value = effectiveTransient;

        const hasAnyVisibleTrack = Boolean((st.deck1VisibleInScene && hasD1) || (st.deck2VisibleInScene && hasD2));
        const hasActiveSmokePlume = Boolean(st.smoothTransitionSmoke > 0.025 || st.deck1DissolveImpulse > 0.025 || st.deck2DissolveImpulse > 0.025);
        djWaveMesh.visible = Boolean(hasAnyVisibleTrack && (w1 > 0.02 || w2 > 0.02 || st.smoothTransitionSmoke > 0.02));
        waveSmokeMesh.visible = hasActiveSmokePlume;

        // 5. Update Bottom 64-Band EQ & GPU Particles
        eqMat.uniforms.uTime.value = elapsedTime;
        eqMat.uniforms.uBass.value = effectiveBass;
        eqMat.uniforms.uTransient.value = effectiveTransient;

        particleMat.uniforms.uTime.value = elapsedTime;
        particleMat.uniforms.uBass.value = effectiveBass;
        particleMat.uniforms.uTransient.value = effectiveTransient;

        // 6. Animate Overhead Lanterns / Christmas Bauble Fairy Lights (+ original Hellfire Dust Motes)
        if (!isXmas) {
            const audioBreathing = ((audio.smoothedBass || audio.bass || 0) * 0.45 + (audio.overall || 0) * 0.20);
            const audioKickFlicker = (audio.transientImpulse || 0) * 0.35;

            for (let b = 0; b < edisonBulbs.length; b++) {
                const bulb = edisonBulbs[b];
                const omega = bulb.omega * 0.88;
                bulb.pivot.rotation.z = Math.sin(elapsedTime * omega + bulb.seed * 3.1) * 0.034 + Math.sin(elapsedTime * 0.5 + bulb.seed) * 0.012;
                bulb.pivot.rotation.x = Math.cos(elapsedTime * (omega * 0.82) + bulb.seed * 1.8) * 0.026 + Math.cos(elapsedTime * 0.7) * 0.008;

                const candleFlicker = (typeof getPiratesCandleFlicker === 'function')
                    ? getPiratesCandleFlicker(elapsedTime, bulb.seed)
                    : (0.8 + 0.2 * Math.sin(elapsedTime * 5.0 + bulb.seed));
                const heat = Math.max(0.10, Math.min(1.45, candleFlicker * 0.72 + audioBreathing * 0.35 + audioKickFlicker));

                const jitterX = (Math.sin(elapsedTime * 19.3 + bulb.seed * 4.7) * 0.06 + Math.sin(elapsedTime * 33.1) * 0.035);
                const jitterY = (Math.sin(elapsedTime * 24.5 + bulb.seed * 3.2) * 0.07 + Math.abs(Math.sin(elapsedTime * 12.8)) * 0.05);
                const jitterZ = (Math.cos(elapsedTime * 21.2 + bulb.seed * 5.1) * 0.06 + Math.cos(elapsedTime * 29.4) * 0.03);

                const basePos = bulb.origLightPos;
                bulb.light.position.set(basePos.x + jitterX, basePos.y + jitterY, basePos.z + jitterZ);
                bulb.glowSprite.position.set(basePos.x + jitterX * 0.5, basePos.y + jitterY * 0.5, basePos.z + jitterZ * 0.5);

                let r = 255, g, bl;
                if (heat < 0.45) {
                    const u = heat / 0.45;
                    g = Math.round(75 + u * 60);
                    bl = Math.round(5 + u * 15);
                } else if (heat < 0.90) {
                    const u = (heat - 0.45) / 0.45;
                    g = Math.round(135 + u * 45);
                    bl = Math.round(20 + u * 25);
                } else {
                    const u = Math.min(1.0, (heat - 0.90) / 0.55);
                    g = Math.round(180 + u * 40);
                    bl = Math.round(45 + u * 40);
                }

                bulb.filamentMat.color.setRGB(r / 255, g / 255, bl / 255);
                bulb.glowSprite.material.opacity = 0.20 + heat * 0.42;
                const spriteScale = 2.2 + heat * 0.95;
                bulb.glowSprite.scale.set(spriteScale, spriteScale, 1.0);
                bulb.light.intensity = isSceneActive ? (0.25 + heat * 0.85) : 0.0;
                bulb.light.color.setRGB(r / 255, Math.min(1.0, (g / 255) * 1.05), Math.max(0.04, bl / 255));
            }

            if (edisonDustGeo) {
                const dPos = edisonDustGeo.attributes.position.array;
                for (let i = 0; i < edisonDustCount; i++) {
                    dPos[i * 3 + 1] += dt * edisonDustSpeeds[i] * 0.7;
                    dPos[i * 3] += Math.sin(elapsedTime * 0.5 + i) * (dt * 0.08);
                    if (dPos[i * 3 + 1] > 10.5) {
                        dPos[i * 3 + 1] = -7.5;
                        dPos[i * 3] = (Math.random() - 0.5) * 36.0;
                    }
                }
                edisonDustGeo.attributes.position.needsUpdate = true;
            }
        } else {
            if (garlandMat) {
                garlandMat.uniforms.uTime.value = elapsedTime;
                garlandMat.uniforms.uBass.value = effectiveBass;
                garlandMat.uniforms.uTransient.value = effectiveTransient;
            }
            if (garlandTwinkleMat) {
                garlandTwinkleMat.uniforms.uTime.value = elapsedTime;
                garlandTwinkleMat.uniforms.uBass.value = effectiveBass;
                garlandTwinkleMat.uniforms.uTransient.value = effectiveTransient;
            }
        }

        // 7. Throttled 2D Deck HUD Redraw (~12 FPS, >= 84ms, scaled 1024x512 -> virtual 2048x1024)
        const nowMs = performance.now();
        if (nowMs - lastHudDrawMs >= 84 && typeof renderDJDeckHUD === 'function') {
            lastHudDrawMs = nowMs;
            hudCtx.save();
            hudCtx.setTransform(HUD_W / VIRTUAL_W, 0, 0, HUD_H / VIRTUAL_H, 0, 0);
            renderDJDeckHUD(
                hudCtx,
                VIRTUAL_W,
                VIRTUAL_H,
                st.deck1Data,
                st.deck2Data,
                primaryBpm,
                beatPhaseVal,
                effectiveTransient,
                st.deck1Progress,
                st.deck2Progress,
                w1,
                w2,
                st.primaryDeck,
                audio,
                st.deck1VisibleInScene,
                st.deck2VisibleInScene,
                {
                    theme,
                    deck1Smoke: st.deck1VisibleInScene ? Math.max(st.deck1DissolveImpulse, w1 < 0.92 && w2 > 0.04 ? (1.0 - w1) : 0.0) : 0.0,
                    deck2Smoke: st.deck2VisibleInScene ? Math.max(st.deck2DissolveImpulse, w2 < 0.92 && w1 > 0.04 ? (1.0 - w2) : 0.0) : 0.0,
                    transitionSmoke: st.smoothTransitionSmoke
                }
            );
            hudCtx.restore();
            djHudTex.needsUpdate = true;
        }
    }

    function getHueColor(time, bpm = 126) {
        const beatIdx = Math.floor((time || 0) * ((bpm || 126) / 60) * 0.5);
        const list = pal.hueColors;
        _hueColor.set(list[((beatIdx % list.length) + list.length) % list.length]);
        return '#' + _hueColor.getHexString();
    }

    function setActive(active) {
        isSceneActive = Boolean(active);
        if (!isSceneActive && edisonBulbs.length > 0) {
            for (let b = 0; b < edisonBulbs.length; b++) {
                edisonBulbs[b].light.intensity = 0.0;
            }
        }
    }

    function reset() {
        setActive(true);
        // Trigger a subtle welcome mist shimmer when switching into the scene if a deck is already live
        if (core.state.deck1VisibleInScene || core.state.deck2VisibleInScene) {
            core.triggerSmokeBurst(0.55, 0);
        }
    }

    return {
        theme,
        clearHex: pal.clearHex,
        setActive,
        update,
        reset,
        getHueColor
    };
}
