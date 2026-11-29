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
