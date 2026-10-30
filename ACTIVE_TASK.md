# Active Task: Roger Sanchez Tribute 3D Heart Prop & Calm Right-Side-Up Particles

## 1. User Goals
- **Smooth 3D Prop Heart**: Pure smooth, solid, opaque red fiberglass surface matching the Roger Sanchez "Another Chance" music video prop; zero inside graphics, zero seams, zero folds, and zero internal shadow creases.
- **Calm, Sparse, Right-Side-Up Particles**: Rising particles that start on the floor as red molecules with subtle orbital rings and morph into heart shapes as they ascend; strictly right-side up (lobes at top, tip at bottom), softened satin brightness (no neon blowout), sparse count (16 total), and kept away from the front of the 3D heart so the heart's surface remains 100% clean and unobstructed.
- **Organic Motion**: Gentle macro swell (small to large and back down over an 18s wave) and slow resting heartbeat pulse.

## 2. Root Cause Analysis & Architectural Fixes
1. **Internal Fold & Creases**:
   - The prior piecewise cleft condition caused a discontinuity at the equator ($y=0$), causing the upper hemisphere to pull down through the lower hemisphere and self-intersect.
   - **Fix**: Implemented a mathematically continuous $C^1$ deformation on a high-density `THREE.SphereGeometry(1.5, 128, 96)` where the cleft smoothly decays to zero at the equator ($upper^{1.4}$). Checked normal vectors ($0$ NaN, $0$ inward normals), eliminating any internal folds, seams, or shadow artifacts.
2. **Particles Appearing Inside the Heart**:
   - Particles floating directly in front of the 3D heart created the visual appearance of shapes/graphics inside the heart.
   - **Fix**: Added strict view-corridor clearance (`getParticleClearancePos` + real-time drift deflection) so all 16 particles rise exclusively along the left flank ($X \le -2.8$), right flank ($X \ge 2.8$), or background depth ($Z \le -2.5$). The front face of the 3D heart is 100% clean and unobstructed.
3. **Inverted Particle Orientation**:
   - WebGL point sprite coordinate mapping combined with Three.js canvas flip caused sprite UVs to sample inverted.
   - **Fix**: Configured `texture.flipY = false` on both `moleculeTex` and `heartTex`, directly aligning `gl_PointCoord` (0 at top, 1 at bottom) with canvas rows so heart lobes are strictly at the top and tip is at the bottom.
4. **Harsh Brightness & Particle Density**:
   - Additive neon blending and pale pink cores caused bloom blowout, and 30+ particles felt crowded.
   - **Fix**: Switched to `THREE.NormalBlending` with rich satin crimson gradients (`#e6243c`, `#d8152e`, `#8c0a18`) and $0.65$ alpha; reduced total particle count to 16 (only 3–5 gentle embers visible on screen at any time).

## 3. Modified Files
- [src/vfx/another-chance.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/vfx/another-chance.js)
- [src/ui/scene-thumbnails.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/ui/scene-thumbnails.js)

## 4. Verification & QA Status
- `node --check src/vfx/another-chance.js`: PASSED.
- `npm run verify`: 53/53 QA domain checks PASSED.
- `npm run build`: Production bundle compiled in 1.12s with zero errors.
