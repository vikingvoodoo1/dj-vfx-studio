# 🤖 Ecosystem Agents, Skills & Automated Health Guardians Guide

This guide details the autonomous quality assurance system, specialized AI subagents, skills, and post-build verification runners protecting the **DJ VFX Studio** and **JkMcLaren DJ Website** ecosystem.

---

## 🎯 1. Overview of the Autonomous Quality System

To ensure nightclub-grade reliability, 60 FPS performance, zero memory leaks, and seamless cross-platform parity across macOS and Windows, the codebase relies on an **automated multi-tiered guardian architecture**:

```mermaid
flowchart TD
    Build["Developer / Build Trigger\n(npm run verify / npm run build)"]

    subgraph Tier1 ["Tier 1: Studio Health Guardians (verify-studio-health.mjs)"]
        T1_1["📦 release-preflight\nModule Syntax & Package Paths"]
        T1_2["🎛️ ui-wiring-verifier\nTabs, Modals, Cogs & Event Handlers"]
        T1_3["🎨 ui-visual-critic\n568px HUD, 9-Col Grid & Anti-Twitch CSS"]
        T1_4["🚀 perf-watchdog\nWebAudio Drain, Hue Throttling & RAF"]
        T1_5["🎧 stagelinq-telemetry-auditor\nHellfire Standby, Waveforms & Enrichment"]
    end

    subgraph Tier2 ["Tier 2: Ecosystem Post-Build Guardians"]
        T2_1["🎛️ native-sync-auditor\nmacOS (Swift) • Win (C#) • Electron Parity"]
        T2_2["📚 doc-guardian\nREADMEs • Guides • Link Integrity • Versions"]
        T2_3["🐙 git-checkin-guardian\nWorking Trees • Untracked Files • GitHub Push"]
    end

    subgraph Tier3 ["Tier 3: Antigravity Skills & Rules"]
        T3_1["modular-architecture\nAnti-Monolithic Standard (150-600 lines)"]
        T3_2["studio-qa-subagents\nContext Hygiene & Subagent Delegation"]
        T3_3["generative_ui\nInteractive Widgets & Artifacts"]
    end

    Build --> Tier1
    Tier1 --> Tier2
    Tier2 --> Tier3
```

---

## 🛡️ 2. Tier 1: Studio Health Guardians (`scripts/verify-studio-health.mjs`)

The Studio Health runner executes **54 automated assertions** in ~1.5 seconds, divided among 5 specialized subagent personas:

### 2.1 📦 `release-preflight` (Syntax & Module Resolution)
* **What it does:** Performs strict syntax validation using `node --check` across all JavaScript/Node modules in `src/` and `server/`.
* **Why it matters:** In an ES module architecture without heavy build bundlers in development, syntax typos or malformed imports can halt the visualizer at runtime during a live DJ set.
* **Checked Modules:**
  - `src/main.js`, `src/effects.js`, `src/audio.js`, `src/stagelinq.js`, `src/scene-profiles.js`
  - `src/ui/scene-config-cog.js`, `src/ui/video-config-cog.js`, `src/ui/particle-eq-2d.js`, `src/ui/scene-thumbnails.js`
  - `src/services/session-tracker.js`, `src/services/media-db.js`, `src/services/dj-profile.js`
  - `src/vfx/shaders.js`, `src/vfx/textures-club.js`, `src/vfx/textures-haunted.js`, `src/vfx/deck-hud-renderer.js`
  - `server/stagelinq-bridge.js`, `server/flight-deck-service.js`, `server/waveform-service.js`, `server/hue-service.js`, `server/obs-service.js`

### 2.2 🎛️ `ui-wiring-verifier` (Interactive UI & Event Wiring)
* **What it does:** Audits DOM button IDs, data attributes, tab panes, and modal bindings in `index.html` and `src/main.js`.
* **Key Checks:**
  1. **Activity Bar Tabs**: Verifies all 9 `.activity-tab[data-tab]` buttons (`perform`, `fx`, `branding`, `video`, `nowplaying`, `tracklist`, `lighting`, `setup`, `about`) have an exact matching `#pane-<tab>` container in the DOM.
  2. **Setup Sub-Tabs**: Verifies all 7 sub-tabs (`master`, `stage`, `audio`, `vutargets`, `obs`, `bridge`, `session`, `profile`) have matching `#setup-content-<subtab>` elements.
  3. **Configuration Cogs**: Asserts that Scene Card Cogs (`.fx-card-cog-btn`), Active Scene Strip Cog (`#btn-active-scene-cog`), and Video Card Cogs (`.video-card-cog-btn`) are wired to their respective modal openers.
  4. **Snapshot Scope Safety**: Guarantees that `getCurrentConsoleSnapshot()` in `main.js` only references declared variables (`isCurrentDjVideo`, `isCurrentStationVideo`, `isCurrentFlyerVideo`) preventing ReferenceErrors during state saves.

### 2.3 🎨 `ui-visual-critic` (Layout, Grid Alignment & Anti-Twitch CSS)
* **What it does:** Enforces pixel-perfect stage HUD layouts and prevents layout thrashing during fast track transitions.
* **Key Checks:**
  1. **568px Console Width**: Guarantees `#hud { width: 568px !important; }` to maintain generous breathing room for faders, track titles, and waveform graphics.
  2. **9-Column Denon Tracklist Alignment**: Asserts that `.denon-tracklist-header` and `.denon-track-grid-row` share the identical 9-column grid template:
     `▲ (#) | Art | Preview | Key | BPM | Length | Title | Artist | Album`
  3. **Anti-Twitch CSS Rules**: Guarantees `overflow-anchor: none` and `scrollbar-gutter: stable` are active in CSS to eliminate jumpy scrollbars and layout shifts when tracks arrive.

### 2.4 🚀 `perf-watchdog` (WebAudio, WebSocket & Frame Budget Guards)
* **What it does:** Prevents performance drops below 60 FPS, browser memory exhaustion, and native audio thread lockups.
* **Key Checks:**
  1. **WebAudio Drain Guard**: In WebAudio, disconnecting an active `AudioNode` graph can cause Chromium's native `AudioFIFO` thread to leak memory. The watchdog asserts that `drainNode` uses a non-zero `0.000001` gain, keeping the hardware clock alive cleanly.
  2. **Philips Hue Streaming Throttling**: Verifies smart lighting beat packets are throttled to `>= 70ms` intervals to prevent HTTP socket saturation on the physical Hue Bridge v2.
  3. **RAF Throttling**: Asserts that DOM layout updates (`updateSceneRequirementsUI`) are throttled (500ms) to avoid layout recalculation during heavy 3D rendering.

### 2.5 🎧 `stagelinq-telemetry-auditor` (DJ Hardware Telemetry & Waveforms)
* **What it does:** Verifies hardware bridge states, fader handovers, and session tracker intelligence.
* **Key Checks:**
  1. **Hellfire Waveforms Offline Overlay**: Asserts that `#hellfire-decks-offline-overlay` and the matching 3D HUD banner are wired to alert DJs when decks are turned off on Scene 04.
  2. **Session Tracker Auto-Enrichment**: Asserts that `enrichMissingTrackMetadata()` automatically queries external APIs to populate missing Album, Genre, and Duration values for historical logs.

---

## 🌐 3. Tier 2: Ecosystem Post-Build Guardians

These agents run after every build (`npm run build`) and can be called standalone:

### 3.1 🎛️ `native-sync-auditor` ([`scripts/verify-native-sync.mjs`](file:///Users/jarikuhanen/agy/dj-vfx-studio/scripts/verify-native-sync.mjs))
* **Mission:** Guarantees 100% parity across **macOS Native** (`mac-launcher/LauncherApp.swift`), **Windows Native** (`win-launcher/LauncherApp.cs`), and **Electron** (`electron/launcher-manager.cjs`).
* **Verifications (23 Checks):**
  - **8 Presets Parity**: Confirms that all 3 implementations define the identical 8 startup modes (`studio`, `stage`, `dual-rig`, `obs`, `obs-overlay`, `electron`, `bridge-only`, `vite-only`) with matching IDs, URLs, and badges.
  - **Port Parity**: Confirms ports `:5173` and `:8080` are referenced in all 3 launchers.
  - **Flight Deck Tab Integration**: Verifies that macOS embeds `WKWebView`, Windows provides direct launch actions, and Electron embeds the iframe tab.
  - **Binary Freshness**: Checks compilation timestamp of `DJ VFX Launcher.app` against the Swift source.
* **Execution:** `npm run verify:native`

### 3.2 📚 `doc-guardian` ([`scripts/verify-documentation-sync.mjs`](file:///Users/jarikuhanen/agy/dj-vfx-studio/scripts/verify-documentation-sync.mjs))
* **Mission:** Guarantees all ecosystem documentation files are up to date, synchronized, and free of dead links.
* **Verifications (21+ Checks):**
  - **File Presence**: Confirms all 8 ecosystem documentation files exist:
    - `README.md`
    - `FEATURES.md`
    - `LAUNCHER_AND_MODES_GUIDE.md`
    - `ECOSYSTEM_ARCHITECTURE_AND_INSTRUCTIONS.md`
    - `AGENTS_AND_SKILLS_GUIDE.md`
    - `ACTIVE_TASK.md`
    - `../jkmclaren-dj-website/README.md`
    - `../jkmclaren-dj-website/WEBSITE-HISTORY.md`
  - **Version Parity**: Verifies that headers and shields match `package.json` (`v2.3.0`).
  - **Port Directory**: Verifies ports `:5173`, `:8080`, `:8001`, and `:3333` are accurately documented.
  - **Link Integrity**: Scans markdown links and confirms they resolve to valid local files.
* **Execution:** `npm run verify:docs`

### 3.3 🐙 `git-checkin-guardian` ([`scripts/verify-git-status.mjs`](file:///Users/jarikuhanen/agy/dj-vfx-studio/scripts/verify-git-status.mjs) & [`scripts/git-checkin.mjs`](file:///Users/jarikuhanen/agy/dj-vfx-studio/scripts/git-checkin.mjs))
* **Mission:** Audits git working trees across `dj-vfx-studio` and `jkmclaren-dj-website`, warns of uncommitted files, and manages GitHub check-ins.
* **Verifications:**
  - Detects modified (`M`), untracked (`??`), staged (`A`), and deleted files.
  - Checks branch tracking and remote commit count (ahead / behind `origin/main`).
  - Provides safe automated staging, semantic committing, and pushing.
* **Execution:**
  - Audit: `npm run verify:git` or `npm run git:status`
  - Commit & Push: `node scripts/git-checkin.mjs --push "feat: <description>"`

### 3.4 🛡️ `security-vulnerability-auditor` ([`jkmclaren-dj-website/scripts/run-security-audit.mjs`](file:///Users/jarikuhanen/agy/jkmclaren-dj-website/scripts/run-security-audit.mjs))
* **Mission:** Conducts automated defensive security reviews, OWASP web posture checks, and vulnerability scanning for `https://jkmclaren.com` and ecosystem codebases, automatically dispatching detailed advisory reports to `jari@kuhanen.co.uk`.
* **Verifications (4 Defensive Pillars):**
  1. **Dependency CVE Auditing**: Evaluates `npm audit` across website and VFX studio against the GitHub Advisory / CVE database with CVSS scoring.
  2. **Secret & Credential Leak Detection**: Scans source trees and workflows to ensure tokens (Airtable, Cloudflare, SSH keys) are never committed unencrypted.
  3. **OWASP Web Security Headers**: Probes `https://jkmclaren.com` for `Content-Security-Policy`, `Strict-Transport-Security` (HSTS), `X-Content-Type-Options: nosniff`, `X-Frame-Options`, `Referrer-Policy`, and `Permissions-Policy`.
  4. **SSL/TLS Transport & Certificate Health**: Connects via TLS to verify certificate expiration date (>30 days), issuer (Google Trust Services/Cloudflare), and TLS 1.3 protocol negotiation.
* **Reporting & Delivery:**
  - Generates timestamped reports in `jkmclaren-dj-website/reports/security-audit-latest.md` and HTML format.
  - Dispatches email advisory to `jari@kuhanen.co.uk` via system MTA / mail transport.
* **Execution:** `npm run security:audit` (in either repository) or invoke subagent `security-vulnerability-auditor`.

### 3.5 🧹 `mac-hygiene-guardian` (Standalone repo: [`../mac-hygiene/scripts/mac-hygiene-purge.mjs`](file:///Users/jarikuhanen/agy/mac-hygiene/scripts/mac-hygiene-purge.mjs))
* **Mission:** Prevents macOS disk-space outages and background bloat by safely purging recurring temp/cache buildup and alerting if free disk space drops below 35 GiB.
* **Safe Automated Purge Targets (never touches user documents, music, recordings, or open files):**
  - Stale `djvfx-bench-*` / `djdiag-*` temporary Chromium profiles (>30 min old).
  - Inactive Google Chrome `code_sign_clone.*` directories (verified against `lsof`).
  - Orphaned Audacity `.aup3unsaved*` crash sessions (>7 days old and not open).
  - Apple Podcasts downloaded audio cache (`Library/Cache` >500 MiB; preserves `Documents` library DB).
  - Stale Sleeve Disco Prep decoded `.wav` cache (`Audio` / `DJ Edit Cache` >7 days old when app is closed; preserves mixes/settings).
  - Oversized auto-regenerating dev/app caches (`ShipIt`, `Codex`, `helpd`, `~/.npm`, user `DerivedData`/`CoreSimulator`).
* **Watchdogs & Periodic Scheduling:**
  - Runs automatically daily at **11:00 AM** via `~/Library/LaunchAgents/com.machygiene.daily.plist`, logging to `~/Library/Logs/mac-hygiene.log` (or interactively via `/Applications/Mac Hygiene.app`).
  - Sends a macOS notification if free space drops below 35 GiB, if `~/Music/PN Backup` (>5 GiB), `Sleeve Disco Prep/Audio` (>10 GiB), `MixSleuth` cache (>25 GiB), Xcode/Simulator bloat, or `CleanMyMac5.HealthMonitor` (>80% CPU) spikes, or when >500 MiB is reclaimed.
* **Execution:** `npm run hygiene:check` (dry-run), `npm run hygiene:purge` (clean now), `npm run hygiene:schedule` (enable daily LaunchAgent), `npm run hygiene:unschedule` (disable).

---

## 🧠 4. Tier 3: Antigravity Skills & Customization Framework

### 4.1 `modular-architecture` Skill
* **Policy**: Enforces the **Anti-Monolithic Standard** across all projects:
  - **Zero Monolith Growth**: Files >600 lines must not receive new features inline. New features must be extracted into dedicated modules under `src/ui/`, `src/vfx/`, or `src/services/`.
  - **Target File Size**: 150–600 lines per module.
  - **Context Hygiene**: Avoids reading large monolithic files in full; uses targeted line ranges (`StartLine`/`EndLine`) to prevent context compactions.

### 4.2 `studio-qa-subagents` Skill
* **Policy**: Guides the AI assistant to delegate heavy refactoring, broad multi-file searches, and verification loops to `self` or `research` subagents so the parent conversation remains lean and responsive.

### 4.3 `AGENTS.md` Project & Global Discovery Rules
* Located at:
  - Project level: [`dj-vfx-studio/AGENTS.md`](file:///Users/jarikuhanen/agy/dj-vfx-studio/AGENTS.md)
  - Global level: `~/.gemini/config/AGENTS.md`
* Defines compaction recovery protocols, active task tracking (`ACTIVE_TASK.md`), and registered subagents.

---

## ⚡ 5. Verification Commands Cheat Sheet

```bash
# 1. Standard QA Suite (Studio Health + Native Parity + Documentation)
npm run verify

# 2. Production Build + Automatic Post-Build Parity & Docs Audit
npm run build

# 3. Native App Parity Audit Only
npm run verify:native

# 4. Documentation & Link Integrity Audit Only
npm run verify:docs

# 5. Git Repository & Check-in Status Audit
npm run verify:git

# 6. Complete Ecosystem Verification (All 4 Suites)
npm run verify:all

# 7. Run Defensive Security & Vulnerability Audit (Reports to jari@kuhanen.co.uk)
npm run security:audit

# 8. 1-Command Semantic Check-in to GitHub
node scripts/git-checkin.mjs --push "feat: update guides and architecture runbook"

# 9. Mac Disk Hygiene Audit, Manual Purge & Daily Schedule
npm run hygiene:check
npm run hygiene:purge
npm run hygiene:schedule
```
