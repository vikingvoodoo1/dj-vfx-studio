# ACTIVE_TASK.md

## Active Goal
Zero-rebuild dynamic Live Tracklist pipeline (**DJ VFX Studio** → **jkmclaren.com** via Cloudflare Worker + D1), public Export Tracklist (Copy / .TXT / .CSV), Flight Log Archive, and post-live-show reliability fixes (Mac Launcher countdown crash fix, on-air-only Anthem auto-triggers, and bridge track-push hardening).

## Completed Changes
### `jkmclaren-dj-website` (Deployed live & pushed to `origin/main` @ `aac9ae7`)
- [worker/index.js](file:///Users/jarikuhanen/agy/jkmclaren-dj-website/worker/index.js) & [worker/schema.sql](file:///Users/jarikuhanen/agy/jkmclaren-dj-website/worker/schema.sql): Cloudflare Worker + D1 (`jkmclaren-live-db`), `Cache-Control: no-store` on `/api/live/now`, automatic untagged/Bandcamp filename parsing (`cleanTrackArtistTitle`), visibility & archive controls, and duration normalization.
- [src/ui/live-tracklist-window.js](file:///Users/jarikuhanen/agy/jkmclaren-dj-website/src/ui/live-tracklist-window.js), [src/ui/tracklist-export.js](file:///Users/jarikuhanen/agy/jkmclaren-dj-website/src/ui/tracklist-export.js), [src/styles/live-tracklist.css](file:///Users/jarikuhanen/agy/jkmclaren-dj-website/src/styles/live-tracklist.css): Read-only Live Tracklist Window (`520px` smooth scrolling with preserved scroll position), Flight Log • Set Tracklists archive, Latest DJ Sets hot-links, and public **Export** dropdown (Copy / `.TXT` / `.CSV`).
- Live show archived cleanly: **Christmas Eve Special** (`19 tracks`, `2h 00m`) in Flight Log • Set Tracklists; Live Tracklist Window returned to Standby.

### `dj-vfx-studio`
- [mac-launcher/LauncherApp.swift](file:///Users/jarikuhanen/agy/dj-vfx-studio/mac-launcher/LauncherApp.swift): Fixed infinite recursion crash in `updateLiveCountdowns(allowReschedule:)` at exact show start/end (`13:00` / `15:00`) and rebuilt `DJ VFX Launcher.app`.
- [server/website-live-push.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/server/website-live-push.js): Added `cleanTrackArtistTitle()` before artwork/link enrichment, normalized Denon PCM durations on track change, and cleared deleted track signatures from `publishedSigsInSession`.
- [src/ui/live-website-sync.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/ui/live-website-sync.js): Disabled pre-show `SessionTracker` historical backfill on set start.
- [src/main.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/main.js) & [src/services/scene-triggers.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/services/scene-triggers.js): Restricted track/Anthem auto-triggers strictly to on-air playing decks (never `onDeckLoaded` or headphone cue), normalized StageLinQ PCM sample durations for `±5s` verification, and tightened title/artist matching (`"I Believe"` no longer matches `"Believe"`).

## Verification
- `jkmclaren-dj-website`: Deployed live to Cloudflare Workers, pushed to `origin/main` (`aac9ae7`), verified `d1Bound: true`, `authConfigured: true`, and `Christmas Eve Special` archived (`19 tracks`).
- `dj-vfx-studio`: Running `npm run launcher:build:mac && npm run verify && npm run build`.

## Post-Show Fixes Completed (Sat Dec 26 — Ready for Sun Dec 27 HorseBox Disco)
- ✅ **Archived Saturday Selection Live (`NDC • 2026-12-26`)** in Cloudflare D1 (`22 tracks`, `2h 00m`, `#1 Tell Me It's Not Over` → `#22 Stand Up (Eric Kupper Remix)`); removed pre-show #3 & partial-tag duplicate #18; website returned to Standby.
- ✅ **`jkmclaren-dj-website` (`34a336e`, deployed live & pushed to `origin/main`):** Pinned `.mix-tracklist-link-btn` to the far left of `.mix-stats-pill` (`prepend()` + `order: -1`) in [live-tracklist-window.js](file:///Users/jarikuhanen/agy/jkmclaren-dj-website/src/ui/live-tracklist-window.js) and [live-tracklist.css](file:///Users/jarikuhanen/agy/jkmclaren-dj-website/src/styles/live-tracklist.css).
- ✅ **Live Tracklist On-Air Mixing Gate & Dedup Hardening ([server/website-live-push.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/server/website-live-push.js), [src/ui/live-website-sync.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/ui/live-website-sync.js), [server/website-push-config.json](file:///Users/jarikuhanen/agy/dj-vfx-studio/server/website-push-config.json)):**
  - Enforced **≥ 75% channel fader** (`minFaderLevel: 0.75`), headphone `cueActive !== true`, and **120s (2 min) continuous on-air dwell** (re-checked right before publish) so queued/blended tracks never push early.
  - Closed the browser `SessionTracker` bypass on `POST /api/website-live/track` (enforces live hardware deck on-air gate & rejects pre-show timestamps) so pre-show tracks (`14:42`) can never leak into a `15:00` set.
  - Added in-place artist enrichment (`publishedByTitleInSession`) so `"Live Performance"` partial-tag tracks upgrade in-place instead of duplicating.
  - Set `airtableSyncEnabled: false` (keeping Airtable separate).
- ✅ **Scene 29 (`Christmas Ski Village`, FX 28) Canvas2D Cleanup ([src/vfx/ski-village-folie-dancers.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/vfx/ski-village-folie-dancers.js)):**
  - Eliminated all 4 per-frame `createLinearGradient` / `createRadialGradient` allocations in the 12 FPS painter; verified 60.0 FPS (16.67ms avg, 0 errors) on Retina Metal GPU (`npm run bench:scene -- 28`).
- ✅ **macOS Launcher Active Mode UI & Start Scene Override ([mac-launcher/LauncherApp.swift](file:///Users/jarikuhanen/agy/dj-vfx-studio/mac-launcher/LauncherApp.swift), [src/main.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/main.js)):**
  - Added prominent colored **● ACTIVE MODE** badges + active mode footer on both Chrome & Safari hero cards, plus an interactive **MODE:** switcher pill in the Launch Options strip.
  - Made `?fx=` / `?scene=` URL param from the Launcher win over stale `localStorage` & initial bridge replay, and stopped cold-boot Chrome tabs from blasting stale `localStorage` scenes over an already-live OBS session.
- ✅ **OBS Native Apple Silicon Upgrade:** Upgraded `/Applications/OBS.app` to native `arm64` OBS `33.0.3` + `arm64` Waveform `v1.9.1`.
- ✅ **Mac Launcher ↔ Web Console `⚙️` Settings Cog Parity ([mac-launcher/LauncherApp.swift](file:///Users/jarikuhanen/agy/dj-vfx-studio/mac-launcher/LauncherApp.swift)):** Added the **`⚙️`** Website Live Push & API Keys settings button right next to `Manage` / `↗ Site` in the macOS Launcher WEB bar, opening a native dark-themed sheet (`WebsitePushSettingsSheet`) to edit `endpointUrl`, `LIVE_PUSH_SECRET`, `Brave Search API Key`, optional Spotify/Beatport keys, On-Air Dwell Delay, Min Channel Fader %, Airtable Mirror toggle, and **`🔌 Test Connection`** directly — even when Visuals & Bridge are stopped (auto-syncing to Bridge `:8080` when running). Rebuilt `DJ VFX Launcher.app` and passed full `npm run verify`.
- 📋 **Future Backlog (Optional):**
  - **Manual Pre-Show Timed Tracklist Upload (for Pre-Recorded Shows):** Upload a pre-recorded set's tracklist + timestamps ahead of time (with automatic Brave/Apple store link enrichment) so Cloudflare Worker reveals tracks live at their exact offset during the scheduled slot with the Mac off, then auto-archives to Flight Log.
  - **On-Site "My Crate / Shortlist":** Optional `+ Crate` toggle on Flight Log tracks so visitors can favourite tracks and export/open their shortlist.
