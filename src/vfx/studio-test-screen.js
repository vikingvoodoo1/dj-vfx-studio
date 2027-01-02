// =============================================================================
// STUDIO TEST SCREEN (FX 47 / SCENE 48)
// Default Startup Broadcast Calibration & Alignment Test Pattern (60 FPS Metal):
//   - True Clip-Space Full-Screen Precision Calibration Grid, 16:9 Action-Safe
//     & Title-Safe Broadcast Guides, Animated SMPTE-Inspired Color Bars &
//     Luminance Ramp, Center Precision Target Reticle + Audio-Reactive Sync Ring.
//   - Crisp pre-baked broadcast slate overlay ("DJ VFX STUDIO • SIGNAL LOCK •
//     JKMCLAREN.COM") rendered once at init — zero per-frame CanvasTexture uploads!
// =============================================================================

import * as THREE from 'three';

function createTestCardSlateTexture() {
    const w = 1280;
    const h = 720;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    // Top-left & top-right broadcast calibration corner brackets
    ctx.strokeStyle = 'rgba(0, 255, 204, 0.85)';
    ctx.lineWidth = 3;
    const m = 42;
    const b = 34;
    const corners = [
        [m, m, 1, 1], [w - m, m, -1, 1],
        [m, h - m, 1, -1], [w - m, h - m, -1, -1]
    ];
    for (let i = 0; i < corners.length; i++) {
        const [x, y, dx, dy] = corners[i];
        ctx.beginPath();
        ctx.moveTo(x, y + dy * b);
        ctx.lineTo(x, y);
        ctx.lineTo(x + dx * b, y);
        ctx.stroke();
    }

    // Center dark glass badge behind typography
    const cx = w * 0.5;
    const cy = h * 0.5;
    ctx.fillStyle = 'rgba(6, 10, 20, 0.82)';
    ctx.strokeStyle = 'rgba(0, 255, 204, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cx - 250, cy - 64, 500, 128, 12);
    ctx.fill();
    ctx.stroke();

    // Brand Title (Oswald / Space Grotesk / Website Consistency)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 40px "Oswald", "Barlow Condensed", "Arial Black", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('DJ VFX STUDIO', cx, cy - 18);

    // Accent Divider
    const grad = ctx.createLinearGradient(cx - 170, 0, cx + 170, 0);
    grad.addColorStop(0, 'rgba(245, 158, 11, 0)');
    grad.addColorStop(0.25, '#f59e0b');
    grad.addColorStop(0.5, '#00ffcc');
    grad.addColorStop(0.75, '#38bdf8');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - 170, cy + 10, 340, 2.5);

    ctx.font = '700 17px "Share Tech Mono", "JetBrains Mono", monospace';
    ctx.fillStyle = '#00ffcc';
    ctx.fillText('STAGE OUTPUT CALIBRATION  •  SIGNAL LOCKED  •  60 FPS', cx, cy + 36);

    // Top & Bottom Broadcast Telemetry Labels
    ctx.font = '700 14px "Share Tech Mono", "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(226, 238, 255, 0.85)';
    ctx.fillText('JKMCLAREN.COM  •  16:9 SAFE FRAME  •  REC.709 COLOR BARS', cx, 64);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.90)';
    ctx.fillText('STANDBY TEST PATTERN  —  SELECT ANY SCENE OR PRESS [1–9] / PAD DECK TO GO LIVE', cx, h - 62);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
}

const FullScreenTestPatternShader = {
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
        uniform float uMid;
        uniform float uAspect;
        varying vec2 vUv;

        void main() {
            vec2 p = vec2((vUv.x - 0.5) * uAspect, vUv.y - 0.5);
            float r = length(p);
            float ang = atan(p.y, p.x);

            // Precision matte broadcast dark charcoal backdrop
            vec3 col = vec3(0.032, 0.038, 0.056);

            // 1. Precision engineering calibration grid
            vec2 gridUv = p * 12.0;
            vec2 g = abs(fract(gridUv - 0.5) - 0.5);
            float gridLine = 1.0 - smoothstep(0.0, 0.028, min(g.x, g.y));
            col += vec3(0.08, 0.14, 0.22) * gridLine * 0.65;

            // Major center crosshair axes
            float axisLine = 1.0 - smoothstep(0.0, 0.0032, min(abs(p.x), abs(p.y)));
            col += vec3(0.0, 0.85, 0.72) * axisLine * 0.45;

            // 2. Classic SMPTE-inspired 7-bar color calibration strip across upper band
            if (vUv.y > 0.76 && vUv.y < 0.84 && vUv.x > 0.14 && vUv.x < 0.86) {
                float bx = (vUv.x - 0.14) / 0.72;
                int bi = int(floor(bx * 7.0));
                vec3 barCol = vec3(0.88);
                if (bi == 1) barCol = vec3(0.95, 0.78, 0.08);      // Amber-Yellow
                else if (bi == 2) barCol = vec3(0.02, 0.86, 0.84); // Cyan
                else if (bi == 3) barCol = vec3(0.08, 0.84, 0.42); // Emerald
                else if (bi == 4) barCol = vec3(0.82, 0.16, 0.84); // Magenta
                else if (bi == 5) barCol = vec3(0.92, 0.16, 0.24); // Crimson
                else if (bi == 6) barCol = vec3(0.14, 0.42, 0.96); // Royal Blue
                col = mix(col, barCol, 0.86);
            }

            // 3. Grayscale luminance step ramp across lower band
            if (vUv.y > 0.16 && vUv.y < 0.21 && vUv.x > 0.18 && vUv.x < 0.82) {
                float gx = (vUv.x - 0.18) / 0.64;
                float stepVal = floor(gx * 8.0) / 7.0;
                col = mix(col, vec3(stepVal), 0.88);
            }

            // 4. Broadcast Action-Safe (93%) & Title-Safe (88%) thin calibration rectangles
            vec2 edgeD = abs(vUv - 0.5);
            float safeOut = max(edgeD.x / 0.465, edgeD.y / 0.465);
            float safeIn  = max(edgeD.x / 0.435, edgeD.y / 0.435);
            float rect1 = 1.0 - smoothstep(0.0, 0.005, abs(safeOut - 1.0));
            float rect2 = 1.0 - smoothstep(0.0, 0.004, abs(safeIn - 1.0));
            col += vec3(0.22, 0.72, 0.96) * rect1 * 0.42;
            col += vec3(0.96, 0.62, 0.08) * rect2 * 0.28;

            // 5. Precision Center Calibration Circles & Live Sweeping Radar Sync Line
            float ring1 = 1.0 - smoothstep(0.0, 0.004, abs(r - 0.36));
            float ring2 = 1.0 - smoothstep(0.0, 0.0035, abs(r - (0.28 + uBass * 0.03)));
            float ring3 = 1.0 - smoothstep(0.0, 0.003, abs(r - 0.42));
            col += vec3(0.0, 0.92, 0.78) * ring1 * 0.65;
            col += vec3(0.96, 0.62, 0.08) * ring2 * (0.55 + uBass * 0.45);
            col += vec3(0.22, 0.72, 0.96) * ring3 * 0.32;

            // Smooth sweeping radar sync arm inside target circle (proves live 60 FPS motion!)
            float sweepAng = mod(-uTime * 1.15, 6.2831853) - 3.1415926;
            float dAng = mod(ang - sweepAng + 6.2831853, 6.2831853);
            float trail = (1.0 - smoothstep(0.0, 0.65, dAng)) * step(r, 0.36);
            col += vec3(0.0, 0.95, 0.78) * trail * (0.22 + uMid * 0.22);

            // Subtle audio-reactive spectrum ticks around the outer convergence ring
            float tick = smoothstep(0.86, 0.98, abs(cos(ang * 24.0)));
            float tickBand = step(0.365, r) * step(r, 0.39 + uBass * 0.035);
            col += vec3(0.0, 0.95, 0.80) * tick * tickBand * 0.72;

            gl_FragColor = vec4(col, 1.0);
        }
    `
};

const SlateOverlayShader = {
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = vec4(position.xy, -0.98, 1.0);
        }
    `,
    fragmentShader: `
        uniform sampler2D uSlateTex;
        varying vec2 vUv;
        void main() {
            vec4 c = texture2D(uSlateTex, vUv);
            if (c.a < 0.01) discard;
            gl_FragColor = c;
        }
    `
};

export function createStudioTestScreenScene(rootGroup, { camera } = {}) {
    const group = new THREE.Group();
    rootGroup.add(group);

    const slateTex = createTestCardSlateTexture();

    const bgMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uBass: { value: 0 },
            uMid: { value: 0 },
            uAspect: { value: (camera && camera.aspect) ? camera.aspect : 1.77 }
        },
        vertexShader: FullScreenTestPatternShader.vertexShader,
        fragmentShader: FullScreenTestPatternShader.fragmentShader,
        depthWrite: false,
        depthTest: false
    });
    const bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat);
    bgMesh.frustumCulled = false;
    bgMesh.renderOrder = -100;
    group.add(bgMesh);

    const slateMat = new THREE.ShaderMaterial({
        uniforms: { uSlateTex: { value: slateTex } },
        vertexShader: SlateOverlayShader.vertexShader,
        fragmentShader: SlateOverlayShader.fragmentShader,
        transparent: true,
        depthWrite: false,
        depthTest: false
    });
    const slateMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), slateMat);
    slateMesh.frustumCulled = false;
    slateMesh.renderOrder = 20;
    group.add(slateMesh);

    let smoothBass = 0;
    let smoothMid = 0;

    function update(delta, elapsedTime, audio) {
        const dt = Math.min(delta || 0.016, 0.05);
        const rawBass = audio ? (audio.bass || 0) : 0;
        const rawMid = audio ? (audio.mid || 0) : 0;

        smoothBass += (rawBass - smoothBass) * Math.min(1, dt * 8.0);
        smoothMid += (rawMid - smoothMid) * Math.min(1, dt * 8.0);

        bgMat.uniforms.uTime.value = elapsedTime;
        bgMat.uniforms.uBass.value = smoothBass;
        bgMat.uniforms.uMid.value = smoothMid;
        if (camera && camera.aspect) bgMat.uniforms.uAspect.value = camera.aspect;
    }

    function reset() {
        smoothBass = 0;
        smoothMid = 0;
    }

    function getHueColor() {
        return '#00ffcc';
    }

    function dispose() {
        slateTex.dispose();
        bgMesh.geometry.dispose();
        bgMat.dispose();
        slateMesh.geometry.dispose();
        slateMat.dispose();
    }

    return { group, update, reset, getHueColor, dispose };
}
