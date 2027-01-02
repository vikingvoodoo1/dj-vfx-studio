// =============================================================================
// AUTO-COLOR SCENE PALETTE ENGINE (server/scene-color-themes.js)
// Harmonizes the OBS Scrolling Ticker & Thank-You Outro Overlay colours with:
//   1. The active OBS Program Scene (via obs-websocket CurrentProgramSceneChanged)
//   2. The active DJ VFX Studio 3D Scene (all 48 scenes, FX 0..47)
// =============================================================================

const VFX_SCENE_THEMES = {
    // EQ & Decks
    0:  { accent: '#00e5ff', secondary: '#00ff9d', textColor: '#f8fafc', bgTint: 'rgba(4, 14, 28, 0.84)',   label: '3D Studio EQ' },
    1:  { accent: '#38bdf8', secondary: '#a855f7', textColor: '#f8fafc', bgTint: 'rgba(8, 10, 26, 0.84)',   label: 'Circular Spectrum' },
    2:  { accent: '#00ffcc', secondary: '#38bdf8', textColor: '#f8fafc', bgTint: 'rgba(3, 18, 28, 0.84)',   label: 'Fluid Wave Matrix' },
    3:  { accent: '#ff4d1a', secondary: '#fbbf24', textColor: '#fff7ed', bgTint: 'rgba(26, 6, 4, 0.86)',    label: 'Hellfire Waveforms' },
    // Club, Disco & Synthwave
    4:  { accent: '#ec4899', secondary: '#38bdf8', textColor: '#fdf2f8', bgTint: 'rgba(20, 6, 26, 0.84)',   label: 'Neon Pulse' },
    5:  { accent: '#f43f5e', secondary: '#fb923c', textColor: '#fff1f2', bgTint: 'rgba(24, 6, 16, 0.84)',   label: 'Synthwave Horizon' },
    6:  { accent: '#a855f7', secondary: '#38bdf8', textColor: '#faf5ff', bgTint: 'rgba(14, 6, 28, 0.84)',   label: 'Cyber Tunnel' },
    7:  { accent: '#22d3ee', secondary: '#c084fc', textColor: '#ecfeff', bgTint: 'rgba(6, 14, 28, 0.84)',   label: 'Laser Grid' },
    8:  { accent: '#f59e0b', secondary: '#f43f5e', textColor: '#fffbeb', bgTint: 'rgba(22, 10, 6, 0.84)',   label: 'Solar Flare' },
    9:  { accent: '#34d399', secondary: '#38bdf8', textColor: '#ecfdf5', bgTint: 'rgba(4, 18, 20, 0.84)',   label: 'Emerald Matrix' },
    19: { accent: '#e879f9', secondary: '#38bdf8', textColor: '#fdf4ff', bgTint: 'rgba(20, 8, 28, 0.84)',   label: 'Disco Mirrorball' },
    20: { accent: '#f59e0b', secondary: '#ec4899', textColor: '#fffbeb', bgTint: 'rgba(18, 8, 18, 0.84)',   label: 'Haunted Manor' },
    22: { accent: '#00ffcc', secondary: '#f59e0b', textColor: '#f8fafc', bgTint: 'rgba(6, 10, 20, 0.84)',   label: 'Cyber Cinema' },
    24: { accent: '#f43f5e', secondary: '#fb7185', textColor: '#fff1f2', bgTint: 'rgba(26, 6, 14, 0.84)',   label: 'Anthem Heartbeat' },
    // Christmas & Cozy Hearth
    26: { accent: '#ef4444', secondary: '#fbbf24', textColor: '#fef2f2', bgTint: 'rgba(26, 6, 8, 0.84)',    label: 'Christmas Bauble' },
    27: { accent: '#fbbf24', secondary: '#ef4444', textColor: '#fffbeb', bgTint: 'rgba(22, 10, 6, 0.84)',   label: 'Hanging Baubles' },
    28: { accent: '#38bdf8', secondary: '#fbbf24', textColor: '#f0f9ff', bgTint: 'rgba(6, 16, 32, 0.84)',   label: 'Alpine Ski Village' },
    29: { accent: '#f97316', secondary: '#fbbf24', textColor: '#fff7ed', bgTint: 'rgba(28, 10, 4, 0.86)',   label: 'Cosy Fireplace' },
    30: { accent: '#22d3ee', secondary: '#f43f5e', textColor: '#ecfeff', bgTint: 'rgba(8, 12, 28, 0.84)',   label: '8-Bit Arcade Winter' },
    31: { accent: '#00ffcc', secondary: '#38bdf8', textColor: '#ecfeff', bgTint: 'rgba(4, 18, 28, 0.84)',   label: 'Cyber Reindeer' },
    // New Year's Eve
    33: { accent: '#fbbf24', secondary: '#38bdf8', textColor: '#fffbeb', bgTint: 'rgba(14, 10, 20, 0.86)',  label: 'NYE Clockwork' },
    34: { accent: '#f59e0b', secondary: '#fde68a', textColor: '#fffbeb', bgTint: 'rgba(20, 12, 6, 0.84)',   label: 'NYE Pyro Bursts' },
    35: { accent: '#fcd34d', secondary: '#f59e0b', textColor: '#fffbeb', bgTint: 'rgba(22, 14, 6, 0.84)',   label: 'Liquid Champagne' },
    36: { accent: '#fde047', secondary: '#a855f7', textColor: '#fefce8', bgTint: 'rgba(16, 10, 26, 0.84)',  label: 'NYE Mirrorball' },
    37: { accent: '#fbbf24', secondary: '#ff5a1f', textColor: '#fffbeb', bgTint: 'rgba(18, 10, 8, 0.84)',   label: 'Kinetic Year Morph' },
    // Winter Special & Test Screen (Scenes 41..48)
    40: { accent: '#38bdf8', secondary: '#e0f2fe', textColor: '#f0f9ff', bgTint: 'rgba(4, 16, 34, 0.84)',   label: 'Crystal Snowfall' },
    41: { accent: '#7dd3fc', secondary: '#bae6fd', textColor: '#f0f9ff', bgTint: 'rgba(6, 20, 40, 0.84)',   label: 'Frosted Window' },
    42: { accent: '#10b981', secondary: '#a855f7', textColor: '#ecfdf5', bgTint: 'rgba(4, 18, 28, 0.84)',   label: 'Aurora Borealis' },
    43: { accent: '#0ea5e9', secondary: '#67e8f9', textColor: '#e0f2fe', bgTint: 'rgba(3, 14, 34, 0.86)',   label: 'Glacial Cavern' },
    44: { accent: '#60a5fa', secondary: '#f0f9ff', textColor: '#f0f9ff', bgTint: 'rgba(5, 12, 28, 0.85)',   label: 'Snowbelt Drift' },
    45: { accent: '#93c5fd', secondary: '#38bdf8', textColor: '#eff6ff', bgTint: 'rgba(5, 14, 32, 0.85)',   label: 'Moonlit Frozen Lake' },
    46: { accent: '#f59e0b', secondary: '#ff6b1a', textColor: '#fffbeb', bgTint: 'rgba(26, 10, 4, 0.85)',   label: 'Golden Ember Drift' },
    47: { accent: '#00ffcc', secondary: '#f59e0b', textColor: '#f8fafc', bgTint: 'rgba(6, 10, 20, 0.86)',   label: 'Studio Test Screen' }
};

const DEFAULT_THEME = {
    accent: '#f59e0b',
    secondary: '#ff5a1f',
    textColor: '#ffffff',
    bgTint: 'rgba(5, 6, 11, 0.82)',
    label: 'JK McLaren Sunset'
};

const OBS_SCENE_KEYWORD_THEMES = [
    { re: /ember|fire|hearth|warm|amber|sunset|gold|champagne|nye/i, accent: '#f59e0b', secondary: '#ff6b1a', textColor: '#fffbeb', bgTint: 'rgba(26, 10, 4, 0.85)' },
    { re: /aurora|northern|emerald|forest|green|matrix/i,           accent: '#10b981', secondary: '#38bdf8', textColor: '#ecfdf5', bgTint: 'rgba(4, 18, 24, 0.84)' },
    { re: /snow|ice|frost|winter|glacier|lake|arctic|cold|blue/i,   accent: '#38bdf8', secondary: '#bae6fd', textColor: '#f0f9ff', bgTint: 'rgba(4, 16, 34, 0.84)' },
    { re: /disco|neon|synth|cyber|pink|magenta|violet|purple|club/i,accent: '#e879f9', secondary: '#38bdf8', textColor: '#fdf4ff', bgTint: 'rgba(18, 6, 26, 0.84)' },
    { re: /red|hell|crimson|love|heart|xmas|christmas/i,            accent: '#f43f5e', secondary: '#fbbf24', textColor: '#fff1f2', bgTint: 'rgba(26, 6, 10, 0.85)' },
    { re: /outro|end|thanks|bye|closing/i,                          accent: '#f59e0b', secondary: '#38bdf8', textColor: '#fffbeb', bgTint: 'rgba(12, 10, 20, 0.88)' },
    { re: /intro|start|countdown|starting|soon/i,                   accent: '#00ffcc', secondary: '#38bdf8', textColor: '#ecfeff', bgTint: 'rgba(5, 14, 24, 0.86)' },
    { re: /cam|deck|booth|dj|studio|overhead|closeup|main/i,        accent: '#f59e0b', secondary: '#fb923c', textColor: '#ffffff', bgTint: 'rgba(10, 10, 16, 0.82)' }
];

/**
 * Resolves the screen-harmonized colour theme from active OBS Program Scene
 * and/or active DJ VFX Studio scene index.
 */
export function resolveAutoColorTheme({ obsSceneName = '', vfxSceneIndex = -1, vfxSceneName = '' } = {}) {
    const cleanObs = String(obsSceneName || '').trim();
    const cleanVfxName = String(vfxSceneName || '').trim();
    const fxIdx = Number.isFinite(Number(vfxSceneIndex)) ? Number(vfxSceneIndex) : -1;

    // 1. If OBS is currently on a clearly non-VFX scene (e.g. "DJ Cam", "Intro", "Outro", "Break")
    //    match by the OBS scene name first so the ticker adapts across OBS scene switches!
    const isObsVfxScene = !cleanObs || /vfx|stage|visual|shader|screen|display|canvas|backdrop|fx/i.test(cleanObs);
    if (!isObsVfxScene && cleanObs) {
        for (const rule of OBS_SCENE_KEYWORD_THEMES) {
            if (rule.re.test(cleanObs)) {
                return {
                    accent: rule.accent,
                    secondary: rule.secondary,
                    textColor: rule.textColor,
                    bgTint: rule.bgTint,
                    sourceLabel: `OBS: ${cleanObs}`
                };
            }
        }
        return {
            ...DEFAULT_THEME,
            sourceLabel: `OBS: ${cleanObs}`
        };
    }

    // 2. Otherwise match the active DJ VFX Studio scene palette (FX 0..47)
    if (fxIdx >= 0 && VFX_SCENE_THEMES[fxIdx]) {
        const t = VFX_SCENE_THEMES[fxIdx];
        return {
            accent: t.accent,
            secondary: t.secondary,
            textColor: t.textColor,
            bgTint: t.bgTint,
            sourceLabel: `VFX: ${cleanVfxName || t.label}`
        };
    }

    // 3. Fallback keyword check on VFX scene name or OBS scene name
    const probe = cleanVfxName || cleanObs;
    if (probe) {
        for (const rule of OBS_SCENE_KEYWORD_THEMES) {
            if (rule.re.test(probe)) {
                return {
                    accent: rule.accent,
                    secondary: rule.secondary,
                    textColor: rule.textColor,
                    bgTint: rule.bgTint,
                    sourceLabel: cleanVfxName ? `VFX: ${cleanVfxName}` : `OBS: ${cleanObs}`
                };
            }
        }
    }

    return {
        ...DEFAULT_THEME,
        sourceLabel: cleanObs ? `OBS: ${cleanObs}` : (cleanVfxName ? `VFX: ${cleanVfxName}` : 'Studio Default')
    };
}
