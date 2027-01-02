# Active Task — OBS Ticker Auto-Schedule, Playlist Text, Top/Bottom Positioning & Native Mac App Ticker Tab

## Status: COMPLETED & VERIFIED

## Completed Changes
1. **Configurable Auto-Cycle Schedule Engine** ([server/stagelinq-bridge.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/server/stagelinq-bridge.js)):
   - Bridge-authoritative 1-second timer supporting `Auto-Cycle Timer` (default: **show for 2 min → hide → come back every 15 min**, fully configurable `0.5–60 min` / `1–180 min`) and `Always Visible`, plus instant `⚡ Show Now` / `🙈 Hide Now` overrides.
2. **Additional Scrolling Text, Editable Live Track/Playlist Promo & Top/Bottom Controls**:
   - Updated [server/obs-ticker-ui.html](file:///Users/jarikuhanen/agy/dj-vfx-studio/server/obs-ticker-ui.html), [src/ui/obs-ticker-controller.js](file:///Users/jarikuhanen/agy/dj-vfx-studio/src/ui/obs-ticker-controller.js), and [index.html](file:///Users/jarikuhanen/agy/dj-vfx-studio/index.html) with editable `websitePromoText` (`Live track & playlist updated in real time — see jkmclaren.com`), quick-add message chips, 1-click `⬆️ TOP` / `⬇️ BOTTOM` / `↕️ LOWER 3RD` position buttons, and live countdown status.
3. **Native macOS VFX App `📢 Ticker` Tab** ([mac-launcher/LauncherApp.swift](file:///Users/jarikuhanen/agy/dj-vfx-studio/mac-launcher/LauncherApp.swift)):
   - Added dedicated Tab 6 (`📢 Ticker`) inside `DJ VFX Launcher.app` with full native SwiftUI controls synced live to `:8080/api/ticker` and compiled updated macOS binary (`npm run launcher:build:mac`).
