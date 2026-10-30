# Active Task: Roger Sanchez Tribute 3D Heart Prop & Calm Right-Side-Up Particles

## 1. User Goals
- **Perfect 3D Heart Shape**: True iconic heart geometry matching the Roger Sanchez "Another Chance" music video prop. It must feature two tall, bulbous rounded upper lobes, a deep clean V-cleft notch in the center, and sleek convex flanks tapering down to a graceful bottom point—not an indented sphere or apple shape.
- **Pure Solid Surface**: Completely smooth, solid, opaque red fiberglass surface with zero internal graphics, zero seams, zero folds, and zero shadow lines.
- **Calm, Sparse, Right-Side-Up Particles**: Rising particles that start on the floor as red molecules with subtle orbital rings and morph into heart shapes as they ascend; strictly right-side up (lobes at top, tip at bottom), softened satin brightness (no neon blowout), sparse count (16 total), and kept away from the front of the 3D heart so the heart's surface remains 100% clean and unobstructed.
- **Organic Motion**: Gentle macro swell (small to large and back down over an 18s wave) and slow resting heartbeat pulse.

## 2. Root Cause Analysis & Architectural Fixes
1. **Deformed Sphere vs. True Mathematical Heart Surface**:
   - Deforming a single sphere by depressing the top pole with an exponential cleft produces an apple-like indent with a single round dome, rather than the quintessential two tall, bulbous upper lobes and deep V-cleft of a true heart.
   - **Fix**: Rebuilt `createVolumetricHeartGeometry` using the true **Julia / Wolfram 3D Parametric Heart Surface**:
     $$X(u, v) = [15\sin(u) - 4\sin(3u)] \cdot \sin(v) \cdot \text{scale}$$
     $$Y(u, v) = [15\cos(u) - 5\cos(2u) - 2\cos(3u) - \cos(4u) + 3.25] \cdot \sin(v) \cdot \text{scale}$$
     $$Z(u, v) = 8.5\cos(v) \cdot \text{scale}$$
     This formulation generates the exact mathematical cardioid with two distinct towering lobes ($Y = 1.51$), a deep center cleft ($Y = 0.94$), and a tapered bottom tip ($Y = -1.45$), inflated into a 3D volumetric fiberglass prop.
2. **Pole Fan Triangulation & Normal Precision**:
   - Replaced degenerate quad poles with welded triangle fans at the front (+Z) and back (-Z) poles, guaranteeing $0$ NaN normals and exact unit normal vectors $(0, 0, \pm 1)$ at the apexes.
3. **View-Corridor Particle Clearance**:
   - Kept all 16 particles restricted strictly to the flanks ($|X| \ge 2.8$) and deep background ($Z \le -2.5$), ensuring no particles ever cross or occlude the front face of the 3D heart.

## 3. Modified Files
- [src/vfx/another-chance.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/vfx/another-chance.js)
- [src/ui/scene-thumbnails.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/ui/scene-thumbnails.js)

## 4. Verification & QA Status
- `node --check src/vfx/another-chance.js`: PASSED.
- `npm run verify`: 53/53 QA domain checks PASSED.
- `npm run build`: Production bundle compiled in 1.12s with zero errors.
