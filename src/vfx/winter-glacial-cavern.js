// =============================================================================
// GLACIAL ICE CAVERN (FX 43 / SCENE 44)
// Dedicated 60 FPS WebGL/Metal Post-Holiday Winter Scene:
//   - Subterranean Blue-Diamond Glacier Vault backdrop with glacial skylight shaft.
//   - 64 Ice Stalactite & Stalagmite Cathedral Spires (single InstancedMesh)
//     rendered with a translucent subsurface-scattering ice shader.
//   - 28 Floating Translucent Ice Monoliths & Faceted Crystals (single InstancedMesh)
//     levitating and rotating in mid-air with prismatic Fresnel specular glints.
//   - 6 Volumetric Glacial Refraction Light Shafts angling from the skylight.
//   - 850 GPU vertex-shader glacial diamond-dust motes glittering on treble/kick.
// =============================================================================

import * as THREE from 'three';

const CavernVaultShader = {
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform float uTime;
        uniform float uBass;
        uniform float uPulse;
        varying vec2 vUv;

        void main() {
            vec2 uv = vUv - 0.5;
            uv.x *= 1.5;

            // Deep sapphire-cerulean cavern interior
            vec3 vaultDark = vec3(0.008, 0.025, 0.068);
            vec3 vaultMid  = vec3(0.022, 0.095, 0.215);
            vec3 iceTeal   = vec3(0.08, 0.48, 0.72);

            float radial = length(uv);
            vec3 col = mix(vaultMid, vaultDark, smoothstep(0.08, 0.92, radial));

            // Glacial skylight opening high-center
            vec2 skyD = vUv - vec2(0.5, 0.92);
            skyD.x *= 1.8;
            float skK2 = dot(skyD, skyD) * 11.0;
            float skylight = 1.0 / (1.0 + skK2 + 0.42 * skK2 * skK2);
            col += vec3(0.32, 0.84, 1.0) * skylight * (0.62 + uBass * 0.35 + uPulse * 0.28);

            // Subtle icy subsurface wall ripples
            float iceWall = 0.5 + 0.5 * sin(uv.x * 9.0 + sin(uv.y * 7.0 + uTime * 0.22));
            col += iceTeal * iceWall * smoothstep(0.25, 0.95, radial) * (0.16 + uBass * 0.14);

            gl_FragColor = vec4(col, 1.0);
        }
    `
};

const SubsurfaceIceShader = {
    vertexShader: `
        attribute float aTone;
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        varying float vTone;
        varying float vHeight;

        void main() {
            vTone = aTone;
            vHeight = position.y;
            vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
            vNormalW = normalize(mat3(modelMatrix * instanceMatrix) * normal);
            vViewDir = normalize(cameraPosition - worldPos.xyz);
            gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
    `,
    fragmentShader: `
        uniform float uBass;
        uniform float uPulse;
        uniform float uTime;
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        varying float vTone;
        varying float vHeight;

        void main() {
            vec3 N = normalize(vNormalW);
            vec3 V = normalize(vViewDir);
            float ndotv = abs(dot(N, V));
            float fresnel = pow(1.0 - ndotv, 2.2);

            // Skylight directional bounce + prismatic counter-glint
            vec3 LTop = normalize(vec3(0.08, 0.92, 0.38));
            vec3 LSide = normalize(vec3(-0.72, 0.25, 0.65));
            float diff = max(dot(N, LTop), 0.0);
            float spec1 = pow(max(dot(N, normalize(LTop + V)), 0.0), 48.0);
            float spec2 = pow(max(dot(N, normalize(LSide + V)), 0.0), 22.0);

            // Subsurface teal/sapphire glow through translucent ice crystal
            vec3 deepBlue = vec3(0.03, 0.16, 0.38);
            vec3 cyanCore = mix(vec3(0.14, 0.72, 0.98), vec3(0.45, 0.56, 1.0), vTone);
            float innerPulse = 0.65 + 0.35 * sin(uTime * 1.4 + vTone * 10.0 + vHeight * 1.5);

            vec3 col = mix(deepBlue, cyanCore, 0.28 + diff * 0.52 + innerPulse * uBass * 0.32);
            col += vec3(0.68, 0.94, 1.0) * fresnel * (0.95 + uBass * 0.45);
            col += vec3(0.96, 0.99, 1.0) * (spec1 * (1.25 + uPulse * 0.85) + spec2 * 0.45);

            gl_FragColor = vec4(col, 0.86);
        }
    `
};

const RefractionBeamShader = {
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform float uTime;
        uniform float uIntensity;
        uniform float uSeed;
        uniform vec3 uColor;
        varying vec2 vUv;

        void main() {
            float across = abs(vUv.x - 0.5) * 2.0;
            float k2 = (across * 2.5) * (across * 2.5);
            float core = 1.0 / (1.0 + k2 + 0.42 * k2 * k2);
            float along = smoothstep(0.0, 0.14, vUv.y) * (1.0 - smoothstep(0.62, 1.0, vUv.y));
            float shimmer = 0.75 + 0.25 * sin(vUv.y * 16.0 - uTime * 2.2 + uSeed * 7.0);

            float alpha = core * along * shimmer * uIntensity;
            if (alpha < 0.01) discard;
            vec3 col = mix(uColor, vec3(0.95, 0.99, 1.0), core * 0.55);
            gl_FragColor = vec4(col * 1.25, alpha);
        }
    `
};

const DiamondDustShader = {
    vertexShader: `
        attribute vec3 aSeed;
        uniform float uTime;
        uniform float uTreble;
        uniform float uPulse;
        varying float vAlpha;
        varying float vTwinkle;

        void main() {
            float yCycle = fract(aSeed.x + uTime * (0.018 + aSeed.y * 0.032));
            vec3 pos = vec3(
                position.x + sin(uTime * (0.35 + aSeed.z * 0.5) + aSeed.y * 15.0) * 1.2,
                mix(-11.0, 12.0, yCycle),
                position.z + cos(uTime * 0.28 + aSeed.x * 12.0) * 0.9
            );
            vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
            gl_Position = projectionMatrix * mvPos;

            float tw = 0.45 + 0.55 * sin(uTime * (2.6 + aSeed.z * 4.5) + aSeed.x * 30.0);
            vTwinkle = tw * (0.75 + uTreble * 0.75 + uPulse * 0.55);
            vAlpha = smoothstep(0.0, 0.14, yCycle) * (1.0 - smoothstep(0.84, 1.0, yCycle));

            float sz = (4.0 + aSeed.y * 9.5) * (0.85 + vTwinkle * 0.45);
            gl_PointSize = clamp(sz * (16.0 / max(2.5, -mvPos.z)), 1.5, 24.0);
        }
    `,
    fragmentShader: `
        varying float vAlpha;
        varying float vTwinkle;

        void main() {
            if (vAlpha < 0.01) discard;
            vec2 p = gl_PointCoord - 0.5;
            float diamond = abs(p.x) + abs(p.y);
            if (diamond > 0.48) discard;
            float edge = 1.0 - smoothstep(0.08, 0.48, diamond);
            vec3 col = mix(vec3(0.42, 0.88, 1.0), vec3(1.0, 0.99, 1.0), edge);
            gl_FragColor = vec4(col * (1.15 + vTwinkle * 0.55), clamp(edge * vAlpha * vTwinkle, 0.0, 0.94));
        }
    `
};

export function createWinterGlacialCavernScene(rootGroup) {
    const group = new THREE.Group();
    rootGroup.add(group);

    // 1. Subterranean Glacier Vault Backdrop
    const vaultMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uBass: { value: 0 },
            uPulse: { value: 0 }
        },
        vertexShader: CavernVaultShader.vertexShader,
        fragmentShader: CavernVaultShader.fragmentShader,
        depthWrite: false
    });
    const vaultMesh = new THREE.Mesh(new THREE.PlaneGeometry(82, 48), vaultMat);
    vaultMesh.position.set(0, 0, -32);
    vaultMesh.renderOrder = -10;
    group.add(vaultMesh);

    // 2. 64 Ice Stalactites & Stalagmites (Single InstancedMesh)
    const SPIRE_COUNT = 64;
    const spireGeo = new THREE.ConeGeometry(0.95, 6.2, 6);
    const spireTones = new Float32Array(SPIRE_COUNT);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < SPIRE_COUNT; i++) {
        spireTones[i] = Math.random();
    }
    spireGeo.setAttribute('aTone', new THREE.InstancedBufferAttribute(spireTones, 1));

    const iceMat = new THREE.ShaderMaterial({
        uniforms: {
            uBass: { value: 0 },
            uPulse: { value: 0 },
            uTime: { value: 0 }
        },
        vertexShader: SubsurfaceIceShader.vertexShader,
        fragmentShader: SubsurfaceIceShader.fragmentShader,
        transparent: true,
        side: THREE.DoubleSide
    });
    const spireMesh = new THREE.InstancedMesh(spireGeo, iceMat, SPIRE_COUNT);
    spireMesh.frustumCulled = false;
    spireMesh.renderOrder = 3;

    // Arrange spires along cathedral ceiling (stalactites) & floor perimeter (stalagmites)
    for (let i = 0; i < SPIRE_COUNT; i++) {
        const isCeiling = i < 36;
        const t = isCeiling ? (i / 35) : ((i - 36) / 27);
        const xSpan = (t - 0.5) * 44;
        // Arch higher in center to frame the central floating crystals
        const archOffset = Math.cos((t - 0.5) * Math.PI) * 3.2;
        const z = -26 + ((i * 7) % 19);
        const sx = 0.6 + ((i * 13) % 10) * 0.14;
        const sy = 0.85 + ((i * 17) % 12) * 0.15;

        if (isCeiling) {
            dummy.position.set(xSpan, 10.8 + archOffset - sy * 1.4, z);
            dummy.rotation.set(Math.PI, (i * 0.7), (t - 0.5) * 0.16);
        } else {
            dummy.position.set(xSpan, -10.8 - archOffset * 0.4 + sy * 1.2, z);
            dummy.rotation.set(0, (i * 1.1), -(t - 0.5) * 0.12);
        }
        dummy.scale.set(sx, sy, sx);
        dummy.updateMatrix();
        spireMesh.setMatrixAt(i, dummy.matrix);
    }
    spireMesh.instanceMatrix.needsUpdate = true;
    group.add(spireMesh);

    // 3. 28 Floating Translucent Ice Monoliths (Single InstancedMesh)
    const MONOLITH_COUNT = 28;
    const monoGeo = new THREE.OctahedronGeometry(0.92, 0);
    const monoPos = monoGeo.attributes.position;
    for (let i = 0; i < monoPos.count; i++) {
        monoPos.setY(i, monoPos.getY(i) * 1.95);
    }
    monoGeo.computeVertexNormals();

    const monoTones = new Float32Array(MONOLITH_COUNT);
    const monoliths = [];
    for (let i = 0; i < MONOLITH_COUNT; i++) {
        monoTones[i] = Math.random();
        const angle = (i / MONOLITH_COUNT) * Math.PI * 2;
        const radius = i < 6 ? (2.2 + i * 0.65) : (5.5 + (i % 7) * 1.8);
        monoliths.push({
            angle,
            radius,
            baseY: (Math.random() - 0.5) * 9.5,
            baseZ: -17 + Math.random() * 11,
            orbitSpeed: (0.05 + Math.random() * 0.10) * (i % 2 === 0 ? 1 : -1),
            bobFreq: 0.4 + Math.random() * 0.6,
            phase: Math.random() * Math.PI * 2,
            rotX: Math.random() * Math.PI,
            rotY: Math.random() * Math.PI,
            spinX: (Math.random() - 0.5) * 0.45,
            spinY: (Math.random() - 0.5) * 0.72,
            scale: i < 6 ? (0.95 + Math.random() * 0.65) : (0.45 + Math.random() * 0.75)
        });
    }
    monoGeo.setAttribute('aTone', new THREE.InstancedBufferAttribute(monoTones, 1));

    const monoMesh = new THREE.InstancedMesh(monoGeo, iceMat, MONOLITH_COUNT);
    monoMesh.frustumCulled = false;
    monoMesh.renderOrder = 6;
    group.add(monoMesh);

    // 4. 6 Volumetric Glacial Refraction Beams
    const beamColors = [0x38bdf8, 0x7dd3fc, 0x818cf8, 0x22d3ee, 0xbae6fd, 0x60a5fa];
    const beamMats = [];
    const beamMeshes = [];
    for (let i = 0; i < 6; i++) {
        const bMat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uIntensity: { value: 0.18 },
                uSeed: { value: i * 1.71 },
                uColor: { value: new THREE.Color(beamColors[i]) }
            },
            vertexShader: RefractionBeamShader.vertexShader,
            fragmentShader: RefractionBeamShader.fragmentShader,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide
        });
        const bMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 32), bMat);
        bMesh.position.set((i - 2.5) * 5.2, 3.2, -16 - (i % 3) * 3);
        bMesh.rotation.z = (i - 2.5) * 0.14;
        bMesh.renderOrder = 8;
        group.add(bMesh);
        beamMats.push(bMat);
        beamMeshes.push(bMesh);
    }

    // 5. 850 GPU Vertex-Shader Glacial Diamond Dust
    const DUST_COUNT = 850;
    const dustGeo = new THREE.BufferGeometry();
    const dustPos = new Float32Array(DUST_COUNT * 3);
    const dustSeed = new Float32Array(DUST_COUNT * 3);
    for (let i = 0; i < DUST_COUNT; i++) {
        dustPos[i * 3] = (Math.random() - 0.5) * 38;
        dustPos[i * 3 + 1] = 0;
        dustPos[i * 3 + 2] = -24 + Math.random() * 21;
        dustSeed[i * 3] = Math.random();
        dustSeed[i * 3 + 1] = Math.random();
        dustSeed[i * 3 + 2] = Math.random();
    }
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeed, 3));

    const dustMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uTreble: { value: 0 },
            uPulse: { value: 0 }
        },
        vertexShader: DiamondDustShader.vertexShader,
        fragmentShader: DiamondDustShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    dustPoints.frustumCulled = false;
    dustPoints.renderOrder = 10;
    group.add(dustPoints);

    let smoothBass = 0;
    let smoothTreble = 0;
    let pulseEnv = 0;
    let simTime = 0;

    function update(delta, elapsedTime, audio) {
        const dt = Math.min(delta || 0.016, 0.05);
        const rawBass = audio ? (audio.bass || 0) : 0;
        const rawTreble = audio ? (audio.treble || audio.high || 0) : 0;
        const isBeat = audio ? !!audio.isBeat : false;

        smoothBass += (rawBass - smoothBass) * Math.min(1, dt * 8.0);
        smoothTreble += (rawTreble - smoothTreble) * Math.min(1, dt * 10.0);
        pulseEnv = Math.max(pulseEnv * Math.pow(0.08, dt), isBeat ? 1.0 : Math.max(0, rawBass - 0.54) * 1.45);
        simTime += dt * (1.0 + smoothBass * 0.55);

        vaultMat.uniforms.uTime.value = simTime;
        vaultMat.uniforms.uBass.value = smoothBass;
        vaultMat.uniforms.uPulse.value = pulseEnv;

        iceMat.uniforms.uTime.value = simTime;
        iceMat.uniforms.uBass.value = smoothBass;
        iceMat.uniforms.uPulse.value = pulseEnv;

        dustMat.uniforms.uTime.value = simTime;
        dustMat.uniforms.uTreble.value = smoothTreble;
        dustMat.uniforms.uPulse.value = pulseEnv;

        // Subtle glacial cavern camera-drift parallax via group offset
        group.position.x = Math.sin(elapsedTime * 0.22) * 0.85;
        group.position.y = Math.cos(elapsedTime * 0.17) * 0.45;

        // Sweep prismatic skylight beams
        for (let i = 0; i < beamMeshes.length; i++) {
            const bm = beamMeshes[i];
            const mat = beamMats[i];
            bm.rotation.z = (i - 2.5) * 0.14 + Math.sin(elapsedTime * 0.45 + i * 1.1) * 0.08;
            mat.uniforms.uTime.value = simTime;
            mat.uniforms.uIntensity.value = 0.13 + smoothBass * 0.15 + pulseEnv * 0.12;
        }

        // Levitate & rotate the 28 floating ice monoliths
        for (let i = 0; i < MONOLITH_COUNT; i++) {
            const m = monoliths[i];
            m.angle += m.orbitSpeed * dt * (1.0 + smoothBass * 0.8);
            m.rotX += m.spinX * dt * (1.0 + pulseEnv * 1.1);
            m.rotY += m.spinY * dt * (1.0 + pulseEnv * 1.1);

            const x = Math.cos(m.angle) * m.radius * 1.2;
            const y = m.baseY + Math.sin(elapsedTime * m.bobFreq + m.phase) * 0.95;
            const z = m.baseZ + Math.sin(m.angle) * 2.5;
            const s = m.scale * (1.0 + smoothBass * 0.18 + pulseEnv * 0.10);

            dummy.position.set(x, y, z);
            dummy.rotation.set(m.rotX, m.rotY, Math.sin(elapsedTime * 0.4 + m.phase) * 0.2);
            dummy.scale.set(s, s, s);
            dummy.updateMatrix();
            monoMesh.setMatrixAt(i, dummy.matrix);
        }
        monoMesh.instanceMatrix.needsUpdate = true;
    }

    function reset() {
        simTime = 0;
        smoothBass = 0;
        smoothTreble = 0;
        pulseEnv = 0;
        group.position.set(0, 0, 0);
    }

    const HUE_PALETTE = ['#0ea5e9', '#38bdf8', '#818cf8', '#22d3ee', '#7dd3fc', '#3b82f6'];
    function getHueColor(time, bpm = 120) {
        const bps = Math.max(0.5, (bpm || 120) / 60);
        const idx = Math.floor((time * bps * 0.5) % HUE_PALETTE.length);
        return HUE_PALETTE[idx] || '#38bdf8';
    }

    function dispose() {
        vaultMesh.geometry.dispose();
        vaultMat.dispose();
        spireGeo.dispose();
        monoGeo.dispose();
        iceMat.dispose();
        for (const m of beamMeshes) { m.geometry.dispose(); m.material.dispose(); }
        dustGeo.dispose();
        dustMat.dispose();
    }

    return { group, update, reset, getHueColor, dispose };
}
