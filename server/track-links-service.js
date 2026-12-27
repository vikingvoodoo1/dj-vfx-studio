// ============================================================================
// DJ VFX STUDIO — TRACK STORE LINK RESOLVER (server/track-links-service.js)
//
// Resolves verified purchase / streaming links via sanctioned APIs only:
//   1. Primary DJ Stores: Traxsource, Beatport, Juno Download, Bandcamp
//      - Official Beatport v4 Catalog API (when beatportToken configured)
//      - Official Brave Search API (when braveSearchApiKey configured) for
//        verified traxsource.com/track/*, beatport.com/track/*,
//        junodownload.com/products/* & *.bandcamp.com/track/* URLs
//      - Open MusicBrainz WS/2 URL relationships (free, no key required)
//   2. Mainstream Streaming Fallback (only if no DJ store matched):
//      - Official Spotify Web API (when spotifyClientId + spotifyClientSecret set)
//      - Official Apple iTunes Search API (free, works out of the box!)
//      - Official Deezer Public Search API (free, works out of the box!)
//   3. If nothing passes strict artist+title verification -> returns empty links
//      so the website cleanly leaves the link cell blank.
// ============================================================================

const linkCache = new Map();
const MAX_CACHE = 500;
let cachedSpotifyToken = { token: '', expiresAt: 0 };

const APP_UA = 'DJVFXStudio/2.3 (+https://jkmclaren.com)';

function normalizeTokens(str = '') {
  return String(str)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\(.*?\)|\[.*?\]/g, ' ')
    .replace(/\b(feat|ft|featuring|original|extended|club|radio|edit|mix|remix|dub|vip|version|remaster|remastered)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

function cleanQueryText(artist = '', title = '') {
  const cleanTitle = String(title)
    .replace(/\[[^\]]*\]/g, '')
    .replace(/\((?:original|extended|club|radio|edit|mix|remix|dub|vip)[^)]*\)/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  const cleanArtist = String(artist)
    .replace(/\[[^\]]*\]/g, '')
    .replace(/\((?:feat|ft)[^)]*\)/gi, '')
    .replace(/\s+(?:feat|ft)\.?\s+.*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  return { cleanArtist, cleanTitle };
}

function tokenOverlapRatio(targetTokens, candTokens) {
  if (targetTokens.length === 0) return 0;
  const candSet = new Set(candTokens);
  let hits = 0;
  for (const t of targetTokens) {
    if (candSet.has(t)) hits++;
    else if (t.length >= 4 && [...candSet].some((c) => c.includes(t) || t.includes(c))) hits += 0.75;
  }
  return hits / targetTokens.length;
}

function isStrongTrackMatch(targetArtist, targetTitle, candArtist, candTitle) {
  const tTitle = normalizeTokens(targetTitle);
  const cTitle = normalizeTokens(candTitle);
  const tArtist = normalizeTokens(targetArtist);
  const cArtist = normalizeTokens(candArtist);

  if (tTitle.length === 0 || cTitle.length === 0) return false;

  const titleRatio = tokenOverlapRatio(tTitle, cTitle);
  if (titleRatio < 0.65) return false;

  if (tArtist.length === 0 || targetArtist.toLowerCase() === 'live performance') {
    return titleRatio >= 0.9;
  }

  const artistRatio = tokenOverlapRatio(tArtist, cArtist);
  const combinedArtistRatio = tokenOverlapRatio(tArtist, [...cArtist, ...cTitle]);
  if (Math.max(artistRatio, combinedArtistRatio) >= 0.5) return true;

  // Multi-artist DJ tracks (e.g. "Ralphi Rosario, Samantha Blanchard, David Morales"):
  // accept if ANY individual comma/&/x-separated artist matches strongly!
  const artistParts = String(targetArtist)
    .split(/,|&|\bfeat\.?\b|\bft\.?\b|\bvs\.?\b|\bx\b/i)
    .map((p) => normalizeTokens(p))
    .filter((toks) => toks.length > 0);
  return artistParts.some((partTokens) => tokenOverlapRatio(partTokens, [...cArtist, ...cTitle]) >= 0.8);
}

// ============================================================================
// 1. Optional Official Beatport v4 API (if beatportToken configured)
// ============================================================================
async function searchBeatportApi(artist, title, token) {
  if (!token) return null;
  const { cleanArtist, cleanTitle } = cleanQueryText(artist, title);
  const q = `${cleanArtist} ${cleanTitle}`.trim() || `${artist} ${title}`.trim();
  try {
    const res = await fetch(
      `https://api.beatport.com/v4/catalog/search/?q=${encodeURIComponent(q)}&type=tracks&per_page=8`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
          'User-Agent': APP_UA
        },
        signal: AbortSignal.timeout(4500)
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const tracks = data.tracks || data.results || [];
    for (const trk of tracks) {
      const candTitle = trk.name || '';
      const candArtist = (trk.artists || []).map((a) => a.name).join(' ');
      if (isStrongTrackMatch(artist, title, candArtist, candTitle) && trk.id && trk.slug) {
        return {
          url: `https://www.beatport.com/track/${encodeURIComponent(trk.slug)}/${trk.id}`,
          artworkUrl: trk.release?.image?.uri || ''
        };
      }
    }
  } catch (_) {}
  return null;
}

// ============================================================================
// 2. Optional Official Brave Search API (Traxsource + Beatport verified URLs)
// ============================================================================
async function searchViaBraveApi(artist, title, siteDomain, pathPattern, apiKey) {
  if (!apiKey) return '';
  const { cleanArtist, cleanTitle } = cleanQueryText(artist, title);
  const q = `site:${siteDomain} "${cleanArtist || artist}" "${cleanTitle || title}"`;
  try {
    const res = await fetch(
      `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(q)}&count=5`,
      {
        headers: {
          Accept: 'application/json',
          'X-Subscription-Token': apiKey
        },
        signal: AbortSignal.timeout(4500)
      }
    );
    if (!res.ok) return '';
    const data = await res.json();
    const results = data?.web?.results || [];
    for (const item of results) {
      const url = item.url || '';
      if (!pathPattern.test(url)) continue;
      const candText = `${item.title || ''} ${item.description || ''}`;
      if (isStrongTrackMatch(artist, title, candText, candText)) {
        return url;
      }
    }
  } catch (_) {}
  return '';
}

// ============================================================================
// 3. Open MusicBrainz WS/2 API (checks verified Beatport/Traxsource/Spotify/Apple rels)
// ============================================================================
async function searchMusicBrainzRels(artist, title) {
  const out = { traxsource: '', beatport: '', juno: '', bandcamp: '', spotify: '', appleMusic: '', deezer: '' };
  const { cleanArtist, cleanTitle } = cleanQueryText(artist, title);
  const t = (cleanTitle || title).replace(/"/g, '');
  const a = (cleanArtist || artist).replace(/"/g, '');
  if (!t) return out;

  const query = a && a.toLowerCase() !== 'live performance'
    ? `recording:"${t}" AND artist:"${a}"`
    : `recording:"${t}"`;

  try {
    const res = await fetch(
      `https://musicbrainz.org/ws/2/recording?query=${encodeURIComponent(query)}&fmt=json&limit=3`,
      {
        headers: { 'User-Agent': APP_UA, Accept: 'application/json' },
        signal: AbortSignal.timeout(3500)
      }
    );
    if (!res.ok) return out;
    const data = await res.json();
    const rec = (data.recordings || []).find((r) => {
      const rArtist = (r['artist-credit'] || []).map((c) => c.name || c.artist?.name || '').join(' ');
      return isStrongTrackMatch(artist, title, rArtist, r.title || '');
    });
    if (!rec || !rec.id) return out;

    const relRes = await fetch(
      `https://musicbrainz.org/ws/2/recording/${encodeURIComponent(rec.id)}?inc=url-rels&fmt=json`,
      {
        headers: { 'User-Agent': APP_UA, Accept: 'application/json' },
        signal: AbortSignal.timeout(3500)
      }
    );
    if (!relRes.ok) return out;
    const relData = await relRes.json();
    for (const rel of relData.relations || []) {
      const u = rel?.url?.resource || '';
      if (!out.traxsource && /^https?:\/\/(www\.)?traxsource\.com\/track\//i.test(u)) out.traxsource = u;
      if (!out.beatport && /^https?:\/\/(www\.)?beatport\.com\/track\//i.test(u)) out.beatport = u;
      if (!out.juno && /^https?:\/\/(www\.)?junodownload\.com\/products\//i.test(u)) out.juno = u;
      if (!out.bandcamp && /^https?:\/\/[a-z0-9-]+\.bandcamp\.com\/track\//i.test(u)) out.bandcamp = u;
      if (!out.spotify && /^https?:\/\/open\.spotify\.com\/track\//i.test(u)) out.spotify = u;
      if (!out.appleMusic && /^https?:\/\/music\.apple\.com\//i.test(u)) out.appleMusic = u;
      if (!out.deezer && /^https?:\/\/(www\.)?deezer\.com\/(track|[a-z]{2}\/track)\//i.test(u)) out.deezer = u;
    }
  } catch (_) {}

  return out;
}

// ============================================================================
// 4. Optional Official Spotify Web API (Client Credentials)
// ============================================================================
async function getSpotifyAccessToken(clientId, clientSecret) {
  if (!clientId || !clientSecret) return '';
  if (cachedSpotifyToken.token && Date.now() < cachedSpotifyToken.expiresAt - 30000) {
    return cachedSpotifyToken.token;
  }
  try {
    const creds = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    const res = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${creds}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: 'grant_type=client_credentials',
      signal: AbortSignal.timeout(4000)
    });
    if (!res.ok) return '';
    const data = await res.json();
    if (data.access_token) {
      cachedSpotifyToken = {
        token: data.access_token,
        expiresAt: Date.now() + (Number(data.expires_in) || 3600) * 1000
      };
      return data.access_token;
    }
  } catch (_) {}
  return '';
}

async function searchSpotifyApi(artist, title, clientId, clientSecret) {
  const token = await getSpotifyAccessToken(clientId, clientSecret);
  if (!token) return { url: '', artworkUrl: '', durationSec: 0 };

  const { cleanArtist, cleanTitle } = cleanQueryText(artist, title);
  const q = cleanArtist
    ? `track:${cleanTitle || title} artist:${cleanArtist}`
    : `${cleanTitle || title}`;

  try {
    const res = await fetch(
      `https://api.spotify.com/v1/search?q=${encodeURIComponent(q)}&type=track&limit=5`,
      {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(4000)
      }
    );
    if (!res.ok) return { url: '', artworkUrl: '', durationSec: 0 };
    const data = await res.json();
    const items = data?.tracks?.items || [];
    for (const item of items) {
      const candArtist = (item.artists || []).map((a) => a.name).join(' ');
      if (isStrongTrackMatch(artist, title, candArtist, item.name || '')) {
        return {
          url: item.external_urls?.spotify || '',
          artworkUrl: item.album?.images?.[0]?.url || '',
          durationSec: item.duration_ms ? Math.round(item.duration_ms / 1000) : 0
        };
      }
    }
  } catch (_) {}
  return { url: '', artworkUrl: '', durationSec: 0 };
}

// ============================================================================
// 5. Official Apple iTunes Search API (Free, zero credentials required)
// ============================================================================
async function searchAppleMusicApi(artist, title) {
  const { cleanArtist, cleanTitle } = cleanQueryText(artist, title);
  const primaryArtist = (cleanArtist || artist).split(/,|&/)[0].trim();
  const queries = [
    `${cleanArtist} ${cleanTitle}`.trim(),
    `${primaryArtist} ${cleanTitle}`.trim(),
    cleanTitle || title
  ].filter((q, idx, arr) => q && arr.indexOf(q) === idx);

  for (const query of queries) {
    try {
      const res = await fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=8`,
        {
          headers: { 'User-Agent': APP_UA },
          signal: AbortSignal.timeout(4500)
        }
      );
      if (!res.ok) continue;
      const data = await res.json();
      const hit = (data.results || []).find((r) =>
        isStrongTrackMatch(artist, title, r.artistName || '', r.trackName || '')
      );
      if (hit) {
        const art = hit.artworkUrl100
          ? hit.artworkUrl100.replace(/\/\d+x\d+bb\.jpg/i, '/600x600bb.jpg')
          : '';
        return {
          url: hit.trackViewUrl || '',
          artworkUrl: art,
          durationSec: hit.trackTimeMillis ? Math.round(hit.trackTimeMillis / 1000) : 0
        };
      }
    } catch (_) {}
  }

  return { url: '', artworkUrl: '', durationSec: 0 };
}

// ============================================================================
// 6. Official Deezer Public Search API (Free, zero credentials required)
// ============================================================================
async function searchDeezerApi(artist, title) {
  const { cleanArtist, cleanTitle } = cleanQueryText(artist, title);
  const primaryArtist = (cleanArtist || artist).split(/,|&/)[0].trim();
  const queries = [
    `${cleanArtist} ${cleanTitle}`.trim(),
    `${primaryArtist} ${cleanTitle}`.trim()
  ].filter((q, idx, arr) => q && arr.indexOf(q) === idx);

  for (const query of queries) {
    try {
      const res = await fetch(
        `https://api.deezer.com/search?q=${encodeURIComponent(query)}&limit=8`,
        {
          headers: { 'User-Agent': APP_UA, Accept: 'application/json' },
          signal: AbortSignal.timeout(4500)
        }
      );
      if (!res.ok) continue;
      const data = await res.json();
      const hit = (data.data || []).find((r) =>
        isStrongTrackMatch(artist, title, r.artist?.name || '', r.title || '')
      );
      if (hit && hit.link) {
        return {
          url: hit.link,
          artworkUrl: hit.album?.cover_big || hit.album?.cover_medium || '',
          durationSec: Number(hit.duration) || 0
        };
      }
    } catch (_) {}
  }

  return { url: '', artworkUrl: '', durationSec: 0 };
}

/**
 * Resolve verified store links for a track with strict priority:
 *  1. Primary DJ Stores: Traxsource, Beatport, Juno Download, Bandcamp
 *  2. Fallback to Spotify, Apple Music & Deezer ONLY if no DJ store matched
 *  3. Leave blank if nothing matches
 */
export async function resolveTrackStoreLinks(artist = '', title = '', credentials = {}) {
  const rawArtist = String(artist || '').trim();
  const rawTitle = String(title || '').trim();

  if (!rawTitle) {
    return {
      links: { traxsource: '', beatport: '', juno: '', bandcamp: '', spotify: '', appleMusic: '', deezer: '' },
      artworkUrl: '',
      durationSec: 0
    };
  }

  const braveKey = credentials.braveSearchApiKey || process.env.BRAVE_SEARCH_API_KEY || '';
  const beatportToken = credentials.beatportToken || process.env.BEATPORT_API_TOKEN || '';
  const spotifyId = credentials.spotifyClientId || process.env.SPOTIFY_CLIENT_ID || '';
  const spotifySecret = credentials.spotifyClientSecret || process.env.SPOTIFY_CLIENT_SECRET || '';

  const cacheKey = `${rawArtist.toLowerCase()}:::${rawTitle.toLowerCase()}:::${Boolean(braveKey)}:::${Boolean(beatportToken)}:::${Boolean(spotifyId)}`;
  if (linkCache.has(cacheKey)) {
    return linkCache.get(cacheKey);
  }

  // 1. Primary DJ Stores (Traxsource & Beatport first) + MusicBrainz rels in parallel
  const [bpApi, braveTrax, braveBp, mbRels] = await Promise.all([
    searchBeatportApi(rawArtist, rawTitle, beatportToken),
    searchViaBraveApi(rawArtist, rawTitle, 'traxsource.com/track', /^https?:\/\/(www\.)?traxsource\.com\/track\/\d+/i, braveKey),
    searchViaBraveApi(rawArtist, rawTitle, 'beatport.com/track', /^https?:\/\/(www\.)?beatport\.com\/track\/[^/]+\/\d+/i, braveKey),
    searchMusicBrainzRels(rawArtist, rawTitle)
  ]);

  const traxsource = braveTrax || mbRels.traxsource || '';
  const beatport = bpApi?.url || braveBp || mbRels.beatport || '';
  let juno = mbRels.juno || '';
  let bandcamp = mbRels.bandcamp || '';

  // Check Juno Download & Bandcamp via Brave only if fewer than 2 DJ stores matched (saves Brave quota!)
  const djHitsSoFar = (traxsource ? 1 : 0) + (beatport ? 1 : 0);
  if (braveKey && djHitsSoFar < 2) {
    const [braveJuno, braveBc] = await Promise.all([
      juno ? '' : searchViaBraveApi(rawArtist, rawTitle, 'junodownload.com/products', /^https?:\/\/(www\.)?junodownload\.com\/products\//i, braveKey),
      bandcamp ? '' : searchViaBraveApi(rawArtist, rawTitle, 'bandcamp.com/track', /^https?:\/\/[a-z0-9-]+\.bandcamp\.com\/track\//i, braveKey)
    ]);
    if (braveJuno) juno = braveJuno;
    if (braveBc) bandcamp = braveBc;
  }

  let artworkUrl = bpApi?.artworkUrl || '';
  let durationSec = 0;

  let spotify = '';
  let appleMusic = '';
  let deezer = '';

  const hasDjStore = Boolean(traxsource || beatport || juno || bandcamp);

  // 2. Fallback to Spotify / Apple Music / Deezer ONLY if no DJ store matched
  if (!hasDjStore) {
    const [spMatch, amMatch, dzMatch] = await Promise.all([
      searchSpotifyApi(rawArtist, rawTitle, spotifyId, spotifySecret),
      searchAppleMusicApi(rawArtist, rawTitle),
      searchDeezerApi(rawArtist, rawTitle)
    ]);

    spotify = spMatch.url || mbRels.spotify || '';
    appleMusic = amMatch.url || mbRels.appleMusic || '';
    deezer = dzMatch.url || mbRels.deezer || '';

    if (!artworkUrl) artworkUrl = amMatch.artworkUrl || spMatch.artworkUrl || dzMatch.artworkUrl || '';
    if (!durationSec) durationSec = amMatch.durationSec || spMatch.durationSec || dzMatch.durationSec || 0;
  } else if (!artworkUrl) {
    // Still enrich cover art & duration via iTunes when DJ store links were found
    const amArt = await searchAppleMusicApi(rawArtist, rawTitle);
    if (amArt.artworkUrl) artworkUrl = amArt.artworkUrl;
    if (amArt.durationSec) durationSec = amArt.durationSec;
  }

  const result = {
    links: { traxsource, beatport, juno, bandcamp, spotify, appleMusic, deezer },
    artworkUrl,
    durationSec
  };

  if (linkCache.size >= MAX_CACHE) {
    const oldestKey = linkCache.keys().next().value;
    linkCache.delete(oldestKey);
  }
  linkCache.set(cacheKey, result);
  return result;
}
