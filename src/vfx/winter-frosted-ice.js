// =============================================================================
// FROSTED ICE BLOOM (FX 41 / SCENE 42)
// Dedicated 60 FPS WebGL/Metal Post-Holiday Winter Scene:
//   - Full-bleed Procedural Frost-Fern & Crystalline Ice Glass Shader blooming
//     from edges and glacial core with fast trigonometric faceted interference
//     (zero vnoise loops, zero exp(-pow)!).
//   - Shimmering Refractive Glacial Caustic Veil with chromatic cyan/amethyst
//     prism dispersion pulsing on live bass & beat transients.
//   - 72 sculpted 3D floating frosted ice crystals & prism shards (single
//     InstancedMesh draw call) with glossy Fresnel edge reflection.
//   - 750 GPU vertex-shader diamond-frost mist particles swirling in sub-zero air.
// =============================================================================

import * as THREE from 'three';

const FrostedPaneShader = {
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

        // Fast crystalline hexagonal/fern interference pattern (pure trig, ultra-fast)
        float frostField(vec2 p, float t) {
            float a = sin(p.x * 5.2 + sin(p.y * 4.1 + t * 0.25)) * cos(p.y * 5.6 - cos(p.x * 3.8 - t * 0.2));
            // Rotate 60 deg for 6-fold ice crystal symmetry
            vec2 p2 = vec2(p.x * 0.5 - p.y * 0.866, p.x * 0.866 + p.y * 0.5);
            float b = sin(p2.x * 8.4 + t * 0.18) * cos(p2.y * 8.4 - t * 0.15);
            vec2 p3 = vec2(p.x * 0.5 + p.y * 0.866, -p.x * 0.866 + p.y * 0.5);
            float c = sin(p3.x * 13.5 - p3.y * 4.2 + t * 0.22);
            return abs(a * 0.5 + b * 0.35 + c * 0.15);
        }

        void main() {
            vec2 uv = vUv - 0.5;
            uv.x *= 1.65;
            float r = length(uv);
            float ang = atan(uv.y, uv.x);

            // Deep glacial midnight base
            vec3 deepIce = vec3(0.02, 0.06, 0.14);
            vec3 glacierCyan = vec3(0.14, 0.62, 0.88);
            vec3 frostWhite = vec3(0.84, 0.96, 1.0);
            vec3 prismViolet = vec3(0.56, 0.42, 0.96);

            // 6-fold dendritic frost fern growth radiating inward from pane edges + core bloom
            float petal = 0.5 + 0.5 * cos(ang * 6.0 + sin(r * 9.0 - uTime * 0.45) * 0.7);
            float f1 = frostField(uv * 2.2, uTime);
            float f2 = frostField(uv * 4.6 + vec2(f1 * 0.45, -f1 * 0.35), uTime * 1.3);

            // Expanding frost creep mask from borders & crystalline center
            float edgeFrost = smoothstep(0.25, 0.95, r + f1 * 0.32 - uBass * 0.12);
            float fernVeins = smoothstep(0.42, 0.88, f2 * 0.75 + petal * 0.38);

            // Beat-reactive crystalline fracture ripple
            float ringDist = abs(r - fract(uTime * 0.18) * 1.25);
            float ringK2 = (ringDist * 20.0) * (ringDist * 20.0);
            float fracture = (1.0 / (1.0 + ringK2 + 0.42 * ringK2 * ringK2)) * (0.28 + uPulse * 0.95);

            vec3 col = mix(deepIce, glacierCyan * 0.78, edgeFrost * 0.85);
            col = mix(col, frostWhite, fernVeins * edgeFrost * (0.65 + uBass * 0.25));
            col += prismViolet * (f1 * f2) * (0.35 + uPulse * 0.55);
            col += vec3(0.75, 0.95, 1.0) * fracture * (0.45 + fernVeins * 0.65);

            // Crisp frost-window specular center highlight
            float coreK2 = r * r * 6.5;
            float coreGlow = 1.0 / (1.0 + coreK2 + 0.42 * coreK2 * coreK2);
            col += vec3(0.24, 0.72, 0.96) * coreGlow * (0.35 + uBass * 0.35);

            gl_FragColor = vec4(col, 1.0);
        }
    `
};

const IceCausticShader = {
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform float uTime;
        uniform float uEnergy;
        varying vec2 vUv;

        void main() {
            vec2 p = (vUv - 0.5) * 6.0;
            p.x *= 1.5;

            float c1 = sin(p.x * 1.4 + uTime * 0.7 + cos(p.y * 1.6 - uTime * 0.5));
            float c2 = cos(p.y * 1.9 - uTime * 0.6 + sin(p.x * 1.3 + uTime * 0.45));
            float line = abs(c1 + c2);
            float k2 = (line * 4.2) * (line * 4.2);
            float caustic = 1.0 / (1.0 + k2 + 0.42 * k2 * k2);

            float vig = 1.0 - smoothstep(0.35, 1.1, length(vUv - 0.5) * 1.6);
            float alpha = caustic * vig * (0.20 + uEnergy * 0.30);
            if (alpha < 0.01) discard;

            vec3 col = mix(vec3(0.32, 0.88, 1.0), vec3(0.84, 0.72, 1.0), 0.5 + 0.5 * sin(uTime + p.x));
            gl_FragColor = vec4(col * 1.35, alpha);
        }
    `
};

const CrystalShardShader = {
    vertexShader: `
        attribute float aTint;
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        varying float vTint;
        void main() {
            vTint = aTint;
            vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
            vNormalW = normalize(mat3(modelMatrix * instanceMatrix) * normal);
            vViewDir = normalize(cameraPosition - worldPos.xyz);
            gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
    `,
    fragmentShader: `
        uniform float uBass;
        uniform float uPulse;
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        varying float vTint;

        void main() {
            vec3 N = normalize(vNormalW);
            vec3 V = normalize(vViewDir);
            float ndotv = abs(dot(N, V));
            float fresnel = pow(1.0 - ndotv, 2.4);

            vec3 L1 = normalize(vec3(-0.5, 0.75, 0.6));
            vec3 L2 = normalize(vec3(0.65, -0.45, 0.55));
            float spec1 = pow(max(dot(N, normalize(L1 + V)), 0.0), 42.0);
            float spec2 = pow(max(dot(N, normalize(L2 + V)), 0.0), 18.0);

            vec3 baseCol = mix(vec3(0.32, 0.80, 1.0), vec3(0.76, 0.66, 1.0), vTint);
            vec3 col = baseCol * (0.24 + fresnel * (1.25 + uBass * 0.55))
                     + vec3(0.95, 0.99, 1.0) * (spec1 * (1.35 + uPulse * 0.8) + spec2 * 0.45);

            float alpha = clamp(0.18 + fresnel * 0.72 + spec1 * 0.75, 0.0, 0.95);
            if (alpha < 0.01) discard;
            gl_FragColor = vec4(col, alpha);
        }
    `
};

const FrostDustShader = {
    vertexShader: `
        attribute vec3 aSeed;
        uniform float uTime;
        uniform float uBass;
        uniform float uPulse;
        varying float vAlpha;
        varying float vPhase;

        void main() {
            float cycle = fract(aSeed.x + uTime * (0.04 + aSeed.y * 0.07));
            float angle = aSeed.z * 6.2831 + uTime * (0.18 + aSeed.y * 0.25);
            float radius = mix(1.8, 17.5, cycle);

            vec3 pos = vec3(
                cos(angle) * radius * 1.25,
                sin(angle) * radius * 0.78 + sin(uTime * 0.8 + aSeed.x * 12.0) * 0.9,
                -18.0 + aSeed.y * 16.0
            );
            vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
            gl_Position = projectionMatrix * mvPos;

            float sz = (5.0 + aSeed.z * 11.0) * (1.0 + uBass * 0.45 + uPulse * 0.4);
            gl_PointSize = clamp(sz * (15.0 / max(2.5, -mvPos.z)), 1.5, 28.0);
            vAlpha = smoothstep(0.0, 0.15, cycle) * (1.0 - smoothstep(0.75, 1.0, cycle));
            vPhase = aSeed.x * 20.0 + uTime * 3.5;
        }
    `,
    fragmentShader: `
        uniform float uPulse;
        varying float vAlpha;
        varying float vPhase;

        void main() {
            if (vAlpha < 0.01) discard;
            vec2 p = gl_PointCoord - 0.5;
            // Crisp 4-point ice crystal diamond glint
            float star = min(abs(p.x) * 2.8 + abs(p.y), abs(p.x) + abs(p.y) * 2.8);
            float d = length(p);
            if (d > 0.48) discard;
            float sparkle = (1.0 - smoothstep(0.05, 0.48, star)) * 0.75 + (1.0 - smoothstep(0.0, 0.35, d)) * 0.55;
            float twinkle = 0.6 + 0.4 * sin(vPhase);
            vec3 col = mix(vec3(0.55, 0.92, 1.0), vec3(1.0, 0.98, 1.0), sparkle);
            gl_FragColor = vec4(col * (1.2 + uPulse * 0.5), clamp(sparkle * twinkle * vAlpha, 0.0, 0.95));
        }
    `
};

export function createWinterFrostedIceScene(rootGroup) {
    const group = new THREE.Group();
    rootGroup.add(group);

    // 1. Procedural Frosted Glass Backdrop
    const frostMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uBass: { value: 0 },
            uPulse: { value: 0 }
        },
        vertexShader: FrostedPaneShader.vertexShader,
        fragmentShader: FrostedPaneShader.fragmentShader,
        depthWrite: false
    });
    const frostMesh = new THREE.Mesh(new THREE.PlaneGeometry(76, 44), frostMat);
    frostMesh.position.set(0, 0, -28);
    frostMesh.renderOrder = -10;
    group.add(frostMesh);

    // 2. Refractive Glacial Caustic Veil
    const causticMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uEnergy: { value: 0 }
        },
        vertexShader: IceCausticShader.vertexShader,
        fragmentShader: IceCausticShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const causticMesh = new THREE.Mesh(new THREE.PlaneGeometry(66, 38), causticMat);
    causticMesh.position.set(0, 0, -22);
    causticMesh.renderOrder = 2;
    group.add(causticMesh);

    // 3. 72 Sculpted 3D Floating Frost Shards (Single InstancedMesh)
    const SHARD_COUNT = 72;
    const shardGeo = new THREE.OctahedronGeometry(0.68, 0);
    // Elongate vertices into sharp hexagonal-style ice prisms
    const posAttr = shardGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
        posAttr.setY(i, posAttr.getY(i) * 2.15);
    }
    shardGeo.computeVertexNormals();

    const shardTints = new Float32Array(SHARD_COUNT);
    const shards = [];
    for (let i = 0; i < SHARD_COUNT; i++) {
        shardTints[i] = Math.random();
        const ringAng = (i / SHARD_COUNT) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
        const radius = 5.2 + Math.random() * 11.5;
        shards.push({
            angle: ringAng,
            radius,
            yBase: (Math.random() - 0.5) * 14,
            zBase: -16 + Math.random() * 12,
            orbitSpeed: (0.06 + Math.random() * 0.14) * (i % 2 === 0 ? 1 : -1),
            bobFreq: 0.45 + Math.random() * 0.75,
            phase: Math.random() * Math.PI * 2,
            rotX: Math.random() * Math.PI,
            rotY: Math.random() * Math.PI,
            rotZ: Math.random() * Math.PI,
            spinX: (Math.random() - 0.5) * 0.65,
            spinY: (Math.random() - 0.5) * 0.85,
            sx: 0.35 + Math.random() * 0.65,
            sy: 0.65 + Math.random() * 1.45,
            sz: 0.35 + Math.random() * 0.65
        });
    }
    shardGeo.setAttribute('aTint', new THREE.InstancedBufferAttribute(shardTints, 1));

    const shardMat = new THREE.ShaderMaterial({
        uniforms: {
            uBass: { value: 0 },
            uPulse: { value: 0 }
        },
        vertexShader: CrystalShardShader.vertexShader,
        fragmentShader: CrystalShardShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
    });
    const shardMesh = new THREE.InstancedMesh(shardGeo, shardMat, SHARD_COUNT);
    shardMesh.frustumCulled = false;
    shardMesh.renderOrder = 8;
    group.add(shardMesh);

    // 4. 750 GPU Vertex-Shader Frost Diamond Dust
    const DUST_COUNT = 750;
    const dustGeo = new THREE.BufferGeometry();
    const dustPos = new Float32Array(DUST_COUNT * 3);
    const dustSeed = new Float32Array(DUST_COUNT * 3);
    for (let i = 0; i < DUST_COUNT; i++) {
        dustSeed[i * 3] = Math.random();
        dustSeed[i * 3 + 1] = Math.random();
        dustSeed[i * 3 + 2] = Math.random();
    }
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeed, 3));

    const dustMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uBass: { value: 0 },
            uPulse: { value: 0 }
        },
        vertexShader: FrostDustShader.vertexShader,
        fragmentShader: FrostDustShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    dustPoints.frustumCulled = false;
    dustPoints.renderOrder = 10;
    group.add(dustPoints);

    // Pre-allocated scratch (Zero per-frame GC)
    const dummy = new THREE.Object3D();
    let smoothBass = 0;
    let pulseEnv = 0;
    let simTime = 0;

    function update(delta, elapsedTime, audio) {
        const dt = Math.min(delta || 0.016, 0.05);
        const rawBass = audio ? (audio.bass || 0) : 0;
        const rawTreble = audio ? (audio.treble || audio.high || 0) : 0;
        const isBeat = audio ? !!audio.isBeat : false;

        smoothBass += (rawBass - smoothBass) * Math.min(1, dt * 8.5);
        pulseEnv = Math.max(pulseEnv * Math.pow(0.06, dt), isBeat ? 1.0 : Math.min(1.0, rawTreble * 0.95 + Math.max(0, rawBass - 0.52) * 1.4));
        simTime += dt * (1.0 + smoothBass * 0.7);

        frostMat.uniforms.uTime.value = simTime;
        frostMat.uniforms.uBass.value = smoothBass;
        frostMat.uniforms.uPulse.value = pulseEnv;

        causticMat.uniforms.uTime.value = simTime;
        causticMat.uniforms.uEnergy.value = smoothBass * 0.7 + pulseEnv * 0.5;

        shardMat.uniforms.uBass.value = smoothBass;
        shardMat.uniforms.uPulse.value = pulseEnv;

        dustMat.uniforms.uTime.value = simTime;
        dustMat.uniforms.uBass.value = smoothBass;
        dustMat.uniforms.uPulse.value = pulseEnv;

        for (let i = 0; i < SHARD_COUNT; i++) {
            const s = shards[i];
            s.angle += s.orbitSpeed * dt * (1.0 + smoothBass * 0.9);
            s.rotX += s.spinX * dt * (1.0 + pulseEnv * 1.2);
            s.rotY += s.spinY * dt * (1.0 + pulseEnv * 1.2);

            const rExpand = s.radius * (1.0 + smoothBass * 0.14);
            const x = Math.cos(s.angle) * rExpand * 1.28;
            const y = s.yBase + Math.sin(elapsedTime * s.bobFreq + s.phase) * 1.15;
            const z = s.zBase + Math.sin(s.angle) * 2.8;

            const breathe = 1.0 + smoothBass * 0.22 + pulseEnv * 0.15;
            dummy.position.set(x, y, z);
            dummy.rotation.set(s.rotX, s.rotY, s.rotZ + Math.sin(elapsedTime * 0.5 + s.phase) * 0.35);
            dummy.scale.set(s.sx * breathe, s.sy * breathe, s.sz * breathe);
            dummy.updateMatrix();
            shardMesh.setMatrixAt(i, dummy.matrix);
        }
        shardMesh.instanceMatrix.needsUpdate = true;
    }

    function reset() {
        simTime = 0;
        smoothBass = 0;
        pulseEnv = 0;
    }

    const HUE_PALETTE = ['#66e0ff', '#a890ff', '#d6f8ff', '#22b8ff', '#8be8ff', '#c4b5fd'];
    function getHueColor(time, bpm = 120) {
        const bps = Math.max(0.5, (bpm || 120) / 60);
        const idx = Math.floor((time * bps * 0.5) % HUE_PALETTE.length);
        return HUE_PALETTE[idx] || '#66e0ff';
    }

    function dispose() {
        frostMesh.geometry.dispose();
        frostMat.dispose();
        causticMesh.geometry.dispose();
        causticMat.dispose();
        shardGeo.dispose();
        shardMat.dispose();
        dustGeo.dispose();
        dustMat.dispose();
    }

    return { group, update, reset, getHueColor, dispose };
}
