// =============================================================================
// ANOTHER CHANCE (FX 25 / SCENE 25) — ROGER SANCHEZ TRIBUTE
// 3D Volumetric Red Heart with Spotlight Shading, Slow Majestic Rotation & Deep Pulse.
// Non-glitchy, 100% stable PBR mesh with zero light-ray clutter or blocky artifacts.
// =============================================================================

import * as THREE from 'three';

// -----------------------------------------------------------------------------
// Procedural Volumetric 3D Heart Geometry
// Watertight, clean sphere-style indexing (zero degenerate triangles, zero NaN normals)
// -----------------------------------------------------------------------------
function createVolumetricHeartGeometry(segmentsU = 80, segmentsV = 48) {
    const geometry = new THREE.BufferGeometry();
    const vertices = [];
    const uvs = [];
    const indices = [];

    // Scale so heart is ~3.2 units wide, ~2.9 units tall, ~1.45 units deep
    const scale = 0.10;

    for (let j = 0; j <= segmentsV; j++) {
        const theta = (j / segmentsV) * Math.PI; // 0 (front pole) -> PI (back pole)
        const sinTheta = Math.sin(theta);
        const cosTheta = Math.cos(theta);

        for (let i = 0; i <= segmentsU; i++) {
            const t = (i / segmentsU) * Math.PI * 2.0 - Math.PI;

            const sinT = Math.sin(t);
            const cosT = Math.cos(t);

            // 2D Cardioid contour centered vertically
            const x2d = 16.0 * Math.pow(sinT, 3.0);
            const y2d = 13.0 * cosT - 5.0 * Math.cos(2.0 * t) - 2.0 * Math.cos(3.0 * t) - Math.cos(4.0 * t) + 2.5;

            // r is 0 at poles and 1 at equator rim
            const r = sinTheta;

            // Upper lobes (y2d > 0) have extra bulbous 3D thickness, tapering smoothly to bottom tip
            const lobeFactor = 1.0 + 0.35 * Math.max(0.0, y2d / 16.0);
            const zDepth = cosTheta * (5.5 * scale * lobeFactor);

            const x = x2d * scale * r;
            const y = y2d * scale * r;
            const z = zDepth;

            vertices.push(x, y, z);
            uvs.push(i / segmentsU, j / segmentsV);
        }
    }

    // Standard sphere-style indexing (avoids degenerate pole triangles):
    for (let j = 0; j < segmentsV; j++) {
        for (let i = 0; i < segmentsU; i++) {
            const a = j * (segmentsU + 1) + i;
            const b = (j + 1) * (segmentsU + 1) + i;
            const c = (j + 1) * (segmentsU + 1) + (i + 1);
            const d = j * (segmentsU + 1) + (i + 1);

            if (j === 0) {
                // Top cap: single triangle
                indices.push(a, b, c);
            } else if (j === segmentsV - 1) {
                // Bottom cap: single triangle
                indices.push(a, b, d);
            } else {
                // Middle body: quad split into 2 triangles
                indices.push(a, b, d);
                indices.push(b, c, d);
            }
        }
    }

    geometry.setIndex(indices);
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.computeVertexNormals();

    return geometry;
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

        float ripple(vec2 uv, float t) {
            vec2 p = uv * 32.0;
            float d = length(fract(p) - 0.5);
            float ring = sin(d * 22.0 - t * 5.0);
            return smoothstep(0.72, 0.96, ring) * 0.14;
        }

        void main() {
            float distToHeart = length(vWorldPos.xz - uHeartPos.xz);
            float heartReflection = exp(-distToHeart * 0.38);

            vec3 asphaltBase = vec3(0.022, 0.025, 0.035);
            float rip = ripple(vUv, uTime) * uRainIntensity;

            // Red heart glow pooling on wet ground
            vec3 reflectedHeart = uHeartColor * heartReflection * (1.1 + uBass * 0.4 + rip);

            // Warm spotlight ground reflection pool
            float spotGroundDist = length(vWorldPos.xz - vec2(0.4, 0.2));
            float spotPool = exp(-spotGroundDist * 0.5) * 0.25;
            vec3 spotLightReflect = vec3(1.0, 0.95, 0.88) * spotPool;

            vec3 color = asphaltBase + reflectedHeart + spotLightReflect;
            gl_FragColor = vec4(color, 1.0);
        }
    `
};

// -----------------------------------------------------------------------------
// Circular Particle Textures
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

    let config = {
        heartColor: '#ff0844',
        heartGlow: '#ff3366',
        cityNightTone: 'nyc_rain',
        heartbeatIntensity: 1.0,
        rainReflections: true,
        bokehOrbs: true,
        steamVents: true,
        rotationSpeed: 1.0
    };

    // -------------------------------------------------------------------------
    // 1. Volumetric 3D Organic Heart Mesh (Three.js MeshPhysicalMaterial)
    // Rich PBR with clearcoat candy ray-reflections & velvet sheen
    // -------------------------------------------------------------------------
    const heartGeo = createVolumetricHeartGeometry(80, 48);
    const heartMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(0xee0838),
        roughness: 0.26,
        metalness: 0.10,
        clearcoat: 0.85,
        clearcoatRoughness: 0.16,
        sheen: 1.0,
        sheenColor: new THREE.Color(0xff3366),
        emissive: new THREE.Color(0x38000f),
        emissiveIntensity: 0.45,
        side: THREE.FrontSide
    });

    const heartMesh = new THREE.Mesh(heartGeo, heartMat);
    heartMesh.position.set(0, 0.85, 0);
    sceneGroup.add(heartMesh);

    // Core point lights inside and around heart
    const heartPointLight = new THREE.PointLight(0xff0844, 2.8, 14.0);
    heartPointLight.position.set(0, 0.85, 0.8);
    sceneGroup.add(heartPointLight);

    const heartAmbientLight = new THREE.PointLight(0xff3366, 1.4, 10.0);
    heartAmbientLight.position.set(0, 0.85, -0.8);
    sceneGroup.add(heartAmbientLight);

    // -------------------------------------------------------------------------
    // 2. Focused Spotlight (Shading from an overhead light spot - NO volumetric ray cone)
    // -------------------------------------------------------------------------
    const spotPos = new THREE.Vector3(2.5, 7.0, 3.8);
    const spotTarget = new THREE.Object3D();
    spotTarget.position.set(0, 0.85, 0);
    sceneGroup.add(spotTarget);

    const realSpotLight = new THREE.SpotLight(0xfff5ec, 9.5, 30.0, Math.PI / 4.2, 0.5, 1.0);
    realSpotLight.position.copy(spotPos);
    realSpotLight.target = spotTarget;
    sceneGroup.add(realSpotLight);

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
    shockRingMesh.position.set(0, -2.6, 0);
    sceneGroup.add(shockRingMesh);

    let shockwaveScale = 1.0;
    let shockwaveOpacity = 0.0;

    // -------------------------------------------------------------------------
    // 4. Wet Asphalt Rain Floor Plane (Well below the heart to prevent clipping)
    // -------------------------------------------------------------------------
    const floorGeo = new THREE.PlaneGeometry(80, 80, 32, 32);
    const floorMat = new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.clone(WetAsphaltShader.uniforms),
        vertexShader: WetAsphaltShader.vertexShader,
        fragmentShader: WetAsphaltShader.fragmentShader
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2.0;
    floorMesh.position.set(0, -2.8, 0); // Safely 2.15+ units below bottom of heart
    sceneGroup.add(floorMesh);

    // -------------------------------------------------------------------------
    // 5. Floating Heart Embers Point Cloud
    // -------------------------------------------------------------------------
    const emberCount = 140;
    const emberGeo = new THREE.BufferGeometry();
    const emberPos = new Float32Array(emberCount * 3);
    const emberVel = new Float32Array(emberCount * 3);

    for (let e = 0; e < emberCount; e++) {
        emberPos[e * 3] = (Math.random() - 0.5) * 4.5;
        emberPos[e * 3 + 1] = -1.8 + Math.random() * 6.5;
        emberPos[e * 3 + 2] = (Math.random() - 0.5) * 4.5;

        emberVel[e * 3] = (Math.random() - 0.5) * 0.2;
        emberVel[e * 3 + 1] = 0.3 + Math.random() * 0.7;
        emberVel[e * 3 + 2] = (Math.random() - 0.5) * 0.2;
    }

    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    const heartTex = generateHeartParticleTexture();
    const emberMat = new THREE.PointsMaterial({
        size: 0.38,
        map: heartTex,
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const emberPoints = new THREE.Points(emberGeo, emberMat);
    sceneGroup.add(emberPoints);

    // -------------------------------------------------------------------------
    // 6. Sodium Streetlight Bokeh Orbs (Circular, Soft, Non-blocky)
    // -------------------------------------------------------------------------
    const bokehCount = 60;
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
    // 7. Atmospheric Subway Steam Vents
    // -------------------------------------------------------------------------
    const steamVentGroup = new THREE.Group();
    sceneGroup.add(steamVentGroup);

    const steamPuffCount = 65;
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
    // Animation Loop: Slow Heartbeat & Majestic Continuous 3D Rotation
    // -------------------------------------------------------------------------
    let lastBeatPhase = 0.0;
    let smoothBass = 0.0;

    function update(delta, elapsedTime, audio) {
        // 1. Slow, Deep Resting Heartbeat Rate (~45 slow beats per minute = 0.75 Hz)
        const slowBeatRate = 0.75;
        const beatProgress = (elapsedTime * slowBeatRate) % 1.0;

        // Physiological "lub-dub" curve:
        const p1 = Math.exp(-Math.pow(beatProgress, 2.0) * 45.0);
        const p2 = Math.exp(-Math.pow(beatProgress - 0.28, 2.0) * 60.0) * 0.5;
        const slowPulse = (p1 + p2) * config.heartbeatIntensity;

        // Smooth audio bass
        const bassIn = audio ? (audio.bass || 0.0) : 0.0;
        smoothBass += (bassIn - smoothBass) * Math.min(1.0, delta * 12.0);

        const effectivePulse = slowPulse + smoothBass * 0.28;

        // 2. Slow, Majestic Continuous 3D Rotation
        const rotSpeed = 0.22 * config.rotationSpeed;
        heartMesh.rotation.y = elapsedTime * rotSpeed;
        heartMesh.rotation.x = Math.sin(elapsedTime * 0.2) * 0.07;
        heartMesh.rotation.z = Math.cos(elapsedTime * 0.16) * 0.04;

        // Gentle floating levitation safely above the floor
        heartMesh.position.y = 0.85 + Math.sin(elapsedTime * 0.7) * 0.08 + effectivePulse * 0.04;

        // Smooth volumetric scale pulsation
        const scaleVal = 1.0 + effectivePulse * 0.14;
        heartMesh.scale.set(scaleVal, scaleVal, scaleVal);

        // Dynamic PBR emissive glow breathing with the heartbeat
        heartMat.emissiveIntensity = 0.40 + effectivePulse * 0.65;

        // 3. Shockwave ring expansion on systolic beat
        if (p1 > 0.82 && lastBeatPhase <= 0.82) {
            shockwaveScale = 1.0;
            shockwaveOpacity = 0.65;
        }
        lastBeatPhase = p1;

        if (shockwaveOpacity > 0.01) {
            shockwaveScale += delta * 6.0;
            shockwaveOpacity -= delta * 1.2;
            shockRingMesh.scale.set(shockwaveScale, shockwaveScale, shockwaveScale);
            shockRingMat.opacity = Math.max(0.0, shockwaveOpacity);
        }

        // Point light pulsation
        heartPointLight.intensity = 2.8 + effectivePulse * 3.5;
        heartAmbientLight.intensity = 1.4 + smoothBass * 1.2;

        // Floor shader update
        floorMat.uniforms.uTime.value = elapsedTime;
        floorMat.uniforms.uBass.value = smoothBass;
        floorMat.uniforms.uHeartPos.value.copy(heartMesh.position);

        // 4. Animate ascending embers
        const emberPositions = emberGeo.attributes.position.array;
        for (let e = 0; e < emberCount; e++) {
            emberPositions[e * 3] += emberVel[e * 3] * delta;
            emberPositions[e * 3 + 1] += emberVel[e * 3 + 1] * delta * (1.0 + smoothBass * 0.5);
            emberPositions[e * 3 + 2] += emberVel[e * 3 + 2] * delta;

            if (emberPositions[e * 3 + 1] > 5.5) {
                emberPositions[e * 3] = (Math.random() - 0.5) * 4.0;
                emberPositions[e * 3 + 1] = -1.8;
                emberPositions[e * 3 + 2] = (Math.random() - 0.5) * 4.0;
            }
        }
        emberGeo.attributes.position.needsUpdate = true;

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
            heartPointLight.color.copy(c);
        }

        if (config.heartGlow) {
            const g = new THREE.Color(config.heartGlow);
            heartMat.sheenColor.copy(g);
            shockRingMat.color.copy(g);
            heartAmbientLight.color.copy(g);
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
