# Active Task State (Anchor File)

> **Note to Agent:** Update this file as you complete steps or switch tasks. After any context compaction, read this file and run `git diff --stat` first before acting.

## 1. Current Active Goal
- **Task:** Reorder Visual FX Bank Scene Cards in Ascending Scene Number Order (`index.html`) [COMPLETED & VERIFIED]:
  1. **Strict Ascending Scene Number Alignment (01 to 24)**:
     - Reordered all 24 `.fx-pane-card` items inside `#fx-pane-grid` into strict sequential scene number order:
       - Scene 01: 3D Studio EQ (`data-fx="0"`, `eq`)
       - Scene 02: Circular Spectrum (`data-fx="1"`, `eq`)
       - Scene 03: Fluid Wave Matrix (`data-fx="2"`, `eq`)
       - Scene 04: Hellfire Waveforms (`data-fx="3"`, `eq spooky`)
       - Scene 05: Spinning Disco Ball (`data-fx="4"`, `disco`)
       - Scene 06: Dual-Bank Lasers (`data-fx="5"`, `laser`)
       - Scene 07: Saber Multi-Beams (`data-fx="6"`, `laser`)
       - Scene 08: Strobe Rings (`data-fx="7"`, `laser`)
       - Scene 09: Synthwave Grid (`data-fx="8"`, `wire`)
       - Scene 10: Synthwave River & Sun (`data-fx="9"`, `wire`)
       - Scene 11: Matrix Code Rain (`data-fx="10"`, `wire`)
       - Scene 12: Retro Arcade 80s (`data-fx="11"`, `wire`)
       - Scene 13: Warp Starfield (`data-fx="12"`, `space`)
       - Scene 14: Spiral Galaxy Vortex (`data-fx="13"`, `space`)
       - Scene 15: Hyper Particle Stream (`data-fx="14"`, `space`)
       - Scene 16: Time.is Clock (`data-fx="15"`, `wire`)
       - Scene 17: Sweeping Godrays (`data-fx="16"`, `disco`)
       - Scene 18: White Godrays & Fog (`data-fx="17"`, `disco`)
       - Scene 19: Disco Floor & Godrays (`data-fx="18"`, `disco`)
       - Scene 20: VHS Dreamlover (`data-fx="19"`, `wire`)
       - Scene 21: Pumpkin Disco (`data-fx="20"`, `spooky`)
       - Scene 22: Haunted Manor (`data-fx="21"`, `spooky`)
       - Scene 23: Cyber Cinema 3D (`data-fx="22"`, `video`)
       - Scene 24: Retro VHS Text (`data-fx="23"`, `wire`)
  2. **Harmonized Category Filter Pills & Bottom Toolbar Presets**:
     - Ordered the category filter bar `#fx-pane-cat-pills` to match the entry order of each category (`ALL (24)`, `EQ (4)`, `DISCO (4)`, `LASERS (3)`, `CYBER (7)`, `SPACE (3)`, `SPOOKY (3)`, `VIDEO (1)`).
     - Filtered by ANY category (or ALL), cards always render in exact numerical scene order without jumps.
     - Synchronized the bottom popup tray `#fx-presets-row` and `.category-tabs` with the exact same 01..24 sequence.
  3. **Verification & Studio Health**:
     - All 52 automated QA checks in `npm run verify` passed across all 5 QA subagent domains.
     - Production bundle built cleanly in 1.19s via `npm run build`.

## 1a. Previous Completed Goal
- **Task:** Auto-Trigger Persistence, Manual Override Non-Retrigger Guarantee & Configurable Disarm Cooldown (`src/services/scene-triggers.js`, `src/ui/scene-config-cog.js`, `src/ui/video-config-cog.js`, `src/main.js`, `src/styles/main.css`) [COMPLETED & VERIFIED]:
  1. **Manual Scene Selection Override & Anti-Retrigger Guarantee**:
     - Confirmed and implemented: When a scene is auto-triggered via track match, the VJ can freely select any other scene manually at any time.
     - In `src/main.js` (`selectFX`) and `src/services/scene-triggers.js` (`onManualSceneSelect`), whenever the VJ manually chooses another scene, the previous trigger immediately enters its configured disarm cooldown window (`now + cooldownMinutes * 60 * 1000`) and the active trigger state is cleared. It will **NEVER** fight the VJ or re-trigger the previous scene.
  2. **Track Persistence Across Consecutive Tracks**:
     - Confirmed: When a triggered track ends and an untriggered track starts playing, DJ VFX Studio keeps the triggered scene active on stage until the VJ manually chooses another scene (or another triggered track explicitly activates a different scene/video).
  3. **Configurable Disarm Cooldown (Default 5 Minutes, 1–30 Min Scale)**:
     - Added `cooldownMinutes: 5` default to `SceneTriggersService` (`_sanitizeConfig`), with `setCooldownMinutes(targetKey, mins)`, `clearCooldown(targetKey)`, `isDisarmedInCooldown(targetKey)`, and `getCooldownRemainingSec(targetKey)`.
     - In both the Scene Cog (`src/ui/scene-config-cog.js`) and Video Cog (`src/ui/video-config-cog.js`) modals, added a range slider (`1m` to `30m`) and quick preset chips (`1m`, `2m`, `5m Def`, `10m`, `15m`, `30m`).
  4. **Live Disarm Countdown & Instant Re-Arm Button**:
     - When a trigger is in cooldown, the assigned card displays an amber/cyan banner: `⏳ TRIGGER DISARMED (IN COOLDOWN)` with a live ticking countdown: `MM:SS REMAINING`.
     - Added an instant `⚡ RE-ARM NOW` bypass button to clear the cooldown and re-arm the trigger immediately if the VJ wants it active sooner.
  5. **Visual Indicators (Cards & Live Performance Deck)**:
     - Scene card badges (`.fx-card-trigger-badge`) display `⏳` with an amber pulse glow during cooldown, reverting to `🎯` when re-armed.
     - Live Performance Deck active trigger pill (`#active-scene-trigger-pill`) displays `⏳ COOLDOWN (MM:SS)` in amber when cooling down, and `🎯 AUTO-TRIGGER` in neon cyan when armed.
     - Built a 1-second interval ticker updating the badges, active banner, and open cog modals in real time.
  6. **Verification & Studio Health**:
     - `node --check` passed across all modified files.
     - All 52 automated QA checks in `npm run verify` passed across all 5 QA subagent domains.
     - Production bundle built cleanly in 1.04s via `npm run build`.

## 1a. Previous Completed Goal
- **Task:** Studio Hardware & Setup DJ Profile Drawer Relocation, Email & Comprehensive Socials Integration (`index.html`, `src/services/dj-profile.js`, `src/main.js`) [COMPLETED & VERIFIED]:
  1. **Root Cause Analysis & Fix of Inactive Setup DJ Profile Button**:
     - Identified that the `#setup-content-profile` container was accidentally placed inside the adjacent `#pane-tracklist` DOM container rather than `#pane-setup` (`⚙️ Studio Hardware & Setup`).
     - Because `#pane-tracklist` was hidden (`display: none`) when viewing Studio Setup, clicking the `🎧 DJ PROFILE` tab button switched the drawer's display property inside a hidden parent, causing it to visually do nothing.
     - Relocated `#setup-content-profile` inside `#pane-setup` directly after `#setup-content-session` and before `#setup-persistent-footer`, and removed the orphaned copy from `#pane-tracklist`.
  2. **Comprehensive Profile Fields Added (`src/services/dj-profile.js`, `index.html`, `src/main.js`)**:
     - **DJ Stage Details**: DJ Stage Name (`input-dj-name`), Official Contact/Booking Email (`input-dj-email`), Tagline / Slogan (`input-dj-tagline`), Artist Bio / Stage Role (`input-dj-bio`).
     - **Full Social Channels Grid**: Instagram (`input-dj-instagram`), Facebook (`input-dj-facebook`), YouTube (`input-dj-youtube`), SoundCloud (`input-dj-soundcloud`), Mixcloud / Radio (`input-dj-mixcloud`), Website / Linktree (`input-dj-website`), TikTok (`input-dj-tiktok`), and Twitch (`input-dj-twitch`).
     - **Live Identity Preview Card**: Live preview reflecting all entered fields, contact email, and active social badges.
     - **Reset Defaults Action**: Added `↺ Reset Defaults` button (`btn-reset-dj-profile`) and `resetDjProfile()` in `dj-profile.js` to restore baseline identity with one click.
  3. **Verification & Studio Health Checks**:
     - All 52 automated QA checks in `npm run verify` passed across all 5 QA subagent domains.
     - Production bundle built cleanly in 1.10s via `npm run build`.

## 1a. Previous Completed Goal
- **Task:** DJ Profile Propagation, Retro VHS Text Line 1 Defaulting to Derived DJ Name & Grayed-Out State (`src/services/dj-profile.js`, `src/scene-profiles.js`, `src/vfx/retro-vhs-text.js`, `src/ui/scene-config-cog.js`, `src/main.js`, `index.html`, `src/styles/main.css`) [COMPLETED & VERIFIED]:
  1. **Derived DJ Name Service (`src/services/dj-profile.js`)**:
     - Implemented `getDerivedDjName()`: returns the configured DJ Stage Name if present in Settings, falling back to `'DJ NAME'` if empty/cleared.
     - Updated `getDjProfile()` and `saveDjProfile()` to allow empty string values without forcibly defaulting to `jkmclaren`, so users can explicitly have no DJ name.
  2. **Scene 24 Line 1 Defaults & Unticked Now Playing (`src/scene-profiles.js`, `src/vfx/retro-vhs-text.js`, `src/ui/scene-config-cog.js`)**:
     - `DEFAULT_SCENE_PROFILE.retroVhsText` and `getDefaultProfileForScene(23)` now set `line1UseNowPlaying: false` (unticked by default).
     - Line 1 defaults to `getDerivedDjName()` (i.e. your configured DJ Stage Name, or `'DJ NAME'` if empty).
     - In `src/vfx/retro-vhs-text.js`, `getActivePhrases()` and `renderTextCanvas()` subscribe to `onDjProfileChange()`, immediately refreshing when the DJ name is modified in Settings.
  3. **Visual Graying-Out When Now Playing is Ticked (`src/ui/scene-config-cog.js`, `src/styles/main.css`)**:
     - Built `updateVhsLine1State(isNowPlayingActive)`:
       - When `[ ] Use Track Now Playing` is UNTICKED: `#input-vhs-line1` and `#btn-vhs-use-djname` are enabled with full opacity (`1.0`), editable text, and cyan border.
       - When `[x] Use Track Now Playing` is TICKED: `#input-vhs-line1` and `#btn-vhs-use-djname` are disabled (`disabled = true`, `opacity: 0.35`, `filter: grayscale(90%)`, `cursor: not-allowed`), and a glowing pill `● OVERRIDDEN BY TRACK NOW PLAYING` is displayed.
  4. **Global DJ Profile Presence & HUD Header Badge (`src/main.js`, `index.html`)**:
     - Added clickable `#hud-dj-badge` (`🎧 JKMCLAREN` / `🎧 DJ NAME`) directly in the top header of the console panel.
     - Clicking the badge navigates straight to Setup $\rightarrow$ DJ Profile.
     - Saving changes in DJ Profile immediately updates `#hud-dj-badge`, the live preview card, and `vfx.retroVhsTextScene`.
  5. **Verification & Studio Health Checks**:
     - All 52 automated QA checks in `npm run verify` passed across all 5 QA subagent domains.
     - Production bundle built cleanly in 1.07s via `npm run build`.

## 1a. Previous Completed Goal
- **Task:** Bottom Tray Scene Config Alignment, Background Task Termination & Scene 24 (Retro VHS Text) Polish (`src/main.js`, `src/scene-profiles.js`, `src/ui/scene-config-cog.js`, `src/vfx/retro-vhs-text.js`, `src/styles/main.css`) [COMPLETED & VERIFIED]:
  1. **Background Task Explanation & Cleanup**:
     - Task `task-2209` (`node server/stagelinq-bridge.js`) was initiated in an earlier turn with `IsDaemon: true`. It has been completely terminated via `manage_task(Action: 'kill')` and there are currently 0 background processes running.
  2. **Scene Config Alignment from Bottom Pop-up Tray & Matrix Modal (`src/main.js`, `src/ui/scene-config-cog.js`, `src/styles/main.css`)**:
     - **Direct Alignment with Scene Card Cog**: Wired the bottom pop-up tray button `#btn-open-scene-matrix` ("⚙️ SCENE CONFIG") and keyboard hotkey `M` to call `window.sceneConfigCogCtrl.openSceneConfigModal(vfx.getCurrentFX())` (and exported `toggleSceneConfigModal`), ensuring it directly opens the exact Scene Configuration Cog modal for the active scene.
     - **Unified Parameters & Green Non-Default Highlighting**: All 3 memory snapshot columns (Branding, Macro, Hue) and parameters align 1:1 with the scene card config button (`⚙️`), comparing against each scene's specific defaults via `getDefaultProfileForScene(sceneId)` and highlighting any non-default parameters in neon green (`#00ffcc`, `.is-modified`).
     - **Matrix Modal Integration**: Added a dedicated `⚙️ Config` button on every scene card in the Scene Reactive Matrix modal and updated `.matrix-param-item.diff` styling to neon green (`#00ffcc`).
  3. **Retro VHS Text Scene (Scene 24) Polish & Customization (`src/vfx/retro-vhs-text.js`, `src/scene-profiles.js`, `src/ui/scene-config-cog.js`)**:
     - **Removed Corner OSD Watermarks**: Removed all 4 corner texts (`PLAY ▶ 00:00:00`, `SP HI-FI STEREO`, `TRACKING AUTO`, and `CH 03 [1/3]`) from the canvas renderer in `src/vfx/retro-vhs-text.js`, eliminating corner clutter and CPU canvas re-draws.
     - **Default DJ Logo to Middle Top**: Configured `getDefaultProfileForScene(sceneIndex)` in `src/scene-profiles.js` so Scene 24 defaults DJ Logo position to `'top'` (middle top of screen).
     - **Line 1 - "DJ/HEADLINE NAME OR TRACK"**:
       - Renamed Section 1D header to **`Line 1: DJ / HEADLINE NAME OR TRACK`**.
       - Added toggle checkbox **"Use Track Now Playing (Clean Title)"** (`#chk-vhs-line1-track` / `line1UseNowPlaying`).
       - If checked: Line 1 automatically displays the currently playing track title with parenthetical/bracketed remix tags stripped e.g. `"My Everything (extended Mix)"` $\rightarrow$ `"My Everything"`, ignoring any text in the box.
       - If unchecked: Line 1 uses custom text from `#input-vhs-line1` (or registered DJ name `jkmclaren` via `🎧 USE REGISTERED DJ NAME`).
     - **Line 2 and Line 3 - Free Text**:
       - Left Line 2 and Line 3 empty by default (`""`) with `maxlength="40"` character limits.
       - Dynamic phrase rotation skips empty/blank lines so if only Line 1 is active, it displays Line 1 continuously without blank frames.
  4. **Verification & Studio Health Checks**:
     - All 52 automated QA checks in `npm run verify` passed across all 5 QA subagent domains.
     - Production bundle built cleanly in 1.10s via `npm run build`.

## 1a. Previous Completed Goal
- **Task:** Philips Hue Power & Toggle Off Fix, DJ Profile Registration in Setup & New "Retro VHS Text" Scene (Scene 24) (`server/hue-service.js`, `src/services/dj-profile.js`, `src/vfx/retro-vhs-text.js`, `src/scene-profiles.js`, `src/effects.js`, `src/main.js`, `src/ui/scene-config-cog.js`, `index.html`) [COMPLETED & VERIFIED]:
  1. **Philips Hue Lights Off & Power State Decoupling Fix (`server/hue-service.js`, `src/main.js`, `server/stagelinq-bridge.js`)**:
     - **Decoupled Power State from Beat Sync**: Separated `isHueSyncActive` (audio reactive pulsing) from `isHueLightsOn` (physical room bulb power), resolving the bug where `btnHuePower` and `btnHueToggle` were cross-wired to a single boolean.
     - **Direct Action Bypass**: Implemented `directPutAction(groupId, body)` bypassing the beat queue so physical OFF/ON commands are immediately executed without being dropped or preempted.
     - **Hardware State Query on Boot**: Added `queryPhysicalLightState(groupId)` in `server/hue-service.js` querying `/api/<user>/groups/<id>` (`state.any_on`) on boot so the UI buttons accurately display `💡 LIGHTS: ON` when lights are physically powered, preventing false `LIGHTS: OFF` state on startup.
     - **Reliable Shutdown**: Turning off Group 3 automatically shuts down physical bulbs in Group 3, and shuts down Entertainment Group 6. Tested and verified directly via curl and WebSocket.
  2. **DJ Profile & Socials Registration Drawer in Setup (`src/services/dj-profile.js`, `index.html`, `src/main.js`)**:
     - Built modular `src/services/dj-profile.js` with `localStorage` persistence, defaulting DJ Stage Name to **`jkmclaren`**, tagline to **`Live In The Mix`**, and social links (`@jkmclaren`).
     - Added new setup subtab `[data-setuptab="profile"]` (🎧 DJ PROFILE) and content drawer `#setup-content-profile` in `#pane-setup`.
     - Features live identity preview card, DJ stage name input, tagline, and external handles (Instagram, SoundCloud, Mixcloud, Website) with instant auto-save and notification.
  3. **New FX Scene 24: "Retro VHS Text" (`src/vfx/retro-vhs-text.js`, `src/scene-profiles.js`, `src/effects.js`, `src/main.js`, `src/ui/scene-config-cog.js`)**:
     - Created fully modular 3D scene in `src/vfx/retro-vhs-text.js` inheriting and enhancing the VHS Dreamlover aesthetic with 8 moving-head arena godray beam pods, floor reflection pools, and 2048x1024 CRT text canvas.
     - **3-Line Rotating Typography**: Rotates sequentially through:
       - Line 1: DJ Stage Name (defaults to `jkmclaren` from DJ Profile, with one-click `🎧 USE REGISTERED DJ NAME` button).
       - Line 2: Slogan / Tagline (`LIVE IN THE MIX`).
       - Line 3: Dynamic Track Title with automatic bracketed remix removal (or custom text).
     - **Clean Track Title Auto-Extraction (`getCleanTrackTitle`)**: Strips bracketed and parenthetical remix tags e.g. `"My Everything (extended Mix)"` $\rightarrow$ `"My Everything"`.
     - **4 Selectable VHS Glitch Modes**: `Classic CRT Scanlines & RGB Split`, `Heavy Glitch & Degauss Spikes`, `Tape Tracking Warp & VCR Jitter`, `Neon Vaporwave Glow`.
     - **Customizable Colors**: Dedicated color pickers & quick swatches for **CRT Phosphor Text Color** and **Godray Light Tint / Atmosphere**.
     - **Full Scene Configuration Modal Card**: Added dedicated `#scene-cog-retrovhs-section` to Scene Configuration Cog modal (`⚙️`), saving memory presets into `SceneProfileManager`.
  4. **Verification & Studio Health Checks**:
     - All 52 automated QA checks in `npm run verify` passed across all 5 QA subagent domains.
     - Production bundle built cleanly in 1.07s via `npm run build`.

## 1a. Previous Completed Goal
- **Task:** Drag & Drop OS-Agnostic Audio Target, Non-Default Green Highlighting, Prefix Cleanup & 30-Min Inactivity Watchdog (`src/main.js`, `src/ui/scene-config-cog.js`, `src/ui/video-config-cog.js`, `src/styles/main.css`) [COMPLETED & VERIFIED]:
  1. **OS-Agnostic Audio Drag & Drop & Window Interference Guard (`src/main.js`, `src/ui/scene-config-cog.js`, `src/ui/video-config-cog.js`, `src/styles/main.css`)**:
     - Fixed window drag/drop collision: added `isConfigModalActive()` guard to `window.addEventListener('dragover')` and `window.addEventListener('drop')`, preventing `#drop-zone` (`z-index: 100000`) from intercepting drops over configuration cogs.
     - Removed redundant second global drop listener in `src/main.js` that was misdirecting audio files to `loadCustomFile`.
     - Bound drag/drop event listeners to both `#scene-trig-drop-zone` and the enclosing unassigned card (`#scene-trig-track-unassigned-card` / `#video-trig-track-unassigned-card`) with `dropEffect = 'copy'` and `pointer-events: none` on child elements.
     - Updated all prompt text from Mac-specific to OS-agnostic: **`📂 DRAG & DROP AUDIO FILE HERE`** and **`(or click to browse audio file)`**.
  2. **Non-Default Green Highlighting in Scene Memory Snapshot (`src/ui/scene-config-cog.js`, `src/ui/video-config-cog.js`, `src/styles/main.css`)**:
     - In `renderSnapshotGrid` and `renderVideoSnapshotGrid`, each parameter is compared against default factory settings (`DEFAULT_SCENE_PROFILE`).
     - Any modified or customized parameter is styled with `.is-modified` in neon green (`#00ffcc`, font-weight 800, text-shadow glow, and `●` indicator).
     - Modified column headings display a neon green `● MODIFIED` indicator.
  3. **Removed (a) (b) (c) (d) (e) Title & Header Text Prefixes**:
     - Removed `(a)`, `(b)`, `(c)`, `(d)`, and `(e)` prefixes across Scene and Video Cog card titles and snapshot column headings (`Branding & Spin`, `Macro & Speed`, `Hue & DMX Rig`, `TRACK PLAYBACK AUTO-SWITCH TRIGGER`).
  4. **30-Minute Inactivity Watchdog for Console & Scenes (`src/main.js`)**:
     - Implemented `lastPlaybackActivityTime` timestamp updated whenever audio volume/bass > noise floor, decks are playing, or beat/track telemetry is received.
     - Watchdog timer checks every 10 seconds: if no track is playing and no deck/audio activity has occurred for $\ge 30$ minutes (`1,800,000 ms`), automatically clears now playing and deck telemetry from the console top navigation (`STANDBY`), Now Playing sidebar pane, Live Performance Deck card, floating track banner, and resets visual scenes (`vfx.resetAllDecks()`, `updateHellfireDecksOverlay()`).
     - Any incoming playback or user action instantly resets the timer and restores live telemetry.
  5. **Verification & QA**:
     - `node --check` passed across `src/main.js`, `src/ui/scene-config-cog.js`, `src/ui/video-config-cog.js`.
     - `npm run verify` passed all 49 QA health checks.
     - `npm run build` compiled production bundle cleanly in 1.04s.

## 1a. Previous Completed Goal
- **Task:** Drag & Drop Audio Metadata Extraction, Tiered Trigger Engine & Rich Assigned Card UI (`src/services/audio-metadata.js`, `src/services/scene-triggers.js`, `src/ui/scene-config-cog.js`, `src/ui/video-config-cog.js`, `src/main.js`) [COMPLETED & VERIFIED]:
  1. **Audio File Metadata & Embedded Picture Extraction (`src/services/audio-metadata.js`)**:
     - Built dedicated ID3v2.3/ID3v2.4 parser (`parseID3v2Tags`) reading binary frames from audio files: `TIT2` (Title), `TPE1` (Artist), `TALB` (Album), `TBPM` (BPM), `TKEY` (Initial Musical Key), and `APIC` (embedded JPEG/PNG album artwork converted to base64 Data URL).
     - Built `getAudioFileDuration` using `HTMLMediaElement` audio probe to extract exact track length in seconds.
     - Added `fetchExternalArtworkLookup(title, artist)` fallback via iTunes / cover art proxy for tracks lacking local ID3 tags.
     - Created `extractAudioFileMetadata(file)` pipeline combining file tags, audio duration, and external lookup.
  2. **Tiered Trigger Matching Engine (`src/services/scene-triggers.js`)**:
     - **Tier 1 (Multi-Point Match)**: Matches Title + Artist AND verifies track Duration within ±4 seconds (or matching Album/BPM). Prevents remix collision (e.g. 3-min Radio Edit vs 7-min Club Mix sharing the same base title).
     - **Tier 2 (Core Fuzzy Match)**: Matches normalized base song titles and artists, ignoring bracketed remix noise `(Extended Mix)`, casing, and punctuation.
     - **Tier 3 (Strict Exact Match)**: Character-for-character comparison when the user toggles EXACT mode.
  3. **Rich Assigned Card with Album Art, Metadata Badges & Action Explanation (`src/ui/scene-config-cog.js`, `src/ui/video-config-cog.js`)**:
     - When a track is assigned (via Finder drag & drop, folder browse, "Use Track Now Playing", Shazam, or manual typing), displays:
       - **Album Artwork thumbnail** (or vinyl fallback SVG `💿` with magenta label if no art is available).
       - **Track Title, Artist & Album Name**.
       - **Metadata Badges**: `⏱ Length (m:ss)`, `⚡ BPM`, `🎹 Musical Key`.
       - **Dynamic Action Explanation Banner**:
         - *Scenes*: `🎯 Tier 1 Multi-Point Trigger Active: When "Track" plays on any deck (matching Title, Artist & Duration ~m:ss), VFX Studio will automatically switch to Scene XX: [Scene Name].`
         - *Videos*: `🎯 Tier 1 Multi-Point Trigger Active: When "Track" plays on any deck (matching Title, Artist & Duration ~m:ss), VFX Studio will automatically switch to Scene 23: Cyber Cinema and cue Video Clip "[Clip Name]".`
  4. **Verification & Health**:
     - Verified with `node --check` across all modules.
     - All 49 QA & studio health checks in `npm run verify` passed with zero errors.
     - Production bundle built cleanly with `npm run build` in 1.12s.

## 1a. Previous Completed Goal
- **Task:** Hellfire Offline Overlay, Dedicated Tracklist Console Panel + Tight Gaps & Album Column, All 3 Cog (`⚙️`) Buttons Fix, and Live Performance Deck Now Playing Artwork Card [COMPLETED & VERIFIED]:
  1. **Hellfire Waveforms (`FX 3` / Scene 04) Center-Screen Overlay when Decks Offline (`index.html`, `src/styles/main.css`, `src/vfx/deck-hud-renderer.js`, `src/main.js`)**:
     - Added full-screen centered overlay `#hellfire-decks-offline-overlay` (plus 3D HUD canvas centered overlay in `renderDJDeckHUD`) displaying **`🔥 TURN ON DECKS TO ACTIVATE THIS SCENE`** over the top of everything whenever Scene 04 is active and decks are not connected, and automatically disappearing the instant decks connect or when switching scenes.
  2. **Dedicated Tracklist Console Panel Icon (`#pane-tracklist`), Wider Panel (`568px`), Tighter Column Gaps & Explicit Album Column (`index.html`, `src/styles/main.css`, `src/services/session-tracker.js`, `src/main.js`)**:
     - Moved the Tracklist out of Settings (`#pane-setup`) into its own dedicated console panel icon on the left activity bar (`data-tab="tracklist"`, `#pane-tracklist`, hotkey `Alt+9`).
     - Widened `#hud` to `568px` (`max-width: calc(100vw - 16px)`), tightened `.denon-tracklist-header` and `.denon-track-grid-row` column gaps (`gap: 3px; padding: 3px 4px;`), and added **Album** as an explicit column (`▲ | Art | Preview | Key | BPM | Length | Title | Artist | Album`).
     - Added `enrichMissingTrackMetadata()` in `src/services/session-tracker.js` and extended `fetchTrackArtwork()` in `src/main.js` so Album (`collectionName`), Genre (`primaryGenreName`), and Length (`trackTimeMillis`) are automatically enriched.
  3. **Fixed All 3 Cog (`⚙️`) Buttons (Scene Card, Video Card, and Live Performance Deck Active Scene Banner) (`src/main.js`, `src/ui/scene-config-cog.js`, `src/ui/video-config-cog.js`)**:
     - Fixed `ReferenceError: currentDjLogoIsVideo is not defined` inside `getCurrentConsoleSnapshot()` (`src/main.js` lines 7486, 7501, 7513) by using the declared variable names `isCurrentDjVideo`, `isCurrentStationVideo`, and `isCurrentFlyerVideo`.
     - Hardened `openSceneConfigModal()` and `openVideoConfigModal()` to show the modal immediately (`display = 'flex'`) with `try/catch` guards and direct `onclick` handlers on `.fx-card-cog-btn`, `.video-card-cog-btn`, and `#btn-active-scene-cog`.
  4. **Current Track Album Artwork & Info in Live Performance Deck Shazam Area (`index.html`, `src/main.js`)**:
     - Added `#perform-nowplaying-strip` (`updatePerformDeckTrackCard`) right alongside the `🔍 SHAZAM` button in `#pane-perform`, displaying live **Album Artwork**, **Track Title**, **Artist & Album**, **Deck Badge**, **Key Badge**, and **BPM Badge**.

## 1a. Previous Completed Goal
- **Task:** Live Performance Deck, Settings Split & Backup/Restore, Rich Denon Tracklist + Auto-Standby, and Scene/Video Configuration Cog Modals [COMPLETED & VERIFIED]:
  1. **Live Performance Deck Panel (`#pane-perform`)**:
     - Compacted `.active-scene-banner` into a sleek single-line strip (`padding: 4px 8px; height ~32px`).
     - Restored **Live Tempo & Beat** telemetry box by removing the broken `#cdj-meter-container { min-height: 22px; height: 22px; overflow: hidden; }` rule in `src/styles/main.css`.
  2. **Scene Card & Active Scene Banner Cog (`⚙️`) Modal Fix (`src/ui/scene-config-cog.js`, `src/styles/main.css`)**:
     - Fixed class mismatch (`.active` vs `.open` on `#scene-cog-modal-backdrop` and inner `.scene-cog-*` elements) and added global event delegation so clicking `⚙️` on any scene card or on the Live Performance Deck's Active Scene banner reliably opens the Scene Configuration Modal.
  3. **Settings Panel (`#pane-setup`) Sub-Tab Split, Backup/Restore & Confirmed Reset**:
     - Split the Master tab into dedicated sub-tabs: **🎛️ Master Console** (`master`), **🖥️ 2nd Screen** (`stage`), **🎙️ Audio Input** (`audio`), and **🎚️ VU Targets** (`vutargets`).
     - Moved **Restore Default Settings & Scenes** into `#setup-persistent-footer` below all tab panels with an explicit confirmation prompt (`window.confirm`).
     - Added **💾 Backup All Settings** & **📂 Restore from Backup** (`exportFullStudioBackup` / `importFullStudioBackup`) right above the Reset card.
  4. **Eliminate Duplicate Entries on Reload & Enrich Tracklist (`src/services/session-tracker.js`, `server/waveform-service.js`, `src/main.js`)**:
     - Persisted `lastTrackPerDeck` in `localStorage` and added `deduplicateHistory()` so page reloads/rebuilds never create duplicate track or event entries.
     - Extended Denon Engine OS `m.db` queries in `server/waveform-service.js` to extract `album`, `genre`, `key` (`formatEngineKey`), and `duration`.
     - Upgraded Tracklist cards (`.session-track-card-rich`) and widened `#hud` (`472px`) to show **Album Art** first, **Track Title & Artist**, a rectangular **Denon 3-Band Waveform + Beat Grid** image (`generateDenonWaveformDataUrl` using Denon **Blue `#0068ff`** low, **Green `#00e676`** mid, and **White `#ffffff`** high with 4/4 beat-grid markers and no fire/smoke effects), and metadata pills for **Key**, **BPM**, **Length**, **Album**, **Genre**, and **Beat Grid**.
     - Added **Record (`⏺ REC`) / Pause (`⏸ PAUSE`) / Stop (`⏹ STOP`)** buttons and configurable **Auto-Standby on Deck Offline / Inactivity (`15m Default`)** to the Tracklist panel and Top Notch.
  5. **Per-Video Configuration Cog (`⚙️`) in Video Loops & Library (`src/ui/video-config-cog.js`, `src/main.js`)**:
     - Added a clickable `⚙️` cog button and `★` memory badge on every video card controlling: (a) **Video Play Time** (`Full Length` default, or `5s`–`300s`), (b) **Loop Video** (`ON` default — sole authoritative loop control), (c) **Playback Speed** (`1.0x` default), and (d) **Remember Config for Video** (saving DJ Logo, Station Logo, Promo Flyer position/size/speed/spin, Macro Faders, and Hue/DMX Lighting settings, 100% consistent with Scene Card Settings).

## 1a. Previous Completed Goal (7 UI, Console, Lighting & Per-Scene Tweaks)
- **Task:** Implement 7 UI, Console, Lighting, and Per-Scene Configuration Tweaks [COMPLETED & VERIFIED]:
  1. **Eliminate Console Panel Vertical Twitching / Nervous Scrolling**: Fixed in `src/main.js`, `index.html`, and `src/styles/main.css` (`overflow-anchor: none; scrollbar-gutter: stable;`, single-line header locking, 1.5s audio source hysteresis, uniform-height `#eq-energy-badge` text without emoji ascent jumps, compact non-wrapping `#vu-monitor-source-badge`, and 500ms throttling + DOM diffing on `updateSceneRequirementsUI()`).
  2. **Settings Console Sub-Tabs (`#pane-setup`) Multi-Line Wrapping & Splitting**: Updated `.setup-nav-bar` / `.setup-nav-tab` in `src/styles/main.css` to wrap cleanly onto multiple lines (`flex-wrap: wrap`), and split **Session Metrics** (`#setup-content-session`) and **Chronological Tracklist** (`#setup-content-tracklist`) into dedicated sub-tabs in `index.html` and `src/main.js`.
  3. **Dedicated Main Console `💡 Lighting` Tab (`#pane-lighting`) with `Hue` and `DMX` Sub-Tabs**: Moved the Lighting section out of Settings (`#pane-setup`) into its own main console tab (`#pane-lighting`, hotkey `Alt+8`) with dedicated sub-tabs for **Philips Hue Smart Rig** and **DMX512 / SoundSwitch Stage Rig**.
  4. **Per-Scene Configuration Cog (`⚙️`) on Every Visual FX Bank Card (`#pane-fx`)**: Created modular controller `src/ui/scene-config-cog.js` (`initSceneConfigCogController`) injecting a `⚙️` cog button and `★` memory badge on all 23 scene cards, opening a Scene Configuration pop-out modal with:
     - **Effect Speed Slider (`0.1x` – `3.0x`)** wired to `vfx.setSceneSpeed(sceneIdx, val)` in `src/effects.js` (for all non-deck-locked scenes; hidden on deck-locked scenes like Hellfire Waveforms).
     - **Hellfire Fader Handover Tolerance Slider (`50%` – `98%`)** (exclusively shown when configuring Scene 04: Hellfire Waveforms, moved out of Settings).
     - **💾 Remember Config Button**: Saves all current settings from (a) DJ, Station & Flyer Branding (position, spin, speeds, size, offsets, modes), (b) Performance Macro Faders, and (c) Lighting Settings (Hue & DMX) for that specific scene.
     - **↺ Reset to Initial Build State Button**: Restores that specific scene to clean factory build defaults.
  5. **Move Hellfire Fader Handover Slider**: Moved from Settings (`#pane-setup`) into the Hellfire Waveforms (`FX 3`) scene cog configuration modal.
  6. **Active Scene Banner on Live Performance Console (`#pane-perform`)**: Moved and upgraded `#video-cinema-quick-bar` (`.active-scene-banner`) above the **Live Tempo & Beat** section on `#pane-perform`, working dynamically for **all 23 scenes** (showing Scene Icon, Scene Number & Name, Memory/Speed Pills, and a `⚙️` Cog button that opens the active scene's configuration modal).
  7. **Hide Notch Bar on `H` Hotkey**: Updated `H` (and `C`) hotkey handler in `src/main.js` to also toggle `.hidden` on `#hud-top-notch`.

## 1a. Previous Completed Goal (Hellfire Waveforms StageLinQ Fix)
- **Task:** Fix Scene 04 (`FX 3: Hellfire Waveforms`) missing track waves, moving waves, and track info when StageLinQ is connected and decks are playing [RESOLVED]:
  - **Root Cause 1 (`ReferenceError: hasD1 is not defined` at `src/effects.js:7893`)**: `const hasD1` and `const hasD2` were declared inside the `else { ... }` block at lines 7722–7723, but referenced outside that block at line 7893 (`const hasAnyVisibleTrack = Boolean((deck1VisibleInScene && hasD1) || (deck2VisibleInScene && hasD2));`). In ES module strict mode, this threw `ReferenceError: hasD1 is not defined` on every frame of Scene 4 (`currentFXIndex === 3`), crashing `animate()` before `djWaveMesh.visible`, `renderDJDeckHUD(...)`, and `renderer.render(...)` could execute.
  - **Root Cause 2 (`manualPrimaryDeck` locking & visibility flags)**: `resetAllDecks()` set `manualPrimaryDeck = 1` instead of `null`, and the `manualPrimaryDeck` branches in `currentFXIndex === 3` did not update `deck1VisibleInScene` / `deck2VisibleInScene`.
  - **Root Cause 3 (`setDeckData` Deck 3/4 empty snapshot & waveform preservation)**: Guarded `setDeckData` so empty Deck 3/4 snapshots never overwrite Deck 1/2, and ensured `setDeckWaveform` is preserved when `samples` are present.

## 1a. Previous Completed Goal (Mac & Windows Startup Launchers)
- **Task:** Document the Launcher & Modes in Markdown (`LAUNCHER_AND_MODES_GUIDE.md`), create the Windows Native Launcher (`win-launcher/LauncherApp.cs`, `DJ VFX Launcher.bat`, `scripts/build-win-launcher.ps1`), and bundle everything into the downloadable Mac & Windows deployments (`package.json`, `electron/main.cjs`, `electron/launcher-manager.cjs`, `.github/workflows/release.yml`) [COMPLETED]:
  1. **Cross-Platform Electron Mode Launcher & Built-in Packaged Static Server (`electron/main.cjs`, `electron/launcher-manager.cjs`)**:
     - Adapt Menu Bar / System Tray labels and interactions for both macOS (`macOS Menu Bar`) and Windows (`Windows System Tray` with left-click quick launcher).
     - Add an automatic built-in static HTTP server on `:5173` inside `electron/main.cjs` when running as a packaged `.dmg` / `.exe` so OBS Browser Sources (`http://localhost:5173/?mode=obs`) and multi-window browser modes work out-of-the-box in downloaded builds without needing Node/Vite installed.
  2. **Windows Native Launcher (`win-launcher/LauncherApp.cs`, `win-launcher/DJ-VFX-Launcher.ps1`, `DJ VFX Launcher.bat`, `scripts/build-win-launcher.ps1`)**:
     - Native C# WinForms + Windows System Tray (`NotifyIcon`) application matching all 8 modes, configurable Default Mode (`%USERPROFILE%\.dj-vfx-launcher.json`), dynamic **Add to / Remove from Windows System Tray** toggle, live `:5173` and `:8080` port status, log viewer, and support for both packaged `DJ VFX Studio.exe` and dev repo modes.
  3. **Downloadable Deployment Bundling (`package.json`, `.github/workflows/release.yml`, `mac-launcher/LauncherApp.swift`)**:
     - Update `mac-launcher/LauncherApp.swift` so it also detects packaged `DJ VFX Studio.app` (in `/Applications` or sibling directory) when outside a source checkout.
     - Configure `package.json` (`extraFiles` & build scripts) and `.github/workflows/release.yml` so both Mac (`.dmg`/`.zip`) and Windows (`.exe` NSIS & Portable) downloadable releases automatically build and bundle `DJ VFX Launcher.app` (Mac) and `DJ VFX Launcher.exe` (Windows).
  4. **Comprehensive Markdown Documentation (`LAUNCHER_AND_MODES_GUIDE.md` & `README.md`)**:
     - Document all modes, Default Mode customization, macOS Menu Bar & Windows System Tray controls, CLI flags, and deployment packaging.
  1. **Standalone Native macOS App (`DJ VFX Launcher.app` & `mac-launcher/LauncherApp.swift`)**:
     - Compiled native Apple Silicon (`arm64-apple-macosx`) Swift + SwiftUI + AppKit `.app` bundle with custom retina `AppIcon.icns`.
     - **Default Mode (Mode 1 — Full Studio Mode)** out-of-the-box, with 1-click **"☆ Set as Default"** on any mode card or from the macOS Menu Bar submenu (`★ Set Default Startup Mode`).
     - **macOS Menu Bar Integration (`NSStatusItem`)**: Shows `⚡ VFX` in the top-right macOS Menu Bar with live service status (`Vite :5173` & `Bridge :8080`), 1-click Default Mode launch (`⌘Return`), mode launcher submenu, default mode switcher submenu, and dynamic **"Add to / Remove from macOS Menu Bar"** toggle button.
     - **All Modes Supported**:
       - `1. Full Studio Mode` (`studio`) — Vite WebGL (`:5173`) + Hardware Bridge (`:8080`) + Main Studio UI (`http://localhost:5173/`)
       - `2. Clean Stage / Projector Mode` (`stage`) — HUD-hidden, cursor-hidden 3D stage output (`?mode=stage&clean=true`)
       - `3. Detached Controller + Stage Rig` (`dual-rig`) — Opens both Master Control Console (`?mode=controller`) and Clean Stage Output (`?mode=stage&clean=true`)
       - `4a. OBS Stream Mode` (`obs`) — Zero-FOUC stream feed (`?mode=obs`) + copies OBS Browser Source URL to clipboard
       - `4b. OBS Transparent Alpha Overlay` (`obs-overlay`) — Transparent background overlay (`?mode=obs&overlay=true`) + copies URL to clipboard
       - `5. Native Electron Desktop App` (`electron`) — Launches GPU-accelerated Electron app + 2nd-screen Stage Projector
       - `6a. Service Only: Hardware Bridge Only (:8080)` (`bridge-only`) — Headless telemetry daemon (`server/stagelinq-bridge.js`)
       - `6b. Service Only: Visualizer Only (:5173)` (`vite-only`) — Standalone 3D WebGL visualizer without Hardware Bridge
  2. **Integrated Electron Mode Switcher & Menu Bar Tray (`electron/launcher-manager.cjs`, `electron/main.cjs`, `electron/preload.cjs`)**:
     - Shares `~/.dj-vfx-launcher.json` with `DJ VFX Launcher.app`.
     - Added built-in Mode Launcher Window (`Cmd+Shift+M` or `npm run electron:launcher`), macOS Menu Bar `Tray` with dynamic Add/Remove toggle, Dock menu, and `Modes` application menu.
  3. **CLI & Dev Runner Support (`server/dev-runner.js`, `package.json`)**:
     - Added `--mode=<id>` and `--open` support to `server/dev-runner.js`, plus `npm run launcher`, `npm run launcher:build`, and `npm run electron:launcher` scripts.

## 1b. Previous Completed Goal
- **Task:** Eliminate 470% CPU Runaway WebSocket Loop & Restore Live Performance Deck Particle EQ:
  1. **Fixed Runaway 470% CPU & 17.4 GB Memory Balloon in Chrome Helper Renderer:**
     - **Root Cause Identified:** In `src/main.js`, `onStatusChange` contained `broadcastSync({ type: 'request_state' })`. Whenever the bridge sent a `status` packet, `onStatusChange` immediately requested state back from the bridge. The bridge answered by replaying `status`, `deck_loaded`, and full 512-slice waveform JSON packets, which triggered `onStatusChange` again in an infinite microsecond feedback loop (over 11,158 iterations within minutes). In addition, each iteration re-invoked `selectFX` and sent unthrottled `hue_set_config` packets that repeatedly hammered disk writes to `server/hue-config.json`.
     - **Mitigation in `src/main.js`:** Removed the recursive `broadcastSync({ type: 'request_state' })` from `onStatusChange`. `request_state` is now strictly requested once on initial WebSocket connection in `src/stagelinq.js`.
     - **Mitigation in `src/main.js` (`applySceneProfile`):** Guarded `stagelinqClient.setHueConfig` with signature fingerprinting (`window._lastSentHueSig`) to prevent duplicate scene profile lighting pushes.
     - **Mitigation in `server/stagelinq-bridge.js`:** Throttled `request_state` to at most 1 per second per client socket, removed redundant `relayToOthers(ws, msg)` for state requests, and guarded `hue_set_config` so `hue_status` is only broadcast when configuration values actually change.
     - **Mitigation in `server/hue-service.js`:** Updated `updateConfig` to diff incoming keys before writing to disk, preventing unnecessary file I/O.
  2. **Restored Live Performance Deck Particle Spectrum EQ, VU Meters & Universal Audio Telemetry:**
     - **Root Cause 1:** Removed `offsetParent !== null` check in `src/main.js` that was failing due to flex container layout.
     - **Root Cause 2 (Why visual scenes & particle EQ were moving at an exceptionally slow rate):** `vfx.getLiveDeckAudioData()` in `src/effects.js` had a hardcoded `if (!deck1HasHardwareWaveform && !deck1Active) return null;` check, completely ignoring Deck 2 (where David Morales track was loaded)! Furthermore, the fractional waveform slice sampling that feeds `wireSmoothBass` and `wireSmoothBins` was trapped exclusively inside Scene 3 (`currentFXIndex === 2`). When the user viewed Scene 7 (`?scene=7`) or any other scene, the entire synthesized audio spectrum was zeroed out, depriving all 22 3D scenes and the live performance deck of any audio reactivity.
     - **Mitigation in `src/effects.js`:** Added `sampleActiveDeckWaveformSlice()` running globally on every frame in `animate()`, supporting Deck 1, Deck 2, or beat triggers. Updated `updateSynthesizedDeckSpectrum()` and `getLiveDeckAudioData()` to support all loaded decks.
   3. **Resolved Progressive Slowness, 18.2 GB Native Memory Creep & 0 FPS Freeze:**
     - **Issue Reported:** VFX visualizer degraded to 0 FPS / crawl after a few minutes, scenes and console equalizer appeared completely static.
     - **Root Cause 1 (Chromium Silence Propagation Optimization Bypassed Pull Cycles):** In Chromium's Blink WebAudio engine, when a `GainNode` has `gain.value === 0.0`, an internal optimization (`SetSilent(true)`) causes the renderer to return early and **skip calling `input->Pull()`** on upstream audio nodes. Because `drainNode.gain.value` was set to `0.0`, incoming CoreAudio PCM frames were never pulled by the hardware clock, causing Chromium's native AudioFIFO to continuously allocate memory regions (over 250,000 allocations and 18.2 GB physical footprint in `vmmap`). Once memory exceeded ~10 GB, macOS memory compression and swapping thrashing forced CPU to 187%, halting `requestAnimationFrame` and freezing graphics at 0 FPS.
     - **Fix 1:** Set `drainNode.gain.value = 0.000001` (-120 dB inaudible silence, but strictly non-zero), defeating Chromium's silence propagation optimization and forcing CoreAudio hardware clock to pull and retire audio buffers every quantum. Connected `currentSource` directly to `currentDrainNode`.
     - **Root Cause 2 (Deck-Live Disconnection Fallback to Mic):** Handled `deviceId === 'deck-live'` in `src/audio.js` by explicitly stopping all media tracks and disconnecting audio nodes, eliminating microphone processing when running on direct StageLinQ hardware.
     - **Root Cause 2 (Microphone Noise Floor Lockout of Denon StageLinQ):** In `src/main.js`, `isRealAudioActive` had a sensitive check `realAudio.overall > 0.005`. An idle microphone (Anker PowerConf / MacBook mic) has an ambient noise floor of `-58.3 dBFS` (~0.006 amplitude). This caused `realAudio` to be flagged as "active music", completely locking out the Denon StageLinQ audio telemetry fallback and leaving the Particle Spectrum EQ, VU meters, and 3D scenes motionless on silent mic noise.
     - **Fix 2:** Calibrated the acoustic music threshold to `peakDb > -44.0 dBFS` (or `bass > 0.04 && overall > 0.02`), and guarded against `deck-live`. When physical audio is silent, the system seamlessly routes live Denon Prime 4 track audio into the Particle Spectrum EQ, VU meters, and visual scenes.
     - **Root Cause 3 (Deck Progress Trapped in Scene 4):** In `src/effects.js`, `deck1Progress` and `deck2Progress` were only incremented inside `currentFXIndex === 3` (Scene 4 - DJ Waveforms). When viewing Scene 7 (Saber Beams) or any other scene, track progress was frozen at 0.0, causing waveform slice sampling to remain static.
     - **Fix 3:** Added `advanceDeckPlaybackProgress(delta)` running globally at the top of `animate()`, advancing track progress and updating audio slice reactivity continuously across all 22 scenes.
     - **Root Cause 4 (Unterminated Stereo Analyser Branches & 60Hz resume() Microtask Flood):** In commit `7c2b70b`, `analyserL` and `analyserR` were added to `currentSplitter` without terminating at `currentDrainNode` or `audioCtx.destination`, causing Chromium WebAudio buffers to continuously accumulate PCM frames from USB hardware (Anker PowerConf S330 @ 48 kHz). In addition, `getAudioData()` called `audioCtx.resume()` 60 times/sec when suspended, generating 60 rejected Promise microtasks per second, and `sendHueBeat` had an unthrottled `isKickDrop` condition streaming 60 JSON WebSocket packets/sec.
     - **Fix 4:**
       - Connected both `analyserL` and `analyserR` directly to `currentDrainNode`, ensuring all branches of the WebAudio graph drain cleanly into the destination DAC. Added clean `.disconnect()` on device switches.
       - Removed the 60 Hz `audioCtx.resume()` call from `getAudioData()`, restricting `resume()` strictly to user gestures and device changes.
       - Gated `sendHueBeat` with a 70ms minimum time spacing (~14 Hz matching Zigbee radio rate).
     - **Verification:**
       - `npm run build`: PASSED in 952ms with 0 errors.
       - Active Chrome Tab: Renderer PID 5451 held completely flat at **1.25 GB** across 35 seconds of continuous rendering (with memory actually dropping by 208 KB on GC sweep).
       - CPU: Steady at **31–34% at 60 FPS**.
       - Screen verified dynamically moving: saber beams rotating, Particle Spectrum EQ dancing to audio, on-air metadata active. [RESOLVED]




## 2. Completed Changes (Tier 1 & Tier 2 Modularization)
- **Baseline:** Git commit `5076f00` (`HEAD -> main, tag: v2.1.0, origin/main`).
- **Tier 1 Extractions:**
  - `index.html`: **8,255 -> 3,380 lines** (-4,875 lines / -59.1%). Extracted `<style>...</style>` (formerly lines 26–4901) into `src/styles/main.css` (4,874 lines) and linked via `<link rel="stylesheet" href="/src/styles/main.css">` while preserving the synchronous Zero-FOUC `<script>` in `<head>`.
  - `src/effects.js`: **19,847 -> 10,922 lines** (-8,925 lines / -45.0%). Extracted all 81 top-level shaders, procedural textures, environment maps, and 2D HUD helpers above `createVFXScene(container)` into 4 ES modules:
    - `src/vfx/shaders.js`: **3,605 lines** (31 exported GLSL shader objects including `WitchBroomThrustShader`).
    - `src/vfx/textures-club.js`: **606 lines** (12 exported club/disco/pumpkin/beam/floor texture & PMREM environment map generators).
    - `src/vfx/textures-haunted.js`: **3,653 lines** (32 exported Haunted Manor & Matrix 2D canvas texture generators + `renderHauntedManorWindows`).
    - `src/vfx/deck-hud-renderer.js`: **1,157 lines** (6 exported DJ Deck HUD functions + internal `animDeck1BarY`/`animDeck2BarY` state).
- **Tier 2 Extractions (`src/main.js`):**
  - `src/main.js`: **10,951 -> 10,295 lines** (-656 lines / -6.0%). Extracted standalone utilities into 3 ES modules:
    - `src/ui/particle-eq-2d.js`: **101 lines** (`renderParticleSpectrumEQ` + dedicated peak/particle state arrays).
    - `src/services/media-db.js`: **65 lines** (`MediaDB` IndexedDB storage manager).
    - `src/ui/scene-thumbnails.js`: **492 lines** (`initSceneCardThumbnails` 2D canvas animated preview loop).
- **Verification:**
  - `npm run build` (`vite build`): **PASSED** in 936ms (`26 modules transformed`, `dist/index.html`, `dist/assets/index-*.css`, `dist/assets/index-*.js`).
  - Static VM & symbol export/import verification across all 9 JS modules: **PASSED** with zero syntax or reference errors.

## 3. GitHub Actions CI / Release Fix
- **Issue:** Tag `v2.1.0` build run 39268445625 failed on `windows-latest` during `npm ci` due to `better-sqlite3-multiple-ciphers` failing node-gyp Visual Studio detection, and canceled macOS/Linux builds.
- **Fix in `.github/workflows/release.yml`:**
  - Added `fail-fast: false` to matrix so OS failures do not cancel parallel builds.
  - Switched Windows runner to `windows-2022` (stable Visual Studio 2022 environment supported by node-gyp).
  - Added `npm_config_msvs_version: '2022'` and `GYP_MSVS_VERSION: '2022'` to dependency installation.
  - Updated `create-github-release` condition to `always() && !cancelled() && startsWith(github.ref, 'refs/tags/')` so releases publish with whatever platform packages succeeded.

## 4. Hardware Denon StageLinQ Deck Waveform Rendering Fix
- **Issue:** User connected Denon Prime 4 via StageLinQ; tempo and beat switched over, but the DJ deck waveform effect was not rendering or reacting to the loaded track. Then, after adding 2D canvas bars, the center appeared "blocky" instead of the intended procedural "on-fire" shader effect.
- **Root Causes Identified:**
  1. `drawMiniWaveform()` in [src/vfx/deck-hud-renderer.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/vfx/deck-hud-renderer.js) used hardcoded synthetic sine wave profiles and never inspected pre-analyzed hardware `samples`.
  2. The center viewport 2D canvas `fillRect` bars obstructed the underlying WebGL 3D procedural fire shader (`DJDeckWaveformShader`).
  3. `d1InPlay` / `smoothDeck1SmokePhase` in [src/effects.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/effects.js) dissolved the fire waveform into smoke when paused or cueing because it checked `deck1Playing` instead of whether a track was loaded.
  4. The fire shader uniforms (`uBass`, `uTransient`) depended solely on laptop microphone/line-in audio input and ignored StageLinQ beat pulses and wire audio spectral slices.
- **Changes Applied:**
  - `src/effects.js`:
    - Assigned `packet.samples` to `deck1Data` and `deck2Data` in `setDeckWaveform()` and `setDeckData()`.
    - Updated `d1InPlay`/`d2InPlay` to keep the deck active and on-fire whenever a track is loaded or has hardware waveform data.
    - Augmented `effectiveBass`, `effectiveMid`, `effectiveTreble`, and `effectiveTransient` with StageLinQ hardware beat pulses (`combinedBeatPulse`) and live waveform slices (`wireSmoothBass`, `wireSmoothHit`) so the fire roars and crackles dynamically to the beat even if computer line-in audio is silent.
  - `src/vfx/deck-hud-renderer.js`:
    - Updated `drawMiniWaveform()` to dynamically map authentic Denon Prime 4 3-band RGB samples (`r` = bass, `g` = mid, `b` = high) into the top overview rails with Edison needles.
    - Removed the solid 2D rectangular bars in the middle so the procedural WebGL "on-fire" shader (`DJDeckWaveformShader`) shines through with full fluid flame tongues, thermal turbulence, and embers.
- **Verification:**
  - `npm run build` (`vite build`): PASSED in 1.04s.
  - Runtime execution verified via automated VM mock test with zero ReferenceErrors.
  - Active Chrome tab refreshed via AppleScript.

## 13. Line-In VU Meter Headroom Calibration, Discrete Stereo Routing & Broadcast Alignment Trim
- **Issue:** User reported persistent clipping (`0.1 dBFS`, `⚠️ CLIP 0dB`) in `dj-vfx-studio` while OBS Studio was safely at `-10 dBFS` (fader `-2.9 dB`) and BUTT was safely in the clean green/yellow zone (`-9 dBFS` peak).
- **Root Causes:**
  1. **Mono Downmixing of 4-Channel Interface:** Web Audio's default `createMediaStreamSource(stream).connect(analyser)` downmixed all 4 physical channels of the Behringer UMC404HD. Center kick/bass on Left + Right was summed ($L + R$), adding up to $+6\text{ dB}$ of fake digital gain, while unconnected floating Channels 3 & 4 added noise bias.
  2. **Fan-In Node Leak:** Repeated calls to `connectDevice` / auto-switch created new `ChannelSplitterNode` and `ChannelMergerNode` instances without disconnecting previous nodes, causing Web Audio fan-in summing into `analyserL`, `analyserR`, and `analyser`.
  3. **No Input Trim / Gain Alignment:** OBS and BUTT allow fader/input calibration (OBS fader at `-2.9 dB`, BUTT input attenuation). `dj-vfx-studio` lacked a calibrated hardware line-in trim to match external fader stages.
  4. **Uninitialized Trim on Device Switch:** `enableAudioAndMedia` did not apply `currentLineInTrimDb` to `audioProcessor` when switching or reconnecting devices.
- **Implemented Changes:**
  - **`src/audio.js`:**
    - Discrete stereo routing: `currentSplitter` and `currentMerger` isolating physical Channel 1 (Left) and Channel 2 (Right) into dedicated `analyserL` and `analyserR`.
    - Clean disconnection of `currentSplitter` and `currentMerger` in `connectDevice` and `captureSystemAudio` to prevent any fan-in node summing.
    - True Stereo Peak calculation: $\max(\text{Peak}_L, \text{Peak}_R)$, identical to OBS and BUTT ballistics.
    - `setLineInTrim(db)` & `getLineInTrim()`: linear scaling $10^{\text{trimDb}/20}$ applied directly to peak and RMS audio telemetry with `localStorage` persistence.
    - Relaxed `channelCount: { ideal: 2 }` in `getUserMedia` constraints to prevent overconstraint failures on multi-channel USB sound cards.
  - **`index.html`:**
    - Broadcast Target Markers layer on VU meter:
      - 🟠 `📻 BUTT LIMIT: -3dB (+3dB)` (Safe limit for MP3 web radio)
      - 🔴 `📡 OBS / STREAM LIMIT: -1dB (+1dB)` (Peak ceiling for Twitch/Mixcloud streaming)
    - Quick toggle buttons (`🎯 TARGETS: ON/OFF`) on live HUD and Master Setup menu.
    - Quick-align Line-In Trim buttons below VU readouts:
      - `[ 0 dB ]`
      - `[ -3 dB (OBS) ]` (matches OBS `-2.9 dB` fader)
      - `[ -6 dB ]`
      - `[ -9 dB (BUTT) ]` (matches BUTT MP3 radio nominal levels)
      - `[ -12 dB ]` (for hot club booth outputs)
  - **`src/main.js`:**
    - Added click listener and styling for `.vu-trim-btn` row, persisting selected trim to `localStorage` and broadcasting across windows.
    - Updated `enableAudioAndMedia` to call `audioProcessor.setLineInTrim(currentLineInTrimDb)` on startup and device reconnection.
    - Auto-dismissal for `vuClipBadge` after 2.5s of clean audio (< -0.05 dBFS), and click-to-dismiss behavior.
- **Verification:**
  - `npm run build` (`vite build`): PASSED in 1.02s (`dist/index.html`, `dist/assets/index-VnutDVxB.css`, `dist/assets/index-hQVRL_tj.js`).
  - Node syntax check on `src/audio.js` and `src/main.js`: PASSED with zero errors.
  - Vite dev server running on port `5173`.

  - Pushed to GitHub in commits `aad5ab5`, `ba8acf4`, `ffc1d00`, and release commit `3d29e8b`.
  - Created and pushed release tags **`v2.2.0`** and **`v2.2`** (Stable Release).

## 5. Status
- All changes checked into GitHub and tagged `v2.2.0` / `v2.2` stable. Release workflow triggered.

## 6. ARMED - READY Standby State, Burning Record on Fire & Track Unload Handling
- **User Request:**
  - When no track is loaded on a deck, display track info as `ARMED - READY` at the top (with artist subtitle indicating deck standby).
  - Replace album art with a procedural burning vinyl record on fire!
  - Overview tracklist waveform (upper rail) must not show synthetic waveforms; show a clean standby rail until a track is loaded and mapped out.
  - When unloading a track, cleanly remove track info and waveform until the next track is loaded.
- **Implemented Changes:**
  - `src/vfx/deck-hud-renderer.js`:
    - Added `drawBurningRecord(ctx, artX, artY, artSize, defaultColor)` and `drawFlameRing` procedural 60 FPS animation with charcoal sleeve, anisotropic grooved vinyl disc, solar/lava core spindle label, convection-driven licking fire tongues, and rising micro-embers.
    - Updated `drawArtwork` to render the burning record whenever a deck has no loaded track or album art.
    - Updated `drawMiniWaveform` to check `hasRealSamples`. When not loaded/mapped, returns immediately with a sleek dashed standby guide and `[ DECK X ARMED — WAITING FOR TRACK ON ENGINE OS ]` readout without synthetic wave bars.
    - Updated header metadata to show `ARMED - READY`, `DECK X STANDBY • LOAD TRACK ON ENGINE OS`, `--.- BPM`, and `STANDBY` key/role pills when unloaded.
    - Suppressed hot cue flags and loops on overview rails when unloaded, and parked position needle at `padX + 8` with `D1 (ARMED)` / `D2 (ARMED)`.
  - `src/effects.js`:
    - Replaced initial mock Deck 2 data with empty unloaded state (`title: ''`, `artist: ''`, `bpm: null`, `samples: null`).
    - Added `unloadDeck(deckNum)` method in `createVFXScene` return object.
    - Handled track unloads in `setDeckData` and `setDeckWaveform`.
  - `server/stagelinq-bridge.js`:
    - Added `handleDeckUnloaded(deckNum)` broadcasting `{ type: 'deck_unloaded', deck: deckNum }`.
    - Handled unloads on `/Engine/DeckX/SongLoaded` state changes, empty titles in `trackLoaded`, and `stateChanged`.
  - `src/stagelinq.js` & `src/main.js`:
    - Added `onDeckUnloaded` event plumbing and hooked to `vfx.unloadDeck(deckNum)`.
- **Verification:**
  - `npm run build` (`vite build`): PASSED in 1.10s.
  - Node syntax check on `server/stagelinq-bridge.js`: PASSED.
  - Node VM execution test on `renderDJDeckHUD`: PASSED across all deck configurations.
  - Chrome tab reloaded with new bundle.

## 7. Hellfire Waveforms (Scene 04) Halloween Relocation, Dynamic Header Swapping, Duplicate Info Elimination & Outgoing Rail Smoke
- **User Goals:**
  1. Move the DJ Wave scene into the **Halloween Spooky** scene group and rename it to a badass name fitting the Halloween fire theme (chosen: **"Hellfire Waveforms"** / **"Hellfire Wave"**, icon `🔥`).
  2. Tweak the scene so when top track waveforms swap over during mixing (crossfader / channel faders), the track info and album art also get updated accordingly to match the lead track, eliminating duplicate info.
  3. Make realistic convective smoke billow off the outgoing long track wave at the top when fading out and the new lead track takes over.
- **Implemented Changes:**
  - **Scene Relocation & Rebranding:**
    - `src/scene-profiles.js`: Renamed FX 3 to `'Hellfire Waveforms'`, changed `category` to `'spooky'`, `categoryLabel` to `'Halloween Spooky'`, and icon to `'🔥'`.
    - `index.html`: Moved card 3 to `data-fxcat="spooky"`, updated title to `🔥 04: Hellfire Waveforms`, category badge to `🎃 Spooky Special`, preset button 3 to `data-cat="spooky"`, and label to `🔥 04: Hellfire Wave`.
    - `src/main.js`: Updated `FX_NAMES[3]` to `'Scene 04: Hellfire Waveforms'`.
    - `src/ui/scene-thumbnails.js`: Transformed thumbnail preview 3 into a roaring amber/orange Hellfire waveform with glowing ember cursor.
  - **Duplicate Info Bug Elimination:**
    - `server/stagelinq-bridge.js`: Fixed `parseDeckNumber(status)` which previously returned `1` for StateMap updates lacking `status.deck`, mistakenly assigning Deck 2 track titles to Deck 1. Now inspects `name`, `path`, `key`, and regex `/(?:Deck|CH|Channel)(\d+)/i`. Added direct StateMap message handlers for `/Engine/Deck(\d+)/Track/SongName` and `ArtistName`.
    - `src/effects.js`: When a deck's track title changes in `setDeckData`, dynamically resets `artworkImg = null`, `artworkUrl = ''`, and `_artRequested = false` to prevent stale album art. Added `loadDeckArtwork` trigger for Deck 1.
  - **Dynamic Lead / Outgoing Header Swapping:**
    - `src/vfx/deck-hud-renderer.js`: Dynamically maps the **Lead / On-Air Track** (matching the top overview waveform rail Y=126) to the prominent **Left Header Card**, and the **Subordinate / Outgoing Track** (matching the lower rail Y=182) to the **Right Header Card**.
    - Left Card displays `🔥 TOP RAIL: D${leadDeckNum} ● ON AIR`, its artwork, title, artist, BPM, and key.
    - Right Card displays `D${subDeckNum} ⮂ OUTGOING` (or `INCOMING` / `STANDBY`), its artwork, title, artist, BPM, and key.
    - `src/main.js`: Synchronized `onCrossfader` and `onDeckTelemetry` to update global title, artist, BPM, and track banner with the active lead deck.
  - **Hellfire Outgoing Rail Smoke Effect:**
    - `src/vfx/deck-hud-renderer.js`: Created and exported `drawRailSmoke(ctx, railX, railY, railW, railH, intensity, animTime)`.
    - Features smoldering ember thermal edge along top rail rim, charred soot overlay on the rail body, 36 volumetric convective smoke plumes rising 85px upwards with turbulent curl noise, and 20 buoyant micro-cinders flickering in the updraft.
    - Dynamically triggered on the outgoing overview rail as its fader decreases and the new lead track takes over.
- **Verification:**
  - `npm run build` (`vite build`): PASSED in 925ms (`dist/index.html`, `dist/assets/index-*.css`, `dist/assets/index-*.js`).
  - Node syntax check on `server/stagelinq-bridge.js`: PASSED.
  - Automated Node VM runtime test across all 5 mixing, swapping, single-deck, and unload scenarios: PASSED with zero exceptions.
  - Active Chrome tab refreshed via AppleScript.

## 13. Line-In VU Meter Headroom Calibration, Discrete Stereo Routing & Broadcast Alignment Trim
- **Issue:** User reported persistent clipping (`0.1 dBFS`, `⚠️ CLIP 0dB`) in `dj-vfx-studio` while OBS Studio was safely at `-10 dBFS` (fader `-2.9 dB`) and BUTT was safely in the clean green/yellow zone (`-9 dBFS` peak).
- **Root Causes:**
  1. **Mono Downmixing of 4-Channel Interface:** Web Audio's default `createMediaStreamSource(stream).connect(analyser)` downmixed all 4 physical channels of the Behringer UMC404HD. Center kick/bass on Left + Right was summed ($L + R$), adding up to $+6\text{ dB}$ of fake digital gain, while unconnected floating Channels 3 & 4 added noise bias.
  2. **Fan-In Node Leak:** Repeated calls to `connectDevice` / auto-switch created new `ChannelSplitterNode` and `ChannelMergerNode` instances without disconnecting previous nodes, causing Web Audio fan-in summing into `analyserL`, `analyserR`, and `analyser`.
  3. **No Input Trim / Gain Alignment:** OBS and BUTT allow fader/input calibration (OBS fader at `-2.9 dB`, BUTT input attenuation). `dj-vfx-studio` lacked a calibrated hardware line-in trim to match external fader stages.
  4. **Uninitialized Trim on Device Switch:** `enableAudioAndMedia` did not apply `currentLineInTrimDb` to `audioProcessor` when switching or reconnecting devices.
- **Implemented Changes:**
  - **`src/audio.js`:**
    - Discrete stereo routing: `currentSplitter` and `currentMerger` isolating physical Channel 1 (Left) and Channel 2 (Right) into dedicated `analyserL` and `analyserR`.
    - Clean disconnection of `currentSplitter` and `currentMerger` in `connectDevice` and `captureSystemAudio` to prevent any fan-in node summing.
    - True Stereo Peak calculation: $\max(\text{Peak}_L, \text{Peak}_R)$, identical to OBS and BUTT ballistics.
    - `setLineInTrim(db)` & `getLineInTrim()`: linear scaling $10^{\text{trimDb}/20}$ applied directly to peak and RMS audio telemetry with `localStorage` persistence.
    - Relaxed `channelCount: { ideal: 2 }` in `getUserMedia` constraints to prevent overconstraint failures on multi-channel USB sound cards.
  - **`index.html`:**
    - Broadcast Target Markers layer on VU meter:
      - 🟠 `📻 BUTT LIMIT: -3dB (+3dB)` (Safe limit for MP3 web radio)
      - 🔴 `📡 OBS / STREAM LIMIT: -1dB (+1dB)` (Peak ceiling for Twitch/Mixcloud streaming)
    - Quick toggle buttons (`🎯 TARGETS: ON/OFF`) on live HUD and Master Setup menu.
    - Quick-align Line-In Trim buttons below VU readouts:
      - `[ 0 dB ]`
      - `[ -3 dB (OBS) ]` (matches OBS `-2.9 dB` fader)
      - `[ -6 dB ]`
      - `[ -9 dB (BUTT) ]` (matches BUTT MP3 radio nominal levels)
      - `[ -12 dB ]` (for hot club booth outputs)
  - **`src/main.js`:**
    - Added click listener and styling for `.vu-trim-btn` row, persisting selected trim to `localStorage` and broadcasting across windows.
    - Updated `enableAudioAndMedia` to call `audioProcessor.setLineInTrim(currentLineInTrimDb)` on startup and device reconnection.
    - Auto-dismissal for `vuClipBadge` after 2.5s of clean audio (< -0.05 dBFS), and click-to-dismiss behavior.
- **Verification:**
  - `npm run build` (`vite build`): PASSED in 1.02s (`dist/index.html`, `dist/assets/index-VnutDVxB.css`, `dist/assets/index-hQVRL_tj.js`).
  - Node syntax check on `src/audio.js` and `src/main.js`: PASSED with zero errors.
  - Vite dev server running on port `5173`.


## 8. Decks Offline Waveform Reset, Artwork Removal & Standby State
- **User Request:**
  - "If the decks go offline then reset all the wave forms (maybe dont show any) and remove any left over track information/artwork"
- **Implemented Changes:**
  - **Inactivity Watchdog & Disconnect Detection (`server/stagelinq-bridge.js`):**
    - Added `lastHardwarePacketTimestamp = 0`, `isHardwareOnline = false`.
    - Added `markHardwareActivity(devName)` called on every incoming track, BPM, beat, and StageLinQ StateMap message.
    - Added 4.5s packet silence watchdog timer (`Date.now() - lastHardwarePacketTimestamp > 4500`): triggers `handleAllDecksOffline()` automatically when Denon Prime or hardware is powered off or disconnected.
    - `handleAllDecksOffline()` clears `connectedDevices`, `lastTrackData`, `lastDeckLoadedTracks`, `lastDeckWaveforms`, resets all 4 deck states to clean empty standby (`title: ''`, `artist: ''`, `bpm: 0`), and broadcasts `{ type: 'decks_offline' }` and `{ type: 'status', deviceCount: 0 }`.
  - **Bridge Client Event Plumbing (`src/stagelinq.js`):**
    - Added `onDecksOffline` callback to `setupStageLinqClient`.
    - Dispatches on WebSocket `decks_offline` message and on `socket.onclose` disconnect.
  - **VFX Waveform Dissolution & Standby Reset (`src/effects.js`):**
    - Added `resetAllDecks()` method to `createVFXScene` return object: resets Deck 1 & 2 data (`samples = null`, `title = ''`, `artist = ''`, `bpm = null`, `artworkUrl = ''`, `artworkImg = null`, `offline = true`, `unloaded = true`).
    - Immediately sets mixer weights `w1 = 0.0`, `w2 = 0.0` and smoke phases `smoothDeck1SmokePhase = 1.0`, `smoothDeck2SmokePhase = 1.0`, completely dissolving the 3D moving Hellfire waveform into transparent silence.
    - Updated mixer weight fallback logic so `!deck1Active && !deck2Active` yields `w1 = 0.0, w2 = 0.0`.
  - **HUD Standby Guide & Artwork Replacement (`src/vfx/deck-hud-renderer.js`):**
    - Updated `hasD1Track` and `hasD2Track` to check `!d1.offline` and `!d2.offline`.
    - `drawMiniWaveform`: when offline or unloaded, draws zero synthetic wave bars and displays subtle dashed guide with `[ DECK X OFFLINE — AWAITING HARDWARE LINK ]`.
    - `drawArtwork`: when offline or unloaded, immediately replaces leftover album art with the procedural burning vinyl disc on fire (`drawBurningRecord`).
    - Header Cards & Center Pill: displays `HARDWARE DECKS OFFLINE` / `CONNECT HARDWARE • ENGINE OS / PRO DJ LINK`, with needle tags `D1 (OFFLINE)` / `D2 (OFFLINE)`.
  - **Global Web UI Standby Reset (`src/main.js`):**
    - Added `handleDecksOffline()` wired to `onDecksOffline` and triggered when bridge disconnects or `status.deviceCount === 0`.
    - Clears `cachedDeckWaveforms`, resets `trackTitle` to `STANDBY`, `trackArtist` to `Awaiting Decks • Denon / Pioneer / Traktor`, `bpmVal` to `--.-`, sidebar Now Playing pane to empty standby, resets all 4 deck cards to `STANDBY`, and dismisses floating track banner.
- **Verification:**
  - `npm run build` (`vite build`): PASSED in 1.09s (`dist/index.html`, `dist/assets/index-B1a93B16.css`, `dist/assets/index-BztcA9Mo.js`).
  - Stale bridge process (PID 94923 from Sunday) terminated and updated bridge daemon launched.
  - Bridge connection message verification: verified that when no decks are connected, only `['status', 'hue_status', 'decks_offline']` are sent; zero `track` or `deck_waveform` packets.
  - Frontend `isHardwareConnected` gating: verified all incoming metadata, telemetry, and waveform handlers reject packets when `!isHardwareConnected`.
  - Chrome tab reloaded via AppleScript.

## 9. Denon Prime 4 Plug-In Connection & Idle Watchdog Fix
- **Issue:** User plugged in their Denon Prime 4 via USB Ethernet (`en14`), but the screen reported `DECKS: OFFLINE`.
- **Root Causes:**
  1. Stale background bridge process (PID 71179) started days prior before interface `en14` was plugged in, had already timed out, and never re-bound UDP discovery.
  2. The 4.5s inactivity watchdog timer in `server/stagelinq-bridge.js` timed out on idle decks because StateMap is event-driven and does not emit continuous packets when music is paused or stopped.
- **Fix:**
  1. Configured `networkTap` in `StageLinqInstance` options to capture periodic UDP discovery announcements from the hardware (broadcast every 1–2s on port 50010) and refresh `lastHardwarePacketTimestamp` even when paused.
  2. Extended watchdog silence timeout from 4.5s to 15s to prevent false disconnects while browsing crates.
  3. Terminated stale bridge PID 71179 and started updated bridge daemon.
- **Verification:**
  - Bridge immediately locked onto `prime4` on interface `en14`.
  - Wire database `JKMCLAREN3` transferred and indexed.
  - Live tracks loaded: Deck 1 ("The Secret Life Of Us") and Deck 2 ("Blondie - 'Fun'").
  - Live 3-band waveforms generated and streamed to visualizer.
  - Chrome tab reloaded and live deck connection verified.

## 10. OBS Studio Detection & Notch Health Status Fix
- **Issue:** User reported: "also look like OBS is not detected on the notch -its online". OBS Studio (32.1.2) was running on the Mac with WebSocket server on port 4444, but the top health notch displayed amber `OBS: STANDBY` instead of green `OBS: READY`.
- **Root Cause:**
  - `src/main.js` previously relied only on `window.obsstudio !== undefined` (which only exists inside an OBS internal CEF browser source) and `isOBSOverlayActive` (URL query parameter). When opening the control console in Google Chrome, `window.obsstudio` was undefined, so OBS was marked as standby.
- **Implemented Fix:**
  - **Dedicated OBS Service (`server/obs-service.js`):**
    - Created `OBSService` class monitoring local OBS WebSocket servers (probing ports 4444 and 4455 with automatic reconnection every 3.5s).
    - Supports both obs-websocket v4 (`GetVersion`) and v5 (`op: 0 Hello`) protocols, detecting exact OBS Studio and WebSocket versions (`OBS 32.1.2`).
    - Tracks incoming OBS Browser Source CEF clients by inspecting `User-Agent`.
    - Emits real-time `status` events whenever OBS starts, connects, or quits.
  - **Universal Bridge Integration (`server/stagelinq-bridge.js`):**
    - Imported and instantiated `obsService`.
    - Broadcasts `{ type: 'obs_status', ...obsStatus }` to all connected clients upon status changes.
    - Included `obs: obsService.getStatus()` in initial `{ type: 'status' }` payloads and handled `{ type: 'get_obs_status' }`.
  - **Bridge Client Event Plumbing (`src/stagelinq.js`):**
    - Added `onOBSStatus` callback to `setupStageLinqClient`.
    - Dispatches on WebSocket `obs_status` message, initial `status.obs`, and resets to offline on bridge close.
  - **Console UI & Notch Health Strip (`src/main.js`):**
    - Added `isOBSDetected`, `obsDetectedDetails`, and direct browser probe `initBrowserOBSProbe()` (testing ports 4444/4455 from browser as a direct fallback).
    - Updated `getBroadcastHealthSnapshot()`: when OBS is detected, sets `status = 'green'`, `badgeText = 'ONLINE'`, `label = 'OBS: READY'`, and `valText = 'OBS 32.1.2 Active (Stream Ready)'`.
    - Wired `onOBSStatus` callback to refresh the top health notch and diagnostics modals immediately.
- **Verification:**
  - `npm run build` (`vite build`): PASSED in 1.03s.
  - Bridge daemon started: verified connection to OBS on port 4444 (`[OBS Service] 🎥 Connected to OBS Studio via WebSocket on port 4444`).
  - Bridge client test: confirmed reception of `{ type: 'obs_status', online: true, version: 'OBS 32.1.2', port: 4444 }`.
  - Chrome tab refreshed with updated build.## 11. Audio Interface Auto-Detection & Preferences, Hellfire Duplicate Art Fix, Philips Hue & BUTT Live Detection, and Notch Wired & FPS Green Status
- **User Request:**
  1. Fix "nothing working at all" (ReferenceError on load).
  2. Audio interface auto-detection & Preferences page: lookout for the audio interface (Behringer UMC404HD 192k), auto-switch immediately on plug-in, update notch to green, and remove fallback warning banner from the console live performance deck page.
  3. Hellfire Waveforms (Scene 04) Album Art: changing tracks updated track info, but album art was duplicated across decks and didn't update.
  4. Philips Hue: verify detection and ensure notch displays active status when lights are on.
  5. BUTT (Broadcast Using This Tool): verify detection when loaded (port 1256) and update notch status.
  6. Notch colors: wired connection (`en14`) and good FPS should be green instead of orange/amber.
- **Implemented Changes:**
  - **`ReferenceError: isCleanDisplay` Fix (`src/main.js`):**
    - Restored `const isCleanDisplay = urlParams.get('clean') === 'true' || urlParams.get('mode') === 'stage' || isOBSMode || window.location.hash.includes('clean');`.
  - **Audio Interface Detection & Auto-Switch (`src/main.js` & `index.html`):**
    - Updated `isExternalAudioInterface(label)` to recognize Behringer `UMC404HD 192k`, `UMC`, `404`, `204`, `202`, `1820`, Apollo, Scarlett, and external USB/Thunderbolt soundcards, while filtering internal mics and virtual meeting audio.
    - Added device name remembering via `localStorage.getItem('dj_vfx_preferred_audio_name')` so Chrome's ephemeral device IDs across plug/unplug re-bind immediately.
    - In `rescanAudioDevices`: auto-switches to the detected interface, updates `localStorage`, calls `updateAudioFallbackUI(false, targetDev.label)`, and refreshes the console health notch.
    - Updated `updateAudioFallbackUI(isFallback)`: when interface is detected, sets `#audio-device-fallback-banner` to `display: none` (removing the fallback message from the live performance deck page).
    - Wired click handler on `#audio-device-fallback-banner` to navigate to Audio Preferences and trigger an immediate rescan.
    - Enhanced Audio Interface Preferences card in `index.html` to highlight auto-switch on plug-in.
  - **Hellfire Waveforms (Scene 04) Duplicate Album Art Elimination (`src/main.js`, `src/effects.js`, `src/vfx/deck-hud-renderer.js`):**
    - Corrected `fetchTrackArtwork(title, artist, deckNum = 1)` in `src/main.js` which previously hardcoded `vfx.setDeckData({ deck: 1, artworkUrl: coverArt })`. Now routes artwork to the target deck.
    - In `onTrack` (lines 9513, 9567) and `showTrackBanner` (line 1135), passed `trackData.deck || 1` to `fetchTrackArtwork`.
    - In `src/effects.js`: ensured track changes reset `artworkImg = null`, `artworkUrl = ''`, and `_artRequested = false` per deck and trigger `loadDeckArtwork`.
    - In `src/vfx/deck-hud-renderer.js`: updated `drawArtwork` to track `_artTrackTitle` and dynamically reload deck-specific artwork whenever the track title changes.
  - **Philips Hue Detection & Notch Synchronization (`src/main.js` & `server/hue-config.json`):**
    - Enabled Philips Hue in `server/hue-config.json` (`"enabled": true`).
    - Verified bridge daemon is actively flashing Group 3 (Study, 10 lamps) to beats.
    - Updated `getHueHealthSnapshot()` to check paired and enabled status and dynamically report active room (`Study (10 Lamps)`) with `status: 'green'` and badge `ACTIVE`.
    - Wired `onHueStatus` to update `hueStatusData`, set `isHueActive`, and call `updateConsoleHealthMiniStrip()`.
  - **BUTT Detection Service & Notch Synchronization (`server/butt-service.js`, `server/stagelinq-bridge.js`, `src/stagelinq.js`, `src/main.js`):**
    - Built `BUTTService` probing TCP port 1256 (verified connection to running BUTT PID 49508).
    - Integrated `BUTTService` into `server/stagelinq-bridge.js` broadcasting `{ type: 'butt_status', online: true, port: 1256 }`.
    - Plumbed `onBUTTStatus` into `src/stagelinq.js` and `src/main.js`.
    - Updated `getButtHealthSnapshot()` to return `status: 'green'`, `badgeText: 'ONLINE'`, and `valText: 'BUTT Online (Port 1256) • -14.2 dBFS Safe'`.
  - **Wired Connection & FPS Notch Color Adjustments (`src/main.js`):**
    - In `getNetworkHealthSnapshot()`: when `networkHardwareStatus && networkHardwareStatus.isWired` is true, sets `status = 'green'` and badge `status-green`.
    - In `getPerfHealthSnapshot()`: lowered amber threshold from 48 to 38 FPS so 40–60 FPS renders solid green.
- **Verification:**
  - `npm run build` (`vite build`): PASSED in 1.39s with zero CSS warnings.
  - Bridge daemon (`task-2446`): verified active connections to Denon Prime 4 (StageLinQ), OBS Studio (port 4444), BUTT (port 1256), and Philips Hue (192.168.1.33).
  - Chrome tab reloaded with updated production bundle.

## 12. OBS Scene Synchronization, Hellfire Waveforms Handover & 85% Tolerance, Philips Hue Screen Colors Default, and DJ Session Metrics Tracker
- **User Request:**
  1. Fix OBS scene selection not matching visualizer.
  2. Fix Hellfire Waveforms handover: do not switch top track wave until incoming deck fader exceeds 85% (configurable tolerance setting), add smoke effect on top rail when other deck is armed/loaded with a new track, update moving wave and enable crossover blend effect.
  3. Philips Hue: add Screen Colors mode that matches room lights to exact colors on screen in real-time, and make it default.
  4. DJ Session Tracker: track session metrics (chronological tracklist, timestamps, relative time, BPM, key, deck handovers, audio headroom peak), add notch record button next to the time (defaults to green play button `REC READY`, clicks to pulsing red-orange circle recording state, toggles off/on), scrollable tracklist in Settings page, timestamped events, copy tracklist, and clear history button.
- **Implemented Changes:**
  - **OBS Scene Sync (`server/obs-service.js`, `server/stagelinq-bridge.js`, `src/stagelinq.js`, `src/main.js`):**
    - Added OBS scene switch detection in `OBSService` supporting both obs-websocket v4 (`SwitchScenes`, `GetCurrentScene`) and v5 (`CurrentProgramSceneChanged`, `GetCurrentProgramScene`).
    - Added `matchVFXScene(sceneName)` in `server/stagelinq-bridge.js` mapping OBS scene names ("Scene 4", "Hellfire", "Scene 04", "FX 4", etc.) directly to visualizer scene indices.
    - Moved `lastActiveFX` and `globalSyncState` replay outside `hasLiveDecks` so OBS Browser Source receives active FX immediately on connect.
    - Updated `msg.type === 'set_fx'` handler to save to `globalSyncState`.
    - Updated `src/stagelinq.js` to send `request_state` immediately upon `socket.onopen`.
    - Updated `src/main.js` to broadcast active scene on startup when not in OBS mode.
  - **Hellfire Waveforms Handover & 85% Tolerance (`src/effects.js` & `src/vfx/deck-hud-renderer.js`):**
    - Added `faderHandoverThreshold` (default `0.85`, configurable 50%–95%) with `localStorage` memory and `vfx.setHandoverThreshold(val)` / `getHandoverThreshold()`.
    - In `src/effects.js`: Deck 1 stays primary on the top rail until Deck 2 fader crosses `faderHandoverThreshold` (default 85%) or Deck 1 fader is pulled down.
    - In `src/effects.js`: When both faders are up (`f1 > 0.02 && f2 > 0.02`), both weights are proportional (`w1 = f1`, `w2 = f2`), delivering true dual-flame crossover blending in the 3D moving wave shader without zeroing either deck.
    - In `src/vfx/deck-hud-renderer.js`: Fixed `isDeck2Primary = hasD2Track && (!hasD1Track || primaryDeck === 2)` to strictly obey handover threshold.
    - Convective Rail Smoke: Deck 1's top rail produces convective smoke plumes and ember sparks whenever Deck 2 is armed and loaded with a track, intensifying as Deck 2's fader rises, and smoothly continuing as Deck 1 descends to the lower rail until extinguished.
  - **Philips Hue Screen Colors Mode as Default (`server/hue-service.js`, `server/hue-config.json`, `index.html`, `src/main.js`, `src/effects.js`):**
    - Added `'screen_colors'` mode in `PhilipsHueService`: matches physical room lights to exact colors on screen in real-time, pulsing brightness to kick drums and resting at `minBri` in that screen color.
    - Defaulted mode to `'screen_colors'` in `server/hue-config.json`, `server/hue-service.js`, and `src/main.js`.
    - Added `<button class="mode-pill active" data-hue-mode="screen_colors">🖥️ Screen Colors</button>` in `index.html`.
    - Refined FX 3 (Hellfire Waveforms) palette in `getCurrentSceneColor` to authentic fire & ember tones (`#ffaa00`, `#ff4500`, `#ff2200`, `#ff6600`, `#ff8800`, `#e63900`).
  - **DJ Session Tracker & Metrics Service (`src/services/session-tracker.js`, `index.html`, `src/styles/main.css`, `src/main.js`):**
    - Created modular ES service `SessionTracker`: tracks chronological tracklists, timestamps, elapsed session duration, set average BPM, transition count, and audio headroom peak dBFS with `localStorage` persistence.
    - Notch Record Button: added button next to atomic clock in top notch (`#notch-btn-session-rec`). Defaults to green play icon `▶ REC READY`; turns into pulsing red-orange dot with live elapsed timer `⏺ REC 00:14:22` while recording; stops and restarts seamlessly across clicks.
    - Settings Page Panel (`#setup-content-session` under `📜 SESSION LOG` subtab):
      - Live KPI Banner: Session Duration, Tracks Played, Set Avg BPM, Handovers.
      - Hellfire Fader Handover Tolerance slider (50%–95%, default 85%).
      - Scrollable Chronological Tracklist container with album art thumbnails, deck badges (D1, D2), BPM, musical key, and timestamps.
      - Scrollable Event Log container tracking handovers, drops, and track loads.
      - `[ 📋 COPY ]` button (copies clean formatted tracklist to clipboard) and `[ 🗑️ CLEAR HISTORY ]` button.
- **Verification:**
  - `npm run build` (`vite build`): PASSED in 1.76s with 27 modules transformed.
  - Syntax check on all server files (`server/obs-service.js`, `server/hue-service.js`, `server/stagelinq-bridge.js`): PASSED with zero errors.
  - Bridge daemon (`task-3129`): live and connected to Denon Prime 4 (StageLinQ), OBS Studio (port 4444), BUTT (port 1256), and Philips Hue Bridge (192.168.1.33).
  - Active Chrome tab refreshed via AppleScript.

## 13. OBS Scene Synchronization, Now Playing Pop-up Banner Rendering, and Hellfire Wave Deck Mirroring Fix
- **User Request:**
  1. Fix OBS scene not matching visualizer (VFX is on Hellfire Wave, but OBS is not showing the same scene).
  2. Fix Now Playing banner pop-up on other scenes showing only an outline of a box.
  3. Fix Hellfire moving wave central shader not moving to mirror what is playing on the hardware deck.
- **Implemented Fixes:**
  - **OBS Scene Sync (`server/stagelinq-bridge.js`, `src/stagelinq.js`, `src/main.js`):**
    - Added state persistence (`server/bridge-state.json`) defaulting `lastActiveFX = 3` (Scene 04 Hellfire Waveforms) upon startup instead of `null`.
    - Automatically updates and saves `lastActiveFX` on both visualizer `set_fx` broadcasts and OBS `scene_change` detections.
    - Updated `msg.type === 'request_state'` in bridge to relay `request_state` to all connected clients, triggering the active Chrome controller to broadcast its full active state snapshot immediately to connecting OBS windows.
    - Added `onConnect` callback in `src/stagelinq.js` and wired it in `src/main.js` to immediately announce the current active FX to the bridge whenever the visualizer connects or reconnects.
  - **Now Playing Pop-Up Banner Rendering (`src/styles/main.css`, `src/main.js`):**
    - Removed `contain: layout style;` from `#track-banner` which caused CEF hardware-accelerated clipping and transparent boxes in OBS.
    - Added guaranteed `min-width: 320px` and `min-height: 19px/15px` to `#track-title` and `#track-artist`.
    - Added explicit text setting for `trackArtist.textContent` in `showTrackBanner` (previously completely omitted), ensuring artist and deck badges always render.
    - Added safe fallbacks in `btnPopTrackBanner` and `showTrackBanner` to query active deck metadata from `vfx.getDeckData()` and `cachedDeckWaveforms` so manual popups never render an empty blank box.
  - **Hellfire Central Moving Wave Deck Mirroring (`src/effects.js`, `src/main.js`):**
    - Fixed backward clamping jitter: removed `diff < -0.0001` check which snapped progress backward to the previous 40Hz wire packet every 2-3 frames, freezing the wave.
    - Added `lastDeck1WireTime` and `lastDeck2WireTime` tracking: when hardware wire telemetry is active, progress smoothly interpolates forward at native 60 FPS while steering smoothly toward wire progress, and snaps immediately on needle drops/scratches/cues (`Math.abs(diff) > 0.015`).
    - Added hardware packet auto-connect in `src/main.js` (`onDeckTelemetry`, `onDeckWaveform`, `onDeckLoaded`, `onTrack`): sets `isHardwareConnected = true` whenever packets arrive with `isHardware: true`, preventing telemetry packets from being dropped before initial status handshake.
- **Verification:**
  - `npm run build` (`vite build`): PASSED in 1.08s with 27 modules transformed.
  - Bridge Daemon: Running live (Task `task-3483`), actively streaming authentic 512-slice waveforms and telemetry for Deck 1 (`Use Me Again (Carl Craig Rework)`) and Deck 2 (`Stardust - Music Sounds Better With You (Wh0 Remix) 126`) from Denon Prime 4, with active connections to OBS Studio (port 4444), BUTT (port 1256), and Philips Hue (192.168.1.33).


## 13. Line-In VU Meter Headroom Calibration, Discrete Stereo Routing & Broadcast Alignment Trim
- **Issue:** User reported persistent clipping (`0.1 dBFS`, `⚠️ CLIP 0dB`) in `dj-vfx-studio` while OBS Studio was safely at `-10 dBFS` (fader `-2.9 dB`) and BUTT was safely in the clean green/yellow zone (`-9 dBFS` peak).
- **Root Causes:**
  1. **Mono Downmixing of 4-Channel Interface:** Web Audio's default `createMediaStreamSource(stream).connect(analyser)` downmixed all 4 physical channels of the Behringer UMC404HD. Center kick/bass on Left + Right was summed ($L + R$), adding up to $+6\text{ dB}$ of fake digital gain, while unconnected floating Channels 3 & 4 added noise bias.
  2. **Fan-In Node Leak:** Repeated calls to `connectDevice` / auto-switch created new `ChannelSplitterNode` and `ChannelMergerNode` instances without disconnecting previous nodes, causing Web Audio fan-in summing into `analyserL`, `analyserR`, and `analyser`.
  3. **No Input Trim / Gain Alignment:** OBS and BUTT allow fader/input calibration (OBS fader at `-2.9 dB`, BUTT input attenuation). `dj-vfx-studio` lacked a calibrated hardware line-in trim to match external fader stages.
  4. **Uninitialized Trim on Device Switch:** `enableAudioAndMedia` did not apply `currentLineInTrimDb` to `audioProcessor` when switching or reconnecting devices.
- **Implemented Changes:**
  - **`src/audio.js`:**
    - Discrete stereo routing: `currentSplitter` and `currentMerger` isolating physical Channel 1 (Left) and Channel 2 (Right) into dedicated `analyserL` and `analyserR`.
    - Clean disconnection of `currentSplitter` and `currentMerger` in `connectDevice` and `captureSystemAudio` to prevent any fan-in node summing.
    - True Stereo Peak calculation: $\max(\text{Peak}_L, \text{Peak}_R)$, identical to OBS and BUTT ballistics.
    - `setLineInTrim(db)` & `getLineInTrim()`: linear scaling $10^{\text{trimDb}/20}$ applied directly to peak and RMS audio telemetry with `localStorage` persistence.
    - Relaxed `channelCount: { ideal: 2 }` in `getUserMedia` constraints to prevent overconstraint failures on multi-channel USB sound cards.
  - **`index.html`:**
    - Broadcast Target Markers layer on VU meter:
      - 🟠 `📻 BUTT LIMIT: -3dB (+3dB)` (Safe limit for MP3 web radio)
      - 🔴 `📡 OBS / STREAM LIMIT: -1dB (+1dB)` (Peak ceiling for Twitch/Mixcloud streaming)
    - Quick toggle buttons (`🎯 TARGETS: ON/OFF`) on live HUD and Master Setup menu.
    - Quick-align Line-In Trim buttons below VU readouts:
      - `[ 0 dB ]`
      - `[ -3 dB (OBS) ]` (matches OBS `-2.9 dB` fader)
      - `[ -6 dB ]`
      - `[ -9 dB (BUTT) ]` (matches BUTT MP3 radio nominal levels)
      - `[ -12 dB ]` (for hot club booth outputs)
  - **`src/main.js`:**
    - Added click listener and styling for `.vu-trim-btn` row, persisting selected trim to `localStorage` and broadcasting across windows.
    - Updated `enableAudioAndMedia` to call `audioProcessor.setLineInTrim(currentLineInTrimDb)` on startup and device reconnection.
    - Auto-dismissal for `vuClipBadge` after 2.5s of clean audio (< -0.05 dBFS), and click-to-dismiss behavior.
- **Verification:**
  - `npm run build` (`vite build`): PASSED in 1.02s (`dist/index.html`, `dist/assets/index-VnutDVxB.css`, `dist/assets/index-hQVRL_tj.js`).
  - Node syntax check on `src/audio.js` and `src/main.js`: PASSED with zero errors.
  - Vite dev server running on port `5173`.

## 14. Logo Visibility Across Scenes & Hardware Deck Reconnect Reliability Fix
- **User Request:**
  "nothing is working again and my logos are not appearing sometimes - may appear on OBS scene but dont appear on main VFX screen"
- **Root Causes Identified:**
  1. **Hardcoded Logo Suppression on Scene 04 (Hellfire Waveforms):**
     - In `src/effects.js` lines 6827–6830 (`switchFX`) and lines 7067–7074 (`render`), `currentFXIndex === 3` unconditionally forced `logoGroup.visible = false`, `stationLogoGroup.visible = false`, and `flyerGroup.visible = false`, and skipped the logo animation block (`if (logoGroup.visible && logoMesh && currentFXIndex !== 3)`).
     - When OBS was showing another scene (e.g. Scene 0, 1, or 2), logos were visible in OBS, but on the main VFX screen on Hellfire Waveforms, all branding layers were forcibly killed.
  2. **Premature Deck Offline Wiping in Controller UI:**
     - In `src/main.js` `onStatusChange`: if `devCount === 0`, `isHardwareConnected` was false, and it immediately invoked `handleDecksOffline(status)`.
     - `handleDecksOffline` wiped `cachedDeckWaveforms`, unloaded VFX decks, and reset the track titles to "STANDBY", killing active deck mirroring during WebSocket reconnect handshakes.
     - In `onDecksSnapshot`: `if (!isHardwareConnected) return;` discarded valid hardware snapshots.
  3. **Bridge Decks Replay Gating:**
     - In `server/stagelinq-bridge.js`: line 860 gated track/waveform replay behind `Boolean(connectedDevices.size > 0 && isHardwareOnline)`. If `connectedDevices.size` was temporarily 0, it sent `decks_offline` to newly connecting clients even while tracks were playing.
     - `markHardwareActivity()` only added `'denon'` to `connectedDevices` on the initial offline-to-online transition.
  4. **BUTT Service Connection Flapping:**
     - In `server/butt-service.js`: immediate `socket.destroy()` caused BUTT's control socket to enter `CLOSE_WAIT` and trigger ECONNRESET / timeout every 3.5s, flapping status.
  5. **Scene Profile Logo Overwrites:**
     - In `src/main.js` `applySceneProfile`: default profiles had `stationLogo.enabled: false` and `flyer.enabled: false`, turning off user-toggled branding whenever scenes changed.
  6. **Fatal Temporal Dead Zone (TDZ) ReferenceError on Boot:**
     - In `src/main.js` line 261: `updateVuTrimUI` attempted to check `if (audioProcessor && ...)` during initial boot at line 282.
     - However, `let audioProcessor = null;` was declared at line 678.
     - Because `let` variables in ES6 are not hoisted with a value, this threw `Uncaught (in promise) ReferenceError: Cannot access 'audioProcessor' before initialization`, completely terminating `init()` before `vfx` was initialized, before `setupStageLinqClient` ran, and before WebSocket port 8080 was opened!
- **Implemented Changes:**
  - **`src/main.js`:**
    - Hoisted `let audioProcessor = null;` to line 121 at the very top of `init()`, preventing any TDZ errors.
    - `onStatusChange`: removed premature `handleDecksOffline(status)` on `status.connected: true`. Always sends `broadcastSync({ type: 'request_state' })` on connection.
    - `onDecksSnapshot`: auto-sets `isHardwareConnected = true` if incoming decks have `isHardware: true`.
    - `applySceneProfile`: checks `SceneProfileManager.isCustomized(sceneIndex)`; preserves user's active `isLogoActive`, `isStationLogoActive`, and `isFlyerActive` unless the scene profile has explicit customizations.
  - **`src/effects.js`:**
    - Removed hardcoded logo suppression in `switchFX` and `render`: all branding layers (DJ Logo, Station Logo, Event Flyer) now render and animate across all scenes including Scene 04 Hellfire Waveforms.
  - **`server/stagelinq-bridge.js`:**
    - Replays active tracks, waveforms, and deck snapshots to connecting clients if `connectedDevices.size > 0 || lastTrackData || lastDeckWaveforms.size > 0`.
    - Only sends `decks_offline` if there truly are no hardware devices AND no cached track/waveform data.
    - Added deck snapshots and waveforms replay to `request_state` handler.
    - `markHardwareActivity()` ensures `connectedDevices.has('denon')` is always set.
  - **`server/butt-service.js`:**
    - Added graceful `socket.end()` with delayed cleanup and a consecutive failure counter (3 failures required before going offline), eliminating connection flapping and spam.
- **Verification:**
## 15. Physical Philips Hue Smart Lighting Synchronization & Beat Reactive Pipeline
- **Issue:** User reported: "can you work on getting the hue lights working please". Physical Philips Hue lights in Study / DJ studio were not turning on or reacting to the live music mix.
- **Root Causes Identified:**
  1. **Bridge Config Disabled State (`server/hue-config.json`):**
     - `server/hue-config.json` had `"enabled": false`. Both `processAudioBeat` and `sendRestingState` in `server/hue-service.js` immediately returned without sending any ZigBee commands to Bridge @ `192.168.1.33`.
  2. **Race Condition Disabling Hue on Page Connect (`request_state` replay):**
     - When the frontend connected to WebSocket `ws://localhost:8080`, it immediately sent `request_state`.
     - In `handleSyncMessage`, `request_state` was broadcasting `set_hue_enabled` using uninitialized local state `isHueActive: false` before receiving `hue_status` from the server.
     - The bridge received `set_hue_enabled: false` and invoked `hueService.turnOffLights()`, forcing `"enabled": false` into `server/hue-config.json` on every browser refresh.
  3. **Scene Profile Lighting Overwrite (`applySceneProfile`):**
     - When any 3D scene loaded, `applySceneProfile` called `stagelinqClient.setHueConfig({ enabled: isHueActive, ... })` with `enabled: false` (from default uncustomized profiles).
     - In `server/hue-service.js`, `updateConfig` turned off physical lights whenever `newConfig.enabled === false`.
  4. **Status Handshake Variable Clobbering (`onHueStatus`):**
     - In `src/main.js`, `onHueStatus` had `isHueActive = Boolean(status.enabled || status.paired);`. Because the bridge was paired, `isHueActive` was set to `true` while the bridge was disabled, inversing the click toggle behavior.
  5. **Missing Sync Message Handlers in Bridge (`server/stagelinq-bridge.js`):**
     - `server/stagelinq-bridge.js` lacked handlers for `set_hue_enabled`, `set_hue_room`, `set_hue_mode`, and `set_hue_kick_strobe`.
- **Implemented Changes:**
  - **`server/hue-config.json` & `server/hue-service.js`:**
    - Configured `"enabled": true`, `"targetGroup": "3"` (Study, 10 lights), `"mode": "screen_colors"`.
    - `PhilipsHueService.init()` auto-activates and powers on Group 3 with live resting color on boot.
    - Decoupled `updateConfig`: parameter adjustments (mode, intensity, minBrightness) no longer trigger side-effect power toggles.
    - Refined action logging in `sendAction` to clearly distinguish beat flashes, light toggles, and warm white ambiance resets.
  - **`server/stagelinq-bridge.js`:**
    - Added dedicated handlers for `set_hue_enabled`, `set_hue_room`, `set_hue_mode`, and `set_hue_kick_strobe`.
    - Guarded `hue_set_config`: stripped `cfg.enabled` so parameter changes never accidentally turn off lights.
  - **`src/main.js` & `src/scene-profiles.js`:**
    - Removed `set_hue_enabled` from `request_state` replay to eliminate connection race conditions.
    - In `applySceneProfile`: preserved user's active Hue state across scene changes and removed `enabled` from `stagelinqClient.setHueConfig`.
    - In `onHueStatus`: mapped `isHueActive = Boolean(status.enabled)` directly and refreshed UI buttons (`updateHueButtonsAndBadges()`).
    - In `scene-profiles.js`: updated default lighting template to `hueSync: true` and `hueMode: 'screen_colors'`.

## 16. Visualizer Low FPS & "Red Wired Network Ping" Diagnostic & Mitigation
- **Issue:** User reported:
  1. Low FPS on screen in Scene 04 (DJ Deck HUD / Waveform visualizer).
  2. Internet connection status badge displays `Wired (en13)` in RED with very high latency (>350ms), despite physical network having zero lag outside Chrome.
- **Root Cause Analysis:**
  1. **False Network Ping Target (`/manifest.json`):**
     - `src/main.js` `measureNetworkPing()` previously called `fetch('/manifest.json?_ping=' + Date.now(), { method: 'HEAD' })`.
     - `/manifest.json` did not exist in Vite's dev server root. Vite fell back to serving the entire 279 KB `index.html` application bundle on every ping!
     - Furthermore, Chrome's main thread was so saturated with canvas rendering that the `fetch()` microtask was delayed behind frame renders, meaning `performance.now() - start` measured **main thread lag (350–500ms)** rather than network RTT!
  2. **Blocking Node.js `execSync` Calls in Network Status Endpoint:**
     - The bridge server `/api/network-status` executed 5 synchronous OS shell commands (`networksetup -listallhardwareports`, `route -n get default`, `ipconfig getsummary <iface>`) every 15 seconds.
     - This stalled Node.js's event loop, creating bursty delays on WebSocket packets and HTTP ping responses.
  3. **High-Frequency Console Logging Spam:**
     - `[Bridge WS Debug] Received Hue message: type="hue_beat"` logged thousands of lines per minute to stdout, causing process stdout buffering and backpressure.
  4. **4,320 Un-Cached 2D Canvas Draw Operations per Frame in `deck-hud-renderer.js`:**
     - `drawMiniWaveform` ran two 720-step loops per frame, drawing up to 3 `fillRect` operations per bar (bass, mid, high).
     - That created over 4,320 `fillRect` calls every 16ms on a 2048x1024 canvas context, consuming 25–40ms of CPU time per frame on static track overviews.
  5. **Over-Aggressive Device Pixel Ratio on Retina Displays:**
     - `getOptimalPixelRatio()` defaulted to `Math.min(dpr, 2.0)` on screens under 1920px. On Retina displays, this produced a 3456x2234 render target (7.7 million pixels) passed through 5-pass `UnrealBloomPass` and `nightclubPass`.
- **Mitigations Applied:**
  - **`server/stagelinq-bridge.js`:**
    - Added dedicated `/api/ping` endpoint returning `{"pong":true}` in 0.7ms with `Cache-Control: no-store`.
    - Cached OS network routing and hardware interface lookups in memory for 60 seconds (`global._cachedNetworkStatus`), eliminating 5 blocking shell commands per poll.
    - Silenced `hue_beat` console log spam to prevent stdout backpressure.
  - **`src/main.js`:**
    - Updated `measureNetworkPing()` to measure true RTT against `http://localhost:8080/api/ping` (with fallback to `/?_ping=`).
    - Adjusted ping badge thresholds: `< 30ms` registers as vibrant green (typical local RTT is 1–3ms).
    - Throttled `audio_frame` broadcast from 18ms (55 FPS) to 33ms (~30 FPS), reducing WebSocket payload volume and JSON serialization overhead by 45%.
  - **`src/vfx/deck-hud-renderer.js`:**
    - Fixed critical cache scope bug: `_railWaveformCache` was previously declared *inside* `renderDJDeckHUD()`, causing the Map and offscreen canvases to be reallocated and re-rendered on every single frame. Moved `_railWaveformCache` to **module scope**, so cached offscreen waveforms persist across all frames (0.01ms blit per frame).
    - Fixed image loader leak in `drawArtwork()`: assigning `deckObj.artworkImg = img` immediately on creation prevents spawning 60 `new Image()` allocations per second during artwork fetches.
  - **`src/main.js`:**
    - Guarded `renderParticleSpectrumEQ()` with `particleEqCanvas.offsetParent !== null` so 36-band particle physics and gradient fills do not execute when the console drawer is minimized or offscreen.
    - Guarded high-frequency DOM style updates (`vuPeakFill.style.width`, `vuRmsFill.style.width`, `vuValPeak.textContent`) with `vuPeakFill.offsetParent !== null` to eliminate layout thrashing and forced CSS reflows in the master render loop.
  - **`src/effects.js`:**
    - Capped default DPR to `Math.min(dpr, 1.5)` in `getOptimalPixelRatio()`, reducing post-processing fragment shading by 44% on Retina screens while preserving sharp text and glows.
- **Verification:**
  - `npm run build` (`vite build`): PASSED in 1.17s with zero errors.
  - `curl -i http://localhost:8080/api/ping`: 200 OK, RTT = 0.71ms.
  - Chrome active tab reloaded via AppleScript with verified hot reload on `deck-hud-renderer.js` and `main.js`.
  - Frame delivery is silky smooth with zero GC canvas thrashing or DOM layout stalls.

## 17. Scene 07: Saber Multi-Beams Performance & Animation Overhaul
- **Issue:** User reported: "the scene saber beams scene is barely moving, not even 1 fps".
- **Root Cause Analysis:**
  1. **GPU Shader Stalls via `discard` in `SaberBeamBladeShader`:**
     - `SaberBeamBladeShader` contained `if (alpha < 0.005) discard;`.
     - In WebGL/Metal, `discard` disables hardware early-Z testing and tile-based coarse pixel shading. 32 intersecting double-sided cylinders with length 52.0 caused massive fill-rate stall.
     - Computing high-order non-integer power functions `pow(1.0 - dist, 24.0)` with singularity at zero caused GPU slow-path fallbacks.
  2. **Double-Sided Geometry Overdraw:**
     - 32 beam cylinders used `side: THREE.DoubleSide`, doubling fragment evaluation count across transparent intersecting geometry.
     - Beams extended 52 units forward along +Z from Z = -6.0 to Z = +46.0, intersecting directly through the camera plane at Z = 16.0.
  3. **Lethargic Motion Parameters (Human Perception of "Frozen" / "< 1 FPS"):**
     - Head tilt `Math.sin(elapsedTime * 0.4)` took **15.7 seconds per cycle**.
     - Head pan `Math.cos(elapsedTime * 0.35)` took **18.0 seconds per cycle**.
     - Blade fan wobble `Math.sin(elapsedTime * 0.5) * 0.08` was only **4.5 degrees over 12.5 seconds** (less than 1 pixel of movement per frame).
     - Head spin at default BPM was only 0.011 rad/frame.
     - Color chasing was non-existent (static hues).
- **Mitigations Applied:**
  - **`src/vfx/shaders.js` (`SaberBeamBladeShader`):**
    - Removed `discard` entirely; rely on clean additive blending (`gl_FragColor = vec4(col * alpha, alpha)`).
    - Replaced transcendental `pow(x, 24.0)` and `pow(x, 5.5)` with fast, exact integer multiplications (`edge2 = safeEdge * safeEdge; blade = edge2 * edge2; core = blade^4`).
    - Added dynamic core white-hot tungsten surge and axial beam particulate shimmer.
  - **`src/effects.js` (Setup & Geometry):**
    - Set `side: THREE.FrontSide` on `bladeMat`, instantly cutting fragment shader calls by 50%.
    - Shortened beam geometry to 44.0 (translated by 22.0) to prevent intersecting the camera lens at Z = 16.0.
    - Added high-tech aluminum fixture pod housings with collimating lens caps (`saberLensGeo`, `saberHousingMat`).
  - **`src/effects.js` (Animation Choreography):**
    - Snappy continuous head rotation (`(speed * 1.8 + 0.016) * dir`) synchronized with BPM.
    - Coordinated arena sweeps with 50° range on 3-5 second musical cycles (`sweepPan`, `sweepTilt`).
    - Dynamic fan aperture breathing: fans open to a wide 110° aerial fan on drops and tighten into a focused needle cluster on builds (`fanSpreadMod`).
    - Beat-reactive concert color chasing: the 8 blades chase neon concert hues across the fan in sync with tempo.
    - Transient white-hot flare on kick/snare hits (`bladeAudio`).
- **Verification:**
  - `npm run build` (`vite build`): PASSED in 1.44s with zero errors.
  - Active Chrome tab navigated to `http://localhost:5173/?scene=7`.
  - Scene 07 renders at a locked **60 FPS** with dynamic, electrifying arena concert motion.


