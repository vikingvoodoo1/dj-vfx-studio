# Active Task: Scene 25 Refinement — 3D Volumetric Ray-Shaded Heart

## 1. User Goals
- Make the heart truly 3D and ray-shaded from a light spot.
- Rotate the heart slowly.
- Make the heart beat slowly (calm, resting pulse).
- Remove blocky graphics (skyscrapers, window grids, traffic lines).
- Remove the 2D cinematic timecode banner ("ROGER SANCHEZ", "ANOTHER CHANCE", "jkmclaren").

## 2. Completed Changes
- [src/vfx/another-chance.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/vfx/another-chance.js):
  - **Volumetric 3D Organic Geometry (`createVolumetricHeartGeometry`)**: Watertight, plump, rounded 3D heart with thick upper lobes, smooth cleft, tapering tip, and continuous analytical curvature ($96 \times 64$ tessellation).
  - **Ray Shaded from a Spotlight**:
    - Overhead Three.js `SpotLight` at $(2.5, 7.5, 3.8)$ focused directly on the heart with distance and cone attenuation.
    - Volumetric conical ray beam mesh (`VolumetricRayShader`) with visible atmospheric shafts of light streaming down from above.
    - `HeartGlowShader` ray calculations: sweeping high-gloss specular glints, soft velvet falloff, and subsurface Fresnel rim glow.
  - **Slow Majestic 3D Rotation**: Continuous Y-axis turntable rotation (~0.26 rad/s) with gentle organic pitch and roll wobble.
  - **Slow, Deep Resting Heartbeat**: ~48 slow BPM (~0.78 Hz) physiological "lub-dub" pulse with smooth surface expansion.
  - **Removed Blocky Graphics & Text Banner**:
    - Removed skyscraper box meshes, window point matrices, and traffic lines.
    - Removed 2D timecode text billboard overlay completely.
    - Retained clean wet reflective asphalt floor, soft circular sodium bokeh orbs, and ascending heart embers.
- [src/ui/scene-thumbnails.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/ui/scene-thumbnails.js):
  - Updated Scene 25 thumbnail to render the 3D rotating heart with overhead spotlight beam, slow pulse, specular ray glint, and clean background.
- [src/ui/scene-config-cog.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/ui/scene-config-cog.js):
  - Updated Section 1E description to reflect the 3D ray-shaded spotlight aesthetics.

## 3. Verification & Quality Assurance
- `node --check` across modified modules: PASSED.
- `npm run verify`: 53/53 QA domain checks PASSED.
- `npm run build`: Production bundle built cleanly with zero errors.
