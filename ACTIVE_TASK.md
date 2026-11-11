# Active Task: Default DJ Logo, Reduce Spin Speed, Default Lighting Off, and Quick Scene Logo Controls

## 1. User Goal
- Make DJ logo default on every scene and video scene.
- Default any logo (DJ/station/flyer) spin speed right down (too fast -> 0.2x).
- VFX startup: always default Hue/DMX lighting OFF, but allow manual toggle.
- On scenes (including video), make it much easier to find and adjust logos.
- Reflect all changes in relevant UI button/slider states and scene profile config statuses.

## 2. Planned Changes
1. `src/scene-profiles.js`:
   - `DEFAULT_SCENE_PROFILE.djLogo.spinSpeed`: 1.0 -> 0.2
   - `DEFAULT_SCENE_PROFILE.stationLogo.spinSpeed`: 1.0 -> 0.2
   - `DEFAULT_SCENE_PROFILE.flyer.spinSpeed`: 1.0 -> 0.2
   - `DEFAULT_SCENE_PROFILE.lighting.hueSync`: true -> false
   - Ensure all scene presets (including video scene 22) default `djLogo.enabled: true`
2. `server/hue-config.json` & `server/hue-service.js`:
   - Default `enabled`: false
3. `index.html`:
   - Sliders `#slider-logo-spin-speed`, `#slider-station-spin-speed`, `#slider-flyer-spin-speed` initial value: 0.2, text: 0.2x.
4. `src/effects.js`:
   - Initial `logoSpinSpeed`, `stationLogoSpinSpeed`, `flyerSpinSpeed` = 0.2.
5. `src/main.js`:
   - Ensure `applySceneProfile` maintains `djLogo.enabled` fallback to true.
   - Hue & DMX startup logic: default to disabled/off on boot without auto-activating.
6. `src/ui/scene-config-cog.js` & `src/ui/video-config-cog.js`:
   - Add interactive Logo & Branding Quick Adjust Card:
     - DJ Logo toggle
     - Spin mode & spin speed (0.2x)
     - Scale slider
     - Position pills
     - Jump-to-Branding studio button
7. Verification:
   - `node --check`
   - `npm run verify`
   - `npm run build`
