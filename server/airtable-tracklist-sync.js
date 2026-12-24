// ============================================================================
// DJ VFX STUDIO — AIRTABLE TRACKLISTS TWO-WAY MIRROR (server/airtable-tracklist-sync.js)
//
// Mirrors published & edited live tracks into an Airtable table ("Tracklists")
// inside your existing jkmclaren Airtable Base so you can review/edit track
// metadata and store links manually anytime, and pull manual edits back to D1.
// ============================================================================

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const WEBSITE_ENV_PATH = path.resolve(__dirname, '..', '..', 'jkmclaren-dj-website', '.env');
const DEFAULT_TABLE_NAME = 'Tracklists';

function parseEnvFile(filePath) {
  const out = {};
  try {
    if (!fs.existsSync(filePath)) return out;
    const raw = fs.readFileSync(filePath, 'utf8');
    for (const line of raw.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const idx = trimmed.indexOf('=');
      if (idx === -1) continue;
      const k = trimmed.slice(0, idx).trim();
      let v = trimmed.slice(idx + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1);
      }
      out[k] = v;
    }
  } catch (_) {}
  return out;
}

function formatSecondsToMmSs(sec) {
  const s = Math.round(Number(sec) || 0);
  if (s <= 0) return '';
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function parseMmSsToSeconds(val) {
  if (typeof val === 'number' && Number.isFinite(val)) return Math.max(0, Math.round(val));
  const s = String(val || '').trim();
  if (!s) return 0;
  if (s.includes(':')) {
    const [m, sec] = s.split(':').map(Number);
    return Math.max(0, (m || 0) * 60 + (sec || 0));
  }
  return Math.max(0, Math.round(Number(s) || 0));
}

export class AirtableTracklistSync {
  constructor(getConfigFn = () => ({})) {
    this.getConfig = getConfigFn;
    this.lastNotice = '';
    this.missingTableWarned = false;
  }

  getCredentials() {
    const cfg = this.getConfig() || {};
    const envMap = parseEnvFile(WEBSITE_ENV_PATH);
    const pat = (cfg.airtablePat || process.env.AIRTABLE_PAT || envMap.AIRTABLE_PAT || '').trim();
    const baseId = (cfg.airtableBaseId || process.env.AIRTABLE_BASE_ID || envMap.AIRTABLE_BASE_ID || '').trim();
    const tableName = (cfg.airtableTracklistTable || DEFAULT_TABLE_NAME).trim() || DEFAULT_TABLE_NAME;
    const enabled = cfg.airtableSyncEnabled !== false;
    return { pat, baseId, tableName, enabled, configured: Boolean(pat && baseId) };
  }

  getStatus() {
    const creds = this.getCredentials();
    return {
      enabled: creds.enabled,
      configured: creds.configured,
      baseId: creds.baseId ? `${creds.baseId.slice(0, 6)}…` : '',
      tableName: creds.tableName,
      lastNotice: this.lastNotice
    };
  }

  tableUrl(creds, suffix = '') {
    return `https://api.airtable.com/v0/${encodeURIComponent(creds.baseId)}/${encodeURIComponent(creds.tableName)}${suffix}`;
  }

  async airtableFetch(url, creds, options = {}) {
    const res = await fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${creds.pat}`,
        'Content-Type': 'application/json',
        ...(options.headers || {})
      },
      signal: AbortSignal.timeout(7000)
    });
    const text = await res.text();
    let json = {};
    try { json = text ? JSON.parse(text) : {}; } catch (_) { json = { raw: text }; }
    if (!res.ok) {
      const msg = json?.error?.message || json?.error?.type || `HTTP ${res.status}`;
      if (res.status === 404 || res.status === 403) {
        if (!this.missingTableWarned) {
          this.missingTableWarned = true;
          this.lastNotice = `Airtable table "${creds.tableName}" not found or inaccessible (${msg}). Create a "${creds.tableName}" table in your Airtable Base to enable automatic spreadsheet mirroring.`;
          console.warn(`[Airtable Tracklists] ${this.lastNotice}`);
        }
      }
      throw new Error(msg);
    }
    this.missingTableWarned = false;
    return json;
  }

  async findRecordByTrackId(trackId, creds) {
    const formula = encodeURIComponent(`{Track ID}="${String(trackId).replace(/"/g, '\\"')}"`);
    const data = await this.airtableFetch(this.tableUrl(creds, `?maxRecords=1&filterByFormula=${formula}`), creds);
    return data.records?.[0] || null;
  }

  buildFields(setMeta = {}, track = {}) {
    const links = track.links || {};
    const fields = {
      'Track ID': String(track.id || ''),
      'Set ID': String(track.setId || setMeta.id || ''),
      'Set Title': String(setMeta.title || ''),
      'Station': String(setMeta.station || ''),
      'Show Date': String(setMeta.showDate || ''),
      'Position': Number(track.position) || 1,
      'Artist': String(track.artist || ''),
      'Title': String(track.title || ''),
      'Key': String(track.key || ''),
      'Length': formatSecondsToMmSs(track.durationSec),
      'Artwork URL': String(track.artworkUrl || ''),
      'Traxsource': String(links.traxsource || ''),
      'Beatport': String(links.beatport || ''),
      'Spotify': String(links.spotify || ''),
      'Apple Music': String(links.appleMusic || ''),
      'Played At': String(track.playedAt || new Date().toISOString())
    };
    if (track.bpm !== null && track.bpm !== undefined && Number.isFinite(Number(track.bpm))) {
      fields['BPM'] = Number(Number(track.bpm).toFixed(1));
    }
    return fields;
  }

  async upsertTrack(setMeta, track) {
    const creds = this.getCredentials();
    if (!creds.enabled || !creds.configured || !track?.id) {
      return { ok: false, skipped: true };
    }
    try {
      const existing = await this.findRecordByTrackId(track.id, creds);
      const fields = this.buildFields(setMeta, track);
      if (existing) {
        await this.airtableFetch(this.tableUrl(creds, `/${existing.id}`), creds, {
          method: 'PATCH',
          body: JSON.stringify({ fields, typecast: true })
        });
      } else {
        await this.airtableFetch(this.tableUrl(creds), creds, {
          method: 'POST',
          body: JSON.stringify({ fields, typecast: true })
        });
      }
      this.lastNotice = `Mirrored "${track.artist} - ${track.title}" to Airtable (${creds.tableName})`;
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  async deleteTrack(trackId) {
    const creds = this.getCredentials();
    if (!creds.enabled || !creds.configured || !trackId) return { ok: false, skipped: true };
    try {
      const existing = await this.findRecordByTrackId(trackId, creds);
      if (existing) {
        await this.airtableFetch(this.tableUrl(creds, `/${existing.id}`), creds, { method: 'DELETE' });
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  async deleteSet(setId) {
    const creds = this.getCredentials();
    if (!creds.enabled || !creds.configured || !setId) return { ok: false, skipped: true };
    try {
      const formula = encodeURIComponent(`{Set ID}="${String(setId).replace(/"/g, '\\"')}"`);
      const data = await this.airtableFetch(this.tableUrl(creds, `?filterByFormula=${formula}`), creds);
      const ids = (data.records || []).map((r) => r.id);
      for (let i = 0; i < ids.length; i += 10) {
        const batch = ids.slice(i, i + 10);
        const q = batch.map((id) => `records[]=${encodeURIComponent(id)}`).join('&');
        await this.airtableFetch(this.tableUrl(creds, `?${q}`), creds, { method: 'DELETE' });
      }
      return { ok: true, deletedCount: ids.length };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  async fetchAllTracks() {
    const creds = this.getCredentials();
    if (!creds.configured) {
      throw new Error('Airtable credentials (AIRTABLE_PAT / AIRTABLE_BASE_ID) not configured.');
    }
    const records = [];
    let offset = '';
    do {
      const suffix = offset ? `?pageSize=100&offset=${encodeURIComponent(offset)}` : '?pageSize=100';
      const data = await this.airtableFetch(this.tableUrl(creds, suffix), creds);
      for (const rec of data.records || []) {
        const f = rec.fields || {};
        if (!f['Track ID']) continue;
        records.push({
          airtableRecordId: rec.id,
          id: String(f['Track ID']).trim(),
          setId: String(f['Set ID'] || '').trim(),
          setTitle: String(f['Set Title'] || '').trim(),
          station: String(f['Station'] || '').trim(),
          showDate: String(f['Show Date'] || '').trim(),
          artist: String(f['Artist'] || '').trim(),
          title: String(f['Title'] || '').trim(),
          key: String(f['Key'] || '').trim(),
          bpm: f['BPM'] !== undefined && f['BPM'] !== '' ? Number(f['BPM']) : '',
          durationSec: parseMmSsToSeconds(f['Length']),
          artworkUrl: String(f['Artwork URL'] || '').trim(),
          links: {
            traxsource: String(f['Traxsource'] || '').trim(),
            beatport: String(f['Beatport'] || '').trim(),
            spotify: String(f['Spotify'] || '').trim(),
            appleMusic: String(f['Apple Music'] || '').trim()
          }
        });
      }
      offset = data.offset || '';
    } while (offset);

    this.lastNotice = `Pulled ${records.length} track row(s) from Airtable "${creds.tableName}"`;
    return records;
  }
}
