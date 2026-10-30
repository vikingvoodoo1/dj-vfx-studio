// =============================================================================
// ANOTHER CHANCE (FX 25 / SCENE 25) — ROGER SANCHEZ TRIBUTE
// 3D Volumetric Red Heart with Ray-Shaded Spotlight, Slow Rotation & Deep Pulse.
// Features:
//   - Volumetric 3D organic heart geometry with plump lobes and smooth continuous curvature.
//   - Overhead spotlight with visible volumetric light rays / beam casting specular glints.
//   - Slow, majestic continuous 3D rotation and resting deep physiological heartbeat.
//   - Reflective wet asphalt rain floor, soft circular sodium bokeh & rising steam vents.
//   - Clean visual aesthetic with zero blocky graphics and zero text banner overlays.
// =============================================================================

import * as THREE from 'three';

// -----------------------------------------------------------------------------
// Procedural Volumetric 3D Heart Geometry Generator
// Watertight, plump, organic 3D manifold with smooth normals and rich volume
// -----------------------------------------------------------------------------
function createVolumetricHeartGeometry(segmentsU = 96, segmentsV = 64) {
    const geometry = new THREE.BufferGeometry();
    const vertices = [];
    const normals = [];
    const uvs = [];
    const indices = [];

    // Parametric coordinates:
    // i in [0..segmentsU]: t in [-PI..PI] traces the 2D heart contour
    // j in [0..segmentsV]: theta in [0..PI] traces from front pole (0) -> equator rim (PI/2) -> back pole (PI)
    for (let j = 0; j <= segmentsV; j++) {
        const theta = (j / segmentsV) * Math.PI;
        const sinTheta = Math.sin(theta);
        const cosTheta = Math.cos(theta);

        for (let i = 0; i <= segmentsU; i++) {
            const t = (i / segmentsU) * Math.PI * 2.0 - Math.PI;

            const sinT = Math.sin(t);
            const cosT = Math.cos(t);

            // Cardioid heart curve with vertical offset so center of mass is at (0, 0)
            const x2d = 16.0 * Math.pow(sinT, 3.0);
            const y2d = 13.0 * cosT - 5.0 * Math.cos(2.0 * t) - 2.0 * Math.cos(3.0 * t) - Math.cos(4.0 * t) + 2.5;

            // Base scale factor
            const scale = 0.22;

            // r controls expansion in the XY plane from the front/back poles (r=0 at poles, r=1 at equator rim)
            const r = sinTheta;

            // Lobe weight: upper lobes (y2d > 0) are extra plump and rounded, bottom tip tapers smoothly
            const lobeFactor = 1.0 + 0.32 * Math.max(0.0, y2d / 16.0);

            // True 3D depth thickness
            const zDepth = cosTheta * (4.2 * scale * lobeFactor);

            const x = x2d * scale * r;
            const y = y2d * scale * r;
            const z = zDepth;

            vertices.push(x, y, z);
            uvs.push(i / segmentsU, j / segmentsV);
        }
    }

    // Grid indices for quad patches
    for (let j = 0; j < segmentsV; j++) {
        for (let i = 0; i < segmentsU; i++) {
            const a = j * (segmentsU + 1) + i;
            const b = (j + 1) * (segmentsU + 1) + i;
            const c = (j + 1) * (segmentsU + 1) + (i + 1);
            const d = j * (segmentsU + 1) + (i + 1);

            indices.push(a, b, d);
            indices.push(b, c, d);
        }
    }

    geometry.setIndex(indices);
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.computeVertexNormals();

    return geometry;
}

// -----------------------------------------------------------------------------
// Ray-Shaded 3D Heart Material
// Dynamic spotlight ray shading with sharp specular glints, soft velvet falloff & Fresnel
// -----------------------------------------------------------------------------
export const HeartGlowShader = {
    uniforms: {
        uTime: { value: 0.0 },
        uBass: { value: 0.0 },
        uBeatPulse: { value: 0.0 },
        uHeartColor: { value: new THREE.Color(0xff0844) },
        uGlowColor: { value: new THREE.Color(0xff3366) },
        uSpotLightPos: { value: new THREE.Vector3(2.5, 7.5, 3.8) },
        uSpotLightDir: { value: new THREE.Vector3(-0.35, -0.9, -0.4).normalize() },
        uSpotColor: { value: new THREE.Color(0xfff3e6) },
        uCoreLight: { value: 1.0 },
        uFresnelPower: { value: 2.4 }
    },
    vertexShader: `
        uniform float uTime;
        uniform float uBass;
        uniform float uBeatPulse;

        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        varying vec3 vWorldPos;

        void main() {
            vUv = uv;
            vec3 transformed = position;

            // Slow, deep organic systolic pulsation across the 3D surface
            float musclePump = uBeatPulse * 0.14 + uBass * 0.08;
            transformed += normal * musclePump * (0.85 + 0.15 * sin(uTime * 2.0 + position.y * 1.5));

            vec4 worldPosition = modelMatrix * vec4(transformed, 1.0);
            vWorldPos = worldPosition.xyz;
            vNormal = normalize(mat3(modelMatrix) * normal);
            vViewDir = normalize(cameraPosition - worldPosition.xyz);

            gl_Position = projectionMatrix * viewMatrix * worldPosition;
        }
    `,
    fragmentShader: `
        uniform float uTime;
        uniform float uBass;
        uniform float uBeatPulse;
        uniform vec3 uHeartColor;
        uniform vec3 uGlowColor;
        uniform vec3 uSpotLightPos;
        uniform vec3 uSpotLightDir;
        uniform vec3 uSpotColor;
        uniform float uCoreLight;
        uniform float uFresnelPower;

        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        varying vec3 vWorldPos;

        void main() {
            // 1. Dynamic Spotlight Ray calculation
            vec3 spotVec = uSpotLightPos - vWorldPos;
            float spotDist = length(spotVec);
            vec3 lightDir = normalize(spotVec);

            // Spot cone angle falloff
            float spotEffect = dot(-lightDir, normalize(uSpotLightDir));
            float spotCutoff = 0.65;
            float spotFactor = smoothstep(spotCutoff, spotCutoff + 0.18, spotEffect);

            // Distance attenuation
            float atten = 1.0 / (1.0 + 0.04 * spotDist + 0.012 * spotDist * spotDist);

            // 2. Diffuse shading from spotlight ray
            float NdotL = max(0.0, dot(vNormal, lightDir));
            vec3 spotDiffuse = uSpotColor * (NdotL * spotFactor * atten * 1.8);

            // 3. High-Gloss Specular Ray Glints (sweeping as the heart slowly rotates)
            vec3 halfVector = normalize(lightDir + vViewDir);
            float specSharp = pow(max(0.0, dot(vNormal, halfVector)), 42.0);
            float specSoft = pow(max(0.0, dot(vNormal, halfVector)), 12.0) * 0.45;
            vec3 specularGlint = uSpotColor * ((specSharp * 1.35 + specSoft) * spotFactor * atten);

            // 4. View-angle Fresnel rim glow (velvety deep subsurface edge)
            float NdotV = max(0.0, dot(vNormal, vViewDir));
            float fresnel = pow(1.0 - NdotV, uFresnelPower);

            // 5. Deep internal systolic arterial pulse
            float arterialFlow = sin(vWorldPos.y * 5.0 - uTime * 3.5) * 0.5 + 0.5;
            float internalHeat = (uBeatPulse * 0.6 + uBass * 0.35) * arterialFlow;

            // 6. Ambient fill light so the dark side remains rich and legible in 3D
            vec3 ambientLight = uHeartColor * 0.32;

            // Composite final velvet & ray-shaded heart
            vec3 baseTone = mix(uHeartColor * 0.5, uHeartColor, NdotL * 0.7 + 0.3);
            vec3 rimColor = uGlowColor * (fresnel * 1.5 + internalHeat * 0.5);

            vec3 finalColor = baseTone + spotDiffuse * uHeartColor + specularGlint + rimColor + ambientLight;

            // Gentle radiant warmth on heavy bass swells
            finalColor += uGlowColor * (uBeatPulse * 0.28);

            gl_FragColor = vec4(finalColor, 1.0);
        }
    `
};

// -----------------------------------------------------------------------------
// Volumetric Spotlight Ray Cone Shader Material
// Visible atmospheric ray beam shining from the spotlight onto the heart
// -----------------------------------------------------------------------------
const VolumetricRayShader = {
    uniforms: {
        uTime: { value: 0.0 },
        uRayColor: { value: new THREE.Color(0xfff5ea) },
        uRayIntensity: { value: 0.42 }
    },
    vertexShader: `
        varying vec3 vWorldPos;
        varying vec3 vNormal;
        varying vec2 vUv;

        void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            vNormal = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * wp;
        }
    `,
    fragmentShader: `
        uniform float uTime;
        uniform vec3 uRayColor;
        uniform float uRayIntensity;

        varying vec3 vWorldPos;
        varying vec3 vNormal;
        varying vec2 vUv;

        void main() {
            // Vertical beam fade (strongest near top spotlight, fading out toward floor)
            float vertFade = smoothstep(0.02, 0.4, vUv.y) * smoothstep(1.0, 0.75, vUv.y);

            // Radial edge softness
            float edgeFade = sin(vUv.y * 3.14159);

            // Ethereal drifting dust streaks inside the ray cone
            float dustStream = sin(vWorldPos.y * 3.0 - uTime * 0.9) * cos(vWorldPos.x * 2.5 + uTime * 0.6);
            float dustAlpha = 0.85 + 0.15 * dustStream;

            float alpha = vertFade * edgeFade * uRayIntensity * dustAlpha;
            gl_FragColor = vec4(uRayColor, alpha);
        }
    `
};

// -----------------------------------------------------------------------------
// Wet Asphalt Rain Floor Shader Material
// -----------------------------------------------------------------------------
export const WetAsphaltShader = {
    uniforms: {
        uTime: { value: 0.0 },
        uBass: { value: 0.0 },
        uHeartPos: { value: new THREE.Vector3(0, 0.5, 0) },
        uHeartColor: { value: new THREE.Color(0xff0844) },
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
        uniform float uRainIntensity;

        varying vec2 vUv;
        varying vec3 vWorldPos;

        // Procedural ripple noise
        float ripple(vec2 uv, float t) {
            vec2 p = uv * 32.0;
            float d = length(fract(p) - 0.5);
            float ring = sin(d * 22.0 - t * 5.0);
            return smoothstep(0.72, 0.96, ring) * 0.14;
        }

        void main() {
            // Distance from center heart
            float distToHeart = length(vWorldPos.xz - uHeartPos.xz);
            float heartReflection = exp(-distToHeart * 0.38);

            // Deep dark asphalt base with soft moody sheen
            vec3 asphaltBase = vec3(0.025, 0.028, 0.038);

            // Rain ripple perturbation
            float rip = ripple(vUv, uTime) * uRainIntensity;

            // Red heart glow pooling on wet ground
            vec3 reflectedHeart = uHeartColor * heartReflection * (1.1 + uBass * 0.4 + rip);

            // Warm spotlight ray pool on floor under the heart
            float spotGroundDist = length(vWorldPos.xz - vec2(0.3, 0.0));
            float spotPool = exp(-spotGroundDist * 0.45) * 0.28;
            vec3 spotLightReflect = vec3(1.0, 0.95, 0.88) * spotPool;

            vec3 color = asphaltBase + reflectedHeart + spotLightReflect;
            gl_FragColor = vec4(color, 1.0);
        }
    `
};

// -----------------------------------------------------------------------------
// Floating Heart Ember Canvas Texture Generator (Smooth circular glow)
// -----------------------------------------------------------------------------
function generateHeartParticleTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, 64, 64);

    const cx = 32, cy = 30;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 18);
    ctx.bezierCurveTo(cx - 22, cy + 6, cx - 22, cy - 14, cx, cy - 7);
    ctx.bezierCurveTo(cx + 22, cy - 14, cx + 22, cy + 6, cx, cy + 18);
    ctx.closePath();

    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 22);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.35, 'rgba(255, 60, 110, 0.9)');
    grad.addColorStop(0.75, 'rgba(255, 8, 68, 0.35)');
    grad.addColorStop(1, 'rgba(255, 8, 68, 0.0)');

    ctx.fillStyle = grad;
    ctx.fill();

    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    return texture;
}

// -----------------------------------------------------------------------------
// Soft Circular Bokeh Orb Canvas Texture (Anti-blocky circular disc)
// -----------------------------------------------------------------------------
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
// Main Scene Factory: createAnotherChanceScene
// -----------------------------------------------------------------------------
export function createAnotherChanceScene(parentGroup, { camera, renderer, scene }) {
    const sceneGroup = new THREE.Group();
    parentGroup.add(sceneGroup);

    // Current scene configuration state
    let config = {
        heartColor: '#ff0844',
        heartGlow: '#ff3366',
        cityNightTone: 'nyc_rain',
        heartbeatIntensity: 1.0,
        rainReflections: true,
        bokehOrbs: true,
        steamVents: true,
        spotlightIntensity: 1.0,
        rotationSpeed: 1.0
    };

    // -------------------------------------------------------------------------
    // 1. Volumetric 3D Organic Heart Mesh
    // -------------------------------------------------------------------------
    const heartGeo = createVolumetricHeartGeometry(96, 64);
    const heartMat = new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.clone(HeartGlowShader.uniforms),
        vertexShader: HeartGlowShader.vertexShader,
        fragmentShader: HeartGlowShader.fragmentShader,
        side: THREE.DoubleSide
    });

    const heartMesh = new THREE.Mesh(heartGeo, heartMat);
    heartMesh.position.set(0, 0.5, 0);
    heartMesh.scale.set(1.35, 1.35, 1.35);
    sceneGroup.add(heartMesh);

    // Core point lights inside and around heart
    const heartPointLight = new THREE.PointLight(0xff0844, 3.2, 18.0);
    heartPointLight.position.set(0, 0.5, 1.2);
    sceneGroup.add(heartPointLight);

    const heartAmbientLight = new THREE.PointLight(0xff3366, 1.6, 12.0);
    heartAmbientLight.position.set(0, 0.5, -1.2);
    sceneGroup.add(heartAmbientLight);

    // -------------------------------------------------------------------------
    // 2. Real Overhead SpotLight & Volumetric Ray Beam
    // -------------------------------------------------------------------------
    const spotPos = new THREE.Vector3(2.5, 7.5, 3.8);
    const spotTarget = new THREE.Object3D();
    spotTarget.position.set(0, 0.5, 0);
    sceneGroup.add(spotTarget);

    const realSpotLight = new THREE.SpotLight(0xfff4eb, 8.5, 28.0, Math.PI / 4.8, 0.55, 1.1);
    realSpotLight.position.copy(spotPos);
    realSpotLight.target = spotTarget;
    sceneGroup.add(realSpotLight);

    // Update spot shader uniforms
    const spotDirVec = new THREE.Vector3().subVectors(spotTarget.position, spotPos).normalize();
    heartMat.uniforms.uSpotLightPos.value.copy(spotPos);
    heartMat.uniforms.uSpotLightDir.value.copy(spotDirVec);

    // Volumetric Cone Geometry for visible light rays
    // Cone points from spotlight apex (top) expanding toward the floor
    const rayLength = 11.5;
    const rayTopRadius = 0.25;
    const rayBottomRadius = 4.2;
    const rayConeGeo = new THREE.CylinderGeometry(rayTopRadius, rayBottomRadius, rayLength, 32, 1, true);
    // Align cone so top rim is at local origin
    rayConeGeo.translate(0, -rayLength / 2.0, 0);

    const rayConeMat = new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.clone(VolumetricRayShader.uniforms),
        vertexShader: VolumetricRayShader.vertexShader,
        fragmentShader: VolumetricRayShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false
    });

    const rayConeMesh = new THREE.Mesh(rayConeGeo, rayConeMat);
    rayConeMesh.position.copy(spotPos);
    // Orient cone along spotlight direction
    const upVector = new THREE.Vector3(0, -1, 0);
    const quat = new THREE.Quaternion().setFromUnitVectors(upVector, spotDirVec);
    rayConeMesh.quaternion.copy(quat);
    sceneGroup.add(rayConeMesh);

    // -------------------------------------------------------------------------
    // 3. Outward Expanding Beat Shockwave Ring (Subtle & Clean)
    // -------------------------------------------------------------------------
    const shockRingGeo = new THREE.RingGeometry(0.8, 1.05, 48);
    const shockRingMat = new THREE.MeshBasicMaterial({
        color: 0xff3366,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending
    });
    const shockRingMesh = new THREE.Mesh(shockRingGeo, shockRingMat);
    shockRingMesh.rotation.x = -Math.PI / 2.0;
    shockRingMesh.position.set(0, -2.4, 0);
    sceneGroup.add(shockRingMesh);

    let shockwaveScale = 1.0;
    let shockwaveOpacity = 0.0;

    // -------------------------------------------------------------------------
    // 4. Wet Asphalt Rain Floor Plane
    // -------------------------------------------------------------------------
    const floorGeo = new THREE.PlaneGeometry(80, 80, 32, 32);
    const floorMat = new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.clone(WetAsphaltShader.uniforms),
        vertexShader: WetAsphaltShader.vertexShader,
        fragmentShader: WetAsphaltShader.fragmentShader
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2.0;
    floorMesh.position.set(0, -3.2, 0);
    sceneGroup.add(floorMesh);

    // -------------------------------------------------------------------------
    // 5. Floating Heart Embers Point Cloud
    // -------------------------------------------------------------------------
    const emberCount = 180;
    const emberGeo = new THREE.BufferGeometry();
    const emberPos = new Float32Array(emberCount * 3);
    const emberVel = new Float32Array(emberCount * 3);

    for (let e = 0; e < emberCount; e++) {
        emberPos[e * 3] = (Math.random() - 0.5) * 4.5;
        emberPos[e * 3 + 1] = -2.2 + Math.random() * 8.0;
        emberPos[e * 3 + 2] = (Math.random() - 0.5) * 4.5;

        emberVel[e * 3] = (Math.random() - 0.5) * 0.25;
        emberVel[e * 3 + 1] = 0.35 + Math.random() * 0.9;
        emberVel[e * 3 + 2] = (Math.random() - 0.5) * 0.25;
    }

    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    const heartTex = generateHeartParticleTexture();
    const emberMat = new THREE.PointsMaterial({
        size: 0.42,
        map: heartTex,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const emberPoints = new THREE.Points(emberGeo, emberMat);
    sceneGroup.add(emberPoints);

    // -------------------------------------------------------------------------
    // 6. Sodium Streetlight Bokeh Orbs (Circular, Soft, Non-blocky)
    // -------------------------------------------------------------------------
    const bokehCount = 70;
    const bokehGeo = new THREE.BufferGeometry();
    const bokehPos = new Float32Array(bokehCount * 3);
    const bokehCol = new Float32Array(bokehCount * 3);

    for (let k = 0; k < bokehCount; k++) {
        bokehPos[k * 3] = (Math.random() - 0.5) * 38.0;
        bokehPos[k * 3 + 1] = -1.5 + Math.random() * 14.0;
        bokehPos[k * 3 + 2] = -4.0 - Math.random() * 22.0;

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
        size: 1.6,
        map: circularBokehTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.4,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const bokehPoints = new THREE.Points(bokehGeo, bokehMat);
    sceneGroup.add(bokehPoints);

    // -------------------------------------------------------------------------
    // 7. Atmospheric Subway Steam Vents
    // -------------------------------------------------------------------------
    const steamVentGroup = new THREE.Group();
    sceneGroup.add(steamVentGroup);

    const steamPuffCount = 75;
    const steamGeo = new THREE.BufferGeometry();
    const steamPos = new Float32Array(steamPuffCount * 3);
    const ventOrigins = [
        new THREE.Vector3(-4.5, -3.2, 1.0),
        new THREE.Vector3(5.0, -3.2, -1.5),
        new THREE.Vector3(-6.5, -3.2, -2.5),
        new THREE.Vector3(7.0, -3.2, 2.0)
    ];

    for (let s = 0; s < steamPuffCount; s++) {
        const vo = ventOrigins[s % ventOrigins.length];
        steamPos[s * 3] = vo.x + (Math.random() - 0.5) * 0.5;
        steamPos[s * 3 + 1] = vo.y + Math.random() * 3.5;
        steamPos[s * 3 + 2] = vo.z + (Math.random() - 0.5) * 0.5;
    }

    steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPos, 3));
    const steamMat = new THREE.PointsMaterial({
        size: 2.0,
        map: circularBokehTex,
        color: 0xffa0b0,
        transparent: true,
        opacity: 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const steamPoints = new THREE.Points(steamGeo, steamMat);
    steamVentGroup.add(steamPoints);

    // -------------------------------------------------------------------------
    // Animation & Slow Beat / Majestic Rotation Loop
    // -------------------------------------------------------------------------
    let lastBeatPhase = 0.0;
    let smoothBass = 0.0;

    function update(delta, elapsedTime, audio) {
        // 1. Slow, Deep Resting Heartbeat Rate (~48 slow beats per minute = 0.8 Hz)
        const slowBeatRate = 0.78; // Slow, calming, deep majestic pulse
        const beatProgress = (elapsedTime * slowBeatRate) % 1.0;

        // Physiological "lub-dub" curve (deep primary beat + secondary gentle rebound):
        const p1 = Math.exp(-Math.pow(beatProgress, 2.0) * 45.0);
        const p2 = Math.exp(-Math.pow(beatProgress - 0.28, 2.0) * 60.0) * 0.52;
        const slowPulse = (p1 + p2) * config.heartbeatIntensity;

        // Smooth audio bass
        const bassIn = audio ? (audio.bass || 0.0) : 0.0;
        smoothBass += (bassIn - smoothBass) * Math.min(1.0, delta * 12.0);

        // Effective pulse combining slow heartbeat with subtle audio warmth
        const effectivePulse = slowPulse + smoothBass * 0.35;

        // 2. Slow, Majestic Continuous 3D Rotation
        // Rotates steadily around Y-axis with subtle organic pitch and roll
        const rotSpeed = 0.26 * config.rotationSpeed;
        heartMesh.rotation.y = elapsedTime * rotSpeed;
        heartMesh.rotation.x = Math.sin(elapsedTime * 0.2) * 0.08;
        heartMesh.rotation.z = Math.cos(elapsedTime * 0.16) * 0.05;

        // Subtle slow vertical levitation float
        heartMesh.position.y = 0.5 + Math.sin(elapsedTime * 0.8) * 0.1 + effectivePulse * 0.05;

        // Scale expansion during pulse
        const baseScale = 1.35;
        const scaleVal = baseScale * (1.0 + effectivePulse * 0.18);
        heartMesh.scale.set(scaleVal, scaleVal, scaleVal);

        // 3. Shockwave ring on primary systolic expansion
        if (p1 > 0.82 && lastBeatPhase <= 0.82) {
            shockwaveScale = 1.0;
            shockwaveOpacity = 0.7;
        }
        lastBeatPhase = p1;

        if (shockwaveOpacity > 0.01) {
            shockwaveScale += delta * 6.5;
            shockwaveOpacity -= delta * 1.2;
            shockRingMesh.scale.set(shockwaveScale, shockwaveScale, shockwaveScale);
            shockRingMat.opacity = Math.max(0.0, shockwaveOpacity);
        }

        // 4. Update shader uniforms
        heartMat.uniforms.uTime.value = elapsedTime;
        heartMat.uniforms.uBass.value = smoothBass;
        heartMat.uniforms.uBeatPulse.value = effectivePulse;

        rayConeMat.uniforms.uTime.value = elapsedTime;

        // Point light pulse
        heartPointLight.intensity = 3.0 + effectivePulse * 4.5;
        heartAmbientLight.intensity = 1.5 + smoothBass * 1.8;

        // Floor shader
        floorMat.uniforms.uTime.value = elapsedTime;
        floorMat.uniforms.uBass.value = smoothBass;
        floorMat.uniforms.uHeartPos.value.copy(heartMesh.position);

        // 5. Animate ascending embers
        const emberPositions = emberGeo.attributes.position.array;
        for (let e = 0; e < emberCount; e++) {
            emberPositions[e * 3] += emberVel[e * 3] * delta;
            emberPositions[e * 3 + 1] += emberVel[e * 3 + 1] * delta * (1.0 + smoothBass * 0.6);
            emberPositions[e * 3 + 2] += emberVel[e * 3 + 2] * delta;

            if (emberPositions[e * 3 + 1] > 6.0) {
                emberPositions[e * 3] = (Math.random() - 0.5) * 3.8;
                emberPositions[e * 3 + 1] = -2.2;
                emberPositions[e * 3 + 2] = (Math.random() - 0.5) * 3.8;
            }
        }
        emberGeo.attributes.position.needsUpdate = true;

        // 6. Animate subway steam vents
        if (config.steamVents) {
            steamPoints.visible = true;
            const steamPositions = steamGeo.attributes.position.array;
            for (let s = 0; s < steamPuffCount; s++) {
                steamPositions[s * 3 + 1] += delta * 1.3;
                steamPositions[s * 3] += Math.sin(elapsedTime * 1.8 + s) * delta * 0.18;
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

        // 7. Animate soft bokeh discs
        if (config.bokehOrbs) {
            bokehPoints.visible = true;
            bokehPoints.rotation.y = elapsedTime * 0.03;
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
            heartMat.uniforms.uHeartColor.value.copy(c);
            floorMat.uniforms.uHeartColor.value.copy(c);
            heartPointLight.color.copy(c);
        }

        if (config.heartGlow) {
            const g = new THREE.Color(config.heartGlow);
            heartMat.uniforms.uGlowColor.value.copy(g);
            shockRingMat.color.copy(g);
            heartAmbientLight.color.copy(g);
        }

        if (typeof config.heartbeatIntensity === 'number') {
            config.heartbeatIntensity = Math.max(0.1, Math.min(3.0, config.heartbeatIntensity));
        }

        // City Night Tone Preset Swatches
        if (config.cityNightTone === 'warm_sodium') {
            bokehMat.color.setHex(0xffaa00);
            steamMat.color.setHex(0xffc080);
            rayConeMat.uniforms.uRayColor.value.setHex(0xffeedd);
        } else if (config.cityNightTone === 'times_square') {
            bokehMat.color.setHex(0x00ffff);
            steamMat.color.setHex(0xff00ff);
            rayConeMat.uniforms.uRayColor.value.setHex(0xe0f7fa);
        } else if (config.cityNightTone === 'subway_neon') {
            bokehMat.color.setHex(0x00ff88);
            steamMat.color.setHex(0x2288ff);
            rayConeMat.uniforms.uRayColor.value.setHex(0xe8f5e9);
        } else {
            // 'nyc_rain' default
            bokehMat.color.setHex(0xffd866);
            steamMat.color.setHex(0xffa0b0);
            rayConeMat.uniforms.uRayColor.value.setHex(0xfff5ea);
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
        realSpotLight,
        rayConeMesh
    };
}
