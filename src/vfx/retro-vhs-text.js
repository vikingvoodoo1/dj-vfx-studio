// =============================================================================
// RETRO VHS TEXT (FX 24 / SCENE 24) — DYNAMIC 3-LINE ROTATING CRT GLITCH TYPOGRAPHY
// Features: 3-line rotation (DJ Name / Slogan / Clean Track Title), selectable
// VHS glitch modes, customizable light tint and CRT phosphor color, arena godrays.
// =============================================================================

import * as THREE from 'three';
import { WawaSenseiGodrayShader, FloorSpotShader } from './shaders.js';
import { getDjProfile, getCleanTrackTitle } from '../services/dj-profile.js';

// -----------------------------------------------------------------------------
// Retro VHS Glitch Typography Multi-Mode Shader
// -----------------------------------------------------------------------------
export const RetroVhsTextShader = {
    uniforms: {
        tDiffuse: { value: null },
        uTime: { value: 0.0 },
        uBass: { value: 0.0 },
        uGlitch: { value: 0.0 },
        uTextColor: { value: new THREE.Color(0xffffff) },
        uLightColor: { value: new THREE.Color(0xffd866) },
        uEffectMode: { value: 0 }, // 0: Classic CRT, 1: Heavy Glitch, 2: Tape Tracking, 3: Neon Vaporwave
        uSpotPos: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) },
        uSpotDir: { value: Array.from({ length: 8 }, () => new THREE.Vector3(0, -1, 0)) },
        uSpotColor: { value: Array.from({ length: 8 }, () => new THREE.Color(0xffd866)) },
        uSpotIntensity: { value: new Float32Array(8) }
    },
    vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying vec3 vNormal;
        varying vec3 vViewDir;

        void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            vNormal = normalize(mat3(modelMatrix) * normal);
            vViewDir = normalize(cameraPosition - wp.xyz);
            gl_Position = projectionMatrix * viewMatrix * wp;
        }
    `,
    fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float uTime;
        uniform float uBass;
        uniform float uGlitch;
        uniform vec3 uTextColor;
        uniform vec3 uLightColor;
        uniform int uEffectMode;
        uniform vec3 uSpotPos[8];
        uniform vec3 uSpotDir[8];
        uniform vec3 uSpotColor[8];
        uniform float uSpotIntensity[8];

        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying vec3 vNormal;
        varying vec3 vViewDir;

        // Pseudo-random noise
        float hash(vec2 p) {
            return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        void main() {
            vec2 uv = vUv;
            float glitchFactor = clamp(uGlitch + uBass * 0.40, 0.0, 2.5);

            // 1. CRT Cathode Ray Tube Glass Curvature (Convex Barrel Distortion)
            vec2 uvCent = uv - 0.5;
            vec2 uvDistort = uvCent;
            uvDistort.x *= 2.0; // 2:1 aspect ratio compensation
            float r2 = dot(uvDistort, uvDistort);
            float barrelStrength = (uEffectMode == 3) ? 0.06 : (0.11 + glitchFactor * 0.04);
            vec2 uvCrt = uv + uvCent * (r2 * barrelStrength + r2 * r2 * 0.035);

            // CRT Tube Border Clipping
            if (uvCrt.x < 0.008 || uvCrt.x > 0.992 || uvCrt.y < 0.012 || uvCrt.y > 0.988) {
                discard;
            }

            // 2. Selectable VHS Glitch Warp Modes
            vec2 uvSample = uvCrt;

            if (uEffectMode == 0) {
                // Mode 0: Classic CRT Scanlines, Subtly Misaligned Convergence & Jitter
                float syncJitter = sin(uTime * 48.0 + uvCrt.y * 160.0) * 0.0018 * glitchFactor;
                float tearLine = step(0.965 - glitchFactor * 0.03, sin(uvCrt.y * 36.0 + uTime * 11.0));
                float tearShift = tearLine * (sin(uTime * 60.0) * 0.014) * glitchFactor;
                uvSample.x += syncJitter + tearShift;
            } else if (uEffectMode == 1) {
                // Mode 1: Heavy Glitch & Degauss Spikes (Aggressive horizontal slicing & noise tears)
                float sliceNoise = hash(vec2(floor(uvCrt.y * 28.0), floor(uTime * 14.0)));
                float sliceOffset = (sliceNoise > 0.72) ? (hash(vec2(uTime, uvCrt.y)) - 0.5) * 0.055 * glitchFactor : 0.0;
                float vSyncTear = step(0.92 - glitchFactor * 0.05, sin(uvCrt.y * 24.0 + uTime * 16.0)) * 0.03 * sin(uTime * 80.0);
                uvSample.x += sliceOffset + vSyncTear;
            } else if (uEffectMode == 2) {
                // Mode 2: Tape Tracking Warp & VCR Flutter (Vertical rolling noise bands)
                float trackingBand = sin(uvCrt.y * 8.0 - uTime * 6.0);
                float trackingNoise = (hash(vec2(uvCrt.y * 120.0, uTime * 15.0)) - 0.5) * 0.015 * step(0.65, trackingBand);
                float flutter = sin(uTime * 22.0) * 0.0025;
                uvSample.x += trackingNoise + flutter;
                uvSample.y += sin(uTime * 4.0) * 0.006 * step(0.85, trackingBand);
            } else if (uEffectMode == 3) {
                // Mode 3: Neon Vaporwave Glow (Silky chromatic wave displacement)
                float wave = sin(uvCrt.y * 12.0 + uTime * 3.5) * 0.0035;
                uvSample.x += wave;
            }

            // 3. RGB Chromatic Channel Shift (Electron Gun Misalignment)
            float caSpread = (0.0032 + r2 * 0.004) * (1.0 + glitchFactor * 0.75);
            if (uEffectMode == 3) caSpread *= 1.8; // Wider vaporwave split

            vec3 rawR = texture2D(tDiffuse, uvSample + vec2(caSpread, 0.0)).rgb;
            vec3 rawG = texture2D(tDiffuse, uvSample).rgb;
            vec3 rawB = texture2D(tDiffuse, uvSample - vec2(caSpread, 0.0)).rgb;

            float rAlpha = texture2D(tDiffuse, uvSample + vec2(caSpread, 0.0)).a;
            float gAlpha = texture2D(tDiffuse, uvSample).a;
            float bAlpha = texture2D(tDiffuse, uvSample - vec2(caSpread, 0.0)).a;
            float maxAlpha = max(max(rAlpha, gAlpha), bAlpha);

            if (maxAlpha < 0.02) {
                discard;
            }

            vec3 rawSignal = vec3(rawR.r, rawG.g, rawB.b);

            // Multiply by custom text color tint
            rawSignal *= uTextColor;

            // 4. Boost Color Saturation / Vibrance
            float luma = dot(rawSignal, vec3(0.299, 0.587, 0.114));
            vec3 vividSignal = mix(vec3(luma), rawSignal, 1.65);

            // 5. RGB Phosphor Triad Dot Matrix (Trinitron Aperture Grille)
            float triadCoord = uvCrt.x * 740.0;
            float triadFrac = fract(triadCoord);
            vec3 triadMask;
            triadMask.r = smoothstep(0.42, 0.06, abs(triadFrac - 0.166)) * 2.8;
            triadMask.g = smoothstep(0.42, 0.06, abs(triadFrac - 0.500)) * 2.8;
            triadMask.b = smoothstep(0.42, 0.06, abs(triadFrac - 0.833)) * 2.8;

            float triadSlotY = fract(uvCrt.y * 360.0);
            float slotMask = smoothstep(0.08, 0.18, triadSlotY) * (1.0 - smoothstep(0.82, 0.92, triadSlotY));
            vec3 phosphorGrid = triadMask * (slotMask * 0.85 + 0.15) + vec3(0.04);

            // 6. Venetian Scanlines & Cathode Refresh
            float scanline = sin(uvCrt.y * 620.0 * 3.14159265);
            float scanlineMask = smoothstep(-0.45, 0.65, scanline);
            float scanMod = mix(0.28, 1.16, scanlineMask);

            float rollBar = sin(uvCrt.y * 2.6 - uTime * 4.5) * 0.05 + 0.95;
            float crtHum = 0.98 + 0.02 * sin(uTime * 110.0);

            vec3 phosphorLit = vividSignal * phosphorGrid * scanMod * rollBar * crtHum;

            // 7. Outer Halation Aura
            float glowR = (uEffectMode == 3) ? 0.010 : 0.005;
            vec3 glowSamp = (
                texture2D(tDiffuse, uvSample + vec2(glowR, 0.0)).rgb +
                texture2D(tDiffuse, uvSample - vec2(glowR, 0.0)).rgb +
                texture2D(tDiffuse, uvSample + vec2(0.0, glowR * 1.5)).rgb +
                texture2D(tDiffuse, uvSample - vec2(0.0, glowR * 1.5)).rgb
            ) * 0.25;

            vec3 haloAura = glowSamp * uTextColor * (1.0 - gAlpha * 0.75) * 0.55;

            // Combine phosphor core and edge halation
            vec3 crtColor = phosphorLit * 1.35 + haloAura;

            // S-Curve Contrast Enhancement
            crtColor = clamp(crtColor, 0.0, 1.0);
            crtColor = crtColor * crtColor * (3.0 - 2.0 * crtColor);
            crtColor = pow(crtColor, vec3(0.92));

            // Transient kick surge
            crtColor *= (1.0 + uBass * 0.25 + glitchFactor * 0.20);

            // 8. Overhead Godray Spotlight Glass Reflection Sheen
            for (int i = 0; i < 8; i++) {
                vec3 spotPos = uSpotPos[i];
                vec3 spotDir = uSpotDir[i];
                vec3 spotCol = uSpotColor[i];
                float spotInt = uSpotIntensity[i];

                vec3 toWord = vWorldPos - spotPos;
                float distAlong = dot(toWord, spotDir);

                if (distAlong > 0.0 && distAlong < 34.0) {
                    vec3 axialPoint = spotPos + spotDir * distAlong;
                    float radDist = length(vWorldPos - axialPoint);
                    float coneRadius = 0.20 + 3.4 * (distAlong / 34.0);

                    if (radDist < coneRadius) {
                        float radialFade = 1.0 - (radDist / coneRadius);
                        radialFade = smoothstep(0.0, 1.0, radialFade);
                        vec3 spotL = normalize(spotPos - vWorldPos);
                        vec3 H = normalize(spotL + vViewDir);
                        float NdotH = max(0.0, dot(vNormal, H));
                        float spec = pow(NdotH, 24.0) * radialFade * spotInt;
                        crtColor += spotCol * spec * 0.35;
                    }
                }
            }

            gl_FragColor = vec4(crtColor, maxAlpha);
        }
    `
};

/**
 * Instantiate the complete Retro VHS Text Scene within the provided Three.js group.
 */
export function createRetroVhsTextScene(fxGroup, options = {}) {
    const {
        camera,
        sceneProfiles
    } = options;

    // Local state configuration
    const config = {
        line1: 'jkmclaren',
        line2: 'LIVE IN THE MIX',
        line3: 'track_title',
        useTrackTitle: true,
        effect: 'classic_crt', // 'classic_crt' | 'heavy_glitch' | 'tape_tracking' | 'neon_vaporwave'
        textColor: '#ffffff',
        lightColor: '#ffd866',
        rotationBeats: 16
    };

    let currentTrackTitle = '';
    let currentPhraseIdx = 0;
    let glitchSpike = 0.0;
    let lastPhraseSwitchTime = 0.0;
    let accumulatedBeats = 0.0;
    let lastBpmTime = 0.0;

    // Load initial profile data
    const djProfile = getDjProfile();
    config.line1 = djProfile.djName || 'jkmclaren';

    // 1. Dynamic VHS Text Canvas Engine (2048 x 1024)
    const textCanvas = document.createElement('canvas');
    textCanvas.width = 2048;
    textCanvas.height = 1024;
    const ctx = textCanvas.getContext('2d');
    const textTexture = new THREE.CanvasTexture(textCanvas);
    textTexture.minFilter = THREE.LinearFilter;
    textTexture.magFilter = THREE.LinearFilter;
    textTexture.generateMipmaps = false;

    function getPhraseText(idx) {
        const slot = (idx % 3);
        if (slot === 0) {
            // Line 1: DJ Name (default jkmclaren)
            return (config.line1 && config.line1.trim()) || getDjProfile().djName || 'JKMCLAREN';
        } else if (slot === 1) {
            // Line 2: Slogan / Phrase
            return (config.line2 && config.line2.trim()) || 'LIVE IN THE MIX';
        } else {
            // Line 3: Track Title (cleaned) or custom text
            if (config.useTrackTitle && currentTrackTitle) {
                const cleaned = getCleanTrackTitle(currentTrackTitle);
                if (cleaned) return cleaned.toUpperCase();
            }
            return (config.line3 && config.line3.trim()) || 'RETRO VHS TEXT';
        }
    }

    function renderTextCanvas(phraseIdx, elapsedSeconds = 0) {
        ctx.clearRect(0, 0, textCanvas.width, textCanvas.height);
        const text = getPhraseText(phraseIdx);

        const cx = textCanvas.width / 2;
        const cy = textCanvas.height / 2;

        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Auto-fit typography: compute optimal font size to fill ~90% of canvas width
        const targetWidth = textCanvas.width * 0.90;
        let testFontSize = 320;
        ctx.font = `900 ${testFontSize}px "Impact", "Arial Black", -apple-system, BlinkMacSystemFont, "Montserrat", sans-serif`;
        const measuredWidth = ctx.measureText(text).width;
        let optimalFontSize = Math.floor(testFontSize * (targetWidth / Math.max(1, measuredWidth)));
        optimalFontSize = Math.min(340, Math.max(140, optimalFontSize));

        const letterSpacingPx = Math.max(4, Math.floor(optimalFontSize * 0.04));
        ctx.letterSpacing = `${letterSpacingPx}px`;
        ctx.font = `900 ${optimalFontSize}px "Impact", "Arial Black", -apple-system, BlinkMacSystemFont, "Montserrat", sans-serif`;

        const textTop = cy - optimalFontSize * 0.55;
        const textBottom = cy + optimalFontSize * 0.55;

        // 1. Deep Black High-Contrast Border
        ctx.shadowColor = 'rgba(0, 0, 0, 1.0)';
        ctx.shadowBlur = 18;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 4;
        ctx.lineWidth = Math.max(20, optimalFontSize * 0.09);
        ctx.strokeStyle = '#000000';
        ctx.strokeText(text, cx, cy);

        // 2. High-Voltage CRT Phosphor Fill with configured color
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
        const userColor = new THREE.Color(config.textColor || '#ffffff');
        const crtGrad = ctx.createLinearGradient(0, textTop, 0, textBottom);
        crtGrad.addColorStop(0.00, '#ffffff'); // Pure Peak White highlight
        crtGrad.addColorStop(0.35, userColor.getStyle()); // Custom Phosphor Core
        crtGrad.addColorStop(0.75, userColor.clone().multiplyScalar(0.85).getStyle());
        crtGrad.addColorStop(1.00, userColor.clone().multiplyScalar(0.65).getStyle()); // Phosphor Base

        ctx.fillStyle = crtGrad;
        ctx.fillText(text, cx, cy);

        // 3. Inner Cathode Glow Edge
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.90)';
        ctx.strokeText(text, cx, cy);

        // 4. Vintage VCR OSD Watermark Header & Timecode
        ctx.letterSpacing = '2px';
        ctx.font = '700 36px "Courier New", Courier, monospace';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
        ctx.shadowBlur = 8;

        // Top Left: PLAY ▶ 00:00:00
        const totalSec = Math.floor(elapsedSeconds);
        const hrs = String(Math.floor(totalSec / 3600)).padStart(2, '0');
        const mins = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
        const secs = String(totalSec % 60).padStart(2, '0');
        ctx.textAlign = 'left';
        ctx.fillText(`PLAY ▶ ${hrs}:${mins}:${secs}`, 60, 75);

        // Top Right: SP HI-FI STEREO
        ctx.textAlign = 'right';
        ctx.fillText('SP  HI-FI STEREO', textCanvas.width - 60, 75);

        // Bottom Left: TRACKING AUTO
        ctx.textAlign = 'left';
        ctx.fillText('TRACKING AUTO', 60, textCanvas.height - 65);

        // Bottom Right: ROTATING LINE INDICATOR [LINE 1/3, 2/3, 3/3]
        ctx.textAlign = 'right';
        const lineNum = (phraseIdx % 3) + 1;
        ctx.fillText(`CH 03  [${lineNum}/3]`, textCanvas.width - 60, textCanvas.height - 65);

        ctx.restore();
        textTexture.needsUpdate = true;
    }

    renderTextCanvas(0, 0);

    // 2. 3D Floating VHS Glitch Text Plane
    const textPlaneMat = new THREE.ShaderMaterial({
        uniforms: {
            tDiffuse: { value: textTexture },
            uTime: { value: 0.0 },
            uBass: { value: 0.0 },
            uGlitch: { value: 0.0 },
            uTextColor: { value: new THREE.Color(config.textColor) },
            uLightColor: { value: new THREE.Color(config.lightColor) },
            uEffectMode: { value: 0 },
            uSpotPos: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) },
            uSpotDir: { value: Array.from({ length: 8 }, () => new THREE.Vector3(0, -1, 0)) },
            uSpotColor: { value: Array.from({ length: 8 }, () => new THREE.Color(config.lightColor)) },
            uSpotIntensity: { value: new Float32Array(8) }
        },
        vertexShader: RetroVhsTextShader.vertexShader,
        fragmentShader: RetroVhsTextShader.fragmentShader,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide
    });

    const textPlaneMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), textPlaneMat);
    textPlaneMesh.position.set(0, 0.35, 2.5);
    fxGroup.add(textPlaneMesh);

    function updateTextPlaneScale() {
        if (!textPlaneMesh || !camera) return;
        const aspect = window.innerWidth / Math.max(1, window.innerHeight);
        const vFovRad = (camera.fov * Math.PI) / 180.0;
        const dist = Math.max(1.0, 16.0 - textPlaneMesh.position.z);
        const frustumH = 2.0 * dist * Math.tan(vFovRad * 0.5);
        const frustumW = frustumH * aspect;

        let targetW = frustumW * 0.92;
        let targetH = targetW * 0.5;

        if (targetH > frustumH * 0.65) {
            targetH = frustumH * 0.65;
            targetW = targetH * 2.0;
        }

        textPlaneMesh.scale.set(targetW, targetH, 1.0);
    }
    updateTextPlaneScale();

    // 3. Stage Truss Bar at Top Screen
    const trussGeo = new THREE.BoxGeometry(42.0, 0.45, 0.45);
    const trussMat = new THREE.MeshBasicMaterial({ color: 0x141824 });
    const trussMesh = new THREE.Mesh(trussGeo, trussMat);
    trussMesh.position.set(0, 11.45, -4.0);
    fxGroup.add(trussMesh);

    // 4. 8 Moving-Head Arena Godray Pods with Customizable Light Tint
    const numGodrays = 8;
    const godrayFixtures = [];
    const beamLength = 36.0;
    const topRadius = 0.18;
    const bottomRadius = 3.6;

    const coneGeo = new THREE.CylinderGeometry(topRadius, bottomRadius, beamLength, 48, 1, true);
    coneGeo.translate(0, -beamLength * 0.5, 0);

    const fixtureDarkMat = new THREE.MeshBasicMaterial({ color: 0x0c101c });
    const fixtureBezelMat = new THREE.MeshBasicMaterial({ color: 0x222a3e });

    const fixtureHeadGeo = new THREE.CylinderGeometry(0.38, 0.44, 0.85, 24);
    const fixtureLensDiscGeo = new THREE.CircleGeometry(0.36, 24);
    const fixtureBezelGeo = new THREE.RingGeometry(0.36, 0.43, 24);
    const fixtureYokeGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.90, 16);

    for (let i = 0; i < numGodrays; i++) {
        const normIdx = i / (numGodrays - 1);
        const posX = -17.5 + normIdx * 35.0;
        const posY = 11.35;
        const posZ = -4.0;

        const podGroup = new THREE.Group();
        podGroup.position.set(posX, posY, posZ);

        const yokeMesh = new THREE.Mesh(fixtureYokeGeo, fixtureDarkMat);
        yokeMesh.position.set(0, 0.45, 0);
        podGroup.add(yokeMesh);

        const pivotGroup = new THREE.Group();
        podGroup.add(pivotGroup);

        const headMesh = new THREE.Mesh(fixtureHeadGeo, fixtureDarkMat);
        headMesh.position.set(0, 0.42, 0);
        pivotGroup.add(headMesh);

        const bezelMesh = new THREE.Mesh(fixtureBezelGeo, fixtureBezelMat);
        bezelMesh.rotation.x = Math.PI / 2;
        bezelMesh.position.set(0, 0.01, 0);
        pivotGroup.add(bezelMesh);

        const lensDiscMat = new THREE.MeshBasicMaterial({
            color: new THREE.Color(config.lightColor),
            transparent: true,
            opacity: 0.75
        });
        const lensDiscMesh = new THREE.Mesh(fixtureLensDiscGeo, lensDiscMat);
        lensDiscMesh.rotation.x = Math.PI / 2;
        lensDiscMesh.position.set(0, 0.005, 0);
        pivotGroup.add(lensDiscMesh);

        // Volumetric Godray Beam
        const beamMat = new THREE.ShaderMaterial({
            uniforms: {
                uColor: { value: new THREE.Color(config.lightColor) },
                uCoreColor: { value: new THREE.Color(0xffffff) },
                uIntensity: { value: 0.40 },
                uTime: { value: 0.0 },
                uTimeSpeed: { value: 0.18 },
                uNoiseScale: { value: 3.8 },
                uSmoothTop: { value: 0.18 },
                uSmoothBottom: { value: 0.98 },
                uFresnelPower: { value: 2.2 },
                uPulse: { value: 0.0 }
            },
            vertexShader: WawaSenseiGodrayShader.vertexShader,
            fragmentShader: WawaSenseiGodrayShader.fragmentShader,
            transparent: true,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            depthWrite: false
        });

        const beamMesh = new THREE.Mesh(coneGeo, beamMat);
        pivotGroup.add(beamMesh);

        // Floor impact spot pool
        const floorImpactMat = new THREE.ShaderMaterial({
            uniforms: {
                uColor: { value: new THREE.Color(config.lightColor) },
                uCoreColor: { value: new THREE.Color(0xffffff) },
                uIntensity: { value: 0.40 },
                uSurge: { value: 0.0 }
            },
            vertexShader: FloorSpotShader.vertexShader,
            fragmentShader: FloorSpotShader.fragmentShader,
            transparent: true,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            depthWrite: false
        });

        const floorImpactMesh = new THREE.Mesh(new THREE.PlaneGeometry(8.0, 8.0), floorImpactMat);
        floorImpactMesh.rotation.x = -Math.PI / 2;
        floorImpactMesh.position.set(posX, -7.0, 0.0);
        fxGroup.add(floorImpactMesh);

        fxGroup.add(podGroup);

        godrayFixtures.push({
            podGroup,
            pivotGroup,
            beamMesh,
            beamMat,
            lensDiscMat,
            floorImpactMesh,
            floorImpactMat,
            index: i,
            normIdx,
            initialX: posX,
            currentWorldPos: new THREE.Vector3(),
            currentWorldDir: new THREE.Vector3()
        });
    }

    // Effect mode lookup helper
    function getEffectModeInt(effectName) {
        switch (effectName) {
            case 'heavy_glitch': return 1;
            case 'tape_tracking': return 2;
            case 'neon_vaporwave': return 3;
            case 'classic_crt':
            default: return 0;
        }
    }

    /**
     * Apply updated configuration parameters.
     */
    function updateConfig(newConfig = {}) {
        if (!newConfig || typeof newConfig !== 'object') return;
        Object.assign(config, newConfig);

        // Update shader uniforms
        if (config.textColor) {
            textPlaneMat.uniforms.uTextColor.value.set(config.textColor);
        }
        if (config.lightColor) {
            const lightCol = new THREE.Color(config.lightColor);
            textPlaneMat.uniforms.uLightColor.value.copy(lightCol);
            godrayFixtures.forEach(fix => {
                fix.lensDiscMat.color.copy(lightCol);
                fix.beamMat.uniforms.uColor.value.copy(lightCol);
                fix.floorImpactMat.uniforms.uColor.value.copy(lightCol);
            });
        }
        textPlaneMat.uniforms.uEffectMode.value = getEffectModeInt(config.effect);

        // Re-render canvas with new text/color
        renderTextCanvas(currentPhraseIdx);
    }

    /**
     * Update now playing track title.
     */
    function setNowPlayingTrack(rawTitle) {
        if (rawTitle === currentTrackTitle) return;
        currentTrackTitle = rawTitle || '';
        if (config.useTrackTitle && (currentPhraseIdx % 3) === 2) {
            renderTextCanvas(currentPhraseIdx);
        }
    }

    /**
     * Master animation tick called each frame.
     */
    function update(delta, elapsedTime, audioData, currentBPM = 120) {
        const bass = audioData ? (audioData.bass || 0) : 0;
        const transientImpulse = audioData ? (audioData.transientImpulse || 0) : 0;

        // Glitch transient decay
        glitchSpike = Math.max(0.0, glitchSpike - delta * 2.8);

        // Kick surge triggers momentary glitch spike
        if (transientImpulse > 0.65) {
            glitchSpike = Math.min(2.0, glitchSpike + 0.55);
        }

        // Beat-synced phrase rotation
        const bpm = Math.max(60, Math.min(180, currentBPM || 120));
        const beatsPerSecond = bpm / 60.0;
        accumulatedBeats += delta * beatsPerSecond;

        const rotationThreshold = Math.max(4, config.rotationBeats || 16);
        if (accumulatedBeats >= rotationThreshold) {
            accumulatedBeats = 0;
            currentPhraseIdx++;
            glitchSpike = 1.4; // Spike glitch on phrase switch
            renderTextCanvas(currentPhraseIdx, elapsedTime);
        }

        // Update timecode watermark every second
        if (Math.floor(elapsedTime) !== Math.floor(elapsedTime - delta)) {
            renderTextCanvas(currentPhraseIdx, elapsedTime);
        }

        // Update text shader uniforms
        textPlaneMat.uniforms.uTime.value = elapsedTime;
        textPlaneMat.uniforms.uBass.value = bass;
        textPlaneMat.uniforms.uGlitch.value = glitchSpike;

        // Subtle floating CRT wobble
        textPlaneMesh.position.y = 0.35 + Math.sin(elapsedTime * 1.8) * 0.12;
        textPlaneMesh.rotation.z = Math.sin(elapsedTime * 0.9) * 0.008;

        // Update 8 moving-head arena godray fixtures
        const fixtureTime = elapsedTime * 0.85;
        const spotPosArr = textPlaneMat.uniforms.uSpotPos.value;
        const spotDirArr = textPlaneMat.uniforms.uSpotDir.value;
        const spotColArr = textPlaneMat.uniforms.uSpotColor.value;
        const spotIntArr = textPlaneMat.uniforms.uSpotIntensity.value;

        godrayFixtures.forEach((fix, idx) => {
            const phase = fix.normIdx * Math.PI * 2.0;

            // Pan/tilt sweeps
            const panAngle = Math.sin(fixtureTime + phase * 0.7) * 0.28;
            const tiltAngle = -0.10 + Math.cos(fixtureTime * 1.1 + phase) * 0.18;

            fix.pivotGroup.rotation.y = panAngle;
            fix.pivotGroup.rotation.x = tiltAngle;

            // Audio pulse
            const surge = bass * 0.35 + (transientImpulse > 0.5 ? 0.3 : 0.0);
            const intensity = Math.min(1.2, 0.40 + surge);

            fix.beamMat.uniforms.uTime.value = elapsedTime;
            fix.beamMat.uniforms.uPulse.value = bass;
            fix.beamMat.uniforms.uIntensity.value = intensity;

            fix.floorImpactMat.uniforms.uIntensity.value = intensity;
            fix.floorImpactMat.uniforms.uSurge.value = surge;

            // Compute world position and direction for CRT glass reflection
            fix.pivotGroup.getWorldPosition(fix.currentWorldPos);
            fix.beamMesh.getWorldDirection(fix.currentWorldDir);

            if (idx < 8) {
                spotPosArr[idx].copy(fix.currentWorldPos);
                spotDirArr[idx].copy(fix.currentWorldDir).negate();
                spotColArr[idx].set(config.lightColor);
                spotIntArr[idx] = intensity;
            }
        });
    }

    return {
        update,
        updateConfig,
        setNowPlayingTrack,
        onResize: updateTextPlaneScale,
        mesh: textPlaneMesh,
        canvas: textCanvas,
        texture: textTexture
    };
}

