// ============================================================================
// DJ VFX STUDIO — LIVE WEBSITE SYNC & NEXT SET CONSOLE MODULE
// (src/ui/live-website-sync.js)
//
// Connects SessionTracker + Top Notch Set Monitor + Main Console Next Set card
// to the local bridge (/api/website-live/*), which pushes live tracks to
// https://jkmclaren.com/api/live/* (zero rebuilds!) in AUTO / ON / OFF mode.
// ============================================================================

import '../styles/live-website-sync.css';
import { createWebsiteTracklistEditor } from './website-tracklist-editor.js';

const STATUS_POLL_MS = 5000;
const HEARTBEAT_MS = 45000;
const COUNTDOWN_TICK_MS = 1000;

function formatCountdown(ms) {
    if (!Number.isFinite(ms) || ms <= 0) return 'STARTING NOW';
    const totalSec = Math.floor(ms / 1000);
    const d = Math.floor(totalSec / 86400);
    const h = Math.floor((totalSec % 86400) / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    if (d > 0) return `IN ${d}d ${h}h ${String(m).padStart(2, '0')}m`;
    if (h > 0) return `IN ${h}h ${String(m).padStart(2, '0')}m`;
    return `IN ${m}m ${String(s).padStart(2, '0')}s`;
}

export function initLiveWebsiteSync({ sessionTracker, showToast = () => {} } = {}) {
    if (!sessionTracker) return;

    let status = {
        mode: 'auto',
        endpointUrl: 'https://jkmclaren.com',
        secretConfigured: false,
        shouldPushNow: false,
        isPushingLive: false,
        pushedTrackCount: 0,
        lastPushResult: '',
        lastPushError: '',
        liveScheduledShow: null,
        nextScheduledShow: null
    };

    let wasRecording = false;
    let wasScheduledLive = false;
    let pushedTrackSignatures = new Set();
    let modalEl = null;

    // ------------------------------------------------------------------------
    // API Helpers (tries Vite middleware /api/website-live first, falls back to :8080)
    // ------------------------------------------------------------------------
    async function apiFetch(pathname, options = {}) {
        const urls = [`http://127.0.0.1:8080${pathname}`, pathname];
        let lastErr = null;
        for (const url of urls) {
            try {
                const res = await fetch(url, {
                    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
                    ...options
                });
                if (res.ok) return await res.json();
            } catch (err) {
                lastErr = err;
            }
        }
        throw lastErr || new Error('Bridge unreachable');
    }

    const tracklistEditor = createWebsiteTracklistEditor({ apiFetch, showToast });

    // ------------------------------------------------------------------------
    // UI Sync Helpers (Top Notch + Expanded Banner + Main Console Next Set)
    // ------------------------------------------------------------------------
    function syncModeButtons() {
        const mode = status.mode || 'auto';
        document.querySelectorAll('.web-push-seg-btn[data-webmode]').forEach((btn) => {
            btn.classList.toggle('active', btn.getAttribute('data-webmode') === mode);
        });

        const notchWrap = document.getElementById('notch-web-push-wrap');
        if (notchWrap) {
            notchWrap.classList.toggle('is-pushing-live', Boolean(status.isPushingLive));
            notchWrap.classList.toggle('web-push-demo-active', Boolean(status.isDemoMode));
            const tag = document.getElementById('notch-web-push-tag');
            if (tag) {
                if (status.isDemoMode) {
                    tag.textContent = `🟣 DEMO (${status.pushedTrackCount || 0})`;
                } else if (status.isPushingLive) {
                    tag.textContent = `🔴 WEB (${status.pushedTrackCount || 0})`;
                } else if (mode === 'auto' && status.liveScheduledShow) {
                    tag.textContent = '🌐 WEB ARMED';
                } else {
                    tag.textContent = '🌐 WEB';
                }
            }
        }

        const bannerDemoBtn = document.getElementById('btn-banner-web-demo');
        if (bannerDemoBtn) {
            const isDemo = Boolean(status.isDemoMode);
            bannerDemoBtn.textContent = isDemo ? '🟣 DEMO ON' : '🧪 DEMO OFF';
            bannerDemoBtn.classList.toggle('web-push-demo-active', isDemo);
            if (!isDemo) {
                bannerDemoBtn.style.background = 'rgba(255,255,255,0.06)';
                bannerDemoBtn.style.color = '#d8b4fe';
                bannerDemoBtn.style.borderColor = 'rgba(168,85,247,0.45)';
            }
        }

        const bannerVisBtn = document.getElementById('btn-banner-web-visible');
        if (bannerVisBtn) {
            const vis = status.webVisible !== false;
            bannerVisBtn.textContent = vis ? '👁️ WEB ON' : '🙈 WEB OFF';
            bannerVisBtn.style.color = vis ? '#7df2ff' : '#ffd166';
            bannerVisBtn.style.borderColor = vis ? 'rgba(0,225,255,0.42)' : 'rgba(255,209,102,0.5)';
        }

        const bannerStatus = document.getElementById('banner-web-push-status');
        if (bannerStatus) {
            bannerStatus.classList.remove('is-live', 'is-armed');
            if (status.pendingTrack && status.pendingTrack.title) {
                bannerStatus.classList.add('is-live');
                bannerStatus.textContent = `⏳ "${status.pendingTrack.title}" → web in ${status.pendingTrack.secondsRemaining}s`;
            } else if (status.isPushingLive) {
                bannerStatus.classList.add('is-live');
                bannerStatus.textContent = `● PUSHING LIVE (${status.pushedTrackCount || 0} tracks • 60s delay) → jkmclaren.com`;
            } else if (mode === 'off') {
                bannerStatus.textContent = '○ WEBSITE PUSH OFF (LOCAL TRACKING ONLY)';
            } else if (mode === 'on') {
                bannerStatus.classList.add('is-armed');
                bannerStatus.textContent = status.secretConfigured
                    ? '● ARMED (MANUAL ON) — Press Start Set to activate (60s track delay)'
                    : '⚠ ARMED (ON) — Click ⚙️ to set LIVE_PUSH_SECRET';
            } else {
                // AUTO mode
                if (status.liveScheduledShow) {
                    bannerStatus.classList.add('is-armed');
                    bannerStatus.textContent = `● AUTO ARMED: ${status.liveScheduledShow.title} (${status.liveScheduledShow.station})`;
                } else {
                    bannerStatus.textContent = status.secretConfigured
                        ? '○ AUTO STANDBY — Will auto-push during scheduled shows'
                        : '⚠ AUTO — Click ⚙️ to configure LIVE_PUSH_SECRET';
                }
            }
        }
    }

    function syncMonitorButtons(metrics) {
        const isRec = Boolean(metrics?.isRecording);
        const isPaused = Boolean(metrics?.isPaused);
        const dur = metrics?.durationFormatted || '00:00';

        // Enlarged Banner Set Monitoring Button
        const bannerBtn = document.getElementById('btn-banner-set-monitor');
        if (bannerBtn) {
            bannerBtn.classList.toggle('recording', isRec);
            bannerBtn.classList.toggle('ready', !isRec);
            bannerBtn.innerHTML = isRec
                ? `<span>⏹</span><span>STOP SET</span>`
                : (isPaused ? `<span>▶</span><span>RESUME SET</span>` : `<span>▶</span><span>START SET MONITORING</span>`);
        }

        // Sync Banner Set Timer digits with SessionTracker duration when recording
        const bannerTimerVal = document.getElementById('notch-set-timer-val');
        if (bannerTimerVal && (isRec || isPaused || metrics?.sessionDurationSec > 0)) {
            const total = Math.floor(metrics.sessionDurationSec || 0);
            const h = String(Math.floor(total / 3600)).padStart(2, '0');
            const m = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
            const s = String(total % 60).padStart(2, '0');
            bannerTimerVal.textContent = `${h}:${m}:${s}`;
        }

        // Enhance top notch REC label so it's super clear
        const notchLabel = document.getElementById('notch-rec-label');
        const notchIcon = document.getElementById('notch-rec-icon');
        if (notchLabel && notchIcon) {
            if (isRec) {
                notchIcon.textContent = '⏹';
                notchLabel.textContent = `LIVE ${dur}`;
            } else if (isPaused) {
                notchIcon.textContent = '▶';
                notchLabel.textContent = `PAUSED ${dur}`;
            } else {
                notchIcon.textContent = '▶';
                notchLabel.textContent = 'START SET';
            }
        }
    }

    let activeFlyerPreviewUrl = '';
    let activeFlyerPreviewTitle = '';

    function resolveScheduleAssetUrl(rawPath) {
        const clean = String(rawPath || '').trim();
        if (!clean) return { localUrl: '', remoteUrl: '' };
        if (/^https?:\/\//i.test(clean)) return { localUrl: clean, remoteUrl: clean };
        const norm = clean.startsWith('/') ? clean : `/${clean}`;
        const base = String(status.endpointUrl || 'https://jkmclaren.com').replace(/\/+$/, '');
        return {
            localUrl: `/api/website-live/asset?path=${encodeURIComponent(norm)}`,
            remoteUrl: `${base}${norm}`
        };
    }

    function openFlyerLightbox() {
        if (!activeFlyerPreviewUrl) return;
        const existing = document.getElementById('console-flyer-lightbox');
        if (existing) existing.remove();
        const overlay = document.createElement('div');
        overlay.id = 'console-flyer-lightbox';
        overlay.className = 'console-flyer-lightbox';
        overlay.innerHTML = `
            <div class="console-flyer-lightbox-card" role="dialog" aria-modal="true">
                <div class="console-flyer-lightbox-head">
                    <span>🖼️ ${activeFlyerPreviewTitle || 'Show Flyer'}</span>
                    <button type="button" class="web-push-cfg-btn" id="btn-close-flyer-lightbox">✕</button>
                </div>
                <img class="console-flyer-lightbox-img" src="${activeFlyerPreviewUrl}" alt="Show Flyer" />
            </div>
        `;
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay || e.target.id === 'btn-close-flyer-lightbox') overlay.remove();
        });
        document.body.appendChild(overlay);
    }

    function applyScheduleArt(show) {
        const mediaEl = document.getElementById('console-next-set-media');
        const flyerBtn = document.getElementById('console-next-set-flyer-btn');
        const flyerImg = document.getElementById('console-next-set-flyer-img');
        const logoWrap = document.getElementById('console-next-set-logo-wrap');
        const logoImg = document.getElementById('console-next-set-logo-img');
        if (!mediaEl || !flyerBtn || !flyerImg || !logoWrap || !logoImg) return;

        if (!flyerBtn.dataset.boundLightbox) {
            flyerBtn.dataset.boundLightbox = '1';
            flyerBtn.addEventListener('click', openFlyerLightbox);
        }

        const flyerUrls = resolveScheduleAssetUrl(show?.flyer || '');
        const logoUrls = resolveScheduleAssetUrl(show?.logo || '');

        let anyVisible = false;

        if (flyerUrls.localUrl) {
            anyVisible = true;
            flyerBtn.style.display = 'block';
            activeFlyerPreviewUrl = flyerUrls.localUrl;
            activeFlyerPreviewTitle = `${show?.title || 'Show Flyer'}${show?.station ? ` • ${show.station}` : ''}`;
            if (flyerImg.dataset.srcKey !== flyerUrls.localUrl) {
                flyerImg.dataset.srcKey = flyerUrls.localUrl;
                flyerImg.onerror = () => {
                    if (flyerImg.src !== flyerUrls.remoteUrl && flyerUrls.remoteUrl) {
                        flyerImg.src = flyerUrls.remoteUrl;
                        activeFlyerPreviewUrl = flyerUrls.remoteUrl;
                    } else {
                        flyerBtn.style.display = 'none';
                    }
                };
                flyerImg.src = flyerUrls.localUrl;
            }
        } else {
            flyerBtn.style.display = 'none';
            flyerImg.dataset.srcKey = '';
            activeFlyerPreviewUrl = '';
        }

        if (logoUrls.localUrl) {
            anyVisible = true;
            logoWrap.style.display = 'flex';
            logoWrap.title = show?.station ? `${show.station} Logo` : 'Radio Station Logo';
            if (logoImg.dataset.srcKey !== logoUrls.localUrl) {
                logoImg.dataset.srcKey = logoUrls.localUrl;
                logoImg.onerror = () => {
                    if (logoImg.src !== logoUrls.remoteUrl && logoUrls.remoteUrl) {
                        logoImg.src = logoUrls.remoteUrl;
                    } else {
                        logoWrap.style.display = 'none';
                    }
                };
                logoImg.src = logoUrls.localUrl;
            }
        } else {
            logoWrap.style.display = 'none';
            logoImg.dataset.srcKey = '';
        }

        mediaEl.style.display = anyVisible ? 'flex' : 'none';
    }

    function renderNextSetBanner() {
        const card = document.getElementById('console-next-set-card');
        if (!card) return;

        const badgeEl = document.getElementById('console-next-set-badge');
        const eyebrowEl = document.getElementById('console-next-set-eyebrow');
        const preRecEl = document.getElementById('console-next-set-prerec');
        const titleEl = document.getElementById('console-next-set-title');
        const subEl = document.getElementById('console-next-set-sub');
        const countdownEl = document.getElementById('console-next-set-countdown');
        const modePillEl = document.getElementById('console-next-set-mode-pill');

        const modeUpper = (status.mode || 'auto').toUpperCase();
        if (modePillEl) {
            modePillEl.textContent = status.isPushingLive ? `🔴 LIVE (${status.pushedTrackCount})` : `🌐 ${modeUpper}`;
        }

        const liveShow = status.liveScheduledShow;
        const nextShow = status.nextScheduledShow;

        if (liveShow && liveShow.isExactLive) {
            card.classList.add('is-show-live');
            applyScheduleArt(liveShow);
            if (badgeEl) badgeEl.textContent = liveShow.alias || (liveShow.station || 'LIVE').slice(0, 4).toUpperCase();
            if (eyebrowEl) eyebrowEl.textContent = liveShow.preRecorded ? '🔴 ON AIR •' : '🔴 ON AIR SCHEDULED •';
            if (preRecEl) preRecEl.style.display = liveShow.preRecorded ? 'inline-flex' : 'none';
            if (titleEl) titleEl.textContent = liveShow.title || 'Live Show';
            if (subEl) subEl.textContent = `${liveShow.station || 'jkmclaren'} • ${liveShow.time} UK (${liveShow.duration}h)`;
            if (countdownEl) {
                const remH = Math.floor((liveShow.remainingMin || 0) / 60);
                const remM = (liveShow.remainingMin || 0) % 60;
                countdownEl.textContent = remH > 0 ? `${remH}h ${String(remM).padStart(2, '0')}m LEFT` : `${remM}m LEFT`;
            }
            return;
        }

        card.classList.remove('is-show-live');

        if (nextShow) {
            const targetMs = Date.parse(nextShow.startsAtIso);
            const diffMs = Number.isFinite(targetMs) ? targetMs - Date.now() : nextShow.startsInMs;
            applyScheduleArt(nextShow);
            if (badgeEl) badgeEl.textContent = nextShow.alias || (nextShow.station || 'SET').slice(0, 4).toUpperCase();
            if (eyebrowEl) eyebrowEl.textContent = liveShow?.isPreWindow ? '⚡ STARTING SOON •' : '📅 NEXT SET •';
            if (preRecEl) preRecEl.style.display = nextShow.preRecorded ? 'inline-flex' : 'none';
            if (titleEl) titleEl.textContent = nextShow.title || 'Scheduled Broadcast';
            if (subEl) {
                subEl.textContent = `${nextShow.station || 'jkmclaren'} • ${nextShow.dateLabel || nextShow.date} • ${nextShow.time} UK (${nextShow.duration}h)`;
            }
            if (countdownEl) countdownEl.textContent = formatCountdown(diffMs);
        } else {
            applyScheduleArt(null);
            if (badgeEl) badgeEl.textContent = 'WEB';
            if (eyebrowEl) eyebrowEl.textContent = '📅 SCHEDULE •';
            if (preRecEl) preRecEl.style.display = 'none';
            if (titleEl) titleEl.textContent = 'Syncing jkmclaren.com schedule...';
            if (subEl) subEl.textContent = 'Airtable broadcast timetable';
            if (countdownEl) countdownEl.textContent = 'STANDBY';
        }
    }

    // ------------------------------------------------------------------------
    // Website Push Configuration Modal (Secret + Optional Store Link API Keys)
    // ------------------------------------------------------------------------
    function openConfigModal() {
        if (!modalEl) {
            modalEl = document.createElement('div');
            modalEl.className = 'web-push-modal-backdrop';
            modalEl.id = 'web-push-config-modal';
            modalEl.innerHTML = `
                <div class="web-push-modal-card" role="dialog" aria-modal="true" aria-label="jkmclaren.com Live Push Settings">
                    <div class="web-push-modal-header">
                        <h3>🌐 jkmclaren.com Live Track Push Settings</h3>
                        <button type="button" class="web-push-cfg-btn" id="btn-close-web-push-modal">✕</button>
                    </div>
                    <div class="web-push-modal-body">
                        <div class="web-push-field">
                            <label for="input-web-push-url">Website Endpoint URL</label>
                            <input type="url" id="input-web-push-url" placeholder="https://jkmclaren.com" />
                        </div>
                        <div class="web-push-field">
                            <label for="input-web-push-secret">Live Push Secret (LIVE_PUSH_SECRET)</label>
                            <input type="password" id="input-web-push-secret" placeholder="Leave blank to keep existing secret" />
                            <small id="hint-web-push-secret">Run <code>npm run live:setup</code> inside jkmclaren-dj-website to auto-provision Cloudflare D1 &amp; sync this secret.</small>
                        </div>
                        <div class="web-push-field">
                            <label for="input-web-push-brave">Brave Search API Key (Optional — Traxsource &amp; Beatport direct links)</label>
                            <input type="password" id="input-web-push-brave" placeholder="Optional free key from brave.com/search/api" />
                            <small>Apple Music &amp; MusicBrainz work automatically. Add a free Brave Search API key for instant verified Traxsource &amp; Beatport track URLs.</small>
                        </div>
                        <div class="web-push-field">
                            <label for="input-web-push-spotify-id">Spotify Client ID &amp; Secret (Optional Fallback)</label>
                            <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px;">
                                <input type="text" id="input-web-push-spotify-id" placeholder="Client ID" />
                                <input type="password" id="input-web-push-spotify-secret" placeholder="Client Secret" />
                            </div>
                        </div>
                        <div class="web-push-modal-status" id="web-push-modal-status"></div>
                    </div>
                    <div class="web-push-modal-footer">
                        <button type="button" class="btn-micro" id="btn-web-push-test" style="padding:5px 10px; font-size:10px; background:rgba(0,225,255,0.14); border:1px solid rgba(0,225,255,0.4); color:#7df2ff; border-radius:5px; cursor:pointer;">🔌 Test Connection</button>
                        <div style="display:flex; gap:6px;">
                            <button type="button" class="btn-micro" id="btn-web-push-cancel" style="padding:5px 10px; font-size:10px; background:rgba(255,255,255,0.06); border:1px solid rgba(255,255,255,0.16); color:#cfd6e6; border-radius:5px; cursor:pointer;">Cancel</button>
                            <button type="button" class="btn-micro" id="btn-web-push-save" style="padding:5px 12px; font-size:10px; font-weight:800; background:rgba(0,255,136,0.22); border:1px solid rgba(0,255,136,0.55); color:#8affc8; border-radius:5px; cursor:pointer;">💾 Save Settings</button>
                        </div>
                    </div>
                </div>
            `;
            document.body.appendChild(modalEl);

            const close = () => modalEl.classList.remove('is-open');
            modalEl.addEventListener('click', (e) => { if (e.target === modalEl) close(); });
            modalEl.querySelector('#btn-close-web-push-modal').addEventListener('click', close);
            modalEl.querySelector('#btn-web-push-cancel').addEventListener('click', close);

            modalEl.querySelector('#btn-web-push-test').addEventListener('click', async () => {
                const stEl = modalEl.querySelector('#web-push-modal-status');
                stEl.textContent = 'Testing connection to website /api/live/health...';
                try {
                    const res = await apiFetch('/api/website-live/test', { method: 'POST' });
                    if (res.ok) {
                        const d1 = res.health?.d1Bound ? 'D1 Ready' : 'D1 Not Bound Yet';
                        const auth = res.health?.authConfigured ? 'Secret Set' : 'Worker Secret Missing';
                        stEl.textContent = `✅ Connected (${d1} • ${auth})`;
                    } else {
                        stEl.textContent = `❌ ${res.error || 'Endpoint unreachable'}`;
                    }
                } catch (e) {
                    stEl.textContent = `❌ ${e.message}`;
                }
            });

            modalEl.querySelector('#btn-web-push-save').addEventListener('click', async () => {
                const stEl = modalEl.querySelector('#web-push-modal-status');
                const payload = {
                    endpointUrl: modalEl.querySelector('#input-web-push-url').value.trim(),
                    pushSecret: modalEl.querySelector('#input-web-push-secret').value.trim(),
                    braveSearchApiKey: modalEl.querySelector('#input-web-push-brave').value.trim(),
                    spotifyClientId: modalEl.querySelector('#input-web-push-spotify-id').value.trim(),
                    spotifyClientSecret: modalEl.querySelector('#input-web-push-spotify-secret').value.trim()
                };
                try {
                    const updated = await apiFetch('/api/website-live/config', {
                        method: 'POST',
                        body: JSON.stringify(payload)
                    });
                    status = { ...status, ...updated };
                    syncModeButtons();
                    renderNextSetBanner();
                    stEl.textContent = '✅ Saved! Refreshing schedule...';
                    showToast('🌐 Website Live Push settings saved');
                    setTimeout(close, 500);
                } catch (e) {
                    stEl.textContent = `❌ Failed to save: ${e.message}`;
                }
            });
        }

        modalEl.querySelector('#input-web-push-url').value = status.endpointUrl || 'https://jkmclaren.com';
        modalEl.querySelector('#input-web-push-secret').value = '';
        modalEl.querySelector('#input-web-push-brave').value = '';
        modalEl.querySelector('#input-web-push-spotify-id').value = '';
        modalEl.querySelector('#input-web-push-spotify-secret').value = '';
        modalEl.querySelector('#web-push-modal-status').textContent = status.secretConfigured
            ? '✅ LIVE_PUSH_SECRET is configured locally'
            : '⚠️ LIVE_PUSH_SECRET not configured yet';
        modalEl.classList.add('is-open');
    }

    // ------------------------------------------------------------------------
    // Mode Switching & Push Lifecycle
    // ------------------------------------------------------------------------
    async function setPushMode(mode) {
        if (!['auto', 'on', 'off'].includes(mode)) return;
        status.mode = mode;
        syncModeButtons();
        renderNextSetBanner();

        try {
            const updated = await apiFetch('/api/website-live/config', {
                method: 'POST',
                body: JSON.stringify({ mode })
            });
            status = { ...status, ...updated };
            syncModeButtons();
            renderNextSetBanner();

            const label = mode === 'auto'
                ? 'AUTO (follows Airtable schedule)'
                : (mode === 'on' ? 'ON (always push when monitoring)' : 'OFF (local only)');
            showToast(`🌐 Website Live Push: ${label}`);

            // If switched to OFF while pushing live, cleanly finalize remote set
            if (mode === 'off' && status.isPushingLive) {
                const stopRes = await apiFetch('/api/website-live/stop', {
                    method: 'POST',
                    body: JSON.stringify({ durationSec: sessionTracker.sessionDurationSec || 0 })
                });
                if (stopRes?.status) status = { ...status, ...stopRes.status };
                syncModeButtons();
            } else if (mode === 'on' && sessionTracker.isRecording && !status.isPushingLive) {
                await triggerRemoteStartAndBackfill();
            }
        } catch (err) {
            console.warn('[LiveWebsiteSync] Mode update error:', err);
        }
    }

    function getTrackPushKey(trk) {
        return `${trk.id || ''}|${(trk.artist || '').toLowerCase()}|${(trk.title || '').toLowerCase()}|${trk.key || ''}|${trk.bpm || ''}|${trk.duration || 0}|${trk.artwork || ''}`;
    }

    async function pushTrackToWebsite(trk) {
        if (!trk || !trk.title) return;
        if (status.mode === 'off') return;
        if (status.mode === 'auto' && !status.liveScheduledShow) return;

        // Never push historical/stale SessionTracker tracks from before the live show
        if (trk.timestamp) {
            const ageMs = Date.now() - (Date.parse(trk.timestamp) || 0);
            if (ageMs > 60000) return;
        }

        const key = getTrackPushKey(trk);
        if (pushedTrackSignatures.has(key)) return;
        pushedTrackSignatures.add(key);

        try {
            const res = await apiFetch('/api/website-live/track', {
                method: 'POST',
                body: JSON.stringify({
                    id: trk.id,
                    artist: trk.artist,
                    title: trk.title,
                    key: trk.key && trk.key !== '—' ? trk.key : '',
                    bpm: trk.bpm && trk.bpm !== '--.-' ? parseFloat(trk.bpm) : null,
                    duration: trk.duration || 0,
                    artworkUrl: typeof trk.artwork === 'string' && trk.artwork.startsWith('http') ? trk.artwork : '',
                    deck: trk.deck || 1,
                    timestamp: trk.timestamp,
                    setDurationSec: sessionTracker.sessionDurationSec || 0
                })
            });
            if (res?.status) {
                status = { ...status, ...res.status };
                syncModeButtons();
                renderNextSetBanner();
            }
        } catch (err) {
            console.warn('[LiveWebsiteSync] Track push failed:', err);
        }
    }

    async function triggerRemoteStartAndBackfill() {
        if (status.mode === 'off') return;
        if (status.mode === 'auto' && !status.liveScheduledShow) return;

        try {
            const res = await apiFetch('/api/website-live/start', {
                method: 'POST',
                body: JSON.stringify({})
            });
            if (res?.status) {
                status = { ...status, ...res.status };
                syncModeButtons();
                renderNextSetBanner();
            }
            // Note: Do NOT backfill historical sessionTracker.tracks from localStorage here,
            // as pre-show cued/tested tracks would pollute the live setlist!
            // The hardware bridge (stagelinq-bridge.js) pushes real on-air tracks directly after 60s.
        } catch (err) {
            console.warn('[LiveWebsiteSync] Start push failed:', err);
        }
    }

    async function triggerRemoteStop() {
        if (!status.isPushingLive && !status.activeRemoteSetId) return;
        try {
            const res = await apiFetch('/api/website-live/stop', {
                method: 'POST',
                body: JSON.stringify({ durationSec: sessionTracker.sessionDurationSec || 0 })
            });
            if (res?.status) {
                status = { ...status, ...res.status };
                syncModeButtons();
                renderNextSetBanner();
            }
            pushedTrackSignatures.clear();
            if (res?.ok && res?.data?.archived) {
                showToast('📚 Live set archived into Set Tracklists on jkmclaren.com');
            }
        } catch (err) {
            console.warn('[LiveWebsiteSync] Stop push failed:', err);
        }
    }

    async function pollBridgeStatus() {
        try {
            const fresh = await apiFetch('/api/website-live/status');
            const isNowScheduledLive = Boolean(fresh?.liveScheduledShow);

            const wasPushing = Boolean(status.isPushingLive);
            status = { ...status, ...fresh };
            syncModeButtons();
            renderNextSetBanner();

            // AUTO MODE: Sync Web Console SessionTracker timer automatically when bridge auto-starts or auto-stops!
            if (status.mode === 'auto' && !status.isDemoMode) {
                if (!wasPushing && status.isPushingLive && !sessionTracker.isRecording) {
                    sessionTracker.startRecording();
                } else if (wasPushing && !status.isPushingLive && sessionTracker.isRecording) {
                    sessionTracker.stopRecording();
                }
            }

            // AUTO MODE: If a scheduled show window just ended while pushing live -> auto-archive!
            if (status.mode === 'auto' && wasScheduledLive && !isNowScheduledLive && status.isPushingLive) {
                await triggerRemoteStop();
                if (sessionTracker.isRecording) {
                    sessionTracker.stopRecording();
                }
            }
            wasScheduledLive = isNowScheduledLive;
        } catch (_) {}
    }

    // ------------------------------------------------------------------------
    // Wire DOM Controls & SessionTracker Events
    // ------------------------------------------------------------------------
    document.querySelectorAll('.web-push-seg-btn[data-webmode]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            setPushMode(btn.getAttribute('data-webmode'));
        });
    });

    document.querySelectorAll('.web-push-cfg-btn[data-open-webpush-cfg="1"]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            openConfigModal();
        });
    });

    document.querySelectorAll('[data-open-webpush-editor="1"]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            tracklistEditor.open();
        });
    });

    const bannerDemoBtn = document.getElementById('btn-banner-web-demo');
    if (bannerDemoBtn) {
        bannerDemoBtn.addEventListener('click', async (e) => {
            e.stopPropagation();
            const nextDemo = !status.isDemoMode;
            try {
                const res = await apiFetch('/api/website-live/demo', {
                    method: 'POST',
                    body: JSON.stringify({ enabled: nextDemo })
                });
                if (res?.status) status = { ...status, ...res.status };
                else status.isDemoMode = nextDemo;
                syncModeButtons();
                renderNextSetBanner();
                showToast(nextDemo ? '🧪 Demo ON — live track preview active on jkmclaren.com' : '🧪 Demo OFF — cleared back to standby');
            } catch (err) {
                showToast(`❌ Demo toggle failed: ${err.message}`);
            }
        });
    }

    const bannerVisBtn = document.getElementById('btn-banner-web-visible');
    if (bannerVisBtn) {
        bannerVisBtn.addEventListener('click', async (e) => {
            e.stopPropagation();
            const nextVisible = status.webVisible === false;
            try {
                const res = await apiFetch('/api/website-live/visibility', {
                    method: 'POST',
                    body: JSON.stringify({ visible: nextVisible })
                });
                if (res?.status) status = { ...status, ...res.status };
                else status.webVisible = nextVisible;
                syncModeButtons();
                showToast(nextVisible ? '👁️ Tracklist display ON on jkmclaren.com' : '🙈 Tracklist display HIDDEN on jkmclaren.com');
            } catch (err) {
                showToast(`❌ Failed to toggle web visibility: ${err.message}`);
            }
        });
    }

    const bannerClearBtn = document.getElementById('btn-banner-web-clear');
    if (bannerClearBtn) {
        bannerClearBtn.addEventListener('click', async (e) => {
            e.stopPropagation();
            if (!window.confirm('Clear & remove the active live tracklist from jkmclaren.com?')) return;
            try {
                const res = await apiFetch('/api/website-live/clear', {
                    method: 'POST',
                    body: JSON.stringify({ scope: 'live' })
                });
                if (res?.status) status = { ...status, ...res.status };
                pushedTrackSignatures.clear();
                syncModeButtons();
                renderNextSetBanner();
                showToast('🧹 Active live tracklist cleared from jkmclaren.com');
            } catch (err) {
                showToast(`❌ Clear failed: ${err.message}`);
            }
        });
    }

    const notchRescanBtn = document.getElementById('btn-notch-rescan');
    if (notchRescanBtn) {
        notchRescanBtn.addEventListener('click', () => {
            apiFetch('/api/website-live/refresh-schedule', { method: 'POST', body: '{}' }).catch(() => {});
            apiFetch('/api/bridge/scan', { method: 'POST', body: '{}' }).catch(() => {});
            pollBridgeStatus();
        });
    }

    const bannerMonitorBtn = document.getElementById('btn-banner-set-monitor');
    if (bannerMonitorBtn) {
        bannerMonitorBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const isRec = sessionTracker.toggleRecording();
            showToast(isRec ? '⏺ Set Monitoring Started' : '⏹ Set Monitoring Stopped & Archived');
        });
    }

    // Subscribe to SessionTracker state changes (Start / New Track / Stop)
    sessionTracker.addListener((metrics) => {
        syncMonitorButtons(metrics);

        const isRec = Boolean(metrics.isRecording && !metrics.isPaused);

        // Started recording
        if (isRec && !wasRecording) {
            wasRecording = true;
            pushedTrackSignatures.clear();
            triggerRemoteStartAndBackfill();
        }
        // Stopped recording (physical Stop button or toggle off!)
        else if (!metrics.isRecording && !metrics.isPaused && wasRecording) {
            wasRecording = false;
            triggerRemoteStop();
        }

        // AUTO-START: If in AUTO mode and a scheduled show is live right now and a new track arrives
        const tracks = metrics.tracks || [];
        if (tracks.length > 0) {
            const latest = tracks[tracks.length - 1];
            if (isRec) {
                pushTrackToWebsite(latest);
            } else if (status.mode === 'auto' && status.liveScheduledShow?.isExactLive) {
                // Auto-start set monitoring if the DJ started spinning during their scheduled show!
                const ageMs = Date.now() - (Date.parse(latest.timestamp) || 0);
                if (ageMs < 15000 && !sessionTracker.isPaused) {
                    sessionTracker.startRecording();
                }
            }
        }
    });

    // Initial render + periodic timers
    syncModeButtons();
    syncMonitorButtons(sessionTracker.getMetrics());
    pollBridgeStatus();

    setInterval(pollBridgeStatus, STATUS_POLL_MS);
    setInterval(renderNextSetBanner, COUNTDOWN_TICK_MS);
    setInterval(() => {
        if (status.isPushingLive && sessionTracker.isRecording) {
            apiFetch('/api/website-live/heartbeat', {
                method: 'POST',
                body: JSON.stringify({ setDurationSec: sessionTracker.sessionDurationSec || 0 })
            }).catch(() => {});
        }
    }, HEARTBEAT_MS);
}
