// =============================================================================
// CYBER-REINDEER WIREFRAME HERD (FX 31 / SCENE 32) — 60 FPS OUTRUN NEON VFX
// Features:
//   - Pack of 7 sculpted low-poly glowing neon wireframe reindeer galloping
//     across an infinite dark outrun perspective grid horizon.
//   - Beat-grid synced articulated 2-segment leg gallop stride cycle (torso pitch,
//     suspension bounce, shoulder/hip + knee/hock articulation, head bob).
//   - Dual luminous 3D trailing light ribbons streaming from every reindeer's
//     antlers — flaring, widening & crackling dramatically on high-hat rolls!
//   - Classic segmented Outrun synthwave sun, flanking low-poly wireframe alpine
//     canyon mountains, and 520 100% GPU vertex-shader cyber-snow & stars.
//   - 0 PointLights, 0 shadow maps, 0 dynamic CanvasTextures, 0 GC allocations
//     in update() — locked 60 FPS on Retina/4K displays!
// =============================================================================

import * as THREE from 'three';

const HERD_PALETTES = {
    christmas_wonderland: {
        skyTop: 0x03110b,
        skyMid: 0x072a1c,
        skyHorizon: 0x1e5c2c,
        gridNear: 0xffd94a,
        gridFar: 0x18e066,
        sunTop: 0xfffef2,
        sunMid: 0xfff3c4,
        sunBottom: 0xfde08a,
        mtnWire: 0x22c864,
        deerPrimary: 0xffd94a,
        deerSecondary: 0x22f074,
        antlerGlow: 0xfff288,
        ribbonA: 0xffe866,
        ribbonB: 0xff263b,
        rudolph: 0xff1430,
        hueColors: ['#18e066', '#ffd94a', '#ff1e3c', '#fff3c4']
    },
    outrun_classic: {
        skyTop: 0x040014,
        skyMid: 0x1a0038,
        skyHorizon: 0x6b006e,
        gridNear: 0xff00b8,
        gridFar: 0x00f0ff,
        sunTop: 0xfff58a,
        sunMid: 0xff5500,
        sunBottom: 0xff0099,
        mtnWire: 0x8833ff,
        deerPrimary: 0x00f6ff,
        deerSecondary: 0xff18b8,
        antlerGlow: 0xfff088,
        ribbonA: 0x00ffff,
        ribbonB: 0xff00dd,
        rudolph: 0xff1448,
        hueColors: ['#00f6ff', '#ff00b8', '#ff5500', '#8833ff']
    },
    arctic_laser: {
        skyTop: 0x010412,
        skyMid: 0x051438,
        skyHorizon: 0x0c3d7a,
        gridNear: 0x00d8ff,
        gridFar: 0x3b66ff,
        sunTop: 0xffffff,
        sunMid: 0x66e8ff,
        sunBottom: 0x1a48ff,
        mtnWire: 0x22aaff,
        deerPrimary: 0x70f8ff,
        deerSecondary: 0x3b78ff,
        antlerGlow: 0xffffff,
        ribbonA: 0x00f8ff,
        ribbonB: 0xffffff,
        rudolph: 0xff2266,
        hueColors: ['#00e8ff', '#3b78ff', '#ffffff', '#00aaff']
    },
    festive_cyber: {
        skyTop: 0x05010a,
        skyMid: 0x18041c,
        skyHorizon: 0x520826,
        gridNear: 0x00ff77,
        gridFar: 0xff1848,
        sunTop: 0xfff488,
        sunMid: 0xffaa00,
        sunBottom: 0xff0838,
        mtnWire: 0x00e866,
        deerPrimary: 0x00ff88,
        deerSecondary: 0xff1c44,
        antlerGlow: 0xffdd44,
        ribbonA: 0xffdd44,
        ribbonB: 0x00ff88,
        rudolph: 0xff1133,
        hueColors: ['#00ff88', '#ff1848', '#ffdd44', '#00e5ff']
    },
    ultraviolet: {
        skyTop: 0x04000f,
        skyMid: 0x190038,
        skyHorizon: 0x4b0088,
        gridNear: 0xb026ff,
        gridFar: 0x00ffbb,
        sunTop: 0x88ffee,
        sunMid: 0xd926ff,
        sunBottom: 0x5500ff,
        mtnWire: 0x00ffbb,
        deerPrimary: 0xd944ff,
        deerSecondary: 0x00ffbb,
        antlerGlow: 0x66ffee,
        ribbonA: 0x00ffbb,
        ribbonB: 0xd944ff,
        rudolph: 0xff22aa,
        hueColors: ['#b026ff', '#00ffbb', '#ff22aa', '#6644ff']
    }
};

// -----------------------------------------------------------------------------
// GLSL Shader 1: Infinite Scrolling Dark Outrun Neon Horizon Grid
// Uses fwidth() screen-space derivatives for crisp zero-moire wireframe lines!
// -----------------------------------------------------------------------------
const OutrunHorizonGridShader = {
    uniforms: {
        uTime: { value: 0.0 },
        uScrollZ: { value: 0.0 },
        uBass: { value: 0.0 },
        uHihat: { value: 0.0 },
        uColorNear: { value: new THREE.Color(0xff00b8) },
        uColorFar: { value: new THREE.Color(0x00f0ff) },
        uHorizonGlow: { value: new THREE.Color(0x6b006e) }
    },
    vertexShader: `
        varying vec2 vWorldXZ;
        varying float vDepth;
        void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldXZ = wp.xz;
            vDepth = -wp.z;
            gl_Position = projectionMatrix * viewMatrix * wp;
        }
    `,
    fragmentShader: `
        uniform float uTime;
        uniform float uScrollZ;
        uniform float uBass;
        uniform float uHihat;
        uniform vec3 uColorNear;
        uniform vec3 uColorFar;
        uniform vec3 uHorizonGlow;
        varying vec2 vWorldXZ;
        varying float vDepth;

        void main() {
            // World-space outrun grid coordinates scrolling smoothly toward the camera
            vec2 coord = vec2(vWorldXZ.x * 0.42, (vWorldXZ.y - uScrollZ) * 0.42);
            vec2 grid = abs(fract(coord - 0.5) - 0.5) / max(vec2(0.001), fwidth(coord));
            float line = 1.0 - min(min(grid.x, grid.y), 1.0);

            // Distance attenuation toward horizon & side canyon edges
            float distNorm = clamp((vDepth + 14.0) / 88.0, 0.0, 1.0);
            float horizonFade = smoothstep(1.0, 0.14, distNorm);
            float sideFade = smoothstep(54.0, 12.0, abs(vWorldXZ.x));

            // Bass-driven horizon pulse wave racing back across the grid
            float pulseWave = 0.5 + 0.5 * sin(vDepth * 0.35 - uTime * 9.0);
            float pulseBoost = 1.0 + uBass * 0.95 * smoothstep(0.55, 1.0, pulseWave);

            // Color shifts from hot magenta near camera -> electric cyan at horizon
            vec3 lineCol = mix(uColorNear, uColorFar, smoothstep(0.08, 0.78, distNorm));
            vec3 baseFloor = vec3(0.015, 0.004, 0.04) + uHorizonGlow * (distNorm * distNorm) * (0.45 + uBass * 0.25);

            // Subtle glowing center runway reflection under the galloping herd
            float runwayGlow = 1.0 / (1.0 + vWorldXZ.x * vWorldXZ.x * 0.018);
            vec3 col = baseFloor
                     + lineCol * line * horizonFade * sideFade * (1.15 * pulseBoost + uHihat * 0.35)
                     + uColorFar * runwayGlow * 0.07 * (0.6 + uBass * 0.7) * horizonFade;

            // Horizon mist band blending smoothly into sky
            float mist = smoothstep(0.68, 1.0, distNorm);
            col = mix(col, uHorizonGlow * (0.85 + uBass * 0.35), mist * 0.82);

            gl_FragColor = vec4(col, 1.0);
        }
    `
};

// -----------------------------------------------------------------------------
// GLSL Shader 2: Retro Synthwave Sky + Segmented Outrun Sun Backdrop
// Zero exp(-pow), zero vnoise — fast algebraic bell curves!
// -----------------------------------------------------------------------------
const OutrunSkySunShader = {
    uniforms: {
        uTime: { value: 0.0 },
        uBass: { value: 0.0 },
        uShowSun: { value: 1.0 },
        uSkyTop: { value: new THREE.Color(0x040014) },
        uSkyMid: { value: new THREE.Color(0x1a0038) },
        uSkyHorizon: { value: new THREE.Color(0x6b006e) },
        uSunTop: { value: new THREE.Color(0xfff58a) },
        uSunMid: { value: new THREE.Color(0xff5500) },
        uSunBottom: { value: new THREE.Color(0xff0099) }
    },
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
        uniform float uShowSun;
        uniform vec3 uSkyTop;
        uniform vec3 uSkyMid;
        uniform vec3 uSkyHorizon;
        uniform vec3 uSunTop;
        uniform vec3 uSunMid;
        uniform vec3 uSunBottom;
        varying vec2 vUv;

        void main() {
            // Vertical twilight outrun sky gradient
            float y = clamp(vUv.y, 0.0, 1.0);
            vec3 sky = y < 0.38
                ? mix(uSkyHorizon, uSkyMid, y / 0.38)
                : mix(uSkyMid, uSkyTop, (y - 0.38) / 0.62);

            // Bright horizon glow line
            float hDist = abs(y - 0.06) * 14.0;
            float hGlow = 1.0 / (1.0 + hDist * hDist);
            sky += uSkyHorizon * hGlow * (0.75 + uBass * 0.45);

            // Gentle Christmas Northern Lights ribbon shimmering high in the sky (Emerald & Warm Gold!)
            float auroraWave = sin(vUv.x * 8.5 + uTime * 0.45) * 0.07 + cos(vUv.x * 14.0 - uTime * 0.32) * 0.035;
            float auroraDist = (y - (0.58 + auroraWave)) * 9.5;
            float auroraBand = 1.0 / (1.0 + auroraDist * auroraDist + 0.42 * auroraDist * auroraDist * auroraDist * auroraDist);
            float auroraShimmer = 0.55 + 0.45 * sin(vUv.x * 26.0 - uTime * 1.4);
            vec3 auroraCol = mix(vec3(0.10, 0.85, 0.42), vec3(1.0, 0.84, 0.28), 0.35 + 0.35 * sin(vUv.x * 12.0 + uTime * 0.5));
            sky += auroraCol * auroraBand * auroraShimmer * (0.30 + uBass * 0.24);

            // Luminous Cratered Full Winter Moon (perfect circle aspect on 380x110 ultrawide sky!)
            if (uShowSun > 0.5) {
                vec2 p = vec2((vUv.x - 0.5) * 3.45, (vUv.y - 0.36) * 1.0);
                float r = length(p);
                float moonRad = 0.175 + uBass * 0.008;

                // Soft warm silver-gold moonlight corona halo
                float haloK = max(0.0, r - moonRad * 0.65) * 5.2;
                float haloK2 = haloK * haloK;
                float halo = 1.0 / (1.0 + haloK2 + 0.42 * haloK2 * haloK2);
                sky += mix(uSunBottom, uSunMid, 0.65) * halo * (0.48 + uBass * 0.28);

                if (r < moonRad) {
                    // Subtle spherical lunar limb shading + organic maria craters (zero heavy vnoise!)
                    float nx = p.x / moonRad;
                    float ny = p.y / moonRad;
                    float nz = sqrt(max(0.0, 1.0 - nx * nx - ny * ny));
                    float limb = 0.72 + 0.28 * nz;

                    float mare1 = sin(nx * 5.8 + 0.9) * cos(ny * 5.2 - 0.4);
                    float mare2 = cos(nx * 11.4 - ny * 8.6 + 1.7) * 0.5;
                    float crater = smoothstep(0.12, 0.85, 0.5 + 0.36 * mare1 + 0.22 * mare2);

                    vec3 brightLunar = mix(uSunMid, uSunTop, limb);
                    vec3 darkMare = mix(vec3(0.48, 0.54, 0.62), uSunBottom, 0.42);
                    vec3 moonCol = mix(brightLunar, darkMare, crater * 0.46);

                    // Crisp luminous silver-gold rim (balanced so craters stay sharp under ACES!)
                    float edge = smoothstep(moonRad, moonRad - 0.010, r);
                    sky = mix(sky, moonCol * (0.94 + uBass * 0.10), edge);
                }
            }

            gl_FragColor = vec4(sky, 1.0);
        }
    `
};

// -----------------------------------------------------------------------------
// GLSL Shader 3: 100% GPU Vertex-Shader Starfield + Streaking Cyber-Snow
// -----------------------------------------------------------------------------
const CyberSnowStarsShader = {
    uniforms: {
        uTime: { value: 0.0 },
        uSpeed: { value: 12.0 },
        uHihat: { value: 0.0 },
        uColorA: { value: new THREE.Color(0x00ffff) },
        uColorB: { value: new THREE.Color(0xff22cc) }
    },
    vertexShader: `
        attribute float aKind;
        attribute float aPhase;
        attribute float aSize;
        uniform float uTime;
        uniform float uSpeed;
        uniform float uHihat;
        varying float vKind;
        varying float vAlpha;
        varying float vColorMix;

        void main() {
            vKind = aKind;
            vColorMix = fract(aPhase * 7.13);
            vec3 pos = position;

            if (aKind > 0.5) {
                // Cyber-snow streaks rushing past the galloping herd toward camera
                float zSpan = 72.0;
                pos.z = mod(pos.z + uTime * (uSpeed * (0.75 + aPhase * 0.5)), zSpan) - 54.0;
                pos.y = mod(pos.y - uTime * (1.6 + aPhase * 1.4), 16.0) + 0.3;
                pos.x += sin(uTime * 1.8 + aPhase * 22.0) * 0.65;
                vAlpha = smoothstep(-54.0, -34.0, pos.z) * smoothstep(14.0, 6.0, pos.z) * (0.65 + uHihat * 0.35);
            } else {
                // Twinkling retro synthwave stars high in the sky
                float tw = 0.55 + 0.45 * sin(uTime * 3.2 + aPhase * 40.0);
                vAlpha = tw * 0.85;
            }

            vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
            gl_PointSize = clamp(aSize * (150.0 / max(2.0, -mvPosition.z)), 1.5, 11.0);
            gl_Position = projectionMatrix * mvPosition;
        }
    `,
    fragmentShader: `
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        varying float vKind;
        varying float vAlpha;
        varying float vColorMix;

        void main() {
            vec2 d = gl_PointCoord - 0.5;
            float r2 = dot(d, d);
            if (r2 > 0.25) discard;

            float glow = 1.0 / (1.0 + r2 * 26.0);
            vec3 col = mix(uColorA, uColorB, vColorMix);
            if (vKind < 0.5) col = mix(col, vec3(1.0), 0.65);
            gl_FragColor = vec4(col * 1.35, glow * vAlpha);
        }
    `
};

// -----------------------------------------------------------------------------
// GLSL Shader 4: Glowing High-Hat Reactive Antler Light Ribbon Shader
// -----------------------------------------------------------------------------
const AntlerRibbonShader = {
    uniforms: {
        uColorHead: { value: new THREE.Color(0x00ffff) },
        uColorTail: { value: new THREE.Color(0xff00dd) },
        uIntensity: { value: 0.45 },
        uTime: { value: 0.0 }
    },
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform vec3 uColorHead;
        uniform vec3 uColorTail;
        uniform float uIntensity;
        uniform float uTime;
        varying vec2 vUv;

        void main() {
            // vUv.x = 0 at antler tip -> 1 at ribbon tail; vUv.y = 0..1 across ribbon width
            float across = abs(vUv.y - 0.5) * 2.0;
            float core = 1.0 / (1.0 + across * across * 7.5);
            float alongFade = smoothstep(1.0, 0.04, vUv.x) * smoothstep(0.0, 0.04, vUv.x);

            // High-frequency neon shimmer traveling down the ribbon during hi-hat rolls
            float pulse = 0.72 + 0.28 * sin(vUv.x * 26.0 - uTime * 28.0);
            vec3 col = mix(vec3(1.0), mix(uColorHead, uColorTail, vUv.x), smoothstep(0.0, 0.28, vUv.x));
            float alpha = core * alongFade * clamp(uIntensity, 0.14, 1.8) * pulse;
            if (alpha < 0.01) discard;

            gl_FragColor = vec4(col * (1.25 + uIntensity * 0.75), clamp(alpha, 0.0, 0.96));
        }
    `
};

// -----------------------------------------------------------------------------
// Low-Poly Sculpted Reindeer Shared Geometry Builder (Built ONCE at init!)
// Creates unmistakably stag-proportioned low-poly faceted wireframe parts:
//   - Torso (muscular chest -> slim waist -> arched haunches + short tail)
//   - Neck + Sleek Faceted Head + Twin Pointed Ears
//   - Grand Branching 3D Wireframe Antler Rack + exact Left/Right tip coords
//   - Upper & Lower Articulated Leg Segments
// -----------------------------------------------------------------------------
function createSharedReindeerGeometries() {
    // 1. Sculpted Low-Poly Torso (centered at origin, facing -Z toward horizon?
    // Wait: herd gallops FORWARD toward +Z or away toward -Z?
    // Galloping TOWARD the viewer / camera (+Z, slightly angled across the grid!) OR
    // galloping INTO the sunset (-Z)?
    // Let's think! Seeing their glowing antlers, faces, Rudolph beacon & trailing ribbons
    // streaming BACKWARD behind their antlers in 3/4 heroic view is SO iconic when they
    // gallop FORWARD toward the viewer at a dynamic 3/4 angle (facing +Z, grid rushing
    // backward under them toward -Z? Wait: if they gallop toward the viewer (+Z),
    // the camera is in front backing up, so the grid rushes UNDER them toward +Z and their
    // antler light ribbons trail cleanly BEHIND them toward the horizon sun (-Z)!).
    // YES!! Facing +Z (toward the camera / slightly angled) means:
    //   - You see their glowing neon wireframe faces, Rudolph noses, broad chests,
    //     branching antlers, AND their galloping front & hind legs in dramatic 3D silhouette!
    //   - Their glowing light ribbons stream straight BACKWARD from their antlers toward
    //     the glowing Outrun sun on the horizon!

    // Helper: Build closed lofted low-poly mesh from cross-section rings along Z
    function buildLoftGeo(rings) {
        const positions = [];
        const indices = [];
        const sides = rings[0].pts.length;
        for (let r = 0; r < rings.length; r++) {
            const { z, yOff, pts } = rings[r];
            for (let s = 0; s < sides; s++) {
                positions.push(pts[s][0], pts[s][1] + yOff, z);
            }
        }
        for (let r = 0; r < rings.length - 1; r++) {
            const a0 = r * sides;
            const b0 = (r + 1) * sides;
            for (let s = 0; s < sides; s++) {
                const sn = (s + 1) % sides;
                indices.push(a0 + s, b0 + s, b0 + sn);
                indices.push(a0 + s, b0 + sn, a0 + sn);
            }
        }
        // Cap front and back
        const frontCenter = positions.length / 3;
        positions.push(0, rings[0].yOff, rings[0].z - 0.12);
        for (let s = 0; s < sides; s++) {
            indices.push(frontCenter, (s + 1) % sides, s);
        }
        const lastRing = (rings.length - 1) * sides;
        const backCenter = positions.length / 3;
        positions.push(0, rings[rings.length - 1].yOff, rings[rings.length - 1].z + 0.14);
        for (let s = 0; s < sides; s++) {
            indices.push(backCenter, lastRing + s, lastRing + ((s + 1) % sides));
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        return geo;
    }

    function diamondRing(rx, ryTop, ryBot) {
        return [
            [0, ryTop],
            [rx, ryTop * 0.25],
            [rx * 0.72, -ryBot * 0.75],
            [0, -ryBot],
            [-rx * 0.72, -ryBot * 0.75],
            [-rx, ryTop * 0.25]
        ];
    }

    // Sculpted Reindeer Torso (rear at z=-1.15 -> haunches -> waist -> broad chest at z=+0.95)
    const torsoGeo = buildLoftGeo([
        { z: -1.12, yOff: 0.12, pts: diamondRing(0.24, 0.24, 0.20) }, // Rump
        { z: -0.68, yOff: 0.14, pts: diamondRing(0.42, 0.38, 0.34) }, // Muscular haunches
        { z: -0.10, yOff: 0.08, pts: diamondRing(0.35, 0.32, 0.28) }, // Tapered waist
        { z:  0.58, yOff: 0.16, pts: diamondRing(0.46, 0.44, 0.42) }, // Broad chest/withers
        { z:  0.96, yOff: 0.24, pts: diamondRing(0.30, 0.30, 0.28) }  // Front sternum
    ]);
    const torsoEdges = new THREE.EdgesGeometry(torsoGeo, 10);

    // Sculpted Neck & Head (mounted at chest z=+0.78, y=+0.32)
    const neckHeadGeo = buildLoftGeo([
        { z:  0.00, yOff: 0.00, pts: diamondRing(0.26, 0.24, 0.24) }, // Base of neck
        { z:  0.22, yOff: 0.48, pts: diamondRing(0.20, 0.22, 0.18) }, // Mid neck
        { z:  0.38, yOff: 0.90, pts: diamondRing(0.18, 0.20, 0.16) }, // Crown/skull
        { z:  0.64, yOff: 0.84, pts: diamondRing(0.14, 0.15, 0.14) }, // Bridge of snout
        { z:  0.92, yOff: 0.72, pts: diamondRing(0.08, 0.09, 0.09) }  // Muzzle tip
    ]);
    const neckHeadEdges = new THREE.EdgesGeometry(neckHeadGeo, 10);

    // Perky Ears + Short Tail + Majestic Branching 3D Antler Rack (pure LineSegments)
    const antlerVerts = [];
    function addSeg(ax, ay, az, bx, by, bz) {
        antlerVerts.push(ax, ay, az, bx, by, bz);
    }
    // Left & Right symmetric branching stag antlers rising from skull (0.38, 1.05, ...)
    for (const s of [-1, 1]) {
        const bx = s * 0.12;
        const by = 1.06;
        const bz = 0.36;
        // Main sweeping beam (sweeps up, out, slightly back, then curls forward-up)
        const p1 = [s * 0.32, 1.42, 0.28];
        const p2 = [s * 0.62, 1.82, 0.18];
        const p3 = [s * 0.86, 2.22, 0.26]; // Outer crown tip (ribbon emitter!)
        addSeg(bx, by, bz, p1[0], p1[1], p1[2]);
        addSeg(p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
        addSeg(p2[0], p2[1], p2[2], p3[0], p3[1], p3[2]);

        // Forward brow tine
        addSeg(p1[0], p1[1], p1[2], s * 0.34, 1.62, 0.62);
        addSeg(s * 0.34, 1.62, 0.62, s * 0.28, 1.84, 0.74);

        // Mid inner fork tine
        addSeg(p2[0], p2[1], p2[2], s * 0.46, 2.14, 0.42);
        // Back royal tine
        addSeg(p2[0], p2[1], p2[2], s * 0.74, 2.08, -0.08);
        // Crown fork accent
        addSeg(p3[0], p3[1], p3[2], s * 1.02, 2.38, 0.12);

        // Pointed low-poly ear below antler base
        addSeg(s * 0.16, 0.96, 0.32, s * 0.36, 1.12, 0.24);
        addSeg(s * 0.36, 1.12, 0.24, s * 0.20, 0.90, 0.22);
        addSeg(s * 0.20, 0.90, 0.22, s * 0.16, 0.96, 0.32);
    }
    const antlerGeo = new THREE.BufferGeometry();
    antlerGeo.setAttribute('position', new THREE.Float32BufferAttribute(antlerVerts, 3));

    // Short upturned tail lines on rump
    const tailVerts = [
        0, 0.26, -1.16,  0, 0.46, -1.34,
        0, 0.46, -1.34,  0.08, 0.34, -1.24,
        0, 0.46, -1.34, -0.08, 0.34, -1.24,
        0, 0.26, -1.16,  0.08, 0.34, -1.24,
        0, 0.26, -1.16, -0.08, 0.34, -1.24
    ];
    const tailGeo = new THREE.BufferGeometry();
    tailGeo.setAttribute('position', new THREE.Float32BufferAttribute(tailVerts, 3));

    // Articulated Low-Poly Leg Segments (pivoting at y=0, extending downward along -Y)
    const upperLegGeo = new THREE.CylinderGeometry(0.11, 0.07, 0.78, 4, 1);
    upperLegGeo.translate(0, -0.39, 0);
    const upperLegEdges = new THREE.EdgesGeometry(upperLegGeo, 8);

    const lowerLegGeo = new THREE.CylinderGeometry(0.065, 0.045, 0.82, 4, 1);
    lowerLegGeo.translate(0, -0.41, 0);
    const lowerLegEdges = new THREE.EdgesGeometry(lowerLegGeo, 8);

    // Glowing nose beacon octahedron
    const noseGeo = new THREE.OctahedronGeometry(0.10, 0);

    return {
        torsoGeo,
        torsoEdges,
        neckHeadGeo,
        neckHeadEdges,
        antlerGeo,
        tailGeo,
        upperLegEdges,
        lowerLegEdges,
        noseGeo
    };
}

// -----------------------------------------------------------------------------
// Build Flanking Low-Poly Wireframe Mountain Canyon Ranges (Only 4 draw calls!)
// -----------------------------------------------------------------------------
function createOutrunMountainRanges(rootGroup) {
    function buildSideRange(sideSign) {
        const segX = 10;
        const segZ = 22;
        const width = 34;
        const depth = 96;
        const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
        geo.rotateX(-Math.PI / 2);

        const pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            const lx = pos.getX(i); // -17 .. +17
            const lz = pos.getZ(i); // -48 .. +48
            // Inner edge near canyon (sideSign * -17) stays flat at y=0; outer climbs into jagged peaks!
            const innerDist = sideSign > 0
                ? Math.max(0, (lx + width * 0.5) / width)
                : Math.max(0, (width * 0.5 - lx) / width);
            const ridge = Math.pow(innerDist, 1.35);
            const peak = (Math.sin(lz * 0.24 + sideSign * 1.4) * 0.5 + 0.5) * 6.5
                       + (Math.cos(lx * 0.45 - lz * 0.17) * 0.5 + 0.5) * 4.8
                       + Math.abs(Math.sin(lz * 0.52 + lx * 0.31)) * 3.2;
            const frontTaper = Math.min(1.0, Math.max(0.0, (44 - lz) / 22));
            pos.setY(i, ridge * peak * frontTaper);
        }
        geo.computeVertexNormals();

        const occluderMat = new THREE.MeshBasicMaterial({
            color: 0x070116,
            polygonOffset: true,
            polygonOffsetFactor: 1,
            polygonOffsetUnits: 1
        });
        const occluder = new THREE.Mesh(geo, occluderMat);
        occluder.position.set(sideSign * 31.0, -0.05, -24.0);
        occluder.renderOrder = 4;
        rootGroup.add(occluder);

        const wireMat = new THREE.LineBasicMaterial({
            color: 0x8833ff,
            transparent: true,
            opacity: 0.72,
            blending: THREE.AdditiveBlending
        });
        const wire = new THREE.LineSegments(new THREE.WireframeGeometry(geo), wireMat);
        wire.position.copy(occluder.position);
        wire.renderOrder = 5;
        rootGroup.add(wire);

        return { occluder, wire, wireMat };
    }

    return [buildSideRange(-1), buildSideRange(1)];
}

// Pre-baked Santa & Sleigh Silhouette Texture (drawn ONCE at init — zero per-frame upload!)
function createSantaSleighTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 512, 128);

    // Subtle warm golden magic aura beneath sleigh & reindeer
    ctx.fillStyle = 'rgba(255, 224, 118, 0.16)';
    ctx.beginPath();
    ctx.ellipse(250, 72, 220, 26, 0, 0, Math.PI * 2);
    ctx.fill();

    // Golden reins linking sleigh to 4 galloping reindeer silhouettes
    ctx.strokeStyle = 'rgba(255, 225, 130, 0.85)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(148, 66);
    ctx.quadraticCurveTo(255, 76, 445, 56);
    ctx.stroke();

    // Sleigh body silhouette (classic Victorian curved runners + gift sack + Santa!)
    ctx.fillStyle = '#090b16';
    ctx.strokeStyle = '#ffd966';
    ctx.lineWidth = 2.2;

    // Curved sleigh runner
    ctx.beginPath();
    ctx.moveTo(54, 96);
    ctx.lineTo(152, 96);
    ctx.quadraticCurveTo(168, 96, 174, 80);
    ctx.stroke();

    // Sleigh chassis
    ctx.beginPath();
    ctx.moveTo(58, 88);
    ctx.lineTo(148, 88);
    ctx.quadraticCurveTo(160, 74, 150, 62);
    ctx.lineTo(118, 64);
    ctx.lineTo(96, 52);
    ctx.lineTo(54, 54);
    ctx.quadraticCurveTo(44, 72, 58, 88);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gift sack & Santa with iconic red-trimmed hat silhouette
    ctx.fillStyle = '#0c0d1a';
    ctx.beginPath();
    ctx.arc(84, 52, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(118, 52, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(122, 36, 7.5, 0, Math.PI * 2);
    ctx.fill();
    // Santa red hat + white pom-pom
    ctx.fillStyle = '#ff2244';
    ctx.beginPath();
    ctx.moveTo(115, 34);
    ctx.lineTo(128, 34);
    ctx.lineTo(106, 23);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff9db';
    ctx.beginPath();
    ctx.arc(105, 24, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // 4 Silhouetted Reindeer galloping in front of sleigh (with glowing Rudolph nose on lead!)
    const deerXs = [215, 285, 355, 428];
    for (let i = 0; i < deerXs.length; i++) {
        const dx = deerXs[i];
        const dy = 66 + (i % 2 === 0 ? -4 : 4);
        ctx.fillStyle = '#090b16';
        ctx.strokeStyle = 'rgba(255, 224, 130, 0.72)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(dx, dy, 17, 7.5, -0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(dx + 11, dy - 3);
        ctx.lineTo(dx + 22, dy - 16);
        ctx.lineTo(dx + 31, dy - 14);
        ctx.lineTo(dx + 20, dy - 3);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffe58f';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(dx + 21, dy - 16);
        ctx.lineTo(dx + 17, dy - 27);
        ctx.moveTo(dx + 23, dy - 16);
        ctx.lineTo(dx + 27, dy - 26);
        ctx.stroke();
        ctx.strokeStyle = '#090b16';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(dx - 10, dy + 4); ctx.lineTo(dx - 20, dy + 17);
        ctx.moveTo(dx + 10, dy + 4); ctx.lineTo(dx + 20, dy + 16);
        ctx.stroke();

        if (i === deerXs.length - 1) {
            ctx.fillStyle = '#ff1a3c';
            ctx.beginPath();
            ctx.arc(dx + 33, dy - 14, 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(dx + 33, dy - 14, 1.8, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
}

// GPU Vertex-Shader Magic Stardust Trail streaming behind Santa's Sleigh
const SantaMagicTrailShader = {
    vertexShader: `
        attribute float aOffset;
        attribute float aSeed;
        uniform float uTime;
        uniform vec3 uSleighPos;
        uniform float uActive;
        varying float vAlpha;
        varying float vSpark;

        void main() {
            if (uActive < 0.01) {
                gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
                gl_PointSize = 0.0;
                vAlpha = 0.0;
                return;
            }
            float lag = fract(aOffset + uTime * 0.42);
            float trailDist = lag * 34.0;
            float spread = 0.45 + lag * 3.4;
            float swirlY = sin(uTime * 5.2 + aSeed * 62.8 + lag * 8.0) * spread * 0.65 - lag * 1.4;
            float swirlZ = cos(uTime * 4.4 + aSeed * 40.0) * spread * 0.4;

            vec3 pos = vec3(
                uSleighPos.x - 5.2 - trailDist,
                uSleighPos.y + swirlY,
                uSleighPos.z + swirlZ
            );
            vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
            gl_Position = projectionMatrix * mvPos;

            float sz = (9.0 + fract(aSeed * 19.3) * 14.0) * (1.0 - lag * 0.65);
            gl_PointSize = clamp(sz * (42.0 / max(8.0, -mvPos.z)), 1.5, 22.0);
            float twinkle = 0.55 + 0.45 * sin(uTime * 16.0 + aSeed * 80.0);
            vAlpha = smoothstep(0.0, 0.08, lag) * (1.0 - smoothstep(0.55, 1.0, lag)) * uActive * twinkle;
            vSpark = fract(aSeed * 13.7);
        }
    `,
    fragmentShader: `
        varying float vAlpha;
        varying float vSpark;

        void main() {
            if (vAlpha < 0.01) discard;
            vec2 p = gl_PointCoord - 0.5;
            float d2 = dot(p, p);
            if (d2 > 0.25) discard;
            float glow = 1.0 / (1.0 + d2 * 30.0 + d2 * d2 * 240.0);
            vec3 gold = vec3(1.0, 0.88, 0.42);
            vec3 mint = vec3(0.55, 1.0, 0.82);
            vec3 col = mix(gold, mint, smoothstep(0.65, 1.0, vSpark)) + vec3(0.45) * glow;
            gl_FragColor = vec4(col * 1.35, glow * vAlpha);
        }
    `
};

// -----------------------------------------------------------------------------
// Factory: createCyberReindeerHerdScene(rootGroup, { camera })
// -----------------------------------------------------------------------------
export function createCyberReindeerHerdScene(rootGroup, { camera }) {
    const config = {
        palette: 'christmas_wonderland', // 'christmas_wonderland' | 'festive_cyber' | 'arctic_laser' | 'outrun_classic' | 'ultraviolet'
        herdSize: 7, // 3 | 5 | 7
        ribbonSensitivity: 1.1,
        showOutrunSun: true,
        cameraSway: true
    };

    // Pre-allocated scratch math objects (ZERO GC allocations inside update()!)
    const scratchTipWorld = new THREE.Vector3();
    const scratchCamPos = new THREE.Vector3(0, 2.65, 13.8);
    const scratchCamLook = new THREE.Vector3(0, 1.35, -18.0);

    // 1. Retro Synthwave Sky + Segmented Outrun Sun Backdrop Plane
    const skyMat = new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.clone(OutrunSkySunShader.uniforms),
        vertexShader: OutrunSkySunShader.vertexShader,
        fragmentShader: OutrunSkySunShader.fragmentShader,
        depthWrite: false
    });
    // Ultrawide edge-to-edge sky backdrop (380x110 never truncates on 21:9 or 32:9 monitors!)
    const skyPlane = new THREE.Mesh(new THREE.PlaneGeometry(380, 110), skyMat);
    skyPlane.position.set(0, 32.0, -68.0);
    skyPlane.renderOrder = 1;
    rootGroup.add(skyPlane);

    // 1b. Animated Santa & Sleigh crossing the winter sky & glowing Full Moon + Magic Stardust Trail!
    const santaTex = createSantaSleighTexture();
    const santaMat = new THREE.MeshBasicMaterial({
        map: santaTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.96
    });
    const santaMesh = new THREE.Mesh(new THREE.PlaneGeometry(21.0, 5.25), santaMat);
    santaMesh.position.set(-70, 20.5, -60.5);
    santaMesh.renderOrder = 3;
    rootGroup.add(santaMesh);

    const TRAIL_COUNT = 240;
    const trailGeo = new THREE.BufferGeometry();
    const trailPos = new Float32Array(TRAIL_COUNT * 3);
    const trailOff = new Float32Array(TRAIL_COUNT);
    const trailSeed = new Float32Array(TRAIL_COUNT);
    for (let i = 0; i < TRAIL_COUNT; i++) {
        trailOff[i] = i / TRAIL_COUNT;
        trailSeed[i] = Math.random();
    }
    trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
    trailGeo.setAttribute('aOffset', new THREE.BufferAttribute(trailOff, 1));
    trailGeo.setAttribute('aSeed', new THREE.BufferAttribute(trailSeed, 1));

    const santaTrailMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uSleighPos: { value: new THREE.Vector3(-70, 20.5, -62.5) },
            uActive: { value: 1.0 }
        },
        vertexShader: SantaMagicTrailShader.vertexShader,
        fragmentShader: SantaMagicTrailShader.fragmentShader,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
    });
    const santaTrailPoints = new THREE.Points(trailGeo, santaTrailMat);
    santaTrailPoints.frustumCulled = false;
    santaTrailPoints.renderOrder = 4;
    rootGroup.add(santaTrailPoints);

    // 2. Infinite Scrolling Dark Outrun Neon Perspective Grid Floor
    const gridMat = new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.clone(OutrunHorizonGridShader.uniforms),
        vertexShader: OutrunHorizonGridShader.vertexShader,
        fragmentShader: OutrunHorizonGridShader.fragmentShader
    });
    const gridFloor = new THREE.Mesh(new THREE.PlaneGeometry(320, 120), gridMat);
    gridFloor.rotation.x = -Math.PI / 2;
    gridFloor.position.set(0, 0, -24.0);
    gridFloor.renderOrder = 2;
    rootGroup.add(gridFloor);

    // 3. Twin Flanking Low-Poly Wireframe Mountain Ranges
    const mountains = createOutrunMountainRanges(rootGroup);

    // 4. 520 100% GPU Vertex-Shader Starfield + Streaking Cyber-Snow
    const starSnowCount = 520;
    const ssGeo = new THREE.BufferGeometry();
    const ssPos = new Float32Array(starSnowCount * 3);
    const ssKind = new Float32Array(starSnowCount);
    const ssPhase = new Float32Array(starSnowCount);
    const ssSize = new Float32Array(starSnowCount);
    for (let i = 0; i < starSnowCount; i++) {
        const isSnow = i >= 220;
        ssKind[i] = isSnow ? 1.0 : 0.0;
        ssPhase[i] = Math.random();
        if (isSnow) {
            ssPos[i * 3 + 0] = (Math.random() - 0.5) * 34.0;
            ssPos[i * 3 + 1] = Math.random() * 14.0 + 0.5;
            ssPos[i * 3 + 2] = Math.random() * 72.0 - 54.0;
            ssSize[i] = 0.75 + Math.random() * 1.1;
        } else {
            ssPos[i * 3 + 0] = (Math.random() - 0.5) * 120.0;
            ssPos[i * 3 + 1] = 8.0 + Math.random() * 34.0;
            ssPos[i * 3 + 2] = -64.0 + Math.random() * 10.0;
            ssSize[i] = 0.7 + Math.random() * 1.25;
        }
    }
    ssGeo.setAttribute('position', new THREE.BufferAttribute(ssPos, 3));
    ssGeo.setAttribute('aKind', new THREE.BufferAttribute(ssKind, 1));
    ssGeo.setAttribute('aPhase', new THREE.BufferAttribute(ssPhase, 1));
    ssGeo.setAttribute('aSize', new THREE.BufferAttribute(ssSize, 1));
    const ssMat = new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.clone(CyberSnowStarsShader.uniforms),
        vertexShader: CyberSnowStarsShader.vertexShader,
        fragmentShader: CyberSnowStarsShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const ssPoints = new THREE.Points(ssGeo, ssMat);
    ssPoints.renderOrder = 6;
    ssPoints.frustumCulled = false;
    rootGroup.add(ssPoints);

    // 5. Pack of 7 Sculpted Low-Poly Neon Wireframe Reindeer + Dual Antler Ribbons!
    const sharedGeo = createSharedReindeerGeometries();
    const occluderCoreMat = new THREE.MeshBasicMaterial({
        color: 0x050214,
        transparent: true,
        opacity: 0.86,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1
    });
    const wirePrimaryMat = new THREE.LineBasicMaterial({
        color: 0x00f6ff,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending
    });
    const wireSecondaryMat = new THREE.LineBasicMaterial({
        color: 0xff18b8,
        transparent: true,
        opacity: 0.94,
        blending: THREE.AdditiveBlending
    });
    const antlerWireMat = new THREE.LineBasicMaterial({
        color: 0xfff088,
        transparent: true,
        opacity: 0.98,
        blending: THREE.AdditiveBlending
    });
    const rudolphMat = new THREE.MeshBasicMaterial({
        color: 0xff1448,
        blending: THREE.AdditiveBlending
    });
    const herdNoseMat = new THREE.MeshBasicMaterial({
        color: 0x00f6ff,
        blending: THREE.AdditiveBlending
    });

    const ribbonMat = new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.clone(AntlerRibbonShader.uniforms),
        vertexShader: AntlerRibbonShader.vertexShader,
        fragmentShader: AntlerRibbonShader.fragmentShader,
        transparent: true,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });

    // V-echelon herd formation across the glowing outrun grid (galloping toward viewer at heroic angle!)
    const HERD_SPECS = [
        { x:  0.0,  z:  3.4, scale: 1.18, phaseOffset: 0.00, primary: true,  isLeader: true,  tier: 3 },
        { x: -3.2,  z:  0.5, scale: 1.04, phaseOffset: 0.95, primary: false, isLeader: false, tier: 3 },
        { x:  3.3,  z:  0.2, scale: 1.04, phaseOffset: 1.85, primary: true,  isLeader: false, tier: 3 },
        { x: -6.4,  z: -3.2, scale: 0.98, phaseOffset: 2.75, primary: true,  isLeader: false, tier: 5 },
        { x:  6.5,  z: -3.6, scale: 0.98, phaseOffset: 3.60, primary: false, isLeader: false, tier: 5 },
        { x: -4.6,  z: -7.6, scale: 0.92, phaseOffset: 4.45, primary: false, isLeader: false, tier: 7 },
        { x:  4.8,  z: -8.0, scale: 0.92, phaseOffset: 5.30, primary: true,  isLeader: false, tier: 7 }
    ];

    const RIBBON_SEGMENTS = 18;

    function createAntlerRibbon() {
        const vertCount = RIBBON_SEGMENTS * 2;
        const pos = new Float32Array(vertCount * 3);
        const uvs = new Float32Array(vertCount * 2);
        const idx = [];
        for (let i = 0; i < RIBBON_SEGMENTS; i++) {
            const u = i / (RIBBON_SEGMENTS - 1);
            uvs[(i * 2) * 2 + 0] = u;
            uvs[(i * 2) * 2 + 1] = 0.0;
            uvs[(i * 2 + 1) * 2 + 0] = u;
            uvs[(i * 2 + 1) * 2 + 1] = 1.0;
            if (i < RIBBON_SEGMENTS - 1) {
                const a = i * 2;
                const b = a + 1;
                const c = a + 2;
                const d = a + 3;
                idx.push(a, b, c, b, d, c);
            }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        geo.setIndex(idx);

        const mesh = new THREE.Mesh(geo, ribbonMat);
        mesh.frustumCulled = false;
        mesh.renderOrder = 12;
        rootGroup.add(mesh);

        // Pre-allocated trail spine arrays (x, y, z)
        const spineX = new Float32Array(RIBBON_SEGMENTS);
        const spineY = new Float32Array(RIBBON_SEGMENTS);
        const spineZ = new Float32Array(RIBBON_SEGMENTS);
        return { mesh, geo, pos, spineX, spineY, spineZ, initialized: false };
    }

    const herd = [];
    for (let i = 0; i < HERD_SPECS.length; i++) {
        const spec = HERD_SPECS[i];
        const deerRoot = new THREE.Group();
        deerRoot.position.set(spec.x, 1.52 * spec.scale, spec.z);
        deerRoot.scale.setScalar(spec.scale);
        // Subtle inward dynamic turn so herd looks dramatic in perspective
        deerRoot.rotation.y = -spec.x * 0.022;
        rootGroup.add(deerRoot);

        const bodyPivot = new THREE.Group();
        deerRoot.add(bodyPivot);

        const wireMat = spec.primary ? wirePrimaryMat : wireSecondaryMat;

        // Torso core + crisp wireframe
        const torsoCore = new THREE.Mesh(sharedGeo.torsoGeo, occluderCoreMat);
        torsoCore.renderOrder = 7;
        bodyPivot.add(torsoCore);

        const torsoWire = new THREE.LineSegments(sharedGeo.torsoEdges, wireMat);
        torsoWire.renderOrder = 8;
        bodyPivot.add(torsoWire);

        const tailWire = new THREE.LineSegments(sharedGeo.tailGeo, wireMat);
        tailWire.renderOrder = 8;
        bodyPivot.add(tailWire);

        // Neck + Head + Branching Antlers Pivot
        const neckPivot = new THREE.Group();
        neckPivot.position.set(0, 0.30, 0.72);
        bodyPivot.add(neckPivot);

        const neckCore = new THREE.Mesh(sharedGeo.neckHeadGeo, occluderCoreMat);
        neckCore.renderOrder = 7;
        neckPivot.add(neckCore);

        const neckWire = new THREE.LineSegments(sharedGeo.neckHeadEdges, wireMat);
        neckWire.renderOrder = 8;
        neckPivot.add(neckWire);

        const antlerWire = new THREE.LineSegments(sharedGeo.antlerGeo, antlerWireMat);
        antlerWire.renderOrder = 9;
        neckPivot.add(antlerWire);

        // Glowing Holographic Nose Beacon (bright Rudolph crimson on leader!)
        const noseMesh = new THREE.Mesh(sharedGeo.noseGeo, spec.isLeader ? rudolphMat : herdNoseMat);
        noseMesh.position.set(0, 0.72, 0.98);
        noseMesh.scale.setScalar(spec.isLeader ? 1.35 : 0.72);
        noseMesh.renderOrder = 10;
        neckPivot.add(noseMesh);

        // Exact Anchor Transforms for Left & Right Antler Crown Tips (for trailing light ribbons!)
        const tipLeft = new THREE.Object3D();
        tipLeft.position.set(-0.86, 2.22, 0.26);
        neckPivot.add(tipLeft);

        const tipRight = new THREE.Object3D();
        tipRight.position.set(0.86, 2.22, 0.26);
        neckPivot.add(tipRight);

        // 4 Articulated 2-Segment Galloping Legs (shoulder/hip + knee/hock pivots!)
        function buildLeg(lx, ly, lz, isFront, isLeft) {
            const upperPivot = new THREE.Group();
            upperPivot.position.set(lx, ly, lz);
            bodyPivot.add(upperPivot);

            const upperWire = new THREE.LineSegments(sharedGeo.upperLegEdges, wireMat);
            upperWire.renderOrder = 8;
            upperPivot.add(upperWire);

            const lowerPivot = new THREE.Group();
            lowerPivot.position.set(0, -0.76, 0);
            upperPivot.add(lowerPivot);

            const lowerWire = new THREE.LineSegments(sharedGeo.lowerLegEdges, wireMat);
            lowerWire.renderOrder = 8;
            lowerPivot.add(lowerWire);

            return { upperPivot, lowerPivot, isFront, isLeft };
        }

        const legs = [
            buildLeg(-0.27, -0.02,  0.62, true,  true),  // Front Left
            buildLeg( 0.27, -0.02,  0.62, true,  false), // Front Right
            buildLeg(-0.26, -0.02, -0.74, false, true),  // Hind Left
            buildLeg( 0.26, -0.02, -0.74, false, false)  // Hind Right
        ];

        const ribbonLeft = createAntlerRibbon();
        const ribbonRight = createAntlerRibbon();

        herd.push({
            spec,
            deerRoot,
            bodyPivot,
            neckPivot,
            noseMesh,
            tipLeft,
            tipRight,
            legs,
            ribbonLeft,
            ribbonRight
        });
    }

    function applyPalette() {
        const pal = HERD_PALETTES[config.palette] || HERD_PALETTES.christmas_wonderland;
        skyMat.uniforms.uSkyTop.value.setHex(pal.skyTop);
        skyMat.uniforms.uSkyMid.value.setHex(pal.skyMid);
        skyMat.uniforms.uSkyHorizon.value.setHex(pal.skyHorizon);
        skyMat.uniforms.uSunTop.value.setHex(pal.sunTop);
        skyMat.uniforms.uSunMid.value.setHex(pal.sunMid);
        skyMat.uniforms.uSunBottom.value.setHex(pal.sunBottom);

        gridMat.uniforms.uColorNear.value.setHex(pal.gridNear);
        gridMat.uniforms.uColorFar.value.setHex(pal.gridFar);
        gridMat.uniforms.uHorizonGlow.value.setHex(pal.skyHorizon);

        mountains.forEach(m => m.wireMat.color.setHex(pal.mtnWire));
        wirePrimaryMat.color.setHex(pal.deerPrimary);
        wireSecondaryMat.color.setHex(pal.deerSecondary);
        antlerWireMat.color.setHex(pal.antlerGlow);
        rudolphMat.color.setHex(pal.rudolph);
        herdNoseMat.color.setHex(pal.deerPrimary);

        ribbonMat.uniforms.uColorHead.value.setHex(pal.ribbonA);
        ribbonMat.uniforms.uColorTail.value.setHex(pal.ribbonB);
        ssMat.uniforms.uColorA.value.setHex(pal.ribbonA);
        ssMat.uniforms.uColorB.value.setHex(pal.ribbonB);
    }

    function applyHerdVisibility() {
        for (let i = 0; i < herd.length; i++) {
            const visible = herd[i].spec.tier <= config.herdSize;
            herd[i].deerRoot.visible = visible;
            herd[i].ribbonLeft.mesh.visible = visible;
            herd[i].ribbonRight.mesh.visible = visible;
        }
    }

    function updateConfig(cfg = {}) {
        if (!cfg || typeof cfg !== 'object') return;
        if (typeof cfg.palette === 'string' && HERD_PALETTES[cfg.palette]) {
            config.palette = cfg.palette;
            applyPalette();
        }
        if (typeof cfg.herdSize === 'number' && [3, 5, 7].includes(cfg.herdSize)) {
            config.herdSize = cfg.herdSize;
            applyHerdVisibility();
        }
        if (typeof cfg.ribbonSensitivity === 'number' && !isNaN(cfg.ribbonSensitivity)) {
            config.ribbonSensitivity = Math.max(0.3, Math.min(2.0, cfg.ribbonSensitivity));
        }
        if (typeof cfg.showOutrunSun === 'boolean') {
            config.showOutrunSun = cfg.showOutrunSun;
            skyMat.uniforms.uShowSun.value = cfg.showOutrunSun ? 1.0 : 0.0;
        }
        if (typeof cfg.cameraSway === 'boolean') {
            config.cameraSway = cfg.cameraSway;
        }
    }

    // Dynamic beat, gallop & high-hat roll tracking state
    let scrollZ = 0.0;
    let beatAccum = 0.0;
    let smoothBass = 0.0;
    let trebleEnv = 0.12;
    let hihatRoll = 0.0;

    function updateRibbon(ribbon, tipObj, gallopSpeed, dt, elapsedTime, ribbonHalfWidth, flutterAmp) {
        tipObj.getWorldPosition(scratchTipWorld);
        const sx = ribbon.spineX;
        const sy = ribbon.spineY;
        const sz = ribbon.spineZ;

        if (!ribbon.initialized) {
            for (let i = 0; i < RIBBON_SEGMENTS; i++) {
                sx[i] = scratchTipWorld.x;
                sy[i] = scratchTipWorld.y;
                sz[i] = scratchTipWorld.z - i * 0.48;
            }
            ribbon.initialized = true;
        } else {
            // Shift trail vertices backward toward the horizon sun (-Z) at gallop speed!
            for (let i = RIBBON_SEGMENTS - 1; i > 0; i--) {
                sx[i] = sx[i - 1] + Math.sin(elapsedTime * 22.0 + i * 0.65) * flutterAmp * dt;
                sy[i] = sy[i - 1] + (0.45 + Math.cos(elapsedTime * 19.0 + i * 0.8) * flutterAmp) * dt;
                sz[i] = sz[i - 1] - gallopSpeed * dt;
            }
            sx[0] = scratchTipWorld.x;
            sy[0] = scratchTipWorld.y;
            sz[0] = scratchTipWorld.z;
        }

        // Rebuild tiny 36-vertex triangle strip (18 segments = ultra-light!)
        const pos = ribbon.pos;
        for (let i = 0; i < RIBBON_SEGMENTS; i++) {
            const taper = (1.0 - (i / (RIBBON_SEGMENTS - 1)) * 0.68) * ribbonHalfWidth;
            const vi = i * 6;
            // Upper ribbon edge
            pos[vi + 0] = sx[i];
            pos[vi + 1] = sy[i] + taper;
            pos[vi + 2] = sz[i];
            // Lower ribbon edge
            pos[vi + 3] = sx[i];
            pos[vi + 4] = sy[i] - taper;
            pos[vi + 5] = sz[i];
        }
        ribbon.geo.attributes.position.needsUpdate = true;
    }

    function update(delta, elapsedTime, audio = {}, currentBPM = 126) {
        const dt = Math.min(0.05, Math.max(0.001, delta || 0.016));
        const bpm = Math.max(60, Math.min(200, currentBPM || 126));
        const beatsPerSec = bpm / 60.0;

        // 1. Beat-Grid Synced Gallop Clock & Horizon Grid Scroll
        beatAccum += dt * beatsPerSec;
        const gallopSpeed = beatsPerSec * 10.5;
        scrollZ += gallopSpeed * dt;

        // 2. Audio Bass & High-Hat Roll Detection!
        const rawBass = Math.min(1.4, audio.bassImpact || audio.smoothedBass || 0);
        const rawTreble = Math.min(1.4, audio.smoothedTreble || audio.treble || 0);
        const transient = audio.transientImpulse || 0;

        smoothBass += (rawBass - smoothBass) * (1.0 - Math.exp(-dt * 12.0));

        // High-hat roll energy detector: catches crisp treble transients & sustained shimmering rolls!
        trebleEnv += (rawTreble - trebleEnv) * (1.0 - Math.exp(-dt * 3.5));
        const trebleSpike = Math.max(0, rawTreble - trebleEnv * 0.85) * 2.6;
        // Rhythmic 16th-note demo hi-hat roll shimmer when no live deck audio is active
        const sixteenthPhase = (beatAccum * 4.0) % 1.0;
        const barPos = beatAccum % 4.0;
        const demoRollWindow = (barPos > 3.0) ? (0.45 + 0.55 * Math.exp(-sixteenthPhase * 6.0)) : (0.18 * Math.exp(-sixteenthPhase * 7.0));
        const hasAudio = (rawBass + rawTreble + (audio.smoothedMid || 0)) > 0.04;
        const targetHihat = hasAudio
            ? Math.min(1.65, (rawTreble * 0.95 + trebleSpike + transient * 0.45) * config.ribbonSensitivity)
            : demoRollWindow * config.ribbonSensitivity;

        const hhRate = targetHihat > hihatRoll ? 24.0 : 5.8;
        hihatRoll += (targetHihat - hihatRoll) * (1.0 - Math.exp(-dt * hhRate));

        // 3. Push Environment Shaders + Periodic Santa & Sleigh Flyby across Sky & Full Moon
        skyMat.uniforms.uTime.value = elapsedTime;
        skyMat.uniforms.uBass.value = smoothBass;

        const showMoonAndSanta = Boolean(config.showOutrunSun);
        const flyCycle = (elapsedTime + 3.8) % 14.0;
        const flyNorm = flyCycle / 9.8;
        if (showMoonAndSanta && flyNorm <= 1.0) {
            const sx = THREE.MathUtils.lerp(-58.0, 58.0, flyNorm);
            // Graceful parabolic arc sweeping directly across the face of the glowing Full Winter Moon!
            const sy = 15.5 + Math.sin(flyNorm * Math.PI) * 9.0 + Math.sin(elapsedTime * 3.8) * 0.45;
            santaMesh.visible = true;
            santaMesh.position.set(sx, sy, -60.5);
            santaMesh.rotation.z = Math.cos(flyNorm * Math.PI) * 0.14;
            const edgeFade = Math.sin(flyNorm * Math.PI);
            santaMat.opacity = Math.min(0.98, edgeFade * 2.4);
            santaTrailPoints.visible = true;
            santaTrailMat.uniforms.uTime.value = elapsedTime;
            santaTrailMat.uniforms.uSleighPos.value.set(sx, sy, -60.5);
            santaTrailMat.uniforms.uActive.value = Math.min(1.0, edgeFade * 2.2);
        } else {
            santaMesh.visible = false;
            santaTrailPoints.visible = false;
            santaTrailMat.uniforms.uActive.value = 0.0;
        }

        gridMat.uniforms.uTime.value = elapsedTime;
        gridMat.uniforms.uScrollZ.value = scrollZ;
        gridMat.uniforms.uBass.value = smoothBass;
        gridMat.uniforms.uHihat.value = hihatRoll;

        ssMat.uniforms.uTime.value = elapsedTime;
        ssMat.uniforms.uSpeed.value = gallopSpeed * 1.35;
        ssMat.uniforms.uHihat.value = hihatRoll;

        // Antler ribbon glow flares violently on high-hat rolls!
        ribbonMat.uniforms.uTime.value = elapsedTime;
        ribbonMat.uniforms.uIntensity.value = 0.24 + hihatRoll * 1.15;

        const ribbonHalfWidth = 0.08 + hihatRoll * 0.24;
        const flutterAmp = 0.45 + hihatRoll * 2.8;

        // 4. Animate Each Low-Poly Reindeer's Beat-Synced Rotary Gallop & Antler Ribbons!
        const baseStrideRad = beatAccum * Math.PI * 2.0;
        for (let i = 0; i < herd.length; i++) {
            const d = herd[i];
            if (!d.deerRoot.visible) continue;

            const p = baseStrideRad + d.spec.phaseOffset;

            // Suspension vertical bounce & dynamic gallop pitch on beat
            const bounce = Math.sin(p) * (0.28 + smoothBass * 0.14);
            d.bodyPivot.position.y = bounce;
            d.bodyPivot.rotation.x = Math.cos(p) * (0.16 + smoothBass * 0.06);
            d.bodyPivot.rotation.z = Math.sin(p * 0.5 + i) * 0.04;

            // Proud rhythmic head/neck bob synced to stride
            d.neckPivot.rotation.x = -0.06 - Math.cos(p - 0.5) * 0.15;
            d.neckPivot.rotation.y = Math.sin(elapsedTime * 1.1 + i * 1.7) * 0.06;

            // Rudolph nose beacon pulse on leader
            if (d.spec.isLeader) {
                const nosePulse = 1.2 + smoothBass * 0.75 + Math.max(0, Math.sin(p)) * 0.25;
                d.noseMesh.scale.setScalar(nosePulse);
            }

            // Articulated 2-segment rotary gallop legs (front pair leads hind pair by ~165 deg!)
            for (let l = 0; l < d.legs.length; l++) {
                const leg = d.legs[l];
                const pairShift = leg.isFront ? 0.0 : 2.85;
                const leadShift = leg.isLeft ? 0.0 : 0.42;
                const lp = p + pairShift + leadShift;

                if (leg.isFront) {
                    // Front legs sweep forward reaching out, then pull forcefully under chest
                    leg.upperPivot.rotation.x = Math.sin(lp) * 0.78 - 0.12;
                    // Knee folds backward (negative X) during forward recovery
                    leg.lowerPivot.rotation.x = Math.max(0.0, Math.cos(lp)) * 1.18 + 0.12;
                } else {
                    // Hind legs gather forward under belly, then kick explosively backward!
                    leg.upperPivot.rotation.x = Math.sin(lp) * 0.82 + 0.16;
                    // Hock bends naturally opposite to knee
                    leg.lowerPivot.rotation.x = -Math.max(0.0, -Math.cos(lp)) * 0.92 - 0.08;
                }
            }

            // Update world matrices once per deer so antler tips give exact live 3D coordinates!
            d.deerRoot.updateMatrixWorld(true);
            updateRibbon(d.ribbonLeft, d.tipLeft, gallopSpeed, dt, elapsedTime, ribbonHalfWidth, flutterAmp);
            updateRibbon(d.ribbonRight, d.tipRight, gallopSpeed, dt, elapsedTime, ribbonHalfWidth, flutterAmp);
        }

        // 5. Update Cinematic Outrun Camera Target
        if (config.cameraSway) {
            const swayX = Math.sin(elapsedTime * 0.38) * 2.6;
            const swayY = 2.65 + Math.cos(elapsedTime * 0.52) * 0.35 - smoothBass * 0.14;
            scratchCamPos.set(swayX, swayY, 13.8);
            scratchCamLook.set(swayX * 0.22, 1.35, -18.0);
        } else {
            scratchCamPos.set(0, 2.65 - smoothBass * 0.12, 13.8);
            scratchCamLook.set(0, 1.35, -18.0);
        }
    }

    function applyCamera(cam) {
        if (!cam) return;
        cam.position.lerp(scratchCamPos, 0.12);
        cam.lookAt(scratchCamLook);
    }

    function getHueColor(time, bpm = 126) {
        const pal = HERD_PALETTES[config.palette] || HERD_PALETTES.outrun_classic;
        const bps = Math.max(60, Math.min(200, bpm || 126)) / 60;
        const step = Math.floor(time * bps);
        return pal.hueColors[step % pal.hueColors.length];
    }

    function reset() {
        for (let i = 0; i < herd.length; i++) {
            herd[i].ribbonLeft.initialized = false;
            herd[i].ribbonRight.initialized = false;
        }
    }

    applyPalette();
    applyHerdVisibility();

    return {
        update,
        applyCamera,
        updateConfig,
        reset,
        getHueColor,
        getConfig: () => ({ ...config })
    };
}
