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
// 2. Optional Official Brave Search API (Traxsource, Beatport, Juno, Bandcamp, Spotify)
//    Uses combined OR queries + a polite 1.15s queue to respect Brave's 1 req/sec
//    free-tier rate limit and minimize monthly query usage (~1-2 queries/track).
// ============================================================================
let braveLastReqAt = 0;
let braveQueueTail = Promise.resolve();

function stripUrlQuery(u = '') {
  try {
    const parsed = new URL(u);
    return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '');
  } catch (_) {
    return String(u || '').split('?')[0];
  }
}

function enqueueBraveSearch(query, apiKey, count = 10) {
  if (!apiKey) return Promise.resolve([]);
  const run = async () => {
    const waitMs = Math.max(0, 1150 - (Date.now() - braveLastReqAt));
    if (waitMs > 0) await new Promise((r) => setTimeout(r, waitMs));
    braveLastReqAt = Date.now();
    try {
      const res = await fetch(
        `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=${count}`,
        {
          headers: {
            Accept: 'application/json',
            'X-Subscription-Token': apiKey
          },
          signal: AbortSignal.timeout(6000)
        }
      );
      if (!res.ok) return [];
      const data = await res.json();
      return data?.web?.results || [];
    } catch (_) {
      return [];
    }
  };
  const next = braveQueueTail.then(run, run);
  braveQueueTail = next.catch(() => []);
  return next;
}

function buildBraveSearchTerms(artist = '', title = '') {
  const { cleanArtist, cleanTitle } = cleanQueryText(artist, title);
  // Use primary artist (before comma/&) so multi-artist collabs still match store titles cleanly
  const primaryArtist = (cleanArtist || artist).split(/,|&|\bfeat\.?\b|\bft\.?\b/i)[0].trim();
  const safeArtist = primaryArtist.replace(/["']/g, '');
  const safeTitle = (cleanTitle || title).replace(/["']/g, '');
  return `${safeArtist} ${safeTitle}`.trim();
}

function pickBestStoreUrl(results, artist, title, preferredRegex, fallbackRegex = null) {
  let fallbackHit = '';
  for (const item of results) {
    const cleanUrl = stripUrlQuery(item.url || '');
    if (!cleanUrl) continue;
    const candText = `${item.title || ''} ${item.description || ''}`;
    if (!isStrongTrackMatch(artist, title, candText, candText)) continue;
    if (preferredRegex.test(cleanUrl)) return cleanUrl;
    if (fallbackRegex && !fallbackHit && fallbackRegex.test(cleanUrl)) {
      fallbackHit = cleanUrl;
    }
  }
  return fallbackHit;
}

async function searchDjStoresViaBrave(artist, title, apiKey) {
  const out = { traxsource: '', beatport: '', juno: '', bandcamp: '' };
  if (!apiKey) return out;
  const terms = buildBraveSearchTerms(artist, title);
  if (!terms) return out;

  // Query 1: Traxsource + Beatport in a single Brave call
  const primaryResults = await enqueueBraveSearch(
    `(site:traxsource.com OR site:beatport.com) ${terms}`,
    apiKey,
    10
  );
  out.traxsource = pickBestStoreUrl(
    primaryResults,
    artist,
    title,
    /^https?:\/\/(www\.)?traxsource\.com\/track\/\d+/i,
    /^https?:\/\/(www\.)?traxsource\.com\/title\/\d+/i
  );
  out.beatport = pickBestStoreUrl(
    primaryResults,
    artist,
    title,
    /^https?:\/\/(www\.)?beatport\.com\/track\/[^/]+\/\d+/i,
    /^https?:\/\/(www\.)?beatport\.com\/release\/[^/]+\/\d+/i
  );

  // Query 2: Juno Download + Bandcamp ONLY if fewer than 2 primary DJ stores matched
  const hits = (out.traxsource ? 1 : 0) + (out.beatport ? 1 : 0);
  if (hits < 2) {
    const secondaryResults = await enqueueBraveSearch(
      `(site:junodownload.com OR site:bandcamp.com) ${terms}`,
      apiKey,
      10
    );
    out.juno = pickBestStoreUrl(
      secondaryResults,
      artist,
      title,
      /^https?:\/\/(www\.)?junodownload\.com\/products\/[^/]+\/\d+/i
    );
    out.bandcamp = pickBestStoreUrl(
      secondaryResults,
      artist,
      title,
      /^https?:\/\/[a-z0-9-]+\.bandcamp\.com\/track\/[^/]+/i,
      /^https?:\/\/[a-z0-9-]+\.bandcamp\.com\/album\/[^/]+/i
    );
  }

  return out;
}

async function searchSpotifyViaBrave(artist, title, apiKey) {
  if (!apiKey) return '';
  const terms = buildBraveSearchTerms(artist, title);
  if (!terms) return '';
  const results = await enqueueBraveSearch(`site:open.spotify.com/track ${terms}`, apiKey, 5);
  return pickBestStoreUrl(results, artist, title, /^https?:\/\/open\.spotify\.com\/track\/[a-zA-Z0-9]+/i);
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

  // 1. Primary DJ Stores (Traxsource, Beatport, Juno, Bandcamp via Brave/Beatport API) + MusicBrainz rels
  const [bpApi, braveDj, mbRels] = await Promise.all([
    searchBeatportApi(rawArtist, rawTitle, beatportToken),
    searchDjStoresViaBrave(rawArtist, rawTitle, braveKey),
    searchMusicBrainzRels(rawArtist, rawTitle)
  ]);

  const traxsource = braveDj.traxsource || mbRels.traxsource || '';
  const beatport = bpApi?.url || braveDj.beatport || mbRels.beatport || '';
  const juno = braveDj.juno || mbRels.juno || '';
  const bandcamp = braveDj.bandcamp || mbRels.bandcamp || '';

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
    if (!spotify && braveKey) {
      spotify = await searchSpotifyViaBrave(rawArtist, rawTitle, braveKey);
    }
    appleMusic = amMatch.url || mbRels.appleMusic || '';
    deezer = dzMatch.url || mbRels.deezer || '';

    if (!artworkUrl) artworkUrl = amMatch.artworkUrl || spMatch.artworkUrl || dzMatch.artworkUrl || '';
    if (!durationSec) durationSec = amMatch.durationSec || spMatch.durationSec || dzMatch.durationSec || 0;
  } else {
    // Also retain free Apple Music URL (plus cover art & duration) with zero extra API keys
    const amArt = await searchAppleMusicApi(rawArtist, rawTitle);
    appleMusic = amArt.url || mbRels.appleMusic || '';
    spotify = mbRels.spotify || '';
    deezer = mbRels.deezer || '';
    if (!artworkUrl && amArt.artworkUrl) artworkUrl = amArt.artworkUrl;
    if (!durationSec && amArt.durationSec) durationSec = amArt.durationSec;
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
