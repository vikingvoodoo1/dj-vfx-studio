// =============================================================================
// VHS I LOVE YOU ANTHEM (FX 39 / SCENE 40 — TRACK ANTHEM)
// Sister scene to VHS Dreamlover (FX 19):
//   - Exact Dreamlover bold Impact/Arial Black high-voltage CRT VHS typography
//     ("I LOVE YOU") popping out in 3D on kicks & beats
//   - Matching VHS CRT Phosphor Love Heart rendered through the EXACT same
//     Trinitron scanline / RGB chromatic split / tape glitch VHSGlitchTextShader,
//     beating in dual-phase systolic BPM sync (lub-DUB!) above the text
//   - 8 moving-head arena godray pods (warm gold outer + rose-crimson inner),
//     floor light pools, inward-billowing stage smoke & 140 GPU rising mini-hearts
//   - Strict 60 FPS Retina Metal compliant: 0 per-frame GC allocations, 0 lights,
//     0 per-frame canvas uploads, GPU vertex-shader particles
// =============================================================================

import * as THREE from 'three';

// -----------------------------------------------------------------------------
// 1. GPU Vertex-Shader Rising Mini-Hearts & Golden Sparks (1 Draw Call!)
// -----------------------------------------------------------------------------
const RisingLoveParticlesShader = {
    vertexShader: `
        attribute float aSize;
        attribute float aSpeed;
        attribute float aSeed;
        attribute vec3 aColor;
        attribute float aKind; // > 0.5 = mini heart, <= 0.5 = warm bokeh spark
        uniform float uTime;
        uniform float uBass;
        uniform float uHeartbeat;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vKind;
        varying float vRot;

        void main() {
            vColor = aColor;
            vKind = aKind;
            vRot = sin(uTime * (0.8 + fract(aSeed * 3.1) * 0.7) + aSeed * 6.28) * 0.32;

            float rate = aSpeed * (0.58 + uBass * 0.28);
            float cycle = fract(aSeed * 0.197 + uTime * rate * 0.068);

            vec3 pos = position;
            pos.y = -9.4 + cycle * 19.2;
            pos.x += sin(uTime * 0.65 + aSeed * 6.283 + cycle * 2.6) * 0.95;
            pos.z += cos(uTime * 0.50 + aSeed * 4.3) * 0.35;

            float env = smoothstep(0.0, 0.12, cycle) * (1.0 - smoothstep(0.82, 1.0, cycle));
            float shimmer = 0.78 + 0.22 * sin(uTime * 3.2 + aSeed * 15.0);
            vAlpha = env * shimmer * (0.62 + uHeartbeat * 0.32);

            vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
            float pop = 1.0 + uHeartbeat * 0.18 + uBass * 0.15;
            gl_PointSize = clamp(aSize * pop * (250.0 / max(1.0, -mvPos.z)), 4.0, 24.0);
            gl_Position = projectionMatrix * mvPos;
        }
    `,
    fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        varying float vKind;
        varying float vRot;

        void main() {
            vec2 p = gl_PointCoord - 0.5;
            if (dot(p, p) > 0.25) discard;

            float shapeAlpha = 0.0;
            if (vKind > 0.5) {
                // Crisp algebraic mini-heart silhouette (zero exp/vnoise!)
                float c = cos(vRot);
                float s = sin(vRot);
                vec2 q = vec2(c * p.x - s * p.y, s * p.x + c * p.y) * 2.45;
                q.y = -q.y + 0.12;
                float a = q.x * q.x + q.y * q.y - 0.52;
                float h = a * a * a - q.x * q.x * q.y * q.y * q.y;
                shapeAlpha = 1.0 - smoothstep(-0.04, 0.04, h);
                if (shapeAlpha < 0.02) discard;
                float rim = smoothstep(-0.18, 0.0, h) * 0.35;
                vec3 col = vColor + vec3(1.0, 0.72, 0.80) * rim;
                gl_FragColor = vec4(col, shapeAlpha * vAlpha * 0.90);
            } else {
                // Soft golden-rose bokeh spark (algebraic falloff)
                float d2 = dot(p, p) * 16.0;
                shapeAlpha = 1.0 / (1.0 + d2 + 0.65 * d2 * d2);
                if (shapeAlpha < 0.03) discard;
                gl_FragColor = vec4(vColor, shapeAlpha * vAlpha * 0.75);
            }
        }
    `
};

// -----------------------------------------------------------------------------
// 2. Scene Factory: VHS I Love You Anthem
// -----------------------------------------------------------------------------
export function createILoveYouAnthemScene(fxGroup, deps = {}) {
    const {
        camera,
        VHSGlitchTextShader,
        WawaSenseiGodrayShader,
        FloorSpotShader,
        DualInwardAtmosphericSmokeShader
    } = deps;

    let glitchSpike = 0.0;
    let lastPhraseBurstTime = 0.0;
    let textPopSpring = 0.0;
    let heartPopSpring = 0.0;

    // -------------------------------------------------------------------------
    // A. Static High-Voltage VHS CRT Text Canvas ("I LOVE YOU" — Exact Dreamlover Font!)
    // -------------------------------------------------------------------------
    const textCanvas = document.createElement('canvas');
    textCanvas.width = 2048;
    textCanvas.height = 1024;
    const textCtx = textCanvas.getContext('2d');
    const textTexture = new THREE.CanvasTexture(textCanvas);
    textTexture.minFilter = THREE.LinearFilter;
    textTexture.magFilter = THREE.LinearFilter;
    textTexture.generateMipmaps = false;

    function renderVhsLoveTextCanvas() {
        textCtx.clearRect(0, 0, textCanvas.width, textCanvas.height);
        const text = 'I LOVE YOU';
        const cx = textCanvas.width * 0.5;
        const cy = textCanvas.height * 0.5;

        textCtx.save();
        textCtx.textAlign = 'center';
        textCtx.textBaseline = 'middle';

        // Exact Dreamlover auto-fit bold typography
        const targetWidth = textCanvas.width * 0.88;
        const testFontSize = 320;
        textCtx.font = `900 ${testFontSize}px "Impact", "Arial Black", -apple-system, BlinkMacSystemFont, "Montserrat", sans-serif`;
        const measuredWidth = textCtx.measureText(text).width;
        let optimalFontSize = Math.floor(testFontSize * (targetWidth / Math.max(1, measuredWidth)));
        optimalFontSize = Math.min(340, Math.max(170, optimalFontSize));

        const letterSpacingPx = Math.max(6, Math.floor(optimalFontSize * 0.045));
        textCtx.letterSpacing = `${letterSpacingPx}px`;
        textCtx.font = `900 ${optimalFontSize}px "Impact", "Arial Black", -apple-system, BlinkMacSystemFont, "Montserrat", sans-serif`;

        const textTop = cy - optimalFontSize * 0.55;
        const textBottom = cy + optimalFontSize * 0.55;

        // 1. Deep Black High-Contrast Border (exact Dreamlover crisp separation — rendered ONCE!)
        textCtx.shadowColor = 'rgba(0, 0, 0, 1.0)';
        textCtx.shadowBlur = 18;
        textCtx.shadowOffsetX = 0;
        textCtx.shadowOffsetY = 4;
        textCtx.lineWidth = Math.max(20, optimalFontSize * 0.09);
        textCtx.strokeStyle = '#000000';
        textCtx.strokeText(text, cx, cy);

        // 2. Pure Crisp White High-Voltage CRT Phosphor Fill (identical to VHS Dreamlover!)
        textCtx.shadowBlur = 0;
        textCtx.shadowOffsetY = 0;
        const crtGrad = textCtx.createLinearGradient(0, textTop, 0, textBottom);
        crtGrad.addColorStop(0.00, '#ffffff');
        crtGrad.addColorStop(0.35, '#fafdff');
        crtGrad.addColorStop(0.70, '#eff6fb');
        crtGrad.addColorStop(1.00, '#dceaf4');

        textCtx.fillStyle = crtGrad;
        textCtx.fillText(text, cx, cy);

        // 3. Razor-Sharp Inner Cathode Glow Edge
        textCtx.lineWidth = 3.5;
        textCtx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
        textCtx.strokeText(text, cx, cy);

        textCtx.restore();
        textTexture.needsUpdate = true;
    }
    renderVhsLoveTextCanvas();

    // -------------------------------------------------------------------------
    // B. Matching High-Voltage VHS CRT Love Heart Canvas (2048x1024 — 2:1 CRT Parity!)
    //    Uses identical 3-pass CRT phosphor styling + VHSGlitchTextShader so the
    //    heart has the EXACT same scanlines, Trinitron triad dots, RGB split &
    //    tape glitch tears as the "I LOVE YOU" text!
    // -------------------------------------------------------------------------
    const heartCanvas = document.createElement('canvas');
    heartCanvas.width = 2048;
    heartCanvas.height = 1024;
    const heartCtx = heartCanvas.getContext('2d');
    const heartTexture = new THREE.CanvasTexture(heartCanvas);
    heartTexture.minFilter = THREE.LinearFilter;
    heartTexture.magFilter = THREE.LinearFilter;
    heartTexture.generateMipmaps = false;

    function buildHeartPath(ctx, cx, cy, scale) {
        // True parametric heart curve (plump upper lobes, crisp V-cleft, smooth point)
        ctx.beginPath();
        const steps = 160;
        for (let i = 0; i <= steps; i++) {
            const u = (i / steps) * Math.PI * 2.0;
            const hx = 16.0 * Math.pow(Math.sin(u), 3);
            const hy = -(13.0 * Math.cos(u) - 5.0 * Math.cos(2.0 * u) - 2.0 * Math.cos(3.0 * u) - Math.cos(4.0 * u));
            const px = cx + hx * scale;
            const py = cy + (hy - 1.2) * scale;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
    }

    function renderVhsHeartCanvas() {
        heartCtx.clearRect(0, 0, heartCanvas.width, heartCanvas.height);
        const cx = heartCanvas.width * 0.5;
        const cy = heartCanvas.height * 0.52;
        const hScale = 23.0; // Large, iconic heart centered safely inside CRT barrel bounds

        heartCtx.save();

        // 1. Heavy Black High-Contrast CRT Border (exact Dreamlover outline weight & drop!)
        buildHeartPath(heartCtx, cx, cy, hScale);
        heartCtx.shadowColor = 'rgba(0, 0, 0, 1.0)';
        heartCtx.shadowBlur = 22;
        heartCtx.shadowOffsetX = 0;
        heartCtx.shadowOffsetY = 5;
        heartCtx.lineWidth = 34;
        heartCtx.lineJoin = 'round';
        heartCtx.strokeStyle = '#000000';
        heartCtx.stroke();

        // 2. High-Voltage Neon Crimson-Red CRT Phosphor Fill (deep vivid red — zero pink!)
        heartCtx.shadowBlur = 0;
        heartCtx.shadowOffsetY = 0;
        const hTop = cy - hScale * 14.5;
        const hBot = cy + hScale * 15.5;
        const heartGrad = heartCtx.createLinearGradient(0, hTop, 0, hBot);
        heartGrad.addColorStop(0.00, '#ff4838'); // Bright incandescent scarlet highlight
        heartGrad.addColorStop(0.24, '#ff1212'); // Pure vivid neon red phosphor
        heartGrad.addColorStop(0.62, '#d40008'); // Deep saturated crimson core
        heartGrad.addColorStop(1.00, '#7a0004'); // Rich dark ruby-red base
        buildHeartPath(heartCtx, cx, cy, hScale);
        heartCtx.fillStyle = heartGrad;
        heartCtx.fill();

        // 3. Inner High-Voltage Warm Red-White Cathode Rim (matches text's crisp CRT rim without turning pink!)
        buildHeartPath(heartCtx, cx, cy, hScale * 0.975);
        heartCtx.lineWidth = 6.5;
        heartCtx.strokeStyle = 'rgba(255, 232, 224, 0.92)';
        heartCtx.stroke();

        // 4. Inner Parallel Retro CRT Echo Contour (classic 80s/90s VHS broadcast graphic detail!)
        buildHeartPath(heartCtx, cx, cy, hScale * 0.84);
        heartCtx.lineWidth = 4.0;
        heartCtx.strokeStyle = 'rgba(255, 105, 85, 0.48)';
        heartCtx.stroke();

        heartCtx.restore();
        heartTexture.needsUpdate = true;
    }
    renderVhsHeartCanvas();

    // -------------------------------------------------------------------------
    // C. 3D Floating VHS Glitch Text Plane ("I LOVE YOU") + VHS CRT Heart Plane
    // -------------------------------------------------------------------------
    const textPlaneMat = new THREE.ShaderMaterial({
        uniforms: {
            tDiffuse: { value: textTexture },
            uTime: { value: 0.0 },
            uBass: { value: 0.0 },
            uGlitch: { value: 0.0 },
            uTextColor: { value: new THREE.Color(0xffffff) },
            uSpotPos: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) },
            uSpotDir: { value: Array.from({ length: 8 }, () => new THREE.Vector3(0, -1, 0)) },
            uSpotColor: { value: Array.from({ length: 8 }, () => new THREE.Color(0xffd866)) },
            uSpotIntensity: { value: new Float32Array(8) }
        },
        vertexShader: VHSGlitchTextShader.vertexShader,
        fragmentShader: VHSGlitchTextShader.fragmentShader,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide
    });

    const TEXT_BASE_Y = -2.35;
    const TEXT_BASE_Z = 2.65;
    const textPlaneMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), textPlaneMat);
    textPlaneMesh.position.set(0, TEXT_BASE_Y, TEXT_BASE_Z);
    textPlaneMesh.renderOrder = 22;
    fxGroup.add(textPlaneMesh);

    const heartPlaneMat = new THREE.ShaderMaterial({
        uniforms: {
            tDiffuse: { value: heartTexture },
            uTime: { value: 0.0 },
            uBass: { value: 0.0 },
            uGlitch: { value: 0.0 },
            uTextColor: { value: new THREE.Color(0xffffff) },
            uSpotPos: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) },
            uSpotDir: { value: Array.from({ length: 8 }, () => new THREE.Vector3(0, -1, 0)) },
            uSpotColor: { value: Array.from({ length: 8 }, () => new THREE.Color(0xff1818)) },
            uSpotIntensity: { value: new Float32Array(8) }
        },
        vertexShader: VHSGlitchTextShader.vertexShader,
        fragmentShader: VHSGlitchTextShader.fragmentShader,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide
    });

    const HEART_BASE_Y = 2.65;
    const HEART_BASE_Z = 2.35;
    const heartGroup = new THREE.Group();
    heartGroup.position.set(0, HEART_BASE_Y, HEART_BASE_Z);
    fxGroup.add(heartGroup);

    const heartPlaneMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), heartPlaneMat);
    heartPlaneMesh.renderOrder = 21;
    heartGroup.add(heartPlaneMesh);

    // Pre-baked soft crimson-scarlet CRT halation aura sprite behind the VHS Heart (1 draw call!)
    const auraCanvas = document.createElement('canvas');
    auraCanvas.width = 128;
    auraCanvas.height = 128;
    const aCtx = auraCanvas.getContext('2d');
    const aGrad = aCtx.createRadialGradient(64, 64, 4, 64, 64, 64);
    aGrad.addColorStop(0.00, 'rgba(255, 36, 20, 0.78)');
    aGrad.addColorStop(0.32, 'rgba(210, 8, 12, 0.44)');
    aGrad.addColorStop(0.65, 'rgba(135, 0, 0, 0.14)');
    aGrad.addColorStop(1.00, 'rgba(0, 0, 0, 0.0)');
    aCtx.fillStyle = aGrad;
    aCtx.fillRect(0, 0, 128, 128);
    const heartAuraTex = new THREE.CanvasTexture(auraCanvas);
    heartAuraTex.generateMipmaps = false;
    heartAuraTex.minFilter = THREE.LinearFilter;

    const heartAuraMat = new THREE.SpriteMaterial({
        map: heartAuraTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.48
    });
    const heartAuraSprite = new THREE.Sprite(heartAuraMat);
    heartAuraSprite.position.set(0, 0.0, -0.8);
    heartAuraSprite.scale.set(9.0, 8.2, 1.0);
    heartAuraSprite.renderOrder = 18;
    heartGroup.add(heartAuraSprite);

    let textBaseScaleX = 20.0;
    let textBaseScaleY = 10.0;
    let heartBaseScaleX = 13.5;
    let heartBaseScaleY = 6.75;

    function onResize(cam = camera) {
        const activeCam = cam || camera;
        if (!activeCam) return;
        const aspect = (activeCam.aspect && Number.isFinite(activeCam.aspect))
            ? activeCam.aspect
            : (window.innerWidth / Math.max(1, window.innerHeight));
        const vFovRad = (activeCam.fov * Math.PI) / 180.0;
        const dist = Math.max(1.0, activeCam.position.z - TEXT_BASE_Z);
        const frustumH = 2.0 * dist * Math.tan(vFovRad * 0.5);
        const frustumW = frustumH * aspect;

        // Bold Dreamlover-scale VHS "I LOVE YOU" text spanning lower-center
        let targetW = frustumW * 0.86;
        let targetH = targetW * 0.5;
        if (targetH > frustumH * 0.48) {
            targetH = frustumH * 0.48;
            targetW = targetH * 2.0;
        }
        textBaseScaleX = targetW;
        textBaseScaleY = targetH;
        textPlaneMesh.scale.set(textBaseScaleX, textBaseScaleY, 1.0);
        textPlaneMesh.position.y = -frustumH * 0.165;

        // Matching 2:1 VHS CRT Love Heart plane framed cleanly above "I LOVE YOU" across all aspect ratios!
        heartBaseScaleY = Math.min(frustumH * 0.48, frustumW * 0.34);
        heartBaseScaleX = heartBaseScaleY * 2.0;
        heartPlaneMesh.scale.set(heartBaseScaleX, heartBaseScaleY, 1.0);
        heartGroup.position.y = frustumH * 0.195;
    }
    onResize(camera);

    // -------------------------------------------------------------------------
    // D. Stage Truss + 8 Moving-Head Arena Godray Pods (Gold Outer + Rose Inner)
    // -------------------------------------------------------------------------
    const trussMesh = new THREE.Mesh(
        new THREE.BoxGeometry(42.0, 0.45, 0.45),
        new THREE.MeshBasicMaterial({ color: 0x141824 })
    );
    trussMesh.position.set(0, 11.45, -4.0);
    fxGroup.add(trussMesh);

    const numGodrays = 8;
    const beamLength = 36.0;
    const topRadius = 0.18;
    const bottomRadius = 3.6;

    const coneGeo = new THREE.CylinderGeometry(topRadius, bottomRadius, beamLength, 40, 1, true);
    coneGeo.translate(0, -beamLength * 0.5, 0);
    const floorPoolGeo = new THREE.PlaneGeometry(1.0, 1.0);

    const fixtureDarkMat = new THREE.MeshBasicMaterial({ color: 0x0c101c });
    const fixtureBezelMat = new THREE.MeshBasicMaterial({ color: 0x222a3e });
    const fixtureYokeGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.90, 12);
    const fixtureHeadGeo = new THREE.CylinderGeometry(0.38, 0.44, 0.85, 18);
    const fixtureBezelGeo = new THREE.RingGeometry(0.36, 0.43, 18);
    const fixtureLensDiscGeo = new THREE.CircleGeometry(0.36, 18);

    const godrayFixtures = [];
    const colGold = new THREE.Color(0xffd866);
    const colGoldCore = new THREE.Color(0xfff2b3);
    const colRose = new THREE.Color(0xff1818);
    const colRoseCore = new THREE.Color(0xff8070);

    for (let i = 0; i < numGodrays; i++) {
        const normIdx = i / (numGodrays - 1);
        const posX = -17.5 + normIdx * 35.0;
        const posY = 11.35;
        const posZ = -4.0;
        const isInnerRose = (i >= 2 && i <= 5);
        const initCol = isInnerRose ? colRose : colGold;
        const initCore = isInnerRose ? colRoseCore : colGoldCore;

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
            color: initCol.clone(),
            transparent: true,
            opacity: 0.72
        });
        const lensDiscMesh = new THREE.Mesh(fixtureLensDiscGeo, lensDiscMat);
        lensDiscMesh.rotation.x = Math.PI / 2;
        lensDiscMesh.position.set(0, 0.005, 0);
        pivotGroup.add(lensDiscMesh);

        const beamMat = new THREE.ShaderMaterial({
            uniforms: {
                uColor: { value: initCol.clone() },
                uCoreColor: { value: initCore.clone() },
                uIntensity: { value: 0.38 },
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

        const floorImpactMat = new THREE.ShaderMaterial({
            uniforms: {
                uColor: { value: initCol.clone() },
                uCoreColor: { value: initCore.clone() },
                uIntensity: { value: 0.36 },
                uSurge: { value: 0.0 }
            },
            vertexShader: FloorSpotShader.vertexShader,
            fragmentShader: FloorSpotShader.fragmentShader,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide
        });
        const floorImpactMesh = new THREE.Mesh(floorPoolGeo, floorImpactMat);
        floorImpactMesh.rotation.x = -Math.PI / 2;
        floorImpactMesh.position.set(posX, -10.59, posZ - 6.0);
        fxGroup.add(floorImpactMesh);
        fxGroup.add(podGroup);

        godrayFixtures.push({
            podGroup,
            pivotGroup,
            beamMat,
            lensDiscMat,
            floorImpactMesh,
            floorImpactMat,
            normIdx,
            isInnerRose,
            phaseOffset: i * 0.785,
            bassSurge: 0.0
        });
    }

    // -------------------------------------------------------------------------
    // E. Dual Inward-Billowing Atmospheric Smoke Layers
    // -------------------------------------------------------------------------
    const smokeMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0.0 },
            uIntensity: { value: 0.28 },
            uSpotPos: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) },
            uSpotDir: { value: Array.from({ length: 8 }, () => new THREE.Vector3(0, -1, 0)) },
            uSpotColor: { value: Array.from({ length: 8 }, () => new THREE.Color(0xffd866)) },
            uSpotIntensity: { value: new Float32Array(8) },
            uBass: { value: 0.0 }
        },
        vertexShader: DualInwardAtmosphericSmokeShader.vertexShader,
        fragmentShader: DualInwardAtmosphericSmokeShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
    });
    const smokePlaneGeo = new THREE.PlaneGeometry(52.0, 26.0);
    const smokeHeights = [-3.0, 0.5, 4.0];
    for (let s = 0; s < smokeHeights.length; s++) {
        const sm = new THREE.Mesh(smokePlaneGeo, smokeMat);
        sm.rotation.x = -Math.PI * 0.5 + (s % 2 === 0 ? 0.06 : -0.06);
        sm.rotation.z = (s * 0.14) - 0.35;
        sm.position.set(0, smokeHeights[s], -5.0 + (s % 3) * 2.5);
        fxGroup.add(sm);
    }

    // -------------------------------------------------------------------------
    // F. 140 GPU Vertex-Shader Floating Mini-Hearts & Golden Sparks (1 Draw Call)
    // -------------------------------------------------------------------------
    const PARTICLE_COUNT = 140;
    const pGeo = new THREE.BufferGeometry();
    const pPos = new Float32Array(PARTICLE_COUNT * 3);
    const pCol = new Float32Array(PARTICLE_COUNT * 3);
    const pSize = new Float32Array(PARTICLE_COUNT);
    const pSpeed = new Float32Array(PARTICLE_COUNT);
    const pSeed = new Float32Array(PARTICLE_COUNT);
    const pKind = new Float32Array(PARTICLE_COUNT);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
        const f1 = Math.abs(Math.sin(i * 12.9898 + 4.1414) * 43758.5453) % 1;
        const f2 = Math.abs(Math.sin(i * 78.233 + 1.7182) * 28461.1234) % 1;
        const f3 = Math.abs(Math.sin(i * 39.425 + 9.2341) * 19384.8231) % 1;
        const f4 = Math.abs(Math.sin(i * 63.712 + 2.7183) * 31415.9265) % 1;

        pPos[i * 3] = (f1 - 0.5) * 32.0;
        pPos[i * 3 + 1] = (f2 - 0.5) * 18.0;
        pPos[i * 3 + 2] = -2.8 + f3 * 4.2;

        const isMiniHeart = (i % 3 !== 0);
        pKind[i] = isMiniHeart ? 1.0 : 0.0;
        if (isMiniHeart) {
            pCol[i * 3] = 1.0;
            pCol[i * 3 + 1] = 0.02 + f4 * 0.08;
            pCol[i * 3 + 2] = 0.02 + f4 * 0.06;
            pSize[i] = 0.68 + f2 * 0.58;
            pSpeed[i] = 0.55 + f3 * 0.65;
        } else {
            pCol[i * 3] = 1.0;
            pCol[i * 3 + 1] = 0.82 + f4 * 0.14;
            pCol[i * 3 + 2] = 0.42 + f4 * 0.25;
            pSize[i] = 0.36 + f2 * 0.42;
            pSpeed[i] = 0.42 + f3 * 0.55;
        }
        pSeed[i] = f1 * 47.0 + f2 * 19.0;
    }

    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    pGeo.setAttribute('aColor', new THREE.BufferAttribute(pCol, 3));
    pGeo.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1));
    pGeo.setAttribute('aSpeed', new THREE.BufferAttribute(pSpeed, 1));
    pGeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 1));
    pGeo.setAttribute('aKind', new THREE.BufferAttribute(pKind, 1));

    const particleMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0.0 },
            uBass: { value: 0.0 },
            uHeartbeat: { value: 0.0 }
        },
        vertexShader: RisingLoveParticlesShader.vertexShader,
        fragmentShader: RisingLoveParticlesShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const particleField = new THREE.Points(pGeo, particleMat);
    particleField.frustumCulled = false;
    particleField.renderOrder = 19;
    fxGroup.add(particleField);

    // Pre-allocated scratch math objects (ZERO per-frame GC allocations!)
    const _worldDir = new THREE.Vector3();
    const _hueColor = new THREE.Color();
    const HUE_PALETTE = ['#ff1414', '#ffd866', '#d80010', '#ffffff'];

    let godrayChaseIndex = 0;
    let godrayLastKickTime = -10.0;
    let flashCooldownBeats = 20.0; // First beat-synced flash burst arrives after ~20 beats, then alternates 28/36 beats
    let flashBurstBeatsLeft = 0.0;
    let flashBurstCount = 0;
    let wasFlashOn = true;

    function reset(elapsedTime = 0) {
        lastPhraseBurstTime = elapsedTime;
        glitchSpike = 1.45;
        textPopSpring = 0.90;
        heartPopSpring = 0.90;
        flashCooldownBeats = 20.0;
        flashBurstBeatsLeft = 0.0;
        wasFlashOn = true;
        textPlaneMesh.visible = true;
        onResize(camera);
    }

    function update(delta, elapsedTime, audio = {}, currentBPM = 126, beatPulse = 0) {
        const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
        const bpm = Math.max(60, Math.min(180, currentBPM || 126));
        const beatDelta = dt * (bpm / 60.0);

        // 1. Periodic 16-beat classic VHS degauss glitch & pop-out burst (keeps clean "I LOVE YOU"!)
        const phraseDuration = Math.max(7.5, 16.0 * (60.0 / bpm));
        if (elapsedTime - lastPhraseBurstTime > phraseDuration) {
            lastPhraseBurstTime = elapsedTime;
            glitchSpike = 1.75;
            textPopSpring = 1.0;
            heartPopSpring = 0.95;
        }

        // 2. Kick / Beat Pop-Out & Dual-Phase Systolic Heartbeat ("lub-DUB!")
        const rawBass = audio ? (audio.bass || 0) : 0;
        const smoothedBass = audio ? (audio.smoothedBass || 0) : 0;
        const smoothedMid = audio ? (audio.smoothedMid || 0) : 0;
        const bassPop = audio ? (audio.bassImpact || audio.bass || 0) : 0;
        const transientVal = audio ? (audio.transientImpulse || 0) : 0;
        const isKickHit = Boolean(
            (audio && audio.isOnset) || transientVal > 0.35 || bassPop > 0.28 || rawBass > 0.30 || beatPulse > 0.55
        );

        if (isKickHit) {
            glitchSpike = Math.min(1.45, glitchSpike + 0.26);
            textPopSpring = Math.min(1.15, Math.max(textPopSpring, 0.52 + bassPop * 0.65 + transientVal * 0.35));
            heartPopSpring = Math.min(1.15, Math.max(heartPopSpring, 0.58 + bassPop * 0.55));
        }

        glitchSpike = Math.max(0.0, glitchSpike - dt * 1.35);
        textPopSpring *= Math.exp(-dt * 5.8);
        heartPopSpring *= Math.exp(-dt * 5.2);

        // Dual-phase systolic heartbeat locked to BPM (lub at beat 0.00, DUB at beat 0.24)
        const beatFrac = (elapsedTime * (bpm / 60.0)) % 1.0;
        const lub = Math.max(0.0, 1.0 - Math.abs(beatFrac - 0.06) * 9.5);
        const dub = Math.max(0.0, 1.0 - Math.abs(beatFrac - 0.26) * 11.0) * 0.72;
        const heartbeat = Math.min(1.35, (lub * lub + dub * dub) * (0.65 + smoothedBass * 0.55) + heartPopSpring * 0.55);

        // Occasional 4-beat rhythmic ON/OFF text flash burst synced to the beat, then cleanly back to normal!
        let textFlashBoost = 0.0;
        if (flashBurstBeatsLeft > 0.0) {
            flashBurstBeatsLeft -= beatDelta;
            // Crisp beat-locked ON/OFF toggle (ON on the beat hit, OFF on the upbeat)
            const flashOn = beatFrac < 0.55;
            if (flashOn && !wasFlashOn) {
                textPopSpring = Math.max(textPopSpring, 0.72);
                glitchSpike = Math.min(1.65, glitchSpike + 0.42);
            }
            wasFlashOn = flashOn;
            textPlaneMesh.visible = flashOn;
            textFlashBoost = flashOn ? 0.55 : 0.0;
            if (flashBurstBeatsLeft <= 0.0) {
                flashBurstBeatsLeft = 0.0;
                textPlaneMesh.visible = true;
                wasFlashOn = true;
                glitchSpike = Math.max(glitchSpike, 0.95);
                textPopSpring = Math.max(textPopSpring, 0.85);
                flashBurstCount++;
                flashCooldownBeats = (flashBurstCount % 2 === 0) ? 28.0 : 36.0;
            }
        } else {
            textPlaneMesh.visible = true;
            flashCooldownBeats -= beatDelta;
            // Trigger cleanly on the downbeat (beatFrac near 0) once cooldown elapses
            if (flashCooldownBeats <= 0.0 && beatFrac < 0.14) {
                flashBurstBeatsLeft = 4.0; // One full 4-beat bar of beat-synced flashing!
                wasFlashOn = false;
            }
        }

        // 3. Pop-Out 3D VHS "I LOVE YOU" Text Plane Kinematics
        textPlaneMat.uniforms.uTime.value = elapsedTime;
        textPlaneMat.uniforms.uBass.value = Math.min(1.6, smoothedBass + textFlashBoost);
        textPlaneMat.uniforms.uGlitch.value = Math.min(1.8, glitchSpike + textFlashBoost * 0.45);

        const textPopScale = 1.0 + textPopSpring * 0.13 + smoothedBass * 0.04;
        textPlaneMesh.scale.set(textBaseScaleX * textPopScale, textBaseScaleY * textPopScale, 1.0);
        textPlaneMesh.position.z = TEXT_BASE_Z + textPopSpring * 1.35 + smoothedBass * 0.28;
        textPlaneMesh.rotation.z = Math.sin(elapsedTime * 0.85) * 0.009;
        textPlaneMesh.rotation.y = Math.sin(elapsedTime * 0.52) * 0.035;

        // 4. Matching VHS CRT Love Heart Kinematics (same scanlines, RGB split & tape glitch!)
        heartPlaneMat.uniforms.uTime.value = elapsedTime + 0.35;
        heartPlaneMat.uniforms.uBass.value = Math.min(1.5, smoothedBass + heartbeat * 0.45);
        heartPlaneMat.uniforms.uGlitch.value = Math.min(1.8, glitchSpike + heartbeat * 0.28);

        const hScale = 1.0 + heartbeat * 0.16 + smoothedBass * 0.04;
        heartPlaneMesh.scale.set(heartBaseScaleX * hScale, heartBaseScaleY * hScale, 1.0);
        heartGroup.position.z = HEART_BASE_Z + heartbeat * 1.10;
        heartGroup.rotation.y = Math.sin(elapsedTime * 0.62) * 0.12;
        heartGroup.rotation.z = Math.cos(elapsedTime * 0.80) * 0.024;

        heartAuraMat.opacity = Math.min(0.85, 0.34 + heartbeat * 0.34 + smoothedBass * 0.14);
        const auraS = 8.4 + heartbeat * 2.2;
        heartAuraSprite.scale.set(auraS, auraS * 0.88, 1.0);

        // 5. GPU Rising Mini-Hearts & Golden Dust
        particleMat.uniforms.uTime.value = elapsedTime;
        particleMat.uniforms.uBass.value = smoothedBass;
        particleMat.uniforms.uHeartbeat.value = heartbeat;

        // 6. Moving-Head Arena Godrays + Inward Stage Smoke (Zero per-frame allocations!)
        const sweepSpeed = 0.15 * (bpm / 126.0);
        const sweepTime = elapsedTime * sweepSpeed;

        if (isKickHit && (elapsedTime - godrayLastKickTime > 0.14)) {
            godrayLastKickTime = elapsedTime;
            godrayChaseIndex = (godrayChaseIndex + 1) % numGodrays;
            const kickPower = Math.min(1.6, Math.max(0.9, bassPop * 1.5 + transientVal * 0.8));
            godrayFixtures[godrayChaseIndex].bassSurge = kickPower;
            const pairIdx = (godrayChaseIndex + 4) % numGodrays;
            godrayFixtures[pairIdx].bassSurge = Math.max(godrayFixtures[pairIdx].bassSurge, kickPower * 0.75);
        }

        const surgeDecay = Math.exp(-dt * 3.6);
        smokeMat.uniforms.uTime.value = elapsedTime;
        smokeMat.uniforms.uBass.value = smoothedBass * 0.40 + bassPop * 0.20;
        smokeMat.uniforms.uIntensity.value = 0.24 + smoothedBass * 0.12 + (audio ? (audio.overall || 0) : 0) * 0.06;

        const floorY = -10.6;
        const spotPosText = textPlaneMat.uniforms.uSpotPos.value;
        const spotDirText = textPlaneMat.uniforms.uSpotDir.value;
        const spotColText = textPlaneMat.uniforms.uSpotColor.value;
        const spotIntText = textPlaneMat.uniforms.uSpotIntensity.value;
        const spotPosHeart = heartPlaneMat.uniforms.uSpotPos.value;
        const spotDirHeart = heartPlaneMat.uniforms.uSpotDir.value;
        const spotColHeart = heartPlaneMat.uniforms.uSpotColor.value;
        const spotIntHeart = heartPlaneMat.uniforms.uSpotIntensity.value;
        const spotPosSmoke = smokeMat.uniforms.uSpotPos.value;
        const spotDirSmoke = smokeMat.uniforms.uSpotDir.value;
        const spotColSmoke = smokeMat.uniforms.uSpotColor.value;
        const spotIntSmoke = smokeMat.uniforms.uSpotIntensity.value;

        for (let idx = 0; idx < godrayFixtures.length; idx++) {
            const fix = godrayFixtures[idx];
            fix.bassSurge *= surgeDecay;
            if (fix.bassSurge < 0.005) fix.bassSurge = 0.0;

            const norm = fix.normIdx - 0.5;
            let rotZ = 0.0;
            let rotX = 0.30;

            if (fix.isInnerRose) {
                const crossPhase = (idx % 2 === 0 ? 1.0 : -1.0);
                const focusAngle = -norm * 0.42;
                const sway = Math.sin(sweepTime * 1.1 + fix.phaseOffset) * 0.14 * crossPhase;
                rotZ = focusAngle + sway;
                rotX = 0.32 + Math.cos(sweepTime * 0.8 + idx * 0.3) * 0.08;
            } else {
                const panHarmonic1 = Math.sin(sweepTime * 0.85 + fix.phaseOffset) * 0.38;
                const panHarmonic2 = Math.sin(sweepTime * 0.35 + idx * 0.40) * 0.15;
                rotZ = panHarmonic1 + panHarmonic2 + (norm * 0.20);
                rotX = 0.28 + Math.cos(sweepTime * 0.65 + fix.phaseOffset * 0.7) * 0.14;
            }

            fix.pivotGroup.rotation.z = rotZ;
            fix.pivotGroup.rotation.x = rotX;

            const breathCycle = Math.sin(elapsedTime * 0.22 + fix.phaseOffset) * 0.5 + 0.5;
            const baseBreath = 0.17 + Math.pow(breathCycle, 1.4) * 0.12;
            const beamIntensity = baseBreath + smoothedBass * 0.20 + smoothedMid * 0.10 + fix.bassSurge * 0.50;

            const beamCol = fix.isInnerRose ? colRose : colGold;
            const coreCol = fix.isInnerRose ? colRoseCore : colGoldCore;

            fix.beamMat.uniforms.uTime.value = elapsedTime;
            fix.beamMat.uniforms.uIntensity.value = beamIntensity;
            fix.beamMat.uniforms.uColor.value.copy(beamCol);
            fix.beamMat.uniforms.uCoreColor.value.copy(coreCol);

            // Ray-floor intersection using pre-allocated _worldDir (zero GC!)
            _worldDir.set(0, -1, 0).applyEuler(fix.pivotGroup.rotation).normalize();
            const t = (floorY - fix.podGroup.position.y) / _worldDir.y;
            const hitX = fix.podGroup.position.x + _worldDir.x * t;
            const hitZ = fix.podGroup.position.z + _worldDir.z * t;
            fix.floorImpactMesh.position.set(hitX, floorY + 0.01, hitZ);

            const coneRadius = topRadius + t * ((bottomRadius - topRadius) / beamLength);
            const cosTilt = Math.max(0.35, -_worldDir.y);
            const spotW = coneRadius * (1.10 + fix.bassSurge * 0.35);
            fix.floorImpactMesh.scale.set(spotW, spotW / cosTilt, 1.0);
            const floorAngle = Math.atan2(_worldDir.x, -_worldDir.z);
            fix.floorImpactMesh.rotation.set(-Math.PI / 2, 0, floorAngle, 'ZXY');

            fix.floorImpactMat.uniforms.uIntensity.value = beamIntensity * 0.70;
            fix.floorImpactMat.uniforms.uSurge.value = fix.bassSurge + smoothedBass * 0.20;
            fix.lensDiscMat.opacity = Math.min(0.84, 0.32 + fix.bassSurge * 0.26 + smoothedBass * 0.12);

            spotPosSmoke[idx].copy(fix.podGroup.position);
            spotDirSmoke[idx].copy(_worldDir);
            spotColSmoke[idx].copy(beamCol);
            spotIntSmoke[idx] = beamIntensity;

            spotPosText[idx].copy(fix.podGroup.position);
            spotDirText[idx].copy(_worldDir);
            spotColText[idx].copy(beamCol);
            spotIntText[idx] = beamIntensity;

            spotPosHeart[idx].copy(fix.podGroup.position);
            spotDirHeart[idx].copy(_worldDir);
            spotColHeart[idx].copy(beamCol);
            spotIntHeart[idx] = beamIntensity;
        }
    }

    function getHueColor(time, bpm = 126) {
        const beatStep = Math.floor((time || 0) * ((bpm || 126) / 60) * 0.5);
        _hueColor.set(HUE_PALETTE[((beatStep % HUE_PALETTE.length) + HUE_PALETTE.length) % HUE_PALETTE.length]);
        return '#' + _hueColor.getHexString();
    }

    return {
        update,
        reset,
        onResize,
        getHueColor
    };
}
