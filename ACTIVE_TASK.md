# Active Task: Scene 25 "Another Chance" & Track Anthems Category

## 1. User Goals
1. Make sure everything is checked in (prior commits cleanly committed).
2. Create new visual scene themed around Roger Sanchez - "Another Chance" (video: https://www.youtube.com/watch?v=rdlvPe959Ck):
   - Focus on the iconic beating red heart, velvet subsurface glow, view-dependent rim Fresnel, and dual-phase "lub-dub" systolic arterial pulse.
   - NYC night street aesthetic: wet asphalt rain reflections, sodium streetlight bokeh, skyline silhouettes with lit windows, subway steam vents, and ascending heart embers.
   - Full scene configuration in Scene Cog modal with color pickers, presets, pulse intensity slider, and atmosphere toggles.
3. Group Scene 20 (VHS Dreamlover) and Scene 25 (Another Chance) into a dedicated "🎵 Track Anthems" (`anthems`) category in the Visual FX Bank and bottom presets rack.
4. Maintain strict scene numerical order (01..25) across all scene cards and buttons.

## 2. Completed Changes
- [src/vfx/another-chance.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/vfx/another-chance.js):
  - Built modular 3D scene engine `createAnotherChanceScene` with parametric 3D heart geometry (`createHeartGeometry`), `HeartGlowShader`, `WetAsphaltShader`, Manhattan skyline silhouettes, sodium bokeh, subway steam vents, and ascending heart embers.
  - BPM-synced dual-phase "lub-dub" heartbeat curve with audio transient shockwave rings.
  - 2D timecode overlay canvas with Roger Sanchez track banner and dynamic DJ profile name.
- [src/scene-profiles.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/scene-profiles.js):
  - Moved Scene 20 to category `'anthems'` (`'Track Anthems'`).
  - Registered Scene 25 (id: 24, `'Another Chance'`, hotkey `'`, category `'anthems'`).
  - Added default `anotherChance` config block and profile factory handlers.
- [src/effects.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/effects.js):
  - Integrated `anotherChanceScene` into master VFX loop and exported reference.
- [src/main.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/main.js):
  - Updated `TOTAL_FX` to 25, mapped hotkey `'` to 24, registered `'Scene 25: Another Chance'` in `FX_NAMES`.
  - Added scene profile parameter application handler for Scene 25.
- [src/ui/scene-config-cog.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/ui/scene-config-cog.js):
  - Added Section 1E HTML, live event listeners, swatches, and reactive controls for Scene 25.
  - Extended speed initialization loop to all 25 scenes.
- [src/ui/scene-thumbnails.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/ui/scene-thumbnails.js):
  - Added animated 24 FPS 2D thumbnail for Scene 25 (beating red heart, asphalt rain ripple, skyline silhouettes, embers).
- [index.html](file:///Users/jarikuhanen/agy/dj-vfx-studio/index.html):
  - Added `🎵 ANTHEMS (2)` tab in `#fx-pane-cat-pills` and `.category-tabs`.
  - Re-categorized Scene 20 card and button to `anthems`.
  - Added Scene 25 card in `#fx-pane-grid` and button in `#fx-presets-row` in strict numerical order.
  - Updated scene counts: `ALL (25)`, `CYBER (6)`.
- [scripts/verify-studio-health.mjs](file:///Users/jarikuhanen/agy/dj-vfx-studio/scripts/verify-studio-health.mjs):
  - Added `src/vfx/another-chance.js` to health verification suite.

## 3. Verification & Quality Assurance
- `node --check` across all modules: PASSED.
- `npm run verify`: 53/53 QA domain checks PASSED.
- `npm run build`: Production bundle built cleanly with zero errors.
