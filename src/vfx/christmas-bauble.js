// =============================================================================
// SPINNING XMAS BAUBLE (FX 26 / SCENE 27) — LUXURY FACETED MIRROR CHRISTMAS ORNAMENT
// Based on the Spinning Disco Ball (FX 4) nightclub mirror-ball rig:
//   - Large 5.15-radius faceted mirror-glass Christmas bauble with painted metallic
//     gold snowflake & starlight filigree ornament belt and crystal clearcoat.
//   - Slow, silky Christmas colour cycling by default (Ruby Crimson -> Emerald Pine
//     -> Champagne Gold -> Midnight Sapphire -> Candy Rose -> Diamond Silver Frost).
//   - Sculpted 3D parametric multi-loop velvet ribbon bow with swallowtail ends &
//     custom Velvet-Silk GLSL shader (anisotropic sheen, woven twill shimmer,
//     metallic gold stitched edge trim, knot fold shadowing & subtle air flutter).
//   - Fluted antique-gold scalloped crown cap, wire hanger loop & 17-link gold chain
//     with catenary sway and pendulum tilt physics.
//   - Custom GPU Realistic Falling Snowflakes shader with 4 intricate 6-point
//     crystal dendrite variants, 3D air-current sway, per-flake tumbling rotation,
//     pinspot crystal glint & depth-of-field parallax.
// =============================================================================

import * as THREE from 'three';
import { DiscoSilverStarsShader } from './shaders.js';

// -----------------------------------------------------------------------------
// Luxury Christmas Bauble Finishes & Slow Holiday Cycle Order
// -----------------------------------------------------------------------------
const BAUBLE_FINISHES = {
    ruby_crimson: {
        baseColor: new THREE.Color(0xd80b2a),      // Deep festive ruby red mirror glass
        emissive: new THREE.Color(0x260208),
        bowColor: new THREE.Color(0xb80824),       // Rich plush crimson velvet bow
        bowSheen: new THREE.Color(0xff9bb0),       // Soft rose-gold velvet sheen
        accentLight: new THREE.Color(0xffccd6)
    },
    emerald_pine: {
        baseColor: new THREE.Color(0x0b9e4b),      // Jewel-tone Christmas pine green
        emissive: new THREE.Color(0x021f0d),
        bowColor: new THREE.Color(0xc40c28),       // Classic festive red bow on green
        bowSheen: new THREE.Color(0xffa4b4),
        accentLight: new THREE.Color(0xc8ffe0)
    },
    champagne_gold: {
        baseColor: new THREE.Color(0xf0b83a),      // Luxury champagne gold mirror glass
        emissive: new THREE.Color(0x241602),
        bowColor: new THREE.Color(0xa6071e),       // Deep burgundy velvet bow
        bowSheen: new THREE.Color(0xffc988),
        accentLight: new THREE.Color(0xfff1c8)
    },
    midnight_sapphire: {
        baseColor: new THREE.Color(0x144ce0),      // Deep winter night sapphire
        emissive: new THREE.Color(0x030d2e),
        bowColor: new THREE.Color(0x1d4ed8),       // Royal velvet sapphire bow
        bowSheen: new THREE.Color(0xbae6fd),       // Frosted ice-blue sheen
        accentLight: new THREE.Color(0xc8e4ff)
    },
    candy_rose: {
        baseColor: new THREE.Color(0xe61868),      // Festive berry / candy rose glass
        emissive: new THREE.Color(0x280312),
        bowColor: new THREE.Color(0xc81054),       // Plush magenta-ruby velvet bow
        bowSheen: new THREE.Color(0xffb8d4),
        accentLight: new THREE.Color(0xffd0e6)
    },
    silver_frost: {
        baseColor: new THREE.Color(0xeef5fc),      // Diamond platinum winter mirror glass
        emissive: new THREE.Color(0x080e16),
        bowColor: new THREE.Color(0xc20a26),       // Crisp festive crimson bow on silver
        bowSheen: new THREE.Color(0xffc4ce),
        accentLight: new THREE.Color(0xf2f8ff)
    }
};

const BAUBLE_CYCLE_ORDER = [
    'ruby_crimson',
    'emerald_pine',
    'champagne_gold',
    'midnight_sapphire',
    'candy_rose',
    'silver_frost'
];

// -----------------------------------------------------------------------------
// Custom GLSL Shader: Luxury Velvet-Silk Christmas Ribbon Bow
// Features:
//   - Anisotropic velvet grazing-angle Fresnel sheen (Charlie-inspired fabric glow)
//   - Woven micro-silk twill shimmer along UV coordinates
//   - Metallic gold stitched selvedge trim along both ribbon edges
//   - Natural knot crease darkening + gentle air-current flutter on ribbon tails
// -----------------------------------------------------------------------------
const VelvetRibbonBowShader = {
    uniforms: {
        uTime: { value: 0.0 },
        uBaseColor: { value: new THREE.Color(0xb80824) },
        uSheenColor: { value: new THREE.Color(0xff9bb0) },
        uGoldColor: { value: new THREE.Color(0xffd970) },
        uBass: { value: 0.0 }
    },
    vertexShader: `
        uniform float uTime;
        attribute float aFlutter;

        varying vec2 vUv;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        varying vec3 vLocalTangent;

        void main() {
            vUv = uv;
            vec3 pos = position;

            // Gentle organic air-current ripple along draped ribbon tails
            if (aFlutter > 0.001) {
                float wave1 = sin(uTime * 1.9 + pos.y * 2.4 + pos.x * 1.6) * 0.095;
                float wave2 = cos(uTime * 1.25 - pos.y * 3.1) * 0.045;
                pos.z += (wave1 + wave2) * aFlutter;
                pos.x += sin(uTime * 1.45 + pos.y * 1.8) * 0.045 * aFlutter;
            }

            vec4 worldPos = modelMatrix * vec4(pos, 1.0);
            vWorldPos = worldPos.xyz;
            vWorldNormal = normalize(mat3(modelMatrix) * normal);
            vLocalTangent = normalize(vec3(1.0, 0.2, 0.0));
            gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
    `,
    fragmentShader: `
        uniform float uTime;
        uniform vec3 uBaseColor;
        uniform vec3 uSheenColor;
        uniform vec3 uGoldColor;
        uniform float uBass;

        varying vec2 vUv;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        varying vec3 vLocalTangent;

        void main() {
            // Double-sided normal orientation so inner ribbon loops shade accurately
            vec3 N = normalize(vWorldNormal);
            if (!gl_FrontFacing) N = -N;
            vec3 V = normalize(cameraPosition - vWorldPos);

            // Studio pinspot light directions matching the bauble rig
            vec3 L1 = normalize(vec3(4.5, 8.0, 9.0) - vWorldPos);
            vec3 L2 = normalize(vec3(-6.2, 7.8, 7.8) - vWorldPos);
            vec3 L3 = normalize(vec3(0.0, 10.0, 3.5) - vWorldPos);
            vec3 Lrim = normalize(vec3(0.0, -4.0, -8.0) - vWorldPos);

            float NdotV = clamp(dot(N, V), 0.0, 1.0);

            // 1. Micro-woven silk/velvet twill grain
            float weaveA = sin(vUv.x * 190.0 + vUv.y * 38.0) * 0.5 + 0.5;
            float weaveB = sin(vUv.y * 260.0) * 0.5 + 0.5;
            float microGrain = mix(0.92, 1.06, weaveA * 0.6 + weaveB * 0.4);

            // Subtle longitudinal satin crease highlight down the ribbon center
            float centerPlush = 1.0 - abs(vUv.x - 0.5) * 0.35;

            // 2. Metallic Gold Stitched Selvedge Trim along both outer edges of the ribbon
            float edgeDist = min(vUv.x, 1.0 - vUv.x);
            float goldEdgeBand = 1.0 - smoothstep(0.045, 0.088, edgeDist);
            float stitchLine = (1.0 - smoothstep(0.008, 0.022, abs(edgeDist - 0.105)))
                             * smoothstep(0.30, 0.72, sin(vUv.y * 145.0) * 0.5 + 0.5);
            float goldMask = clamp(goldEdgeBand + stitchLine * 0.75, 0.0, 1.0);

            // 3. Soft wrapped velvet diffuse shading (slight wrap for plush pile softness)
            float diff1 = max(0.0, (dot(N, L1) + 0.25) / 1.25);
            float diff2 = max(0.0, (dot(N, L2) + 0.22) / 1.22);
            float diff3 = max(0.0, (dot(N, L3) + 0.20) / 1.20);
            float diffuseTerm = 0.24 + diff1 * 0.62 + diff2 * 0.38 + diff3 * 0.24;

            // Soft crease AO near pinched ribbon knot (vUv.y close to 0 or 1 on loops)
            float knotShade = 0.68 + 0.32 * smoothstep(0.0, 0.16, vUv.y) * smoothstep(0.0, 0.14, 1.0 - vUv.y);

            // 4. Anisotropic Velvet Grazing Sheen (plush glowing silhouette edge)
            float grazing = pow(1.0 - NdotV, 2.35);
            float rimLight = max(0.0, dot(N, Lrim)) * 0.45 + 0.55;
            vec3 velvetSheen = uSheenColor * grazing * rimLight * (0.85 + 0.18 * uBass);

            // 5. Satin Specular Anisotropic Glint (silk highlight across curved loops)
            vec3 H1 = normalize(L1 + V);
            vec3 H2 = normalize(L2 + V);
            float specVelvet = pow(max(0.0, dot(N, H1)), 20.0) * 0.45
                             + pow(max(0.0, dot(N, H2)), 18.0) * 0.30;
            float specGold   = pow(max(0.0, dot(N, H1)), 48.0) * 1.45
                             + pow(max(0.0, dot(N, H2)), 42.0) * 1.10;

            vec3 fabricCol = uBaseColor * diffuseTerm * microGrain * centerPlush * knotShade
                           + velvetSheen
                           + mix(uSheenColor, vec3(1.0), 0.55) * specVelvet * 0.55;

            vec3 goldTrimCol = uGoldColor * (0.48 + diff1 * 0.78 + diff2 * 0.52) * microGrain
                             + vec3(1.0, 0.96, 0.84) * specGold;

            vec3 finalCol = mix(fabricCol, goldTrimCol, goldMask);

            gl_FragColor = vec4(finalCol, 1.0);
        }
    `
};

// -----------------------------------------------------------------------------
// Custom GLSL Shader: Realistic 3D Tumbling Crystal Snowflakes
// Features:
//   - 4 distinct intricate 6-pointed snowflake crystal shapes (2x2 texture atlas)
//   - Per-flake dual-harmonic air-current drift, gentle falling & 3D tumbling spin
//   - Crystal facet glint when tumbling toward studio pinspots
//   - Depth-of-field bokeh softening & distance size attenuation
// -----------------------------------------------------------------------------
const RealisticSnowflakesShader = {
    uniforms: {
        uTime: { value: 0.0 },
        uTexture: { value: null },
        uPixelRatio: { value: 1.0 },
        uBass: { value: 0.0 }
    },
    vertexShader: `
        uniform float uTime;
        uniform float uPixelRatio;

        attribute float aSize;
        attribute float aFallSpeed;
        attribute float aSwayAmp;
        attribute float aSwayFreq;
        attribute float aPhase;
        attribute float aRotSpeed;
        attribute float aVariant;

        varying float vAngle;
        varying float vAlpha;
        varying float vVariant;
        varying float vGlint;
        varying float vBlur;

        void main() {
            // Vertical continuous loop inside [-15.5 .. +15.5]
            float spanY = 31.0;
            float wrappedY = mod(position.y - uTime * aFallSpeed + 15.5, spanY) - 15.5;

            // Dual-harmonic gentle horizontal air-current flutter (like real windblown snowflakes)
            float swayX = sin(uTime * aSwayFreq + aPhase) * aSwayAmp
                        + sin(uTime * aSwayFreq * 0.43 + aPhase * 2.1) * (aSwayAmp * 0.55);
            float swayZ = cos(uTime * aSwayFreq * 0.78 + aPhase * 1.37) * (aSwayAmp * 0.45);

            vec3 pos = vec3(position.x + swayX, wrappedY, position.z + swayZ);
            vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
            float depth = max(2.0, -mvPos.z);

            // Smooth vertical edge fade so snowflakes never pop in/out abruptly
            float edgeFade = smoothstep(-15.5, -11.5, wrappedY) * (1.0 - smoothstep(11.5, 15.5, wrappedY));

            // Depth-based visibility & gentle bokeh blur for close foreground flakes
            float depthFade = smoothstep(38.0, 12.0, depth);
            vBlur = smoothstep(13.0, 5.5, depth);

            // Individual tumbling spin + subtle crystal facet glint as the flake catches studio light
            vAngle = aPhase * 3.0 + uTime * aRotSpeed + sin(uTime * aSwayFreq + aPhase) * 0.45;
            float tumbleWave = sin(uTime * (aRotSpeed * 1.35) + aPhase * 4.0);
            vGlint = pow(max(0.0, tumbleWave), 8.0);
            vVariant = aVariant;
            vAlpha = edgeFade * (0.42 + 0.58 * depthFade);

            gl_PointSize = clamp((aSize * 340.0 * uPixelRatio) / depth, 2.5, 48.0);
            gl_Position = projectionMatrix * mvPos;
        }
    `,
    fragmentShader: `
        uniform sampler2D uTexture;

        varying float vAngle;
        varying float vAlpha;
        varying float vVariant;
        varying float vGlint;
        varying float vBlur;

        void main() {
            vec2 centered = gl_PointCoord - 0.5;
            float r = length(centered);
            if (r > 0.5) discard;

            // Rotate sprite UV per flake
            float c = cos(vAngle);
            float s = sin(vAngle);
            vec2 rotUv = vec2(centered.x * c - centered.y * s, centered.x * s + centered.y * c) + 0.5;

            // Map into 2x2 crystal snowflake atlas cell (4 distinct dendrite designs)
            float idx = floor(vVariant + 0.1);
            vec2 cell = vec2(mod(idx, 2.0), floor(idx * 0.5));
            vec2 atlasUv = (cell + clamp(rotUv, 0.02, 0.98)) * 0.5;

            vec4 tex = texture2D(uTexture, atlasUv);

            // Foreground close flakes blend slightly toward soft dreamy winter bokeh
            float bokehDisc = smoothstep(0.50, 0.12, r) * 0.55;
            float alpha = mix(tex.a, max(tex.a * 0.72, bokehDisc), vBlur * 0.55) * vAlpha;
            if (alpha < 0.015) discard;

            // Cool diamond-ice tint with subtle warm champagne sparkle when crystal tumbles into light
            vec3 iceCol = mix(vec3(0.88, 0.95, 1.0), vec3(1.0, 0.99, 0.94), vGlint * 0.65);
            vec3 col = iceCol * (0.95 + vGlint * 0.65);

            gl_FragColor = vec4(col, alpha);
        }
    `
};

// -----------------------------------------------------------------------------
// Procedural Parametric 3D Ribbon Geometry Builder
// Sweeps a curved ribbon cross-section (with plush center crown camber &
// optional swallowtail V-notch tip) along any 3D CatmullRomCurve3!
// -----------------------------------------------------------------------------
function createRibbonStripGeometry(points, widthFn, segments = 48, widthSegs = 6, swallowtail = false, flutterFn = null) {
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.5);
    const frames = curve.computeFrenetFrames(segments, false);

    const positions = [];
    const normals = [];
    const uvs = [];
    const flutters = [];
    const indices = [];

    const pt = new THREE.Vector3();
    const side = new THREE.Vector3();
    const up = new THREE.Vector3();
    const vert = new THREE.Vector3();
    const worldUp = new THREE.Vector3(0, 1, 0);
    const fallbackUp = new THREE.Vector3(0, 0, 1);

    for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        curve.getPoint(t, pt);
        const tangent = frames.tangents[i];

        // Compute stable ribbon width axis (perpendicular to tangent and generally horizontal/outward)
        const refUp = Math.abs(tangent.dot(worldUp)) > 0.92 ? fallbackUp : worldUp;
        side.crossVectors(tangent, refUp).normalize();
        up.crossVectors(side, tangent).normalize();

        const halfW = widthFn(t) * 0.5;
        const flutterVal = flutterFn ? flutterFn(t) : 0.0;

        for (let j = 0; j <= widthSegs; j++) {
            const u = j / widthSegs; // 0..1 across width
            const across = (u - 0.5) * 2.0; // -1..+1

            // Subtle convex plush camber across ribbon width
            const camber = (1.0 - across * across) * 0.055;

            // Optional crisp swallowtail V-notch cut at the bottom tip of hanging tails
            let lengthPull = 0.0;
            if (swallowtail && t > 0.84) {
                const tipP = (t - 0.84) / 0.16;
                const centerNotch = 1.0 - Math.abs(across); // 1 at center, 0 at edges
                lengthPull = -centerNotch * tipP * 0.42;
            }

            vert.copy(pt)
                .addScaledVector(side, across * halfW)
                .addScaledVector(up, camber)
                .addScaledVector(tangent, lengthPull);

            positions.push(vert.x, vert.y, vert.z);
            normals.push(up.x, up.y, up.z);
            uvs.push(u, t);
            flutters.push(flutterVal);
        }
    }

    const rowStride = widthSegs + 1;
    for (let i = 0; i < segments; i++) {
        for (let j = 0; j < widthSegs; j++) {
            const a = i * rowStride + j;
            const b = (i + 1) * rowStride + j;
            const c = (i + 1) * rowStride + (j + 1);
            const d = i * rowStride + (j + 1);
            indices.push(a, b, d);
            indices.push(b, c, d);
        }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('aFlutter', new THREE.Float32BufferAttribute(flutters, 1));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
}

// -----------------------------------------------------------------------------
// Build Sculpted Realistic Multi-Loop Silk-Velvet Bow Group
// -----------------------------------------------------------------------------
function createRealisticVelvetBow(bowShaderMat) {
    const bowGroup = new THREE.Group();
    const geometries = [];

    // 1. Two Plush Outer Sculpted Ribbon Loops (left & right, full teardrop gift-bow arch)
    for (const sign of [-1, 1]) {
        const outerPts = [
            new THREE.Vector3(0.0,          0.02,  0.04),
            new THREE.Vector3(sign * 0.55,  0.52,  0.22),
            new THREE.Vector3(sign * 1.48,  0.72,  0.14),
            new THREE.Vector3(sign * 1.88,  0.20, -0.10),
            new THREE.Vector3(sign * 1.45, -0.34, -0.18),
            new THREE.Vector3(sign * 0.52, -0.18, -0.02),
            new THREE.Vector3(0.0,         -0.02,  0.02)
        ];
        const outerGeo = createRibbonStripGeometry(
            outerPts,
            (t) => {
                // Narrow pinch at the knot (t=0, t=1), plush wide ribbon across the loop crest
                const bell = Math.sin(t * Math.PI);
                return 0.24 + Math.pow(bell, 0.65) * 0.68;
            },
            52,
            8,
            false,
            (t) => Math.sin(t * Math.PI) * 0.14
        );
        geometries.push(outerGeo);
        bowGroup.add(new THREE.Mesh(outerGeo, bowShaderMat));

        // 2. Two Inner Accent Loops (slightly higher, tilted forward for rich layered florist bow volume)
        const innerPts = [
            new THREE.Vector3(0.0,          0.05,  0.10),
            new THREE.Vector3(sign * 0.42,  0.54,  0.34),
            new THREE.Vector3(sign * 1.04,  0.56,  0.30),
            new THREE.Vector3(sign * 1.24,  0.12,  0.12),
            new THREE.Vector3(sign * 0.90, -0.22,  0.04),
            new THREE.Vector3(sign * 0.34, -0.10,  0.06),
            new THREE.Vector3(0.0,          0.00,  0.08)
        ];
        const innerGeo = createRibbonStripGeometry(
            innerPts,
            (t) => 0.20 + Math.pow(Math.sin(t * Math.PI), 0.7) * 0.48,
            40,
            6,
            false,
            (t) => Math.sin(t * Math.PI) * 0.10
        );
        geometries.push(innerGeo);
        bowGroup.add(new THREE.Mesh(innerGeo, bowShaderMat));

        // 3. Two Gracefully Draped Swallowtail Ribbon Tails (hugging the bauble shoulder & fluttering softly)
        const tailPts = [
            new THREE.Vector3(sign * 0.06, -0.04,  0.08),
            new THREE.Vector3(sign * 0.36, -0.45,  0.34),
            new THREE.Vector3(sign * 0.72, -1.08,  0.62),
            new THREE.Vector3(sign * 0.92, -1.78,  0.86),
            new THREE.Vector3(sign * 1.12, -2.42,  0.96)
        ];
        const tailGeo = createRibbonStripGeometry(
            tailPts,
            (t) => 0.28 + Math.pow(t, 0.55) * 0.46,
            36,
            8,
            true,
            (t) => Math.pow(t, 1.4) * 1.0
        );
        geometries.push(tailGeo);
        bowGroup.add(new THREE.Mesh(tailGeo, bowShaderMat));
    }

    // 4. Pinched Wrapped Velvet Center Knot Band
    const knotPts = [
        new THREE.Vector3(-0.08, -0.28, -0.12),
        new THREE.Vector3(-0.04, -0.22,  0.28),
        new THREE.Vector3( 0.00,  0.04,  0.36),
        new THREE.Vector3( 0.04,  0.26,  0.26),
        new THREE.Vector3( 0.06,  0.28, -0.12)
    ];
    const knotGeo = createRibbonStripGeometry(
        knotPts,
        (t) => 0.40 + Math.sin(t * Math.PI) * 0.14,
        24,
        6,
        false,
        null
    );
    geometries.push(knotGeo);
    bowGroup.add(new THREE.Mesh(knotGeo, bowShaderMat));

    return { group: bowGroup, geometries };
}

// -----------------------------------------------------------------------------
// Procedural Snowflake & Starlight Ornament Filigree Texture (Equirectangular)
// -----------------------------------------------------------------------------
function createBaublePatternTexture(filigreeHex, showPattern = true) {
    const w = 1024;
    const h = 512;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
    baseGrad.addColorStop(0.0, '#ffffff');
    baseGrad.addColorStop(0.18, '#f6f6f6');
    baseGrad.addColorStop(0.5, '#ffffff');
    baseGrad.addColorStop(0.82, '#f2f2f2');
    baseGrad.addColorStop(1.0, '#e8e8e8');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    if (showPattern) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
        for (let y = 0; y < h; y += 16) {
            for (let x = 0; x < w; x += 16) {
                if (((x + y) / 16) % 2 === 0) {
                    ctx.fillRect(x, y, 15, 15);
                }
            }
        }

        function drawSnowflake(cx, cy, radius, lineW) {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.strokeStyle = filigreeHex;
            ctx.fillStyle = filigreeHex;
            ctx.lineWidth = lineW;
            ctx.lineCap = 'round';
            for (let b = 0; b < 6; b++) {
                ctx.save();
                ctx.rotate((b * Math.PI) / 3);
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(0, -radius);
                ctx.stroke();
                const r1 = radius * 0.45;
                const r2 = radius * 0.72;
                ctx.beginPath();
                ctx.moveTo(0, -r1); ctx.lineTo(-radius * 0.22, -r1 - radius * 0.18);
                ctx.moveTo(0, -r1); ctx.lineTo(radius * 0.22, -r1 - radius * 0.18);
                ctx.moveTo(0, -r2); ctx.lineTo(-radius * 0.16, -r2 - radius * 0.14);
                ctx.moveTo(0, -r2); ctx.lineTo(radius * 0.16, -r2 - radius * 0.14);
                ctx.stroke();
                ctx.restore();
            }
            ctx.beginPath();
            ctx.arc(0, 0, lineW * 1.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        function drawFourStar(cx, cy, r) {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.fillStyle = filigreeHex;
            ctx.beginPath();
            for (let i = 0; i < 8; i++) {
                const ang = (i * Math.PI) / 4;
                const rad = (i % 2 === 0) ? r : r * 0.28;
                const px = Math.cos(ang) * rad;
                const py = Math.sin(ang) * rad;
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }

        const drawOrnamentBand = (bandY) => {
            ctx.save();
            ctx.strokeStyle = filigreeHex;
            ctx.lineWidth = 4.5;
            ctx.beginPath();
            ctx.moveTo(0, bandY);
            ctx.lineTo(w, bandY);
            ctx.stroke();

            ctx.lineWidth = 2.6;
            ctx.beginPath();
            for (let x = 0; x <= w; x += 4) {
                const wave = Math.sin((x / w) * Math.PI * 24) * 9;
                const py = bandY + wave;
                if (x === 0) ctx.moveTo(x, py);
                else ctx.lineTo(x, py);
            }
            ctx.stroke();

            ctx.fillStyle = '#ffffff';
            for (let x = 16; x < w; x += 32) {
                ctx.beginPath();
                ctx.arc(x, bandY, 3.2, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        };

        drawOrnamentBand(h * 0.28);
        drawOrnamentBand(h * 0.72);

        const numSnowflakes = 8;
        for (let i = 0; i < numSnowflakes; i++) {
            const sx = ((i + 0.5) / numSnowflakes) * w;
            const sy = h * 0.50 + ((i % 2 === 0) ? -8 : 8);
            drawSnowflake(sx, sy, 42, 3.6);

            const starX = ((i + 1.0) / numSnowflakes) * w;
            drawFourStar(starX % w, h * 0.50, 18);
            drawFourStar((starX - 24 + w) % w, h * 0.39, 9);
            drawFourStar((starX + 24) % w, h * 0.61, 9);
        }

        for (let i = 0; i < 12; i++) {
            const mx = ((i + 0.5) / 12) * w;
            drawFourStar(mx, h * 0.19, 10);
            drawFourStar(mx, h * 0.81, 10);
        }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}

// -----------------------------------------------------------------------------
// Procedural 2x2 Crystal Dendrite Snowflake Atlas (4 Intricate Real Flake Shapes)
// -----------------------------------------------------------------------------
function createCrystalSnowflakeAtlas() {
    const atlasSize = 512;
    const cell = atlasSize / 2; // 256x256 per crystal
    const canvas = document.createElement('canvas');
    canvas.width = atlasSize;
    canvas.height = atlasSize;
    const ctx = canvas.getContext('2d');

    function drawDendriteCell(col, row, variant) {
        const cx = col * cell + cell * 0.5;
        const cy = row * cell + cell * 0.5;
        const R = cell * 0.42;

        ctx.save();
        ctx.translate(cx, cy);

        // Delicate frosty crystal glow behind branches
        const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, R * 1.12);
        halo.addColorStop(0.0, 'rgba(255, 255, 255, 0.55)');
        halo.addColorStop(0.42, 'rgba(220, 242, 255, 0.22)');
        halo.addColorStop(1.0, 'rgba(200, 235, 255, 0.0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, R * 1.12, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        for (let b = 0; b < 6; b++) {
            ctx.save();
            ctx.rotate((b * Math.PI) / 3);

            // Primary crystal arm
            ctx.lineWidth = variant === 2 ? 4.8 : 4.0;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(0, -R);
            ctx.stroke();

            if (variant === 0) {
                // Variant 0: Classic fern-like stellar dendrite (3 pairs of angled V-branches)
                ctx.lineWidth = 3.0;
                const pts = [[0.34, 0.30], [0.58, 0.28], [0.80, 0.18]];
                for (const [f, len] of pts) {
                    const y = -R * f;
                    const l = R * len;
                    ctx.beginPath();
                    ctx.moveTo(0, y); ctx.lineTo(-l * 0.82, y - l * 0.58);
                    ctx.moveTo(0, y); ctx.lineTo( l * 0.82, y - l * 0.58);
                    ctx.stroke();
                }
            } else if (variant === 1) {
                // Variant 1: Delicate star crystal with diamond plates on tips
                ctx.lineWidth = 2.8;
                const pts = [[0.42, 0.28], [0.72, 0.22]];
                for (const [f, len] of pts) {
                    const y = -R * f;
                    const l = R * len;
                    ctx.beginPath();
                    ctx.moveTo(0, y); ctx.lineTo(-l * 0.78, y - l * 0.62);
                    ctx.moveTo(0, y); ctx.lineTo( l * 0.78, y - l * 0.62);
                    ctx.stroke();
                }
                // Tip diamond crystal
                ctx.beginPath();
                ctx.moveTo(0, -R - 5);
                ctx.lineTo(7, -R + 8);
                ctx.lineTo(0, -R + 20);
                ctx.lineTo(-7, -R + 8);
                ctx.closePath();
                ctx.fill();
            } else if (variant === 2) {
                // Variant 2: Hexagonal crystal plate + broad frost arms
                ctx.lineWidth = 3.4;
                const y1 = -R * 0.52;
                ctx.beginPath();
                ctx.moveTo(0, y1); ctx.lineTo(-R * 0.25, y1 - R * 0.18);
                ctx.moveTo(0, y1); ctx.lineTo( R * 0.25, y1 - R * 0.18);
                ctx.moveTo(0, -R * 0.78); ctx.lineTo(-R * 0.15, -R * 0.90);
                ctx.moveTo(0, -R * 0.78); ctx.lineTo( R * 0.15, -R * 0.90);
                ctx.stroke();
            } else {
                // Variant 3: Lacy double-forked alpine crystal
                ctx.lineWidth = 2.6;
                const y1 = -R * 0.36;
                const y2 = -R * 0.64;
                ctx.beginPath();
                ctx.moveTo(0, y1); ctx.lineTo(-R * 0.32, y1 - R * 0.20);
                ctx.moveTo(0, y1); ctx.lineTo( R * 0.32, y1 - R * 0.20);
                ctx.moveTo(-R * 0.18, y1 - R * 0.11); ctx.lineTo(-R * 0.24, y1 - R * 0.24);
                ctx.moveTo( R * 0.18, y1 - R * 0.11); ctx.lineTo( R * 0.24, y1 - R * 0.24);
                ctx.moveTo(0, y2); ctx.lineTo(-R * 0.24, y2 - R * 0.16);
                ctx.moveTo(0, y2); ctx.lineTo( R * 0.24, y2 - R * 0.16);
                ctx.stroke();
            }
            ctx.restore();
        }

        // Hexagonal center ice core
        ctx.beginPath();
        const coreR = variant === 2 ? R * 0.26 : R * 0.14;
        for (let i = 0; i < 6; i++) {
            const a = (i * Math.PI) / 3;
            const px = Math.cos(a) * coreR;
            const py = Math.sin(a) * coreR;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = variant === 2 ? 'rgba(230, 248, 255, 0.85)' : '#ffffff';
        ctx.fill();
        ctx.restore();
    }

    drawDendriteCell(0, 0, 0);
    drawDendriteCell(1, 0, 1);
    drawDendriteCell(0, 1, 2);
    drawDendriteCell(1, 1, 3);

    const tex = new THREE.CanvasTexture(canvas);
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
}

// -----------------------------------------------------------------------------
// Scene Factory: createChristmasBaubleScene
// -----------------------------------------------------------------------------
export function createChristmasBaubleScene(parentGroup, options = {}) {
    const {
        discoNormalTex,
        discoRoughnessTex,
        discoMetalnessTex,
        discoTileTex,
        silverGlassEnvMap,
        starburstTex
    } = options;

    const config = {
        finish: 'auto_cycle', // Slowly cycles through luxury Christmas colours by default!
        showPattern: true,
        showSnow: true,
        showBow: true
    };

    const tempColorA = new THREE.Color();
    const tempColorB = new THREE.Color();

    // -------------------------------------------------------------------------
    // 1. Faceted Mirror-Glass Christmas Bauble Sphere (Radius 5.15 — matching FX 4!)
    // -------------------------------------------------------------------------
    const patternTex = createBaublePatternTexture('#ffd966', true);
    const plainTex = createBaublePatternTexture('#ffd966', false);

    const baubleGeo = new THREE.SphereGeometry(5.15, 96, 56);
    const baubleMat = new THREE.MeshPhysicalMaterial({
        color: BAUBLE_FINISHES.ruby_crimson.baseColor.clone(),
        emissive: BAUBLE_FINISHES.ruby_crimson.emissive.clone(),
        emissiveIntensity: 0.45,
        map: patternTex,
        metalness: 0.94,
        roughness: 0.04,
        normalMap: discoNormalTex || null,
        normalScale: new THREE.Vector2(1.12, 1.12),
        roughnessMap: discoRoughnessTex || null,
        metalnessMap: discoMetalnessTex || null,
        bumpMap: discoTileTex || null,
        bumpScale: 0.032,
        envMap: silverGlassEnvMap || null,
        envMapIntensity: 4.8,
        clearcoat: 1.0,
        clearcoatRoughness: 0.015,
        reflectivity: 1.0,
        ior: 1.52,
        specularIntensity: 1.0,
        specularColor: new THREE.Color(0xfff6e5)
    });

    const baubleMesh = new THREE.Mesh(baubleGeo, baubleMat);
    baubleMesh.position.set(0, -0.25, 0);
    parentGroup.add(baubleMesh);

    // -------------------------------------------------------------------------
    // 2. Sculpted Antique-Gold Crown Cap, Wire Loop & Realistic Shader Velvet Bow
    // -------------------------------------------------------------------------
    const antiqueGoldMat = new THREE.MeshStandardMaterial({
        color: 0xffd166,
        metalness: 0.96,
        roughness: 0.14,
        envMap: silverGlassEnvMap || null,
        envMapIntensity: 3.4
    });

    const brightGoldMat = new THREE.MeshStandardMaterial({
        color: 0xffe294,
        metalness: 0.98,
        roughness: 0.08,
        envMap: silverGlassEnvMap || null,
        envMapIntensity: 3.8
    });

    const crownGroup = new THREE.Group();
    crownGroup.position.set(0, 5.05, 0);
    baubleMesh.add(crownGroup);

    const crownBaseGeo = new THREE.CylinderGeometry(0.95, 1.24, 0.72, 32);
    const crownBaseMesh = new THREE.Mesh(crownBaseGeo, antiqueGoldMat);
    crownBaseMesh.position.set(0, 0.24, 0);
    crownGroup.add(crownBaseMesh);

    const petalGeo = new THREE.SphereGeometry(0.24, 12, 10);
    petalGeo.scale(0.85, 1.35, 0.55);
    for (let p = 0; p < 14; p++) {
        const ang = (p / 14) * Math.PI * 2;
        const petal = new THREE.Mesh(petalGeo, brightGoldMat);
        petal.position.set(Math.cos(ang) * 1.15, -0.04, Math.sin(ang) * 1.15);
        petal.rotation.y = -ang + Math.PI / 2;
        petal.rotation.x = 0.25;
        crownGroup.add(petal);
    }

    const collarRingGeo = new THREE.TorusGeometry(0.96, 0.09, 14, 32);
    collarRingGeo.rotateX(Math.PI / 2);
    const collarRing = new THREE.Mesh(collarRingGeo, brightGoldMat);
    collarRing.position.set(0, 0.58, 0);
    crownGroup.add(collarRing);

    const crownTopGeo = new THREE.CylinderGeometry(0.55, 0.94, 0.22, 24);
    const crownTop = new THREE.Mesh(crownTopGeo, antiqueGoldMat);
    crownTop.position.set(0, 0.68, 0);
    crownGroup.add(crownTop);

    const wireLoopGeo = new THREE.TorusGeometry(0.42, 0.085, 16, 28);
    const wireLoopMesh = new THREE.Mesh(wireLoopGeo, brightGoldMat);
    wireLoopMesh.position.set(0, 1.05, 0);
    crownGroup.add(wireLoopMesh);

    // Sculpted Parametric Velvet-Silk Ribbon Bow with Custom GLSL Shader
    const bowUniforms = THREE.UniformsUtils.clone(VelvetRibbonBowShader.uniforms);
    bowUniforms.uBaseColor.value.copy(BAUBLE_FINISHES.ruby_crimson.bowColor);
    bowUniforms.uSheenColor.value.copy(BAUBLE_FINISHES.ruby_crimson.bowSheen);
    const bowShaderMat = new THREE.ShaderMaterial({
        uniforms: bowUniforms,
        vertexShader: VelvetRibbonBowShader.vertexShader,
        fragmentShader: VelvetRibbonBowShader.fragmentShader,
        side: THREE.DoubleSide
    });

    const bowBuilt = createRealisticVelvetBow(bowShaderMat);
    const bowGroup = bowBuilt.group;
    bowGroup.position.set(0, 0.78, 1.02);
    bowGroup.rotation.x = 0.08;
    crownGroup.add(bowGroup);

    // -------------------------------------------------------------------------
    // 3. Interlocked Hanging Gold Chain & Ceiling Mount (17 links, catenary physics)
    // -------------------------------------------------------------------------
    const chainGroup = new THREE.Group();
    const chainLinkGeo = new THREE.TorusGeometry(0.27, 0.072, 14, 22);
    const numChainLinks = 17;
    const chainLinks = [];
    for (let l = 0; l < numChainLinks; l++) {
        const link = new THREE.Mesh(chainLinkGeo, brightGoldMat);
        link.position.set(0, 6.0 + l * 0.46, 0);
        link.rotation.y = (l % 2 === 0) ? 0 : Math.PI / 2;
        chainGroup.add(link);
        chainLinks.push(link);
    }
    const ceilingMount = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.30, 24), antiqueGoldMat);
    ceilingMount.position.set(0, 13.5, 0);
    chainGroup.add(ceilingMount);
    parentGroup.add(chainGroup);

    // -------------------------------------------------------------------------
    // 4. Dedicated Warm Holiday & Crystal White Studio Pinspots
    // -------------------------------------------------------------------------
    const keyLight = new THREE.DirectionalLight(0xfff9ee, 2.9);
    keyLight.position.set(4.5, 7.8, 8.8);
    keyLight.target = baubleMesh;
    parentGroup.add(keyLight);

    const leftPin = new THREE.DirectionalLight(0xfff0d6, 2.5);
    leftPin.position.set(-6.2, 8.0, 8.0);
    leftPin.target = baubleMesh;
    parentGroup.add(leftPin);

    const topPin = new THREE.DirectionalLight(0xffffff, 2.2);
    topPin.position.set(0.0, 9.8, 3.2);
    topPin.target = baubleMesh;
    parentGroup.add(topPin);

    const rimLight = new THREE.DirectionalLight(0xffe0b5, 1.7);
    rimLight.position.set(0.0, -6.2, -5.2);
    rimLight.target = baubleMesh;
    parentGroup.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xffccd6, 1.35);
    fillLight.position.set(-5.2, -2.0, 6.2);
    fillLight.target = baubleMesh;
    parentGroup.add(fillLight);

    const centerPointLight = new THREE.PointLight(0xfff8ea, 4.4, 28.0, 1.2);
    centerPointLight.position.set(0.0, 4.4, 7.8);
    parentGroup.add(centerPointLight);

    // -------------------------------------------------------------------------
    // 5. 1,100 3D Twinkling Holiday Starburst Sparkles (Orbiting Mirror Reflections)
    // -------------------------------------------------------------------------
    const glintCount = 1100;
    const glintGeo = new THREE.BufferGeometry();
    const glintPos = new Float32Array(glintCount * 3);
    const glintCol = new Float32Array(glintCount * 3);
    const glintPhase = new Float32Array(glintCount);
    const glintSpeed = new Float32Array(glintCount);
    const glintBaseSize = new Float32Array(glintCount);
    const sparkleHues = [0xffffff, 0xffe49e, 0xffd078, 0xf2f7fc, 0xffffff];

    for (let i = 0; i < glintCount; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos((Math.random() * 2) - 1);
        const r = 6.5 + Math.pow(Math.random(), 1.25) * 26.0;

        glintPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        glintPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
        glintPos[i * 3 + 2] = r * Math.cos(phi) - 2.5;

        const c = new THREE.Color(sparkleHues[i % sparkleHues.length]);
        glintCol[i * 3] = c.r;
        glintCol[i * 3 + 1] = c.g;
        glintCol[i * 3 + 2] = c.b;

        glintPhase[i] = Math.random() * Math.PI * 2;
        glintSpeed[i] = 0.8 + Math.random() * 1.5;
        glintBaseSize[i] = 0.26 + Math.random() * 0.32;
    }

    glintGeo.setAttribute('position', new THREE.BufferAttribute(glintPos, 3));
    glintGeo.setAttribute('color', new THREE.BufferAttribute(glintCol, 3));
    glintGeo.setAttribute('aPhase', new THREE.BufferAttribute(glintPhase, 1));
    glintGeo.setAttribute('aSpeed', new THREE.BufferAttribute(glintSpeed, 1));
    glintGeo.setAttribute('aBaseSize', new THREE.BufferAttribute(glintBaseSize, 1));

    const glintMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0.0 },
            uTexture: { value: starburstTex }
        },
        vertexShader: DiscoSilverStarsShader.vertexShader,
        fragmentShader: DiscoSilverStarsShader.fragmentShader,
        vertexColors: true,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false
    });
    const glintSystem = new THREE.Points(glintGeo, glintMat);
    parentGroup.add(glintSystem);

    // -------------------------------------------------------------------------
    // 6. 520 Realistic 3D Tumbling Crystal Snowflakes (GPU Shader + 4-Variant Atlas)
    // -------------------------------------------------------------------------
    const snowCount = 520;
    const snowGeo = new THREE.BufferGeometry();
    const snowPos = new Float32Array(snowCount * 3);
    const snowSize = new Float32Array(snowCount);
    const snowFall = new Float32Array(snowCount);
    const snowSwayAmp = new Float32Array(snowCount);
    const snowSwayFreq = new Float32Array(snowCount);
    const snowPhase = new Float32Array(snowCount);
    const snowRot = new Float32Array(snowCount);
    const snowVariant = new Float32Array(snowCount);

    for (let i = 0; i < snowCount; i++) {
        // Multi-depth snow layers: far background flurries, crisp midground crystals, soft foreground bokeh
        const layerRoll = Math.random();
        let z;
        let size;
        let fall;
        if (layerRoll < 0.16) {
            // Foreground soft drifting flakes
            z = 6.5 + Math.random() * 5.0;
            size = 1.05 + Math.random() * 0.65;
            fall = 1.45 + Math.random() * 0.85;
        } else if (layerRoll < 0.65) {
            // Midground crisp dendrite crystals around & behind the bauble
            z = -6.0 + Math.random() * 12.5;
            size = 0.72 + Math.random() * 0.58;
            fall = 0.95 + Math.random() * 0.85;
        } else {
            // Deep background winter snowfall
            z = -20.0 + Math.random() * 14.0;
            size = 0.48 + Math.random() * 0.42;
            fall = 0.65 + Math.random() * 0.65;
        }

        snowPos[i * 3] = (Math.random() - 0.5) * 48.0;
        snowPos[i * 3 + 1] = (Math.random() - 0.5) * 31.0;
        snowPos[i * 3 + 2] = z;

        snowSize[i] = size;
        snowFall[i] = fall;
        snowSwayAmp[i] = 0.65 + Math.random() * 1.65;
        snowSwayFreq[i] = 0.35 + Math.random() * 0.65;
        snowPhase[i] = Math.random() * Math.PI * 2;
        snowRot[i] = (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.95);
        snowVariant[i] = i % 4;
    }

    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
    snowGeo.setAttribute('aSize', new THREE.BufferAttribute(snowSize, 1));
    snowGeo.setAttribute('aFallSpeed', new THREE.BufferAttribute(snowFall, 1));
    snowGeo.setAttribute('aSwayAmp', new THREE.BufferAttribute(snowSwayAmp, 1));
    snowGeo.setAttribute('aSwayFreq', new THREE.BufferAttribute(snowSwayFreq, 1));
    snowGeo.setAttribute('aPhase', new THREE.BufferAttribute(snowPhase, 1));
    snowGeo.setAttribute('aRotSpeed', new THREE.BufferAttribute(snowRot, 1));
    snowGeo.setAttribute('aVariant', new THREE.BufferAttribute(snowVariant, 1));

    const snowAtlasTex = createCrystalSnowflakeAtlas();
    const snowUniforms = THREE.UniformsUtils.clone(RealisticSnowflakesShader.uniforms);
    snowUniforms.uTexture.value = snowAtlasTex;
    snowUniforms.uPixelRatio.value = Math.min(window.devicePixelRatio || 1, 1.5);

    const snowMat = new THREE.ShaderMaterial({
        uniforms: snowUniforms,
        vertexShader: RealisticSnowflakesShader.vertexShader,
        fragmentShader: RealisticSnowflakesShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const snowSystem = new THREE.Points(snowGeo, snowMat);
    parentGroup.add(snowSystem);

    // -------------------------------------------------------------------------
    // Helpers: Apply Finish & Config
    // -------------------------------------------------------------------------
    function applyFinish(finishKey) {
        const key = (finishKey === 'auto_cycle') ? BAUBLE_CYCLE_ORDER[0] : finishKey;
        const fin = BAUBLE_FINISHES[key] || BAUBLE_FINISHES.ruby_crimson;
        baubleMat.color.copy(fin.baseColor);
        baubleMat.emissive.copy(fin.emissive);
        bowUniforms.uBaseColor.value.copy(fin.bowColor);
        bowUniforms.uSheenColor.value.copy(fin.bowSheen);
        fillLight.color.copy(fin.accentLight);
    }

    function applyBlendedFinish(fromKey, toKey, blendT) {
        const t = Math.max(0.0, Math.min(1.0, blendT));
        const a = BAUBLE_FINISHES[fromKey] || BAUBLE_FINISHES.ruby_crimson;
        const b = BAUBLE_FINISHES[toKey] || BAUBLE_FINISHES.ruby_crimson;
        baubleMat.color.copy(tempColorA.lerpColors(a.baseColor, b.baseColor, t));
        baubleMat.emissive.copy(tempColorB.lerpColors(a.emissive, b.emissive, t));
        bowUniforms.uBaseColor.value.lerpColors(a.bowColor, b.bowColor, t);
        bowUniforms.uSheenColor.value.lerpColors(a.bowSheen, b.bowSheen, t);
        fillLight.color.lerpColors(a.accentLight, b.accentLight, t);
    }

    function updateConfig(nextCfg = {}) {
        if (!nextCfg || typeof nextCfg !== 'object') return;
        if (nextCfg.finish !== undefined && (nextCfg.finish === 'auto_cycle' || BAUBLE_FINISHES[nextCfg.finish])) {
            config.finish = nextCfg.finish;
            applyFinish(config.finish);
        }
        if (nextCfg.showPattern !== undefined) {
            config.showPattern = Boolean(nextCfg.showPattern);
            baubleMat.map = config.showPattern ? patternTex : plainTex;
            baubleMat.needsUpdate = true;
        }
        if (nextCfg.showSnow !== undefined) {
            config.showSnow = Boolean(nextCfg.showSnow);
            snowSystem.visible = config.showSnow;
        }
        if (nextCfg.showBow !== undefined) {
            config.showBow = Boolean(nextCfg.showBow);
            bowGroup.visible = config.showBow;
        }
    }

    // Reusable scratch vectors for zero-GC 60 FPS chain physics
    const eyeletLocal = new THREE.Vector3(0, 6.10, 0);
    const eyeletWorld = new THREE.Vector3();
    const ceilingAnchor = new THREE.Vector3(0, 13.4, 0);
    const linkPos = new THREE.Vector3();

    // -------------------------------------------------------------------------
    // Master Per-Frame Update
    // -------------------------------------------------------------------------
    function update(delta, elapsedTime, audioData) {
        const dt = Math.min(0.1, Math.max(0.0, delta || 0.016));
        const bass = audioData ? (audioData.smoothedBass || audioData.bass || 0) : 0;
        const treble = audioData ? (audioData.smoothedTreble || audioData.treble || 0) : 0;

        // 1. Smooth graceful bauble rotation (just like FX 4 Spinning Disco Ball!)
        baubleMesh.rotation.y += 0.28 * dt;

        // 2. Organic suspension wobble & pendulum sway on the gold chain
        const wobbleTime = elapsedTime * 0.70;
        const wobbleX = Math.sin(wobbleTime) * 0.16 + Math.sin(wobbleTime * 1.6 + 0.9) * 0.05;
        const wobbleZ = Math.cos(wobbleTime * 0.85) * 0.14 + Math.cos(wobbleTime * 1.3 + 1.2) * 0.04;
        baubleMesh.position.x = wobbleX;
        baubleMesh.position.z = wobbleZ;

        baubleMesh.rotation.z = -(wobbleX / 13.2) * 1.1 + Math.sin(wobbleTime * 1.8 + 0.4) * 0.020;
        baubleMesh.rotation.x = (wobbleZ / 13.2) * 1.1 + Math.cos(wobbleTime * 1.5 + 0.7) * 0.016;

        // 3. Attached 17-Link Gold Hanging Chain Catenary Physics
        eyeletWorld.copy(eyeletLocal).applyEuler(baubleMesh.rotation).add(baubleMesh.position);
        const totalLinks = chainLinks.length;
        const ballRotY = baubleMesh.rotation.y;
        for (let l = 0; l < totalLinks; l++) {
            const link = chainLinks[l];
            const t0 = l / (totalLinks - 1);
            linkPos.lerpVectors(eyeletWorld, ceilingAnchor, t0);

            const sagFactor = Math.sin(t0 * Math.PI) * 0.09;
            linkPos.x += Math.sin(ballRotY * 0.25 + t0 * 1.5) * sagFactor;
            linkPos.z += Math.cos(ballRotY * 0.25 + t0 * 1.5) * sagFactor;
            link.position.copy(linkPos);

            const baseRotY = (l % 2 === 0) ? (ballRotY * 0.15) : (ballRotY * 0.15 + Math.PI / 2);
            link.rotation.set(
                baubleMesh.rotation.x * (1.0 - t0) + Math.sin(wobbleTime + l * 0.15) * 0.012,
                baseRotY,
                baubleMesh.rotation.z * (1.0 - t0) + Math.cos(wobbleTime + l * 0.15) * 0.012
            );
        }

        // 4. Slow, Silky Christmas Colour Cycling (Default: 18s per colour with 5s smooth cross-fade!)
        if (config.finish === 'auto_cycle') {
            const holdPerColor = 18.0;
            const morphDur = 5.0;
            const cycleIdx = Math.floor(elapsedTime / holdPerColor);
            const localT = elapsedTime % holdPerColor;
            const curKey = BAUBLE_CYCLE_ORDER[cycleIdx % BAUBLE_CYCLE_ORDER.length];
            const nextKey = BAUBLE_CYCLE_ORDER[(cycleIdx + 1) % BAUBLE_CYCLE_ORDER.length];
            if (localT > holdPerColor - morphDur) {
                const p = (localT - (holdPerColor - morphDur)) / morphDur;
                // Quintic smootherstep for ultra-silky luxury colour transition
                const smoothP = p * p * p * (p * (p * 6.0 - 15.0) + 10.0);
                applyBlendedFinish(curKey, nextKey, smoothP);
            } else {
                applyFinish(curKey);
            }
        }

        // 5. Update Velvet Bow Shader & Studio Pinspots
        bowUniforms.uTime.value = elapsedTime;
        bowUniforms.uBass.value = bass;

        keyLight.intensity = 2.85 + bass * 0.32;
        leftPin.intensity = 2.50 + treble * 0.28;
        topPin.intensity = 2.20;
        rimLight.intensity = 1.65 + bass * 0.22;
        centerPointLight.intensity = 4.3 + treble * 0.50;
        centerPointLight.position.set(wobbleX, 4.4, 7.8 + wobbleZ * 0.5);

        // 6. Orbiting 3D Holiday Sparkles & Realistic GPU Tumbling Crystal Snowflakes
        glintMat.uniforms.uTime.value = elapsedTime;
        glintSystem.rotation.y += 0.045 * dt;
        glintSystem.rotation.x = Math.sin(elapsedTime * 0.25) * 0.02;

        if (config.showSnow) {
            snowUniforms.uTime.value = elapsedTime;
            snowUniforms.uBass.value = bass;
        }
    }

    return {
        update,
        updateConfig,
        destroy() {
            baubleGeo.dispose();
            baubleMat.dispose();
            patternTex.dispose();
            plainTex.dispose();
            bowBuilt.geometries.forEach(g => g.dispose());
            bowShaderMat.dispose();
            snowGeo.dispose();
            snowMat.dispose();
            snowAtlasTex.dispose();
            glintGeo.dispose();
            glintMat.dispose();
        }
    };
}
