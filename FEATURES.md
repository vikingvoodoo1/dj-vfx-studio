# 📋 DJ VFX Studio v2.3.0 — Feature Matrix & Complete Technical Documentation

This document tracks all features, architectural components, lighting integrations, branding engines, and recent enhancements for **DJ VFX Studio v2.3.0**.

---

## 🚀 Complete Feature Catalog

### 0. 📱 4-Bank × 16-Pad iPad Touch Deck & Stream Deck Remote Control *(NEW)*
- [x] **Standalone Zero-WebGL iPad Touch Deck (`http://<lan-ip>:8080/pad`)**: Fast, battery-friendly dark-room 4×4 touch grid with Safari *Add to Home Screen* full-screen support, swipe left/right + 4 big bank tabs, live BPM/Track header, pinned emergency actions (`⚡ STROBE`, `⏭ NEXT`, `☀️ 70% WHT`), and real-time ON-AIR tally glow via WebSocket.
- [x] **4 Customizable Banks (64 Pads Total, Persisted on Bridge `:8080`)**:
  1. **Bank 1 — `✨ VFX SCENES`**: 16 favourite 3D VFX scenes, pin/unpin directly from any scene's ⚙️ Config Cog.
  2. **Bank 2 — `🎬 VIDEO SCENES`**: 16 favourite Cyber Cinema video loops (auto-switches to Scene 23, loads remembered logo/spin/lighting config, syncs to OBS), pin/unpin from any video's ⚙️ Config Cog.
  3. **Bank 3 — `🎧 DJ LOGO`**: Live DJ Logo ON/OFF, Pop/Dismiss, Spin modes (`Static`, `Center Spin`, `3D Orbit`, `Free Roam`), Position presets, Display modes, Size +/-, and Station/Flyer toggles.
  4. **Bank 4 — `💡 LIGHTING`**: Philips Hue Sync/Power/70% Warm White, Hue reaction modes, Kick Strobe, Room Flash, VFX Strobe, Auto-VJ, and DMX Output/Blackout/Blinder.
- [x] **Stream Deck & Universal HTTP REST API (`:8080/api/vfx/*`)**: Trigger any pad via `GET /api/vfx/pad/:bank/:slot`, active-bank `/api/vfx/pad/:slot`, `/api/vfx/bank/next|1..4`, `/api/vfx/scene/:id`, `/api/vfx/video`, `/api/vfx/action/:name`, and poll `/api/vfx/status` (works with Elgato Stream Deck API Ninja / Web Requests & Bitfocus Companion).
- [x] **Integrated Launcher Tab & Studio Configurator**: Embedded **`📱 Pad Deck`** tab inside `DJ VFX Launcher.app` (macOS) & Electron Launcher + quick-launch in Windows Launcher (with Copy iPad URL & Open in Chrome/Safari/Browser), plus visual 4×4 editor & QR code in Console **Setup → `📱 PAD DECK`** (and Perform bar `📱 PADS` button).
- [x] **Multi-Tab WebGL Performance Guard**: Deduplicated BroadcastChannel/WebSocket sync IDs, GPU `VideoTexture` disposal + URL change guard in `loadLogoMedia`/`loadStationLogoMedia`/`loadFlyerMedia`, background-tab WebGL sleep (`document.hidden` for non-OBS/Stage tabs), and single-active-master tab lease for Pad Deck triggers.

---

### 1. 🖼️ 3-Layer 3D Branding & Event Promo Engine *(NEW & ENHANCED)*
- [x] **3 Independent Hardware-Accelerated 3D Layers**:
  1. **🎧 DJ Logo & Animated Video Layer**: Supports MP4 video loops (e.g. jkmclaren Shock) and PNG/JPG images with IndexedDB persistence (`dj_logos` store).
  2. **📻 Radio & Station Logo Layer**: Dedicated broadcasting watermark layer with folder auto-scanning (`public/images/station_logos/`) and IndexedDB storage (`station_logos` store).
  3. **🖼️ Event Flyer & Promo Graphics Layer**: Dedicated event flyer and promotional poster layer with folder auto-scanning (`public/images/flyers/`) and IndexedDB storage (`flyers` store).
- [x] **9-Way Directional Grid Positioning**: Precise anchor snapping (Top-Left, Top-Center, Top-Right, Center-Left, Center, Center-Right, Bottom-Left, Bottom-Center, Bottom-Right) with proportional screen aspect margin scaling.
- [x] **6 Display Presentation Modes**:
  - `Overlay (HUD)`: Crisp 2D plane anchored to viewport.
  - `Hologram`: Chromatic aberration scanlines with additive glow.
  - `Flat 2D`: Direct camera-facing billboard plane.
  - `Cylinder Curved`: 3D panoramic curved surface wrapping around the center stage.
  - `Floating Billboard`: Depth-positioned stage card reacting to camera motion.
  - `Backdrop Stage`: Stadium-scale background wall behind all 3D geometry.
- [x] **6 Real-Time Blend Modes**:
  - `0: Alpha Blend` — Standard transparent cutout.
  - `1: Additive Glow` — High-energy neon luminescence.
  - `2: Screen` — Soft photographic highlight blending.
  - `3: Multiply` — Dark contrast ink blending.
  - `4: Color Dodge` — Vibrant electric highlight boost.
  - `5: Soft Light` — Cinematic filmic grading.
- [x] **3D Rotation & Movement Engine**:
  - `Off`: Front-facing static placement.
  - `3D Centered Spin`: Smooth continuous horizontal Y-axis rotation.
  - `Depth Orbit`: 3D perspective orbital rotation with depth perspective.
  - `Free-Roam Drift`: Organic Lissajous figure-8 3D stage drift across the screen.
- [x] **Contrast & Anti-Bleed Dark Shield**: Procedural radial gradient backdrop mesh placed behind graphics to guarantee 100% legibility over complex, vibrant 3D visualizers.

---

### 2. ⏱️ Multi-Layer Automation & Pop-Up Scheduler *(NEW)*
- [x] **Continuous vs Periodic Pop-Up Modes**: Toggle between continuous display and automated timed pop-ups for each layer independently.
- [x] **Configurable Interval Frequency**: `30s`, `1m`, `2m`, `3m`, `5m`, `10m`, `15m`, `30m`.
- [x] **Configurable Show Duration**: `5s`, `10s`, `15s`, `20s`, `30s`, `45s`, `60s`.
- [x] **Manual Action Triggers**:
  - `⚡ POP NOW`: Instantly pops the graphic on screen for the selected duration with full entrance and exit transitions.
  - `⏹️ POP OFF`: Dismisses the layer immediately with smooth exit transition.

---

### 3. 🎬 10 Cinematic Transition Effects *(NEW)*
- [x] **10 Built-In Transition Styles**:
  1. `✨ Smooth Exponential Fade`: Exponential ease-in/out opacity curve.
  2. `🎯 Scale Zoom & Spring Pop`: Elastic spring zoom from 0 to 1.15x before resting at target scale.
  3. `⬇️ Slide Down from Top`: Smooth ceiling entrance with velocity damping.
  4. `⬆️ Slide Up from Bottom`: Stage-level rise-up entrance.
  5. `➡️ Slide In from Left`: Stage-left horizontal entrance.
  6. `⬅️ Slide In from Right`: Stage-right horizontal entrance.
  7. `⚡ Neon Strobe Multi-Burst`: Multi-phase strobe flash sequence.
  8. `👾 Cyber Hologram Glitch`: Chromatic scanline jitter with horizontal displacement.
  9. `🌀 3D Spin & Zoom Vortex`: 720-degree rotating vortex scaling in from depth.
  10. `🃏 3D Perspective Flip Card`: 90-degree perspective flip card animation on the X-axis.
  11. `⚡ Instant Cut`: Hard cut with zero latency.

---

### 4. 🎵 Shazam AI Live Audio Recognition & Track Banner System *(NEW)*
- [x] **Live Microphone / Line-In Audio Sampling**: 4-second audio chunk capture directly from selected audio input.
- [x] **Shazam Global Database Fingerprinting**: Automatic signature matching with zero subscription or third-party API keys required.
- [x] **Review & Approval Gatekeeper**:
  - `⚡ SEND LIVE`: Approves recognized match and triggers on-screen banner.
  - `✏️ EDIT IN MANUAL`: Loads match into manual fields for instant DJ corrections.
  - `🗑️ DISCARD`: Dismisses unrecognized or bleed samples.
- [x] **Automatic High-Res Cover Artwork Fetching**: Official artwork retrieval via Apple Music / iTunes API with fallback to rotating 3D vinyl disc.
- [x] **Manual Track Injection**: Type any custom track title and artist with custom show duration and broadcast sync.

---

### 5. 🎨 Dynamic UI Theme & Control Panel Aesthetic Engine
- [x] **7 Curated Visual Themes**:
  1. **Cyber Glass (Default)**: Sleek frosted glassmorphism (`rgba(8,9,20,0.92)`), cyan neon (`#00ffcc`), soft diffuse drop shadows, and modern vector stroke icons.
  2. **Studio Hardware Pro (Universal Audio Skeuomorphic)**: Full analog mixing console & rack unit skeuomorphism, brushed dark charcoal metallic chassis, 3D rack bolted bezel, milled mixing console faders with recessed grooves, dual-stage physical 3D push buttons with mechanical inset press, debossed screen-printed labels, and analog warm instrument LEDs.
  3. **Halloween Spooky Nightclub 🎃**: Deep eerie obsidian/dark purple chassis, glowing pumpkin orange (`#ff6600`) and toxic slime green (`#39ff14`) accents, Jack-o'-Lantern glowing icon set, and high-contrast haunting nightclub aesthetic.
  4. **Cyberpunk Matrix**: Deep dark violet-obsidian chassis, high-voltage hot magenta (`#ff007f`) & electric cyan (`#00ffff`), chamfered razor borders, and chromatic laser-glow icons.
  5. **Obsidian Stealth**: Ultra-matte OLED black (`#050508`), crisp razor hairline borders, pure ice-white (`#ffffff`) & titanium teal accents, minimalist monochromatic geometric icons.
  6. **Titanium Pioneer Pro Hardware**: Brushed metallic carbon chassis, Pioneer DJ amber orange (`#ff8800`), CDJ green LEDs, tactile fader tracks, and recessed illuminated keypads.
  7. **Analog Synthwave Studio**: Warm 80s studio dark walnut tone, amber/sunset gold CRT phosphor (`#ffaa00`), retro synth badges, and warm vintage glowing icons.
- [x] **Zero-FOUC Theme Persistence**: Instant `localStorage` loading before DOM rendering to eliminate theme flicker upon page refresh.
- [x] **1-Click Theme Switcher & Hotkeys**: Integrated Theme Selector card grid in the **Calibration & Glow** tab (`#pane-glow`), quick header button (`🎨 THEME`), activity bar shortcut (`🎃`), and **`Alt + T`** hotkey.

---

### 6. 💡 Philips Hue Reactive Smart Lighting Engine
- [x] **Dedicated Physical Power & Sync Toggle**:
  - `⚡ SYNC: ACTIVE / OFF`: Toggles live audio beat synchronization without affecting room lights.
  - `💡 LIGHTS: ON / OFF`: Instantly turns off/on physical Philips Hue lamps without disconnecting the bridge.
- [x] **4 High-Dynamic-Range Reaction Modes**:
  1. `Scene Palette Sync`: Translates the active Three.js 3D visualizer's color palette into live Hue Zigbee XY coordinates.
  2. `Bass Kick Flash`: High-contrast dual-color flash on heavy bass hits with smooth return to resting floor.
  3. `Frequency Spectrum RGB`: Dynamic color cycling mapped across sub-bass, mid, and high treble frequencies.
  4. `Ambient Energy Wave`: Gentle, soothing breathing luminescence tracking overall track energy.
- [x] **⚡ Kick Pop White Strobe**: Optional high-energy instantaneous white strobe pop on sudden drops and kick hits with automatic color restoration.
- [x] **Full-Saturation HSV-to-XY Color Transformation**: Pure 100% saturated color calculation mapped to Philips Hue Wide Gamut space to eliminate washed-out pastels.
- [x] **Automated Bridge Discovery & Pairing**: Auto-finds local Philips Hue bridge IP and provides 1-click pushlink authentication.

---

### 7. 🗂️ 22 GPU-Accelerated 3D VFX Scenes

#### 📊 Category 1: Equalizers & Decks (FX 0–3)
- **FX 0: 3D Studio Particle Spectrum Equalizer** — 36-band curved studio equalizer towers with frequency-mapped spectral gradients (Cyan to Magenta), peak-hold needle physics, studio grid reference lines, and live floating spectrum particles bursting from energetic peaks (matching the hardware console EQ engine).
- **FX 1: Cylindrical Spectrum Tunnel** — 360-degree holographic frequency ring tunnel with relativistic speed progression.
- **FX 2: Geometric Disco Spectrum** — Concentric faceted polygon rings undulating with transient beat impacts.
- **FX 3: DJ Deck Scrolling Waveform & HUD** — Denon/Pioneer style 3-band RGB spectral waveforms with live deck telemetry. Strictly requires physical DJ deck connection; automatically grayed out (`.scene-unmet-strict`) when unplugged, with live audio fallback.

#### ⚡ Category 2: Lasers (FX 5–7)
- **FX 5: Dual-Bank Moving Lasers** — Dual upper and lower scanning laser banks with responsive color fans.
- **FX 6: Saber Multi-Beams** — Cross-firing high-intensity concert saber beams with synchronized rotation.
- **FX 7: Strobe Rings & Atom Particles** — Concentric pulsating neon strobe rings with high-speed orbiting electrons.

#### 🪩 Category 3: Disco & Stage Lights (FX 4, FX 16–18)
- **FX 4: Authentic Nightclub Mirror Ball** — Faceted 3D disco mirror ball with motorized spin, overhead dual pinspots, and dancing floor reflection sprites.
- **FX 16: Sweeping Godray Disco Lights** — 8 concert moving-head fixtures mounted across a top stadium truss with saturated neon beams, Mie forward scattering, staggered bass chase, and floor reflection pools.
- **FX 17: Pure White Godrays & Protean Volumetric Clouds** — Diamond Xenon white 8-head moving spotlight rig combined with raymarched Protean Clouds volumetric fog backdrop.
- **FX 18: Disco Dancefloor with Coloured Godrays & Atmospheric Smoke** — Classic illuminated tile dancefloor bathed in 8 sweeping multi-colored concert godrays with floor reflection pools and lens glow.

#### 🎃 Category 4: Halloween Spooky Special (FX 20–21)
- **FX 20: 🎃 Spinning Pumpkin Disco Ball & Volumetric Blue Godrays** — Sapphire-blue metallic glass faceted mirror ball sphere with top hanging link chain, carved glowing Jack-o'-Lantern face with incandescent internal flame gradients, 14 fanned deep blue volumetric light rays bouncing off mirror tiles with Mie atmospheric haze, dedicated multi-angle pinspot lighting, 1,200 specular facet glints, orbiting floor caustic reflection spots, and drifting fire embers.
- **FX 21: 🏚️ Haunted Manor & Moonlit Forest [Flying Bats, Thunderstorm, Blade Rave Windows, Graveyard Wisps, Phantom Wraith, Watcher Gargoyles, Pumpkin Guardians & Possessed Trees]** — Eerie gothic horror nightscape scaled edge-to-edge to seamlessly fill the entire screen without borders, featuring a luminous full moon with lunar maria and atmospheric corona halo, multi-tiered organic procedural storm clouds with volumetric cumulus shading, symmetrical aligned Victorian brick chimneys with corbelled cornices and flared terracotta pots, a towering Victorian gothic haunted mansion showing its complete lower ground floor (grand entrance portico with fluted columns, swinging pendulum carriage lantern with flickering candle, carved double wooden oak doors, stone balustrade terrace, and cascading double stone staircase), a high-visibility slate-granite cobblestone carriageway winding in an organic S-curve with raised moonlit curbstones, over 650 textured cobblestones, rainwater puddle reflections, and gothic stone bollards connecting the gates directly to the grand entrance, **5 Music-Reactive Middle Ground Features** (1: Haunted Graveyard with runed headstones, Celtic crosses, and 7 floating Will-o'-the-Wisps/spirit orbs that bob on 3D Lissajous paths and flare with bass kicks; 2: Spectral Wandering Apparition/Phantom Wraith drifting in an ethereal figure-8 whose spectral shroud and glow surge with audio buildups; 3: Gothic Watcher Gargoyles perched on stone driveway pillars with cursed demonic eyes blazing crimson on beats and snare hits; 4: Carved Jack-O'-Lantern Pathway Guardians lining the road curbstones with authentic candle flickers and explosive flame flares on bass thumps; 5: Possessed Gnarled Trees with reaching branches swaying to the rhythm, concealing pairs of predatory creature eyes that blink to hi-hat transients), 3 upstairs left windows transformed into an authentic *Blade* vampire blood rave scene featuring deep blood-crimson industrial wash, audio-reactive Xenon kick strobes, slicing volumetric acid-green and cross-cutting ruby-red club lasers cutting through room mist, and silhouettes of music-animated zombies with articulated claw hands and knobby knuckles dancing to the beat, independent electrical flicker and blackout circuits for upstairs right vs downstairs right windows, perimeter wrought-iron fencing and articulated swinging gates, realistic dark cemetery grass clumps, 85 separate dead leaves swirling across the grounds in sudden wind gusts, an articulated 32-bat vampire flock with biomechanical wing flapping, a flying wicked witch on a broomstick silhouette with hat firmly attached and rear plasma thrust flame, an edge-to-edge rolling ground fog ocean, and audio-reactive double-burst lightning flashes on heavy bass kicks.

#### 🕸️ Category 5: Cyber, Retro & Typography (FX 8–11, FX 19)
- **FX 8: Synthwave Cyber Grid** — Infinite perspective neon wireframe grid rushing into the horizon with bass-reactive mountain ranges.
- **FX 9: Synthwave River, Mountains & 80s Sun** — Procedural GLSL outrun sunset with horizontal bar segments, twilight star sky, and reflective river shader.
- **FX 10: Matrix Code Rain** — Classic cascading digital rain glyphs rendered in glowing phosphor green with audio speed modulation.
- **FX 11: Retro Arcade 80s Theme** — Vintage vector CRT arcade aesthetics with wireframe geometry and nostalgic neon glow.
- **FX 19: VHS Glitch Words with Overhead Godrays & Inward Smoke** — Retro CRT slogan typography with downward moving-head spotlights and billowing dual-wing smoke.

#### 🌌 Category 6: Space, Particles & Stage Lights (FX 12–15)
- **FX 12: Warp Speed Starfield** — Hyperdrive relativistic star streaks accelerating dynamically on track drops.
- **FX 13: Spiral Galaxy Vortex** — Logarithmic multi-arm galactic core with dense stellar clouds.
- **FX 14: Hyper Particle Stream** — GPU curl noise particle simulation following 3D Bézier splines with chromatic velocity grading.
- **FX 15: Time.is Atomic DJ Stage Clock** — High-resolution millisecond synchronized clock with rotating 3D gyro gimbal rings and circular frequency analyzer.

#### 🚦 Live Telemetry Requirement Indicators & Disconnect Protection
- [x] **Dynamic Per-Scene Status Badges**: Real-time status chips rendered inside each FX card, bottom preset button, and Scene Matrix card:
  - `🎤 AUDIO`: Displays green `✓ 🎤` when Web Audio API input is active, or red `✗ 🎤` when disconnected / silent.
  - `🎛️ DECK`: Displays green `✓ 🎛️` when physical hardware (Denon DJ StageLinQ / Pioneer Pro DJ Link) is streaming live telemetry, or red `✗ 🎛️` when unplugged / offline (>60s timeout).
  - `🌐 NET`: Displays green `✓ 🌐` when browser network is online, or red `✗ 🌐` when offline.
- [x] **Strict Hardware Disconnect Protection & Graying-Out**:
  - Automatically grays out (`.scene-unmet-strict`) hardware-dependent visualizers (specifically FX 3 DJ Deck Waveforms) when physical decks are disconnected.
  - Visual indicators include dimmed opacity (40%), heavy desaturation, dashed red alert borders, and `⚠️ DECK UNPLUGGED` warning banners.
  - Non-blocking fail-safe: Selecting an unplugged scene triggers a notification toast (`⚠️ Note: DJ Deck Waveforms requires physical deck telemetry. Running live audio fallback.`) and automatically engages synthetic audio waveform fallback without crashing or freezing.
  - Instant auto-restoration as soon as hardware packets are detected on the companion bridge.

#### 📋 Scene Reactive Matrix & Per-Scene Parameter Memory
- [x] **Interactive Reactive Matrix Modal (`M` / `[M] 📋 MATRIX`)**: Searchable, filterable modal detailing hotkeys, reactive engines (Audio FFT, StageLinQ, BPM Sync, Kick Transients, Physical Rig), and hardware telemetry for all 22 scenes.
- [x] **Independent Parameter Memory Profiles**: Remembers DJ Logo, Station Logo, Event Flyer, Performance Macros (Gain, Sens, Bloom), and Philips Hue / DMX lighting per scene in `localStorage`.
- [x] **Auto-Capture & Auto-Recall**: Adjusting controls instantly saves to active scene memory; switching scenes restores all parameters without cross-scene contamination.
- [x] **Difference Tracking & Instant Reset**: Amber difference badges (`● CUSTOMIZED (X)` vs `○ DEFAULT`), highlighted diff fields, single-scene `↺ Reset`, and global reset.

---

### 8. 🎛️ Audio Processing & Live Telemetry Engine
- [x] **3-Band Frequency Analysis**: Real-time FFT spectrum split into sub-bass, mid-range, and high-frequency treble bins with exponential inertia filtering.
- [x] **Transient / Kick Drum Onset Detection**: History-windowed energy peak detection for musical beat tracking and drop triggers.
- [x] **System & Tab Audio Capture (`🖥️ CAPTURE TAB / SYS`)**: Built-in tab audio capture allowing visualization of Spotify Web, YouTube, Beatport, or system audio while using headphones.
- [x] **True ITU-R BS.1770 LUFS Loudness Metering**: Real-time integrated loudness and headroom monitoring for broadcast compliance.
- [x] **Digital Peak dBFS & Peak-Hold Needles**: Professional audio console VU meter with clip alert indicators.
- [x] **Calibrated Broadcast Headroom Targets & Quick Toggle**: Dual broadcast reference markers on the live VU meter bar with real-time headroom telemetry and color cues:
  - **Web Radio / BUTT Safe Limit (`-3.0 dBFS` / `+3.0 dB` headroom)**: Calibrated for lossy MP3 web radio encoders (Icecast / Shoutcast) to prevent inter-sample peak distortion.
  - **Stream Peak Ceiling for OBS (`-1.0 dBFS` / `+1.0 dB` headroom)**: Calibrated for live video broadcasts on Twitch, Mixcloud Live, YouTube, and Kick to maximize sound pressure without AAC compression clipping.
  - **Quick HUD Micro-Toggle & Settings Sync**: Toggle between calibrated broadcast markers mode (default) and clean mode via a compact badge (`🎯 TARGETS: ON/OFF`) or from the Master Studio Setup console (`Alt+5`), fully persisted in `localStorage` and synchronized across multi-screen windows via `BroadcastChannel`.
- [x] **Standby Synthetic Audio Simulator**: Built-in animated frequency generator keeping visualizers active when no live audio feed is playing.

---

### 9. 🌉 Universal Multi-Platform DJ Hardware Bridge
- [x] **Denon DJ StageLinq**: UDP broadcast discovery and WebSocket relay (`server/stagelinq-bridge.js`) parsing track titles, artists, BPM, and fader state from Prime hardware.
- [x] **Pioneer Pro DJ Link / Rekordbox**: Auto-syncs with CDJ-2000NXS2, CDJ-3000, and XDJ players over UDP ports 50000/50002.
- [x] **Native Instruments Traktor Pro 3 & 4**: Monitors live session history (`.nml`) and metadata for seamless track detection.
- [x] **Universal REST / File Drop API**: File drop and HTTP REST endpoints for Serato DJ Pro and VirtualDJ.
- [x] **Now Playing Text File Exporter**: Real-time `nowplaying.txt` generation for OBS stream overlays and broadcast graphics.

---

### 10. 🎧 Pioneer CDJ-3000 Phrase Meter & CDJ-2000 Phase Visualizer *(NEW)*
- [x] **Dual Pioneer CDJ Visualizer Suite**: Built right into the Live Performance Deck alongside the master BPM readout.
- [x] **3 Selectable Visualizer Modes**:
  1. **CDJ-3000 Phrase Mode**: Authentic Rekordbox structural phrase engine tracking standard electronic & club song architecture (`INTRO`, `UP BUILD`, `CHORUS / MAIN DROP`, `BREAKDOWN`, `OUTRO`).
     - **Pioneer Fluorescent Color Badges**: Cyan (`INTRO`), Amber Gold (`UP`), Hot Pink (`CHORUS/DROP`), Violet (`BREAKDOWN`), Blue (`OUTRO`).
     - **8-Segment Bar Progress Track**: Real-time filled segments and glowing pulse indicators for the active bar.
     - **Drop & Breakdown Countdown**: Digital countdown showing remaining bars until the drop (`-4 BARS TO DROP 1`, `● DROP READY`).
     - **Micro Song Minimap**: Overview of the full track structure highlighting completed, active, and upcoming song phrases.
  2. **CDJ-2000 Phase Mode**: Classic Pioneer 4-beat phase grid with active LED illumination blocks, continuous 60FPS sub-beat sweep needle, and big bold `BAR 03 / BEAT 1` digital countdown.
  3. **DUAL Mode**: Stacked combined display featuring both the CDJ-3000 structural phrase analysis track and the CDJ-2000 4-beat phase pulse meter simultaneously.
- [x] **Hardware Pro DJ Link & Audio Beat Clock**: Automatically derives phase and phrase data from Pioneer Pro DJ Link / Rekordbox / StageLinQ beat packets when connected, with seamless fallback to microphone / line-in audio onset detection in standalone mode.
- [x] **Tap-to-Resync Downbeat**: 1-click downbeat resynchronization directly from the console to snap to Beat 1 anytime.
- [x] **Sub-Beat BPM Pips**: 4-beat pulse indicators underneath the master BPM readout for instant tempo visualization.

---

### 11. 🖥️ Multi-Screen, OBS Broadcast & DJ Branding
- [x] **Zero-FOUC Clean Display Mode**: `?mode=obs` or `?mode=stage` loads visualizer without UI controls for clean projector or second screen output.
- [x] **Transparent OBS Browser Source**: `?overlay=true` removes background canvas for alpha-blended transparent stream overlays.
- [x] **Detached Master Control Console**: `?mode=controller` opens a dedicated full-featured control window on a laptop while streaming visualizer full-screen to stage displays.
- [x] **Settings Panel Master Hub**: Direct access within the Settings drawer (`🎛️ MASTER` subtab) to open the Master Controller, launch the 2nd Screen clean display popup, and perform a full Factory Reset with visual feedback.
- [x] **4-Switch Live Rocker Power Deck**: Real-time tactile rocker switches on the Live Performance Deck for instant toggling of **DJ Logo [L]**, **Station Logo [S]**, **Flyer / Promo [Y]**, and **Now Playing Track Overlay [N]**.
- [x] **Compact System Audio Capture**: Sleek, balanced `🖥️ SYS AUDIO` button for capturing line-in/tab audio with precision headroom and peak meters.

---

### 12. 📋 Scene Configuration Banner, Softened Warning States & Requirements Legend *(NEW)*
- [x] **Prominent Scene Configuration Banner**: Full-width button positioned prominently below the Visual FX Bank title in the left FX pane, featuring high-visibility glowing typography (`📋 SCENE CONFIGURATION & MATRIX`), subtitle, and `[M] CONFIG` badge.
- [x] **Requirements Legend Strip**: Dedicated horizontal key on the FX pane and in the Scene Matrix header clearly defining all icons:
  - `✓ 🎤 AUDIO`: Live audio input active and supplying frequency FFT data.
  - `✓ 🎛️ DECKS`: Hardware DJ decks telemetry streaming (StageLinQ / Pro DJ Link).
  - `✓ 🌐 NET`: Internet connection online for NIST atomic sync.
  - `✗`: Unplugged / Disconnected.
- [x] **Softened Warning & Grayed-Out State**: Softens unmet scenes (such as FX 3 DJ Deck Waveforms when decks are unplugged) to **84% opacity** (`opacity: 0.84`, `grayscale(0.20) brightness(0.92)`) with an amber warning border and a dedicated `⚠️ DECK REQUIRED` chip. Avoids extreme 40% dimming so scenes never appear broken or permanently non-functional.
- [x] **Hover Restoral & Safe Fallback**: Hovering over an unmet scene card instantly restores 100% full opacity and saturation; selecting an unmet scene runs safely with audio spectrum fallback and an informative toast notification.

---

### 13. 🩺 Live Performance Console Health Mini Strip & Studio Diagnostics Center *(NEW)*
- [x] **Live Performance Console Health Mini Strip**: Subtle status bar embedded directly into the header of `#pane-perform`:
  - **🎧 Audio In**: Green for external audio interfaces (USB, Thunderbolt, line-in), Amber for MacBook internal mic, Red for disconnected/muted.
  - **🎛️ DJ Decks**: Green when decks are connected stating live on-the-wire protocol (`StageLinQ`, `Pro DJ Link`), Red when offline.
  - **📶 Network**: Green with wired (`🔌`) vs wireless (`📶`) detection and lightweight round-trip latency (measured every 15s via non-intrusive HEAD ping), Amber/Red when degraded or offline.
  - **⚡ Engine / Hardware Perf**: Live render loop smoothed FPS and JS heap memory (`60 FPS • 42MB`).
  - **📡 Broadcast / Stream**: OBS browser source and stage window status, with BUTT safe headroom monitoring and instant clipping alert (`BUTT: CLIPPING! ⚠️`).
  - **`🩺 DIAGNOSTICS` Launcher Button**: Direct 1-click launcher and `Alt+H` shortcut.
- [x] **Studio Health & Telemetry Diagnostics Center Modal**: Comprehensive 6-subsystem diagnostic modal (`#studio-health-modal-backdrop`):
  - **Audio In Subsystem**: Active device name, interface category, sample rate, latency, peak dBFS / LUFS meter.
  - **DJ Decks Telemetry**: Active WebSocket bridge, protocol source, packet rate (pkts/sec) & total packet counter, active on-air deck & BPM.
  - **Network & Time.is Sync**: Medium (Wired vs Wi-Fi), ping RTT, downlink bandwidth, NIST atomic clock sync offset.
  - **Engine & Hardware Perf**: Smoothed FPS, frame time, JS heap memory allocated/used, active Three.js scene, WebGL renderer.
  - **Philips Hue & DMX**: Bridge IP address, sync mode, bound entertainment bulbs count, rate limiter queue.
  - **Broadcast, OBS & BUTT**: Browser source feed mode, 2nd screen stage window, BUTT safe headroom compliance (-3.0 dBFS target), nowplaying export.
  - **Overall Subsystem Health Pill**: `● ALL SYSTEMS OPERATIONAL`, `▲ MINOR WARNINGS`, `✖ CRITICAL ATTENTION REQUIRED`.
  - **Automated Self-Test (`🧪 Run Full Self-Test`)**: Sequentially verifies all 6 subsystems with live status toast.
  - **Diagnostic Report Export (`📋 Copy Diagnostic Report`)**: Generates and copies formatted markdown report to system clipboard.

---

### 14. ⚡ Native macOS & Windows Startup Launchers, Menu Bar / System Tray & Deployment Bundling *(NEW)*
- [x] **Standalone macOS Native Launcher (`DJ VFX Launcher.app` / `mac-launcher/LauncherApp.swift`)**: Compiled Apple Silicon SwiftUI + AppKit `.app` bundle with custom retina `AppIcon.icns`, real-time `:5173` / `:8080` port status probing, collapsible console log drawer, and live `NSStatusItem` (`⚡ VFX`) in the macOS Menu Bar.
- [x] **Standalone Windows Native Launcher (`DJ VFX Launcher.exe` / `win-launcher/LauncherApp.cs` / `DJ VFX Launcher.bat`)**: Compiled `.NET` WinForms application with custom neon 4-bar equalizer icon in the **Windows System Tray (`NotifyIcon`)**, live telemetry strip, and automatic detection of packaged `DJ VFX Studio.exe` vs. source repo.
- [x] **Integrated Electron Mode Switcher (`electron/launcher-manager.cjs` / `⌘/Ctrl + Shift + M`)**: Built directly into the Electron desktop app with synchronized Menu Bar / System Tray, macOS Dock menu, and `Modes` application menu.
- [x] **8 Selectable Startup & Display Modes (All Configurable as Default)**:
  1. `studio` *(Initial Default)*: Full Studio Mode (Vite WebGL `:5173` + Hardware Bridge `:8080` + Main Studio UI).
  2. `stage`: Clean Stage / Projector Mode (`?mode=stage&clean=true`).
  3. `dual-rig`: Detached Master Control Console (`?mode=controller`) + Clean Stage Output (`?mode=stage&clean=true`).
  4. `obs` & `obs-overlay`: OBS Clean Stream Feed (`?mode=obs`) and OBS Transparent Alpha Overlay (`?mode=obs&overlay=true`) with automatic clipboard URL copy.
  5. `electron`: Native Electron Desktop App + 2nd-Screen Stage Projector.
  6. `bridge-only` & `vite-only`: Service-Only Modes for headless Hardware Bridge (`:8080`) or standalone WebGL Visualizer (`:5173`).
- [x] **Dynamic Add / Remove Menu Bar & System Tray Toggle**: Instant runtime toggle to add or remove the launcher icon from the **macOS Menu Bar** or **Windows System Tray**, persisted in `~/.dj-vfx-launcher.json`.
- [x] **Downloadable Mac & Windows Deployment Bundling**: Packaged `.dmg`/`.zip` (macOS) and NSIS/Portable `.exe` (Windows) releases bundle the native launchers automatically and run an embedded local HTTP server on `:5173` so OBS Browser Sources and multi-window browser modes work out-of-the-box without Node.js or Vite installed.

---

### 15. 🚀 JkMcLaren Live Flight Deck & Social Launchpad *(NEW - Phase 1 Complete)*
- [x] **Dedicated Desktop Launcher Integration**: Embedded directly into the macOS Native Launcher (`DJ VFX Launcher.app` via `WKWebView`), Windows Native Launcher, and Electron Mode Launcher on a dedicated `🌐 Website & Flight Deck` tab.
- [x] **Dedicated Widescreen Dashboard (`http://localhost:5173/flight-deck.html`)**: Spacious 1360px desktop webapp served by Vite / Universal Bridge with popup launcher from VFX Studio console (`[🌐 FLIGHT DECK]` / `Alt+0`).
- [x] **Zero-Conflict Node Service (`server/flight-deck-service.js`)**: Linked directly to the sibling `jkmclaren-dj-website` repository; routes `/api/flightdeck/status`, `/api/flightdeck/sync-stream`, and `/api/flightdeck/sets` via the existing Universal Bridge (`:8080`) and Vite dev middleware (`:5173`).
- [x] **1-Click Sync & Cloudflare Production Deployment**: Executes upstream git pull, automated data scrapers (`fetch-soundcloud`, `fetch-mixcloud`, `sync-airtable`), compiles Vite production build check, stages updated JSON data caches, commits with timestamped message, pushes to GitHub `main`, and live-polls `jkmclaren.com/build.json` until Cloudflare edge deployment is verified live.
- [x] **Streaming SSE Terminal Console**: Live stdout/stderr terminal window embedded directly in the UI with auto-scrolling, clear logs, and status badges.
- [x] **Recent DJ Sets Feed**: Aggregates all SoundCloud and Mixcloud sets with high-res cover art, release date, durations, and play counts.
- [x] **Phase 1 Social Launchpad Foundation**: Pre-wires sets with `📱 PROMOTE` buttons for the upcoming Phase 2 9:16 Social Reel Maker and Meta Instagram/Facebook publisher.
- [x] **Universal Port & Ecosystem Directory**: Standardizes network bindings across all services: `:5173` (Vite 3D Visualizer & Widescreen Flight Deck), `:8080` (StageLinQ Universal Bridge), `:8001` (Waveform Analysis Service), and `:3333` (JkMcLaren Website Dev Server).
- [x] **Complete Ecosystem Architecture, Runbook & Guardian Guides**: Detailed architectural documentation in the [⚡ Ecosystem Architecture & Unified Runbook](file:///Users/jarikuhanen/agy/dj-vfx-studio/ECOSYSTEM_ARCHITECTURE_AND_INSTRUCTIONS.md) and [🤖 Ecosystem Agents, Skills & Automated Health Guardians Guide](file:///Users/jarikuhanen/agy/dj-vfx-studio/AGENTS_AND_SKILLS_GUIDE.md).
- [x] **Defensive Security & Vulnerability Auditing**: Automated 4-pillar security auditor with GitHub Actions weekly cron (`.github/workflows/security-audit.yml`), token exposure guards, and email reporting to `jari@kuhanen.co.uk`. Documented in the [🛡️ Security, Vulnerability & Audit Guide](file:///Users/jarikuhanen/agy/dj-vfx-studio/SECURITY_AND_VULNERABILITY_AUDITOR_GUIDE.md).

---

### 16. 🌐 Zero-Rebuild Live Website Tracklist Push & Schedule Sync *(NEW)*
- [x] **Enlarged Set Monitoring Button & Timer**: High-visibility `▶ START SET` / `⏹ LIVE` monitoring button and enlarged digital set timer positioned right next to the **Time.is** clock in both the collapsed top notch pill and the expanded Time.is banner.
- [x] **3-Way Website Push Toggle (`AUTO` | `ON` | `OFF`)**: Defaults to **`AUTO`** (automatically tracks the live `jkmclaren.com/events.json` Airtable schedule in UK time, arming 15m before start, pushing tracks live, and archiving the set on show end or physical Stop), alongside manual **`ON`** (spontaneous sets) and **`OFF`** (local-only monitoring).
- [x] **Next Scheduled Set Console Card**: Displays the next upcoming broadcast (station alias badge, show title, UK date/time/duration, live 1s countdown, and `🔴 ON AIR SCHEDULED` indicator) directly on the main Live Performance Deck (`#pane-perform`).
- [x] **Verified Track Store Link Resolver (`server/track-links-service.js`)**: Enriches every pushed track with cover art, length, and verified **Traxsource** and/or **Beatport** links (with **Spotify** / **Apple Music** fallback if neither DJ store matches, and cleanly blank if no verified match exists).
- [x] **Cloudflare Worker + D1 Zero-Rebuild Delivery (`server/website-live-push.js`)**: Authenticated Bearer-token delivery (`/api/website-live/*` → `https://jkmclaren.com/api/live/*`) powering the website's dedicated Live Tracklist Window, automatic **Flight Log • Set Tracklists** archive, and tracklist hot-link icons on **Latest DJ Sets** cards. Documented in [LIVE_WEBSITE_TRACKLIST_PUSH_GUIDE.md](LIVE_WEBSITE_TRACKLIST_PUSH_GUIDE.md).

---

## 🔮 Roadmap & Upcoming Features

- [ ] **Phase 2: Social Promo & Reel Maker Lab**: Interactive 9:16 vertical video canvas generator inside VFX Studio with audio scrubber, waveform overlay, and flyer motion templates.
- [ ] **Phase 3: 1-Click Meta API Instagram & Facebook Publisher**: Programmatic upload of rendered promo reels and stories directly to Instagram Creator and Facebook DJ Page.
- [ ] **DMX512 / Art-Net Output Support**: Direct Ethernet/USB DMX output for controlling physical stage moving heads and laser bars from the visualizer's sequencer.
- [ ] **Custom Video Loop Background Layer**: Ability to import MP4/WebM video loops to blend behind the 3D visualizer scenes.
- [ ] **Ableton Link Wireless Sync**: Native Ableton Link synchronization for wireless BPM and phase locking with Ableton Live, Traktor, and Pioneer DJ hardware.
- [ ] **MIDI Controller Mapping**: Comprehensive MIDI learn interface allowing physical knobs and faders to control scene parameters, bloom, speed, and manual strobes.
- [ ] **Multi-Camera Preset Director**: Automated cinematic camera switcher with beat-synchronized transitions and orbital path presets.
- [ ] **Custom Shader Preset Importer**: Support for loading external Shadertoy/ISF GLSL shaders directly into the VFX bank.
