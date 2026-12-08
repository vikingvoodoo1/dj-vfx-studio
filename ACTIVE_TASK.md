# Completed Milestone: 4-Bank × 16-Pad Touch Deck, Stream Deck API, Launcher Tab & Chrome Performance Fix

## 1. Completed Goal & Delivered Features
- **4-Bank × 16-Pad Touch Deck & Stream Deck Control System**:
  - **Bridge Service & iPad UI** ([server/pad-deck-routes.js](server/pad-deck-routes.js), [server/pad-deck-ui.html](server/pad-deck-ui.html), wired into [server/stagelinq-bridge.js](server/stagelinq-bridge.js)):
    - Standalone zero-WebGL iPad Touch Deck served at `GET /pad` (4 banks: **Bank 1 VFX Scenes**, **Bank 2 Video Scenes**, **Bank 3 DJ Logo**, **Bank 4 Lighting**, swipe left/right + top bank tabs, live BPM/Track header, pinned emergency actions, live ON-AIR tally borders).
    - Stream Deck & Universal REST API on `:8080`: `/api/vfx/pads`, `/api/vfx/pad/:bank/:slot`, `/api/vfx/pad/:slot`, `/api/vfx/bank/:num|next|prev`, `/api/vfx/scene/:id`, `/api/vfx/video`, `/api/vfx/action/:action`, `/api/vfx/status`.
    - Persists user configuration to `server/pad-deck-config.json` (gitignored) and broadcasts live updates via WebSocket.
  - **Console Configurator & Per-Scene / Per-Video Favourite Pickers** ([src/ui/pad-deck-manager.js](src/ui/pad-deck-manager.js), [src/ui/scene-config-cog.js](src/ui/scene-config-cog.js), [src/ui/video-config-cog.js](src/ui/video-config-cog.js), [index.html](index.html), [src/main.js](src/main.js)):
    - Added **`📱 PADS`** quick button on Perform Console + **Setup → `📱 PAD DECK`** sub-tab with QR code, LAN iPad URL, visual 4×4 pad editor, **▶ TEST PAD**, and 1-click Copy Stream Deck URL per pad.
    - Embedded **Section 5: iPad Touch Deck / Stream Deck Favourite** selector inside every Scene ⚙️ Config Cog (Bank 1) and every Video ⚙️ Config Cog (Bank 2).
  - **Native Launcher Pad Deck Tab & Browser Launch** ([mac-launcher/LauncherApp.swift](mac-launcher/LauncherApp.swift), [win-launcher/LauncherApp.cs](win-launcher/LauncherApp.cs), [electron/launcher-manager.cjs](electron/launcher-manager.cjs), [scripts/verify-native-sync.mjs](scripts/verify-native-sync.mjs)):
    - Added dedicated **`📱 Pad Deck`** tab in macOS `DJ VFX Launcher.app` (WKWebView + Copy iPad URL + Open in Chrome / Safari + Reload) & Electron Launcher, plus **`📱 Touch Pad Deck`** button & tray menu item in Windows Launcher.
    - Recompiled `DJ VFX Launcher.app` cleanly via `scripts/build-mac-launcher.sh`.
- **Chrome 7.7 GB RAM / 177% CPU Slowdown Root Cause & Fix**:
  - **Root Cause**: Having two `http://localhost:5173/` tabs open while testing caused duplicate BroadcastChannel + WebSocket delivery of `set_dj_logo_url` / `set_station_logo_url` / `set_flyer_url` on every scene/pad change. `loadLogoMedia`, `loadStationLogoMedia`, and `loadFlyerMedia` in `src/effects.js` recreated `<video>` + `THREE.VideoTexture` without checking if the URL was unchanged or calling `.dispose()` on the previous GPU texture, leaking multi-GB GPU/decoder memory, while both tabs ran full WebGL simultaneously and double-fired `pad_deck_trigger`.
  - **Fixes**:
    1. Added same-URL short-circuit guard + explicit `.dispose()` on previous `THREE.Texture`/`VideoTexture` in `loadLogoMedia`, `loadStationLogoMedia`, and `loadFlyerMedia` ([src/effects.js](src/effects.js)).
    2. Added `document.hidden` WebGL render pause for hidden non-OBS/non-Stage tabs ([src/effects.js](src/effects.js)).
    3. Added `_syncId` deduplication in `broadcastSync` / `handleSyncMessage` and guarded preview `<video>.src` updates ([src/main.js](src/main.js)).
    4. Added active Master tab lease (`dj_vfx_pad_master_lease`) in [src/ui/pad-deck-manager.js](src/ui/pad-deck-manager.js) so only one tab executes `pad_deck_trigger` even if duplicate tabs are open.

---

# Completed Milestone: Hardware Deck Connection Resiliency & Network Deck Scanner

## 1. Goal & Root Causes Resolved
- **Problem**: Starting DJ VFX Studio via the Mac App (`DJ VFX Launcher.app`) sometimes failed to pick up the DJ decks immediately, requiring a manual workaround or restarting.
- **Root Causes Fixed**:
  1. **Bridge `/dev/null` Stdin EOF Suicide (`server/stagelinq-bridge.js`)**: Previously, `if (!process.stdin.isTTY) process.stdin.on('end', () => shutdownBridge(...))` fired immediately when launched by macOS GUI apps (`DJ VFX Launcher.app`, Electron, Finder), because GUI apps inherit `/dev/null` as stdin (a character device, not a TTY or FIFO pipe), causing `stagelinq-bridge.js` to shut itself down milliseconds after binding `:8080`. Fixed to require explicit `DJ_VFX_WATCH_STDIN=1` + `fs.fstatSync(0).isFIFO()`, relying on `SIGINT`/`SIGTERM`/`SIGHUP`, IPC `disconnect`, and `ppid === 1` orphan detection instead.
  2. **Mac Launcher 100% CPU Pipe Spin Loop (`mac-launcher/LauncherApp.swift`)**: `pipe.fileHandleForReading.readabilityHandler` did not clear itself (`handle.readabilityHandler = nil`) on EOF (`data.isEmpty`), causing `DJ VFX Launcher.app` to spin at ~99% CPU whenever a child exited. Fixed in both `ensureBridgeStarted()` and `ensureViteStarted()`, added `terminationHandler` logging, and made `triggerBridgeDeckScan()` wait for `:8080` to bind before probing.
  3. **Launcher Startup Race Guard**: `LauncherApp.swift` opened the display window as soon as Vite (`:5173`) was ready (~200ms) without waiting for the StageLinQ bridge (`:8080`, ~1.5–2.5s) to bind. Now the launcher waits for **both** `:5173` and `:8080` before opening windows, completely eliminating startup race conditions.
  4. **Wi-Fi Broadcast Suppression Bypass & Scan Schema**: Added active ARP scanning (`arp -a`) skipping local host IPs, matching Denon Prime Wi-Fi (`10:2c:6b`) & Ethernet (`00:05:95`) OUIs, merging active StageLinQ devices, and returning both `foundHardware` and `hardwareConnected` in `/api/bridge/scan` and WS `scan_result`.
  5. **Automatic Watchdog Discovery**: Added automatic retries at 3s, 8s, and 16s upon bridge startup if no hardware is yet streaming.
  6. **Interactive Network Deck Scanner**:
     - **Native Mac App**: Added `🔍 Scan for Decks` in the Launcher telemetry bar, macOS Menu Bar status menu (`s`), and Hardware main menu.
     - **Web Console**: Added `🔍 SCAN DECKS` button in the Deck Protocol Sync drawer (`#setup-content-bridge`), `🔍 Scan for Decks` in the Studio Health Diagnostics modal (`#studio-health-modal-backdrop`), and made `#phrase-sync-source` clickable to instantly scan when in audio standby mode.
- **Completed Changes**:
  - `server/stagelinq-bridge.js`: Added `scanForDecks()`, ARP scan, unicast UDP probe, `/api/bridge/scan` REST endpoint, and WS `{ type: 'scan_decks' }` handler with watchdog timers.
  - `mac-launcher/LauncherApp.swift`: Multi-port startup barrier (waits for `:5173` and `:8080`), `triggerBridgeDeckScan()`, UI button in `telemetryBar`, and Menu Bar / Hardware menu items.
  - `src/stagelinq.js`: Added `scanDecks()` and `onScanResult` listener.
  - `index.html`: Added `#btn-rescan-decks` and `#btn-diag-rescan-decks`.
  - `src/main.js`: Wired scan triggers, interactive toast feedback, and auto-status updates.
  - Recompiled macOS Native App (`DJ VFX Launcher.app`).
  - Automated verification: Passed all 53 QA, native sync, and documentation checks.

---

# Active Task: Cyber Cinema OBS Real-Time Video Sync & Decks Connectivity

## 1. Current Active Goal
- **Problem**: Cyber Cinema (Scene 23 / FX 22) was not showing the video on OBS that was showing on the main screen.
- **Root Cause**: While 3D scene index (`set_fx`), DJ logos, flyers, and BPM were synchronized across BroadcastChannel and WebSocket to OBS, **Cyber Cinema video playback (`vfx.playVideoInScene` / `vfx.transitionToVideo`) had zero cross-process sync broadcasting**. When switching to Cyber Cinema on the master console, OBS received the 3D scene switch, but never received the video URL, title, transition, playhead, or pause state.
- **Completed Fixes**:
  1. `src/main.js` (`playVideoItem`): Dispatches `broadcastSync({ type: 'set_cyber_video', url, title, useTransition, transType, transDur, speed, muted, loop, quality, isPaused })`.
  2. `src/main.js` (`handleSyncMessage`): Added handlers for `set_cyber_video`, `set_cyber_video_pause`, `set_cyber_video_speed`, `set_cyber_video_muted`.
  3. `src/main.js` (`request_state` & `selectFX(22)`): Immediately sends current Cyber Cinema video snapshot whenever OBS connects or Scene 23 is selected.
  4. `src/main.js` (`btnVideoPlayPause`): Synchronizes video pause/resume states across windows.
  5. `npm run verify`: Passed all 53 QA, native sync, and documentation checks.

---

# Active Task: Phase 2 (Social Reel Maker) & Phase 3 (Meta Graph API Publisher)

## 1. Project Context & Workspace
- **Repositories**:
  - `dj-vfx-studio` (`/Users/jarikuhanen/agy/dj-vfx-studio`)
  - `jkmclaren-dj-website` (`/Users/jarikuhanen/agy/jkmclaren-dj-website`)
- **Current Git Status**: Both repositories are 100% committed, rebased, and synchronized with `origin/main`.
- **Ecosystem Port Directory**:
  - `:5173` - Vite 3D Visualizer & Widescreen Flight Deck
  - `:8080` - StageLinQ Universal Bridge & Flight Deck Service
  - `:8001` - Waveform Service
  - `:3333` - Website Local Dev

---

## 2. Active Roadmap: Phase 2 & Phase 3

### Phase 2: Social Promo & Reel Maker Lab (9:16 Vertical Video)
1. **Vertical 9:16 Canvas & Viewport Mode**:
   - 1080x1920 portrait canvas generator within VFX Studio / Flight Deck.
   - Preset aspect ratio switcher (16:9 Landscape Stage vs 9:16 Vertical Reel/Story vs 1:1 Feed).
2. **Audio Reactive Waveform & Motion Elements**:
   - Audio snippet preview/scrubber with waveform overlay (integrating with `:8001` or WebAudio FFT).
   - Motion templates: DJ flyer/cover art zoom-pulse, animated kinetic typography (Track, Artist, Event Date).
3. **In-Browser Video Exporter**:
   - `MediaRecorder` API canvas capture stream exporting high-quality MP4 / WebM video clips (15s / 30s / 60s teaser clips).
   - Wired to the `[📱 PROMOTE]` buttons on the Flight Deck DJ sets feed.

### Phase 3: Meta Graph API Instagram & Facebook Publisher
1. **Meta Graph API Service**:
   - Add endpoint in `server/flight-deck-service.js` or dedicated module for Meta Instagram Content Publishing API and Facebook Pages Video API.
   - Configurable tokens (Instagram Business Account ID, Page Access Token, App Secret) saved securely in `.env.local` / local storage.
2. **Flight Deck UI Integration**:
   - Social Publisher modal on the Flight Deck: caption editor, hashtag generator (#drumandbass #dnb #liquiddnb #jkmclaren), schedule date/time or immediate publish.
   - Upload pipeline: temporary local video host or Cloudflare R2 bucket -> Meta Container creation -> status polling (`PUBLISHED` / `FINISHED`).

---

## 3. Reference Files & Architecture
- [FEATURES.md](file:///Users/jarikuhanen/agy/dj-vfx-studio/FEATURES.md) (Roadmap lines 272-276)
- [ECOSYSTEM_ARCHITECTURE_AND_INSTRUCTIONS.md](file:///Users/jarikuhanen/agy/dj-vfx-studio/ECOSYSTEM_ARCHITECTURE_AND_INSTRUCTIONS.md)
- [flight-deck.html](file:///Users/jarikuhanen/agy/dj-vfx-studio/flight-deck.html) (UI with Phase 1 `📱 PROMOTE` buttons)
- [server/flight-deck-service.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/server/flight-deck-service.js)
