# Active Task: Fix Rising Hearts Orientation, Brightness & Count in Scene 25

## 1. User Goals
- **Orientation**: Fix rising hearts being upside down so they are right-side up (lobes at the top, tip at the bottom).
- **Brightness**: Tone down excessive brightness / blinding glow so they look soft, rich, and velvety red.
- **Particle Count**: Significantly reduce count so they are sparse, calm, and tasteful (not overcrowded).

## 2. Completed Changes
- [src/vfx/another-chance.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/vfx/another-chance.js):
  - **Right-Side-Up Orientation**: Inverted point-sprite Y-sampling (`vec2 uv = vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y)`) to correct the WebGL PointCoord inverted Y convention, ensuring the lobes are upright at the top and the tip points downwards.
  - **Toned Down Brightness**:
    - Replaced `THREE.AdditiveBlending` with `THREE.NormalBlending` so overlapping particles do not blow out bloom into neon white.
    - Softened particle textures and shader output to a rich, warm satin crimson (`#d2152b` with soft alpha $0.72$), eliminating blinding glare.
  - **Reduced Particle Count**: Lowered particle count from 95 to **30**, resulting in only 5–8 sparse, peaceful particles ascending at any given time.
- [src/ui/scene-thumbnails.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/ui/scene-thumbnails.js):
  - Updated Scene 25 thumbnail to reflect right-side-up hearts, softened brightness, and reduced count (2 preview particles).

## 3. Verification & Quality Assurance
- `node --check` across modified modules: PASSED.
- `npm run verify`: 53/53 QA domain checks PASSED.
- `npm run build`: Production bundle built cleanly in 1.14s with zero errors.
