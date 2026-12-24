# ⚡ DJ VFX & Web Ecosystem — Architecture & Unified Runbook

This comprehensive guide details the software architecture, runtime topology, networking protocols, and operational procedures across the entire DJ VFX and Web ecosystem:
1. **DJ VFX Studio**: High-performance 3D WebGL visualizer, audio FFT analyzer, StageLinQ telemetry bridge, and stage HUD.
2. **JkMcLaren DJ Website & Flight Deck**: Cloudflare Pages web platform, automated scrapers, and the unified widescreen Flight Deck hub.
3. **Supporting VFX Launchers**: Standalone native applications for macOS (SwiftUI), Windows (.NET C#), and Electron.

---

## 🏛️ 1. High-Level Ecosystem Topology

```mermaid
flowchart TD
    subgraph DJ_Mixer_Hardware ["🎧 Live DJ Hardware & Audio Sources"]
        Denon["Denon Prime Decks (StageLinQ UDP/TCP)"]
        Pioneer["Pioneer CDJ / Rekordbox (UDP Link)"]
        LineIn["Mixer Booth Line-In Audio (PCM 48kHz)"]
    end

    subgraph Native_Launchers ["🖥️ Native Startup Launchers"]
        MacApp["DJ VFX Launcher.app (SwiftUI + WebKit)"]
        WinApp["DJ VFX Launcher.exe (WinForms C#)"]
        ElectronApp["Electron Mode Launcher (Node/Chromium)"]
    end

    subgraph VFX_Studio ["⚡ DJ VFX Studio Engine"]
        Bridge["Hardware Bridge (:8080)\nserver/stagelinq-bridge.js"]
        WaveformSvc["Waveform Service (:8001)\nserver/waveform-service.js"]
        ViteDev["Visualizer Engine (:5173)\nVite + Three.js + WebGL 2.0"]
        StageConsole["Stage HUD Console (568px)\nAlt+1 - Alt+9 Consoles"]
        CleanStage["Clean Stage Output\n?mode=stage&clean=true"]
        OBSStream["OBS Browser Overlay\n?mode=obs&overlay=true"]
    end

    subgraph Flight_Deck ["🚀 JkMcLaren Flight Deck Hub"]
        FlightDeckUI["Widescreen Flight Deck\nhttp://localhost:5173/flight-deck.html"]
        FDSvc["Flight Deck Service\nserver/flight-deck-service.js"]
        Scrapers["Scrapers & Sync\nSoundCloud • Mixcloud • Airtable"]
    end

    subgraph Cloud_Deployment ["☁️ Cloud & Production"]
        GitHub["GitHub Repository\norigin/main"]
        Cloudflare["Cloudflare Pages Edge CDN\njkmclaren.com"]
    end

    %% Connections
    Denon -->|StageLinQ 50010| Bridge
    Pioneer -->|UDP Pro DJ Link| Bridge
    LineIn -->|WebAudio FFT| ViteDev
    Bridge -->|SSE Telemetry & Waveforms| ViteDev
    Bridge -->|PCM / ANLZ| WaveformSvc

    MacApp -->|Spawns & Embeds| FlightDeckUI
    MacApp -->|Probes :5173 & :8080| ViteDev
    WinApp -->|Probes & Launches| ViteDev
    ElectronApp -->|Dual Tab Iframe| FlightDeckUI

    ViteDev --> StageConsole
    ViteDev --> CleanStage
    ViteDev --> OBSStream

    FlightDeckUI --> FDSvc
    FDSvc --> Scrapers
    FDSvc -->|Git Commit & Push| GitHub
    GitHub -->|Auto Build| Cloudflare
    FDSvc -->|Poll build.json| Cloudflare
```

---

## 🎛️ 2. DJ VFX Studio Architecture

### 2.1 WebGL 2.0 & Three.js 3D Visual Engine
- **Master Animation Loop (`src/effects.js`)**: Executes at a locked 60 FPS utilizing `requestAnimationFrame`. Drives camera matrices, volumetric light scattering, disco floor lighting, and particle simulations.
- **23 GPU Shader Scenes (`src/vfx/shaders.js`, `src/vfx/textures-*.js`)**:
  - Volumetric lasers with responsive color fans.
  - Authentic moving-head godray fixtures with volumetric fog.
  - Hellfire DJ Deck Waveforms (Scene 04) with Denon/Pioneer deck telemetry.
  - Cyber Cinema (Scene 23) supporting 10 configurable video loop banks.
- **Audio Reactivity (`src/audio.js`)**: Real-time WebAudio AnalyserNode processing 2048-sample FFTs. Extracts sub-bass energy, mid transients, treble sheen, and auto-calculates BPM transient kicks when decks are idle. Memory is safeguarded via a permanent `0.000001` gain `drainNode` to prevent Chromium AudioFIFO buffer leaks.

### 2.2 Universal DJ Hardware Bridge (`server/stagelinq-bridge.js`)
- Runs as an independent process on port **`:8080`**.
- Auto-discovers Denon DJ Engine OS devices over UDP broadcast (`50010`) and opens StageLinQ TCP state connections (`50011+`).
- Extracts on-the-wire track metadata, elapsed/remaining time, Camelot keys, BPM, track artwork, and fader telemetry.
- Emits Server-Sent Events (SSE) and WebSocket packets to `:5173`.
- Robust anti-orphan lifecycle: traps `SIGHUP`, `SIGTERM`, `SIGINT`, monitors parent process EOF pipes, and checks parent PID to guarantee zero hung background processes.

### 2.3 Stage Console HUD (`src/main.js`, `index.html`)
- Sits in an optimized **568px wide** left-anchored dock (`#hud`) with anti-twitch CSS (`overflow-anchor: none; scrollbar-gutter: stable;`).
- Structured into **9 Dedicated Console Tabs (`Alt+1` to `Alt+9`)**:
  1. `Alt+1` (`perform`): Live Performance Deck (Now Playing strip, Shazam listener, macro faders, master VU).
  2. `Alt+2` (`fx`): Visual FX Bank with 24 FPS live animated thumbnails and scene configuration cogs.
  3. `Alt+3` (`branding`): 3-Layer 3D Branding Engine (DJ Logo, Station Bug, Event Flyer).
  4. `Alt+4` (`nowplaying`): On-screen Stream Broadcast Vinyl & Track Banner.
  5. `Alt+5` (`setup`): 7 wrapped sub-tabs, port diagnostics, full JSON backup/restore, factory reset.
  6. `Alt+6` (`about`): Version info, architecture directory, keyboard shortcuts.
  7. `Alt+7` (`video`): Video loop manager with per-video cogs and duration overrides.
  8. `Alt+8` (`lighting`): Philips Hue smart bulbs & DMX512 universe controls.
  9. `Alt+9` (`tracklist`): 9-column Denon Engine DJ session tracklist with 3-band preview waveforms.
- Quick window popup for Widescreen Flight Deck (`Alt+0` or `[🌐 FLIGHT DECK]`).

---

## 🌐 3. JkMcLaren DJ Website & Flight Deck Architecture

### 3.1 Website Stack (`jkmclaren-dj-website`)
- Built with modern ES tooling, responsive styles, and clean semantic markup.
- Local development server runs on port **`:3333`** (`npm run dev` or `npm run dashboard`).
- Automated data sync scrapers:
  - `fetch-soundcloud.js`: Retrieves latest sets, high-res cover art, and stream URLs.
  - `fetch-mixcloud.js`: Aggregates Mixcloud shows, play stats, and durations.
  - `sync-airtable.js`: Syncs DJ gig schedules and promotional metadata.
- Production Deployment: Hosted globally on **Cloudflare Pages Edge CDN** (`https://jkmclaren.com`).

### 3.2 Widescreen Flight Deck Hub (`flight-deck.html`)
- Served natively by DJ VFX Studio's server at **`http://localhost:5173/flight-deck.html`**.
- Dual-port backend bridge (`server/flight-deck-service.js`):
  - Accessible via port `:5173` (Vite dev middleware) and port `:8080` (Universal Bridge API).
- Features:
  - **Live Edge vs Local Version Comparison**: Compares local git commit and `build.json` against live production at `https://jkmclaren.com/build.json`.
  - **1-Click Sync & Cloudflare Deployment**: Executes scrapers, builds site, creates timestamped commit, pushes to GitHub `origin/main`, and polls until Cloudflare edge is live.
  - **Live Streaming SSE Terminal**: Terminal window showing scraper progress, Vite build outputs, and git logs with clear color-coded statuses.
  - **DJ Sets Promotion Grid**: Multi-column cards with artwork, platform badges, track counts, and `📱 PROMOTE` buttons pre-wired for social reel workflows.

---

## 🖥️ 4. Supporting VFX Launchers Architecture

### 4.1 Native macOS Launcher (`mac-launcher/LauncherApp.swift`)
- Compiled as an Apple Silicon / Intel universal macOS application: **`DJ VFX Launcher.app`**.
- Built with **SwiftUI + AppKit + WebKit + Network framework**.
- **Architecture**:
  - `VFXLauncherController`: ObservableObject managing child processes (`Process`), port probing (`isPortOpen` via non-blocking POSIX sockets on `:5173` and `:8080`), and configuration persistence.
  - **Segmented 2-Tab View**:
    - `[ ⚡ Studio Modes ]`: Displays 8 launch mode cards, telemetry badges, logs drawer, and menu bar switch.
    - `[ 🌐 Website & Flight Deck ]`: Embeds native `WKWebView` (`FlightDeckWebView`) pointing directly to `http://localhost:5173/flight-deck.html` with server boot & external browser controls.
  - **macOS Menu Bar Agent (`NSStatusItem`)**: Lives in the Mac top menu bar with instant mode launching, port health indicators, and quit options.
  - Build script: `scripts/build-mac-launcher.sh` compiles with `swiftc` and ad-hoc codesigns the app bundle.

### 4.2 Native Windows Launcher (`win-launcher/LauncherApp.cs`)
- Compiled with built-in .NET Framework compiler (`csc.exe`): **`DJ VFX Launcher.exe`**.
- Built with **C# WinForms**.
- **Architecture**:
  - `MainLauncherForm`: Manages background processes, non-blocking asynchronous socket probing on `:5173` and `:8080`, and configuration persistence (`~/.dj-vfx-launcher.json`).
  - **UI Layout**:
    - Default Mode Hero Banner with instant `[🌐 Flight Deck]` launcher and `[🚀 Launch Default]`.
    - Live Telemetry Strip with Vite and Hardware Bridge status dots.
    - 2-Column responsive grid of the 8 startup modes with `★ Set Default` and `⚡ Launch`.
  - **Windows System Tray (`NotifyIcon`)**: Features a custom 4-bar neon equalizer icon, right-click menu with mode switching, Flight Deck launcher, and service stop actions.
  - Build script: `scripts/build-win-launcher.ps1` produces zero-dependency standalone `.exe`.

### 4.3 Cross-Platform Electron Mode Switcher (`electron/launcher-manager.cjs`)
- Built into the desktop Electron application (`electron/main.cjs`, `electron/preload.cjs`).
- Accessible via shortcut **`⌘ + Shift + M`** (Mac) or **`Ctrl + Shift + M`** (Windows).
- Features synchronized tab navigation: `[ ⚡ Studio Modes ]` and `[ 🌐 Website & Flight Deck ]` with embedded iframe and secure `shell:openExternal` IPC handler.

### 4.4 Shared Configuration Schema (`~/.dj-vfx-launcher.json`)
All three launchers share the identical JSON configuration file stored in the user's home directory:
```json
{
  "defaultMode": "studio",
  "showInMenuBar": true,
  "keepInMenuBarOnClose": true,
  "autoLaunchDefaultOnOpen": false,
  "projectPath": "/Users/jarikuhanen/agy/dj-vfx-studio",
  "updatedAt": "2026-11-11T16:30:00.000Z"
}
```

---

## 🚀 5. Unified Runbook & Instruction Guide

### 5.1 Quick Start (Development & Mixing)
```bash
# 1. Enter DJ VFX Studio directory
cd /Users/jarikuhanen/agy/dj-vfx-studio

# 2. Start unified dev runner (Vite visualizer :5173 + Hardware Bridge :8080)
npm start

# 3. Open the macOS Native Launcher
open "DJ VFX Launcher.app"
```

### 5.2 The 8 Startup Modes Reference
Launch from the desktop launcher, Electron switcher, or via URL queries:

| # | Mode ID | Title | Purpose | URL / Flag |
| :---: | :--- | :--- | :--- | :--- |
| **1** | `studio` | **Full Studio Mode** *(Default)* | Complete visualizer + 568px HUD console | `http://localhost:5173/` |
| **2** | `stage` | **Clean Stage / Projector** | Zero-HUD, cursor-hidden 3D feed for external screens | `?mode=stage&clean=true` |
| **3** | `dual-rig` | **Detached Controller + Stage** | Master controller on screen 1, clean stage on screen 2 | `?mode=controller` |
| **4a** | `obs` | **OBS Broadcast Feed** | Zero-FOUC clean stream feed for OBS Browser Source | `?mode=obs` |
| **4b** | `obs-overlay`| **OBS Alpha Overlay** | Transparent background overlay for camera compositing | `?mode=obs&overlay=true` |
| **5** | `electron` | **Native Desktop App** | GPU-accelerated window with 2nd-screen stage popout | `npm run electron:start` |
| **6a** | `bridge-only`| **Hardware Bridge Only** | Headless telemetry daemon on port `:8080` (no WebGL) | `npm run bridge` |
| **6b** | `vite-only` | **Visualizer Only** | Standalone 3D visualizer without hardware bridge | `npm run dev:vite` |

### 5.3 Using the Widescreen Flight Deck
1. Open the Flight Deck via:
   - **`DJ VFX Launcher.app`** ➔ Switch to the **`🌐 Website & Flight Deck`** tab.
   - **Studio Console HUD** ➔ Click the **`[ 🌐 FLIGHT DECK ]`** micro-button (or press **`Alt+0`**).
   - **Web Browser** ➔ Navigate to **`http://localhost:5173/flight-deck.html`**.
   - **Website One-Click Script** ➔ Run `jkmclaren-dj-website/launch-flight-deck.command`.
2. To sync music and deploy to Cloudflare:
   - Click **`🚀 1-CLICK SYNC & DEPLOY TO PRODUCTION`**.
   - Monitor live progress in the embedded terminal console.
   - Wait for the edge validation status to confirm `PRODUCTION LIVE`.

### 5.4 Compiling Native Launchers
```bash
# Compile macOS Native App Bundle (DJ VFX Launcher.app)
npm run launcher:build:mac

# Compile Windows Standalone Executable (DJ VFX Launcher.exe)
npm run launcher:build:win

# Compile Both / Package Release Archives
npm run launcher:build
```

### 5.5 Verification & Health Auditing
```bash
# Run complete verification (Studio Health + Native Parity + Documentation)
npm run verify

# Run full production build with post-build parity & documentation checks
npm run build

# Run all 4 suites including Git repository check-in audit
npm run verify:all

# Check git status across both repositories
npm run git:status

# Check in all changes with automated semantic commit
node scripts/git-checkin.mjs "feat: <description>"
```

---

## 🌐 6. Network Ports & Ecosystem Directory

| Port | Protocol | Service / Component | Purpose |
| :---: | :---: | :--- | :--- |
| **`:5173`** | HTTP / WS | **Vite Visualizer & Widescreen Flight Deck** | Serves 3D WebGL scenes, stage HUD, and standalone Flight Deck dashboard (`/flight-deck.html`). |
| **`:8080`** | HTTP / SSE / WS | **StageLinQ Universal Hardware Bridge** | Connects live Denon Prime hardware, Pioneer Link, Philips Hue, OBS, and REST API. |
| **`:8001`** | HTTP / JSON | **Deck Waveforms & Traktor Metadata** | Provides waveform slice pre-rendering and Traktor session telemetry. |
| **`:3333`** | HTTP | **JkMcLaren DJ Website Dev Server** | Standalone local preview server for `jkmclaren-dj-website`. |

---

## 📡 Zero-Rebuild Live Tracklist Push Pipeline (`DJ VFX Studio` → `jkmclaren.com`)

In addition to build-time Mixcloud/SoundCloud/Airtable scrapes via the Flight Deck, live booth tracks stream dynamically to `jkmclaren.com` without triggering any Vite rebuild:

1. **Local Push & Schedule Engine (`server/website-live-push.js` + `server/track-links-service.js`)**: Mounted at `/api/website-live/*` on both `:8080` (Universal Bridge) and `:5173` (Vite dev middleware). Syncs `https://jkmclaren.com/events.json` for London-time schedule detection (`AUTO` default, plus `ON` and `OFF` overrides) and enriches tracks with cover art and verified Traxsource / Beatport (or Spotify / Apple Music fallback) links.
2. **Cloudflare Worker + D1 Edge API (`jkmclaren-dj-website/worker/index.js`)**: Authenticated `POST /api/live/start|track|heartbeat|stop` endpoints (Bearer `LIVE_PUSH_SECRET`) persist live sets into Cloudflare D1 (`live_sets`, `live_tracks`) and automatically archive sets on Stop, scheduled show end (+15m grace), or 20m silence.
3. **Website Frontend (`jkmclaren-dj-website/src/ui/live-tracklist-window.js`)**: Polls public edge-cached `GET /api/live/now` and `GET /api/live/sets`, rendering the live booth tracklist window while on-air, moving finished sets into **Flight Log • Set Tracklists**, and attaching clickable tracklist hot-link icons onto matching **Latest DJ Sets** cards.
4. **Guides**: See [LIVE_WEBSITE_TRACKLIST_PUSH_GUIDE.md](LIVE_WEBSITE_TRACKLIST_PUSH_GUIDE.md) and `../jkmclaren-dj-website/LIVE-TRACKLIST-GUIDE.md`.
