---
name: vfx-scene-performance
description: >-
  Mandatory 60 FPS WebGL/Metal scene engineering guidelines, code patterns, and
  benchmarking workflow for DJ VFX Studio. Activate BEFORE creating, expanding,
  or optimizing any VFX scene in src/vfx/ or src/effects.js.
---

# DJ VFX Studio — 60 FPS VFX Scene Performance Playbook

Read and apply these rules **before** designing, coding, or expanding any Three.js/WebGL scene in `src/vfx/` or `src/effects.js`. Every guideline below was forged from real Retina/4K macOS Metal/ANGLE profiling in DJ VFX Studio.

---

## 1. Dynamic `CanvasTexture` Hygiene (Top macOS Metal Stall Prevention)

Every `THREE.CanvasTexture` whose `.needsUpdate = true` is set inside `update()` **must** follow these exact rules:

- **ALWAYS disable mipmap generation**: Non-power-of-two dynamic canvases with default `generateMipmaps = true` trigger full `gl.generateMipmap()` GPU stalls on every upload under macOS Metal/ANGLE.
- **Size budget**: Keep each dynamic canvas **≤ 640×360** (~0.9 MB) and total scene dynamic upload bandwidth **≤ 20 MB/s**.
- **Throttle & Stagger**: Limit redraws to **7–12 FPS (`84–140ms`)** and stagger initial timestamps (`0`, `32`, `64`) when a scene has multiple dynamic canvases so **at most 1 texture uploads per frame**.

```js
// SAFE DYNAMIC CANVASTEXTURE TEMPLATE
const canvas = document.createElement('canvas');
canvas.width = 512;
canvas.height = 288;
const ctx = canvas.getContext('2d');
const tex = new THREE.CanvasTexture(canvas);
tex.colorSpace = THREE.SRGBColorSpace;
tex.generateMipmaps = false;
tex.minFilter = THREE.LinearFilter;
tex.magFilter = THREE.LinearFilter;

let lastDrawMs = 32; // stagger offset (0, 32, 64...) across multiple dynamic canvases
// Inside update():
const nowMs = performance.now();
if (nowMs - lastDrawMs >= 96) {
    lastDrawMs = nowMs;
    renderDynamicLayer(ctx, elapsedTime, audio);
    tex.needsUpdate = true;
}
```

---

## 2. Zero Heavy Canvas2D Allocations in Hot Renderers

Inside dynamic 2D painters called during `update()` (crowds, windows, walkers, HUDs):
- **NEVER** call `ctx.createRadialGradient()`, `ctx.createLinearGradient()`, or set `ctx.shadowBlur > 0` inside per-item loops.
- **NEVER** wrap every item in `ctx.save(); ctx.clip(); ... ctx.restore();` — clamp coordinates analytically instead.
- Prefer flat/translucent layered fills, `ctx.fillRect()` for small glints/sparks, and single-polyline strokes (≤ 2 stroke calls per articulated limb).
- Pre-bake rich gradients, shadows, and intricate textures **once at scene init** (e.g., `create*Texture()`).

---

## 3. Direct Single-Pass Rendering vs. 12-Pass `UnrealBloomPass`

- `EffectComposer` + `UnrealBloomPass` executes ~12 full/half-resolution render passes per frame (~45% of GPU fillrate on Retina/4K displays).
- For painterly, layered-billboard, or sprite-rich scenes that already render built-in additive glow sprites (`THREE.AdditiveBlending`), **bypass `UnrealBloomPass`** in `src/effects.js` when `!shouldUseNightclubPost` and render directly via `renderer.render(scene, camera)`.

---

## 4. Fragment Shader Overdraw & ALU Budgets

Full-screen or large overlapping transparent quads amplify every fragment instruction by millions of pixels on 2560×1440 / 4K displays:
- **Early transparent discard**: Right after texture sampling, immediately `discard` empty pixels before running any lighting, noise, or color math:
  ```glsl
  vec4 col = texture2D(tBase, vUv);
  if (col.a < 0.01) discard;
  ```
- **Avoid expensive transcendental math per pixel**:
  - Replace multi-octave `vnoise()` (12+ `sin()` hashes) with fast trigonometric interference (`sin`/`cos`) gated to active pixels only.
  - Replace `exp(-pow(x * k, 2.0))` with an algebraic bell curve:
    ```glsl
    float k = x * 5.0;
    float k2 = k * k;
    float bell = 1.0 / (1.0 + k2 + 0.42 * k2 * k2);
    ```

---

## 5. Zero Per-Frame GC Allocations in `update()`

- Pre-allocate all scratch math objects (`THREE.Vector2`, `THREE.Vector3`, `THREE.Color`, `THREE.Matrix4`, `THREE.Quaternion`, `THREE.Euler`) at module/factory scope outside `update()`.
- Avoid allocating temporary arrays, objects, or strings every 16ms frame.

---

## 6. Draw-Call Batching & Geometry Budget

- Target **≤ 80–100 draw calls** per scene.
- **Never** instantiate `> 24` individual `THREE.Mesh` objects inside a `for` loop. Batch repeated bulbs, trees, props, or sprites using `THREE.Points`, `THREE.InstancedMesh`, or a single baked texture layer.

---

## 7. GPU Vertex-Shader Particles (No Large CPU Loops)

- Any particle system with **> 450 particles** (snowfall, rain, stardust, confetti, embers) must animate on the GPU in a `ShaderMaterial` vertex shader using `uTime` / `uAudio` uniforms.
- Reserve CPU `attributes.position.needsUpdate = true` strictly for tiny trails (≤ 60–120 points).

---

## 8. Dirty-Check Slow-Changing Visuals

- Gate slow-evolving state (weather/snow buildup, fades, ambient lighting shifts) behind a delta threshold so dozens of meshes aren't mutated every frame:
  ```js
  if (!force && Math.abs(nextVal - lastAppliedVal) < 0.004) return;
  lastAppliedVal = nextVal;
  ```

---

## 9. Lighting & Shadow Budget

- **0 real-time shadow maps** (`castShadow = true` is forbidden in VFX scenes — bake shadows into textures or drop-shadow sprites).
- Keep dynamic `PointLight` / `SpotLight` count **≤ 5** (prefer `0` lights with `MeshBasicMaterial` + custom shaders for maximum frame stability).

---

## 10. Mandatory Verification & Retina Metal Benchmark Gate

Before declaring any new or modified VFX scene complete, run **all three** gates:

```bash
# 1. Static 60 FPS performance auditor (all scenes + renderer)
npm run verify:perf

# 2. Full studio health, console/pad sync, native & doc checks + production build
npm run verify && npx vite build

# 3. Live Chrome Metal GPU Retina benchmark (2560x1440, DPR 2) for your scene's 0-based FX index
npm run bench:scene -- <fxIndex>
```

**Pass Criteria (`bench:scene`)**:
- **Stage View FPS**: `≥ 58.0 FPS` (`p95 ≤ 18.0ms`)
- **WebGL / Shader / JS Errors**: `0`
