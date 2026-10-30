# Active Task: Heart Swell Cycle & Rising Molecule-to-Heart Particles in Scene 25

## 1. User Goals
- Make the 3D heart grow from small to large over time and then shrink back down.
- Make the rising red particles start as molecules on the floor and slowly morph into heart shapes as they rise to the top of the screen and float off.

## 2. Completed Changes
- [src/vfx/another-chance.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/vfx/another-chance.js):
  - **Macro Heart Swell Cycle**:
    - The 3D heart smoothly grows from a delicate small scale ($0.48\times$) in the distance up to a grand, majestic size ($1.35\times$), and smoothly recedes back down over an 18-second sinusoidal cycle.
    - The resting physiological heartbeat pulse continues to subtly beat on top of the swelling scale.
    - Floor heart reflections, point light intensity ($2.0 \to 4.4$), and distance ($10 \to 18$ units) dynamically swell and breathe in tandem with the heart.
  - **Rising Morphing Particles (Floor Molecules $\to$ Hearts at Top)**:
    - 160 particles with custom `MorphParticleShader`.
    - Spawns at floor level ($Y = -2.75$).
    - From floor up to $Y = -1.2$: Rendered as glowing spherical red molecules with hot white/pink cores.
    - Between $Y = -1.2$ and $Y = 2.2$: Smoothly morphs from round molecules into defined glowing red hearts.
    - From $Y = 2.2$ up to off-screen ($Y > 6.2$): Completely transformed into crisp, miniature glowing hearts ascending gracefully off the top of the screen before cleanly respawning at the floor.
- [src/ui/scene-thumbnails.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/ui/scene-thumbnails.js):
  - Updated Scene 25 animated thumbnail to preview the small-to-large heart swell breathing cycle and rising particles morphing from floor molecules into hearts at the top.

## 3. Verification & Quality Assurance
- `node --check` across modified modules: PASSED.
- `npm run verify`: 53/53 QA domain checks PASSED.
- `npm run build`: Production bundle built cleanly in 1.09s with zero errors.
