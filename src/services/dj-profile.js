// =============================================================================
// DJ VFX STUDIO — DJ IDENTITY & PROFILE SERVICE
// Manages DJ Stage Identity, Social Media Handles & Integration Registration
// =============================================================================

const STORAGE_KEY = 'dj_vfx_studio_profile';

export const DEFAULT_DJ_PROFILE = {
    djName: 'jkmclaren',
    email: 'info@jkmclaren.com',
    tagline: 'Live In The Mix',
    bio: 'Professional DJ & Audio-Visual Producer',
    socials: {
        instagram: '@jkmclaren',
        facebook: 'jkmclaren',
        youtube: '@jkmclaren',
        mixcloud: 'jkmclaren',
        soundcloud: 'jkmclaren',
        website: 'https://jkmclaren.com',
        tiktok: '',
        twitch: '',
        twitter: ''
    }
};

/**
 * Retrieve the current registered DJ Profile from localStorage.
 * Automatically falls back to defaults (defaulting DJ Name to 'jkmclaren' on fresh boot).
 */
export function getDjProfile() {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (!stored) {
            return {
                ...DEFAULT_DJ_PROFILE,
                socials: { ...DEFAULT_DJ_PROFILE.socials }
            };
        }
        const parsed = JSON.parse(stored);
        return {
            ...DEFAULT_DJ_PROFILE,
            ...parsed,
            djName: parsed.djName !== undefined ? parsed.djName.trim() : DEFAULT_DJ_PROFILE.djName,
            email: parsed.email !== undefined ? parsed.email.trim() : DEFAULT_DJ_PROFILE.email,
            tagline: parsed.tagline !== undefined ? parsed.tagline.trim() : DEFAULT_DJ_PROFILE.tagline,
            bio: parsed.bio !== undefined ? parsed.bio.trim() : DEFAULT_DJ_PROFILE.bio,
            socials: {
                ...DEFAULT_DJ_PROFILE.socials,
                ...(parsed.socials || {})
            }
        };
    } catch (e) {
        console.warn('[DJ Profile] Error reading from localStorage, using defaults:', e);
        return {
            ...DEFAULT_DJ_PROFILE,
            socials: { ...DEFAULT_DJ_PROFILE.socials }
        };
    }
}

/**
 * Helper to get the derived DJ Stage Name for visual scenes and banners.
 * Returns configured DJ Name if present; falls back to 'DJ NAME' if empty.
 */
export function getDerivedDjName() {
    const prof = getDjProfile();
    return (prof && prof.djName && prof.djName.trim()) ? prof.djName.trim() : 'DJ NAME';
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
            djName: profileUpdates.djName !== undefined ? profileUpdates.djName.trim() : current.djName,
            email: profileUpdates.email !== undefined ? profileUpdates.email.trim() : (current.email || ''),
            tagline: profileUpdates.tagline !== undefined ? profileUpdates.tagline.trim() : (current.tagline || ''),
            bio: profileUpdates.bio !== undefined ? profileUpdates.bio.trim() : (current.bio || ''),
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
 * Reset DJ profile back to default values.
 */
export function resetDjProfile() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_DJ_PROFILE));
        window.dispatchEvent(new CustomEvent('dj-profile-changed', { detail: DEFAULT_DJ_PROFILE }));
        return { ...DEFAULT_DJ_PROFILE, socials: { ...DEFAULT_DJ_PROFILE.socials } };
    } catch (e) {
        console.error('[DJ Profile] Error resetting profile:', e);
        return DEFAULT_DJ_PROFILE;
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

