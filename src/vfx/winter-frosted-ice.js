// =============================================================================
// FROSTED WINDOW PANE (FX 41 / SCENE 42)
// Completely Reimagined Full-Screen Photorealistic 60 FPS Winter Scene:
//   - Zero basic 3D shapes or boxy prisms!
//   - Looking out through a real sub-zero winter glass window as intricate
//     feathery hoarfrost fern crystals organically frame all four edges &
//     corners (pre-baked ultra-high-res 1280x720 dendritic frost-on-glass
//     mask & normal-lit crystalline texture, init-only!).
//   - Behind the clear dark-blue glass center, quiet moonlit winter twilight,
//     soft cold mist, and 1,200 delicate GPU snow crystals drift gently down.
//   - Real moving moonlight sweeps across the frosted border, igniting crisp
//     prismatic cyan/silver micro-crystal specular glints & rhythmic frost
//     breaths pulsing with bass and snare transients!
// =============================================================================

import * as THREE from 'three';

// Pre-bake a photorealistic 1280x720 hoarfrost-on-glass fern border texture (init-only)
function createFrostedWindowTexture() {
    const w = 1280;
    const h = 720;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    // Deterministic PRNG for organic frost ferns
    let seed = 42071;
    const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
    };

    // 1. Soft icy condensation haze hugging all 4 window edges & corners
    const drawEdgeMist = (x0, y0, x1, y1, stops) => {
        const g = ctx.createLinearGradient(x0, y0, x1, y1);
        stops.forEach(([pos, col]) => g.addColorStop(pos, col));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
    };
    drawEdgeMist(0, 0, 0, h * 0.34, [[0, 'rgba(210,238,255,0.72)'], [0.45, 'rgba(165,215,248,0.22)'], [1, 'rgba(165,215,248,0)']]);
    drawEdgeMist(0, h, 0, h * 0.64, [[0, 'rgba(205,235,255,0.78)'], [0.45, 'rgba(155,208,245,0.24)'], [1, 'rgba(155,208,245,0)']]);
    drawEdgeMist(0, 0, w * 0.28, 0, [[0, 'rgba(210,240,255,0.75)'], [0.5, 'rgba(165,215,248,0.20)'], [1, 'rgba(165,215,248,0)']]);
    drawEdgeMist(w, 0, w * 0.72, 0, [[0, 'rgba(210,240,255,0.75)'], [0.5, 'rgba(165,215,248,0.20)'], [1, 'rgba(165,215,248,0)']]);

    // 2. Recursive organic feathery frost-fern crystals creeping inward from all edges & corners
    const drawFrostFern = (x, y, angle, length, depth, width) => {
        if (depth <= 0 || length < 7) return;
        const steps = 6;
        let cx = x;
        let cy = y;
        let curAng = angle;
        const segLen = length / steps;

        ctx.strokeStyle = depth >= 3
            ? `rgba(232, 248, 255, ${0.42 + rand() * 0.36})`
            : `rgba(195, 232, 255, ${0.24 + rand() * 0.30})`;
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx, cy);

        for (let s = 1; s <= steps; s++) {
            curAng += (rand() - 0.5) * 0.24;
            cx += Math.cos(curAng) * segLen;
            cy += Math.sin(curAng) * segLen;
            ctx.lineTo(cx, cy);

            // Sprout feathery side needles at natural 45-60 deg crystalline angles
            if (depth >= 2 && s >= 2) {
                const sideLen = length * (0.48 - s * 0.055) * (0.75 + rand() * 0.35);
                drawFrostFern(cx, cy, curAng - 0.72 + (rand() - 0.5) * 0.18, sideLen, depth - 1, Math.max(0.7, width * 0.62));
                drawFrostFern(cx, cy, curAng + 0.72 + (rand() - 0.5) * 0.18, sideLen, depth - 1, Math.max(0.7, width * 0.62));
            }
        }
        ctx.stroke();
    };

    // Dense frost ferns bursting organically from the 4 corners
    const corners = [
        { x: 0, y: 0, aMin: 0.15, aMax: 1.42 },
        { x: w, y: 0, aMin: 1.72, aMax: 2.98 },
        { x: 0, y: h, aMin: -1.42, aMax: -0.15 },
        { x: w, y: h, aMin: -2.98, aMax: -1.72 }
    ];
    for (let c = 0; c < corners.length; c++) {
        const cr = corners[c];
        for (let k = 0; k < 12; k++) {
            const a = cr.aMin + (k / 11) * (cr.aMax - cr.aMin) + (rand() - 0.5) * 0.12;
            const len = 140 + rand() * 190;
            drawFrostFern(cr.x, cr.y, a, len, 3, 2.4 + rand() * 1.3);
        }
    }

    // Delicate frost plumes creeping inward along top, bottom, left, right window sash edges
    for (let i = 0; i < 24; i++) {
        const tx = (i / 23) * w;
        drawFrostFern(tx, 0, Math.PI * 0.5 + (rand() - 0.5) * 0.65, 65 + rand() * 95, 3, 1.8);
        drawFrostFern(tx, h, -Math.PI * 0.5 + (rand() - 0.5) * 0.65, 70 + rand() * 105, 3, 1.8);
    }
    for (let i = 0; i < 14; i++) {
        const ty = (i / 13) * h;
        drawFrostFern(0, ty, (rand() - 0.5) * 0.65, 75 + rand() * 110, 3, 1.9);
        drawFrostFern(w, ty, Math.PI + (rand() - 0.5) * 0.65, 75 + rand() * 110, 3, 1.9);
    }

    // 3. Fine micro-crystal hoarfrost rime sparkles near edges
    for (let i = 0; i < 900; i++) {
        const edge = i % 4;
        let sx, sy;
        const depth = Math.pow(rand(), 1.9);
        if (edge === 0) { sx = rand() * w; sy = depth * h * 0.36; }
        else if (edge === 1) { sx = rand() * w; sy = h - depth * h * 0.36; }
        else if (edge === 2) { sx = depth * w * 0.30; sy = rand() * h; }
        else { sx = w - depth * w * 0.30; sy = rand() * h; }
        const sz = 1.0 + rand() * 2.2;
        ctx.fillStyle = `rgba(240, 252, 255, ${0.25 + rand() * 0.65})`;
        ctx.fillRect(sx, sy, sz, sz);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
}

// Behind-the-glass deep wintry moonlit twilight backdrop (100% clip-space full screen)
const WinterGlassBackdropShader = {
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

        void main() {
            vec2 p = vec2((vUv.x - 0.5) * uAspect, vUv.y - 0.5);

            // Cold midnight glass view outside the window
            vec3 topCol = vec3(0.012, 0.030, 0.075);
            vec3 midCol = vec3(0.028, 0.076, 0.165);
            vec3 lowCol = vec3(0.062, 0.145, 0.245);
            vec3 col = mix(lowCol, midCol, smoothstep(0.0, 0.50, vUv.y));
            col = mix(col, topCol, smoothstep(0.45, 0.96, vUv.y));

            // Moving cold moonlight radiance diffusing through cold misty night air outside
            vec2 moonP = vec2(sin(uTime * 0.18) * 0.28, 0.24 + cos(uTime * 0.13) * 0.06);
            vec2 dM = p - moonP;
            float mk2 = dot(dM, dM) * 4.5;
            float moonGlow = 1.0 / (1.0 + mk2 + 0.42 * mk2 * mk2);
            col += vec3(0.38, 0.76, 1.0) * moonGlow * (0.42 + uBass * 0.24 + uPulse * 0.16);

            // Subtle sweeping icy aurora/prism caustic reflection across the glass surface
            float sweep = sin(p.x * 3.8 + p.y * 2.2 - uTime * 0.55) * cos(p.x * 2.1 - p.y * 4.4 + uTime * 0.42);
            float caustic = smoothstep(0.25, 0.95, 0.5 + 0.5 * sweep);
            col += mix(vec3(0.14, 0.52, 0.84), vec3(0.48, 0.36, 0.86), 0.5 + 0.5 * sin(uTime * 0.3 + p.x))
                 * caustic * (0.14 + uBass * 0.18);

            gl_FragColor = vec4(col, 1.0);
        }
    `
};

// Foreground Full-Screen Frosted Glass Overlay Shader (lit hoarfrost ferns + micro-sparkle glints!)
const FrostedGlassOverlayShader = {
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = vec4(position.xy, -0.99, 1.0);
        }
    `,
    fragmentShader: `
        uniform sampler2D uFrostTex;
        uniform float uTime;
        uniform float uBass;
        uniform float uPulse;
        uniform float uAspect;
        varying vec2 vUv;

        void main() {
            vec4 frost = texture2D(uFrostTex, vUv);
            if (frost.a < 0.01) discard;

            // Subtle frost-growth breathing controlled by bass energy
            float edgeDist = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
            float breath = 1.0 + uBass * 0.28 + sin(uTime * 0.45) * 0.08;
            float alpha = clamp(frost.a * breath, 0.0, 0.94);

            // Moving moonlight glint sweeping across crystalline frost needles!
            vec2 p = vec2((vUv.x - 0.5) * uAspect, vUv.y - 0.5);
            float glintWave = 0.5 + 0.5 * sin(p.x * 24.0 + p.y * 19.0 - uTime * 2.2);
            float microSparkle = pow(glintWave * (0.5 + 0.5 * cos(p.x * 41.0 - p.y * 37.0 + uTime * 3.1)), 5.0);

            // Prismatic ice-blue to silver-white frost shading
            vec3 iceEdge = vec3(0.58, 0.88, 1.0);
            vec3 frostWhite = vec3(0.92, 0.98, 1.0);
            vec3 prismTint = mix(vec3(0.45, 0.88, 1.0), vec3(0.84, 0.72, 1.0), 0.5 + 0.5 * sin(p.x * 3.5 + uTime * 0.6));

            vec3 col = mix(iceEdge, frostWhite, frost.r * 0.75 + (1.0 - smoothstep(0.0, 0.25, edgeDist)) * 0.25);
            col += prismTint * (0.18 + uBass * 0.25);
            col += vec3(1.0, 1.0, 1.0) * microSparkle * (1.2 + uPulse * 1.4);

            gl_FragColor = vec4(col, alpha);
        }
    `
};

// Gentle snow & frost dust drifting OUTSIDE the frosted window glass
const OutsideWindowSnowShader = {
    vertexShader: `
        attribute vec3 aSeed;
        uniform float uTime;
        uniform float uBass;
        uniform float uPulse;
        varying float vAlpha;
        varying float vSparkle;

        void main() {
            float yCycle = fract(aSeed.x - uTime * (0.032 + aSeed.y * 0.058));
            float x = position.x + sin(uTime * (0.45 + aSeed.z * 0.65) + aSeed.y * 18.0) * (2.2 + uBass * 2.0);
            float y = mix(-22.0, 24.0, yCycle);
            vec4 mvPos = modelViewMatrix * vec4(x, y, position.z, 1.0);
            gl_Position = projectionMatrix * mvPos;

            float sz = (3.5 + aSeed.z * 8.5) * (1.0 + uBass * 0.25);
            gl_PointSize = clamp(sz * (18.0 / max(3.0, -mvPos.z)), 1.5, 22.0);
            vAlpha = smoothstep(0.0, 0.14, yCycle) * (1.0 - smoothstep(0.84, 1.0, yCycle)) * 0.78;
            vSparkle = 0.55 + 0.45 * sin(uTime * 3.8 + aSeed.x * 26.0) + uPulse * 0.45;
        }
    `,
    fragmentShader: `
        varying float vAlpha;
        varying float vSparkle;

        void main() {
            if (vAlpha < 0.01) discard;
            vec2 p = gl_PointCoord - 0.5;
            // Crisp 4-point tiny diamond crystal glint outside the glass
            float star = min(abs(p.x) * 2.8 + abs(p.y), abs(p.x) + abs(p.y) * 2.8);
            if (star > 0.46) discard;
            float edge = 1.0 - smoothstep(0.06, 0.46, star);
            vec3 col = mix(vec3(0.68, 0.92, 1.0), vec3(1.0, 1.0, 1.0), edge);
            gl_FragColor = vec4(col * vSparkle, clamp(edge * vAlpha, 0.0, 0.92));
        }
    `
};

export function createWinterFrostedIceScene(rootGroup, { camera } = {}) {
    const group = new THREE.Group();
    rootGroup.add(group);

    const frostTex = createFrostedWindowTexture();

    // 1. Deep Moonlit Winter Night Sky visible behind the clear window glass
    const bgMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uBass: { value: 0 },
            uPulse: { value: 0 },
            uAspect: { value: (camera && camera.aspect) ? camera.aspect : 1.77 }
        },
        vertexShader: WinterGlassBackdropShader.vertexShader,
        fragmentShader: WinterGlassBackdropShader.fragmentShader,
        depthWrite: false,
        depthTest: false
    });
    const bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat);
    bgMesh.frustumCulled = false;
    bgMesh.renderOrder = -100;
    group.add(bgMesh);

    // 2. 1,200 Delicate Snow Crystals falling gently behind the frosted glass
    const SNOW_COUNT = 1200;
    const snowGeo = new THREE.BufferGeometry();
    const snowPos = new Float32Array(SNOW_COUNT * 3);
    const snowSeed = new Float32Array(SNOW_COUNT * 3);
    for (let i = 0; i < SNOW_COUNT; i++) {
        snowPos[i * 3] = (Math.random() - 0.5) * 96;
        snowPos[i * 3 + 1] = 0;
        snowPos[i * 3 + 2] = -22 + Math.random() * 26;
        snowSeed[i * 3] = Math.random();
        snowSeed[i * 3 + 1] = Math.random();
        snowSeed[i * 3 + 2] = Math.random();
    }
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
    snowGeo.setAttribute('aSeed', new THREE.BufferAttribute(snowSeed, 3));

    const snowMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uBass: { value: 0 },
            uPulse: { value: 0 }
        },
        vertexShader: OutsideWindowSnowShader.vertexShader,
        fragmentShader: OutsideWindowSnowShader.fragmentShader,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const snowPoints = new THREE.Points(snowGeo, snowMat);
    snowPoints.frustumCulled = false;
    snowPoints.renderOrder = 2;
    group.add(snowPoints);

    // 3. Foreground Full-Screen Frosted Window Pane Overlay (organic hoarfrost ferns!)
    const frostMat = new THREE.ShaderMaterial({
        uniforms: {
            uFrostTex: { value: frostTex },
            uTime: { value: 0 },
            uBass: { value: 0 },
            uPulse: { value: 0 },
            uAspect: { value: (camera && camera.aspect) ? camera.aspect : 1.77 }
        },
        vertexShader: FrostedGlassOverlayShader.vertexShader,
        fragmentShader: FrostedGlassOverlayShader.fragmentShader,
        transparent: true,
        depthWrite: false,
        depthTest: false
    });
    const frostMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), frostMat);
    frostMesh.frustumCulled = false;
    frostMesh.renderOrder = 15;
    group.add(frostMesh);

    let smoothBass = 0;
    let pulseEnv = 0;
    let simTime = 0;

    function update(delta, elapsedTime, audio) {
        const dt = Math.min(delta || 0.016, 0.05);
        const rawBass = audio ? (audio.bass || 0) : 0;
        const rawTreble = audio ? (audio.treble || audio.high || 0) : 0;
        const isBeat = audio ? !!audio.isBeat : false;

        smoothBass += (rawBass - smoothBass) * Math.min(1, dt * 8.0);
        pulseEnv = Math.max(pulseEnv * Math.pow(0.06, dt), isBeat ? 1.0 : Math.min(1.0, rawTreble * 0.95 + Math.max(0, rawBass - 0.52) * 1.4));
        simTime += dt * (1.0 + smoothBass * 0.55);

        const aspect = (camera && camera.aspect) ? camera.aspect : 1.77;
        bgMat.uniforms.uTime.value = simTime;
        bgMat.uniforms.uBass.value = smoothBass;
        bgMat.uniforms.uPulse.value = pulseEnv;
        bgMat.uniforms.uAspect.value = aspect;

        snowMat.uniforms.uTime.value = simTime;
        snowMat.uniforms.uBass.value = smoothBass;
        snowMat.uniforms.uPulse.value = pulseEnv;

        frostMat.uniforms.uTime.value = simTime;
        frostMat.uniforms.uBass.value = smoothBass;
        frostMat.uniforms.uPulse.value = pulseEnv;
        frostMat.uniforms.uAspect.value = aspect;
    }

    function reset() {
        simTime = 0;
        smoothBass = 0;
        pulseEnv = 0;
    }

    const HUE_PALETTE = ['#7dd3fc', '#bae6fd', '#a5b4fc', '#38bdf8', '#e0f2fe', '#c4b5fd'];
    function getHueColor(time, bpm = 120) {
        const bps = Math.max(0.5, (bpm || 120) / 60);
        const idx = Math.floor((time * bps * 0.45) % HUE_PALETTE.length);
        return HUE_PALETTE[idx] || '#7dd3fc';
    }

    function dispose() {
        frostTex.dispose();
        bgMesh.geometry.dispose();
        bgMat.dispose();
        snowGeo.dispose();
        snowMat.dispose();
        frostMesh.geometry.dispose();
        frostMat.dispose();
    }

    return { group, update, reset, getHueColor, dispose };
}
