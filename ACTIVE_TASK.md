# Active Task: Fix Glitching & Remove Light Ray in Scene 25 (Another Chance)

## 1. User Goals
- Eliminate glitching/flickering.
- Remove the volumetric light ray cone.
- Retain true 3D volumetric heart, spotlight shading, slow rotation, and slow deep heartbeat.

## 2. Root Cause Analysis of Glitching
1. **Volumetric Light Ray Cone**: The translucent additive cylinder intersected the postprocessing bloom pass and camera frustum, causing severe bloom blowout, fragment tearing, and flickering.
2. **Floor Clipping & Z-Fighting**: The heart was previously sized ~8.5 units and dipped more than 1 unit below the floor plane at $Y = -3.2$, causing co-planar Z-fighting across the lower half of the mesh.
3. **Double-Sided Face Fighting**: `THREE.DoubleSide` caused inverted backface normals to Z-fight with frontfaces.
4. **Degenerate Pole Indices**: Quad indexing at the poles produced degenerate zero-area triangles.

## 3. Completed Changes
- [src/vfx/another-chance.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/vfx/another-chance.js):
  - **Removed Volumetric Light Ray Cone**: Completely deleted `rayConeMesh` and `VolumetricRayShader`.
  - **Clean Sphere-Style Indexing**: Standardized cap indexing with zero degenerate triangles and zero NaN normals.
  - **Three.js `MeshPhysicalMaterial` PBR**:
    - High-gloss clearcoat ($0.85$) catching crisp specular highlights from the real overhead spotlight as the heart turns.
    - Deep crimson velvet sheen ($1.0$) and subtle emissive breathing.
    - `side: THREE.FrontSide` for clean, solid backface culling.
  - **Safe Clearance Above Floor**: Scaled heart to ~3.2 units wide by 2.9 units tall, positioned at $Y = 0.85$, with floor lowered to $Y = -2.8$. Provides >2.1 units of vertical clearance, completely eliminating floor intersection.
  - **Slow Majestic Rotation & Deep Pulse**: Continuous turntable rotation ($0.22$ rad/s) and calm, slow resting pulse (~45 BPM).
- [src/ui/scene-thumbnails.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/ui/scene-thumbnails.js):
  - Removed the light ray cone drawing from Scene 25 thumbnail to match the clean scene.

## 4. Verification & Quality Assurance
- `node --check` across modified modules: PASSED.
- `npm run verify`: 53/53 QA domain checks PASSED.
- `npm run build`: Production bundle built cleanly in 1.10s with zero errors.
