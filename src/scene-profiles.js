// =========================================================================
// SCENE PROFILES & REACTIVE ENGINE MATRIX MANAGER
// Per-scene parameter memory (Logos, Positioning, Spin, Macro Faders, Lighting & DMX)
// =========================================================================

import { getDerivedDjName, getDjProfile } from './services/dj-profile.js';

export const REACTIVE_TAG_DEFINITIONS = {
    direct_deck: {
        id: 'direct_deck',
        label: 'Direct Deck (StageLinQ)',
        icon: '🎚️',
        color: '#ffaa00',
        bg: 'rgba(255, 170, 0, 0.15)',
        border: 'rgba(255, 170, 0, 0.45)'
    },
    audio_fft: {
        id: 'audio_fft',
        label: 'Live Audio FFT',
        icon: '🎧',
        color: '#00ffcc',
        bg: 'rgba(0, 255, 204, 0.15)',
        border: 'rgba(0, 255, 204, 0.45)'
    },
    bpm_sync: {
        id: 'bpm_sync',
        label: 'BPM / Beat Sync',
        icon: '⏱️',
        color: '#00aaff',
        bg: 'rgba(0, 170, 255, 0.15)',
        border: 'rgba(0, 170, 255, 0.45)'
    },
    transients: {
        id: 'transients',
        label: 'Kick Transients',
        icon: '💥',
        color: '#ff3366',
        bg: 'rgba(255, 51, 102, 0.15)',
        border: 'rgba(255, 51, 102, 0.45)'
    },
    physical_rig: {
        id: 'physical_rig',
        label: 'Physical Rig Simulation',
        icon: '🪩',
        color: '#bb88ff',
        bg: 'rgba(187, 136, 255, 0.15)',
        border: 'rgba(187, 136, 255, 0.45)'
    }
};

export const REQUIREMENT_DEFINITIONS = {
    audio: {
        id: 'audio',
        label: 'Audio Input',
        shortLabel: 'AUDIO',
        icon: '🎤',
        metText: '✓ 🎤 AUDIO',
        unmetText: '✗ 🎤 AUDIO',
        metTooltip: 'Audio Input: Connected & Active',
        unmetTooltip: 'Audio Input: Disconnected / Muted'
    },
    deck: {
        id: 'deck',
        label: 'Hardware Deck',
        shortLabel: 'DECK',
        icon: '🎛️',
        metText: '✓ 🎛️ DECK',
        unmetText: '✗ 🎛️ DECK',
        metTooltip: 'Hardware DJ Deck: Streaming Live Telemetry (StageLinQ / Pro DJ Link)',
        unmetTooltip: 'Hardware DJ Deck: Disconnected / Unplugged'
    },
    internet: {
        id: 'internet',
        label: 'Internet Connection',
        shortLabel: 'NET',
        icon: '🌐',
        metText: '✓ 🌐 NET',
        unmetText: '✗ 🌐 NET',
        metTooltip: 'Internet: Online & Connected',
        unmetTooltip: 'Internet: Offline / Disconnected'
    }
};

export const SCENE_METADATA = [
    {
        id: 0,
        name: '3D Studio EQ',
        hotkey: '1',
        category: 'eq',
        categoryLabel: 'Equalizers & Decks',
        icon: '📊',
        reactiveTags: ['audio_fft'],
        requirements: { audio: true, deck: false, internet: false, strictDeck: false },
        summary: 'Multi-band studio frequency equalizer bars',
        description: 'Directly driven by the live audio FFT spectrum engine. Separates incoming sound into 5 discrete frequency bands (Sub-Bass, Bass, Low-Mid, High-Mid, Treble) and stereo levels to modulate 3D bar height and color gradients.'
    },
    {
        id: 1,
        name: 'Circular Spectrum',
        hotkey: '2',
        category: 'eq',
        categoryLabel: 'Equalizers & Decks',
        icon: '🎯',
        reactiveTags: ['audio_fft', 'transients'],
        requirements: { audio: true, deck: false, internet: false, strictDeck: false },
        summary: 'Radial circular audio spectrum analyzer',
        description: 'Reacts to live multi-band audio frequencies: sub-bass pulses expand the core radial ring, mid frequencies deform orbital arcs, and treble spikes trigger outward particle bursts.'
    },
    {
        id: 2,
        name: 'Fluid Wave Matrix',
        hotkey: '3',
        category: 'eq',
        categoryLabel: 'Equalizers & Decks',
        icon: '🌊',
        reactiveTags: ['audio_fft', 'transients'],
        requirements: { audio: true, deck: false, internet: false, strictDeck: false },
        summary: 'Interactive 3D fluid surface grid',
        description: 'Time-domain audio oscilloscope waveforms and low-end bass ripples displace vertices across a high-resolution 3D fluid matrix with smooth wave propagation.'
    },
    {
        id: 3,
        name: 'Hellfire Waveforms',
        hotkey: '4',
        category: 'spooky',
        categoryLabel: 'Halloween Spooky',
        icon: '🔥',
        reactiveTags: ['direct_deck', 'audio_fft', 'transients', 'bpm_sync'],
        requirements: { audio: false, deck: true, internet: false, strictDeck: true },
        summary: 'Direct player telemetry, roaring inferno fire waveforms & smoke dissolution',
        description: 'Halloween dual-deck inferno engine: Reads direct Denon StageLinQ telemetry (track position, platter motion, BPM, fader weights, cue points). Decks realign dynamically on crossfades with billowing smoke plumes pouring off outgoing tracks. Central baseline roars into Hellfire flame with 520 tumbling embers and flickering candlelight on kick drums.'
    },
    {
        id: 4,
        name: 'Spinning Disco Ball',
        hotkey: '5',
        category: 'disco',
        categoryLabel: 'Disco & Stage Lights',
        icon: '🪩',
        reactiveTags: ['physical_rig'],
        requirements: { audio: true, deck: false, internet: false, strictDeck: false },
        summary: 'Authentic nightclub mirror ball with suspension sway',
        description: 'Deliberately decoupled from audio twitching to deliver an authentic, high-end nightclub centerpiece: features continuous motorized rotation, realistic catenary chain sag, and subtle multi-frequency suspension pendulum wobble with crystal pinspots.'
    },
    {
        id: 5,
        name: 'Dual-Bank Lasers',
        hotkey: '6',
        category: 'laser',
        categoryLabel: 'Lasers & Beams',
        icon: '⚡',
        reactiveTags: ['audio_fft', 'bpm_sync', 'transients'],
        requirements: { audio: true, deck: false, internet: false, strictDeck: false },
        summary: 'Concert motorized dual-bank laser array',
        description: 'Motorized pan/tilt mirrors track the musical grid (1/2, 1, 2, or 4 beats), while laser intensities, fan spreads, and flash strobes pulse to audio transient peaks and sub-bass impact.'
    },
    {
        id: 6,
        name: 'Saber Multi-Beams',
        hotkey: '7',
        category: 'laser',
        categoryLabel: 'Lasers & Beams',
        icon: '💥',
        reactiveTags: ['audio_fft', 'bpm_sync', 'transients'],
        requirements: { audio: true, deck: false, internet: false, strictDeck: false },
        summary: 'Rotating aerial saber fan and color chasers',
        description: 'Rotating saber fan, beam angles, and color swaps synchronized with musical beat triggers and mid/treble transients with volumetric haze scattering.'
    },
    {
        id: 7,
        name: 'Strobe Rings',
        hotkey: '8',
        category: 'laser',
        categoryLabel: 'Lasers & Beams',
        icon: '💫',
        reactiveTags: ['audio_fft', 'transients'],
        requirements: { audio: true, deck: false, internet: false, strictDeck: false },
        summary: 'High-intensity concentric xenon strobe bursts',
        description: 'Concentric expanding rings fire intensely on kick drum drops, high transient spikes, and manual strobe triggers, creating a dramatic arena drop effect.'
    },
    {
        id: 8,
        name: 'Synthwave Grid',
        hotkey: '9',
        category: 'wire',
        categoryLabel: 'Cyber, Retro & Matrix',
        icon: '🌅',
        reactiveTags: ['audio_fft'],
        requirements: { audio: true, deck: false, internet: false, strictDeck: false },
        summary: 'Infinite 80s neon perspective wireframe terrain',
        description: 'Infinite neon wireframe perspective grid whose undulating terrain hills deform to bass frequencies, with forward flight speed reactive to overall audio loudness.'
    },
    {
        id: 9,
        name: 'Synthwave River & Sun',
        hotkey: '0',
        category: 'wire',
        categoryLabel: 'Cyber, Retro & Matrix',
        icon: '🌄',
        reactiveTags: ['audio_fft'],
        requirements: { audio: true, deck: false, internet: false, strictDeck: false },
        summary: 'Neon digital sunset canyon and undulating river',
        description: 'Glowing digital sunset scanlines and undulating canyon river valleys deforming dynamically to track bass and mid-range rhythms.'
    },
    {
        id: 10,
        name: 'Matrix Code Rain',
        hotkey: 'Q',
        category: 'wire',
        categoryLabel: 'Cyber, Retro & Matrix',
        icon: '💻',
        reactiveTags: ['audio_fft', 'transients'],
        requirements: { audio: true, deck: false, internet: false, strictDeck: false },
        summary: 'Falling digital green glyph rain with glitch spikes',
        description: 'Falling digital green glyph cascades accelerate and flare in brightness on high-frequency hi-hats and snares, with full CRT glitch degaussing on heavy drops.'
    },
    {
        id: 11,
        name: 'Retro Arcade 80s',
        hotkey: 'W',
        category: 'wire',
        categoryLabel: 'Cyber, Retro & Matrix',
        icon: '👾',
        reactiveTags: ['audio_fft'],
        requirements: { audio: true, deck: false, internet: false, strictDeck: false },
        summary: 'Pixelated arcade vectors and nostalgic geometry',
        description: 'Geometric arcade vectors and 80s wireframe shapes pulsing and bouncing to low-end audio impulses.'
    },
    {
        id: 12,
        name: 'Warp Starfield',
        hotkey: 'E',
        category: 'space',
        categoryLabel: 'Space & Galaxy',
        icon: '🚀',
        reactiveTags: ['audio_fft', 'transients'],
        requirements: { audio: true, deck: false, internet: false, strictDeck: false },
        summary: 'Hyperdrive warp-speed star streaks',
        description: 'Sub-bass impact and kick transients drive warp-drive acceleration, stretching thousands of stars into relativistic streaks during high-energy segments.'
    },
    {
        id: 13,
        name: 'Spiral Galaxy Vortex',
        hotkey: 'R',
        category: 'space',
        categoryLabel: 'Space & Galaxy',
        icon: '🌌',
        reactiveTags: ['audio_fft', 'transients'],
        requirements: { audio: true, deck: false, internet: false, strictDeck: false },
        summary: 'Celestial spiral galaxy with multi-band suction',
        description: 'Multi-band audio frequency mapping: core black hole suction reacts to sub-bass, galactic arms expand with mid frequencies, and peripheral cosmic dust sparkles on treble.'
    },
    {
        id: 14,
        name: 'Hyper Particle Stream',
        hotkey: 'T',
        category: 'space',
        categoryLabel: 'Space & Galaxy',
        icon: '✨',
        reactiveTags: ['audio_fft'],
        requirements: { audio: true, deck: false, internet: false, strictDeck: false },
        summary: 'Continuous multi-strand spline particle stream',
        description: 'Smooth Bass/Mid/Treble continuous multi-strand spline curves and orbiting pulsar flares flowing gracefully without abrupt jumps or twitching.'
    },
    {
        id: 15,
        name: 'Time.is Clock',
        hotkey: 'Y',
        category: 'wire',
        categoryLabel: 'Cyber, Retro & Matrix',
        icon: '⏱️',
        reactiveTags: ['direct_deck'],
        requirements: { audio: false, deck: false, optionalDeck: true, internet: true, strictDeck: false },
        summary: 'Precision studio clock & live track bar counters',
        description: 'Displays precision local time & UTC clock, integrated with direct StageLinQ track time elapsed, time remaining, current deck BPM, and breakdown bar countdowns.'
    },
    {
        id: 16,
        name: 'Sweeping Godrays',
        hotkey: 'U',
        category: 'disco',
        categoryLabel: 'Disco & Stage Lights',
        icon: '🔦',
        reactiveTags: ['bpm_sync', 'audio_fft', 'transients'],
        requirements: { audio: true, deck: false, internet: false, strictDeck: false },
        summary: 'Moving-head concert beams with musical bar chase',
        description: 'Moving-head godray fixtures sweep across the arena on synchronized musical bar divisions (4-beat and 8-beat chase patterns), with beam core intensity pulsing to bass and beat timing.'
    },
    {
        id: 17,
        name: 'White Godrays & Fog',
        hotkey: 'I',
        category: 'disco',
        categoryLabel: 'Disco & Stage Lights',
        icon: '☁️',
        reactiveTags: ['bpm_sync', 'audio_fft'],
        requirements: { audio: true, deck: false, internet: false, strictDeck: false },
        summary: 'Cathedral volumetric white beams and rolling fog',
        description: 'Volumetric stadium white godrays and heavy ground fog wisps, sweeping in sync with bar divisions and surging on beat drops.'
    },
    {
        id: 18,
        name: 'Disco Floor & Godrays',
        hotkey: 'O',
        category: 'disco',
        categoryLabel: 'Disco & Stage Lights',
        icon: '🪩',
        reactiveTags: ['audio_fft', 'bpm_sync'],
        requirements: { audio: true, deck: false, internet: false, strictDeck: false },
        summary: 'Illuminated 70s dance floor tiles & overhead beams',
        description: 'Illuminated retro disco dance floor tiles light up with audio spectrum and beat waves, combined with sweeping overhead volumetric pinspots.'
    },
    {
        id: 19,
        name: 'VHS Dreamlover',
        hotkey: 'P',
        category: 'anthems',
        categoryLabel: 'Track Anthems',
        icon: '📼',
        reactiveTags: ['audio_fft', 'bpm_sync', 'transients'],
        requirements: { audio: true, deck: false, internet: false, strictDeck: false },
        summary: 'Retro CRT tape glitch, 16-beat text & godrays',
        description: 'Text phrases alternate every 16 beats based on current deck BPM; CRT magnetic tape tracking lines, chromatic aberration, and degauss glitch shaders spike on heavy kick hits.'
    },
    {
        id: 20,
        name: 'Pumpkin Disco',
        hotkey: '[',
        category: 'spooky',
        categoryLabel: 'Halloween Spooky',
        icon: '🎃',
        reactiveTags: ['audio_fft', 'bpm_sync', 'transients', 'physical_rig'],
        requirements: { audio: true, deck: false, internet: false, strictDeck: false },
        summary: '10-lobe squashed pumpkin mirror ball & lens beams',
        description: 'Motorized 10-lobe squashed pumpkin mirror ball with natural chain wobble and steady disco spin. Two moving heads and 5 bottom fixtures shoot volumetric beams originating bang from the center of their lenses, tracking front facets in musical figures while mirror facet sparkles and hearth embers respond to treble and sub-bass.'
    },
    {
        id: 21,
        name: 'Haunted Manor',
        hotkey: ']',
        category: 'spooky',
        categoryLabel: 'Halloween Spooky',
        icon: '🏚️',
        reactiveTags: ['audio_fft', 'bpm_sync', 'transients'],
        requirements: { audio: true, deck: false, internet: false, strictDeck: false },
        summary: 'Gothic Victorian manor, rave windows & lightning',
        description: 'Gothic Victorian manor with upstairs windows pulsing like rave mini-lights to musical beats; bass drops trigger volumetric lightning flashes illuminating rain, cemetery headstones, and dead trees.'
    },
    {
        id: 22,
        name: 'Direct Video Player',
        hotkey: 'V',
        category: 'video',
        categoryLabel: 'Video Loops & Media',
        icon: '🎬',
        reactiveTags: ['bpm_sync'],
        requirements: { audio: false, deck: false, internet: false, strictDeck: false },
        summary: 'Direct full-screen video playback with seamless clip transitions',
        description: 'Clean, full-screen direct video playback for music videos and visual loops with seamless real-time transitions (Crossfade, Cut, Glitch, Zoom, Strobe).'
    },
    {
        id: 23,
        name: 'Retro VHS Text',
        hotkey: '\\',
        category: 'wire',
        categoryLabel: 'Cyber, Retro & Matrix',
        icon: '📼',
        reactiveTags: ['audio_fft', 'bpm_sync', 'transients'],
        requirements: { audio: true, deck: false, internet: false, strictDeck: false },
        summary: '3-Line rotating VHS glitch typography, custom light tint & phosphor',
        description: 'Customizable 3-line rotating VHS CRT glitch typography with customizable phosphor color, godray light tint, CRT text styles, DJ profile branding, and automatic clean track title extraction.'
    },
    {
        id: 24,
        name: 'Another Chance',
        hotkey: '\'',
        category: 'anthems',
        categoryLabel: 'Track Anthems',
        icon: '❤️',
        reactiveTags: ['audio_fft', 'bpm_sync', 'transients'],
        requirements: { audio: true, deck: false, internet: false, strictDeck: false },
        summary: 'Pulsating NYC red heart, rain reflections, sodium bokeh & house beat expansion',
        description: 'Tribute to Roger Sanchez\'s iconic house anthem: A massive procedural red glowing heart beats in dual-phase systolic sync to the 4/4 rhythm. Expands and radiates warm crimson light on kicks, surrounded by wet Manhattan asphalt rain reflections, atmospheric steam plumes, and sodium streetlamp bokeh.'
    },
    {
        id: 25,
        name: 'Retro Glitch Xmas',
        hotkey: ';',
        category: 'christmas',
        categoryLabel: 'Christmas',
        icon: '🎄',
        reactiveTags: ['audio_fft', 'bpm_sync', 'transients'],
        requirements: { audio: true, deck: false, internet: false, strictDeck: false },
        summary: '5.0s retro VHS glitch Xmas tree followed by neon retro DJ logo',
        description: 'Cyber-retro CRT Christmas sequence: opens with a glitching digital equalizer Christmas tree and bold "MERRY CHRISTMAS" typography with slit-scan entrance and cyan/magenta RGB split, then glitches smoothly into a glowing neon retro DJ logo and tagline before looping seamlessly.'
    },
    {
        id: 26,
        name: 'Spinning Xmas Bauble',
        hotkey: ',',
        category: 'christmas',
        categoryLabel: 'Christmas',
        icon: '🔴',
        reactiveTags: ['audio_fft', 'physical_rig'],
        requirements: { audio: false, deck: false, internet: false, strictDeck: false },
        summary: 'Faceted mirror-glass Christmas bauble on gold chain with snowflakes & bow',
        description: 'Based on the nightclub Spinning Disco Ball rig: a large faceted mirror-glass Christmas bauble with painted gold snowflake filigree, fluted antique-gold crown cap, velvet ribbon bow, and 17-link gold hanging chain with catenary sway, studio pinspots, 1,200 sparkling stars, and gently drifting 3D snowflakes.'
    },
    {
        id: 27,
        name: 'Hanging Xmas Baubles',
        hotkey: '.',
        category: 'christmas',
        categoryLabel: 'Christmas',
        icon: '✨',
        reactiveTags: ['audio_fft', 'physical_rig'],
        requirements: { audio: false, deck: false, internet: false, strictDeck: false },
        summary: 'Multiple gold & red Christmas baubles hanging at staggered heights with mutating snowflakes',
        description: 'Luxury multi-bauble Christmas cluster featuring gleaming crimson red and 24k champagne gold clearcoat glass ornaments suspended at staggered heights on taut braided gold cords. Wrapped in seamless 3D mutating snowflake filigree shells, antique-gold scalloped crown caps, gently tumbling mutating crystal snowflakes, and warm festive fairy-light bokeh.'
    },
    {
        id: 28,
        name: 'Christmas Ski Village',
        hotkey: 'K',
        category: 'christmas',
        categoryLabel: 'Christmas',
        icon: '🎿',
        reactiveTags: ['audio_fft', 'bpm_sync', 'transients'],
        requirements: { audio: false, deck: false, internet: false, strictDeck: false },
        summary: 'La Folie Douce alpine après-ski party terrace, DJ stage, dancing crowd, slopes, gondolas & aurora',
        description: 'La Folie Douce Val d\'Isère "Ibiza on the Snow" Christmas ski village: realistic ridged-multifractal Alpine peaks, undulating Northern Lights, Santa & 6 reindeer sleigh flyby, floodlit ski slopes with skiers & gliding ski bubbles, elevated open-air La Folie Douce DJ stage with live saxophonist, cabaret dancers, hands-in-the-air après-ski crowd dancing on tables, sweeping concert beams, confetti cannons, CO2/champagne jets, hyper-detailed botanical Christmas tree, and progressive snow buildup across the entire village.'
    },
    {
        id: 29,
        name: 'Cosy Fireplace',
        hotkey: 'J',
        category: 'christmas',
        categoryLabel: 'Christmas',
        icon: '🔥',
        reactiveTags: ['audio_fft', 'bpm_sync', 'transients'],
        requirements: { audio: false, deck: false, internet: false, strictDeck: false },
        summary: 'Realistic cosy brick hearth fireplace with crackling flames, carved cast-iron fireback & optional FLIR thermal modes',
        description: 'Warm, painterly realistic fireplace setting inspired by classic 4K cosy hearth visuals: recessed stone brick firebox walls catching rich warm firelight, ornate cast-iron relief fireback, wrought-iron andirons & grate, glowing ember bed, stacked charred oak logs, layered crackling golden-amber flames & rising embers, plus optional FLIR false-color thermal club modes in Scene Config.'
    },
    {
        id: 30,
        name: '8-Bit Winter Arcade',
        hotkey: 'B',
        category: 'christmas',
        categoryLabel: 'Christmas',
        icon: '🕹️',
        reactiveTags: ['audio_fft', 'bpm_sync', 'transients'],
        requirements: { audio: false, deck: false, internet: false, strictDeck: false },
        summary: 'Retro pixel-art side-scrolling winter sleigh dodging obstacles at BPM speed with bass screen-shake & sparkles',
        description: 'Authentic 320×180 nearest-neighbor 8-bit/NES arcade winter level: multi-layer parallax mountains, cozy pixel cabins, snow-laden & decorated pine trees, chiptune falling snow, and a pixel Santa sleigh with galloping reindeer auto-dodging snowmen, gift stacks & ice spikes at tempo-locked speed while bass hits trigger 60 FPS screen-shake and retro power-up sparkles.'
    },
    {
        id: 31,
        name: 'Cyber-Reindeer Herd',
        hotkey: 'X',
        category: 'christmas',
        categoryLabel: 'Christmas',
        icon: '🦌',
        reactiveTags: ['audio_fft', 'bpm_sync', 'transients'],
        requirements: { audio: false, deck: false, internet: false, strictDeck: false },
        summary: 'Festive wireframe reindeer herd galloping beneath a glowing winter moon & flying Santa sleigh with stardust trail',
        description: 'Festive Christmas neon wireframe pack of 7 articulated reindeer in holly red, emerald & gold galloping across an infinite winter perspective grid beneath a luminous cratered full moon, with Santa & his sleigh flying across the sky and moon leaving a sparkling golden magic trail.'
    },
    {
        id: 32,
        name: 'London NYE: Big Ben & Eye',
        hotkey: 'F6',
        category: 'newyear',
        categoryLabel: 'New Year',
        icon: '🎡',
        reactiveTags: ['audio_fft', 'bpm_sync', 'transients'],
        requirements: { audio: false, deck: false, internet: false, strictDeck: false },
        summary: 'Animated London New Year scene with Big Ben chimes, illuminated London Eye wheel, Thames reflections & fireworks',
        description: 'Iconic London New Year\'s Eve River Thames spectacle: illuminated Gothic Elizabeth Tower (Big Ben) with BPM-locked glowing clock face & midnight belfry chimes, towering rotating London Eye Ferris wheel with 32 LED glass capsules and rim fireworks, Westminster Bridge & shimmering Thames reflections, and live countdown.'
    },
    {
        id: 33,
        name: 'Beat-Synced Pyrotechnics',
        hotkey: 'F7',
        category: 'newyear',
        categoryLabel: 'New Year',
        icon: '🎆',
        reactiveTags: ['audio_fft', 'bpm_sync', 'transients'],
        requirements: { audio: false, deck: false, internet: false, strictDeck: false },
        summary: '4-bar musical build-up firework launches detonating on the drop with long golden trails & chromatic split',
        description: 'Choreographed pyrotechnic show over a midnight skyline & shimmering water horizon: mortar shells launch across 4-bar musical build-ups and detonate squarely on the drop, painting long-persistence golden-hour embers and chromatic aberration bursts across the sky.'
    },
    {
        id: 34,
        name: 'Liquid Gold & Champagne',
        hotkey: 'F8',
        category: 'newyear',
        categoryLabel: 'New Year',
        icon: '🥂',
        reactiveTags: ['audio_fft', 'bpm_sync', 'transients'],
        requirements: { audio: false, deck: false, internet: false, strictDeck: false },
        summary: 'High-contrast rising refractive champagne bubbles & bass-splashing molten liquid-gold wave shader',
        description: 'Dark velvet high-contrast luxury backdrop filled with 110 refractive 3D Fresnel champagne bubbles and 800 fizzy micro-effervescence bubbles accelerating with track energy, layered over a displaced metallic liquid-gold wave shader that ripples and splashes upward on bass hits.'
    },
    {
        id: 35,
        name: 'Laser Tunnel & Mirrorball',
        hotkey: 'F9',
        category: 'newyear',
        categoryLabel: 'New Year',
        icon: '🪩',
        reactiveTags: ['audio_fft', 'bpm_sync', 'transients'],
        requirements: { audio: false, deck: false, internet: false, strictDeck: false },
        summary: 'Volumetric laser beams firing into a spinning faceted mirrorball, scattering beat-quantized light shards',
        description: 'Transitions from moody club haze into an explosive prism burst: concentric laser tunnel rings and 16 volumetric additive laser beams fire directly into a central spinning faceted mirrorball, scattering 260 beat-quantized diamond light shards and 620 specular facet reflections across the arena.'
    },
    {
        id: 36,
        name: '2026 → 2027 Year Morph',
        hotkey: 'F10',
        category: 'newyear',
        categoryLabel: 'New Year',
        icon: '✨',
        reactiveTags: ['audio_fft', 'bpm_sync', 'transients'],
        requirements: { audio: false, deck: false, internet: false, strictDeck: false },
        summary: 'Bold metallic 3D 2026→2027 typography fracturing into shards on breakdowns & snapping back on the beat',
        description: 'Broadcast-quality metallic 3D typography sculpted from 460 beveled gold geometric shards that morph 2026 into 2027, shattering explosively on breakdown hits or build-up tension and magnetically reassembling squarely on the beat with sweeping anamorphic lens flares and subtle film grain.'
    },
    {
        id: 37,
        name: 'Laser Mirrorball',
        hotkey: 'D',
        category: 'disco',
        categoryLabel: 'Disco',
        icon: '🪩',
        reactiveTags: ['audio_fft', 'bpm_sync', 'transients'],
        requirements: { audio: false, deck: false, internet: false, strictDeck: false },
        summary: 'Oversized hanging faceted disco ball on a chrome chain struck by 16 volumetric laser beams & club pinspots',
        description: 'Pure pitch-black club spotlight visual featuring a massive 4.95-radius faceted mirrorball suspended on an 18-link interlocked chrome hanging chain with natural pendulum sway, struck directly by 16 volumetric beat-quantized laser beams, orbiting colour pinspots, anamorphic prism flares & specular facet glints with zero background clutter.'
    },
    {
        id: 38,
        name: 'Christmas Wave',
        hotkey: 'Z',
        category: 'christmas',
        categoryLabel: 'Christmas',
        icon: '🎄',
        reactiveTags: ['audio_fft', 'bpm_sync', 'deck_waveforms', 'transients'],
        requirements: { audio: false, deck: true, internet: false, strictDeck: false },
        summary: 'Festive Christmas edition of the shared Deck Wave engine with crimson/emerald waveforms, blizzard handover mist & Northern-Lights EQ',
        description: 'Built on the exact same shared live DJ Deck Wave engine as Hellfire Waveforms: real-time Denon StageLinQ dual-deck scrolling waveforms in holly crimson, frosted emerald & champagne gold, winter blizzard frost-mist transition plumes on every fader-up handover, a 64-band Northern-Lights aurora bottom EQ, 520 GPU snowflakes & hanging glass bauble fairy lights.'
    },
    {
        id: 39,
        name: 'VHS I Love You',
        hotkey: 'G',
        category: 'anthems',
        categoryLabel: 'Track Anthems',
        icon: '❤️',
        reactiveTags: ['audio_fft', 'bpm_sync', 'transients'],
        requirements: { audio: false, deck: false, internet: false, strictDeck: false },
        summary: 'Dreamlover-style VHS CRT "I LOVE YOU" pop-out typography paired with a glossy 3D beating crimson love heart & golden-rose godrays',
        description: 'Sister anthem visual to VHS Dreamlover: razor-sharp Impact CRT phosphor "I LOVE YOU" typography with RGB chromatic aberration, Trinitron scanlines & beat-synced 3D pop-out kicks, crowned by a sculpted volumetric glossy ruby 3D love heart beating in dual-phase systolic BPM sync under 8 sweeping golden-amber & rose-crimson arena godrays.'
    },
    {
        id: 40,
        name: 'Crystal Snowfall',
        hotkey: '⇧1',
        category: 'winter',
        categoryLabel: 'Winter Special',
        icon: '❄️',
        reactiveTags: ['audio_fft', 'transients'],
        requirements: { audio: false, deck: false, internet: false, strictDeck: false },
        summary: 'Multi-depth 3D dendritic crystal snowflakes tumbling through cold volumetric moonbeams & drifting Arctic mist',
        description: '52 tumbling 3D glowing hexagonal ice crystals paired with 1,400 multi-depth GPU snowflakes and 5 sweeping volumetric moonbeams. Bass drives Arctic wind gusts while snare and treble transients trigger crisp crystalline sparkle flashes.'
    },
    {
        id: 41,
        name: 'Frosted Window',
        hotkey: '⇧2',
        category: 'winter',
        categoryLabel: 'Winter Special',
        icon: '🧊',
        reactiveTags: ['audio_fft', 'transients'],
        requirements: { audio: false, deck: false, internet: false, strictDeck: false },
        summary: 'Photorealistic hoarfrost fern crystals framing a dark moonlit winter window pane with snow drifting outside',
        description: 'Looking through a sub-zero winter glass window framed by intricate dendritic hoarfrost ferns creeping organically inward from all four edges and corners, catching moving moonlight glints while 1,200 delicate snow crystals drift outside.'
    },
    {
        id: 42,
        name: 'Aurora Borealis',
        hotkey: '⇧3',
        category: 'winter',
        categoryLabel: 'Winter Special',
        icon: '🌌',
        reactiveTags: ['audio_fft', 'transients'],
        requirements: { audio: false, deck: false, internet: false, strictDeck: false },
        summary: 'Pure full-screen volumetric northern lights curtains with emerald, cyan & violet ionization glow in a starry polar sky',
        description: 'Pure atmospheric volumetric aurora borealis filling 100% of the night sky: 6 ray-integrated geomagnetic curtain folds and 3 parallax 3D silk ribbons glowing in emerald 557.7nm oxygen, electric turquoise, and crimson-violet over 1,400 twinkling Arctic stars.'
    },
    {
        id: 43,
        name: 'Glacial Ice Cavern',
        hotkey: '⇧4',
        category: 'winter',
        categoryLabel: 'Winter Special',
        icon: '💎',
        reactiveTags: ['audio_fft', 'transients'],
        requirements: { audio: false, deck: false, internet: false, strictDeck: false },
        summary: 'Subterranean blue-diamond glacier vault with meltwater scallops, hanging icicles, caustic light contact & glossy ice floor',
        description: 'Normal-mapped Icelandic blue-glacier cavern walls with backlit turquoise skylight tunnel, glossy dark-ice cave floor reflections, 46 sculpted ceiling icicles, 6 skylight refraction shafts & 1,100 diamond-dust motes.'
    },
    {
        id: 44,
        name: 'Snowbelt Drift',
        hotkey: '⇧5',
        category: 'winter',
        categoryLabel: 'Winter Special',
        icon: '🌨️',
        reactiveTags: ['audio_fft', 'bpm_sync', 'transients'],
        requirements: { audio: false, deck: false, internet: false, strictDeck: false },
        summary: '3D forward-travelling snowfall belt through deep midnight winter mist (headlights-in-snow travel effect)',
        description: '3,400 crisp 4-variant spinning snowflakes flying smoothly toward and past the viewer in deep 3D Z-perspective out of a cold midnight winter fog vanishing point, swirling gently in air currents and accelerating on bass & BPM.'
    },
    {
        id: 45,
        name: 'Moonlit Frozen Lake',
        hotkey: '⇧6',
        category: 'winter',
        categoryLabel: 'Winter Special',
        icon: '🏔️',
        reactiveTags: ['audio_fft', 'transients'],
        requirements: { audio: false, deck: false, internet: false, strictDeck: false },
        summary: 'Serene Nordic black-ice mirror lake reflecting a giant silver winter moon with wind-swaying snow-laden pines',
        description: 'Detailed silver winter moon with 22-degree ice halo mirrored across a seamless glassy black-ice frozen lake with branching ice cracks, concentric acoustic ripples, 48 GPU wind-swaying snow-laden Nordic pines & synced lake reflections.'
    },
    {
        id: 46,
        name: 'Golden Ember Drift',
        hotkey: '⇧7',
        category: 'winter',
        categoryLabel: 'Winter Special',
        icon: '🔥',
        reactiveTags: ['audio_fft', 'transients'],
        requirements: { audio: false, deck: false, internet: false, strictDeck: false },
        summary: 'Warm cozy winter glow with velvety amber candlelight radiance, warm golden light shafts & 2,000 rising embers',
        description: 'Inviting warm winter counterpoint: full-screen velvety mahogany and molten amber candlelight atmosphere with gently flickering hearth radiance, 5 soft golden light shafts, and 2,000 rising luminous copper-gold firefly embers.'
    },
    {
        id: 47,
        name: 'Studio Test Screen',
        hotkey: '⇧8',
        category: 'wire',
        categoryLabel: 'Cyber, Retro & Utility',
        icon: '📺',
        reactiveTags: ['audio_fft'],
        requirements: { audio: false, deck: false, internet: false, strictDeck: false },
        summary: 'Default startup broadcast calibration & alignment test screen with SMPTE color bars, 16:9 safe frames & sync reticle',
        description: 'Clean broadcast-grade startup test card for DJ VFX Studio & jkmclaren.com: precision alignment grid, Action-Safe / Title-Safe framing guides, REC.709 color calibration bars, luminance ramp, and live audio-reactive radar sync reticle.'
    }
];

// Factory Default Parameters for Every Scene
export const DEFAULT_SCENE_PROFILE = {
    djLogo: {
        enabled: true,
        url: '/images/logo/jkmclaren_shock.mp4',
        title: 'jkmclaren Shock',
        isVideo: true,
        layerMode: 'hologram',
        blend: 0,
        position: 'center',
        spin: 'off',
        spinSpeed: 0.2,
        scale: 1.0,
        edgeMargin: 4,
        offsetX: 0,
        offsetY: 0,
        pulse: 35,
        contrast: 1.35,
        bright: 1.05,
        shield: true
    },
    stationLogo: {
        enabled: false,
        url: '/images/station_logos/4TM Primary Logo.png',
        title: '4TM Radio',
        isVideo: false,
        layerMode: 'overlay',
        blend: 0,
        position: 'top-right',
        spin: 'off',
        spinSpeed: 0.2,
        scale: 1.0,
        edgeMargin: 4,
        offsetX: 0,
        offsetY: 0,
        pulse: 20,
        contrast: 1.2,
        bright: 1.0,
        shield: true
    },
    flyer: {
        enabled: false,
        url: '/images/flyers/neon_odyssey_flyer.jpg',
        title: 'Neon Odyssey Live',
        isVideo: false,
        layerMode: 'overlay',
        blend: 0,
        position: 'bottom-right',
        spin: 'off',
        spinSpeed: 0.2,
        scale: 0.85,
        edgeMargin: 4,
        offsetX: 0,
        offsetY: 0,
        pulse: 0,
        contrast: 1.0,
        bright: 1.0,
        shield: false
    },
    macro: {
        gain: 1.0,
        sens: 1.0,
        bloom: 0.35
    },
    fx: {
        speed: 1.0,
        handoverThreshold: 85
    },
    lighting: {
        hueSync: false,
        hueMode: 'screen_colors',
        hueIntensity: 100,
        hueMinBri: 5,
        hueKickStrobe: false,
        dmxEnabled: false,
        dmxProtocol: 'artnet',
        dmxProfile: 'default',
        dmxUniverse: 1,
        dmxStartChannel: 1,
        dmxMaster: 100,
        dmxStrobe: 0,
        dmxSpeed: 100
    },
    retroVhsText: {
        line1: '',
        line1UseNowPlaying: false,
        line2: '',
        line3: '',
        effect: 'classic_crt', // 'classic_crt' | 'heavy_glitch' | 'tape_tracking' | 'neon_vaporwave'
        textColor: '#ffffff',
        lightColor: '#ffd866',
        rotationBeats: 16
    },
    anotherChance: {
        heartColor: '#ff0844',
        heartGlow: '#ff3366',
        cityNightTone: 'nyc_rain', // 'nyc_rain' | 'warm_sodium' | 'times_square' | 'subway_neon'
        heartbeatIntensity: 1.0,
        rainReflections: true,
        bokehOrbs: true,
        steamVents: true,
        filmGrain: 0.35,
        customPhrase: 'ANOTHER CHANCE'
    },
    retroXmasGlitch: {
        greetingText: 'MERRY CHRISTMAS',
        logoText: '',
        subtitleText: '',
        showBrackets: false,
        treeDuration: 5.0,
        logoDuration: 5.5,
        theme: 'auto_cycle', // 'auto_cycle' | 'cyber_synthwave' | 'classic_retro' | 'ice_glacier' | 'gold_crimson' | 'candy_cane' | 'aurora_gold'
        glitchIntensity: 0.85
    },
    christmasBauble: {
        finish: 'auto_cycle', // 'auto_cycle' | 'ruby_crimson' | 'emerald_pine' | 'champagne_gold' | 'midnight_sapphire' | 'candy_rose' | 'silver_frost'
        showPattern: true,
        showSnow: true,
        showBow: true
    },
    hangingXmasBaubles: {
        palette: 'jewel_festive', // 'jewel_festive' | 'gold_red' | 'silver_purple' | 'classic_festive'
        baubleCount: 13, // 7 | 13 | 16
        showSnowflakesOnBaubles: true,
        showSnow: true,
        showSnowFloor: true
    },
    thermalFireplace: {
        palette: 'ironbow_club', // 'ironbow_club' | 'arctic_plasma' | 'predator_acid' | 'magma_gold'
        thermalSensitivity: 1.15,
        showThermalHud: true,
        showIsotherms: true,
        emberDensity: 1.0
    },
    arcadeWinter8bit: {
        palette: 'nes_midnight', // 'nes_midnight' | 'snes_aurora' | 'gameboy_frost' | 'cga_synth'
        crtScanlines: true,
        showArcadeHud: true,
        shakeIntensity: 1.0,
        snowDensity: 1.0
    },
    cyberReindeerHerd: {
        palette: 'outrun_classic', // 'outrun_classic' | 'arctic_laser' | 'festive_cyber' | 'ultraviolet'
        herdSize: 7, // 3 | 5 | 7
        ribbonSensitivity: 1.1,
        showOutrunSun: true,
        cameraSway: true
    }
};

const STORAGE_KEY = 'dj_vfx_scene_profiles_v2';

function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
}

export function getDefaultProfileForScene(sceneIndex) {
    const base = deepClone(DEFAULT_SCENE_PROFILE);
    if (Number(sceneIndex) === 19) {
        // Scene 20: VHS Dreamlover (Track Anthem) — default DJ Logo to top-right spinning
        base.djLogo.enabled = true;
        base.djLogo.position = 'top-right';
        base.djLogo.spin = 'center';
        base.djLogo.spinSpeed = 0.25;
    } else if (Number(sceneIndex) === 23) {
        // Scene 24: Retro VHS Text defaults DJ logo to middle top of screen
        base.djLogo.position = 'top';
        const derivedDj = getDerivedDjName();
        base.retroVhsText = {
            line1: derivedDj,
            line1UseNowPlaying: false,
            line2: '',
            line3: '',
            effect: 'classic_crt',
            textColor: '#ffffff',
            lightColor: '#ffd866',
            rotationBeats: 16
        };
    } else if (Number(sceneIndex) === 24) {
        // Scene 25: Roger Sanchez - Another Chance (Track Anthem) — default DJ Logo to top-right spinning
        base.djLogo.enabled = true;
        base.djLogo.position = 'top-right';
        base.djLogo.spin = 'center';
        base.djLogo.spinSpeed = 0.25;
        base.anotherChance = {
            heartColor: '#ff0844',
            heartGlow: '#ff3366',
            cityNightTone: 'nyc_rain',
            heartbeatIntensity: 1.0,
            rainReflections: true,
            bokehOrbs: true,
            steamVents: true,
            filmGrain: 0.35,
            customPhrase: 'ANOTHER CHANCE'
        };
    } else if (Number(sceneIndex) === 25) {
        // Scene 26: Retro Glitch Xmas defaults (built-in Retro DJ Logo reveal, so disable external center logo overlay by default)
        base.djLogo.enabled = false;
        const derivedDj = getDerivedDjName();
        const djProf = getDjProfile();
        base.retroXmasGlitch = {
            greetingText: 'MERRY CHRISTMAS',
            logoText: derivedDj,
            subtitleText: (djProf && djProf.tagline) ? djProf.tagline : 'LIVE IN THE MIX',
            showBrackets: false,
            treeDuration: 5.0,
            logoDuration: 5.5,
            theme: 'auto_cycle',
            glitchIntensity: 0.85
        };
    } else if (Number(sceneIndex) === 26) {
        // Scene 27: Spinning Xmas Bauble defaults (slow Christmas colour cycle)
        base.christmasBauble = {
            finish: 'auto_cycle',
            showPattern: true,
            showSnow: true,
            showBow: true
        };
    } else if (Number(sceneIndex) === 27) {
        // Scene 28: Hanging Xmas Baubles defaults (13 varied-size jewel baubles, silver strings, black sky, subtle 2D snow floor, center slow-spin DJ Logo)
        base.djLogo.enabled = true;
        base.djLogo.position = 'center';
        base.djLogo.spin = 'center';
        base.djLogo.spinSpeed = 0.25;
        base.hangingXmasBaubles = {
            palette: 'jewel_festive',
            baubleCount: 13,
            showSnowflakesOnBaubles: true,
            showSnow: true,
            showSnowFloor: true
        };
    } else if (Number(sceneIndex) === 28) {
        // Scene 29: Christmas Ski Village — La Folie Douce Après-Ski Party Edition defaults
        // DJ Logo positioned cleanly at Top Center ('top') of the screen above the aurora & peaks!
        base.djLogo.position = 'top';
        base.djLogo.offsetX = 0;
        base.djLogo.offsetY = 12;
        base.christmasSkiVillage = {
            mood: 'apres_ski',
            snowIntensity: 1.0,
            showAurora: true,
            showSkiersAndLift: true,
            cameraGlide: true,
            folieParty: true,
            danceSpeed: 0.50
        };
    } else if (Number(sceneIndex) === 29) {
        // Scene 30: Cosy Realistic Fireplace (with optional FLIR Thermal club modes)
        base.djLogo.position = 'top';
        base.djLogo.offsetX = 0;
        base.djLogo.offsetY = 8;
        base.thermalFireplace = {
            palette: 'cosy_hearth',
            thermalSensitivity: 1.05,
            showThermalHud: false,
            showIsotherms: false,
            emberDensity: 1.0
        };
    } else if (Number(sceneIndex) === 30) {
        // Scene 31: 8-Bit Winter Arcade — DJ Logo cleanly positioned at Top Center in the starry winter sky
        base.djLogo.position = 'top';
        base.djLogo.offsetX = 0;
        base.djLogo.offsetY = 10;
        base.arcadeWinter8bit = {
            palette: 'nes_midnight',
            crtScanlines: true,
            showArcadeHud: true,
            shakeIntensity: 1.0,
            snowDensity: 1.0
        };
    } else if (Number(sceneIndex) === 31) {
        // Scene 32: Cyber-Reindeer Herd — Festive Christmas Wonderland + Winter Moon & Santa Sleigh defaults
        base.djLogo.position = 'top';
        base.djLogo.offsetX = 0;
        base.djLogo.offsetY = 10;
        base.cyberReindeerHerd = {
            palette: 'christmas_wonderland',
            herdSize: 7,
            ribbonSensitivity: 1.1,
            showOutrunSun: true,
            cameraSway: true
        };
    } else if (Number(sceneIndex) === 32) {
        // Scene 33: London NYE — Animated Big Ben & London Eye Fireworks
        base.djLogo.position = 'top';
        base.djLogo.offsetX = 0;
        base.djLogo.offsetY = 10;
        base.nyeClockwork = {
            theme: 'bbc_royal',
            fireworksIntensity: 1.0,
            beatLock: true,
            showCountdown: true,
            cameraZoomOnMidnight: true
        };
    } else if (Number(sceneIndex) === 33) {
        // Scene 34: Beat-Synced Pyrotechnics — DJ Logo cleanly positioned at Top Center
        base.djLogo.position = 'top';
        base.djLogo.offsetX = 0;
        base.djLogo.offsetY = 10;
        base.nyePyroBursts = {
            palette: 'golden_hour',
            trailPersistence: 0.85,
            chromaticSplit: 0.72,
            skylineVisible: true,
            barsPerVolley: 4
        };
    } else if (Number(sceneIndex) === 34) {
        // Scene 35: Liquid Gold & Champagne — DJ Logo cleanly positioned at Top Center
        base.djLogo.position = 'top';
        base.djLogo.offsetX = 0;
        base.djLogo.offsetY = 10;
        base.nyeLiquidChampagne = {
            goldTone: 'champagne_gold',
            waveHeight: 1.0,
            bubbleDensity: 1.0,
            splashReactivity: 1.0
        };
    } else if (Number(sceneIndex) === 35) {
        // Scene 36: Laser Tunnel & Mirrorball — DJ Logo cleanly positioned at Top Center
        base.djLogo.position = 'top';
        base.djLogo.offsetX = 0;
        base.djLogo.offsetY = 10;
        base.nyeMirrorballLasers = {
            palette: 'prism_gold',
            laserIntensity: 1.0,
            shardCount: 260,
            tunnelSpeed: 1.0
        };
    } else if (Number(sceneIndex) === 36) {
        // Scene 37: Dynamic Current-Year -> Next-Year Kinetic Typography Morph (auto-rolls Jan 1!)
        const curYr = new Date().getFullYear();
        base.djLogo.position = 'top';
        base.djLogo.offsetX = 0;
        base.djLogo.offsetY = 10;
        base.nyeKineticYearMorph = {
            finish: 'broadcast_gold',
            autoYear: true,
            fromYear: String(curYr),
            toYear: String(curYr + 1),
            morphBars: 4,
            filmGrain: 0.35,
            lensFlareIntensity: 1.0
        };
    } else if (Number(sceneIndex) === 37) {
        // Scene 38: Laser Mirrorball — Pure black void with oversized hanging disco ball & volumetric laser lighting
        base.djLogo.position = 'bottom';
        base.djLogo.offsetX = 0;
        base.djLogo.offsetY = 10;
        base.discoLaserMirrorball = {
            palette: 'prism_gold',
            laserIntensity: 1.0,
            spinSpeed: 1.0
        };
    } else if (Number(sceneIndex) === 38) {
        // Scene 39: Christmas Wave — Shared Deck Wave engine; default DJ Logo to bottom-right spinning
        base.djLogo.enabled = true;
        base.djLogo.position = 'bottom-right';
        base.djLogo.spin = 'center';
        base.djLogo.spinSpeed = 0.25;
        base.djLogo.offsetX = 0;
        base.djLogo.offsetY = 0;
    } else if (Number(sceneIndex) === 39) {
        // Scene 40: VHS I Love You (Track Anthem) — default DJ Logo to top-right spinning matching other Anthems
        base.djLogo.enabled = true;
        base.djLogo.position = 'top-right';
        base.djLogo.spin = 'center';
        base.djLogo.spinSpeed = 0.25;
        base.djLogo.offsetX = 0;
        base.djLogo.offsetY = 0;
    }
    return base;
}

function deepMerge(target, source) {
    const output = Object.assign({}, target);
    if (source && typeof source === 'object' && !Array.isArray(source)) {
        Object.keys(source).forEach(key => {
            if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
                if (!(key in target)) {
                    Object.assign(output, { [key]: source[key] });
                } else {
                    output[key] = deepMerge(target[key], source[key]);
                }
            } else {
                Object.assign(output, { [key]: source[key] });
            }
        });
    }
    return output;
}

export const SceneProfileManager = {
    _profiles: {},
    _listeners: [],

    init() {
        this.load();
    },

    load() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                this._profiles = JSON.parse(raw);
            } else {
                this._profiles = {};
            }
            // One-time default migration: ensure Scene 26 (Retro Glitch Xmas) defaults DJ Logo to OFF
            // while still allowing the user to enable it later via Scene 26 Configuration Cog.
            const migKey = 'dj_vfx_scene26_logo_default_off_v1';
            if (!localStorage.getItem(migKey)) {
                if (this._profiles && this._profiles[25] && this._profiles[25].djLogo) {
                    this._profiles[25].djLogo.enabled = false;
                    localStorage.setItem(STORAGE_KEY, JSON.stringify(this._profiles));
                }
                localStorage.setItem(migKey, '1');
            }
            // One-time default migration: Scene 28 (Hanging Xmas Baubles) -> 13-bauble jewel garland
            // (Red, Gold, Silver, Purple), silver strings, sticking snow, subtle 2D floor, center slow-spin DJ Logo.
            const migKey28 = 'dj_vfx_scene28_defaults_v2';
            if (!localStorage.getItem(migKey28)) {
                if (this._profiles && this._profiles[27]) {
                    const p27 = this._profiles[27];
                    if (p27.djLogo) {
                        p27.djLogo.enabled = true;
                        p27.djLogo.position = 'center';
                        p27.djLogo.spin = 'center';
                        p27.djLogo.spinSpeed = 0.25;
                    }
                    if (p27.hangingXmasBaubles) {
                        p27.hangingXmasBaubles.palette = 'jewel_festive';
                        p27.hangingXmasBaubles.baubleCount = 13;
                        p27.hangingXmasBaubles.showSnowFloor = true;
                    }
                    localStorage.setItem(STORAGE_KEY, JSON.stringify(this._profiles));
                }
                localStorage.setItem(migKey28, '1');
            }
            // One-time default migration: Scene 29 (Christmas Ski Village) -> DJ Logo at Top Center ('top')
            const migKey29 = 'dj_vfx_scene29_logo_top_v3';
            if (!localStorage.getItem(migKey29)) {
                if (this._profiles && this._profiles[28]) {
                    if (!this._profiles[28].djLogo) this._profiles[28].djLogo = {};
                    this._profiles[28].djLogo.position = 'top';
                    this._profiles[28].djLogo.offsetX = 0;
                    this._profiles[28].djLogo.offsetY = 12;
                    localStorage.setItem(STORAGE_KEY, JSON.stringify(this._profiles));
                }
                localStorage.setItem(migKey29, '1');
            }
            // One-time default migration: Both Track Anthem scenes (Scene 20: VHS Dreamlover & Scene 25: Another Chance)
            // -> DJ Logo enabled at Top-Right ('top-right') with in-place spin ('center', 0.25x)
            const migKeyAnthems = 'dj_vfx_anthems_logo_top_right_spin_v1';
            if (!localStorage.getItem(migKeyAnthems)) {
                let updatedAnthems = false;
                [19, 24].forEach(idx => {
                    if (this._profiles && this._profiles[idx]) {
                        if (!this._profiles[idx].djLogo) this._profiles[idx].djLogo = {};
                        this._profiles[idx].djLogo.enabled = true;
                        this._profiles[idx].djLogo.position = 'top-right';
                        this._profiles[idx].djLogo.spin = 'center';
                        this._profiles[idx].djLogo.spinSpeed = 0.25;
                        updatedAnthems = true;
                    }
                });
                if (updatedAnthems) {
                    localStorage.setItem(STORAGE_KEY, JSON.stringify(this._profiles));
                }
                localStorage.setItem(migKeyAnthems, '1');
            }
            // One-time default migration: Scene 39 (Christmas Wave) -> DJ Logo at Bottom-Right ('bottom-right') spinning ('center', 0.25x)
            const migKeyXmasWave = 'dj_vfx_scene39_xmas_wave_logo_br_spin_v1';
            if (!localStorage.getItem(migKeyXmasWave)) {
                if (this._profiles && this._profiles[38]) {
                    if (!this._profiles[38].djLogo) this._profiles[38].djLogo = {};
                    this._profiles[38].djLogo.enabled = true;
                    this._profiles[38].djLogo.position = 'bottom-right';
                    this._profiles[38].djLogo.spin = 'center';
                    this._profiles[38].djLogo.spinSpeed = 0.25;
                    this._profiles[38].djLogo.offsetX = 0;
                    this._profiles[38].djLogo.offsetY = 0;
                    localStorage.setItem(STORAGE_KEY, JSON.stringify(this._profiles));
                }
                localStorage.setItem(migKeyXmasWave, '1');
            }
        } catch (e) {
            console.warn('[SceneProfileManager] Failed to load profiles from localStorage:', e);
            this._profiles = {};
        }
    },

    save() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(this._profiles));
            this._notifyListeners();
        } catch (e) {
            console.warn('[SceneProfileManager] Failed to save profiles to localStorage:', e);
        }
    },

    addListener(fn) {
        if (typeof fn === 'function' && !this._listeners.includes(fn)) {
            this._listeners.push(fn);
        }
    },

    removeListener(fn) {
        this._listeners = this._listeners.filter(l => l !== fn);
    },

    _notifyListeners() {
        this._listeners.forEach(fn => {
            try { fn(); } catch (err) { console.error(err); }
        });
    },

    getDefaultProfile(sceneIndex) {
        return getDefaultProfileForScene(sceneIndex);
    },

    getProfile(sceneIndex) {
        const def = getDefaultProfileForScene(sceneIndex);
        const stored = this._profiles[sceneIndex];
        if (!stored) {
            return def;
        }
        const merged = deepMerge(def, stored);
        if (Number(sceneIndex) === 23 && merged.retroVhsText) {
            if (!merged.retroVhsText.line1 || !merged.retroVhsText.line1.trim()) {
                merged.retroVhsText.line1 = getDerivedDjName();
            }
        }
        return merged;
    },

    setProfile(sceneIndex, profileData) {
        this._profiles[sceneIndex] = deepClone(profileData);
        this.save();
    },

    updateParam(sceneIndex, category, key, value) {
        const def = getDefaultProfileForScene(sceneIndex);
        if (!this._profiles[sceneIndex]) {
            this._profiles[sceneIndex] = deepClone(def);
        }
        if (!this._profiles[sceneIndex][category]) {
            this._profiles[sceneIndex][category] = deepClone(def[category] || {});
        }
        this._profiles[sceneIndex][category][key] = value;
        this.save();
    },

    resetScene(sceneIndex) {
        if (this._profiles[sceneIndex]) {
            delete this._profiles[sceneIndex];
            this.save();
        }
    },

    resetAll() {
        this._profiles = {};
        this.save();
    },

    // Detailed Diff Detection against Default
    getDiff(sceneIndex) {
        const current = this.getProfile(sceneIndex);
        const def = getDefaultProfileForScene(sceneIndex);
        const diffs = [];

        // DJ Logo diffs
        if (current.djLogo.enabled !== def.djLogo.enabled) {
            diffs.push({ cat: 'DJ Logo', param: 'Power', current: current.djLogo.enabled ? 'ON' : 'OFF', def: def.djLogo.enabled ? 'ON' : 'OFF' });
        }
        if (current.djLogo.url !== def.djLogo.url) {
            diffs.push({ cat: 'DJ Logo', param: 'Media', current: current.djLogo.title, def: def.djLogo.title });
        }
        if (current.djLogo.position !== def.djLogo.position) {
            diffs.push({ cat: 'DJ Logo', param: 'Position', current: current.djLogo.position.toUpperCase(), def: def.djLogo.position.toUpperCase() });
        }
        if (current.djLogo.spin !== def.djLogo.spin) {
            diffs.push({ cat: 'DJ Logo', param: 'Spin Mode', current: current.djLogo.spin.toUpperCase(), def: def.djLogo.spin.toUpperCase() });
        }
        if (Math.abs(current.djLogo.spinSpeed - def.djLogo.spinSpeed) > 0.05) {
            diffs.push({ cat: 'DJ Logo', param: 'Spin Speed', current: `${current.djLogo.spinSpeed.toFixed(1)}x`, def: `${def.djLogo.spinSpeed.toFixed(1)}x` });
        }
        if (Math.abs(current.djLogo.scale - def.djLogo.scale) > 0.04) {
            diffs.push({ cat: 'DJ Logo', param: 'Scale', current: `${current.djLogo.scale.toFixed(2)}x`, def: `${def.djLogo.scale.toFixed(2)}x` });
        }
        if (current.djLogo.offsetX !== def.djLogo.offsetX) {
            diffs.push({ cat: 'DJ Logo', param: 'Nudge X', current: `${current.djLogo.offsetX}%`, def: `${def.djLogo.offsetX}%` });
        }
        if (current.djLogo.offsetY !== def.djLogo.offsetY) {
            diffs.push({ cat: 'DJ Logo', param: 'Nudge Y', current: `${current.djLogo.offsetY}%`, def: `${def.djLogo.offsetY}%` });
        }

        // Station Logo diffs
        if (current.stationLogo.enabled !== def.stationLogo.enabled) {
            diffs.push({ cat: 'Station', param: 'Power', current: current.stationLogo.enabled ? 'ON' : 'OFF', def: def.stationLogo.enabled ? 'ON' : 'OFF' });
        }
        if (current.stationLogo.position !== def.stationLogo.position) {
            diffs.push({ cat: 'Station', param: 'Position', current: current.stationLogo.position.toUpperCase(), def: def.stationLogo.position.toUpperCase() });
        }
        if (current.stationLogo.spin !== def.stationLogo.spin) {
            diffs.push({ cat: 'Station', param: 'Spin Mode', current: String(current.stationLogo.spin).toUpperCase(), def: String(def.stationLogo.spin).toUpperCase() });
        }
        if (Math.abs((current.stationLogo.spinSpeed ?? 1.0) - def.stationLogo.spinSpeed) > 0.05) {
            diffs.push({ cat: 'Station', param: 'Spin Speed', current: `${Number(current.stationLogo.spinSpeed).toFixed(1)}x`, def: `${def.stationLogo.spinSpeed.toFixed(1)}x` });
        }
        if (Math.abs((current.stationLogo.scale ?? 1.0) - def.stationLogo.scale) > 0.04) {
            diffs.push({ cat: 'Station', param: 'Scale', current: `${Number(current.stationLogo.scale).toFixed(2)}x`, def: `${def.stationLogo.scale.toFixed(2)}x` });
        }

        // Event Flyer diffs
        if (current.flyer.enabled !== def.flyer.enabled) {
            diffs.push({ cat: 'Flyer', param: 'Power', current: current.flyer.enabled ? 'ON' : 'OFF', def: def.flyer.enabled ? 'ON' : 'OFF' });
        }
        if (current.flyer.position !== def.flyer.position) {
            diffs.push({ cat: 'Flyer', param: 'Position', current: current.flyer.position.toUpperCase(), def: def.flyer.position.toUpperCase() });
        }
        if (current.flyer.spin !== def.flyer.spin) {
            diffs.push({ cat: 'Flyer', param: 'Spin Mode', current: String(current.flyer.spin).toUpperCase(), def: String(def.flyer.spin).toUpperCase() });
        }
        if (Math.abs((current.flyer.spinSpeed ?? 1.0) - def.flyer.spinSpeed) > 0.05) {
            diffs.push({ cat: 'Flyer', param: 'Spin Speed', current: `${Number(current.flyer.spinSpeed).toFixed(1)}x`, def: `${def.flyer.spinSpeed.toFixed(1)}x` });
        }
        if (Math.abs((current.flyer.scale ?? 0.85) - def.flyer.scale) > 0.04) {
            diffs.push({ cat: 'Flyer', param: 'Scale', current: `${Number(current.flyer.scale).toFixed(2)}x`, def: `${def.flyer.scale.toFixed(2)}x` });
        }

        // Scene FX Speed & Handover diffs
        const curSpeed = current.fx?.speed ?? 1.0;
        if (Math.abs(curSpeed - (def.fx?.speed ?? 1.0)) > 0.04) {
            diffs.push({ cat: 'Scene FX', param: 'Effect Speed', current: `${Number(curSpeed).toFixed(2)}x`, def: '1.00x' });
        }
        if (Number(sceneIndex) === 3) {
            const curHandover = current.fx?.handoverThreshold ?? 85;
            if (Math.abs(curHandover - (def.fx?.handoverThreshold ?? 85)) >= 1) {
                diffs.push({ cat: 'Scene FX', param: 'Handover', current: `${curHandover}%`, def: '85%' });
            }
        }

        // Macro Faders diffs
        if (Math.abs(current.macro.gain - def.macro.gain) > 0.05) {
            diffs.push({ cat: 'Macro', param: 'Bass Gain', current: `${current.macro.gain.toFixed(1)}x`, def: `${def.macro.gain.toFixed(1)}x` });
        }
        if (Math.abs(current.macro.sens - def.macro.sens) > 0.05) {
            diffs.push({ cat: 'Macro', param: 'Sensitivity', current: `${current.macro.sens.toFixed(1)}x`, def: `${def.macro.sens.toFixed(1)}x` });
        }
        if (Math.abs(current.macro.bloom - def.macro.bloom) > 0.04) {
            diffs.push({ cat: 'Macro', param: 'Bloom Glow', current: `${current.macro.bloom.toFixed(2)}x`, def: `${def.macro.bloom.toFixed(2)}x` });
        }

        // Lighting / Hue & DMX diffs
        if (current.lighting.hueSync !== def.lighting.hueSync) {
            diffs.push({ cat: 'Lighting', param: 'Hue Sync', current: current.lighting.hueSync ? 'ON' : 'OFF', def: def.lighting.hueSync ? 'ON' : 'OFF' });
        }
        if (current.lighting.hueMode !== def.lighting.hueMode) {
            diffs.push({ cat: 'Lighting', param: 'Hue Mode', current: current.lighting.hueMode, def: def.lighting.hueMode });
        }
        if (Math.abs((current.lighting.hueIntensity ?? 100) - def.lighting.hueIntensity) >= 5) {
            diffs.push({ cat: 'Lighting', param: 'Hue Intensity', current: `${current.lighting.hueIntensity}%`, def: `${def.lighting.hueIntensity}%` });
        }
        if (Math.abs((current.lighting.dmxMaster ?? 100) - def.lighting.dmxMaster) >= 5) {
            diffs.push({ cat: 'Lighting', param: 'DMX Master', current: `${current.lighting.dmxMaster}%`, def: `${def.lighting.dmxMaster}%` });
        }

        return {
            isCustom: diffs.length > 0,
            diffCount: diffs.length,
            diffs
        };
    },

    isCustomized(sceneIndex) {
        return this.getDiff(sceneIndex).isCustom;
    }
};

SceneProfileManager.init();
