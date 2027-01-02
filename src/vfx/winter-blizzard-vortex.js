// =============================================================================
// MIDNIGHT BLIZZARD VORTEX (FX 44 / SCENE 45)
// Dedicated 60 FPS WebGL/Metal Peak-Time Club Winter Scene:
//   - High-energy Polar Cyclone Storm Sky backdrop with swirling atmospheric rings
//     and icy cyan-white sheet lightning triggered by kick/snare transients.
//   - 8 Twisted Additive Cyclone Wind Ribbons spiraling through 3D depth.
//   - 6 Sweeping Cold Arctic Club Searchlights slicing through the snowstorm.
//   - 2,200 GPU vertex-shader helical blizzard snow particles accelerating with
//     bass energy and BPM-synced gust turbulence (zero CPU particle loops!).
//   - 48 Tumbling Flying Ice Shards (single InstancedMesh) whipping through vortex.
// =============================================================================

import * as THREE from 'three';

const StormVortexBackdropShader = {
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
        uniform float uFlash;
        varying vec2 vUv;

        void main() {
            vec2 p = vUv - 0.5;
            p.x *= 1.65;
            float r = length(p);
            float ang = atan(p.y, p.x);

            // Swirling polar cyclone spiral arms
            float spiral = 0.5 + 0.5 * sin(ang * 4.0 - r * 11.0 + uTime * 2.4 + sin(r * 6.0 - uTime * 1.3));
            float spiral2 = 0.5 + 0.5 * cos(ang * 6.0 - r * 16.0 + uTime * 3.1);

            vec3 stormDark = vec3(0.010, 0.020, 0.048);
            vec3 stormBlue = vec3(0.035, 0.135, 0.285);
            vec3 stormCyan = vec3(0.18, 0.72, 0.98);

            vec3 col = mix(stormDark, stormBlue, smoothstep(0.08, 0.85, r) * (0.45 + 0.55 * spiral));
            col += stormCyan * (spiral * spiral2) * smoothstep(0.12, 0.92, r) * (0.28 + uBass * 0.42);

            // Eye of the polar vortex subtle glow
            float eyeK2 = r * r * 18.0;
            float eyeGlow = 1.0 / (1.0 + eyeK2 + 0.42 * eyeK2 * eyeK2);
            col += vec3(0.45, 0.88, 1.0) * eyeGlow * (0.30 + uBass * 0.38);

            // Kick-triggered sheet lightning burst across cloud bands
            float bolt = 0.5 + 0.5 * sin(p.x * 14.0 + uTime * 9.0) * cos(p.y * 10.0 - uTime * 7.0);
            col += vec3(0.75, 0.95, 1.0) * uFlash * (0.35 + 0.65 * bolt);

            gl_FragColor = vec4(col, 1.0);
        }
    `
};

const WindRibbonShader = {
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
        uniform float uFlash;
        uniform float uSeed;
        varying vec2 vUv;

        void main() {
            // Soft ribbon edge across width
            float across = abs(vUv.y - 0.5) * 2.0;
            float k2 = (across * 2.6) * (across * 2.6);
            float core = 1.0 / (1.0 + k2 + 0.42 * k2 * k2);

            // Fast streaking gusts along ribbon length
            float streak = 0.5 + 0.5 * sin(vUv.x * 26.0 - uTime * 6.5 + uSeed * 8.0);
            float endFade = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));

            float alpha = core * endFade * (0.28 + 0.72 * streak) * (0.24 + uBass * 0.32 + uFlash * 0.25);
            if (alpha < 0.01) discard;
            vec3 col = mix(vec3(0.24, 0.78, 1.0), vec3(0.92, 0.98, 1.0), core * 0.65 + uFlash * 0.3);
            gl_FragColor = vec4(col * 1.35, clamp(alpha, 0.0, 0.9));
        }
    `
};

const BlizzardSearchlightShader = {
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform float uIntensity;
        uniform vec3 uColor;
        varying vec2 vUv;

        void main() {
            float across = abs(vUv.x - 0.5) * 2.0;
            float k2 = (across * 2.8) * (across * 2.8);
            float beam = 1.0 / (1.0 + k2 + 0.42 * k2 * k2);
            float along = smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.65, 1.0, vUv.y));

            float alpha = beam * along * uIntensity;
            if (alpha < 0.01) discard;
            vec3 col = mix(uColor, vec3(1.0, 1.0, 1.0), beam * 0.65);
            gl_FragColor = vec4(col * 1.4, clamp(alpha, 0.0, 0.92));
        }
    `
};

const BlizzardParticlesShader = {
    vertexShader: `
        attribute vec3 aSeed;
        attribute float aRadius;
        uniform float uTime;
        uniform float uBass;
        uniform float uFlash;
        varying float vAlpha;
        varying float vStreak;

        void main() {
            // High-speed helical vortex spiraling toward viewer
            float zCycle = fract(aSeed.x + uTime * (0.18 + aSeed.y * 0.24));
            float z = mix(-28.0, 3.0, zCycle);

            float swirlSpeed = 1.4 + aSeed.z * 2.2 + uBass * 2.4;
            float angle = aSeed.y * 6.2831 + uTime * swirlSpeed - zCycle * 3.8;
            float r = aRadius * (0.55 + 0.65 * zCycle) * (1.0 + uBass * 0.22);

            vec3 pos = vec3(
                cos(angle) * r * 1.45,
                sin(angle) * r * 0.88,
                z
            );
            vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
            gl_Position = projectionMatrix * mvPos;

            float sz = (3.5 + aSeed.z * 9.5) * (1.0 + uBass * 0.45 + uFlash * 0.45);
            gl_PointSize = clamp(sz * (16.0 / max(2.2, -mvPos.z)), 1.5, 28.0);

            vAlpha = smoothstep(0.0, 0.14, zCycle) * (1.0 - smoothstep(0.84, 1.0, zCycle));
            vStreak = 0.5 + 0.5 * aSeed.z;
        }
    `,
    fragmentShader: `
        uniform float uFlash;
        varying float vAlpha;
        varying float vStreak;

        void main() {
            if (vAlpha < 0.01) discard;
            vec2 p = gl_PointCoord - 0.5;
            // Slightly diagonal wind-whipped snow streak
            vec2 sp = vec2(p.x * 0.72 + p.y * 0.69, -p.x * 0.69 + p.y * 0.72);
            sp.x *= 0.65;
            sp.y *= 1.55;
            float r2 = dot(sp, sp) * 10.0;
            float glow = 1.0 / (1.0 + r2 + 0.42 * r2 * r2);
            if (glow < 0.05) discard;
            vec3 col = mix(vec3(0.55, 0.90, 1.0), vec3(1.0, 1.0, 1.0), glow * 0.7 + uFlash * 0.3);
            gl_FragColor = vec4(col * (1.2 + uFlash * 0.6), clamp(glow * vAlpha * (0.65 + vStreak * 0.35), 0.0, 0.95));
        }
    `
};

const StormShardShader = {
    vertexShader: `
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        void main() {
            vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
            vNormalW = normalize(mat3(modelMatrix * instanceMatrix) * normal);
            vViewDir = normalize(cameraPosition - worldPos.xyz);
            gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
    `,
    fragmentShader: `
        uniform float uFlash;
        varying vec3 vNormalW;
        varying vec3 vViewDir;

        void main() {
            vec3 N = normalize(vNormalW);
            vec3 V = normalize(vViewDir);
            float fresnel = pow(1.0 - abs(dot(N, V)), 1.9);
            vec3 col = mix(vec3(0.28, 0.80, 1.0), vec3(1.0, 1.0, 1.0), fresnel * 0.75 + uFlash * 0.35);
            gl_FragColor = vec4(col * (1.1 + uFlash * 0.65), clamp(0.25 + fresnel * 0.7, 0.0, 0.95));
        }
    `
};

function createHelicalRibbonGeometry(radius, turns, height, width) {
    const segs = 72;
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const angle = t * Math.PI * 2 * turns;
        const r = radius * (0.45 + t * 0.85);
        const cx = Math.cos(angle) * r * 1.4;
        const cy = Math.sin(angle) * r * 0.85;
        const cz = -height * 0.5 + t * height;

        const nx = -Math.sin(angle) * width * 0.5;
        const ny = Math.cos(angle) * width * 0.5;

        positions.push(cx - nx, cy - ny, cz);
        positions.push(cx + nx, cy + ny, cz);
        uvs.push(t, 0, t, 1);

        if (i < segs) {
            const a = i * 2;
            const b = a + 1;
            const c = a + 2;
            const d = a + 3;
            indices.push(a, b, c, b, d, c);
        }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
}

export function createWinterBlizzardVortexScene(rootGroup) {
    const group = new THREE.Group();
    rootGroup.add(group);

    // 1. Storm Cyclone Sky Backdrop
    const bgMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uBass: { value: 0 },
            uFlash: { value: 0 }
        },
        vertexShader: StormVortexBackdropShader.vertexShader,
        fragmentShader: StormVortexBackdropShader.fragmentShader,
        depthWrite: false
    });
    const bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(82, 48), bgMat);
    bgMesh.position.set(0, 0, -32);
    bgMesh.renderOrder = -10;
    group.add(bgMesh);

    // 2. 8 Swirling Cyclone Wind Ribbons
    const ribbonGroup = new THREE.Group();
    ribbonGroup.position.set(0, 0, -14);
    group.add(ribbonGroup);

    const ribbonMats = [];
    const ribbonMeshes = [];
    for (let i = 0; i < 8; i++) {
        const geo = createHelicalRibbonGeometry(4.5 + (i % 4) * 2.1, 1.35, 24, 0.85 + (i % 3) * 0.35);
        const mat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uBass: { value: 0 },
                uFlash: { value: 0 },
                uSeed: { value: i * 1.13 }
            },
            vertexShader: WindRibbonShader.vertexShader,
            fragmentShader: WindRibbonShader.fragmentShader,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.rotation.z = (i / 8) * Math.PI * 2;
        mesh.renderOrder = 3;
        ribbonGroup.add(mesh);
        ribbonMats.push(mat);
        ribbonMeshes.push(mesh);
    }

    // 3. 6 Sweeping Cold Arctic Club Searchlights
    const beamColors = [0x00e5ff, 0xe0f7ff, 0x38bdf8, 0x00e5ff, 0xe0f7ff, 0x60a5fa];
    const searchMats = [];
    const searchMeshes = [];
    for (let i = 0; i < 6; i++) {
        const mat = new THREE.ShaderMaterial({
            uniforms: {
                uIntensity: { value: 0.22 },
                uColor: { value: new THREE.Color(beamColors[i]) }
            },
            vertexShader: BlizzardSearchlightShader.vertexShader,
            fragmentShader: BlizzardSearchlightShader.fragmentShader,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide
        });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 36), mat);
        const isLeft = i < 3;
        mesh.position.set(isLeft ? -16 : 16, -9 + (i % 3) * 4, -18 - (i % 2) * 3);
        mesh.renderOrder = 5;
        group.add(mesh);
        searchMats.push(mat);
        searchMeshes.push(mesh);
    }

    // 4. 2,200 GPU Vertex-Shader Blizzard Snow Vortex Particles
    const SNOW_COUNT = 2200;
    const snowGeo = new THREE.BufferGeometry();
    const snowPos = new Float32Array(SNOW_COUNT * 3);
    const snowSeed = new Float32Array(SNOW_COUNT * 3);
    const snowRadius = new Float32Array(SNOW_COUNT);
    for (let i = 0; i < SNOW_COUNT; i++) {
        snowSeed[i * 3] = Math.random();
        snowSeed[i * 3 + 1] = Math.random();
        snowSeed[i * 3 + 2] = Math.random();
        snowRadius[i] = 1.6 + Math.pow(Math.random(), 0.72) * 15.5;
    }
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
    snowGeo.setAttribute('aSeed', new THREE.BufferAttribute(snowSeed, 3));
    snowGeo.setAttribute('aRadius', new THREE.BufferAttribute(snowRadius, 1));

    const snowMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uBass: { value: 0 },
            uFlash: { value: 0 }
        },
        vertexShader: BlizzardParticlesShader.vertexShader,
        fragmentShader: BlizzardParticlesShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const snowPoints = new THREE.Points(snowGeo, snowMat);
    snowPoints.frustumCulled = false;
    snowPoints.renderOrder = 7;
    group.add(snowPoints);

    // 5. 48 Flying Translucent Ice Shards (Single InstancedMesh)
    const SHARD_COUNT = 48;
    const shardGeo = new THREE.TetrahedronGeometry(0.45, 0);
    const shardMat = new THREE.ShaderMaterial({
        uniforms: { uFlash: { value: 0 } },
        vertexShader: StormShardShader.vertexShader,
        fragmentShader: StormShardShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
    });
    const shardMesh = new THREE.InstancedMesh(shardGeo, shardMat, SHARD_COUNT);
    shardMesh.frustumCulled = false;
    shardMesh.renderOrder = 9;
    group.add(shardMesh);

    const shardData = [];
    for (let i = 0; i < SHARD_COUNT; i++) {
        shardData.push({
            angle: Math.random() * Math.PI * 2,
            radius: 3.5 + Math.random() * 11.5,
            z: -24 + Math.random() * 24,
            speed: 1.4 + Math.random() * 2.4,
            zSpeed: 4.5 + Math.random() * 6.5,
            rotX: Math.random() * Math.PI,
            rotY: Math.random() * Math.PI,
            scale: 0.45 + Math.random() * 0.95
        });
    }

    const dummy = new THREE.Object3D();
    let smoothBass = 0;
    let flashEnv = 0;
    let simTime = 0;

    function update(delta, elapsedTime, audio, bpm = 126) {
        const dt = Math.min(delta || 0.016, 0.05);
        const rawBass = audio ? (audio.bass || 0) : 0;
        const rawTreble = audio ? (audio.treble || audio.high || 0) : 0;
        const isBeat = audio ? !!audio.isBeat : false;

        smoothBass += (rawBass - smoothBass) * Math.min(1, dt * 10.0);
        const triggerFlash = isBeat ? 0.95 : (rawBass > 0.72 ? 0.75 : (rawTreble > 0.78 ? 0.55 : 0));
        flashEnv = Math.max(flashEnv * Math.pow(0.015, dt), triggerFlash);

        const bpmFactor = Math.max(0.75, Math.min(1.6, (bpm || 126) / 126));
        simTime += dt * bpmFactor * (1.0 + smoothBass * 1.15);

        bgMat.uniforms.uTime.value = simTime;
        bgMat.uniforms.uBass.value = smoothBass;
        bgMat.uniforms.uFlash.value = flashEnv;

        snowMat.uniforms.uTime.value = simTime;
        snowMat.uniforms.uBass.value = smoothBass;
        snowMat.uniforms.uFlash.value = flashEnv;

        shardMat.uniforms.uFlash.value = flashEnv;

        // Spin cyclone ribbons
        ribbonGroup.rotation.z = -simTime * 0.65;
        for (let i = 0; i < ribbonMats.length; i++) {
            const rm = ribbonMats[i];
            rm.uniforms.uTime.value = simTime;
            rm.uniforms.uBass.value = smoothBass;
            rm.uniforms.uFlash.value = flashEnv;
        }

        // Sweep arctic club searchlights on BPM cadence
        const beatPhase = elapsedTime * ((bpm || 126) / 60) * Math.PI;
        for (let i = 0; i < searchMeshes.length; i++) {
            const isLeft = i < 3;
            const baseAngle = isLeft ? -0.95 : 0.95;
            const sweep = Math.sin(beatPhase * 0.5 + i * 1.05) * 0.58;
            searchMeshes[i].rotation.z = baseAngle + sweep;
            searchMats[i].uniforms.uIntensity.value = 0.16 + smoothBass * 0.24 + flashEnv * 0.34;
        }

        // Whip 48 flying ice shards through vortex
        for (let i = 0; i < SHARD_COUNT; i++) {
            const s = shardData[i];
            s.angle += s.speed * dt * (1.0 + smoothBass * 1.4);
            s.z += s.zSpeed * dt * (1.0 + smoothBass * 0.95);
            if (s.z > 4.0) s.z = -24.0;
            s.rotX += dt * 3.2;
            s.rotY += dt * 2.6;

            const depthScale = 0.55 + ((s.z + 24.0) / 28.0) * 0.85;
            const r = s.radius * depthScale;
            dummy.position.set(Math.cos(s.angle) * r * 1.35, Math.sin(s.angle) * r * 0.82, s.z);
            dummy.rotation.set(s.rotX, s.rotY, s.angle);
            const sc = s.scale * (1.0 + smoothBass * 0.25);
            dummy.scale.set(sc * 0.65, sc * 1.85, sc * 0.55);
            dummy.updateMatrix();
            shardMesh.setMatrixAt(i, dummy.matrix);
        }
        shardMesh.instanceMatrix.needsUpdate = true;
    }

    function reset() {
        simTime = 0;
        smoothBass = 0;
        flashEnv = 0;
    }

    const HUE_PALETTE = ['#00e5ff', '#ffffff', '#38bdf8', '#93c5fd', '#e0f7ff', '#0284c7'];
    function getHueColor(time, bpm = 126) {
        const bps = Math.max(0.5, (bpm || 126) / 60);
        const idx = Math.floor((time * bps) % HUE_PALETTE.length);
        return HUE_PALETTE[idx] || '#00e5ff';
    }

    function dispose() {
        bgMesh.geometry.dispose();
        bgMat.dispose();
        for (const m of ribbonMeshes) { m.geometry.dispose(); m.material.dispose(); }
        for (const m of searchMeshes) { m.geometry.dispose(); m.material.dispose(); }
        snowGeo.dispose();
        snowMat.dispose();
        shardGeo.dispose();
        shardMat.dispose();
    }

    return { group, update, reset, getHueColor, dispose };
}
