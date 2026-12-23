/**
 * Audio Device Preferences & Hardware Interface Matching Service
 * Defaults to prioritizing the Behringer UMC404HD studio USB interface when connected,
 * while letting the user toggle or override their preferred input in Setup -> Audio Input.
 */

export const AUDIO_PREF_KEYS = {
    DEVICE_ID: 'dj_vfx_audio_device_id',
    PREFERRED_MODE: 'dj_vfx_preferred_audio_device',
    PREFERRED_NAME: 'dj_vfx_preferred_audio_name',
    PREFER_UMC404HD: 'dj_vfx_prefer_umc404hd'
};

export const DEFAULT_PREFERRED_INTERFACE_LABEL = 'Behringer UMC404HD';

const DISQUALIFIED_PATTERNS = [
    'built-in',
    'macbook',
    'internal',
    'facetime',
    'iphone',
    'ipad',
    'display audio',
    'imac',
    'mac mini',
    'airpods',
    'virtual',
    'boomaudio',
    'boom audio',
    'zoomaudiodevice',
    'zoom audio',
    'teams',
    'webex',
    'nomachine',
    'splashtop',
    'hue sync',
    'wave link',
    'mmaudio',
    'mjaudiorecorder',
    'blackhole',
    'soundflower',
    'loopback',
    'webcam',
    'c922',
    'c920',
    'brio',
    'continuity'
];

const EXTERNAL_INTERFACE_PATTERNS = [
    'umc404',
    'umc',
    '404hd',
    '204hd',
    '202hd',
    '1820',
    'behringer',
    'scarlett',
    'focusrite',
    'pioneer',
    'djm',
    'denon',
    'prime',
    'usb audio',
    'interface',
    'line-in',
    'line in',
    'audiobox',
    'motu',
    'rme',
    'babyface',
    'komplete',
    'volt',
    'apollo',
    'universal audio',
    'rode',
    'traktor',
    'soundcard',
    'presonus',
    'steinberg',
    'ur22',
    'ur242',
    'audient',
    'evo',
    'id4',
    'id14',
    'solid state logic',
    'ssl',
    'mackie',
    'tascam',
    'arturia',
    'minifuse',
    'yamaha',
    'ag03',
    'ag06',
    'allen & heath',
    'xone',
    'external'
];

export function isUmc404hdDevice(label) {
    if (!label) return false;
    const lower = label.toLowerCase();
    return lower.includes('umc404') || lower.includes('umc 404') || (lower.includes('behringer') && lower.includes('404'));
}

export function isDisqualifiedAudioDevice(label) {
    if (!label) return true;
    const lower = label.toLowerCase();
    return DISQUALIFIED_PATTERNS.some(pat => lower.includes(pat));
}

export function isExternalAudioInterface(label) {
    if (!label) return false;
    if (isUmc404hdDevice(label)) return true;
    if (isDisqualifiedAudioDevice(label)) return false;

    const lower = label.toLowerCase();
    const savedName = getSavedPreferredAudioName();
    if (savedName && !isDisqualifiedAudioDevice(savedName) && lower.includes(savedName.toLowerCase())) {
        return true;
    }

    return EXTERNAL_INTERFACE_PATTERNS.some(pat => lower.includes(pat));
}

export function getPreferUmc404hd() {
    try {
        const raw = localStorage.getItem(AUDIO_PREF_KEYS.PREFER_UMC404HD);
        // Enabled by default unless explicitly unchecked by the user
        return raw === null ? true : raw === 'true';
    } catch (e) {
        return true;
    }
}

export function setPreferUmc404hd(enabled) {
    const val = !!enabled;
    try {
        localStorage.setItem(AUDIO_PREF_KEYS.PREFER_UMC404HD, val ? 'true' : 'false');
    } catch (e) {}
    return val;
}

export function getPreferredAudioMode() {
    try {
        return localStorage.getItem(AUDIO_PREF_KEYS.PREFERRED_MODE) || 'umc404hd';
    } catch (e) {
        return 'umc404hd';
    }
}

export function setPreferredAudioMode(mode) {
    try {
        localStorage.setItem(AUDIO_PREF_KEYS.PREFERRED_MODE, mode);
    } catch (e) {}
    return mode;
}

export function getSavedPreferredAudioName() {
    try {
        return localStorage.getItem(AUDIO_PREF_KEYS.PREFERRED_NAME) || '';
    } catch (e) {
        return '';
    }
}

export function setSavedPreferredAudioName(name, { allowNonExternal = false } = {}) {
    if (!name) return;
    if (!allowNonExternal && !isExternalAudioInterface(name)) return;
    try {
        localStorage.setItem(AUDIO_PREF_KEYS.PREFERRED_NAME, name);
    } catch (e) {}
}

/**
 * Resolves the highest-priority physical input device from navigator.mediaDevices.enumerateDevices().
 * Order:
 *  1. Behringer UMC404HD (when preferUmc404hd is checked OR preferredAudioMode === 'umc404hd')
 *  2. Explicit preferred deviceId (if user chose a specific device in Setup)
 *  3. Saved external interface name (if it is a real external interface)
 *  4. Any detected external USB/Thunderbolt studio audio interface (when mode is 'auto' or 'umc404hd')
 */
export function findPreferredAudioDevice(devices = [], options = {}) {
    if (!Array.isArray(devices) || devices.length === 0) return null;

    const preferUmc = options.preferUmc404hd !== undefined ? options.preferUmc404hd : getPreferUmc404hd();
    const mode = options.preferredAudioMode !== undefined ? options.preferredAudioMode : getPreferredAudioMode();
    const savedName = options.preferredName !== undefined ? options.preferredName : getSavedPreferredAudioName();

    // Never match Chromium's pseudo 'default' or 'communications' wrapper entries ahead of the real hardware entry
    const concreteDevs = devices.filter(d => d && d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications');
    const pool = concreteDevs.length > 0 ? concreteDevs : devices;

    // 1. Explicit UMC404HD priority (checked by default)
    if (preferUmc || mode === 'umc404hd') {
        const umc = pool.find(d => isUmc404hdDevice(d.label)) || devices.find(d => isUmc404hdDevice(d.label));
        if (umc) return umc;
    }

    // 2. Explicit deviceId chosen in Setup Preferences
    if (mode && mode !== 'auto' && mode !== 'default' && mode !== 'umc404hd') {
        const exact = devices.find(d => d.deviceId === mode);
        if (exact) return exact;
        if (savedName) {
            const byName = pool.find(d => d.label && d.label.toLowerCase().includes(savedName.toLowerCase()));
            if (byName) return byName;
        }
        return null;
    }

    // 3. Explicit System Default mode (when UMC404HD preference is unchecked)
    if (mode === 'default' && !preferUmc) {
        return null;
    }

    // 4. Saved external interface name (ignoring virtual/built-in devices that may have been saved previously)
    if (savedName && isExternalAudioInterface(savedName)) {
        const bySavedExt = pool.find(d => d.label && d.label.toLowerCase().includes(savedName.toLowerCase()));
        if (bySavedExt) return bySavedExt;
    }

    // 5. Any other connected external studio interface
    return pool.find(d => isExternalAudioInterface(d.label)) || devices.find(d => isExternalAudioInterface(d.label)) || null;
}
