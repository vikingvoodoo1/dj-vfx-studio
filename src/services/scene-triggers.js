// =========================================================================
// SCENE & VIDEO AUTO-SWITCH TRIGGER SERVICE
// Manages auto-activation triggers for all 23 VFX scenes & video clips.
// Supports:
//   1. Track Playback Detection (Exact or Fuzzy Core Track Match)
//   2. Track uniqueness enforcement across all scenes & videos
//   3. Quick capture from On-Air Deck, Last Shazam, or Session History
//   4. BPM Range & Energy / Drop Surge Triggers (1 active trigger per scene)
// =========================================================================

const STORAGE_KEY = 'dj_vfx_scene_triggers';

export function normalizeDurationSeconds(raw) {
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) return 0;
    // Denon StageLinQ reports raw 44.1 kHz PCM sample counts (e.g. 16,151,625 -> 366s)
    if (n > 500000) return Math.round(n / 44100);
    if (n > 7200) return Math.round(n / 1000);
    return Math.round(n);
}

export function normalizeTrackSignature(title = '', artist = '') {
    const cleanTitle = String(title || '')
        .toLowerCase()
        .replace(/\(.*?\)|\[.*?\]/g, '') // Remove (Original Mix), [Club Edit], etc.
        .replace(/[^\w\s]/g, '')         // Remove punctuation
        .replace(/\s+/g, ' ')
        .trim();

    const cleanArtist = String(artist || '')
        .toLowerCase()
        .replace(/\(.*?\)|\[.*?\]/g, '')
        .replace(/feat\..*|ft\..*/g, '')  // Remove featured artists for core match
        .replace(/[^\w\s]/g, '')
        .replace(/\s+/g, ' ')
        .trim();

    return `${cleanTitle}:::${cleanArtist}`;
}

export function normalizeExactSignature(title = '', artist = '') {
    const t = String(title || '').toLowerCase().trim().replace(/\s+/g, ' ');
    const a = String(artist || '').toLowerCase().trim().replace(/\s+/g, ' ');
    return `${t}:::${a}`;
}

export function parseAudioFileName(filename = '') {
    if (!filename) return { title: '', artist: '' };
    // Remove audio extension (.mp3, .wav, .aiff, .flac, .m4a, .aac, etc.)
    let base = filename.replace(/\.[a-zA-Z0-9]{2,5}$/, '').trim();
    // Remove leading track numbers like "01. ", "01 - ", "1-01 ", "01_"
    base = base.replace(/^[0-9]+[\s._\-]+/, '').trim();

    // Check for "Artist - Title"
    if (base.includes(' - ')) {
        const parts = base.split(' - ');
        const artist = parts[0].trim();
        const title = parts.slice(1).join(' - ').trim();
        return { title, artist };
    }
    // Check for "Artist _ Title"
    if (base.includes(' _ ')) {
        const parts = base.split(' _ ');
        const artist = parts[0].trim();
        const title = parts.slice(1).join(' _ ').trim();
        return { title, artist };
    }
    return { title: base, artist: '' };
}

export class SceneTriggersService {
    constructor() {
        this.triggers = new Map(); // targetKey -> TriggerConfig
        this.lastTriggeredTrackSig = '';
        this.lastTriggerTimestamp = 0;
        this.activeTriggerKey = null;
        this.listeners = new Set();
        this.loadFromStorage();
    }

    addListener(cb) {
        if (typeof cb === 'function') this.listeners.add(cb);
    }

    removeListener(cb) {
        this.listeners.delete(cb);
    }

    notify() {
        const snap = this.getAllTriggers();
        this.listeners.forEach(cb => {
            try { cb(snap); } catch (e) { console.error('[SceneTriggersService] Listener error:', e); }
        });
    }

    loadFromStorage() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object') {
                    Object.entries(parsed).forEach(([key, cfg]) => {
                        this.triggers.set(key, this._sanitizeConfig(key, cfg));
                    });
                }
            }
        } catch (e) {
            console.warn('[SceneTriggersService] Failed to load triggers from storage:', e);
        }
    }

    saveToStorage() {
        try {
            const obj = {};
            this.triggers.forEach((cfg, key) => {
                if (cfg.enabled || (cfg.track && cfg.track.title)) {
                    obj[key] = cfg;
                }
            });
            localStorage.setItem(STORAGE_KEY, JSON.stringify(obj));
        } catch (e) {
            console.warn('[SceneTriggersService] Failed to save triggers to storage:', e);
        }
    }

    _sanitizeConfig(targetKey, raw = {}) {
        return {
            targetKey,
            targetType: raw.targetType || (targetKey.startsWith('video_') ? 'video' : 'scene'),
            targetId: raw.targetId !== undefined ? raw.targetId : 0,
            targetName: raw.targetName || targetKey,
            enabled: Boolean(raw.enabled), // default disabled
            mode: ['track', 'bpm', 'drop'].includes(raw.mode) ? raw.mode : 'track', // only 1 trigger mode active
            cooldownMinutes: Math.max(1, Math.min(60, Number(raw.cooldownMinutes) || 5)), // default 5 minutes
            disarmedUntil: Number(raw.disarmedUntil) || 0,
            lastTriggeredAt: Number(raw.lastTriggeredAt) || 0,
            lastTriggeredTrack: (raw.lastTriggeredTrack || '').trim(),
            track: {
                title: (raw.track?.title || '').trim(),
                artist: (raw.track?.artist || '').trim(),
                album: (raw.track?.album || '').trim(),
                bpm: Number(raw.track?.bpm) || 0,
                key: (raw.track?.key || '').trim(),
                duration: Number(raw.track?.duration) || 0,
                artworkUrl: (raw.track?.artworkUrl || '').trim(),
                matchMode: raw.track?.matchMode === 'exact' ? 'exact' : 'fuzzy', // fuzzy default
                signature: (raw.track?.signature || '').trim(),
                exactSignature: (raw.track?.exactSignature || '').trim(),
                assignedAt: Number(raw.track?.assignedAt) || 0,
                source: raw.track?.source || 'deck'
            },
            bpm: {
                min: Number(raw.bpm?.min) || 124,
                max: Number(raw.bpm?.max) || 130
            },
            drop: {
                minEnergy: Number(raw.drop?.minEnergy) || 0.85
            }
        };
    }

    getTrigger(targetKey) {
        if (!this.triggers.has(targetKey)) {
            const isVid = targetKey.startsWith('video_');
            const defaultCfg = this._sanitizeConfig(targetKey, {
                targetType: isVid ? 'video' : 'scene',
                enabled: false,
                mode: 'track'
            });
            this.triggers.set(targetKey, defaultCfg);
        }
        return JSON.parse(JSON.stringify(this.triggers.get(targetKey)));
    }

    getAllTriggers() {
        const out = {};
        this.triggers.forEach((val, key) => {
            out[key] = JSON.parse(JSON.stringify(val));
        });
        return out;
    }

    setTriggerEnabled(targetKey, isEnabled) {
        const cfg = this.getTrigger(targetKey);
        cfg.enabled = Boolean(isEnabled);
        this.triggers.set(targetKey, cfg);
        this.saveToStorage();
        this.notify();
        return cfg;
    }

    setTriggerMode(targetKey, mode) {
        const cfg = this.getTrigger(targetKey);
        if (['track', 'bpm', 'drop'].includes(mode)) {
            cfg.mode = mode;
            this.triggers.set(targetKey, cfg);
            this.saveToStorage();
            this.notify();
        }
        return cfg;
    }

    setCooldownMinutes(targetKey, mins) {
        const cfg = this.getTrigger(targetKey);
        cfg.cooldownMinutes = Math.max(1, Math.min(60, Number(mins) || 5));
        this.triggers.set(targetKey, cfg);
        this.saveToStorage();
        this.notify();
        return cfg;
    }

    clearCooldown(targetKey) {
        const cfg = this.getTrigger(targetKey);
        cfg.disarmedUntil = 0;
        this.triggers.set(targetKey, cfg);
        this.saveToStorage();
        this.notify();
        return cfg;
    }

    isDisarmedInCooldown(targetKey) {
        const cfg = this.triggers.get(targetKey);
        if (!cfg) return false;
        return Boolean(cfg.disarmedUntil && Date.now() < cfg.disarmedUntil);
    }

    getCooldownRemainingSec(targetKey) {
        const cfg = this.triggers.get(targetKey);
        if (!cfg || !cfg.disarmedUntil) return 0;
        const diffMs = cfg.disarmedUntil - Date.now();
        return Math.max(0, Math.ceil(diffMs / 1000));
    }

    isTriggerArmed(targetKey) {
        const cfg = this.triggers.get(targetKey);
        if (!cfg || !cfg.enabled) return false;
        if (cfg.mode === 'track') return Boolean(cfg.track && cfg.track.title);
        return true;
    }

    onManualSceneSelect(sceneIndex) {
        const targetSceneKey = `scene_${sceneIndex}`;
        const now = Date.now();
        // If there was an active triggered scene or video that is being transitioned away from,
        // ensure its trigger is in full disarm cooldown for its configured minutes
        if (this.activeTriggerKey && this.activeTriggerKey !== targetSceneKey) {
            const prevCfg = this.triggers.get(this.activeTriggerKey);
            if (prevCfg) {
                const mins = Number(prevCfg.cooldownMinutes) || 5;
                prevCfg.disarmedUntil = Math.max(prevCfg.disarmedUntil || 0, now + mins * 60 * 1000);
                this.triggers.set(this.activeTriggerKey, prevCfg);
            }
            this.activeTriggerKey = null;
            this.saveToStorage();
            this.notify();
        }
    }

    onManualVideoSelect(bankIdx, vidIdx) {
        const targetVideoKey = `video_${bankIdx}_${vidIdx}`;
        const now = Date.now();
        if (this.activeTriggerKey && this.activeTriggerKey !== targetVideoKey) {
            const prevCfg = this.triggers.get(this.activeTriggerKey);
            if (prevCfg) {
                const mins = Number(prevCfg.cooldownMinutes) || 5;
                prevCfg.disarmedUntil = Math.max(prevCfg.disarmedUntil || 0, now + mins * 60 * 1000);
                this.triggers.set(this.activeTriggerKey, prevCfg);
            }
            this.activeTriggerKey = null;
            this.saveToStorage();
            this.notify();
        }
    }

    /**
     * Check if a track is already assigned to ANY other scene or video.
     * Enforces the rule: each track can only be assigned to 1 scene/video at a time.
     */
    findTrackConflict(title, artist, currentTargetKey) {
        const fuzzySig = normalizeTrackSignature(title, artist);
        const exactSig = normalizeExactSignature(title, artist);
        if (!fuzzySig || fuzzySig === ':::') return null;

        for (const [key, cfg] of this.triggers.entries()) {
            if (key === currentTargetKey) continue;
            if (!cfg.track || !cfg.track.title) continue;

            const otherFuzzy = cfg.track.signature || normalizeTrackSignature(cfg.track.title, cfg.track.artist);
            const otherExact = cfg.track.exactSignature || normalizeExactSignature(cfg.track.title, cfg.track.artist);

            if (otherFuzzy === fuzzySig || otherExact === exactSig) {
                return {
                    conflictingKey: key,
                    conflictingName: cfg.targetName || key,
                    conflictingTrack: `${cfg.track.title} by ${cfg.track.artist || 'Unknown'}`
                };
            }
        }
        return null;
    }

    /**
     * Assigns a track to a scene/video trigger.
     * Automatically clears any existing assignment of that track from other scenes so only 1 scene holds it.
     */
    assignTrack(targetKey, {
        title,
        artist = '',
        album = '',
        bpm = 0,
        key = '',
        duration = 0,
        artworkUrl = '',
        source = 'deck',
        matchMode = 'fuzzy',
        targetName = '',
        targetType = null,
        targetId = null
    }) {
        const cleanTitle = (title || '').trim();
        const cleanArtist = (artist || '').trim();
        if (!cleanTitle) return { success: false, error: 'Empty track title' };

        const fuzzySig = normalizeTrackSignature(cleanTitle, cleanArtist);
        const exactSig = normalizeExactSignature(cleanTitle, cleanArtist);

        // Remove this track from any other scene or video that currently claims it
        let unassignedFrom = null;
        this.triggers.forEach((cfg, key) => {
            if (key !== targetKey && cfg.track && cfg.track.title) {
                const otherFuzzy = cfg.track.signature || normalizeTrackSignature(cfg.track.title, cfg.track.artist);
                const otherExact = cfg.track.exactSignature || normalizeExactSignature(cfg.track.title, cfg.track.artist);
                if (otherFuzzy === fuzzySig || otherExact === exactSig) {
                    unassignedFrom = cfg.targetName || key;
                    cfg.track = {
                        title: '',
                        artist: '',
                        album: '',
                        bpm: 0,
                        key: '',
                        duration: 0,
                        artworkUrl: '',
                        matchMode: 'fuzzy',
                        signature: '',
                        exactSignature: '',
                        assignedAt: 0,
                        source: 'cleared'
                    };
                    cfg.enabled = false; // Disarm conflicting scene
                }
            }
        });

        const cfg = this.getTrigger(targetKey);
        if (targetName) cfg.targetName = targetName;
        if (targetType) cfg.targetType = targetType;
        if (targetId !== null && targetId !== undefined) cfg.targetId = targetId;
        cfg.mode = 'track';
        cfg.track = {
            title: cleanTitle,
            artist: cleanArtist,
            album: (album || '').trim(),
            bpm: Number(bpm) || 0,
            key: (key || '').trim(),
            duration: Number(duration) || 0,
            artworkUrl: (artworkUrl || '').trim(),
            matchMode: matchMode === 'exact' ? 'exact' : 'fuzzy',
            signature: fuzzySig,
            exactSignature: exactSig,
            assignedAt: Date.now(),
            source
        };
        cfg.enabled = true; // Auto-arm trigger upon track assignment
        this.triggers.set(targetKey, cfg);
        this.saveToStorage();
        this.notify();

        return {
            success: true,
            config: cfg,
            unassignedFrom
        };
    }

    /**
     * Remove track assignment from a specific scene or video trigger
     */
    removeTrack(targetKey) {
        const cfg = this.getTrigger(targetKey);
        cfg.track = {
            title: '',
            artist: '',
            matchMode: 'fuzzy',
            signature: '',
            exactSignature: '',
            assignedAt: 0,
            source: 'cleared'
        };
        cfg.enabled = false;
        this.triggers.set(targetKey, cfg);
        this.saveToStorage();
        this.notify();
        return cfg;
    }

    updateBpmConfig(targetKey, min, max) {
        const cfg = this.getTrigger(targetKey);
        cfg.bpm.min = Math.max(40, Math.min(220, Number(min) || 124));
        cfg.bpm.max = Math.max(cfg.bpm.min, Math.min(250, Number(max) || 130));
        this.triggers.set(targetKey, cfg);
        this.saveToStorage();
        this.notify();
        return cfg;
    }

    updateDropConfig(targetKey, minEnergy) {
        const cfg = this.getTrigger(targetKey);
        cfg.drop.minEnergy = Math.max(0.5, Math.min(1.0, Number(minEnergy) || 0.85));
        this.triggers.set(targetKey, cfg);
        this.saveToStorage();
        this.notify();
        return cfg;
    }

    /**
     * Evaluate incoming track play telemetry against all enabled triggers.
     * Triggers the matched scene or video.
     */
    evaluateTrackPlay(trackData, executor = {}) {
        if (!trackData || !trackData.title) return null;
        const cleanTitle = (trackData.title || '').trim();
        const cleanArtist = (trackData.artist || '').trim();
        if (!cleanTitle || cleanTitle === '—' || cleanTitle === 'No Track Loaded' || cleanTitle === 'STANDBY') return null;

        const incomingFuzzy = normalizeTrackSignature(cleanTitle, cleanArtist);
        const incomingExact = normalizeExactSignature(cleanTitle, cleanArtist);
        const now = Date.now();

        // Anti-spam debounce: do not re-trigger the same track within 30 seconds
        if (incomingFuzzy === this.lastTriggeredTrackSig && (now - this.lastTriggerTimestamp < 30000)) {
            return null;
        }

        for (const [key, cfg] of this.triggers.entries()) {
            if (!cfg.enabled || cfg.mode !== 'track' || !cfg.track || !cfg.track.title) continue;

            // Check if trigger is currently in disarm cooldown period (default 5 mins)
            if (cfg.disarmedUntil && now < cfg.disarmedUntil) {
                continue;
            }

            // If the same track triggered this scene recently and is still playing on-air, do not re-trigger
            if (cfg.lastTriggeredTrack && cfg.lastTriggeredTrack === incomingFuzzy) {
                continue;
            }

            let isMatch = false;
            let matchTier = 'fuzzy';

            const incomingDur = normalizeDurationSeconds(trackData.duration);
            const targetDur = normalizeDurationSeconds(cfg.track.duration);
            const hasDurCheck = (incomingDur > 0 && targetDur > 0);

            if (cfg.track.matchMode === 'exact') {
                const targetExact = cfg.track.exactSignature || normalizeExactSignature(cfg.track.title, cfg.track.artist);
                isMatch = (incomingExact === targetExact);
                matchTier = 'exact';
            } else {
                // Strict Core Match: exact normalized base title + artist token match
                // Prevents short titles like "Believe" from falsely matching "I Believe"
                const targetFuzzy = cfg.track.signature || normalizeTrackSignature(cfg.track.title, cfg.track.artist);
                let coreTitleMatch = (incomingFuzzy === targetFuzzy);
                if (!coreTitleMatch && targetFuzzy && incomingFuzzy) {
                    const [tTitle, tArt] = targetFuzzy.split(':::');
                    const [iTitle, iArt] = incomingFuzzy.split(':::');
                    const titlesMatchExact = Boolean(tTitle && iTitle && iTitle === tTitle);
                    const artistMatches = !tArt
                        ? true
                        : Boolean(iArt && (
                            iArt === tArt ||
                            iArt.includes(tArt) ||
                            tArt.includes(iArt)
                        ));
                    if (titlesMatchExact && artistMatches) {
                        coreTitleMatch = true;
                    }
                }

                if (coreTitleMatch) {
                    if (hasDurCheck) {
                        // Tier 1: Multi-Point Match with Duration Verification (within +/- 5s window)
                        // Protects against wrong edits (e.g. 3-min Radio Edit vs 7-min Club Mix)
                        const durDiff = Math.abs(incomingDur - targetDur);
                        if (durDiff <= 5) {
                            isMatch = true;
                            matchTier = 'multi-point';
                        } else {
                            isMatch = false; // Duration mismatch for different edit/remix
                        }
                    } else {
                        // Tier 2: Core Fuzzy Match (when duration is not available on either end)
                        isMatch = true;
                        matchTier = 'fuzzy';
                    }
                }
            }

            if (isMatch) {
                this.lastTriggeredTrackSig = incomingFuzzy;
                this.lastTriggerTimestamp = now;

                const cooldownMins = Number(cfg.cooldownMinutes) || 5;
                cfg.lastTriggeredAt = now;
                cfg.disarmedUntil = now + (cooldownMins * 60 * 1000);
                cfg.lastTriggeredTrack = incomingFuzzy;
                this.activeTriggerKey = key;
                this.triggers.set(key, cfg);
                this.saveToStorage();
                this.notify();

                const matchResult = {
                    targetKey: key,
                    targetType: cfg.targetType,
                    targetId: cfg.targetId,
                    targetName: cfg.targetName,
                    trackTitle: cleanTitle,
                    trackArtist: cleanArtist,
                    matchTier
                };

                if (cfg.targetType === 'scene' && typeof executor.selectFX === 'function') {
                    const sceneIdx = Number(cfg.targetId);
                    executor.selectFX(sceneIdx);
                } else if (cfg.targetType === 'video' && typeof executor.playVideoItem === 'function') {
                    const vidTarget = cfg.targetId || {};
                    const bIdx = Number(vidTarget.bankIdx) || 0;
                    const vIdx = Number(vidTarget.vidIdx) || 0;
                    executor.playVideoItem(bIdx, vIdx);
                }

                if (typeof executor.showToast === 'function') {
                    const matchNotice = matchTier === 'multi-point' ? ' (Multi-Point Verified)' : '';
                    executor.showToast(`🎯 Auto-Trigger${matchNotice}: Switched to ${cfg.targetName} on "${cleanTitle}"!`);
                }

                return matchResult;
            }
        }
        return null;
    }

    /**
     * Evaluate incoming BPM changes against BPM-mode triggers
     */
    evaluateBpm(bpm, currentSceneIdx, executor = {}) {
        const val = parseFloat(bpm);
        if (isNaN(val) || val < 40 || val > 220) return null;
        const now = Date.now();
        if (now - this.lastTriggerTimestamp < 20000) return null; // 20s debounce

        for (const [key, cfg] of this.triggers.entries()) {
            if (!cfg.enabled || cfg.mode !== 'bpm' || !cfg.bpm) continue;
            if (val >= cfg.bpm.min && val <= cfg.bpm.max) {
                if (cfg.targetType === 'scene' && Number(cfg.targetId) === currentSceneIdx) continue;

                this.lastTriggerTimestamp = now;
                if (cfg.targetType === 'scene' && typeof executor.selectFX === 'function') {
                    executor.selectFX(Number(cfg.targetId));
                } else if (cfg.targetType === 'video' && typeof executor.playVideoItem === 'function') {
                    const vidTarget = cfg.targetId || {};
                    executor.playVideoItem(Number(vidTarget.bankIdx) || 0, Number(vidTarget.vidIdx) || 0);
                }
                if (typeof executor.showToast === 'function') {
                    executor.showToast(`🎯 BPM Trigger: Switched to ${cfg.targetName} (${val.toFixed(1)} BPM)!`);
                }
                return { targetKey: key, targetName: cfg.targetName };
            }
        }
        return null;
    }
}

export const sceneTriggersService = new SceneTriggersService();

