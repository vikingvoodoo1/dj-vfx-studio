# Active Task: Solid Smooth Sculptural Heart & High-Legibility Morphing Particles

## 1. User Goals
- Replicate the iconic smooth, solid sculptural red heart prop from the attached Roger Sanchez video still (remove all inside graphics, wires, internal lights, shockwave rings, and emissive pulsing).
- Make the rising particles clearly and unmistakably discernible: bold red molecules with orbital rings at the floor, visibly morphing into crisp glowing red hearts as they ascend toward and off the top of the screen.

## 2. Completed Changes
- [src/vfx/another-chance.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/vfx/another-chance.js):
  - **Solid, Smooth Sculptural 3D Heart**:
    - Removed all inside graphics: deleted `shockRingMesh` (shockwave ring slicing through heart), internal point/ambient lights, and emissive pulse updates.
    - Set `THREE.MeshStandardMaterial` with vibrant red (`#d2152b`), satin finish (`roughness: 0.36`, `metalness: 0.04`), and `THREE.FrontSide`.
    - Authentic external studio lighting matching the video still: overhead key `SpotLight` at `(3.2, 7.5, 4.0)` casting the iconic curved highlight on the left shoulder, balanced by a gentle front-left fill light and ambient hemisphere sky light.
  - **Clearly Discernible Morphing Particles**:
    - Scaled point size significantly up (`gl_PointSize = pSize * (520.0 / -mvPosition.z)`, ~45 to 65 screen pixels across).
    - Rendered in high-res 128x128:
      - **Floor Molecule**: Bright spherical red core with unmistakable atomic/valence orbital rings.
      - **Upper Heart**: Crisp, solid red cardioid heart with a bright core and glowing rim.
    - Clear morph height: 100% molecule below $Y = -0.6$, smooth morphing transition between $Y = -0.6$ and $1.8$, and 100% bold heart above $Y = 1.8$ floating off the top of the screen.
- [src/ui/scene-thumbnails.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/ui/scene-thumbnails.js):
  - Updated Scene 25 animated thumbnail to reflect the solid smooth heart prop and distinct orbital-ring molecules morphing into hearts near the top.

## 3. Verification & Quality Assurance
- `node --check` across modified modules: PASSED.
- `npm run verify`: 53/53 QA domain checks PASSED.
- `npm run build`: Production bundle compiled cleanly in 1.10s with zero errors.
