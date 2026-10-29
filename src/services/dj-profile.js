// =============================================================================
// DJ VFX STUDIO — DJ IDENTITY & PROFILE SERVICE
// Manages DJ Stage Identity, Social Media Handles & Integration Registration
// =============================================================================

const STORAGE_KEY = 'dj_vfx_studio_profile';

export const DEFAULT_DJ_PROFILE = {
    djName: 'jkmclaren',
    tagline: 'Live In The Mix',
    socials: {
        instagram: '@jkmclaren',
        soundcloud: 'jkmclaren',
        mixcloud: '',
        youtube: '',
        twitch: '',
        twitter: '',
        website: 'https://jkmclaren.com'
    },
    bio: 'Professional DJ & Audio-Visual Producer'
};

/**
 * Retrieve the current registered DJ Profile from localStorage.
 * Automatically falls back to defaults (defaulting DJ Name to 'jkmclaren').
 */
export function getDjProfile() {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (!stored) {
            return { ...DEFAULT_DJ_PROFILE };
        }
        const parsed = JSON.parse(stored);
        return {
            ...DEFAULT_DJ_PROFILE,
            ...parsed,
            djName: (parsed.djName && parsed.djName.trim()) || DEFAULT_DJ_PROFILE.djName,
            socials: {
                ...DEFAULT_DJ_PROFILE.socials,
                ...(parsed.socials || {})
            }
        };
    } catch (e) {
        console.warn('[DJ Profile] Error reading from localStorage, using defaults:', e);
        return { ...DEFAULT_DJ_PROFILE };
    }
}

/**
 * Save updated DJ Profile to localStorage and dispatch update event.
 */
export function saveDjProfile(profileUpdates) {
    try {
        const current = getDjProfile();
        const merged = {
            ...current,
            ...profileUpdates,
            djName: (profileUpdates.djName && profileUpdates.djName.trim()) || current.djName || DEFAULT_DJ_PROFILE.djName,
            socials: {
                ...current.socials,
                ...(profileUpdates.socials || {})
            },
            updatedAt: new Date().toISOString()
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
        window.dispatchEvent(new CustomEvent('dj-profile-changed', { detail: merged }));
        return merged;
    } catch (e) {
        console.error('[DJ Profile] Error saving profile:', e);
        return getDjProfile();
    }
}

/**
 * Clean track title by removing bracketed/parenthetical remix, edit, or dub notes.
 * e.g. "My Everything (extended Mix)" -> "My Everything"
 *      "Silence [DJ Tiësto's In Search Of Sunrise Remix]" -> "Silence"
 */
export function getCleanTrackTitle(rawTitle) {
    if (!rawTitle || typeof rawTitle !== 'string') return '';
    const cleaned = rawTitle
        .replace(/\s*[\(\[\{][^\)\]\}]*[\)\]\}]\s*/g, ' ')
        .replace(/\s{2,}/g, ' ')
        .trim();
    return cleaned || rawTitle.trim();
}

/**
 * Register a listener for DJ Profile updates.
 */
export function onDjProfileChange(callback) {
    const handler = (e) => callback(e.detail);
    window.addEventListener('dj-profile-changed', handler);
    return () => window.removeEventListener('dj-profile-changed', handler);
}

