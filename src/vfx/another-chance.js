// =============================================================================
// ANOTHER CHANCE (FX 25 / SCENE 25) — ROGER SANCHEZ TRIBUTE
// Solid 3D Sculpted Red Heart with Realistic City Lighting, Slow Majestic Swell & Rotation.
// Features:
//   - Solid, smooth physical 3D red heart prop (based on the original 2001 video).
//   - Zero inside graphics: no internal lights, no shockwave rings, no emissive pulsing.
//   - Clean external studio spotlight and fill illumination matching the iconic prop.
//   - Clearly discernible rising particles: bold red molecules with orbital rings at the floor,
//     smoothly morphing into distinct glowing red hearts as they ascend toward the top.
//   - Smooth macro swell from small to large and back down over time.
// =============================================================================

import * as THREE from 'three';

// -----------------------------------------------------------------------------
// Procedural Volumetric 3D Heart Geometry
// Formulated from Julia / Wolfram's true 3D Parametric Heart Surface:
//   X(u, v) = [15 sin(u) - 4 sin(3u)] * sin(v)
//   Y(u, v) = [15 cos(u) - 5 cos(2u) - 2 cos(3u) - cos(4u)] * sin(v)
//   Z(u, v) = baseDepth * cos(v)
// Features:
//   - Deep, natural, sweeping V-cleft at the top center.
//   - Two towering, plump, bulbous rounded upper lobes.
//   - Smooth convex flanks tapering down to a graceful bottom point.
//   - Full 3D volumetric thickness matching the Roger Sanchez fiberglass prop.
//   - Clean triangle-fan pole welding: zero NaN normals, zero degenerate triangles.
// -----------------------------------------------------------------------------
function createVolumetricHeartGeometry(slicesU = 120, stacksV = 80) {
    const geo = new THREE.BufferGeometry();
    const vertices = [];
    const uvs = [];
    const indices = [];

    const scale = 0.092;
    const baseDepth = 8.5; // Fiberglass prop volumetric thickness

    // Pole 0: front pole (+Z)
    const frontPoleIdx = 0;
    vertices.push(0, 0, baseDepth * scale);
    uvs.push(0.5, 0.0);

    // Intermediate rings (v from 1 to stacksV - 1)
    for (let i = 1; i < stacksV; i++) {
        const v = (i / stacksV) * Math.PI;
        const sinV = Math.sin(v);
        const cosV = Math.cos(v);

        // Z depth: convex curved front and back prop surface
        const z = baseDepth * cosV * scale;

        for (let j = 0; j < slicesU; j++) {
            const u = (j / slicesU) * Math.PI * 2.0;

            // Mathematical 3D Heart (Julia / Wolfram formulation)
            const px = (15.0 * Math.sin(u) - 4.0 * Math.sin(3.0 * u)) * sinV;
            const pz = (15.0 * Math.cos(u) - 5.0 * Math.cos(2.0 * u) - 2.0 * Math.cos(3.0 * u) - Math.cos(4.0 * u)) * sinV;

            const x = px * scale;
            // Center vertically so (0,0,0) is in center of mass (pz center is ~ -3.25)
            const y = (pz + 3.25) * scale;

            vertices.push(x, y, z);
            uvs.push(j / slicesU, i / stacksV);
        }
    }

    // Pole 1: back pole (-Z)
    const backPoleIdx = vertices.length / 3;
    vertices.push(0, 0, -baseDepth * scale);
    uvs.push(0.5, 1.0);

    // 1. Front pole fan
    for (let j = 0; j < slicesU; j++) {
        const nextJ = (j + 1) % slicesU;
        indices.push(frontPoleIdx, 1 + nextJ, 1 + j);
    }

    // 2. Middle quads
    for (let i = 1; i < stacksV - 1; i++) {
        const rowStart = 1 + (i - 1) * slicesU;
        const nextRowStart = 1 + i * slicesU;
        for (let j = 0; j < slicesU; j++) {
            const nextJ = (j + 1) % slicesU;
            const a = rowStart + j;
            const b = nextRowStart + j;
            const c = nextRowStart + nextJ;
            const d = rowStart + nextJ;

            indices.push(a, b, d);
            indices.push(b, c, d);
        }
    }

    // 3. Back pole fan
    const lastRowStart = 1 + (stacksV - 2) * slicesU;
    for (let j = 0; j < slicesU; j++) {
        const nextJ = (j + 1) % slicesU;
        indices.push(backPoleIdx, lastRowStart + j, lastRowStart + nextJ);
    }

    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    return geo;
}

// -----------------------------------------------------------------------------
// Compatibility Shader Export
// -----------------------------------------------------------------------------
export const HeartGlowShader = {
    uniforms: {
        uTime: { value: 0.0 },
        uBass: { value: 0.0 },
        uBeatPulse: { value: 0.0 }
    },
    vertexShader: `void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `void main() { gl_FragColor = vec4(1.0, 0.0, 0.2, 1.0); }`
};

// -----------------------------------------------------------------------------
// Wet Asphalt Rain Floor Shader Material
// -----------------------------------------------------------------------------
export const WetAsphaltShader = {
    uniforms: {
        uTime: { value: 0.0 },
        uBass: { value: 0.0 },
        uHeartPos: { value: new THREE.Vector3(0, 0.85, 0) },
        uHeartColor: { value: new THREE.Color(0xd2152b) },
        uHeartScale: { value: 1.0 },
        uRainIntensity: { value: 1.0 }
    },
    vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldPos;

        void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
        }
    `,
    fragmentShader: `
        uniform float uTime;
        uniform float uBass;
        uniform vec3 uHeartPos;
        uniform vec3 uHeartColor;
        uniform float uHeartScale;
        uniform float uRainIntensity;

        varying vec2 vUv;
        varying vec3 vWorldPos;

        float ripple(vec2 uv, float t) {
            vec2 p = uv * 32.0;
            float d = length(fract(p) - 0.5);
            float ring = sin(d * 22.0 - t * 5.0);
            return smoothstep(0.72, 0.96, ring) * 0.14;
        }

        void main() {
            float distToHeart = length(vWorldPos.xz - uHeartPos.xz);
            float heartReflection = exp(-distToHeart * (0.42 / max(0.5, uHeartScale)));

            vec3 asphaltBase = vec3(0.022, 0.025, 0.035);
            float rip = ripple(vUv, uTime) * uRainIntensity;

            // Red heart glow reflection on wet pavement
            vec3 reflectedHeart = uHeartColor * (heartReflection * (0.75 + 0.45 * uHeartScale + uBass * 0.35 + rip));

            // Warm spotlight ground reflection pool
            float spotGroundDist = length(vWorldPos.xz - vec2(0.4, 0.2));
            float spotPool = exp(-spotGroundDist * 0.5) * 0.28;
            vec3 spotLightReflect = vec3(1.0, 0.95, 0.88) * spotPool;

            vec3 color = asphaltBase + reflectedHeart + spotLightReflect;
            gl_FragColor = vec4(color, 1.0);
        }
    `
};

// -----------------------------------------------------------------------------
// High-Definition Particle Textures (128x128)
// 1. Soft Satin Red Molecule (Spherical core with subtle orbital rings)
// 2. Right-Side-Up Red Heart (Solid crisp cardioid silhouette with soft satin shading)
// -----------------------------------------------------------------------------
function generateMoleculeTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);

    const cx = 64, cy = 64;

    // Rich crimson molecule sphere (calm satin sheen, no blinding white neon core)
    const grad = ctx.createRadialGradient(cx, cy, 6, cx, cy, 46);
    grad.addColorStop(0, '#e6243c');
    grad.addColorStop(0.35, '#c8182e');
    grad.addColorStop(0.80, '#8c0c1b');
    grad.addColorStop(1, 'rgba(140, 12, 27, 0.0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 46, 0, Math.PI * 2);
    ctx.fill();

    // Subtle orbital valence rings
    ctx.strokeStyle = 'rgba(255, 160, 180, 0.60)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 52, 20, -Math.PI / 4, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 130, 150, 0.40)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 52, 20, Math.PI / 4, 0, Math.PI * 2);
    ctx.stroke();

    const texture = new THREE.CanvasTexture(canvas);
    texture.flipY = false;
    texture.needsUpdate = true;
    return texture;
}

function generateHeartParticleTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);

    const cx = 64, cy = 60;

    // Strictly Right-Side-Up Cardioid Silhouette:
    // With flipY = false, canvas row 0 maps to top of sprite (lobes) and row 128 to bottom (tip)
    ctx.beginPath();
    ctx.moveTo(cx, cy + 44);
    ctx.bezierCurveTo(cx - 52, cy + 14, cx - 52, cy - 38, cx, cy - 18);
    ctx.bezierCurveTo(cx + 52, cy - 38, cx + 52, cy + 14, cx, cy + 44);
    ctx.closePath();

    // Rich satin crimson gradient (matching video prop tone)
    const grad = ctx.createRadialGradient(cx, cy - 8, 6, cx, cy, 52);
    grad.addColorStop(0, '#e6243c');
    grad.addColorStop(0.32, '#d8152e');
    grad.addColorStop(0.78, '#8c0a18');
    grad.addColorStop(1, 'rgba(140, 10, 24, 0.0)');

    ctx.fillStyle = grad;
    ctx.fill();

    // Clean subtle edge
    ctx.strokeStyle = 'rgba(255, 150, 170, 0.55)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    const texture = new THREE.CanvasTexture(canvas);
    texture.flipY = false;
    texture.needsUpdate = true;
    return texture;
}

function generateCircularBokehTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, 64, 64);
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    grad.addColorStop(0.4, 'rgba(255, 230, 180, 0.6)');
    grad.addColorStop(0.85, 'rgba(255, 170, 80, 0.15)');
    grad.addColorStop(1, 'rgba(255, 170, 80, 0.0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(32, 32, 30, 0, Math.PI * 2);
    ctx.fill();

    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    return texture;
}

// -----------------------------------------------------------------------------
// Right-Side-Up Morphing Particle Shader (Normal Blending, Calm Satin Red)
// Floor molecules (with orbital rings) -> Mid-air transformation -> Upper hearts
// -----------------------------------------------------------------------------
const MorphParticleShader = {
    uniforms: {
        uMoleculeTex: { value: null },
        uHeartTex: { value: null },
        uTime: { value: 0.0 },
        uBass: { value: 0.0 }
    },
    vertexShader: `
        uniform float uTime;
        uniform float uBass;
        attribute float aScale;
        attribute float aPhase;
        
        varying float vWorldY;
        varying float vPhase;

        void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldY = wp.y;
            vPhase = aPhase;

            // Height-based progress from floor (-2.7) to top (6.0)
            float normH = clamp((wp.y + 2.7) / 8.5, 0.0, 1.0);
            
            // Starts compact on the floor as a molecule, blossoms slightly into heart
            float blossom = 0.90 + normH * 0.40;
            float pSize = aScale * blossom * (1.0 + uBass * 0.12);

            vec4 mvPosition = viewMatrix * wp;
            gl_PointSize = pSize * (360.0 / -mvPosition.z);
            gl_Position = projectionMatrix * mvPosition;
        }
    `,
    fragmentShader: `
        uniform sampler2D uMoleculeTex;
        uniform sampler2D uHeartTex;
        uniform float uTime;
        
        varying float vWorldY;
        varying float vPhase;

        void main() {
            // flipY = false on CanvasTexture ensures gl_PointCoord (0 at top, 1 at bottom)
            // maps directly to the right-side-up orientation: lobes at top, tip at bottom
            vec2 uv = gl_PointCoord;

            // Distinct height morph:
            // At floor (vWorldY <= -1.8): morph = 0.0 (pure molecule)
            // Transition between -1.8 and 2.5: smoothly blossoms into a heart shape
            // Upper screen (vWorldY >= 2.5): morph = 1.0 (pure heart)
            float morph = smoothstep(-1.8, 2.5, vWorldY);

            vec4 colMol = texture2D(uMoleculeTex, uv);
            vec4 colHrt = texture2D(uHeartTex, uv);

            vec4 blended = mix(colMol, colHrt, morph);

            // Calm, peaceful shimmer
            float shimmer = 0.95 + 0.05 * sin(uTime * 1.5 + vPhase * 6.28);

            // Soft satin red alpha: never blinding neon, perfectly transparent
            gl_FragColor = vec4(blended.rgb * shimmer, blended.a * 0.65);
        }
    `
};

// -----------------------------------------------------------------------------
// Main Scene Factory: createAnotherChanceScene
// -----------------------------------------------------------------------------
export function createAnotherChanceScene(parentGroup, { camera, renderer, scene }) {
    const sceneGroup = new THREE.Group();
    parentGroup.add(sceneGroup);

    let config = {
        heartColor: '#d2152b',
        heartGlow: '#ff3366',
        cityNightTone: 'nyc_rain',
        heartbeatIntensity: 1.0,
        rainReflections: true,
        bokehOrbs: true,
        steamVents: true,
        rotationSpeed: 1.0
    };

    // -------------------------------------------------------------------------
    // 1. Solid, Smooth Sculptural 3D Red Heart Mesh (Matching original music video)
    // Completely smooth surface with ZERO inside graphics, folds, or wireframes
    // -------------------------------------------------------------------------
    const heartGeo = createVolumetricHeartGeometry(128, 96);
    const heartMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(0xd2152b), // Iconic Roger Sanchez red from video prop
        roughness: 0.34,                  // Smooth semi-gloss / satin finish
        metalness: 0.03,                  // Non-metallic fiberglass prop
        side: THREE.FrontSide
    });

    const heartMesh = new THREE.Mesh(heartGeo, heartMat);
    heartMesh.position.set(0, 0.85, 0);
    sceneGroup.add(heartMesh);

    // -------------------------------------------------------------------------
    // 2. Focused External Streetlight & Fill Illumination (No inside lights)
    // Creates the natural highlight on the curved shoulder seen in the photo
    // -------------------------------------------------------------------------
    const spotPos = new THREE.Vector3(-3.5, 7.0, 4.5);
    const spotTarget = new THREE.Object3D();
    spotTarget.position.set(0, 0.85, 0);
    sceneGroup.add(spotTarget);

    const realSpotLight = new THREE.SpotLight(0xfff5ee, 10.0, 35.0, Math.PI / 3.6, 0.55, 1.0);
    realSpotLight.position.copy(spotPos);
    realSpotLight.target = spotTarget;
    sceneGroup.add(realSpotLight);

    // Front-right fill light so the other side stays rich, smooth, and legible
    const fillLight = new THREE.DirectionalLight(0xffe4e8, 1.3);
    fillLight.position.set(3.5, 3.0, 3.5);
    sceneGroup.add(fillLight);

    // Soft ambient night sky light
    const hemiLight = new THREE.HemisphereLight(0x403c4c, 0x18151f, 0.95);
    sceneGroup.add(hemiLight);

    // -------------------------------------------------------------------------
    // 3. Wet Asphalt Rain Floor Plane (Safely 2.15+ units below heart)
    // -------------------------------------------------------------------------
    const floorGeo = new THREE.PlaneGeometry(80, 80, 32, 32);
    const floorMat = new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.clone(WetAsphaltShader.uniforms),
        vertexShader: WetAsphaltShader.vertexShader,
        fragmentShader: WetAsphaltShader.fragmentShader
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2.0;
    floorMesh.position.set(0, -2.8, 0);
    sceneGroup.add(floorMesh);

    // -------------------------------------------------------------------------
    // 4. Subtle, Sparse Morphing Particles (Floor Molecules -> Upper Hearts)
    // -------------------------------------------------------------------------
    const emberCount = 16; // Calm sparse count: only 3-5 visible at once
    const emberGeo = new THREE.BufferGeometry();
    const emberPos = new Float32Array(emberCount * 3);
    const emberVel = new Float32Array(emberCount * 3);
    const emberScales = new Float32Array(emberCount);
    const emberPhases = new Float32Array(emberCount);

    const moleculeTex = generateMoleculeTexture();
    const heartTex = generateHeartParticleTexture();

    // Helper: spawn particles strictly outside the front corridor of the heart
    // (left flank, right flank, or background depth) so the 3D heart's surface is 100% unobstructed
    function getParticleClearancePos() {
        const side = Math.random();
        let x, z;
        if (side < 0.45) {
            // Left flank
            x = -2.8 - Math.random() * 3.5;
            z = (Math.random() - 0.5) * 4.0;
        } else if (side < 0.90) {
            // Right flank
            x = 2.8 + Math.random() * 3.5;
            z = (Math.random() - 0.5) * 4.0;
        } else {
            // Deep background behind heart
            x = (Math.random() - 0.5) * 5.0;
            z = -2.5 - Math.random() * 3.0;
        }
        return { x, z };
    }

    // Stagger particles across height on start so the scene is already populated
    for (let e = 0; e < emberCount; e++) {
        const p = getParticleClearancePos();
        emberPos[e * 3] = p.x;
        // Distribute from floor (-2.7) up to 5.8
        emberPos[e * 3 + 1] = -2.7 + (e / emberCount) * 8.8;
        emberPos[e * 3 + 2] = p.z;

        emberVel[e * 3] = (Math.random() - 0.5) * 0.12;
        emberVel[e * 3 + 1] = 0.55 + Math.random() * 0.50; // Gentle upward ascent
        emberVel[e * 3 + 2] = (Math.random() - 0.5) * 0.12;

        emberScales[e] = 0.85 + Math.random() * 0.35;
        emberPhases[e] = Math.random();
    }

    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    emberGeo.setAttribute('aScale', new THREE.BufferAttribute(emberScales, 1));
    emberGeo.setAttribute('aPhase', new THREE.BufferAttribute(emberPhases, 1));

    const emberMat = new THREE.ShaderMaterial({
        uniforms: {
            uMoleculeTex: { value: moleculeTex },
            uHeartTex: { value: heartTex },
            uTime: { value: 0.0 },
            uBass: { value: 0.0 }
        },
        vertexShader: MorphParticleShader.vertexShader,
        fragmentShader: MorphParticleShader.fragmentShader,
        transparent: true,
        blending: THREE.NormalBlending, // Soft natural alpha blending, no blinding neon
        depthWrite: false
    });

    const emberPoints = new THREE.Points(emberGeo, emberMat);
    sceneGroup.add(emberPoints);

    // -------------------------------------------------------------------------
    // 5. Sodium Streetlight Bokeh Orbs (Circular, Soft, Non-blocky)
    // -------------------------------------------------------------------------
    const bokehCount = 55;
    const bokehGeo = new THREE.BufferGeometry();
    const bokehPos = new Float32Array(bokehCount * 3);
    const bokehCol = new Float32Array(bokehCount * 3);

    for (let k = 0; k < bokehCount; k++) {
        bokehPos[k * 3] = (Math.random() - 0.5) * 36.0;
        bokehPos[k * 3 + 1] = -1.0 + Math.random() * 12.0;
        bokehPos[k * 3 + 2] = -4.0 - Math.random() * 20.0;

        const isSodium = Math.random() < 0.7;
        if (isSodium) {
            bokehCol[k * 3] = 1.0;
            bokehCol[k * 3 + 1] = 0.68;
            bokehCol[k * 3 + 2] = 0.25;
        } else {
            bokehCol[k * 3] = 0.25;
            bokehCol[k * 3 + 1] = 0.82;
            bokehCol[k * 3 + 2] = 1.0;
        }
    }

    bokehGeo.setAttribute('position', new THREE.BufferAttribute(bokehPos, 3));
    bokehGeo.setAttribute('color', new THREE.BufferAttribute(bokehCol, 3));
    const circularBokehTex = generateCircularBokehTexture();
    const bokehMat = new THREE.PointsMaterial({
        size: 1.5,
        map: circularBokehTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.35,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const bokehPoints = new THREE.Points(bokehGeo, bokehMat);
    sceneGroup.add(bokehPoints);

    // -------------------------------------------------------------------------
    // 6. Atmospheric Subway Steam Vents
    // -------------------------------------------------------------------------
    const steamVentGroup = new THREE.Group();
    sceneGroup.add(steamVentGroup);

    const steamPuffCount = 60;
    const steamGeo = new THREE.BufferGeometry();
    const steamPos = new Float32Array(steamPuffCount * 3);
    const ventOrigins = [
        new THREE.Vector3(-4.5, -2.8, 1.0),
        new THREE.Vector3(5.0, -2.8, -1.5),
        new THREE.Vector3(-6.5, -2.8, -2.5),
        new THREE.Vector3(7.0, -2.8, 2.0)
    ];

    for (let s = 0; s < steamPuffCount; s++) {
        const vo = ventOrigins[s % ventOrigins.length];
        steamPos[s * 3] = vo.x + (Math.random() - 0.5) * 0.5;
        steamPos[s * 3 + 1] = vo.y + Math.random() * 3.2;
        steamPos[s * 3 + 2] = vo.z + (Math.random() - 0.5) * 0.5;
    }

    steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPos, 3));
    const steamMat = new THREE.PointsMaterial({
        size: 1.8,
        map: circularBokehTex,
        color: 0xffa0b0,
        transparent: true,
        opacity: 0.12,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const steamPoints = new THREE.Points(steamGeo, steamMat);
    steamVentGroup.add(steamPoints);

    // -------------------------------------------------------------------------
    // Animation Loop: Heart Swell Cycle (Small to Large) & Clearly Visible Morphing Particles
    // -------------------------------------------------------------------------
    let smoothBass = 0.0;

    function update(delta, elapsedTime, audio) {
        // 1. Slow Resting Heartbeat Pulse (~45 BPM = 0.75 Hz)
        const slowBeatRate = 0.75;
        const beatProgress = (elapsedTime * slowBeatRate) % 1.0;

        const p1 = Math.exp(-Math.pow(beatProgress, 2.0) * 45.0);
        const p2 = Math.exp(-Math.pow(beatProgress - 0.28, 2.0) * 60.0) * 0.5;
        const slowPulse = (p1 + p2) * config.heartbeatIntensity;

        // Smooth audio bass
        const bassIn = audio ? (audio.bass || 0.0) : 0.0;
        smoothBass += (bassIn - smoothBass) * Math.min(1.0, delta * 12.0);

        const effectivePulse = slowPulse + smoothBass * 0.25;

        // 2. Continuous Macro Swell Cycle: Heart smoothly grows from small to large and back down
        // Full gentle breathing wave over ~18 seconds
        const swellPeriod = 18.0;
        const swellFactor = (1.0 - Math.cos((elapsedTime / swellPeriod) * Math.PI * 2.0)) * 0.5; // 0.0 to 1.0
        // Scale ranges from 0.48 (small in distance) up to 1.35 (large & majestic)
        const macroScale = 0.48 + swellFactor * 0.87;
        const currentScale = macroScale * (1.0 + effectivePulse * 0.10);
        heartMesh.scale.set(currentScale, currentScale, currentScale);

        // 3. Slow, Majestic Continuous 3D Rotation
        const rotSpeed = 0.20 * config.rotationSpeed;
        heartMesh.rotation.y = elapsedTime * rotSpeed;
        heartMesh.rotation.x = Math.sin(elapsedTime * 0.18) * 0.06;
        heartMesh.rotation.z = Math.cos(elapsedTime * 0.14) * 0.04;

        // Gentle floating levitation safely above the floor
        heartMesh.position.y = 0.85 + Math.sin(elapsedTime * 0.7) * 0.08 + effectivePulse * 0.03;

        // Floor shader update with current heart scale
        floorMat.uniforms.uTime.value = elapsedTime;
        floorMat.uniforms.uBass.value = smoothBass;
        floorMat.uniforms.uHeartScale.value = macroScale;
        floorMat.uniforms.uHeartPos.value.copy(heartMesh.position);

        // 4. Animate Clearly Discernible Rising Particles (Floor molecules -> hearts at top -> off-screen reset)
        const emberPositions = emberGeo.attributes.position.array;
        for (let e = 0; e < emberCount; e++) {
            emberPositions[e * 3] += (emberVel[e * 3] + Math.sin(elapsedTime * 1.4 + e) * 0.04) * delta;
            emberPositions[e * 3 + 1] += emberVel[e * 3 + 1] * delta * (1.0 + smoothBass * 0.35);
            emberPositions[e * 3 + 2] += (emberVel[e * 3 + 2] + Math.cos(elapsedTime * 1.4 + e) * 0.04) * delta;

            // Keep particles away from the front of the heart so the 3D heart surface remains 100% clean and unobstructed
            if (Math.abs(emberPositions[e * 3]) < 2.5 && emberPositions[e * 3 + 2] > -1.5) {
                if (emberPositions[e * 3] >= 0) {
                    emberPositions[e * 3] = 2.8 + Math.random() * 0.5;
                } else {
                    emberPositions[e * 3] = -2.8 - Math.random() * 0.5;
                }
            }

            // When floating off the top of the screen (y > 6.2), reset back to the floor outside the heart
            if (emberPositions[e * 3 + 1] > 6.2) {
                const p = getParticleClearancePos();
                emberPositions[e * 3] = p.x;
                emberPositions[e * 3 + 1] = -2.75 - Math.random() * 0.35; // Start on the floor
                emberPositions[e * 3 + 2] = p.z;
            }
        }
        emberGeo.attributes.position.needsUpdate = true;
        emberMat.uniforms.uTime.value = elapsedTime;
        emberMat.uniforms.uBass.value = smoothBass;

        // 5. Animate subway steam vents
        if (config.steamVents) {
            steamPoints.visible = true;
            const steamPositions = steamGeo.attributes.position.array;
            for (let s = 0; s < steamPuffCount; s++) {
                steamPositions[s * 3 + 1] += delta * 1.2;
                steamPositions[s * 3] += Math.sin(elapsedTime * 1.8 + s) * delta * 0.16;
                if (steamPositions[s * 3 + 1] > 1.8) {
                    const vo = ventOrigins[s % ventOrigins.length];
                    steamPositions[s * 3] = vo.x + (Math.random() - 0.5) * 0.5;
                    steamPositions[s * 3 + 1] = vo.y;
                    steamPositions[s * 3 + 2] = vo.z + (Math.random() - 0.5) * 0.5;
                }
            }
            steamGeo.attributes.position.needsUpdate = true;
        } else {
            steamPoints.visible = false;
        }

        // 6. Animate soft bokeh discs
        if (config.bokehOrbs) {
            bokehPoints.visible = true;
            bokehPoints.rotation.y = elapsedTime * 0.025;
        } else {
            bokehPoints.visible = false;
        }
    }

    // -------------------------------------------------------------------------
    // Configuration & Presets Handler
    // -------------------------------------------------------------------------
    function updateConfig(newConfig = {}) {
        config = { ...config, ...newConfig };

        if (config.heartColor) {
            const c = new THREE.Color(config.heartColor);
            heartMat.color.copy(c);
            floorMat.uniforms.uHeartColor.value.copy(c);
            emberMat.uniforms.uColor.value.copy(c);
        }

        if (typeof config.heartbeatIntensity === 'number') {
            config.heartbeatIntensity = Math.max(0.1, Math.min(3.0, config.heartbeatIntensity));
        }

        if (config.cityNightTone === 'warm_sodium') {
            bokehMat.color.setHex(0xffaa00);
            steamMat.color.setHex(0xffc080);
        } else if (config.cityNightTone === 'times_square') {
            bokehMat.color.setHex(0x00ffff);
            steamMat.color.setHex(0xff00ff);
        } else if (config.cityNightTone === 'subway_neon') {
            bokehMat.color.setHex(0x00ff88);
            steamMat.color.setHex(0x2288ff);
        } else {
            // 'nyc_rain' default
            bokehMat.color.setHex(0xffd866);
            steamMat.color.setHex(0xffa0b0);
        }

        floorMat.uniforms.uRainIntensity.value = config.rainReflections ? 1.0 : 0.0;
    }

    return {
        group: sceneGroup,
        update,
        updateConfig,
        getConfig: () => ({ ...config }),
        heartMesh,
        heartMat,
        realSpotLight
    };
}
