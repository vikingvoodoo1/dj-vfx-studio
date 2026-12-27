#!/usr/bin/env node
// ============================================================================
// Backfill Traxsource / Beatport / Juno / Bandcamp / Spotify / Apple / Deezer
// links for archived sets on jkmclaren.com using server/website-push-config.json
// Usage: node scripts/backfill-track-links.mjs
// ============================================================================

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveTrackStoreLinks } from '../server/track-links-service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cfgPath = path.join(__dirname, '..', 'server', 'website-push-config.json');
const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));

const endpoint = (cfg.websiteEndpoint || 'https://jkmclaren.com').replace(/\/+$/, '');
const secret = (cfg.pushSecret || '').trim();

if (!secret) {
  console.error('❌ Missing pushSecret in server/website-push-config.json');
  process.exit(1);
}

async function main() {
  const idxRes = await fetch(`${endpoint}/api/live/sets?tracks=0&limit=50&fresh=1`);
  const idxData = await idxRes.json();
  const sets = idxData.sets || [];
  console.log(`Found ${sets.length} archived set(s) on ${endpoint}\n`);

  const totals = { tracks: 0, updated: 0, traxsource: 0, beatport: 0, juno: 0, bandcamp: 0, spotify: 0, appleMusic: 0, deezer: 0, none: 0 };

  for (const s of sets) {
    const detRes = await fetch(`${endpoint}/api/live/sets/${encodeURIComponent(s.id)}?fresh=1`);
    const detData = await detRes.json();
    const tracks = detData?.set?.tracks || [];
    console.log(`📀 ${s.title} (${s.showDate || ''} • ${tracks.length} tracks)`);

    for (const trk of tracks) {
      totals.tracks++;
      const resolved = await resolveTrackStoreLinks(trk.artist, trk.title, {
        braveSearchApiKey: cfg.braveSearchApiKey,
        beatportToken: cfg.beatportToken,
        spotifyClientId: cfg.spotifyClientId,
        spotifyClientSecret: cfg.spotifyClientSecret
      });

      // Preserve existing Apple Music/Spotify links only as secondary fallback if no DJ store found
      const mergedLinks = {
        traxsource: resolved.links.traxsource || trk.links?.traxsource || '',
        beatport: resolved.links.beatport || trk.links?.beatport || '',
        juno: resolved.links.juno || trk.links?.juno || '',
        bandcamp: resolved.links.bandcamp || trk.links?.bandcamp || '',
        spotify: resolved.links.spotify || trk.links?.spotify || '',
        appleMusic: resolved.links.appleMusic || trk.links?.appleMusic || '',
        deezer: resolved.links.deezer || trk.links?.deezer || ''
      };

      const foundNames = Object.entries(mergedLinks).filter(([, v]) => Boolean(v)).map(([k]) => k);
      for (const name of foundNames) totals[name] = (totals[name] || 0) + 1;
      if (foundNames.length === 0) totals.none++;

      const changed = Object.keys(mergedLinks).some((k) => (mergedLinks[k] || '') !== (trk.links?.[k] || ''));
      if (changed) {
        const upRes = await fetch(`${endpoint}/api/live/track/update`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${secret}`
          },
          body: JSON.stringify({
            id: trk.id,
            links: mergedLinks,
            artworkUrl: trk.artworkUrl || resolved.artworkUrl || ''
          })
        });
        if (upRes.ok) {
          totals.updated++;
        } else {
          console.error(`  ⚠️ Failed updating ${trk.id}: HTTP ${upRes.status}`);
        }
      }

      const tag = foundNames.length > 0 ? foundNames.join(', ') : '—';
      console.log(`  ${String(trk.position).padStart(2, '0')}. ${trk.title} — ${trk.artist}  =>  [${tag}]`);
    }
    console.log('');
  }

  console.log('✅ BACKFILL SUMMARY:', JSON.stringify(totals, null, 2));
}

main().catch((err) => {
  console.error('❌ Backfill error:', err);
  process.exit(1);
});
