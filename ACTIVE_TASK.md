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
