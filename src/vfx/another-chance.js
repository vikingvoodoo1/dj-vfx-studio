// =============================================================================
// ANOTHER CHANCE (FX 25 / SCENE 25) — ROGER SANCHEZ TRIBUTE
// Dedicated visual FX scene inspired by the iconic 2001 house anthem & video.
// Key Themes:
//   - Giant beating 3D Red Velvet & Neon Heart with dual-phase "lub-dub" systolic pulse.
//   - Manhattan night atmosphere: wet reflective asphalt rain floor, sodium bokeh,
//     skyscrapers with glowing windows, steam vents & floating heart embers.
//   - Audio-reactive shockwave expansion on kick drops and bass surges.
// =============================================================================

import * as THREE from 'three';
import { getDerivedDjName, onDjProfileChange } from '../services/dj-profile.js';

// -----------------------------------------------------------------------------
// Procedural Volumetric 3D Heart Geometry Generator
// -----------------------------------------------------------------------------
function createHeartGeometry(segmentsU = 64, segmentsV = 32) {
    const geometry = new THREE.BufferGeometry();
    const vertices = [];
    const normals = [];
    const uvs = [];
    const indices = [];

    // Parametric heart:
    // t runs around the heart perimeter: -PI to PI
    // phi runs from front to back: 0 to PI
    for (let j = 0; j <= segmentsV; j++) {
        const phi = (j / segmentsV) * Math.PI; // 0 (front pole) to PI (back pole)
        const sinPhi = Math.sin(phi);
        const cosPhi = Math.cos(phi);

        for (let i = 0; i <= segmentsU; i++) {
            const t = (i / segmentsU) * Math.PI * 2.0 - Math.PI;

            // 2D Cardioid Heart Contour
            const sinT = Math.sin(t);
            const cosT = Math.cos(t);

            const x2d = 16.0 * Math.pow(sinT, 3.0);
            const y2d = 13.0 * cosT - 5.0 * Math.cos(2.0 * t) - 2.0 * Math.cos(3.0 * t) - Math.cos(4.0 * t);

            // Normalized base scale factor
            const scale = 0.22;
            const x = x2d * scale * sinPhi;
            const y = (y2d * scale + 0.3) * sinPhi;

            // Thickness profile: thicker at the upper lobes, tapering at the bottom cleft
            const depthFactor = 2.4 * (1.0 - 0.15 * (y2d / 16.0));
            const z = cosPhi * depthFactor * scale * 4.0;

            vertices.push(x, y, z);
            uvs.push(i / segmentsU, j / segmentsV);
        }
    }

    // Generate indices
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
// Glowing Heart Shader Material
// -----------------------------------------------------------------------------
export const HeartGlowShader = {
    uniforms: {
        uTime: { value: 0.0 },
        uBass: { value: 0.0 },
        uBeatPulse: { value: 0.0 },
        uHeartColor: { value: new THREE.Color(0xff0844) },
        uGlowColor: { value: new THREE.Color(0xff3366) },
        uCoreLight: { value: 1.0 },
        uFresnelPower: { value: 2.2 }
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

            // Systolic dual-phase organic muscle pump
            float pump = uBeatPulse * 0.28 + uBass * 0.12;
            transformed += normal * pump * (0.8 + 0.2 * sin(uTime * 4.0 + position.y * 2.0));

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
        uniform float uCoreLight;
        uniform float uFresnelPower;

        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        varying vec3 vWorldPos;

        void main() {
            // View-angle fresnel rim lighting (velvet edge glow)
            float NdotV = max(0.0, dot(vNormal, vViewDir));
            float fresnel = pow(1.0 - NdotV, uFresnelPower);

            // Internal systolic blood surge / arterial pulse
            float capillaryPulse = sin(vWorldPos.y * 8.0 - uTime * 6.0) * 0.5 + 0.5;
            float coreEnergy = (uBeatPulse * 0.75 + uBass * 0.45) * capillaryPulse;

            // Diffuse directional light mimicking Manhattan sodium streetlamps
            vec3 lightDir = normalize(vec3(0.5, 1.2, 0.8));
            float diff = max(0.0, dot(vNormal, lightDir)) * 0.7 + 0.3;

            // Soft specular highlight on plush velvet
            vec3 halfVector = normalize(lightDir + vViewDir);
            float spec = pow(max(0.0, dot(vNormal, halfVector)), 18.0) * 0.35;

            // Composite final heart color
            vec3 baseColor = mix(uHeartColor * 0.65, uHeartColor, diff);
            vec3 glowRim = uGlowColor * (fresnel * 1.45 + coreEnergy * 0.6);
            vec3 finalColor = baseColor + glowRim + vec3(spec * 0.8, spec * 0.2, spec * 0.3);

            // Extra radiant burst on heavy drops
            finalColor += uGlowColor * (uBeatPulse * 0.5);

            gl_FragColor = vec4(finalColor, 1.0);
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
            vec2 p = uv * 35.0;
            float d = length(fract(p) - 0.5);
            float ring = sin(d * 25.0 - t * 7.0);
            return smoothstep(0.7, 0.95, ring) * 0.15;
        }

        void main() {
            // Distance from center heart
            float distToHeart = length(vWorldPos.xz - uHeartPos.xz);
            float heartReflection = exp(-distToHeart * 0.35);

            // Dark wet asphalt base with slight blue-violet sheen
            vec3 asphaltBase = vec3(0.035, 0.04, 0.055);

            // Rain ripple perturbation
            float rip = ripple(vUv, uTime) * uRainIntensity;

            // Red heart glow pooling on wet ground
            vec3 reflectedHeart = uHeartColor * heartReflection * (1.2 + uBass * 0.6 + rip);

            // Distant streetlamp sodium reflections
            float sodiumStreaks = sin(vWorldPos.x * 0.5 + 1.2) * 0.5 + 0.5;
            vec3 sodiumLight = vec3(1.0, 0.65, 0.2) * sodiumStreaks * 0.04;

            vec3 color = asphaltBase + reflectedHeart + sodiumLight;
            gl_FragColor = vec4(color, 1.0);
        }
    `
};

// -----------------------------------------------------------------------------
// Floating Heart Ember Particle Canvas Texture Generator
// -----------------------------------------------------------------------------
function generateHeartParticleTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, 64, 64);

    // Draw miniature heart
    ctx.beginPath();
    const cx = 32, cy = 30;
    ctx.moveTo(cx, cy + 18);
    ctx.bezierCurveTo(cx - 24, cy + 6, cx - 24, cy - 16, cx, cy - 8);
    ctx.bezierCurveTo(cx + 24, cy - 16, cx + 24, cy + 6, cx, cy + 18);
    ctx.closePath();

    // Radial gradient glow
    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 24);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.3, 'rgba(255, 50, 100, 0.9)');
    grad.addColorStop(0.7, 'rgba(255, 8, 68, 0.4)');
    grad.addColorStop(1, 'rgba(255, 8, 68, 0.0)');

    ctx.fillStyle = grad;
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
        cityNightTone: 'nyc_rain', // 'nyc_rain' | 'warm_sodium' | 'times_square' | 'subway_neon'
        heartbeatIntensity: 1.0,
        rainReflections: true,
        bokehOrbs: true,
        steamVents: true,
        filmGrain: 0.35,
        customPhrase: 'ANOTHER CHANCE'
    };

    // -------------------------------------------------------------------------
    // 1. The Giant Beating 3D Heart Mesh
    // -------------------------------------------------------------------------
    const heartGeo = createHeartGeometry(64, 32);
    const heartMat = new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.clone(HeartGlowShader.uniforms),
        vertexShader: HeartGlowShader.vertexShader,
        fragmentShader: HeartGlowShader.fragmentShader,
        side: THREE.DoubleSide
    });

    const heartMesh = new THREE.Mesh(heartGeo, heartMat);
    heartMesh.position.set(0, 0.6, 0);
    heartMesh.scale.set(1.4, 1.4, 1.4);
    sceneGroup.add(heartMesh);

    // Point lights radiating from the heart
    const heartPointLight = new THREE.PointLight(0xff0844, 4.0, 22.0);
    heartPointLight.position.set(0, 0.6, 1.5);
    sceneGroup.add(heartPointLight);

    const heartAmbientLight = new THREE.PointLight(0xff3366, 2.0, 14.0);
    heartAmbientLight.position.set(0, 0.6, -1.5);
    sceneGroup.add(heartAmbientLight);

    // -------------------------------------------------------------------------
    // 2. Outward Expanding Beat Shockwave Ring
    // -------------------------------------------------------------------------
    const shockRingGeo = new THREE.RingGeometry(0.8, 1.1, 48);
    const shockRingMat = new THREE.MeshBasicMaterial({
        color: 0xff3366,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending
    });
    const shockRingMesh = new THREE.Mesh(shockRingGeo, shockRingMat);
    shockRingMesh.rotation.x = -Math.PI / 2.0;
    shockRingMesh.position.set(0, -1.8, 0);
    sceneGroup.add(shockRingMesh);

    let shockwaveScale = 1.0;
    let shockwaveOpacity = 0.0;

    // -------------------------------------------------------------------------
    // 3. Wet Asphalt Rain Floor Plane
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
    // 4. Manhattan Night Skyline Backdrop
    // -------------------------------------------------------------------------
    const skylineGroup = new THREE.Group();
    sceneGroup.add(skylineGroup);

    const buildingCount = 28;
    const buildingMeshes = [];
    const windowColors = [0xffd866, 0xffeedd, 0x00e5ff, 0xffaa00];

    for (let b = 0; b < buildingCount; b++) {
        const bw = 1.8 + Math.random() * 2.2;
        const bh = 8.0 + Math.random() * 14.0;
        const bd = 2.0 + Math.random() * 3.0;

        const bGeo = new THREE.BoxGeometry(bw, bh, bd);
        const bMat = new THREE.MeshStandardMaterial({
            color: 0x05070c,
            roughness: 0.85,
            metalness: 0.15
        });

        const bMesh = new THREE.Mesh(bGeo, bMat);
        const bx = (b - buildingCount / 2.0) * 2.8 + (Math.random() - 0.5) * 1.2;
        const bz = -22.0 - Math.random() * 12.0;
        bMesh.position.set(bx, -3.2 + bh / 2.0, bz);
        skylineGroup.add(bMesh);
        buildingMeshes.push(bMesh);

        // Lit windows on skyscraper facades
        const winRows = Math.floor(bh * 1.5);
        const winCols = Math.floor(bw * 2.0);
        const winGeo = new THREE.BufferGeometry();
        const winPos = [];
        const winCol = [];

        for (let r = 0; r < winRows; r++) {
            for (let c = 0; c < winCols; c++) {
                if (Math.random() < 0.28) {
                    const wx = bx - bw / 2.0 + (c + 0.5) * (bw / winCols);
                    const wy = -3.2 + (r + 0.5) * (bh / winRows);
                    const wz = bz + bd / 2.0 + 0.05;
                    winPos.push(wx, wy, wz);

                    const chosenCol = new THREE.Color(windowColors[Math.floor(Math.random() * windowColors.length)]);
                    winCol.push(chosenCol.r, chosenCol.g, chosenCol.b);
                }
            }
        }

        if (winPos.length > 0) {
            winGeo.setAttribute('position', new THREE.Float32BufferAttribute(winPos, 3));
            winGeo.setAttribute('color', new THREE.Float32BufferAttribute(winCol, 3));
            const winMat = new THREE.PointsMaterial({
                size: 0.18,
                vertexColors: true,
                transparent: true,
                opacity: 0.75,
                blending: THREE.AdditiveBlending
            });
            const winPoints = new THREE.Points(winGeo, winMat);
            skylineGroup.add(winPoints);
        }
    }

    // Distant traffic streak lines (red taillights & warm headlights)
    const trafficCount = 120;
    const trafficGeo = new THREE.BufferGeometry();
    const trafficPos = new Float32Array(trafficCount * 3);
    const trafficColors = new Float32Array(trafficCount * 3);
    const trafficSpeeds = new Float32Array(trafficCount);

    for (let t = 0; t < trafficCount; t++) {
        trafficPos[t * 3] = (Math.random() - 0.5) * 60.0;
        trafficPos[t * 3 + 1] = -3.0 + Math.random() * 0.4;
        trafficPos[t * 3 + 2] = -20.0 - Math.random() * 8.0;

        const isTaillight = Math.random() < 0.5;
        if (isTaillight) {
            trafficColors[t * 3] = 1.0;
            trafficColors[t * 3 + 1] = 0.05;
            trafficColors[t * 3 + 2] = 0.1;
            trafficSpeeds[t] = 4.0 + Math.random() * 6.0;
        } else {
            trafficColors[t * 3] = 1.0;
            trafficColors[t * 3 + 1] = 0.9;
            trafficColors[t * 3 + 2] = 0.6;
            trafficSpeeds[t] = -4.0 - Math.random() * 6.0;
        }
    }

    trafficGeo.setAttribute('position', new THREE.BufferAttribute(trafficPos, 3));
    trafficGeo.setAttribute('color', new THREE.BufferAttribute(trafficColors, 3));
    const trafficMat = new THREE.PointsMaterial({
        size: 0.22,
        vertexColors: true,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending
    });
    const trafficPoints = new THREE.Points(trafficGeo, trafficMat);
    sceneGroup.add(trafficPoints);

    // -------------------------------------------------------------------------
    // 5. Floating Heart Embers & Sparkles Point Cloud
    // -------------------------------------------------------------------------
    const emberCount = 220;
    const emberGeo = new THREE.BufferGeometry();
    const emberPos = new Float32Array(emberCount * 3);
    const emberVel = new Float32Array(emberCount * 3);
    const emberScales = new Float32Array(emberCount);

    for (let e = 0; e < emberCount; e++) {
        // Spawn around heart volume
        emberPos[e * 3] = (Math.random() - 0.5) * 4.0;
        emberPos[e * 3 + 1] = -2.0 + Math.random() * 8.0;
        emberPos[e * 3 + 2] = (Math.random() - 0.5) * 4.0;

        emberVel[e * 3] = (Math.random() - 0.5) * 0.35;
        emberVel[e * 3 + 1] = 0.4 + Math.random() * 1.2; // Ascending
        emberVel[e * 3 + 2] = (Math.random() - 0.5) * 0.35;

        emberScales[e] = 0.2 + Math.random() * 0.4;
    }

    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    const heartTex = generateHeartParticleTexture();
    const emberMat = new THREE.PointsMaterial({
        size: 0.45,
        map: heartTex,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const emberPoints = new THREE.Points(emberGeo, emberMat);
    sceneGroup.add(emberPoints);

    // -------------------------------------------------------------------------
    // 6. Sodium Streetlight Bokeh Orbs
    // -------------------------------------------------------------------------
    const bokehCount = 65;
    const bokehGeo = new THREE.BufferGeometry();
    const bokehPos = new Float32Array(bokehCount * 3);
    const bokehCol = new Float32Array(bokehCount * 3);

    for (let k = 0; k < bokehCount; k++) {
        bokehPos[k * 3] = (Math.random() - 0.5) * 36.0;
        bokehPos[k * 3 + 1] = -2.0 + Math.random() * 12.0;
        bokehPos[k * 3 + 2] = -5.0 - Math.random() * 20.0;

        const isSodium = Math.random() < 0.65;
        if (isSodium) {
            bokehCol[k * 3] = 1.0;
            bokehCol[k * 3 + 1] = 0.65;
            bokehCol[k * 3 + 2] = 0.2;
        } else {
            bokehCol[k * 3] = 0.2;
            bokehCol[k * 3 + 1] = 0.75;
            bokehCol[k * 3 + 2] = 1.0;
        }
    }

    bokehGeo.setAttribute('position', new THREE.BufferAttribute(bokehPos, 3));
    bokehGeo.setAttribute('color', new THREE.BufferAttribute(bokehCol, 3));
    const bokehMat = new THREE.PointsMaterial({
        size: 1.4,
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

    const steamPuffCount = 80;
    const steamGeo = new THREE.BufferGeometry();
    const steamPos = new Float32Array(steamPuffCount * 3);
    const steamLife = new Float32Array(steamPuffCount);
    const ventOrigins = [
        new THREE.Vector3(-4.5, -3.2, 1.0),
        new THREE.Vector3(5.0, -3.2, -1.5),
        new THREE.Vector3(-7.0, -3.2, -3.0),
        new THREE.Vector3(7.5, -3.2, 2.5)
    ];

    for (let s = 0; s < steamPuffCount; s++) {
        const vo = ventOrigins[s % ventOrigins.length];
        steamPos[s * 3] = vo.x + (Math.random() - 0.5) * 0.5;
        steamPos[s * 3 + 1] = vo.y + Math.random() * 3.5;
        steamPos[s * 3 + 2] = vo.z + (Math.random() - 0.5) * 0.5;
        steamLife[s] = Math.random();
    }

    steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPos, 3));
    const steamMat = new THREE.PointsMaterial({
        size: 1.8,
        color: 0xffa0b0,
        transparent: true,
        opacity: 0.15,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const steamPoints = new THREE.Points(steamGeo, steamMat);
    steamVentGroup.add(steamPoints);

    // -------------------------------------------------------------------------
    // 8. 2D CRT / Film Timestamp Overlay Billboard (Optional & Cinematic)
    // -------------------------------------------------------------------------
    const overlayCanvas = document.createElement('canvas');
    overlayCanvas.width = 1024;
    overlayCanvas.height = 128;
    const overlayCtx = overlayCanvas.getContext('2d');
    const overlayTex = new THREE.CanvasTexture(overlayCanvas);
    overlayTex.minFilter = THREE.LinearFilter;

    const overlayGeo = new THREE.PlaneGeometry(12, 1.5);
    const overlayMat = new THREE.MeshBasicMaterial({
        map: overlayTex,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending
    });
    const overlayMesh = new THREE.Mesh(overlayGeo, overlayMat);
    overlayMesh.position.set(0, 4.2, 1.0);
    sceneGroup.add(overlayMesh);

    function updateOverlayCanvas(timeSec) {
        if (!overlayCtx) return;
        overlayCtx.clearRect(0, 0, 1024, 128);

        // Authentic 2001 music video aesthetic banner
        overlayCtx.font = 'bold 28px "JetBrains Mono", monospace';
        overlayCtx.fillStyle = 'rgba(255, 8, 68, 0.9)';
        overlayCtx.fillText('❤️ ANOTHER CHANCE', 30, 45);

        overlayCtx.font = '700 16px "JetBrains Mono", monospace';
        overlayCtx.fillStyle = '#ffaa00';
        overlayCtx.fillText('ROGER SANCHEZ • DEFECTED RECORDS', 30, 80);

        overlayCtx.font = '700 14px "JetBrains Mono", monospace';
        overlayCtx.fillStyle = '#00e5ff';
        const mins = String(Math.floor(timeSec / 60)).padStart(2, '0');
        const secs = String(Math.floor(timeSec % 60)).padStart(2, '0');
        overlayCtx.fillText(`PLAY ► ${mins}:${secs} • NYC 2001`, 30, 108);

        // Right side: DJ Stage Name / Live Badge
        overlayCtx.textAlign = 'right';
        overlayCtx.font = '800 22px "JetBrains Mono", monospace';
        overlayCtx.fillStyle = '#ffffff';
        const djName = getDerivedDjName() || 'DJ LIVE';
        overlayCtx.fillText(djName.toUpperCase(), 994, 50);

        overlayCtx.font = '700 14px "JetBrains Mono", monospace';
        overlayCtx.fillStyle = '#ff3366';
        overlayCtx.fillText('HOUSE MUSIC ALL NIGHT LONG', 994, 82);

        overlayTex.needsUpdate = true;
    }

    let lastOverlayUpdate = 0.0;

    // -------------------------------------------------------------------------
    // Animation & Beat Update Loop
    // -------------------------------------------------------------------------
    let lastBeatPhase = 0.0;
    let beatDoublePulse = 0.0;
    let smoothBass = 0.0;

    function update(delta, elapsedTime, audio, currentBPM = 126) {
        // Calculate physiological systolic "lub-dub" double pulse based on BPM
        const bps = (currentBPM > 40 && currentBPM < 220) ? currentBPM / 60.0 : 126.0 / 60.0;
        const beatProgress = (elapsedTime * bps) % 1.0;

        // "Lub-dub" heartbeat curve:
        // Pulse 1 at t = 0.0 (systole 1)
        // Pulse 2 at t = 0.22 (systole 2, slightly smaller)
        const p1 = Math.exp(-Math.pow(beatProgress, 2.0) * 85.0);
        const p2 = Math.exp(-Math.pow(beatProgress - 0.22, 2.0) * 110.0) * 0.65;
        const physiologicalPulse = (p1 + p2) * config.heartbeatIntensity;

        // Smooth audio bass
        const bassIn = audio ? (audio.bass || 0.0) : 0.0;
        smoothBass += (bassIn - smoothBass) * Math.min(1.0, delta * 14.0);

        // Combined pulse
        const effectivePulse = physiologicalPulse + smoothBass * 0.45;

        // Update heart mesh scale & rotation (gentle organic floating sway)
        const heartBaseScale = 1.4;
        const scaleVal = heartBaseScale * (1.0 + effectivePulse * 0.26);
        heartMesh.scale.set(scaleVal, scaleVal, scaleVal);
        heartMesh.rotation.y = Math.sin(elapsedTime * 0.8) * 0.18;
        heartMesh.position.y = 0.6 + Math.sin(elapsedTime * 1.4) * 0.12 + effectivePulse * 0.08;

        // Trigger outward shockwave ring on strong beat hits
        if (p1 > 0.85 && lastBeatPhase <= 0.85) {
            shockwaveScale = 1.0;
            shockwaveOpacity = 0.8;
        }
        lastBeatPhase = p1;

        // Animate shockwave ring
        if (shockwaveOpacity > 0.01) {
            shockwaveScale += delta * 7.5;
            shockwaveOpacity -= delta * 1.4;
            shockRingMesh.scale.set(shockwaveScale, shockwaveScale, shockwaveScale);
            shockRingMat.opacity = Math.max(0.0, shockwaveOpacity);
        }

        // Update heart shader uniforms
        heartMat.uniforms.uTime.value = elapsedTime;
        heartMat.uniforms.uBass.value = smoothBass;
        heartMat.uniforms.uBeatPulse.value = effectivePulse;

        // Point light pulsation
        heartPointLight.intensity = 3.5 + effectivePulse * 6.0;
        heartAmbientLight.intensity = 1.8 + smoothBass * 2.5;

        // Update asphalt rain floor shader
        floorMat.uniforms.uTime.value = elapsedTime;
        floorMat.uniforms.uBass.value = smoothBass;
        floorMat.uniforms.uHeartPos.value.copy(heartMesh.position);

        // Animate rising heart embers
        const emberPositions = emberGeo.attributes.position.array;
        for (let e = 0; e < emberCount; e++) {
            emberPositions[e * 3] += emberVel[e * 3] * delta;
            emberPositions[e * 3 + 1] += emberVel[e * 3 + 1] * delta * (1.0 + smoothBass * 0.8);
            emberPositions[e * 3 + 2] += emberVel[e * 3 + 2] * delta;

            // Reset when too high
            if (emberPositions[e * 3 + 1] > 6.0) {
                emberPositions[e * 3] = (Math.random() - 0.5) * 3.5;
                emberPositions[e * 3 + 1] = -2.0;
                emberPositions[e * 3 + 2] = (Math.random() - 0.5) * 3.5;
            }
        }
        emberGeo.attributes.position.needsUpdate = true;

        // Animate traffic light streaks
        const trPositions = trafficGeo.attributes.position.array;
        for (let t = 0; t < trafficCount; t++) {
            trPositions[t * 3] += trafficSpeeds[t] * delta;
            if (trPositions[t * 3] > 32.0) trPositions[t * 3] = -32.0;
            if (trPositions[t * 3] < -32.0) trPositions[t * 3] = 32.0;
        }
        trafficGeo.attributes.position.needsUpdate = true;

        // Animate subway steam vents
        if (config.steamVents) {
            steamPoints.visible = true;
            const steamPositions = steamGeo.attributes.position.array;
            for (let s = 0; s < steamPuffCount; s++) {
                steamPositions[s * 3 + 1] += delta * 1.5;
                steamPositions[s * 3] += Math.sin(elapsedTime * 2.0 + s) * delta * 0.2;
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

        // Animate sodium bokeh orbs
        if (config.bokehOrbs) {
            bokehPoints.visible = true;
            bokehPoints.rotation.y = elapsedTime * 0.04;
        } else {
            bokehPoints.visible = false;
        }

        // Update 2D CRT overlay billboard once every 0.2s
        if (elapsedTime - lastOverlayUpdate > 0.2) {
            lastOverlayUpdate = elapsedTime;
            updateOverlayCanvas(elapsedTime);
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
        updateOverlayCanvas(0.0);
    }

    // Subscribe to DJ Profile updates for live name syncing on overlay billboard
    onDjProfileChange(() => {
        updateOverlayCanvas(0.0);
    });

    return {
        group: sceneGroup,
        update,
        updateConfig,
        getConfig: () => ({ ...config }),
        heartMesh,
        heartMat
    };
}
