# 🌐 Live Website Tracklist Push & Schedule Sync Guide (`dj-vfx-studio`)

> **Real-time booth-to-website live tracklist publishing (`DJ VFX Studio` → `https://jkmclaren.com/api/live/*`) with Airtable schedule automation, enlarged Set Monitoring controls, and verified store link enrichment.**

---

## 1. Studio Controls Overview

### A. Native macOS Launcher (`DJ VFX Launcher.app`) & Web Top-Center Notch HUD
Available directly in **both** the native macOS Launcher (`mac-launcher/LauncherApp.swift`) **and** the Web Console Top Notch beside the **Time.is NIST Atomic Clock** ([index.html](index.html), [src/ui/live-website-sync.js](src/ui/live-website-sync.js)):

- **Enlarged Set Monitoring Button (`▶ START SET` / `⏹ LIVE 00:00`)**: Starts and stops `SessionTracker` tracklist capture and live website publishing. Inside the expanded Time.is banner, a dedicated **`START SET MONITORING` / `STOP SET`** button sits alongside the enlarged digital `SET TIMER` (`00:00:00`).
- **Website Push 3-Way Toggle (`AUTO` | `ON` | `OFF`)** *(defaults to `AUTO`)*:
  - **`AUTO` (Default):** Syncs the live Airtable timetable from `https://jkmclaren.com/events.json` (with automatic fallback to the local website cache if offline). Automatically arms 15 minutes before a scheduled show, pushes tracks live to `jkmclaren.com` (including auto-starting monitoring if you begin spinning during a scheduled broadcast), and automatically archives the set to **Set Tracklists** when the scheduled show ends (+15m grace) or when you press **Stop**.
  - **`ON`:** Forces live track pushing to `jkmclaren.com` whenever Set Monitoring is running — ideal for unscheduled streams or guest appearances. Clicking **Stop** immediately archives the set on the website.
  - **`OFF`:** Monitors and records the set locally inside `SessionTracker` without pushing any data to the website.
- **Push Config Modal (`⚙️`)**: Configures the target website URL (`https://jkmclaren.com`), `LIVE_PUSH_SECRET`, optional store link API keys, and provides a 1-click **`🔌 Test Connection`** button against `/api/live/health`.

### B. Main App Console — Next Scheduled Set Strip (`#pane-perform`)
Displayed at the top of the **Live Performance Deck** (`#pane-perform`):
- Shows the next upcoming broadcast from `jkmclaren.com/events.json`:
  - Station alias badge (`NDC`, `4TM`, `HBX`)
  - Show title & station name
  - UK date, start time, and duration
  - Live 1-second ticking countdown (switches to glowing red **`🔴 ON AIR SCHEDULED • Xh YYm LEFT`** when live)
  - Active Website Push mode pill (`🌐 AUTO`, `🔴 LIVE (N)`), quick `SITE ↗` link, and `⚙️` config button.

---

## 2. Backend Architecture & Local Bridge Endpoints

The live push engine lives in two dedicated ES modules (keeping `stagelinq-bridge.js` and `main.js` modular):
- **[server/website-live-push.js](server/website-live-push.js)**: Airtable schedule sync (London timezone Weekly / Bi-Weekly / Special Scheduled recurrence math), mode persistence (`server/website-push-config.json`, gitignored), track enrichment, and Bearer-authenticated HTTPS delivery.
- **[server/track-links-service.js](server/track-links-service.js)**: Strict artist+title verified store link resolver using sanctioned APIs only.

Mounted on **both** the Universal Hardware Bridge (`:8080`, [server/stagelinq-bridge.js](server/stagelinq-bridge.js)) and Vite dev middleware (`:5173`, [vite.config.js](vite.config.js)):

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/api/website-live/status` | `GET` | Returns current mode, secret/API configured flags (no raw secrets), active remote set state, pushed count, `liveScheduledShow`, and `nextScheduledShow`. |
| `/api/website-live/config` | `POST` | Saves `mode` (`auto` / `on` / `off`), `endpointUrl`, `pushSecret`, and optional store API keys into `server/website-push-config.json`. |
| `/api/website-live/refresh-schedule` | `POST` | Forces immediate refresh of `events.json`. |
| `/api/website-live/test` | `POST` | Probes `${endpointUrl}/api/live/health` to verify Worker, D1, and secret status. |
| `/api/website-live/start` | `POST` | Opens/resumes the live set on `jkmclaren.com/api/live/start` using scheduled show metadata when active. |
| `/api/website-live/track` | `POST` | Enriches a played track with cover art + store links and posts to `jkmclaren.com/api/live/track`. |
| `/api/website-live/heartbeat` | `POST` | Sends 45-second keepalive heartbeat to `jkmclaren.com/api/live/heartbeat`. |
| `/api/website-live/stop` | `POST` | Finalizes and archives the live set on `jkmclaren.com/api/live/stop`. |
| `/api/website-live/sets` | `GET` | Fetches live & archived sets fresh from `jkmclaren.com` for the in-app editor. |
| `/api/website-live/track/update` | `POST` | Edits a live or archived track on `jkmclaren.com` and mirrors changes to Airtable `Tracklists`. |
| `/api/website-live/track/delete` | `POST` | Deletes a track from `jkmclaren.com` and Airtable `Tracklists`. |
| `/api/website-live/set/update` | `POST` | Updates set title/station/date/mix URL on `jkmclaren.com`. |
| `/api/website-live/set/delete` | `POST` | Discards/deletes a set and its tracks from `jkmclaren.com` and Airtable. |
| `/api/website-live/sync-airtable` | `POST` | Pulls manual edits from your Airtable `Tracklists` table straight into `jkmclaren.com` D1 (zero rebuild). |
| `/api/website-live/resolve-links` | `GET` | Diagnostic lookup (`?artist=...&title=...`) testing store link resolution. |

> [!IMPORTANT]
> **Strict Activation Gate & 60-Second On-Air Delay:** Tracks are NEVER pushed or persisted unless Set Monitoring is activated in **`ON`** mode or during an active scheduled show in **`AUTO`** mode. Once playing on-air, each track waits **60 seconds** (`⏳ "Title" → web in 47s`) before publishing to `jkmclaren.com` and mirroring to your Airtable `Tracklists` table. `🔌 Test Connection` is strictly read-only.

---

## 3. Track Store Link Resolution Priority ([server/track-links-service.js](server/track-links-service.js))

Every pushed track is checked against strict artist + title token overlap verification (zero false positives; if nothing passes verification, links are left blank on the website):

1. **Primary DJ Stores (Traxsource & Beatport — returns both if both match):**
   - Official **Beatport v4 API** (when optional `beatportToken` / `BEATPORT_API_TOKEN` is configured).
   - Official **Brave Search API** (when optional `braveSearchApiKey` / `BRAVE_SEARCH_API_KEY` is configured) for verified `traxsource.com/track/*` and `beatport.com/track/*` URLs.
   - Open **MusicBrainz WS/2 API** URL relationships (free, zero credentials).
2. **Fallback Streaming (ONLY if neither Traxsource nor Beatport matched):**
   - Official **Spotify Web API** (when optional `spotifyClientId` + `spotifyClientSecret` are configured).
   - Official **Apple iTunes Search API** (free, works out of the box with zero keys — also enriches 600×600 cover art and track length!).
3. **No Verified Match:** Returns empty links so the website cleanly leaves the link cell blank.

---

## 4. Initial Setup Checklist

1. Provision Cloudflare D1 & Worker secret in the sibling website repository:
   ```bash
   cd ../jkmclaren-dj-website
   npx wrangler login
   npm run live:setup
   ```
   This automatically writes the generated `LIVE_PUSH_SECRET` into `dj-vfx-studio/server/website-push-config.json`.
2. Deploy the updated `jkmclaren-dj-website` (`git push origin main` or `npx wrangler deploy`).
3. In DJ VFX Studio, click **`⚙️`** next to the top-notch `AUTO | ON | OFF` toggle and click **`🔌 Test Connection`** to confirm `D1 Ready • Secret Set`.
4. Leave the mode on **`AUTO`** for scheduled radio residencies, or toggle **`ON`** and press **`▶ START SET`** for spontaneous live streams!
