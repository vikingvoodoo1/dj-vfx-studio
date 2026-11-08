# Active Task: Fix DJ Logo Visibility & Auto-Resume on Video Playback Scene Transitions

## 1. User Goal
Fix bug where switching to the Video Playback scene (Scene 22 / Scene 23 Cyber Cinema) and switching back to a normal scene causes the DJ Logo to disappear and fail to reappear even when toggled.

## 2. Root Cause Analysis
1. **Destructive Media Reloading on Every Scene Switch (`applySceneProfile` in `src/main.js`)**:
   - `SceneProfileManager.getProfile(sceneIndex)` returns default profile containing `url: '/images/logo/jkmclaren_shock.mp4'`.
   - `applySceneProfile` blindly invoked `selectDjLogo(profile.djLogo.url)` on every scene switch, even for uncustomized scenes.
   - This tore down the active `<video>` element (`pause()`, `removeAttribute('src')`, `load()`, `logoVideoElement = null`), re-allocated a new `<video>`, and triggered autoplay rejection during background/scene GPU changes.
   - If the user had loaded a custom DJ logo (PNG/MP4), it was wiped out on switch.
2. **Missing Video Resumption on Visibility Toggle (`vfx.setLogoVisible` vs `vfx.playLogoVideo`)**:
   - When the user toggles the DJ Logo ON via `btnToggleDjLogoTop`, `logoBadge`, or hotkey `L`, `updateLogoVisibility(active)` only called `vfx.setLogoVisible(isLogoActive)`.
   - `vfx.setLogoVisible` only updated visibility and transition state, never calling `playLogoVideo()` or `video.play()`.
   - When the video is paused, luminance is 0, and `HighClarityLogoShader` discards 100% of fragments, making the logo completely invisible.
3. **Missing Auto-Recovery in Animation Loop (`src/effects.js`)**:
   - If `logoVideoElement` was paused during a scene change, `animate()` never resumed it, leaving it stuck at paused frame 0.
4. **CORS & `encodeURI` Issues in `loadLogoMedia`**:
   - Calling `encodeURI` on `data:` or `blob:` URLs corrupted URLs; setting `crossOrigin = 'anonymous'` on local/blob/data URLs can cause CORS taint/load failures.
5. **Background Decoder Resource Leaks (`switchFX` in `src/effects.js`)**:
   - Leaving Scene 22 paused `directVideoOverlay`, but left `videoChannelA` and `videoChannelB` playing in the background.
6. **Top Bar Video Scene Toggle (`btn-toggle-video-scene-top`)**:
   - Missing click listener to toggle Cyber Cinema Video scene on and off cleanly.

## 3. Planned Changes
- `src/effects.js`:
  - `loadLogoMedia`: Fix CORS and `encodeURI` for local/data/blob sources.
  - `loadStationLogoMedia`: Fix CORS and `encodeURI` for local/data/blob sources.
  - `setLogoVisible`: Call `playLogoVideo()` when making logo visible.
  - `setStationLogoVisible`: Call `playStationLogoVideo()` when making station logo visible.
  - `switchFX`: Explicitly invoke `playLogoVideo()` and `playStationLogoVideo()` if visible; pause `videoChannelA` and `videoChannelB` when `index !== 22`.
  - `animate`: Add paused-state recovery (`play().catch()`) and texture `needsUpdate` guard for `logoVideoElement` and `stationLogoVideoElement`.
- `src/main.js`:
  - `applySceneProfile`: Guard DJ and Station logo reloads: only call `selectDjLogo` if customized and changed, or if initial URL is missing.
  - `updateLogoVisibility` & `updateStationLogoVisibility`: Auto-call `playLogoVideo()` / `playStationLogoVideo()`.
  - Wire `btnToggleVideoSceneTop` click listener to toggle Scene 22 and restore previous scene.

## 4. Verification
- `node --check src/effects.js` & `node --check src/main.js`
- `npm run verify` (all 5 QA domains / 53 checks)
- `npm run build`
