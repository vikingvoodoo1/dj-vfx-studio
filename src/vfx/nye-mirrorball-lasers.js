// =============================================================================
// LASER TUNNEL & MIRRORBALL REFRACTION (FX 35 / SCENE 36)
// High-Energy Prism Burst & Club Laser Tunnel Scene:
//   - Transitions organically from dark, moody club ambiance into an explosive
//     prism burst as audio energy, beat drops, Tension, or Energy Tier rises.
//   - Precision faceted mirror-glass spinning mirrorball at tunnel center using
//     studio PBR maps (discoNormalTex, discoRoughnessTex, discoMetalnessTex,
//     discoTileTex, silverGlassEnvMap).
//   - 16 volumetric additive laser beams (custom soft-edge volumetric GLSL)
//     firing from the outer tunnel rings straight into the spinning mirrorball.
//   - 260 beat-quantized diamond light shards (single InstancedMesh draw call)
//     + 620 GPU vertex-shader specular mirror reflections scattering sharply
//     across the canvas on every beat.
// =============================================================================

import * as THREE from 'three';

const DEFAULT_CONFIG = {
    palette: 'prism_gold', // 'prism_gold' | 'cyber_diamond' | 'club_magenta'
    laserIntensity: 1.0,
    shardCount: 260,
    tunnelSpeed: 1.0
};

const LASER_PALETTES = {
    prism_gold: [0xffd75e, 0x38bdf8, 0xff4d8d, 0xfef3c7],
    cyber_diamond: [0x22d3ee, 0xa855f7, 0xffffff, 0x3b82f6],
    club_magenta: [0xff2a85, 0xfbbf24, 0x00f5ff, 0xf472b6]
};

// Volumetric Laser Beam Cone Shader (soft radial attenuation, dust shimmer, zero exp(-pow))
const VolumetricLaserBeamShader = {
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform vec3 uColor;
        uniform float uIntensity;
        uniform float uTime;
        uniform float uSeed;
        varying vec2 vUv;

        void main() {
            // Soft cylindrical core glow along beam width
            float across = abs(vUv.x - 0.5) * 2.0;
            float coreK2 = (across * 2.6) * (across * 2.6);
            float core = 1.0 / (1.0 + coreK2 + 0.42 * coreK2 * coreK2);

            // Fade cleanly near origin & mirrorball contact
            float along = smoothstep(0.0, 0.14, vUv.y) * (1.0 - smoothstep(0.84, 1.0, vUv.y));
            float dust = 0.78 + 0.22 * sin(vUv.y * 28.0 - uTime * 5.0 + uSeed * 20.0);

            float alpha = core * along * dust * uIntensity;
            if (alpha < 0.01) discard;
            vec3 col = mix(uColor, vec3(1.0, 0.98, 0.94), core * 0.62);
            gl_FragColor = vec4(col * (1.2 + uIntensity * 0.8), clamp(alpha, 0.0, 0.95));
        }
    `
};

// GPU Vertex-Shader Mirrorball Scattered Specular Reflections (zero CPU particle upload)
const MirrorScatterShader = {
    vertexShader: `
        attribute float aTheta;
        attribute float aPhi;
        attribute float aSpeed;
        attribute float aColorIdx;
        uniform float uTime;
        uniform float uBeatStep;
        uniform float uPrismBurst;
        uniform float uTension;
        varying float vAlpha;
        varying float vColorIdx;

        void main() {
            // Beat-quantized angular snap + smooth mirrorball rotation
            float quantAng = floor(uBeatStep) * 0.42;
            float theta = aTheta + uTime * (0.45 + aSpeed * 0.35) + quantAng;
            float phi = aPhi + sin(uTime * 0.6 + aTheta) * 0.18;

            // Radial scatter outward from mirrorball surface (r: 2.8 .. 15.0)
            float radialCycle = fract(aSpeed * 1.7 + uTime * (0.28 + uTension * 0.55));
            float r = mix(2.9, 15.5, radialCycle);

            vec3 pos = vec3(
                sin(phi) * cos(theta) * r,
                cos(phi) * r * 0.72,
                sin(phi) * sin(theta) * r * 0.65 - 1.5
            );
            vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
            gl_Position = projectionMatrix * mvPos;

            float sz = (9.0 + fract(aSpeed * 21.3) * 16.0) * (0.7 + uPrismBurst * 0.85);
            gl_PointSize = clamp(sz * (14.0 / max(2.5, -mvPos.z)), 1.5, 34.0);
            vAlpha = smoothstep(0.0, 0.12, radialCycle) * (1.0 - smoothstep(0.75, 1.0, radialCycle)) * (0.35 + uPrismBurst * 0.75);
            vColorIdx = aColorIdx;
        }
    `,
    fragmentShader: `
        uniform vec3 uCol0;
        uniform vec3 uCol1;
        uniform vec3 uCol2;
        varying float vAlpha;
        varying float vColorIdx;

        void main() {
            if (vAlpha < 0.01) discard;
            vec2 p = gl_PointCoord - 0.5;
            // Crisp diamond facet reflection shape
            float diamond = abs(p.x) + abs(p.y);
            if (diamond > 0.48) discard;
            float edge = 1.0 - smoothstep(0.12, 0.48, diamond);
            vec3 col = vColorIdx < 0.33 ? uCol0 : (vColorIdx < 0.66 ? uCol1 : uCol2);
            col += vec3(0.45) * edge;
            gl_FragColor = vec4(col * 1.35, edge * vAlpha);
        }
    `
};

export function createNyeMirrorballLasersScene(rootGroup, {
    discoNormalTex,
    discoRoughnessTex,
    discoMetalnessTex,
    discoTileTex,
    silverGlassEnvMap,
    starburstTex,
    anamorphicFlareTex
} = {}) {
    const config = { ...DEFAULT_CONFIG };
    let pal = LASER_PALETTES[config.palette];

    // Pre-allocated scratch objects (zero per-frame GC allocations in update())
    const _dummy = new THREE.Object3D();
    const _color = new THREE.Color();

    // 2 tight club key lights for mirrorball facets (<= 5 budget)
    const pinspotWarm = new THREE.PointLight(0xffe6b0, 3.8, 36);
    pinspotWarm.position.set(7.5, 7.5, 11.5);
    rootGroup.add(pinspotWarm);

    const pinspotCool = new THREE.PointLight(0x38bdf8, 3.2, 36);
    pinspotCool.position.set(-7.5, -5.5, 11.0);
    rootGroup.add(pinspotCool);

    // 1. Central Faceted Mirrorball
    const ballGeo = new THREE.SphereGeometry(2.55, 48, 36);
    const ballMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: discoTileTex || null,
        normalMap: discoNormalTex || null,
        normalScale: new THREE.Vector2(1.15, 1.15),
        roughnessMap: discoRoughnessTex || null,
        metalnessMap: discoMetalnessTex || null,
        metalness: 0.98,
        roughness: 0.08,
        envMap: silverGlassEnvMap || null,
        envMapIntensity: 2.6
    });
    const mirrorball = new THREE.Mesh(ballGeo, ballMat);
    rootGroup.add(mirrorball);

    // Anamorphic horizontal prism flare across mirrorball center
    const flareMat = new THREE.SpriteMaterial({
        map: anamorphicFlareTex || starburstTex || null,
        color: pal[0],
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const flareSprite = new THREE.Sprite(flareMat);
    flareSprite.scale.set(14.5, 3.6, 1);
    flareSprite.position.z = 2.6;
    rootGroup.add(flareSprite);

    const coreStarMat = new THREE.SpriteMaterial({
        map: starburstTex || null,
        color: 0xffffff,
        transparent: true,
        opacity: 0.35,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const coreStar = new THREE.Sprite(coreStarMat);
    coreStar.scale.set(6.5, 6.5, 1);
    coreStar.position.z = 2.75;
    rootGroup.add(coreStar);

    // 2. Volumetric Laser Tunnel Rings (12 concentric octagonal/hex prism rings — <= 24 draw calls)
    const RING_COUNT = 12;
    const tunnelGroup = new THREE.Group();
    rootGroup.add(tunnelGroup);
    const ringGeo = new THREE.TorusGeometry(6.8, 0.065, 8, 8);
    const rings = [];
    for (let i = 0; i < RING_COUNT; i++) {
        const rMat = new THREE.MeshBasicMaterial({
            color: pal[i % pal.length],
            transparent: true,
            opacity: 0.45,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const rMesh = new THREE.Mesh(ringGeo, rMat);
        rMesh.position.z = -24 + i * 3.0;
        tunnelGroup.add(rMesh);
        rings.push({ mesh: rMesh, mat: rMat, zOffset: i / RING_COUNT });
    }

    // 3. 16 Volumetric Additive Laser Beams firing from tunnel rim straight INTO the mirrorball!
    const BEAM_COUNT = 16;
    const laserGroup = new THREE.Group();
    rootGroup.add(laserGroup);
    const beamGeo = new THREE.CylinderGeometry(0.05, 0.52, 13.5, 10, 1, true);
    beamGeo.translate(0, 6.75, 0);
    const beams = [];
    for (let i = 0; i < BEAM_COUNT; i++) {
        const bMat = new THREE.ShaderMaterial({
            uniforms: {
                uColor: { value: new THREE.Color(pal[i % pal.length]) },
                uIntensity: { value: 0.55 },
                uTime: { value: 0 },
                uSeed: { value: i * 1.37 }
            },
            vertexShader: VolumetricLaserBeamShader.vertexShader,
            fragmentShader: VolumetricLaserBeamShader.fragmentShader,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending
        });
        const bMesh = new THREE.Mesh(beamGeo, bMat);
        const angle = (i / BEAM_COUNT) * Math.PI * 2;
        bMesh.rotation.z = angle;
        bMesh.rotation.x = (i % 2 === 0 ? 0.36 : -0.32);
        laserGroup.add(bMesh);
        beams.push({ mesh: bMesh, mat: bMat, baseAngle: angle, tiltSign: i % 2 === 0 ? 1 : -1 });
    }

    // 4. 260 Beat-Quantized Diamond Light Shards (single InstancedMesh draw call!)
    const MAX_SHARDS = 260;
    const shardGeo = new THREE.OctahedronGeometry(0.24, 0);
    shardGeo.scale(0.35, 2.35, 0.22); // Razor-sharp elongated prism light shard
    const shardMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const shardInst = new THREE.InstancedMesh(shardGeo, shardMat, MAX_SHARDS);
    rootGroup.add(shardInst);

    // Pre-allocated flat typed arrays for shard orbits
    const sAngle = new Float32Array(MAX_SHARDS);
    const sElev = new Float32Array(MAX_SHARDS);
    const sRadius = new Float32Array(MAX_SHARDS);
    const sSpeed = new Float32Array(MAX_SHARDS);
    const sScale = new Float32Array(MAX_SHARDS);
    for (let i = 0; i < MAX_SHARDS; i++) {
        sAngle[i] = Math.random() * Math.PI * 2;
        sElev[i] = (Math.random() - 0.5) * 1.45;
        sRadius[i] = 3.2 + Math.random() * 10.2;
        sSpeed[i] = 0.25 + Math.random() * 0.85;
        sScale[i] = 0.55 + Math.random() * 1.35;
        _color.setHex(pal[i % pal.length]);
        shardInst.setColorAt(i, _color);
    }
    if (shardInst.instanceColor) shardInst.instanceColor.needsUpdate = true;

    // 5. 620 GPU Vertex-Shader Scattered Mirror Reflections
    const SCATTER_COUNT = 620;
    const scatterGeo = new THREE.BufferGeometry();
    const scPos = new Float32Array(SCATTER_COUNT * 3);
    const scTheta = new Float32Array(SCATTER_COUNT);
    const scPhi = new Float32Array(SCATTER_COUNT);
    const scSpeed = new Float32Array(SCATTER_COUNT);
    const scCol = new Float32Array(SCATTER_COUNT);
    for (let i = 0; i < SCATTER_COUNT; i++) {
        scTheta[i] = Math.random() * Math.PI * 2;
        scPhi[i] = 0.25 + Math.random() * (Math.PI - 0.5);
        scSpeed[i] = Math.random();
        scCol[i] = Math.random();
    }
    scatterGeo.setAttribute('position', new THREE.BufferAttribute(scPos, 3));
    scatterGeo.setAttribute('aTheta', new THREE.BufferAttribute(scTheta, 1));
    scatterGeo.setAttribute('aPhi', new THREE.BufferAttribute(scPhi, 1));
    scatterGeo.setAttribute('aSpeed', new THREE.BufferAttribute(scSpeed, 1));
    scatterGeo.setAttribute('aColorIdx', new THREE.BufferAttribute(scCol, 1));

    const scatterMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uBeatStep: { value: 0 },
            uPrismBurst: { value: 0.4 },
            uTension: { value: 0 },
            uCol0: { value: new THREE.Color(pal[0]) },
            uCol1: { value: new THREE.Color(pal[1]) },
            uCol2: { value: new THREE.Color(pal[2]) }
        },
        vertexShader: MirrorScatterShader.vertexShader,
        fragmentShader: MirrorScatterShader.fragmentShader,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
    });
    const scatterPoints = new THREE.Points(scatterGeo, scatterMat);
    rootGroup.add(scatterPoints);

    let tunnelFlow = 0.0;
    let beatAccum = 0.0;
    let lastBeatIdx = -1;
    let quantSnapAngle = 0.0;
    let beatPulse = 0.0;

    function applyPalette() {
        pal = LASER_PALETTES[config.palette] || LASER_PALETTES.prism_gold;
        for (let i = 0; i < RING_COUNT; i++) rings[i].mat.color.setHex(pal[i % pal.length]);
        for (let i = 0; i < BEAM_COUNT; i++) beams[i].mat.uniforms.uColor.value.setHex(pal[i % pal.length]);
        for (let i = 0; i < MAX_SHARDS; i++) {
            _color.setHex(pal[i % pal.length]);
            shardInst.setColorAt(i, _color);
        }
        if (shardInst.instanceColor) shardInst.instanceColor.needsUpdate = true;
        scatterMat.uniforms.uCol0.value.setHex(pal[0]);
        scatterMat.uniforms.uCol1.value.setHex(pal[1]);
        scatterMat.uniforms.uCol2.value.setHex(pal[2]);
        flareMat.color.setHex(pal[0]);
    }

    function update(delta, elapsedTime, audio = {}, currentBPM = 126) {
        const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
        const bpm = Math.max(60, Math.min(200, currentBPM || 126));
        const show = audio.showState || {};
        const tension = show.tension || 0;
        const dropImpact = show.dropImpact || 0;
        const energyTier = show.energyTier || 'peak';

        const rawBass = audio.bassImpact || audio.smoothedBass || 0;
        const rawTreble = audio.smoothedTreble || 0;
        const rawOverall = audio.overall || 0;
        const hasAudio = (rawBass + rawOverall) > 0.04;
        const beatPhase = (elapsedTime * (bpm / 60)) % 1.0;
        const demoBeat = Math.pow(Math.max(0, 1.0 - beatPhase * 3.0), 2.0) * 0.65;
        const bass = hasAudio ? rawBass : demoBeat;

        // Mood -> Prism Burst envelope: Warm-Up stays moody & smoky; Peak/Midnight erupts!
        const tierBase = energyTier === 'warmup' ? 0.25 : (energyTier === 'midnight' ? 1.15 : 0.72);
        const prismBurst = Math.min(1.5, tierBase + bass * 0.55 + tension * 0.7 + dropImpact * 1.1);

        beatAccum += dt * (bpm / 60);
        const beatIdx = Math.floor(beatAccum);
        if (beatIdx !== lastBeatIdx) {
            lastBeatIdx = beatIdx;
            beatPulse = 1.0;
            // Beat-quantized shard formation snap!
            quantSnapAngle += (Math.PI / 6.0);
        }
        beatPulse = Math.max(0, beatPulse - dt * 4.8);

        // Spin central mirrorball faster with energy & Tension
        mirrorball.rotation.y += dt * (0.42 + prismBurst * 0.55 + tension * 1.6);
        mirrorball.rotation.x = Math.sin(elapsedTime * 0.5) * 0.12;
        const ballScale = 1.0 + beatPulse * 0.045 + dropImpact * 0.12;
        mirrorball.scale.setScalar(ballScale);

        // Volumetric Tunnel Rings rushing smoothly forward
        const tSpeed = (0.28 + prismBurst * 0.42 + tension * 0.95) * config.tunnelSpeed;
        tunnelFlow = (tunnelFlow + dt * tSpeed) % 1.0;
        for (let i = 0; i < RING_COUNT; i++) {
            const r = rings[i];
            const prog = (r.zOffset + tunnelFlow) % 1.0;
            r.mesh.position.z = -24.0 + prog * 36.0;
            r.mesh.rotation.z = prog * 1.6 + elapsedTime * 0.35 + quantSnapAngle * 0.25;
            const edgeFade = Math.sin(prog * Math.PI);
            r.mat.opacity = Math.min(0.92, edgeFade * (0.22 + prismBurst * 0.55) * config.laserIntensity);
        }

        // Volumetric Laser Beams sweeping & converging into mirrorball
        laserGroup.rotation.z = elapsedTime * (0.25 + tension * 0.9) + quantSnapAngle * 0.15;
        for (let i = 0; i < BEAM_COUNT; i++) {
            const b = beams[i];
            const sweep = Math.sin(elapsedTime * (1.2 + tension * 2.0) + i * 0.7) * 0.24;
            b.mesh.rotation.x = b.tiltSign * (0.34 + sweep);
            b.mat.uniforms.uTime.value = elapsedTime;
            const strobeGate = (i + beatIdx) % 2 === 0 ? (0.75 + beatPulse * 0.55) : 0.42;
            b.mat.uniforms.uIntensity.value = Math.min(1.4, (0.25 + prismBurst * 0.65) * strobeGate * config.laserIntensity);
        }

        // 260 Beat-Quantized Diamond Light Shards radiating from mirrorball facets
        const activeShards = Math.max(40, Math.min(MAX_SHARDS, Math.round(config.shardCount)));
        shardInst.count = activeShards;
        const shardSpread = 0.85 + prismBurst * 0.35 + beatPulse * 0.18 + dropImpact * 0.45;
        for (let i = 0; i < activeShards; i++) {
            const ang = sAngle[i] + quantSnapAngle * (i % 2 === 0 ? 0.5 : -0.35) + elapsedTime * sSpeed[i] * 0.22;
            const rad = sRadius[i] * shardSpread;
            const x = Math.cos(ang) * rad;
            const y = Math.sin(ang) * rad * 0.72 + Math.sin(sElev[i] + elapsedTime * 0.5) * 1.4;
            const z = Math.sin(ang * 2.0 + sElev[i]) * 4.5 - 1.0;

            _dummy.position.set(x, y, z);
            // Point every shard radially outward from the central mirrorball!
            _dummy.rotation.set(0, 0, Math.atan2(y, x) - Math.PI * 0.5);
            const sc = sScale[i] * (0.55 + prismBurst * 0.65 + beatPulse * 0.42);
            _dummy.scale.set(sc * 0.75, sc * (1.1 + rawTreble * 0.8 + tension * 0.9), sc);
            _dummy.updateMatrix();
            shardInst.setMatrixAt(i, _dummy.matrix);
        }
        shardInst.instanceMatrix.needsUpdate = true;

        // GPU scatter motes + center prism flares
        scatterMat.uniforms.uTime.value = elapsedTime;
        scatterMat.uniforms.uBeatStep.value = beatAccum;
        scatterMat.uniforms.uPrismBurst.value = prismBurst;
        scatterMat.uniforms.uTension.value = tension;

        flareMat.opacity = Math.min(0.95, 0.20 + prismBurst * 0.45 + beatPulse * 0.25);
        flareSprite.scale.set(11.0 + prismBurst * 9.0, 2.4 + beatPulse * 2.6, 1);
        coreStarMat.opacity = Math.min(0.95, 0.15 + beatPulse * 0.55 + dropImpact * 0.65);
        coreStar.scale.setScalar(4.8 + beatPulse * 4.2 + dropImpact * 5.0);

        pinspotWarm.intensity = 2.4 + prismBurst * 2.6 + beatPulse * 1.5;
        pinspotCool.intensity = 2.0 + prismBurst * 2.4;
    }

    function updateConfig(patch = {}) {
        Object.assign(config, patch);
        applyPalette();
    }

    function reset() {
        beatAccum = 0;
        lastBeatIdx = -1;
        quantSnapAngle = 0;
        beatPulse = 1.0;
    }

    function getHueColor(time, bpm = 126) {
        const step = Math.floor((time * (bpm / 60)) % pal.length);
        return '#' + pal[step].toString(16).padStart(6, '0');
    }

    return {
        update,
        updateConfig,
        getConfig: () => ({ ...config }),
        reset,
        getHueColor
    };
}
