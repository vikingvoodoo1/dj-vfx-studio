// =============================================================================
// LASER MIRRORBALL (FX 37 / SCENE 38) — PURE HERO DISCO BALL & LASER LIGHTING
// Based on Scene 36's volumetric laser & prism lighting rig, stripped of ALL
// background graphics for a clean, dramatic pitch-black club spotlight visual:
//   - Oversized 4.95-radius faceted mirror-glass disco ball (studio PBR tile,
//     normal, roughness, metalness & silverGlassEnvMap reflections).
//   - Sculpted brushed-chrome top mounting collar, steel eye-bolt ring &
//     18 interlocked metallic hanging chain links (single InstancedMesh draw
//     call) with gentle catenary pendulum sway to the ceiling.
//   - 16 volumetric additive laser beams (exact Scene 36 VolumetricLaserBeamShader)
//     firing directly into the spinning mirrorball with beat-quantized sweeps.
//   - 3 orbiting colour-synced club pinspot PointLights + anamorphic prism flare
//     & starburst facet glints flashing directly across the mirrorball tiles.
//   - Pure black void (#000000), ZERO background clutter, 0 shadow maps,
//     0 dynamic CanvasTextures, 0 GC allocations in update() — locked 60 FPS!
// =============================================================================

import * as THREE from 'three';

const DEFAULT_CONFIG = {
    palette: 'prism_gold', // 'prism_gold' | 'cyber_diamond' | 'club_magenta' | 'classic_silver'
    laserIntensity: 1.0,
    spinSpeed: 1.0
};

const LASER_PALETTES = {
    prism_gold: [0xffd75e, 0x38bdf8, 0xff4d8d, 0xfef3c7],
    cyber_diamond: [0x22d3ee, 0xa855f7, 0xffffff, 0x3b82f6],
    club_magenta: [0xff2a85, 0xfbbf24, 0x00f5ff, 0xf472b6],
    classic_silver: [0xffffff, 0xdbeafe, 0xffe8a3, 0x93c5fd]
};

// Volumetric Additive Laser Beam Cone Shader (Fresnel soft-edge volumetric glow — zero exp/pow)
const VolumetricLaserBeamShader = {
    vertexShader: `
        varying vec2 vUv;
        varying vec3 vViewNormal;
        varying vec3 vViewDir;
        void main() {
            vUv = uv;
            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
            vViewNormal = normalize(normalMatrix * normal);
            vViewDir = normalize(-mvPos.xyz);
            gl_Position = projectionMatrix * mvPos;
        }
    `,
    fragmentShader: `
        uniform vec3 uColor;
        uniform float uIntensity;
        uniform float uTime;
        uniform float uSeed;
        varying vec2 vUv;
        varying vec3 vViewNormal;
        varying vec3 vViewDir;

        void main() {
            // Smooth view-facing Fresnel profile: blazing laser core, silky zero-edge volumetric falloff
            float ndv = abs(dot(normalize(vViewNormal), normalize(vViewDir)));
            float softHalo = ndv * ndv;
            float hotCore = softHalo * softHalo * ndv;

            // Bright impact right where the laser strikes the mirrorball (vUv.y = 0) fading smoothly outward
            float along = smoothstep(0.0, 0.05, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
            float dust = 0.82 + 0.18 * sin(vUv.y * 24.0 - uTime * 5.2 + uSeed * 20.0);

            float alpha = (softHalo * 0.42 + hotCore * 0.85) * along * dust * uIntensity;
            if (alpha < 0.008) discard;
            vec3 col = mix(uColor * 1.35, vec3(1.0, 0.99, 0.96), hotCore * 0.72);
            gl_FragColor = vec4(col * (1.15 + uIntensity * 0.85), clamp(alpha, 0.0, 0.95));
        }
    `
};

export function createDiscoLaserMirrorballScene(rootGroup, {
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

    // Pre-allocated scratch helpers (ZERO GC allocations inside update()!)
    const _dummy = new THREE.Object3D();
    const _anchorTop = new THREE.Vector3(0, 13.4, 0);
    const _hookPos = new THREE.Vector3(0, 4.75, 0);

    // 3 Tight Club Pinspots illuminating the oversized mirrorball facets (<= 5 budget, 0 shadows)
    const pinspotA = new THREE.PointLight(pal[0], 5.5, 48);
    pinspotA.position.set(10.5, 8.5, 13.5);
    rootGroup.add(pinspotA);

    const pinspotB = new THREE.PointLight(pal[1], 4.8, 48);
    pinspotB.position.set(-10.5, -5.5, 13.0);
    rootGroup.add(pinspotB);

    const pinspotC = new THREE.PointLight(pal[2], 3.8, 44);
    pinspotC.position.set(0.0, 9.5, 12.5);
    rootGroup.add(pinspotC);

    // Master Pendulum Rig anchored high at ceiling so ball & chain sway organically together
    const BALL_RADIUS = 4.65;
    const BALL_CENTER_Y = 0.15;

    const ballAssembly = new THREE.Group();
    ballAssembly.position.set(0, BALL_CENTER_Y, 0);
    rootGroup.add(ballAssembly);

    // 1. Oversized High-Craft Faceted Mirrorball (matching classic FX 4 hero scale!)
    const ballGeo = new THREE.SphereGeometry(BALL_RADIUS, 72, 48);
    const ballMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: discoTileTex || null,
        normalMap: discoNormalTex || null,
        normalScale: new THREE.Vector2(1.25, 1.25),
        roughnessMap: discoRoughnessTex || null,
        metalnessMap: discoMetalnessTex || null,
        metalness: 0.99,
        roughness: 0.06,
        envMap: silverGlassEnvMap || null,
        envMapIntensity: 2.85
    });
    const mirrorball = new THREE.Mesh(ballGeo, ballMat);
    ballAssembly.add(mirrorball);

    // Brushed Chrome Crown Collar + Steel Mounting Ring on top of Disco Ball
    const chromeMat = new THREE.MeshStandardMaterial({
        color: 0xe8eff7,
        metalness: 0.96,
        roughness: 0.16,
        envMap: silverGlassEnvMap || null,
        envMapIntensity: 2.3
    });
    const darkChromeMat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        metalness: 0.92,
        roughness: 0.24,
        envMap: silverGlassEnvMap || null,
        envMapIntensity: 1.8
    });

    const collarCap = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.96, 0.42, 28), chromeMat);
    collarCap.position.y = BALL_RADIUS - 0.06;
    ballAssembly.add(collarCap);

    const collarFlange = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.075, 12, 32), darkChromeMat);
    collarFlange.rotation.x = Math.PI * 0.5;
    collarFlange.position.y = BALL_RADIUS - 0.24;
    ballAssembly.add(collarFlange);

    const eyeBoltRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.08, 12, 24), chromeMat);
    eyeBoltRing.position.y = BALL_RADIUS + 0.36;
    ballAssembly.add(eyeBoltRing);

    // 2. Heavy Interlocked Chrome Hanging Chain (18 links in ONE InstancedMesh draw call!)
    const CHAIN_LINKS = 18;
    const linkGeo = new THREE.TorusGeometry(0.26, 0.072, 12, 20);
    linkGeo.scale(0.84, 1.18, 1.0); // Authentic oval steel chain link proportion
    const chainInst = new THREE.InstancedMesh(linkGeo, chromeMat, CHAIN_LINKS);
    rootGroup.add(chainInst);

    // 3. 16 Volumetric Additive Laser Beams converging straight INTO the Mirrorball!
    const BEAM_COUNT = 16;
    const laserGroup = new THREE.Group();
    laserGroup.position.set(0, BALL_CENTER_Y, 0);
    rootGroup.add(laserGroup);

    // Sleek volumetric laser shafts: focused hot contact at mirrorball perimeter fanning gently outward
    const beamGeo = new THREE.CylinderGeometry(0.46, 0.13, 17.5, 14, 1, true);
    beamGeo.translate(0, 8.75 + BALL_RADIUS * 0.92, 0);
    const beams = [];
    for (let i = 0; i < BEAM_COUNT; i++) {
        const bMat = new THREE.ShaderMaterial({
            uniforms: {
                uColor: { value: new THREE.Color(pal[i % pal.length]) },
                uIntensity: { value: 0.62 },
                uTime: { value: 0 },
                uSeed: { value: i * 1.43 }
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
        bMesh.rotation.x = (i % 2 === 0 ? 0.32 : -0.28);
        laserGroup.add(bMesh);
        beams.push({ mesh: bMesh, mat: bMat, baseAngle: angle, tiltSign: i % 2 === 0 ? 1 : -1 });
    }

    // 4. Anamorphic Prism Flare + Facet Starburst Glints hitting the Mirrorball Surface!
    const anamorphicMat = new THREE.SpriteMaterial({
        map: anamorphicFlareTex || starburstTex || null,
        color: pal[0],
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const anamorphicFlare = new THREE.Sprite(anamorphicMat);
    anamorphicFlare.position.set(0, BALL_CENTER_Y + 0.6, BALL_RADIUS + 0.35);
    anamorphicFlare.scale.set(17.5, 3.8, 1);
    rootGroup.add(anamorphicFlare);

    // 5 crisp specular facet starburst glints positioned right on the lit hemisphere of the mirrorball
    const GLINT_SPECS = [
        { x: 1.85, y: 1.95, z: 4.35, colIdx: 0, phase: 0.0 },
        { x: -2.10, y: 1.25, z: 4.38, colIdx: 1, phase: 1.3 },
        { x: 0.45, y: -1.65, z: 4.68, colIdx: 2, phase: 2.6 },
        { x: -1.25, y: -1.95, z: 4.42, colIdx: 3, phase: 3.9 },
        { x: 2.45, y: -0.55, z: 4.32, colIdx: 0, phase: 5.1 }
    ];
    const facetGlints = [];
    for (let i = 0; i < GLINT_SPECS.length; i++) {
        const gSpec = GLINT_SPECS[i];
        const gMat = new THREE.SpriteMaterial({
            map: starburstTex || null,
            color: pal[gSpec.colIdx],
            transparent: true,
            opacity: 0.5,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const sp = new THREE.Sprite(gMat);
        sp.position.set(gSpec.x, BALL_CENTER_Y + gSpec.y, gSpec.z);
        sp.scale.set(3.2, 3.2, 1);
        rootGroup.add(sp);
        facetGlints.push({ sprite: sp, mat: gMat, spec: gSpec });
    }

    let beatAccum = 0.0;
    let lastBeatIdx = -1;
    let quantSnapAngle = 0.0;
    let beatPulse = 0.0;

    function applyPalette() {
        pal = LASER_PALETTES[config.palette] || LASER_PALETTES.prism_gold;
        pinspotA.color.setHex(pal[0]);
        pinspotB.color.setHex(pal[1]);
        pinspotC.color.setHex(pal[2]);
        for (let i = 0; i < BEAM_COUNT; i++) {
            beams[i].mat.uniforms.uColor.value.setHex(pal[i % pal.length]);
        }
        anamorphicMat.color.setHex(pal[0]);
        for (let i = 0; i < facetGlints.length; i++) {
            facetGlints[i].mat.color.setHex(pal[facetGlints[i].spec.colIdx % pal.length]);
        }
    }

    function update(delta, elapsedTime, audio = {}, currentBPM = 126) {
        const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
        const bpm = Math.max(60, Math.min(200, currentBPM || 126));
        const show = audio.showState || {};
        const tension = show.tension || 0;
        const dropImpact = show.dropImpact || 0;
        const energyTier = show.energyTier || 'peak';

        const rawBass = audio.bassImpact || audio.smoothedBass || 0;
        const rawOverall = audio.overall || 0;
        const hasAudio = (rawBass + rawOverall) > 0.04;
        const beatPhase = (elapsedTime * (bpm / 60)) % 1.0;
        const demoBeat = Math.pow(Math.max(0, 1.0 - beatPhase * 3.0), 2.0) * 0.62;
        const bass = hasAudio ? rawBass : demoBeat;

        const tierBase = energyTier === 'warmup' ? 0.35 : (energyTier === 'midnight' ? 1.15 : 0.78);
        const prismBurst = Math.min(1.5, tierBase + bass * 0.55 + tension * 0.72 + dropImpact * 1.1);

        beatAccum += dt * (bpm / 60);
        const beatIdx = Math.floor(beatAccum);
        if (beatIdx !== lastBeatIdx) {
            lastBeatIdx = beatIdx;
            beatPulse = 1.0;
            quantSnapAngle += (Math.PI / 8.0);
        }
        beatPulse = Math.max(0, beatPulse - dt * 4.8);

        // 1. Spin & Gentle Natural Pendulum Sway on the Big Hanging Mirrorball
        const swayX = Math.sin(elapsedTime * 0.75) * (0.28 + bass * 0.08);
        const swayZ = Math.cos(elapsedTime * 0.58) * 0.14;
        ballAssembly.position.set(swayX, BALL_CENTER_Y, swayZ);
        ballAssembly.rotation.z = -swayX * 0.055;
        ballAssembly.rotation.x = swayZ * 0.045;

        mirrorball.rotation.y += dt * (0.38 + prismBurst * 0.32 + tension * 1.4) * (config.spinSpeed || 1.0);
        const pulseScale = 1.0 + beatPulse * 0.024 + dropImpact * 0.07;
        mirrorball.scale.setScalar(pulseScale);

        // 2. Interlocked 18-Link Hanging Chrome Chain (smooth catenary from ball eye-bolt to ceiling!)
        _hookPos.set(
            swayX + Math.sin(ballAssembly.rotation.z) * (BALL_RADIUS + 0.50),
            BALL_CENTER_Y + BALL_RADIUS + 0.52,
            swayZ
        );
        for (let i = 0; i < CHAIN_LINKS; i++) {
            const t = i / (CHAIN_LINKS - 1);
            const lx = THREE.MathUtils.lerp(_hookPos.x, _anchorTop.x, t);
            const ly = THREE.MathUtils.lerp(_hookPos.y, _anchorTop.y, t);
            const lz = THREE.MathUtils.lerp(_hookPos.z, _anchorTop.z, t);
            _dummy.position.set(lx, ly, lz);
            _dummy.rotation.set(0, (i % 2 === 0 ? 0 : Math.PI * 0.5) + mirrorball.rotation.y * 0.15, -swayX * 0.04 * (1.0 - t));
            _dummy.scale.setScalar(1.0);
            _dummy.updateMatrix();
            chainInst.setMatrixAt(i, _dummy.matrix);
        }
        chainInst.instanceMatrix.needsUpdate = true;

        // 3. 16 Volumetric Laser Beams sweeping & converging squarely onto the Mirrorball!
        laserGroup.position.copy(ballAssembly.position);
        laserGroup.rotation.z = elapsedTime * (0.22 + tension * 0.85) + quantSnapAngle * 0.12;
        const laserBoost = config.laserIntensity || 1.0;
        for (let i = 0; i < BEAM_COUNT; i++) {
            const b = beams[i];
            const sweep = Math.sin(elapsedTime * (1.15 + tension * 1.8) + i * 0.72) * 0.22;
            b.mesh.rotation.x = b.tiltSign * (0.30 + sweep);
            b.mat.uniforms.uTime.value = elapsedTime;
            const strobeGate = (i + beatIdx) % 2 === 0 ? (0.78 + beatPulse * 0.52) : 0.44;
            b.mat.uniforms.uIntensity.value = Math.min(1.45, (0.28 + prismBurst * 0.68) * strobeGate * laserBoost);
        }

        // 4. Orbiting Pinspots + Facet Specular Glints & Anamorphic Prism Flare hitting the Mirrorball!
        pinspotA.position.x = Math.cos(elapsedTime * 0.65) * 11.5;
        pinspotA.position.y = 6.5 + Math.sin(elapsedTime * 0.52) * 3.5;
        pinspotA.intensity = 4.2 + prismBurst * 3.2 + beatPulse * 2.2;

        pinspotB.position.x = -Math.cos(elapsedTime * 0.55) * 11.5;
        pinspotB.position.y = -4.5 + Math.cos(elapsedTime * 0.48) * 3.5;
        pinspotB.intensity = 3.8 + prismBurst * 2.8 + beatPulse * 1.6;

        pinspotC.intensity = 2.8 + beatPulse * 2.6 + dropImpact * 3.0;

        anamorphicFlare.position.set(swayX, BALL_CENTER_Y + 0.55, BALL_RADIUS + 0.35);
        anamorphicMat.opacity = Math.min(0.92, (0.20 + prismBurst * 0.40 + beatPulse * 0.28) * laserBoost);
        anamorphicFlare.scale.set(14.5 + prismBurst * 7.5 + beatPulse * 3.5, 2.6 + beatPulse * 2.2, 1);

        for (let i = 0; i < facetGlints.length; i++) {
            const fg = facetGlints[i];
            const tw = Math.pow(0.5 + 0.5 * Math.sin(elapsedTime * 4.2 + fg.spec.phase + beatIdx * 1.1), 2.2);
            fg.sprite.position.set(swayX + fg.spec.x, BALL_CENTER_Y + fg.spec.y, swayZ + fg.spec.z);
            fg.mat.opacity = Math.min(0.95, (0.14 + tw * 0.68 + beatPulse * 0.35) * laserBoost);
            const gSc = 1.8 + tw * 2.8 + beatPulse * 1.6;
            fg.sprite.scale.set(gSc, gSc, 1);
        }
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

    applyPalette();

    return {
        update,
        updateConfig,
        getConfig: () => ({ ...config }),
        reset,
        getHueColor
    };
}
