// ============================================================================
// DJ VFX STUDIO — WEBSITE LIVE PUSH & SCHEDULE SYNC (server/website-live-push.js)
//
// Bridges DJ VFX Studio -> https://jkmclaren.com/api/live/* (zero rebuilds):
//   • Fetches & caches the live Airtable schedule from jkmclaren.com/events.json
//   • Calculates currently LIVE scheduled show + NEXT scheduled show (London TZ)
//   • Strict ON / AUTO activation gate: NEVER pushes or persists unactivated tracks
//   • 60-second On-Air Stability Timer before publishing a track to the website
//   • Enriches tracks with cover art + Traxsource/Beatport/Spotify/Apple Music links
//   • Mirrors tracks/edits to Airtable ("Tracklists") & pulls manual Airtable edits
//   • Full live & archived track/set edit & delete proxy endpoints for App & Web consoles
// ============================================================================

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { searchAlbumArt } from './artwork-service.js';
import { resolveTrackStoreLinks } from './track-links-service.js';
import { AirtableTracklistSync } from './airtable-tracklist-sync.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CONFIG_PATH = path.join(__dirname, 'website-push-config.json');
const LOCAL_WEBSITE_EVENTS_FALLBACK = path.resolve(__dirname, '..', '..', 'jkmclaren-dj-website', 'public', 'events.json');
const SCHEDULE_REFRESH_MS = 5 * 60 * 1000;
const TRACK_PUBLISH_DELAY_MS = 120 * 1000; // Wait 2 minutes on-air (>= 75% fader) before publishing
const DEFAULT_MIN_FADER_LEVEL = 0.75; // Channel fader must be >= 75% (3/4 to full) to count as live on-air
const HEARTBEAT_INTERVAL_MS = 45 * 1000;

const DEFAULT_CONFIG = {
  endpointUrl: 'https://jkmclaren.com',
  mode: 'auto', // 'auto' | 'on' | 'off'
  pushSecret: '',
  publishDelaySec: 120,
  minFaderLevel: DEFAULT_MIN_FADER_LEVEL,
  airtableSyncEnabled: false,
  airtableTracklistTable: 'Tracklists',
  braveSearchApiKey: '',
  spotifyClientId: '',
  spotifyClientSecret: '',
  beatportToken: ''
};

// ============================================================================
// London-Time Schedule Math (mirrors jkmclaren-dj-website/calendar.js)
// ============================================================================
function getISOWeek(date) {
  const target = new Date(date.valueOf());
  const dayNr = (date.getDay() + 6) % 7;
  target.setDate(target.getDate() - dayNr + 3);
  const firstThursday = target.valueOf();
  target.setMonth(0, 1);
  if (target.getDay() !== 4) {
    target.setMonth(0, 1 + ((4 - target.getDay() + 7) % 7));
  }
  return 1 + Math.ceil((firstThursday - target) / 604800000);
}

function getLondonTimeInfo(now = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/London',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    weekday: 'long',
    hour12: false
  });
  const info = {};
  for (const p of formatter.formatToParts(now)) info[p.type] = p.value;

  const year = parseInt(info.year, 10);
  const monthVal = parseInt(info.month, 10);
  const dayVal = parseInt(info.day, 10);
  const hours = parseInt(info.hour, 10) % 24;
  const minutes = parseInt(info.minute, 10);
  const seconds = parseInt(info.second, 10) || 0;
  const month = String(monthVal).padStart(2, '0');
  const day = String(dayVal).padStart(2, '0');
  const londonDate = new Date(year, monthVal - 1, dayVal, hours, minutes, seconds);

  return {
    now,
    date: londonDate,
    dateStr: `${year}-${month}-${day}`,
    dayOfWeek: info.weekday,
    hours,
    minutes,
    seconds,
    weekNumber: getISOWeek(londonDate)
  };
}

function timeToMinutes(timeStr = '00:00') {
  const [h, m] = String(timeStr).split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function londonWallClockToUtcDate(ymd, timeStr) {
  const [y, m, d] = String(ymd).split('-').map(Number);
  const [hh, mm] = String(timeStr || '00:00').split(':').map(Number);
  const guessUtc = new Date(Date.UTC(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0));
  const check = getLondonTimeInfo(guessUtc);
  const desiredMin = (hh || 0) * 60 + (mm || 0);
  let actualMin = check.hours * 60 + check.minutes;
  let diffMin = desiredMin - actualMin;
  if (diffMin > 720) diffMin -= 1440;
  if (diffMin < -720) diffMin += 1440;
  return new Date(guessUtc.getTime() + diffMin * 60 * 1000);
}

function isBiweeklyShowWeek(checkDate, event) {
  const recLower = (event.recurrence || '').toLowerCase();
  if (!event.date) {
    const checkWeekNum = getISOWeek(checkDate);
    const isEven = checkWeekNum % 2 === 0;
    if (recLower.includes('even') && !isEven) return false;
    if (recLower.includes('odd') && isEven) return false;
    return true;
  }
  const [refY, refM, refD] = event.date.split('-').map(Number);
  const d1 = Date.UTC(checkDate.getFullYear(), checkDate.getMonth(), checkDate.getDate());
  const d2 = Date.UTC(refY, refM - 1, refD);
  const diffDays = Math.round(Math.abs(d1 - d2) / 86400000);
  const diffWeeks = Math.floor(diffDays / 7);
  return diffWeeks % 2 === 0;
}

function evaluateSchedule(events = []) {
  if (!Array.isArray(events) || events.length === 0) {
    return { liveScheduledShow: null, nextScheduledShow: null };
  }

  const now = new Date();
  const london = getLondonTimeInfo(now);
  const currentMin = london.hours * 60 + london.minutes;

  let liveScheduledShow = null;
  let nextCandidate = null;
  let minFutureDiff = Infinity;

  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const PRE_WINDOW_MIN = 15;
  const POST_GRACE_MIN = 15;

  for (const event of events) {
    if (!event || !event.time) continue;
    const recLower = (event.recurrence || '').toLowerCase();
    const startMin = timeToMinutes(event.time);
    const durationHrs = parseFloat(event.duration) || 2;
    const durationMin = Math.round(durationHrs * 60);
    const endMin = startMin + durationMin;

    let occursToday = false;
    if (recLower === 'event' || recLower === 'one-off' || recLower === 'special scheduled') {
      occursToday = event.date === london.dateStr;
    } else if (event.dayOfWeek && event.dayOfWeek.toLowerCase() === london.dayOfWeek.toLowerCase()) {
      occursToday = recLower.includes('bi-weekly') ? isBiweeklyShowWeek(london.date, event) : true;
    }

    if (occursToday && currentMin >= startMin - PRE_WINDOW_MIN && currentMin < endMin + POST_GRACE_MIN) {
      const startUtc = londonWallClockToUtcDate(london.dateStr, event.time);
      const endUtc = new Date(startUtc.getTime() + durationMin * 60 * 1000);
      const isExactLive = currentMin >= startMin && currentMin < endMin;
      const isPreWindow = currentMin < startMin;
      const candidate = {
        id: event.id || '',
        title: event.title || event.station || 'Scheduled Show',
        station: event.station || '',
        alias: event.alias || '',
        date: london.dateStr,
        dayOfWeek: london.dayOfWeek,
        time: event.time,
        duration: durationHrs,
        recurrence: event.recurrence || '',
        logo: event.logo || '',
        flyer: event.flyer || '',
        link: event.link || '',
        isExactLive,
        isPreWindow,
        isPostGrace: currentMin >= endMin,
        preRecorded: Boolean(event.preRecorded),
        startedAtIso: startUtc.toISOString(),
        expectedEndAtIso: endUtc.toISOString(),
        remainingMin: Math.max(0, endMin - currentMin)
      };
      if (!liveScheduledShow || (candidate.isExactLive && !liveScheduledShow.isExactLive)) {
        liveScheduledShow = candidate;
      }
    }

    let targetYmd = '';
    if (recLower === 'event' || recLower === 'one-off' || recLower === 'special scheduled') {
      if (!event.date) continue;
      targetYmd = event.date;
    } else {
      const targetDayIdx = days.indexOf(event.dayOfWeek);
      if (targetDayIdx === -1) continue;
      let dayDiff = targetDayIdx - london.date.getDay();
      if (dayDiff < 0) dayDiff += 7;
      else if (dayDiff === 0 && currentMin >= endMin) dayDiff = 7;

      const checkDate = new Date(london.date.getFullYear(), london.date.getMonth(), london.date.getDate() + dayDiff);
      if (recLower.includes('bi-weekly') && !isBiweeklyShowWeek(checkDate, event)) {
        checkDate.setDate(checkDate.getDate() + 7);
      }
      const yy = checkDate.getFullYear();
      const mm = String(checkDate.getMonth() + 1).padStart(2, '0');
      const dd = String(checkDate.getDate()).padStart(2, '0');
      targetYmd = `${yy}-${mm}-${dd}`;
    }

    const startUtc = londonWallClockToUtcDate(targetYmd, event.time);
    const diffMs = startUtc.getTime() - now.getTime();
    if (diffMs > 0 && diffMs < minFutureDiff) {
      minFutureDiff = diffMs;
      const dateLabel = startUtc.toLocaleDateString('en-GB', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        timeZone: 'Europe/London'
      });
      nextCandidate = {
        id: event.id || '',
        title: event.title || event.station || 'Upcoming Show',
        station: event.station || '',
        alias: event.alias || '',
        date: targetYmd,
        dateLabel,
        dayOfWeek: event.dayOfWeek || '',
        time: event.time,
        duration: durationHrs,
        recurrence: event.recurrence || '',
        logo: event.logo || '',
        flyer: event.flyer || '',
        link: event.link || '',
        preRecorded: Boolean(event.preRecorded),
        startsAtIso: startUtc.toISOString(),
        startsInMs: diffMs
      };
    }
  }

  return { liveScheduledShow, nextScheduledShow: nextCandidate };
}

function normalizeDurationSeconds(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return 0;
  // Denon StageLinQ sometimes reports PCM sample count @ 44.1 kHz (e.g. 16,151,625 -> 366s)
  if (n > 500000) return Math.round(n / 44100);
  // Milliseconds (e.g. 366,000 -> 366s)
  if (n > 7200) return Math.round(n / 1000);
  return Math.round(n);
}

function trackSignature(artist = '', title = '') {
  return `${String(artist || '').trim().toLowerCase()}:::${String(title || '').trim().toLowerCase()}`;
}

function normalizedTitleKey(title = '') {
  return String(title || '').trim().toLowerCase();
}

function isGenericArtistName(artist = '') {
  const a = String(artist || '').trim();
  return !a || /^live performance$/i.test(a) || /^unknown artist$/i.test(a);
}

function cleanTrackArtistTitle(rawArtist = '', rawTitle = '') {
  let artist = String(rawArtist || '').trim();
  let title = String(rawTitle || '').trim().replace(/\.(mp3|wav|flac|aiff|aif|m4a|ogg|aac)$/i, '').trim();
  const isGenericArtist = !artist || /^live performance$/i.test(artist) || /^unknown artist$/i.test(artist);

  if (isGenericArtist && title.includes(' - ')) {
    const parts = title.split(' - ').map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 3) {
      // Bandcamp format: "Artist - Album - 01 Track Name"
      artist = parts[0];
      title = parts.slice(2).join(' - ').replace(/^\d{1,2}[\s._-]+/, '').trim() || parts[parts.length - 1];
    } else if (parts.length === 2) {
      artist = parts[0];
      title = parts[1].replace(/^\d{1,2}[\s._-]+/, '').trim() || parts[1];
    }
  }

  return {
    artist: artist || 'Live Performance',
    title
  };
}

export class WebsiteLivePushService {
  constructor(opts = {}) {
    this.getLiveDecksFn = typeof opts.getLiveDecks === 'function' ? opts.getLiveDecks : null;
    this.config = this.loadConfig();
    this.airtableSync = new AirtableTracklistSync(() => this.config);

    this.events = [];
    this.eventsLoadedAt = 0;
    this.eventsSource = 'none';

    // Strict Activation State:
    // ONLY true when user explicitly activates set monitoring (ON) OR scheduled show active (AUTO)
    this.isSetActivated = false;
    this.sessionStartedAtMs = 0;
    this.activeRemoteSetId = '';
    this.activeRemoteSetTitle = '';
    this.activeRemoteStation = '';
    this.activeRemoteShowDate = '';
    this.isPushingLive = false;
    this.isDemoMode = false;
    this.webVisible = true;
    this.archiveVisible = true;
    this.pushedTrackCount = 0;
    this.lastPushAt = null;
    this.lastPushError = '';
    this.lastPushResult = '';

    // On-Air Stability Queue (keyed by deck 1..4)
    this.pendingByDeck = new Map();
    this.publishedSigsInSession = new Set();
    this.publishedByTitleInSession = new Map();
    this.latestDeckStates = new Map();

    this.refreshSchedule().catch(() => {});

    this.scheduleTimer = setInterval(() => {
      this.refreshSchedule().catch(() => {});
    }, SCHEDULE_REFRESH_MS);
    if (typeof this.scheduleTimer.unref === 'function') this.scheduleTimer.unref();

    // Server-side keepalive heartbeat + AUTO-mode exact schedule start/stop watcher
    this.wasExactScheduleLive = false;
    this.hasObservedHardwareFader = false;
    this.lastOnAirActivityAtMs = 0;
    this.heartbeatTimer = setInterval(() => {
      if (this.isSetActivated && this.isPushingLive) {
        const dur = this.sessionStartedAtMs ? Math.round((Date.now() - this.sessionStartedAtMs) / 1000) : 0;
        this.sendHeartbeat(dur).catch(() => {});
      }
    }, HEARTBEAT_INTERVAL_MS);
    if (typeof this.heartbeatTimer.unref === 'function') this.heartbeatTimer.unref();

    this.autoScheduleTimer = setInterval(() => {
      if (this.config.mode !== 'auto' || this.isDemoMode) return;
      const { liveScheduledShow } = this.getScheduleSnapshot();
      const isExactLive = Boolean(liveScheduledShow && liveScheduledShow.isExactLive);
      const isPostGrace = Boolean(liveScheduledShow && liveScheduledShow.isPostGrace);

      const liveDecks = this.getLiveDecksFn ? (this.getLiveDecksFn() || []) : Array.from(this.latestDeckStates.values());
      const hasPlayingOnAirDeck = liveDecks.some((d) => this.isDeckOnAirForPublish(d));
      if (hasPlayingOnAirDeck) {
        this.lastOnAirActivityAtMs = Date.now();
      }

      // At exact scheduled start (e.g. 15:00:00), auto-activate even if Deck 1 was already playing!
      // NEVER auto-activate during a pre-recorded broadcast (preRecorded === true).
      if (isExactLive && !liveScheduledShow.preRecorded && !this.isSetActivated) {
        if (hasPlayingOnAirDeck) {
          console.log(`[Website Live Push] ⏰ AUTO scheduled show "${liveScheduledShow.title}" is now LIVE — activating automatically!`);
          // Hydrate latestDeckStates from live bridge decks before startLiveSet queues them
          for (const d of liveDecks) {
            if (d && d.deck && d.title) {
              this.latestDeckStates.set(Number(d.deck), { ...(this.latestDeckStates.get(Number(d.deck)) || {}), ...d });
            }
          }
          this.startLiveSet({}).catch(() => {});
        }
      }

      // Past scheduled end time (post-grace window): if no deck is playing on-air for >= 60s
      // after the scheduled end time (or last encore playback), stop & archive immediately!
      if (isPostGrace && this.isSetActivated && this.isPushingLive && !hasPlayingOnAirDeck) {
        const expectedEndMs = Date.parse(liveScheduledShow.expectedEndAtIso || '') || 0;
        const idleReferenceMs = Math.max(this.lastOnAirActivityAtMs || 0, expectedEndMs);
        if (idleReferenceMs > 0 && (Date.now() - idleReferenceMs) >= 60 * 1000) {
          console.log('[Website Live Push] ⏰ Scheduled show ended & decks stopped for 60s — archiving set on jkmclaren.com');
          this.stopLiveSet().catch(() => {});
        }
      }

      // After scheduled show end + 15m grace window, ALWAYS auto-archive cleanly (even across bridge restarts)
      if (!liveScheduledShow && this.isSetActivated && this.isPushingLive) {
        console.log('[Website Live Push] ⏰ AUTO scheduled show window finished — archiving set on jkmclaren.com');
        this.stopLiveSet().catch(() => {});
      }
      if (isExactLive) this.wasExactScheduleLive = true;
      else if (!liveScheduledShow) this.wasExactScheduleLive = false;
    }, 5000);
    if (typeof this.autoScheduleTimer.unref === 'function') this.autoScheduleTimer.unref();
  }

  loadConfig() {
    let loaded = { ...DEFAULT_CONFIG };
    try {
      if (fs.existsSync(CONFIG_PATH)) {
        const raw = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
        loaded = { ...loaded, ...raw };
      }
    } catch (e) {
      console.warn('[Website Live Push] Could not read website-push-config.json:', e.message);
    }

    if (!loaded.pushSecret && process.env.JKMCLAREN_LIVE_PUSH_SECRET) {
      loaded.pushSecret = process.env.JKMCLAREN_LIVE_PUSH_SECRET.trim();
    }
    if (!['auto', 'on', 'off'].includes(loaded.mode)) {
      loaded.mode = 'auto';
    }
    loaded.endpointUrl = (loaded.endpointUrl || 'https://jkmclaren.com').replace(/\/+$/, '');
    loaded.publishDelaySec = Number.isFinite(Number(loaded.publishDelaySec))
      ? Math.max(0, Math.min(360, Math.round(Number(loaded.publishDelaySec))))
      : 120;
    loaded.minFaderLevel = Number.isFinite(Number(loaded.minFaderLevel))
      ? Math.max(0.05, Math.min(1.0, Number(loaded.minFaderLevel)))
      : DEFAULT_MIN_FADER_LEVEL;
    return loaded;
  }

  saveConfig(patch = {}) {
    const next = { ...this.config };
    if (typeof patch.endpointUrl === 'string' && patch.endpointUrl.trim()) {
      next.endpointUrl = patch.endpointUrl.trim().replace(/\/+$/, '');
    }
    if (typeof patch.mode === 'string' && ['auto', 'on', 'off'].includes(patch.mode.toLowerCase())) {
      next.mode = patch.mode.toLowerCase();
    }
    if (patch.publishDelaySec !== undefined && Number.isFinite(Number(patch.publishDelaySec))) {
      next.publishDelaySec = Math.max(0, Math.min(360, Math.round(Number(patch.publishDelaySec))));
    }
    if (patch.minFaderLevel !== undefined && Number.isFinite(Number(patch.minFaderLevel))) {
      const rawF = Number(patch.minFaderLevel);
      next.minFaderLevel = Math.max(0.05, Math.min(1.0, rawF > 1.5 ? rawF / 100 : rawF));
    }
    if (typeof patch.airtableSyncEnabled === 'boolean') {
      next.airtableSyncEnabled = patch.airtableSyncEnabled;
    }
    if (typeof patch.airtableTracklistTable === 'string' && patch.airtableTracklistTable.trim()) {
      next.airtableTracklistTable = patch.airtableTracklistTable.trim();
    }
    const secretFields = ['pushSecret', 'braveSearchApiKey', 'spotifyClientId', 'spotifyClientSecret', 'beatportToken'];
    for (const field of secretFields) {
      if (typeof patch[field] === 'string') {
        const val = patch[field].trim();
        if (val === '__CLEAR__') next[field] = '';
        else if (val.length > 0) next[field] = val;
      }
    }

    this.config = next;
    try {
      fs.writeFileSync(CONFIG_PATH, JSON.stringify(this.config, null, 2) + '\n', 'utf8');
    } catch (e) {
      console.warn('[Website Live Push] Failed to save config:', e.message);
    }

    // If switched to OFF while active, cancel pending queues & close remote live set cleanly
    if (this.config.mode === 'off') {
      this.clearAllPendingTimers();
      if (this.isPushingLive) {
        this.stopLiveSet().catch(() => {});
      }
    }

    return this.getPublicStatus();
  }

  async refreshSchedule() {
    const remoteUrl = `${this.config.endpointUrl}/events.json?t=${Date.now()}`;
    try {
      const res = await fetch(remoteUrl, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(5000)
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          this.events = data;
          this.eventsLoadedAt = Date.now();
          this.eventsSource = 'remote';
          return this.events;
        }
      }
    } catch (_) {}

    try {
      if (fs.existsSync(LOCAL_WEBSITE_EVENTS_FALLBACK)) {
        const localData = JSON.parse(fs.readFileSync(LOCAL_WEBSITE_EVENTS_FALLBACK, 'utf8'));
        if (Array.isArray(localData) && localData.length > 0) {
          this.events = localData;
          this.eventsLoadedAt = Date.now();
          this.eventsSource = 'local-cache';
          return this.events;
        }
      }
    } catch (_) {}

    return this.events;
  }

  getScheduleSnapshot() {
    return evaluateSchedule(this.events);
  }

  isModePermittedNow() {
    if (this.config.mode === 'off') return false;
    if (this.config.mode === 'on') return true;
    const { liveScheduledShow } = this.getScheduleSnapshot();
    return Boolean(liveScheduledShow && !liveScheduledShow.preRecorded);
  }

  getPublishDelayMs() {
    const sec = Number.isFinite(Number(this.config.publishDelaySec)) ? Number(this.config.publishDelaySec) : 60;
    return Math.max(0, sec * 1000);
  }

  getNextPendingTrackInfo() {
    let soonest = null;
    const now = Date.now();
    for (const entry of this.pendingByDeck.values()) {
      if (!soonest || entry.publishAtMs < soonest.publishAtMs) {
        soonest = entry;
      }
    }
    if (!soonest) return null;
    return {
      deck: soonest.deck,
      artist: soonest.track.artist,
      title: soonest.track.title,
      publishAtIso: new Date(soonest.publishAtMs).toISOString(),
      secondsRemaining: Math.max(0, Math.ceil((soonest.publishAtMs - now) / 1000))
    };
  }

  clearPendingForDeck(deckNum) {
    const existing = this.pendingByDeck.get(deckNum);
    if (existing) {
      clearTimeout(existing.timer);
      this.pendingByDeck.delete(deckNum);
    }
  }

  clearAllPendingTimers() {
    for (const entry of this.pendingByDeck.values()) {
      clearTimeout(entry.timer);
    }
    this.pendingByDeck.clear();
  }

  getMinFaderLevel() {
    const f = Number(this.config.minFaderLevel);
    return Number.isFinite(f) ? Math.max(0.05, Math.min(1.0, f)) : DEFAULT_MIN_FADER_LEVEL;
  }

  isDeckOnAirForPublish(deckState) {
    if (!deckState || !deckState.play) return false;
    const title = String(deckState.title || '').trim();
    if (!title || title === 'No Track Loaded' || title === '—') return false;
    if (deckState.cueActive === true) return false;
    if (deckState.fader !== undefined && deckState.fader !== null) {
      const f = Number(deckState.fader);
      if (Number.isFinite(f)) {
        this.hasObservedHardwareFader = true;
        if (f < this.getMinFaderLevel()) return false;
      }
    } else if (this.hasObservedHardwareFader) {
      // Hardware mixer faders are active: never let a freshly cued deck with unknown fader bypass the >=75% fader gate!
      return false;
    }
    return true;
  }

  getPublicStatus() {
    const { liveScheduledShow, nextScheduledShow } = this.getScheduleSnapshot();
    return {
      ok: true,
      mode: this.config.mode,
      publishDelaySec: this.config.publishDelaySec ?? 120,
      minFaderLevel: this.getMinFaderLevel(),
      endpointUrl: this.config.endpointUrl,
      secretConfigured: Boolean(this.config.pushSecret),
      braveConfigured: Boolean(this.config.braveSearchApiKey),
      spotifyConfigured: Boolean(this.config.spotifyClientId && this.config.spotifyClientSecret),
      beatportConfigured: Boolean(this.config.beatportToken),
      airtable: this.airtableSync.getStatus(),
      isSetActivated: this.isSetActivated,
      shouldPushNow: this.isSetActivated && this.isModePermittedNow(),
      isPushingLive: this.isPushingLive,
      isDemoMode: this.isDemoMode,
      webVisible: this.webVisible,
      archiveVisible: this.archiveVisible,
      activeRemoteSetId: this.activeRemoteSetId,
      activeRemoteSetTitle: this.activeRemoteSetTitle,
      activeRemoteStation: this.activeRemoteStation,
      pushedTrackCount: this.pushedTrackCount,
      pendingTrack: this.getNextPendingTrackInfo(),
      lastPushAt: this.lastPushAt,
      lastPushResult: this.lastPushResult,
      lastPushError: this.lastPushError,
      eventsCount: this.events.length,
      eventsSource: this.eventsSource,
      eventsLoadedAt: this.eventsLoadedAt,
      liveScheduledShow,
      nextScheduledShow
    };
  }

  // ==========================================================================
  // Direct Hardware Bridge Hook (Denon / Pioneer / Traktor / Universal)
  // Handles 60-second on-air play delay + strict ON/AUTO activation gate!
  // ==========================================================================
  handleDeckStateUpdate(deckState = {}) {
    const deck = Number(deckState.deck) || 1;
    const prev = this.latestDeckStates.get(deck) || {};
    const merged = {
      deck,
      artist: deckState.artist !== undefined ? String(deckState.artist || '').trim() : (prev.artist || ''),
      title: deckState.title !== undefined ? String(deckState.title || '').trim() : (prev.title || ''),
      bpm: (Number(deckState.bpm) > 40) ? Number(deckState.bpm) : (prev.bpm || 0),
      key: (deckState.key && deckState.key !== '—') ? String(deckState.key).trim() : (prev.key || ''),
      duration: (Number(deckState.duration) > 0) ? normalizeDurationSeconds(deckState.duration) : (prev.duration || 0),
      artworkUrl: (typeof deckState.artworkUrl === 'string' && deckState.artworkUrl.startsWith('http'))
        ? deckState.artworkUrl
        : (prev.artworkUrl || ''),
      play: deckState.play !== undefined ? Boolean(deckState.play) : Boolean(prev.play),
      fader: deckState.fader !== undefined ? deckState.fader : prev.fader,
      cueActive: deckState.cueActive !== undefined ? Boolean(deckState.cueActive) : Boolean(prev.cueActive)
    };

    // If track changed on this deck, reset stale key/duration/artwork from previous track
    if (deckState.title && prev.title && normalizedTitleKey(deckState.title) !== normalizedTitleKey(prev.title)) {
      merged.artist = deckState.artist !== undefined ? String(deckState.artist || '').trim() : '';
      merged.key = (deckState.key && deckState.key !== '—') ? String(deckState.key).trim() : '';
      merged.duration = Number(deckState.duration) > 0 ? normalizeDurationSeconds(deckState.duration) : 0;
      merged.artworkUrl = (typeof deckState.artworkUrl === 'string' && deckState.artworkUrl.startsWith('http')) ? deckState.artworkUrl : '';
    }

    this.latestDeckStates.set(deck, merged);

    // STRICT ON-AIR MIXING GATE:
    // Cancel any pending countdown whenever deck is stopped, unloaded, cued in headphones,
    // or channel fader is below the on-air threshold (default 75% / 3/4 to full).
    if (!this.isDeckOnAirForPublish(merged)) {
      this.clearPendingForDeck(deck);
      return;
    }

    this.lastOnAirActivityAtMs = Date.now();

    // STRICT GATE: In AUTO mode during an exact LIVE (non-pre-recorded) scheduled show, auto-activate if DJ starts playing
    if (!this.isSetActivated && this.config.mode === 'auto') {
      const { liveScheduledShow } = this.getScheduleSnapshot();
      if (liveScheduledShow && liveScheduledShow.isExactLive && !liveScheduledShow.preRecorded) {
        this.startLiveSet({}).catch(() => {});
      }
    }

    // STRICT GATE: Never queue or push anything unless set is explicitly activated (or Demo mode active)!
    if (this.isDemoMode) {
      // In Demo mode, push playing deck tracks immediately (0s delay) without mirroring to Airtable
      this.queueTrackWithDelay({
        deck,
        artist: merged.artist || 'Live Performance',
        title: merged.title,
        bpm: merged.bpm || null,
        key: merged.key || '',
        duration: merged.duration || 0,
        artworkUrl: merged.artworkUrl || '',
        immediate: true
      });
      return;
    }

    if (!this.isSetActivated || !this.isModePermittedNow()) {
      return;
    }

    this.queueTrackWithDelay({
      deck,
      artist: merged.artist || 'Live Performance',
      title: merged.title,
      bpm: merged.bpm || null,
      key: merged.key || '',
      duration: merged.duration || 0,
      artworkUrl: merged.artworkUrl || ''
    });
  }

  queueTrackWithDelay(trackPayload = {}) {
    if (!this.isDemoMode && (!this.isSetActivated || !this.isModePermittedNow())) {
      return { ok: true, skipped: true, reason: 'not_activated', status: this.getPublicStatus() };
    }

    const cleaned = cleanTrackArtistTitle(trackPayload.artist, trackPayload.title);
    const title = cleaned.title;
    const artist = cleaned.artist;
    const deck = Number(trackPayload.deck) || 1;
    if (!title) return { ok: false, error: 'Missing track title' };

    const sig = trackSignature(artist, title);
    const titleKey = normalizedTitleKey(title);

    // Guard against pre-show timestamps (e.g. a track cued at 14:42 leaking into a 15:00 set)
    if (!trackPayload.immediate && this.sessionStartedAtMs > 0 && trackPayload.timestamp) {
      const tsMs = Date.parse(trackPayload.timestamp);
      if (Number.isFinite(tsMs) && tsMs < this.sessionStartedAtMs - 15000) {
        return { ok: true, skipped: true, reason: 'pre_show_timestamp', status: this.getPublicStatus() };
      }
    }

    // Already published in this active set?
    if (this.publishedSigsInSession.has(sig)) {
      return { ok: true, skipped: true, reason: 'already_published', status: this.getPublicStatus() };
    }

    // If this exact title was already published with a generic artist ("Live Performance")
    // and the real artist just resolved, upgrade the existing row in-place instead of duplicating!
    const priorByTitle = this.publishedByTitleInSession.get(titleKey);
    if (priorByTitle) {
      if (isGenericArtistName(priorByTitle.artist) && !isGenericArtistName(artist) && priorByTitle.trackId) {
        this.publishedSigsInSession.add(sig);
        priorByTitle.artist = artist;
        priorByTitle.sig = sig;
        this.postToWebsite('/api/live/track/update', {
          trackId: priorByTitle.trackId,
          artist,
          title,
          ...(trackPayload.key ? { key: trackPayload.key } : {}),
          ...(Number(trackPayload.bpm) > 40 ? { bpm: Number(trackPayload.bpm) } : {}),
          ...(Number(trackPayload.duration) > 0 ? { durationSec: normalizeDurationSeconds(trackPayload.duration) } : {})
        }).catch(() => {});
      }
      return { ok: true, skipped: true, reason: 'already_published_title', status: this.getPublicStatus() };
    }

    const existing = this.pendingByDeck.get(deck);
    const samePendingTitle = existing && normalizedTitleKey(existing.track.title) === titleKey;
    if (existing && (existing.sig === sig || samePendingTitle)) {
      // Upgrade generic artist ("Live Performance") -> real artist in-place without restarting dwell timer
      if (isGenericArtistName(existing.track.artist) && !isGenericArtistName(artist)) {
        existing.track.artist = artist;
        existing.sig = sig;
      }
      // Merge richer metadata (e.g. waveform key/duration arriving 2s after track load) into pending item
      if (trackPayload.key && !existing.track.key) existing.track.key = trackPayload.key;
      if (Number(trackPayload.duration) > 0 && !existing.track.duration) existing.track.duration = normalizeDurationSeconds(trackPayload.duration);
      if (Number(trackPayload.bpm) > 40 && !existing.track.bpm) existing.track.bpm = Number(trackPayload.bpm);
      if (trackPayload.artworkUrl && !existing.track.artworkUrl) existing.track.artworkUrl = trackPayload.artworkUrl;
      return {
        ok: true,
        queued: true,
        secondsRemaining: Math.max(0, Math.ceil((existing.publishAtMs - Date.now()) / 1000)),
        status: this.getPublicStatus()
      };
    }

    // Cancel any previous pending track on this deck (DJ changed track before dwell elapsed!)
    this.clearPendingForDeck(deck);

    const delayMs = trackPayload.immediate ? 0 : this.getPublishDelayMs();
    const publishAtMs = Date.now() + delayMs;
    const rawTsMs = trackPayload.timestamp ? Date.parse(trackPayload.timestamp) : NaN;
    const safePlayedAtIso = (Number.isFinite(rawTsMs) && (!this.sessionStartedAtMs || rawTsMs >= this.sessionStartedAtMs - 15000))
      ? new Date(rawTsMs).toISOString()
      : new Date().toISOString();

    const queuedTrack = {
      id: trackPayload.id || `trk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      deck,
      artist,
      title,
      key: trackPayload.key || '',
      bpm: trackPayload.bpm || null,
      duration: normalizeDurationSeconds(trackPayload.duration || trackPayload.durationSec || 0),
      artworkUrl: trackPayload.artworkUrl || '',
      timestamp: safePlayedAtIso
    };

    const timer = setTimeout(() => {
      const current = this.pendingByDeck.get(deck);
      if (!current || normalizedTitleKey(current.track.title) !== titleKey) return;
      this.pendingByDeck.delete(deck);

      // Re-verify gate, play state, fader >= 75%, and CUE-off right before publishing!
      if (!this.isSetActivated || !this.isModePermittedNow()) return;
      const liveDeck = this.latestDeckStates.get(deck);
      if (liveDeck && liveDeck.title && normalizedTitleKey(liveDeck.title) === titleKey) {
        if (!this.isDeckOnAirForPublish(liveDeck)) {
          return; // Stopped, cued, or fader dropped below threshold before dwell elapsed
        }
        // Pull any last-second artist/key/duration enrichment that landed during the dwell window
        if (isGenericArtistName(current.track.artist) && !isGenericArtistName(liveDeck.artist)) {
          current.track.artist = liveDeck.artist;
        }
        if (!current.track.key && liveDeck.key) current.track.key = liveDeck.key;
        if (!current.track.duration && liveDeck.duration) current.track.duration = normalizeDurationSeconds(liveDeck.duration);
        if (!current.track.bpm && liveDeck.bpm > 40) current.track.bpm = liveDeck.bpm;
      }

      this.publishTrackNow(current.track).catch((err) => {
        console.warn('[Website Live Push] Delayed track publish error:', err.message);
      });
    }, delayMs);

    if (typeof timer.unref === 'function') timer.unref();

    this.pendingByDeck.set(deck, {
      deck,
      sig,
      track: queuedTrack,
      publishAtMs,
      timer
    });

    console.log(`[Website Live Push] ⏳ Queued Deck ${deck}: "${artist} - ${title}" (publishing in ${Math.round(delayMs / 1000)}s)`);

    return {
      ok: true,
      queued: true,
      publishDelaySec: Math.round(delayMs / 1000),
      status: this.getPublicStatus()
    };
  }

  async postToWebsite(apiPath, payload) {
    if (!this.config.pushSecret) {
      this.lastPushError = 'LIVE_PUSH_SECRET not configured yet (run npm run live:setup).';
      return { ok: false, skipped: true, reason: 'missing_secret', error: this.lastPushError };
    }

    const url = `${this.config.endpointUrl}${apiPath}`;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.config.pushSecret}`
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8000)
      });

      const text = await res.text();
      let data = {};
      try { data = JSON.parse(text); } catch (_) { data = { raw: text }; }

      if (!res.ok) {
        this.lastPushError = data.error || `HTTP ${res.status}`;
        return { ok: false, status: res.status, error: this.lastPushError, data };
      }

      this.lastPushAt = new Date().toISOString();
      this.lastPushError = '';
      return { ok: true, status: res.status, data };
    } catch (err) {
      this.lastPushError = err?.message || 'Network error';
      return { ok: false, error: this.lastPushError };
    }
  }

  async startLiveSet(opts = {}) {
    if (!opts.force && !this.isModePermittedNow()) {
      this.isSetActivated = false;
      return {
        ok: true,
        skipped: true,
        reason: this.config.mode === 'off' ? 'mode_off' : 'outside_scheduled_window',
        status: this.getPublicStatus()
      };
    }

    this.isSetActivated = true;
    this.sessionStartedAtMs = this.sessionStartedAtMs || Date.now();

    const { liveScheduledShow } = this.getScheduleSnapshot();
    const london = getLondonTimeInfo();

    const title = opts.title || liveScheduledShow?.title || `jkmclaren Live Session (${london.dateStr})`;
    const station = opts.station || liveScheduledShow?.station || 'Live Studio Booth';
    const scheduledEventId = opts.scheduledEventId || liveScheduledShow?.id || '';
    const expectedEndAt = opts.expectedEndAt || liveScheduledShow?.expectedEndAtIso || null;

    const res = await this.postToWebsite('/api/live/start', {
      setId: this.activeRemoteSetId || opts.setId || '',
      title,
      station,
      scheduledEventId,
      showDate: london.dateStr,
      expectedEndAt,
      source: 'dj-vfx-studio'
    });

    if (res.ok && res.data?.set) {
      this.activeRemoteSetId = res.data.set.id;
      this.activeRemoteSetTitle = res.data.set.title;
      this.activeRemoteStation = res.data.set.station;
      this.activeRemoteShowDate = res.data.set.showDate || london.dateStr;
      this.isPushingLive = true;
      if (!res.data.resumed) {
        this.pushedTrackCount = 0;
        this.publishedSigsInSession.clear();
        this.publishedByTitleInSession.clear();
      }
      this.lastPushResult = `LIVE: ${title}`;

      // If a hardware deck is ALREADY actively playing on-air (>= 75% fader), start its dwell timer immediately!
      for (const deckState of this.latestDeckStates.values()) {
        if (this.isDeckOnAirForPublish(deckState)) {
          this.queueTrackWithDelay({
            deck: deckState.deck,
            artist: deckState.artist || 'Live Performance',
            title: deckState.title,
            bpm: deckState.bpm || null,
            key: deckState.key || '',
            duration: deckState.duration || 0,
            artworkUrl: deckState.artworkUrl || ''
          });
        }
      }
    }

    return { ...res, status: this.getPublicStatus() };
  }

  async publishTrackNow(trackPayload = {}) {
    if (!this.isDemoMode && (!this.isSetActivated || !this.isModePermittedNow())) {
      return { ok: true, skipped: true, reason: 'not_activated', status: this.getPublicStatus() };
    }

    const cleaned = cleanTrackArtistTitle(trackPayload.artist, trackPayload.title);
    const title = cleaned.title;
    const artist = cleaned.artist;
    if (!title) return { ok: false, error: 'Missing track title' };

    if (!this.isPushingLive) {
      await this.startLiveSet({});
    }

    let links = trackPayload.links || null;
    let artworkUrl = typeof trackPayload.artworkUrl === 'string' && trackPayload.artworkUrl.startsWith('http')
      ? trackPayload.artworkUrl
      : '';
    let durationSec = normalizeDurationSeconds(trackPayload.durationSec || trackPayload.duration || 0);

    try {
      const resolved = await resolveTrackStoreLinks(artist, title, {
        braveSearchApiKey: this.config.braveSearchApiKey,
        beatportToken: this.config.beatportToken,
        spotifyClientId: this.config.spotifyClientId,
        spotifyClientSecret: this.config.spotifyClientSecret
      });
      if (!links) links = resolved.links;
      if (!artworkUrl && resolved.artworkUrl) artworkUrl = resolved.artworkUrl;
      if (!durationSec && resolved.durationSec) durationSec = resolved.durationSec;
    } catch (_) {}

    if (!artworkUrl) {
      try {
        const artRes = await searchAlbumArt(title, artist);
        if (artRes?.success && artRes.coverart && artRes.coverart.startsWith('http')) {
          artworkUrl = artRes.coverart;
        }
      } catch (_) {}
    }

    const { liveScheduledShow } = this.getScheduleSnapshot();
    const london = getLondonTimeInfo();
    const setDurationSec = Number(trackPayload.setDurationSec) > 0
      ? Number(trackPayload.setDurationSec)
      : (this.sessionStartedAtMs ? Math.round((Date.now() - this.sessionStartedAtMs) / 1000) : 0);

    const body = {
      setId: this.activeRemoteSetId || '',
      setTitle: this.activeRemoteSetTitle || liveScheduledShow?.title || `jkmclaren Live Session (${london.dateStr})`,
      station: this.activeRemoteStation || liveScheduledShow?.station || 'Live Studio Booth',
      scheduledEventId: liveScheduledShow?.id || '',
      showDate: this.activeRemoteShowDate || london.dateStr,
      expectedEndAt: liveScheduledShow?.expectedEndAtIso || null,
      trackId: trackPayload.id || '',
      artist,
      title,
      key: trackPayload.key || '',
      bpm: trackPayload.bpm,
      durationSec,
      artworkUrl,
      deck: trackPayload.deck || 1,
      playedAt: trackPayload.timestamp || new Date().toISOString(),
      setDurationSec,
      links: links || { traxsource: '', beatport: '', juno: '', bandcamp: '', spotify: '', appleMusic: '', deezer: '' }
    };

    const res = await this.postToWebsite('/api/live/track', body);
    if (res.ok) {
      this.isPushingLive = true;
      const publishedSig = trackSignature(artist, title);
      this.publishedSigsInSession.add(publishedSig);
      this.publishedByTitleInSession.set(normalizedTitleKey(title), {
        trackId: res.data?.track?.id || body.trackId || '',
        artist,
        sig: publishedSig
      });
      if (res.data?.setId) this.activeRemoteSetId = res.data.setId;
      if (typeof res.data?.trackCount === 'number') this.pushedTrackCount = res.data.trackCount;
      else this.pushedTrackCount++;
      this.lastPushResult = `Live: ${artist} - ${title}`;
      console.log(`[Website Live Push] ✅ Published to jkmclaren.com: "${artist} - ${title}"`);

      // Mirror cleanly to Airtable "Tracklists" table in the background (skip during Demo mode!)
      if (!this.isDemoMode && res.data?.track) {
        this.airtableSync.upsertTrack(
          {
            id: this.activeRemoteSetId,
            title: body.setTitle,
            station: body.station,
            showDate: body.showDate
          },
          res.data.track
        ).catch(() => {});
      }
    }

    return { ...res, enriched: { artworkUrl, durationSec, links: body.links }, status: this.getPublicStatus() };
  }

  async sendHeartbeat(setDurationSec = 0) {
    if (!this.isSetActivated || !this.isPushingLive) return { ok: true, skipped: true };
    return this.postToWebsite('/api/live/heartbeat', { setDurationSec });
  }

  async setDemoMode(enabled) {
    const turnOn = Boolean(enabled);
    if (!turnOn) {
      this.isDemoMode = false;
      this.isSetActivated = false;
      this.isPushingLive = false;
      this.clearAllPendingTimers();
      this.publishedSigsInSession.clear();
      this.publishedByTitleInSession.clear();
      this.activeRemoteSetId = '';
      this.activeRemoteSetTitle = '';
      this.activeRemoteStation = '';
      this.pushedTrackCount = 0;
      const res = await this.postToWebsite('/api/live/clear', { scope: 'live' });
      this.lastPushResult = 'Demo OFF — live tracklist cleared to standby';
      return { ...res, demo: false, status: this.getPublicStatus() };
    }

    // Set Demo flags IMMEDIATELY before any async calls so polling never flips it back to false!
    this.clearAllPendingTimers();
    this.isDemoMode = true;
    this.isSetActivated = true;
    this.webVisible = true;
    this.activeRemoteSetId = '';
    this.pushedTrackCount = 0;
    this.publishedSigsInSession.clear();
    this.publishedByTitleInSession.clear();

    // Wipe ANY previous live playlist/tracks so Demo starts 100% clean
    await this.postToWebsite('/api/live/clear', { scope: 'live' });
    await this.postToWebsite('/api/live/visibility', { visible: true });

    const london = getLondonTimeInfo();
    const startRes = await this.postToWebsite('/api/live/start', {
      setId: `demo_${Date.now()}`,
      title: 'DEMO — Live Booth Preview',
      station: 'jkmclaren DEMO',
      showDate: london.dateStr,
      source: 'dj-vfx-studio-demo'
    });

    if (startRes.ok && startRes.data?.set) {
      this.activeRemoteSetId = startRes.data.set.id;
      this.activeRemoteSetTitle = startRes.data.set.title;
      this.activeRemoteStation = startRes.data.set.station;
      this.activeRemoteShowDate = london.dateStr;
      this.isPushingLive = true;
      this.pushedTrackCount = 0;

      // Gather real live hardware decks (from StageLinQ bridge live deckStatuses + latestDeckStates)
      const deckMap = new Map();
      if (this.getLiveDecksFn) {
        try {
          for (const d of this.getLiveDecksFn() || []) {
            if (d && d.deck && d.title) deckMap.set(Number(d.deck), { ...d });
          }
        } catch (_) {}
      }
      for (const [k, d] of this.latestDeckStates.entries()) {
        if (d && d.title) {
          deckMap.set(k, { ...(deckMap.get(k) || {}), ...d });
        }
      }

      // Push playing decks first, then any loaded deck (ONLY real deck tracks — zero fake tracks!)
      const realDecks = Array.from(deckMap.values())
        .filter((d) => d.title && d.title !== 'No Track Loaded' && d.title !== '—')
        .sort((a, b) => Number(Boolean(b.play)) - Number(Boolean(a.play)));

      // Push real decks in background so Demo button responds instantaneously!
      (async () => {
        for (const d of realDecks) {
          if (!this.isDemoMode) break;
          await this.publishTrackNow({
            deck: d.deck,
            artist: d.artist || 'Live Performance',
            title: d.title,
            bpm: d.bpm || 0,
            key: d.key || '',
            duration: d.duration || 0,
            artworkUrl: d.artworkUrl || ''
          });
        }
      })().catch(() => {});

      this.lastPushResult = realDecks.length > 0
        ? `🧪 Demo ON — pushing ${realDecks.length} live deck track(s)`
        : '🧪 Demo ON — waiting for deck track';
    } else {
      this.isDemoMode = false;
      this.isSetActivated = false;
    }

    return { ...startRes, demo: this.isDemoMode, status: this.getPublicStatus() };
  }

  async stopLiveSet(durationSec = 0) {
    if (this.isDemoMode) {
      return this.setDemoMode(false);
    }
    this.isSetActivated = false;
    this.clearAllPendingTimers();

    if (!this.isPushingLive && !this.activeRemoteSetId) {
      this.sessionStartedAtMs = 0;
      this.publishedSigsInSession.clear();
      return { ok: true, skipped: true, status: this.getPublicStatus() };
    }

    const finalDur = durationSec || (this.sessionStartedAtMs ? Math.round((Date.now() - this.sessionStartedAtMs) / 1000) : 0);
    const res = await this.postToWebsite('/api/live/stop', { durationSec: finalDur });
    this.isPushingLive = false;
    this.sessionStartedAtMs = 0;
    this.activeRemoteSetId = '';
    this.activeRemoteSetTitle = '';
    this.activeRemoteStation = '';
    this.activeRemoteShowDate = '';
    this.pushedTrackCount = 0;
    this.publishedSigsInSession.clear();
    this.publishedByTitleInSession.clear();
    if (res.ok) {
      this.lastPushResult = 'Set finished & moved to Set Tracklists Archive';
    }
    return { ...res, status: this.getPublicStatus() };
  }

  async testConnection() {
    // STRICTLY READ-ONLY: never creates or persists any set/track!
    const url = `${this.config.endpointUrl}/api/live/health`;
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
      const data = await res.json();
      return {
        ok: res.ok && Boolean(data.ok),
        endpointUrl: this.config.endpointUrl,
        health: data,
        localSecretSet: Boolean(this.config.pushSecret),
        airtable: this.airtableSync.getStatus()
      };
    } catch (err) {
      return {
        ok: false,
        endpointUrl: this.config.endpointUrl,
        error: err?.message || 'Unable to reach website health endpoint'
      };
    }
  }

  async fetchWebsiteSets() {
    try {
      const [nowRes, setsRes] = await Promise.all([
        fetch(`${this.config.endpointUrl}/api/live/now?fresh=1&t=${Date.now()}`, { signal: AbortSignal.timeout(6000) }),
        fetch(`${this.config.endpointUrl}/api/live/sets?limit=30&includeLive=1&fresh=1&t=${Date.now()}`, { signal: AbortSignal.timeout(6000) })
      ]);
      const nowData = nowRes.ok ? await nowRes.json() : { live: false, activeSet: null, tracks: [] };
      const setsData = setsRes.ok ? await setsRes.json() : { sets: [] };
      return {
        ok: true,
        live: Boolean(nowData.live),
        activeSet: nowData.activeSet || null,
        activeTracks: nowData.tracks || [],
        sets: setsData.sets || []
      };
    } catch (err) {
      return { ok: false, error: err?.message || 'Failed to load website tracklists', sets: [] };
    }
  }

  async syncManualEditsFromAirtable() {
    const rows = await this.airtableSync.fetchAllTracks();
    let updated = 0;
    let failed = 0;
    for (const row of rows) {
      const res = await this.postToWebsite('/api/live/track/update', {
        trackId: row.id,
        artist: row.artist,
        title: row.title,
        key: row.key,
        bpm: row.bpm,
        durationSec: row.durationSec,
        artworkUrl: row.artworkUrl,
        links: row.links
      });
      if (res.ok) updated++;
      else failed++;
    }
    return { ok: true, totalRows: rows.length, updated, failed };
  }

  // ==========================================================================
  // HTTP Route Handler mounted by server/stagelinq-bridge.js & vite.config.js
  // ==========================================================================
  readJsonBody(req) {
    return new Promise((resolve) => {
      let body = '';
      req.on('data', (chunk) => { body += chunk; });
      req.on('end', () => {
        try { resolve(body ? JSON.parse(body) : {}); }
        catch (_) { resolve({}); }
      });
    });
  }

  sendJson(res, statusCode, data) {
    res.writeHead(statusCode, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    res.end(JSON.stringify(data));
  }

  async handleHttpRequest(req, res, reqUrl) {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
      });
      res.end();
      return true;
    }

    const p = reqUrl.pathname.replace(/\/+$/, '');

    if (req.method === 'GET' && p === '/api/website-live/status') {
      if (Date.now() - this.eventsLoadedAt > SCHEDULE_REFRESH_MS) {
        this.refreshSchedule().catch(() => {});
      }
      this.sendJson(res, 200, this.getPublicStatus());
      return true;
    }

    if (req.method === 'GET' && p === '/api/website-live/asset') {
      const rel = String(reqUrl.searchParams.get('path') || '').trim();
      if (!/^\/images\/(flyers|logos)\/[A-Za-z0-9._-]+$/.test(rel)) {
        res.writeHead(400, { 'Content-Type': 'text/plain', 'Access-Control-Allow-Origin': '*' });
        res.end('Invalid asset path');
        return true;
      }
      const websitePublicDir = path.resolve(__dirname, '../../jkmclaren-dj-website/public');
      const fullPath = path.resolve(websitePublicDir, rel.replace(/^\/+/, ''));
      if (!fullPath.startsWith(websitePublicDir + path.sep) || !fs.existsSync(fullPath)) {
        res.writeHead(404, { 'Content-Type': 'text/plain', 'Access-Control-Allow-Origin': '*' });
        res.end('Asset not found');
        return true;
      }
      const ext = path.extname(fullPath).toLowerCase();
      const mimeMap = {
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.webp': 'image/webp',
        '.gif': 'image/gif',
        '.svg': 'image/svg+xml'
      };
      try {
        const buf = fs.readFileSync(fullPath);
        res.writeHead(200, {
          'Content-Type': mimeMap[ext] || 'application/octet-stream',
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'public, max-age=300'
        });
        res.end(buf);
      } catch (_) {
        res.writeHead(500, { 'Content-Type': 'text/plain', 'Access-Control-Allow-Origin': '*' });
        res.end('Asset read error');
      }
      return true;
    }

    if (req.method === 'GET' && p === '/api/website-live/sets') {
      const result = await this.fetchWebsiteSets();
      this.sendJson(res, 200, result);
      return true;
    }

    if (req.method === 'GET' && p === '/api/website-live/resolve-links') {
      const artist = reqUrl.searchParams.get('artist') || '';
      const title = reqUrl.searchParams.get('title') || '';
      const result = await resolveTrackStoreLinks(artist, title, {
        braveSearchApiKey: this.config.braveSearchApiKey,
        beatportToken: this.config.beatportToken,
        spotifyClientId: this.config.spotifyClientId,
        spotifyClientSecret: this.config.spotifyClientSecret
      });
      this.sendJson(res, 200, { ok: true, ...result });
      return true;
    }

    if (req.method === 'POST' && p === '/api/website-live/config') {
      const body = await this.readJsonBody(req);
      const status = this.saveConfig(body);
      this.sendJson(res, 200, status);
      return true;
    }

    if (req.method === 'POST' && p === '/api/website-live/refresh-schedule') {
      await this.refreshSchedule();
      this.sendJson(res, 200, this.getPublicStatus());
      return true;
    }

    if (req.method === 'POST' && p === '/api/website-live/test') {
      const result = await this.testConnection();
      this.sendJson(res, 200, result);
      return true;
    }

    if (req.method === 'POST' && p === '/api/website-live/start') {
      const body = await this.readJsonBody(req);
      const result = await this.startLiveSet(body);
      this.sendJson(res, 200, result);
      return true;
    }

    if (req.method === 'POST' && p === '/api/website-live/track') {
      const body = await this.readJsonBody(req);
      // When hardware bridge decks are live, enforce the exact same >=75% fader + on-air gate
      // so browser SessionTracker events never push cued/off-air or pre-show tracks!
      if (!body.force && !this.isDemoMode && this.latestDeckStates.size > 0) {
        const deckNum = Number(body.deck) || 1;
        const hwDeck = this.latestDeckStates.get(deckNum);
        const reqTitleKey = normalizedTitleKey(cleanTrackArtistTitle(body.artist, body.title).title);
        if (!hwDeck || !this.isDeckOnAirForPublish(hwDeck) || normalizedTitleKey(hwDeck.title) !== reqTitleKey) {
          this.sendJson(res, 200, { ok: true, skipped: true, reason: 'hardware_deck_not_on_air', status: this.getPublicStatus() });
          return true;
        }
      }
      const result = this.queueTrackWithDelay(body);
      this.sendJson(res, 200, result);
      return true;
    }

    if (req.method === 'POST' && p === '/api/website-live/heartbeat') {
      const body = await this.readJsonBody(req);
      const result = await this.sendHeartbeat(body.setDurationSec || 0);
      this.sendJson(res, 200, result);
      return true;
    }

    if (req.method === 'POST' && p === '/api/website-live/stop') {
      const body = await this.readJsonBody(req);
      const result = await this.stopLiveSet(body.durationSec || body.setDurationSec || 0);
      this.sendJson(res, 200, result);
      return true;
    }

    // Edit & Delete proxy endpoints (used by BOTH Mac Launcher & VFX Web Console)
    if (req.method === 'POST' && p === '/api/website-live/track/update') {
      const body = await this.readJsonBody(req);
      const resData = await this.postToWebsite('/api/live/track/update', body);
      if (resData.ok && resData.data?.track) {
        this.airtableSync.upsertTrack(
          {
            id: resData.data.track.setId,
            title: body.setTitle || '',
            station: body.station || '',
            showDate: body.showDate || ''
          },
          resData.data.track
        ).catch(() => {});
      }
      this.sendJson(res, resData.ok ? 200 : 400, resData);
      return true;
    }

    if (req.method === 'POST' && p === '/api/website-live/track/delete') {
      const body = await this.readJsonBody(req);
      const resData = await this.postToWebsite('/api/live/track/delete', body);
      if (resData.ok) {
        // Clear session dedup cache if the deleted track belonged to the active set
        // so replaying that track later in the set will never be silently skipped.
        if (body.artist || body.title) {
          const cleaned = cleanTrackArtistTitle(body.artist, body.title);
          this.publishedSigsInSession.delete(trackSignature(cleaned.artist, cleaned.title));
          this.publishedSigsInSession.delete(trackSignature(body.artist, body.title));
          this.publishedByTitleInSession.delete(normalizedTitleKey(cleaned.title));
          this.publishedByTitleInSession.delete(normalizedTitleKey(body.title));
        } else {
          this.publishedSigsInSession.clear();
          this.publishedByTitleInSession.clear();
        }
        this.airtableSync.deleteTrack(body.trackId || body.id).catch(() => {});
      }
      this.sendJson(res, resData.ok ? 200 : 400, resData);
      return true;
    }

    if (req.method === 'POST' && p === '/api/website-live/set/update') {
      const body = await this.readJsonBody(req);
      const resData = await this.postToWebsite('/api/live/set/update', body);
      this.sendJson(res, resData.ok ? 200 : 400, resData);
      return true;
    }

    if (req.method === 'POST' && p === '/api/website-live/set/delete') {
      const body = await this.readJsonBody(req);
      const setId = body.setId || body.id;
      const resData = await this.postToWebsite('/api/live/set/delete', { setId });
      if (resData.ok) {
        if (this.activeRemoteSetId === setId) {
          this.isSetActivated = false;
          this.isPushingLive = false;
          this.activeRemoteSetId = '';
          this.pushedTrackCount = 0;
          this.clearAllPendingTimers();
        }
        this.airtableSync.deleteSet(setId).catch(() => {});
      }
      this.sendJson(res, resData.ok ? 200 : 400, resData);
      return true;
    }

    if (req.method === 'POST' && p === '/api/website-live/demo') {
      const body = await this.readJsonBody(req);
      const result = await this.setDemoMode(Boolean(body.enabled));
      this.sendJson(res, result.ok ? 200 : 400, result);
      return true;
    }

    if (req.method === 'POST' && p === '/api/website-live/visibility') {
      const body = await this.readJsonBody(req);
      const payload = {};
      if (body.visible !== undefined) payload.visible = body.visible !== false;
      if (body.archiveVisible !== undefined) payload.archiveVisible = body.archiveVisible !== false;
      const resData = await this.postToWebsite('/api/live/visibility', payload);
      if (resData.ok) {
        if (payload.visible !== undefined) this.webVisible = payload.visible;
        if (payload.archiveVisible !== undefined) this.archiveVisible = payload.archiveVisible;
      }
      this.sendJson(res, resData.ok ? 200 : 400, { ...resData, status: this.getPublicStatus() });
      return true;
    }

    if (req.method === 'POST' && p === '/api/website-live/clear') {
      const body = await this.readJsonBody(req);
      const scope = ['live', 'archived', 'all'].includes(body.scope) ? body.scope : 'live';
      if (scope !== 'archived') {
        this.clearAllPendingTimers();
      }
      const resData = await this.postToWebsite('/api/live/clear', { scope });
      if (resData.ok) {
        const clearedIds = [...(resData.data?.clearedSetIds || [])];
        if (scope !== 'archived') {
          this.isSetActivated = false;
          this.isPushingLive = false;
          this.isDemoMode = false;
          this.sessionStartedAtMs = 0;
          if (this.activeRemoteSetId) clearedIds.push(this.activeRemoteSetId);
          this.activeRemoteSetId = '';
          this.activeRemoteSetTitle = '';
          this.activeRemoteStation = '';
          this.activeRemoteShowDate = '';
          this.pushedTrackCount = 0;
          this.publishedSigsInSession.clear();
        }
        this.lastPushResult = `Cleared ${scope} tracklist(s) from website`;
        for (const id of new Set(clearedIds)) {
          this.airtableSync.deleteSet(id).catch(() => {});
        }
      }
      this.sendJson(res, resData.ok ? 200 : 400, { ...resData, status: this.getPublicStatus() });
      return true;
    }

    if (req.method === 'POST' && p === '/api/website-live/sync-airtable') {
      try {
        const result = await this.syncManualEditsFromAirtable();
        this.sendJson(res, 200, result);
      } catch (err) {
        this.sendJson(res, 400, { ok: false, error: err?.message || 'Airtable sync failed' });
      }
      return true;
    }

    return false;
  }
}
