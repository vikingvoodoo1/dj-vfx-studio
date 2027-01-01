# Project Policy: Context Efficiency, Codebase Map & Compaction Recovery

## 1. Modular Codebase Map & Anti-Monolithic Standard
This repository uses modular ES imports bundled by Vite. To prevent files from growing back into monoliths:
- **Styles (`src/styles/main.css`)**: All CSS lives in [src/styles/main.css](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/styles/main.css). Never add `<style>` blocks back into [index.html](file:///Users/jarikuhanen/agy/dj-vfx-studio/index.html).
- **VFX Shaders & Textures (`src/vfx/`)**:
  - [src/vfx/shaders.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/vfx/shaders.js): All custom GLSL shader definitions.
  - [src/vfx/textures-club.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/vfx/textures-club.js): Club/disco PBR maps, star/flare/beam textures, and PMREM environment maps.
  - [src/vfx/textures-haunted.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/vfx/textures-haunted.js): Haunted Manor (FX 21) & Matrix 2D canvas textures and window animator.
  - [src/vfx/deck-hud-renderer.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/vfx/deck-hud-renderer.js): 2D Canvas DJ Deck HUD renderer (`renderDJDeckHUD`) and Edison bulb flicker helpers.
  - [src/effects.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/effects.js): `createVFXScene(container)` scene graph builder and master animation loop.
- **UI & Services (`src/ui/`, `src/services/`)**:
  - [src/services/media-db.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/services/media-db.js): `MediaDB` IndexedDB storage manager.
  - [src/ui/particle-eq-2d.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/ui/particle-eq-2d.js): 2D Canvas Particle Spectrum EQ renderer.
  - [src/ui/scene-thumbnails.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/ui/scene-thumbnails.js): Live 24 FPS animated scene card thumbnails (`initSceneCardThumbnails`).
- **Zero Monolith Growth Rule**: Never add new shaders, texture generators, modals, or standalone UI controllers inline inside `src/effects.js` or `src/main.js`. Place new shaders/textures/scenes in `src/vfx/` and new UI/service modules in `src/ui/` or `src/services/`.
- **Mandatory 60 FPS VFX Scene Playbook**: **BEFORE** creating, expanding, or optimizing any VFX scene in `src/vfx/` or `src/effects.js`, ALWAYS read [.agents/skills/vfx-scene-performance/SKILL.md](file:///Users/jarikuhanen/agy/dj-vfx-studio/.agents/skills/vfx-scene-performance/SKILL.md) first, and verify afterward with `npm run verify:perf` and `npm run bench:scene -- <fxIndex>`.
- **Tight File Reads**: Never call `view_file` with >120 lines on `src/effects.js` or `src/main.js`. Always run `grep_search` first to locate exact line numbers.

## 2. Anchor State Tracking (`ACTIVE_TASK.md`)
For any non-trivial feature or bugfix, maintain [ACTIVE_TASK.md](file:///Users/jarikuhanen/agy/dj-vfx-studio/ACTIVE_TASK.md) in the project root with:
- **Active Goal**: The exact user request currently being solved.
- **Modified Files & Functions**: What has already been edited in the working tree.
- **Next Verification / Implementation Step**: What remains to be done.

## 3. Compaction Recovery Protocol
When resuming from an automatic context compaction (`# Resuming from a compaction`):
1. **Read-Only State Reconstruction First:**
   - Read `ACTIVE_TASK.md` (if present) and run `git status -s` and `git diff --stat` to inspect live changes on disk.
   - Check `git diff` on the specific lines being worked on so you NEVER overwrite or revert working code written right before compaction.
2. **Mid-Task vs. Idle Compaction:**
   - **If compaction happened MID-TASK** (while actively solving the user's latest prompt): after checking `ACTIVE_TASK.md` and `git diff`, seamlessly finish the active fix and verification without stopping to make the user repeat their prompt.
   - **If compaction happened while IDLE or when the task status is ambiguous**: report the state from `git status` / `ACTIVE_TASK.md` in 2-3 lines and ask the user to confirm the next step before modifying files.
3. **Ignore Historical Summary Items:**
   - Compaction summaries list all past user prompts (`1, 2, ... N`). Treat `1..N-1` as completed history. Never re-run or re-apply earlier tasks unless explicitly asked.

## 4. QA Subagents & Automated Post-Change Health Check (`npm run verify`)
After any UI, CSS, shader, or bridge modification, ALWAYS run:
```bash
npm run verify
```
which executes [scripts/verify-studio-health.mjs](file:///Users/jarikuhanen/agy/dj-vfx-studio/scripts/verify-studio-health.mjs) across all 5 QA domains, and delegate deep multi-file audits to the 5 specialized subagents (documented in [.agents/skills/studio-qa-subagents/SKILL.md](file:///Users/jarikuhanen/agy/dj-vfx-studio/.agents/skills/studio-qa-subagents/SKILL.md)):
1. **`perf-watchdog`**: WebGL 60 FPS frame budget, WebAudio `drainNode` (`0.000001` gain) memory guard, Hue/WebSocket throttling, and RAF DOM diffing.
2. **`ui-wiring-verifier`**: Console tabs (`data-tab`), sub-tabs (`data-setuptab`), all 3 configuration cog buttons (`.fx-card-cog-btn`, `.video-card-cog-btn`, `#btn-active-scene-cog`), and `getCurrentConsoleSnapshot` variable integrity.
3. **`ui-visual-critic`**: `#hud` width (`568px`), 9-column Denon Tracklist grid alignment (`▲ | Art | Preview | Key | BPM | Length | Title | Artist | Album`), and anti-twitch CSS rules.
4. **`stagelinq-telemetry-auditor`**: Hellfire Waveforms center-screen offline overlay (`#hellfire-decks-offline-overlay` + 3D HUD canvas), deck handovers, and `SessionTracker` metadata enrichment.
5. **`release-preflight`**: `node --check` across all 19 modules, `npm run build`, and Electron/Launcher packaging integrity.

## 5. Ecosystem Specialized Guardians & Post-Build Agents
Run after every build and prior to release check-ins:
6. **`native-sync-auditor`** (`npm run verify:native`): Audits feature parity across macOS Swift (`mac-launcher/LauncherApp.swift`), Windows C# (`win-launcher/LauncherApp.cs`), and Electron (`electron/launcher-manager.cjs`). Verifies all 8 startup presets, port references (:5173, :8080), Flight Deck tabs, and binary bundles.
7. **`doc-guardian`** (`npm run verify:docs`): Audits and synchronizes all documentation (`README.md`, `FEATURES.md`, `LAUNCHER_AND_MODES_GUIDE.md`, `ACTIVE_TASK.md`, `WEBSITE-HISTORY.md`), checking version parity (`v2.3.0`), port directories, and link integrity.
8. **`git-checkin-guardian`** (`npm run verify:git` / `node scripts/git-checkin.mjs`): Inspects working trees across `dj-vfx-studio` and `jkmclaren-dj-website`, warns of uncommitted/untracked files, checks upstream tracking sync, and provides automated semantic commits and pushes.
9. **`security-vulnerability-auditor`** (`npm run security:audit`): Scans `https://jkmclaren.com` and ecosystem repositories for dependency CVEs, secret/token leaks, OWASP web security headers (CSP, HSTS), and SSL/TLS certificate health, emailing advisory reports directly to `jari@kuhanen.co.uk`.
10. **`console-pad-sync-auditor`** (`npm run verify:console-pad`): Audits 100% category name, count, scene membership, and thumbnail parity across the Web Console VFX Scene Area (`index.html` `#fx-pane-grid` / `#fx-pane-cat-pills` as single source of truth), Bottom FX Rack, Scene Config Matrix, `src/main.js`, `src/scene-profiles.js`, `src/ui/scene-thumbnails.js`, `server/pad-deck-routes.js`, and `server/pad-deck-thumbnails.js` (auto-refreshing stale/missing Pad Deck SVG thumbnails).
11. **`scene-perf-auditor`** (`npm run verify:perf` + `npm run bench:scene -- <fxIndex>`): Audits all modular VFX scenes (`src/vfx/*.js`), dynamic `render*` Canvas2D animators, and `src/effects.js` against 60 FPS WebGL performance guardrails: zero per-frame GC allocations in `update()`, dynamic `CanvasTexture` size/throttling + `generateMipmaps = false`, fragment shader ALU hygiene (no `exp(-pow(...))` or 3+ `vnoise()` calls), Canvas2D gradient/clip/shadowBlur budgets, draw-call batching (no loops creating >24 unbatched meshes), GPU vertex-shader particle animation, light/shadow budgets, `devicePixelRatio` capping, and live 2560×1440 Retina Metal GPU FPS verification.
12. **`mac-hygiene-guardian`** (`npm run hygiene:check` / `npm run hygiene:purge` / `npm run hygiene:schedule`): Audits and safely purges recurring macOS & DJ VFX Studio temp bloat (`djvfx-bench-*`/`djdiag-*` temp profiles, inactive Chrome `code_sign_clone` pileups, >7-day orphaned Audacity crash sessions, Apple Podcasts audio cache >500 MiB, oversized auto-regenerating dev caches, and user Xcode/CoreSimulator cache creep) without touching user files or open sessions; runs automatically daily at 11:00 AM via `~/Library/LaunchAgents/com.djvfx.mac-hygiene.plist` and alerts via macOS notification if free space drops below 35 GiB or >500 MiB is reclaimed.

## 6. Mandatory Auto-Commit & Push to GitHub
- **Always Commit & Push After Every Verified Change:** After completing any code, UI, native launcher, or documentation change and passing verification (`npm run verify` / `npm run build`, checking `git status -s` to ensure no secrets or local configs are staged), ALWAYS commit with a clear semantic message and push to GitHub (`origin/main`) automatically, then confirm clean sync with `npm run verify:git`.
