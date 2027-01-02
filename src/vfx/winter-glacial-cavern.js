// =============================================================================
// GLACIAL ICE CAVERN (FX 43 / SCENE 44)
// Full-Screen Photorealistic 60 FPS WebGL/Metal Blue Glacier Cave:
//   - True Clip-Space Full-Screen Sculpted Blue-Glacier Vault Shader (100%
//     edge-to-edge coverage — zero centered box!) with normal-mapped meltwater
//     scallops, deep sapphire absorption, backlit turquoise skylight tunnel,
//     and moving glacial caustic light contact on the ice walls.
//   - 46 Sculpted Organic Rippled Glacier Icicles & Hanging Formations
//     (organic LatheGeometry drip profile, single InstancedMesh) spanning full
//     ultrawide cave arch with physically-inspired ice Fresnel & subsurface glow.
//   - 24 Sculpted Translucent Glacial Crystal Clusters framing foreground ice
//     ledges with sharp specular light contact & internal caustics.
//   - 6 Soft Volumetric Skylight Refraction Shafts + 1,100 GPU Diamond Dust motes.
// =============================================================================

import * as THREE from 'three';

function createGlacierIcicleGeometry() {
    const pts = [];
    const steps = 18;
    const len = 6.2;
    for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const y = -t * len;
        const taper = Math.pow(1.0 - t, 1.25);
        const scallop = 1.0 + 0.16 * Math.sin(t * Math.PI * 6.5) * (1.0 - t * 0.4)
                            + 0.09 * Math.cos(t * Math.PI * 11.5);
        const r = Math.max(0.012, 0.56 * taper * scallop);
        pts.push(new THREE.Vector2(r, y));
    }
    const geo = new THREE.LatheGeometry(pts, 14);
    geo.computeVertexNormals();
    return geo;
}

function createGlacierShardClusterGeometry() {
    const pts = [
        new THREE.Vector2(0.001, -1.8),
        new THREE.Vector2(0.48, -1.15),
        new THREE.Vector2(0.68, -0.35),
        new THREE.Vector2(0.54, 0.65),
        new THREE.Vector2(0.28, 1.28),
        new THREE.Vector2(0.001, 1.85)
    ];
    const idx = new THREE.LatheGeometry(pts, 7);
    const faceted = idx.toNonIndexed();
    idx.dispose();
    faceted.computeVertexNormals();
    return faceted;
}

// TRUE FULL-SCREEN SCULPTED BLUE-GLACIER CAVERN WALLS & SKYLIGHT SHADER
const FullScreenGlacierCaveShader = {
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = vec4(position.xy, 0.9999, 1.0);
        }
    `,
    fragmentShader: `
        uniform float uTime;
        uniform float uBass;
        uniform float uPulse;
        uniform float uAspect;
        varying vec2 vUv;

        // Authentic Icelandic glacier melt-scallop relief (fast pure trig, zero vnoise!)
        float glacierRelief(vec2 p, float t) {
            float a = sin(p.x * 4.2 + sin(p.y * 3.4)) * cos(p.y * 4.6 - cos(p.x * 2.9));
            float b = sin(p.x * 9.6 - p.y * 6.2 + sin(p.x * 4.0 + p.y * 3.0)) * 0.48;
            float c = cos(p.x * 18.0 + p.y * 14.0 + t * 0.06) * 0.16;
            return a * 0.56 + b * 0.30 + c * 0.14;
        }

        void main() {
            vec2 uv = vUv - 0.5;
            vec2 p = vec2(uv.x * uAspect, uv.y);

            // Tunnel depth projection radiating from an organic glacial arch opening
            vec2 portalCenter = vec2(sin(uTime * 0.14) * 0.06, 0.10);
            vec2 dp = p - portalCenter;
            float dist = length(dp * vec2(0.88, 1.12));
            float ang = atan(dp.y, dp.x);

            // Organic sculpted cave wall depth coordinate
            float wallZ = 1.0 / (0.18 + dist * 1.45);
            vec2 wallUv = vec2(ang * 1.9, wallZ * 0.85 - uTime * 0.045);

            // Compute analytical-style normal on the sculpted glacier scallops for real light contact!
            float eps = 0.015;
            float h0 = glacierRelief(wallUv, uTime);
            float hx = glacierRelief(wallUv + vec2(eps, 0.0), uTime);
            float hy = glacierRelief(wallUv + vec2(0.0, eps), uTime);
            vec3 N = normalize(vec3((h0 - hx) * 14.0, (h0 - hy) * 14.0, 1.0));

            // Skylight directional light pouring out of the glacier opening + icy bounce
            vec3 LPortal = normalize(vec3(-dp.x * 1.4, -dp.y * 1.4 + 0.35, 0.72));
            vec3 V = vec3(0.0, 0.0, 1.0);

            float diff = max(dot(N, LPortal), 0.0);
            float spec = pow(max(dot(N, normalize(LPortal + V)), 0.0), 54.0);
            float wetRim = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.4);

            // Authentic glacier ice palette (Beer-Lambert sapphire -> luminous cyan -> glacial white)
            vec3 deepSapphire = vec3(0.010, 0.042, 0.125);
            vec3 glacierBlue  = vec3(0.032, 0.225, 0.485);
            vec3 backlitCyan  = vec3(0.14, 0.68, 0.94);
            vec3 skylightIce  = vec3(0.74, 0.95, 1.0);

            // Backlit subsurface transmission strongest near the central glacier opening & thin scallop crests
            float portalFalloff = 1.0 / (1.0 + (dist * 2.1) * (dist * 2.1));
            float thinRidge = smoothstep(-0.2, 0.72, h0);

            vec3 wallCol = mix(deepSapphire, glacierBlue, clamp(diff * 0.78 + portalFalloff * 0.65, 0.0, 1.0));
            wallCol = mix(wallCol, backlitCyan, thinRidge * (0.28 + portalFalloff * 0.62 + uBass * 0.22));

            // Shimmering refracted caustic ripples playing over the wet ice walls
            float c1 = sin(wallUv.x * 5.5 + uTime * 0.65 + cos(wallUv.y * 4.2 - uTime * 0.45));
            float c2 = cos(wallUv.y * 6.0 - uTime * 0.55 + sin(wallUv.x * 4.8));
            float cK2 = (abs(c1 + c2) * 3.4) * (abs(c1 + c2) * 3.4);
            float caustics = 1.0 / (1.0 + cK2 + 0.42 * cK2 * cK2);
            wallCol += vec3(0.32, 0.88, 1.0) * caustics * (0.24 + uBass * 0.28 + uPulse * 0.22) * (0.35 + portalFalloff * 0.65);

            // Wet specular light contact on sculpted ice facets
            wallCol += skylightIce * (spec * (1.25 + uPulse * 0.75) + wetRim * 0.35 * portalFalloff);

            // Luminous glacial skylight opening in the cave ceiling/horizon
            vec2 skyD = p - vec2(portalCenter.x, 0.22);
            float skK2 = dot(skyD * vec2(1.1, 1.4), skyD * vec2(1.1, 1.4)) * 12.0;
            float skylight = 1.0 / (1.0 + skK2 + 0.42 * skK2 * skK2);
            vec3 col = wallCol + mix(backlitCyan, skylightIce, skylight) * skylight * (0.82 + uBass * 0.32 + uPulse * 0.24);

            // Deep icy cavern floor reflection in lower 22% of frame
            float floorMask = smoothstep(0.28, 0.0, vUv.y);
            float floorSheen = 0.5 + 0.5 * sin(p.x * 16.0 + sin(vUv.y * 30.0 - uTime * 0.8));
            col = mix(col, deepSapphire * 0.8 + backlitCyan * (0.22 + floorSheen * 0.22) * portalFalloff, floorMask * 0.55);

            gl_FragColor = vec4(col, 1.0);
        }
    `
};

// REALISTIC SUBSURFACE-SCATTERING GLACIAL ICE SHADER FOR HANGING ICICLES & CLUSTERS
const GlacierFormationShader = {
    vertexShader: `
        attribute float aTone;
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        varying vec3 vWorldPos;
        varying float vTone;
        varying float vLocalY;

        void main() {
            vTone = aTone;
            vLocalY = position.y;
            vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
            vWorldPos = worldPos.xyz;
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
        varying vec3 vWorldPos;
        varying float vTone;
        varying float vLocalY;

        void main() {
            vec3 N = normalize(vNormalW);
            vec3 V = normalize(vViewDir);
            float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
            float fresnel = 0.05 + 0.95 * pow(1.0 - ndotv, 2.8);

            // Light streaming from the central glacier skylight behind & above the ice formations
            vec3 LSky  = normalize(vec3(-vWorldPos.x * 0.04, 0.85, -0.45));
            vec3 LKey  = normalize(vec3(0.28, 0.72, 0.64));
            float diff = max(dot(N, LKey), 0.0);
            float spec1 = pow(max(dot(N, normalize(LKey + V)), 0.0), 80.0);
            float spec2 = pow(max(dot(N, normalize(LSky + V)), 0.0), 32.0);

            // Translucent subsurface backlight glowing through thinner crystal ridges
            float sss = pow(clamp(dot(V, -LSky + N * 0.4), 0.0, 1.0), 2.2);
            float vein = 0.5 + 0.5 * sin(vLocalY * 4.5 + vWorldPos.x * 0.4 + uTime * 1.2 + vTone * 10.0);

            vec3 deepIce = vec3(0.02, 0.12, 0.30);
            vec3 aquaIce = mix(vec3(0.10, 0.62, 0.92), vec3(0.26, 0.76, 1.0), vTone);
            vec3 iceSpec = vec3(0.92, 0.98, 1.0);

            vec3 col = mix(deepIce, aquaIce, 0.25 + diff * 0.42 + sss * (0.55 + uBass * 0.35));
            col += vec3(0.35, 0.88, 1.0) * vein * (0.14 + uBass * 0.22);
            col += vec3(0.68, 0.94, 1.0) * fresnel * (1.05 + uBass * 0.35);
            col += iceSpec * (spec1 * (1.95 + uPulse * 0.95) + spec2 * 0.65);

            float alpha = clamp(0.56 + fresnel * 0.42 + spec1 * 0.5, 0.0, 0.97);
            gl_FragColor = vec4(col, alpha);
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
            float k2 = (across * 2.4) * (across * 2.4);
            float core = 1.0 / (1.0 + k2 + 0.42 * k2 * k2);
            float along = smoothstep(0.0, 0.16, vUv.y) * (1.0 - smoothstep(0.66, 1.0, vUv.y));
            float shimmer = 0.76 + 0.24 * sin(vUv.y * 14.0 - uTime * 1.8 + uSeed * 7.0);

            float alpha = core * along * shimmer * uIntensity;
            if (alpha < 0.008) discard;
            vec3 col = mix(uColor, vec3(0.95, 0.99, 1.0), core * 0.55);
            gl_FragColor = vec4(col * 1.2, alpha);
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
            float yCycle = fract(aSeed.x + uTime * (0.015 + aSeed.y * 0.028));
            vec3 pos = vec3(
                position.x + sin(uTime * (0.32 + aSeed.z * 0.45) + aSeed.y * 15.0) * 1.8,
                mix(-22.0, 22.0, yCycle),
                position.z + cos(uTime * 0.25 + aSeed.x * 12.0) * 1.2
            );
            vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
            gl_Position = projectionMatrix * mvPos;

            float tw = 0.42 + 0.58 * sin(uTime * (2.4 + aSeed.z * 4.2) + aSeed.x * 30.0);
            vTwinkle = tw * (0.72 + uTreble * 0.72 + uPulse * 0.52);
            vAlpha = smoothstep(0.0, 0.14, yCycle) * (1.0 - smoothstep(0.84, 1.0, yCycle));

            float sz = (3.5 + aSeed.y * 8.5) * (0.85 + vTwinkle * 0.42);
            gl_PointSize = clamp(sz * (18.0 / max(3.0, -mvPos.z)), 1.5, 22.0);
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
            float edge = 1.0 - smoothstep(0.06, 0.48, diamond);
            vec3 col = mix(vec3(0.42, 0.88, 1.0), vec3(1.0, 0.99, 1.0), edge);
            gl_FragColor = vec4(col * (1.15 + vTwinkle * 0.52), clamp(edge * vAlpha * vTwinkle, 0.0, 0.92));
        }
    `
};

export function createWinterGlacialCavernScene(rootGroup, { camera } = {}) {
    const group = new THREE.Group();
    rootGroup.add(group);

    // 1. True Clip-Space Full-Screen Sculpted Blue Glacier Cave (100% edge-to-edge!)
    const vaultMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uBass: { value: 0 },
            uPulse: { value: 0 },
            uAspect: { value: (camera && camera.aspect) ? camera.aspect : 1.77 }
        },
        vertexShader: FullScreenGlacierCaveShader.vertexShader,
        fragmentShader: FullScreenGlacierCaveShader.fragmentShader,
        depthWrite: false,
        depthTest: false
    });
    const vaultMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), vaultMat);
    vaultMesh.frustumCulled = false;
    vaultMesh.renderOrder = -100;
    group.add(vaultMesh);

    const iceMat = new THREE.ShaderMaterial({
        uniforms: {
            uBass: { value: 0 },
            uPulse: { value: 0 },
            uTime: { value: 0 }
        },
        vertexShader: GlacierFormationShader.vertexShader,
        fragmentShader: GlacierFormationShader.fragmentShader,
        transparent: true,
        depthWrite: true,
        side: THREE.FrontSide
    });

    // 2. 46 Sculpted Organic Glacier Icicles arching across full ultrawide ceiling
    const ICICLE_COUNT = 46;
    const icicleGeo = createGlacierIcicleGeometry();
    const icicleTones = new Float32Array(ICICLE_COUNT);
    for (let i = 0; i < ICICLE_COUNT; i++) icicleTones[i] = Math.random();
    icicleGeo.setAttribute('aTone', new THREE.InstancedBufferAttribute(icicleTones, 1));

    const icicleMesh = new THREE.InstancedMesh(icicleGeo, iceMat, ICICLE_COUNT);
    icicleMesh.frustumCulled = false;
    icicleMesh.renderOrder = 4;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < ICICLE_COUNT; i++) {
        const t = i / (ICICLE_COUNT - 1);
        const x = (t - 0.5) * 74 + Math.sin(i * 4.3) * 1.4;
        // Natural vaulted cave arch: higher in middle, lower dramatic ice curtains on sides
        const archY = Math.cos((t - 0.5) * Math.PI) * 5.2;
        const z = -14 + ((i * 7) % 16) * 1.1;
        const sy = 0.72 + ((i * 17) % 11) * 0.16 + Math.pow(Math.abs(t - 0.5) * 2.0, 1.5) * 0.9;
        const sx = 0.65 + ((i * 13) % 8) * 0.14;

        dummy.position.set(x, 12.5 + archY, z);
        dummy.rotation.set(0, i * 0.85, (t - 0.5) * 0.12);
        dummy.scale.set(sx, sy, sx);
        dummy.updateMatrix();
        icicleMesh.setMatrixAt(i, dummy.matrix);
    }
    icicleMesh.instanceMatrix.needsUpdate = true;
    group.add(icicleMesh);

    // 3. 24 Sculpted Translucent Crystal Formations along cavern floor/side ledges
    const CLUSTER_COUNT = 24;
    const clusterGeo = createGlacierShardClusterGeometry();
    const clusterTones = new Float32Array(CLUSTER_COUNT);
    for (let i = 0; i < CLUSTER_COUNT; i++) clusterTones[i] = Math.random();
    clusterGeo.setAttribute('aTone', new THREE.InstancedBufferAttribute(clusterTones, 1));

    const clusterMesh = new THREE.InstancedMesh(clusterGeo, iceMat, CLUSTER_COUNT);
    clusterMesh.frustumCulled = false;
    clusterMesh.renderOrder = 5;

    for (let i = 0; i < CLUSTER_COUNT; i++) {
        const isLeft = i < 12;
        const idx = isLeft ? i : (i - 12);
        const side = isLeft ? -1 : 1;
        const x = side * (12.0 + (idx % 6) * 4.4 + Math.sin(idx * 2.7) * 1.4);
        const z = -14 + Math.floor(idx / 6) * 9.0 + (idx % 3) * 1.8;
        const s = 1.15 + ((idx * 11) % 7) * 0.34;
        dummy.position.set(x, -12.8 + s * 1.1, z);
        dummy.rotation.set((idx % 3 - 1) * 0.18, idx * 0.9, -side * (0.14 + (idx % 4) * 0.08));
        dummy.scale.set(s * 0.85, s * 1.45, s * 0.85);
        dummy.updateMatrix();
        clusterMesh.setMatrixAt(i, dummy.matrix);
    }
    clusterMesh.instanceMatrix.needsUpdate = true;
    group.add(clusterMesh);

    // 4. 6 Soft Volumetric Skylight Refraction Shafts
    const beamColors = [0x38bdf8, 0x7dd3fc, 0x67e8f9, 0x22d3ee, 0xbae6fd, 0x60a5fa];
    const beamMats = [];
    const beamMeshes = [];
    for (let i = 0; i < 6; i++) {
        const bMat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uIntensity: { value: 0.14 },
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
        const bMesh = new THREE.Mesh(new THREE.PlaneGeometry(14, 52), bMat);
        bMesh.position.set((i - 2.5) * 9.5, 5.0, -14 - (i % 3) * 3);
        bMesh.rotation.z = (i - 2.5) * 0.15;
        bMesh.renderOrder = 8;
        group.add(bMesh);
        beamMats.push(bMat);
        beamMeshes.push(bMesh);
    }

    // 5. 1,100 GPU Vertex-Shader Glacial Diamond Dust spanning full ultrawide cave
    const DUST_COUNT = 1100;
    const dustGeo = new THREE.BufferGeometry();
    const dustPos = new Float32Array(DUST_COUNT * 3);
    const dustSeed = new Float32Array(DUST_COUNT * 3);
    for (let i = 0; i < DUST_COUNT; i++) {
        dustPos[i * 3] = (Math.random() - 0.5) * 96;
        dustPos[i * 3 + 1] = 0;
        dustPos[i * 3 + 2] = -20 + Math.random() * 28;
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
        if (camera && camera.aspect) vaultMat.uniforms.uAspect.value = camera.aspect;

        iceMat.uniforms.uTime.value = simTime;
        iceMat.uniforms.uBass.value = smoothBass;
        iceMat.uniforms.uPulse.value = pulseEnv;

        dustMat.uniforms.uTime.value = simTime;
        dustMat.uniforms.uTreble.value = smoothTreble;
        dustMat.uniforms.uPulse.value = pulseEnv;

        // Gentle cinematic glacial cave parallax breathing
        icicleMesh.position.x = Math.sin(elapsedTime * 0.22) * 0.85;
        clusterMesh.position.x = Math.sin(elapsedTime * 0.22) * 1.25;

        for (let i = 0; i < beamMeshes.length; i++) {
            const bm = beamMeshes[i];
            const mat = beamMats[i];
            bm.rotation.z = (i - 2.5) * 0.15 + Math.sin(elapsedTime * 0.40 + i * 1.1) * 0.08;
            mat.uniforms.uTime.value = simTime;
            mat.uniforms.uIntensity.value = 0.11 + smoothBass * 0.13 + pulseEnv * 0.10;
        }
    }

    function reset() {
        simTime = 0;
        smoothBass = 0;
        smoothTreble = 0;
        pulseEnv = 0;
        icicleMesh.position.x = 0;
        clusterMesh.position.x = 0;
    }

    const HUE_PALETTE = ['#0ea5e9', '#38bdf8', '#67e8f9', '#22d3ee', '#7dd3fc', '#3b82f6'];
    function getHueColor(time, bpm = 120) {
        const bps = Math.max(0.5, (bpm || 120) / 60);
        const idx = Math.floor((time * bps * 0.5) % HUE_PALETTE.length);
        return HUE_PALETTE[idx] || '#38bdf8';
    }

    function dispose() {
        vaultMesh.geometry.dispose();
        vaultMat.dispose();
        icicleGeo.dispose();
        clusterGeo.dispose();
        iceMat.dispose();
        for (const m of beamMeshes) { m.geometry.dispose(); m.material.dispose(); }
        dustGeo.dispose();
        dustMat.dispose();
    }

    return { group, update, reset, getHueColor, dispose };
}
