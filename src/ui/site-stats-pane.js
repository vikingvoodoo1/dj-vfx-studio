// ============================================================================
// DJ VFX STUDIO — WEBSITE VISITOR STATISTICS & WORLD MAP CONSOLE PANE
// (src/ui/site-stats-pane.js)
//
// Renders the dedicated `📊 Stats` tab (#pane-stats) showing:
//   - Genuine Visitors vs. VFX/Maintenance Tasks vs. Filtered Bots separation
//   - Time-series graphs across 24H, 7D, 30D, 3M, and 1Y
//   - Interactive HiDPI World Map plotting visitor lat/lon hotspots
//   - Country flags, Devices (Desktop/Mobile/Tablet/PWA), OS (iOS/Android/etc.),
//     Browsers, Click tracking, Referrers, and Recent Activity Feed
// ============================================================================

import '../styles/stats-pane.css';
import { WORLD_LANDMASSES, getCountryMeta } from './world-map-data.js';

const DEVICE_META = {
    desktop_web: { label: 'Desktop Web', icon: '🖥️', color: '#38bdf8' },
    mobile_web:  { label: 'Mobile Web',  icon: '📱', color: '#00ffcc' },
    tablet_web:  { label: 'Tablet Web',  icon: '📲', color: '#a855f7' },
    pwa_mobile:  { label: 'Mobile PWA',  icon: '⚡', color: '#ffaa00' },
    pwa_desktop: { label: 'Desktop PWA', icon: '⚡', color: '#f472b6' },
    service:     { label: 'VFX / API',   icon: '🛠️', color: '#ffbd4a' }
};

const OS_ICONS = {
    iOS: '🍎',
    iPadOS: '📲',
    Android: '🤖',
    macOS: '💻',
    Windows: '🪟',
    Linux: '🐧',
    ChromeOS: '🌐',
    Service: '🛠️',
    Other: '🔹'
};

const TASK_LABELS = {
    vfx_track_push: 'Live Track Push',
    vfx_heartbeat: 'Live Set Heartbeat',
    vfx_health_check: 'VFX Health Check',
    vfx_set_start: 'Live Set Start',
    vfx_set_stop: 'Live Set Stop & Archive',
    vfx_track_edit: 'Tracklist Edit',
    vfx_set_edit: 'Set Metadata Edit',
    vfx_visibility: 'Visibility Toggle',
    vfx_clear: 'Tracklist Clear',
    vfx_auth_check: 'Admin Auth Check',
    vfx_api_task: 'VFX API Call',
    vfx_automation: 'Automated Script',
    admin_browser: 'Admin Browser (?notrack=1)',
    admin_editor: 'Website Inline Editor',
    dev_preview: 'Local / Preview Dev'
};

const CLICK_CAT_LABELS = {
    mix_play: 'Mix Plays',
    store_link: 'Store Links',
    live_stream: 'Live Streams',
    tracklist: 'Tracklists',
    social: 'Socials',
    calendar: 'Calendar',
    booking: 'Bookings',
    nav: 'Navigation',
    outbound: 'Outbound',
    vfx_task: 'VFX Tasks'
};

function escHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function fmtNum(n) {
    const num = Number(n) || 0;
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 10000) return `${(num / 1000).toFixed(1)}K`;
    return num.toLocaleString();
}

function timeAgo(ts) {
    const diff = Math.max(0, Math.floor((Date.now() - Number(ts || 0)) / 1000));
    if (diff < 60) return `${diff}s ago`;
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return `${Math.floor(diff / 86400)}d ago`;
}

async function statsApiFetch(pathname, options = {}) {
    const urls = [`http://127.0.0.1:8080${pathname}`, pathname];
    let lastErr = null;
    for (const url of urls) {
        try {
            const res = await fetch(url, {
                headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
                ...options
            });
            const data = await res.json().catch(() => null);
            if (data) return data;
        } catch (err) {
            lastErr = err;
        }
    }
    throw lastErr || new Error('Could not reach local Studio Bridge (:8080)');
}

export function initSiteStatsPane({ showToast = () => {} } = {}) {
    const paneEl = document.getElementById('pane-stats');
    if (!paneEl) return null;

    let state = {
        range: '7d',
        trafficClass: 'visitor', // 'visitor' | 'internal' | 'bot'
        autoRefresh: true,
        isActive: false,
        loading: false,
        error: '',
        data: null,
        endpointUrl: 'https://jkmclaren.com',
        seriesVisible: {
            visitors: true,
            pageviews: true,
            clicks: true,
            tasks: true
        },
        chartHoverIdx: -1,
        mapHoverPin: null
    };

    let pollTimer = null;
    let mapScreenPins = [];
    let chartScreenPoints = [];

    // ------------------------------------------------------------------------
    // Shell DOM Skeleton (rendered once, dynamic sub-containers updated cleanly)
    // ------------------------------------------------------------------------
    paneEl.innerHTML = `
        <div class="stats-pane-root" id="stats-pane-root">
            <div class="stats-header-card">
                <div class="stats-header-top">
                    <div class="stats-title-wrap">
                        <span class="stats-title">📊 WEBSITE STATS</span>
                        <span class="stats-online-pill" id="stats-online-pill" title="Genuine visitors active in the last 5 minutes">
                            <span class="stats-online-dot"></span>
                            <span id="stats-online-count">0</span> ONLINE
                        </span>
                    </div>
                    <div class="stats-header-actions">
                        <button class="stats-action-btn warn" id="stats-btn-exclude-me" title="Open jkmclaren.com with ?notrack=1 so this browser's visits go to VFX & Maintenance instead of Genuine Visitors">🚫 Exclude Me</button>
                        <button class="stats-action-btn active" id="stats-btn-auto" title="Toggle 60s auto-refresh while Stats tab is open">⏱️ 60s</button>
                        <button class="stats-action-btn" id="stats-btn-refresh" title="Refresh website analytics now">↻</button>
                    </div>
                </div>

                <!-- Traffic Class Separation Bar -->
                <div class="stats-class-bar" id="stats-class-bar">
                    <button class="stats-class-pill active" data-class="visitor" title="Genuine human website visitors (bots & VFX maintenance excluded)">
                        <span>👥 Visitors</span>
                        <span class="stats-class-count" id="stats-cnt-visitor">0</span>
                    </button>
                    <button class="stats-class-pill" data-class="internal" title="VFX Studio pushes, heartbeats, health checks, dev previews & excluded admin visits">
                        <span>🛠️ VFX / Maint</span>
                        <span class="stats-class-count" id="stats-cnt-internal">0</span>
                    </button>
                    <button class="stats-class-pill" data-class="bot" title="Filtered search crawlers, social scrapers & uptime monitors">
                        <span>🤖 Bots</span>
                        <span class="stats-class-count" id="stats-cnt-bot">0</span>
                    </button>
                </div>

                <!-- Time Range Switcher -->
                <div class="stats-range-row">
                    <div class="stats-range-pills" id="stats-range-pills">
                        <button class="stats-range-btn" data-range="24h">24H</button>
                        <button class="stats-range-btn active" data-range="7d">7D</button>
                        <button class="stats-range-btn" data-range="30d">30D</button>
                        <button class="stats-range-btn" data-range="3m">3M</button>
                        <button class="stats-range-btn" data-range="1y">1Y</button>
                    </div>
                    <span class="stats-meta-stamp" id="stats-updated-stamp">Waiting…</span>
                </div>
            </div>

            <div id="stats-notice-slot"></div>

            <!-- KPI Strip -->
            <div class="stats-kpi-grid" id="stats-kpi-grid"></div>

            <!-- Interactive Time-Series Traffic Graph & World Map -->
            <div class="stats-charts-row" style="display:grid; gap:8px;">
                <div class="stats-card">
                    <div class="stats-card-head">
                        <div class="stats-card-title" id="stats-chart-title">📈 TRAFFIC BREAKDOWN</div>
                        <div class="stats-legend-chips" id="stats-chart-legend"></div>
                    </div>
                    <div class="stats-canvas-wrap">
                        <canvas class="stats-chart-canvas" id="stats-chart-canvas"></canvas>
                        <div class="stats-tooltip" id="stats-chart-tooltip"></div>
                    </div>
                </div>

                <!-- Interactive World Map with Visitor Hotspots -->
                <div class="stats-card">
                    <div class="stats-card-head">
                        <div class="stats-card-title">🌍 VISITOR WORLD MAP</div>
                        <span class="stats-meta-stamp" id="stats-map-pin-count">0 locations</span>
                    </div>
                    <div class="stats-canvas-wrap">
                        <canvas class="stats-map-canvas" id="stats-map-canvas"></canvas>
                        <div class="stats-tooltip" id="stats-map-tooltip"></div>
                    </div>
                </div>
            </div>

            <!-- Countries + Devices & OS -->
            <div class="stats-two-col">
                <div class="stats-card">
                    <div class="stats-card-head">
                        <div class="stats-card-title">🏳️ TOP COUNTRIES</div>
                    </div>
                    <div class="stats-bar-list" id="stats-countries-list"></div>
                </div>

                <div class="stats-card">
                    <div class="stats-card-head">
                        <div class="stats-card-title">📱 DEVICES &amp; OS</div>
                    </div>
                    <div id="stats-devices-body"></div>
                </div>
            </div>

            <!-- Clicks & Referrers -->
            <div class="stats-two-col">
                <div class="stats-card">
                    <div class="stats-card-head">
                        <div class="stats-card-title" id="stats-clicks-title">🖱️ WHAT VISITORS CLICK</div>
                    </div>
                    <div class="stats-bar-list" id="stats-clicks-list"></div>
                </div>

                <div class="stats-card">
                    <div class="stats-card-head">
                        <div class="stats-card-title">🔗 SOURCES &amp; BROWSERS</div>
                    </div>
                    <div class="stats-bar-list" id="stats-sources-list"></div>
                </div>
            </div>

            <!-- VFX Maintenance Breakdown Card (shown in Maintenance view or when tasks exist) -->
            <div class="stats-card" id="stats-maint-card" style="display:none;">
                <div class="stats-card-head">
                    <div class="stats-card-title" style="color:#ffbd4a;">🛠️ VFX MAINTENANCE &amp; WEB TASKS (EXCLUDED)</div>
                </div>
                <div class="stats-bar-list" id="stats-maint-list"></div>
            </div>

            <!-- Live Recent Activity Feed -->
            <div class="stats-card">
                <div class="stats-card-head">
                    <div class="stats-card-title">⚡ RECENT ACTIVITY FEED</div>
                    <span class="stats-meta-stamp" id="stats-feed-label">Latest events</span>
                </div>
                <div class="stats-feed-list" id="stats-feed-list"></div>
            </div>

            <!-- Footer Tools -->
            <div class="stats-footer-tools">
                <span class="stats-meta-stamp" id="stats-footer-note">Cookie-free • Cloudflare Edge Geo • No IPs stored</span>
                <div style="display:flex; gap:4px;">
                    <button class="stats-action-btn" id="stats-btn-purge-internal" title="Clear VFX / Maintenance logs only (keeps genuine visitors intact)">🧹 Clear Maint</button>
                    <button class="stats-action-btn" id="stats-btn-purge-bots" title="Clear filtered bot logs only">🧹 Clear Bots</button>
                </div>
            </div>
        </div>
    `;

    // DOM Refs
    const onlineCountEl = paneEl.querySelector('#stats-online-count');
    const updatedStampEl = paneEl.querySelector('#stats-updated-stamp');
    const noticeSlotEl = paneEl.querySelector('#stats-notice-slot');
    const kpiGridEl = paneEl.querySelector('#stats-kpi-grid');
    const chartTitleEl = paneEl.querySelector('#stats-chart-title');
    const chartLegendEl = paneEl.querySelector('#stats-chart-legend');
    const chartCanvas = paneEl.querySelector('#stats-chart-canvas');
    const chartTooltip = paneEl.querySelector('#stats-chart-tooltip');
    const mapPinCountEl = paneEl.querySelector('#stats-map-pin-count');
    const mapCanvas = paneEl.querySelector('#stats-map-canvas');
    const mapTooltip = paneEl.querySelector('#stats-map-tooltip');
    const countriesListEl = paneEl.querySelector('#stats-countries-list');
    const devicesBodyEl = paneEl.querySelector('#stats-devices-body');
    const clicksTitleEl = paneEl.querySelector('#stats-clicks-title');
    const clicksListEl = paneEl.querySelector('#stats-clicks-list');
    const sourcesListEl = paneEl.querySelector('#stats-sources-list');
    const maintCardEl = paneEl.querySelector('#stats-maint-card');
    const maintListEl = paneEl.querySelector('#stats-maint-list');
    const feedListEl = paneEl.querySelector('#stats-feed-list');
    const feedLabelEl = paneEl.querySelector('#stats-feed-label');
    const btnAuto = paneEl.querySelector('#stats-btn-auto');
    const btnRefresh = paneEl.querySelector('#stats-btn-refresh');
    const btnExcludeMe = paneEl.querySelector('#stats-btn-exclude-me');
    const btnPurgeInternal = paneEl.querySelector('#stats-btn-purge-internal');
    const btnPurgeBots = paneEl.querySelector('#stats-btn-purge-bots');

    // ------------------------------------------------------------------------
    // HiDPI Canvas Sizing Helper
    // ------------------------------------------------------------------------
    function prepCanvas(canvas, fallbackHeight) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const cssWidth = Math.max(240, canvas.parentElement?.clientWidth || 470);
        const cssHeight = Math.max(120, canvas.clientHeight || fallbackHeight);
        if (canvas.width !== Math.round(cssWidth * dpr) || canvas.height !== Math.round(cssHeight * dpr)) {
            canvas.width = Math.round(cssWidth * dpr);
            canvas.height = Math.round(cssHeight * dpr);
        }
        const ctx = canvas.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        return { ctx, w: cssWidth, h: cssHeight };
    }

    // ------------------------------------------------------------------------
    // Draw Interactive Traffic Time-Series Graph
    // ------------------------------------------------------------------------
    function drawTrafficChart() {
        const { ctx, w, h } = prepCanvas(chartCanvas, 158);
        ctx.clearRect(0, 0, w, h);

        const timeline = state.data?.timeline || [];
        const isInternal = state.trafficClass === 'internal';
        const isBot = state.trafficClass === 'bot';

        const padL = 32;
        const padR = 10;
        const padT = 14;
        const padB = 22;
        const plotW = Math.max(10, w - padL - padR);
        const plotH = Math.max(10, h - padT - padB);

        // Background subtle gradient
        const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
        bgGrad.addColorStop(0, '#0c101b');
        bgGrad.addColorStop(1, '#070910');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);

        if (!timeline.length) {
            ctx.fillStyle = '#64748b';
            ctx.font = '600 10px -apple-system, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('No data in selected period yet', w / 2, h / 2);
            chartScreenPoints = [];
            return;
        }

        // Determine active series
        const seriesDefs = isInternal
            ? [
                { key: 'tasks', label: 'VFX Tasks', color: '#ffaa00', fill: 'rgba(255,170,0,0.16)' },
                { key: 'pageviews', label: 'Admin Views', color: '#00ffcc', fill: 'rgba(0,255,204,0.12)' }
            ]
            : isBot
                ? [{ key: 'pageviews', label: 'Bot Hits', color: '#c084fc', fill: 'rgba(192,132,252,0.18)' }]
                : [
                    { key: 'pageviews', label: 'Pageviews', color: '#ffbd4a', fill: 'rgba(255,189,74,0.12)' },
                    { key: 'visitors', label: 'Visitors', color: '#00ffcc', fill: 'rgba(0,255,204,0.18)' },
                    { key: 'clicks', label: 'Clicks', color: '#ff4fd8', fill: 'rgba(255,79,216,0.10)' }
                ];

        const activeSeries = seriesDefs.filter((s) => state.seriesVisible[s.key] !== false);
        let maxVal = 4;
        for (const pt of timeline) {
            for (const s of activeSeries) {
                const v = Number(pt[s.key]) || 0;
                if (v > maxVal) maxVal = v;
            }
        }
        // Nice rounded Y ceiling
        const niceCeil = maxVal <= 5 ? 5 : Math.ceil(maxVal / 5) * 5;

        // Horizontal gridlines + Y labels
        const steps = 4;
        ctx.font = '600 8.5px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        for (let i = 0; i <= steps; i++) {
            const frac = i / steps;
            const y = padT + plotH - frac * plotH;
            ctx.strokeStyle = i === 0 ? 'rgba(148,163,184,0.22)' : 'rgba(148,163,184,0.09)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(padL, y);
            ctx.lineTo(padL + plotW, y);
            ctx.stroke();

            const val = Math.round(niceCeil * frac);
            ctx.fillStyle = '#64748b';
            ctx.fillText(fmtNum(val), padL - 5, y);
        }

        const n = timeline.length;
        const xFor = (i) => (n === 1 ? padL + plotW / 2 : padL + (i / (n - 1)) * plotW);
        const yFor = (val) => padT + plotH - (Math.max(0, val) / niceCeil) * plotH;

        chartScreenPoints = timeline.map((pt, i) => ({
            idx: i,
            x: xFor(i),
            bucket: pt
        }));

        // On-Air Live Set highlight bands (when livePageviews > 0 in genuine view)
        if (!isInternal && !isBot) {
            const colW = Math.max(4, plotW / Math.max(n, 1));
            for (let i = 0; i < n; i++) {
                if ((timeline[i].livePageviews || 0) > 0) {
                    ctx.fillStyle = 'rgba(16, 185, 129, 0.12)';
                    ctx.fillRect(xFor(i) - colW / 2, padT, colW, plotH);
                }
            }
        }

        // Draw each series (area + smooth polyline)
        for (const s of activeSeries) {
            ctx.beginPath();
            for (let i = 0; i < n; i++) {
                const x = xFor(i);
                const y = yFor(Number(timeline[i][s.key]) || 0);
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.strokeStyle = s.color;
            ctx.lineWidth = s.key === 'visitors' || s.key === 'tasks' ? 2 : 1.5;
            ctx.lineJoin = 'round';
            ctx.stroke();

            // Fill under line
            ctx.lineTo(xFor(n - 1), padT + plotH);
            ctx.lineTo(xFor(0), padT + plotH);
            ctx.closePath();
            ctx.fillStyle = s.fill;
            ctx.fill();

            // Dots when bucket count is modest (24h, 7d, 30d)
            if (n <= 31) {
                ctx.fillStyle = s.color;
                for (let i = 0; i < n; i++) {
                    const v = Number(timeline[i][s.key]) || 0;
                    if (v > 0) {
                        ctx.beginPath();
                        ctx.arc(xFor(i), yFor(v), 2.2, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
            }
        }

        // X-Axis Labels (smart stride so labels never overlap)
        const maxLabels = 6;
        const stride = Math.max(1, Math.ceil(n / maxLabels));
        ctx.fillStyle = '#7c8499';
        ctx.font = '600 8px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        for (let i = 0; i < n; i += stride) {
            ctx.fillText(timeline[i].label, xFor(i), padT + plotH + 6);
        }
        if ((n - 1) % stride !== 0 && n > 1) {
            ctx.textAlign = 'right';
            ctx.fillText(timeline[n - 1].label, padL + plotW, padT + plotH + 6);
        }

        // Hover crosshair
        if (state.chartHoverIdx >= 0 && state.chartHoverIdx < n) {
            const hx = xFor(state.chartHoverIdx);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
            ctx.lineWidth = 1;
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.moveTo(hx, padT);
            ctx.lineTo(hx, padT + plotH);
            ctx.stroke();
            ctx.setLineDash([]);

            for (const s of activeSeries) {
                const v = Number(timeline[state.chartHoverIdx][s.key]) || 0;
                const hy = yFor(v);
                ctx.fillStyle = '#090b12';
                ctx.beginPath();
                ctx.arc(hx, hy, 4.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = s.color;
                ctx.lineWidth = 2;
                ctx.stroke();
            }
        }
    }

    // ------------------------------------------------------------------------
    // Draw Interactive World Map with Visitor Hotspots
    // ------------------------------------------------------------------------
    function drawWorldMap() {
        const { ctx, w, h } = prepCanvas(mapCanvas, 214);
        ctx.clearRect(0, 0, w, h);

        // Deep dark ocean background
        const oceanGrad = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, w * 0.65);
        oceanGrad.addColorStop(0, '#0d1628');
        oceanGrad.addColorStop(1, '#060a12');
        ctx.fillStyle = oceanGrad;
        ctx.fillRect(0, 0, w, h);

        // Equirectangular projection bounds (trim empty Antarctica for crisp layout)
        const minLon = -180;
        const maxLon = 180;
        const maxLat = 82;
        const minLat = -56;
        const project = (lon, lat) => {
            const x = ((lon - minLon) / (maxLon - minLon)) * w;
            const y = ((maxLat - lat) / (maxLat - minLat)) * h;
            return [x, y];
        };

        // Subtle Lat/Lon Graticule
        ctx.strokeStyle = 'rgba(96, 165, 250, 0.08)';
        ctx.lineWidth = 0.75;
        for (let lon = -150; lon <= 150; lon += 30) {
            const [x] = project(lon, 0);
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
            ctx.stroke();
        }
        for (let lat = -30; lat <= 60; lat += 30) {
            const [, y] = project(0, lat);
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
            ctx.stroke();
        }
        // Equator accent
        const [, eqY] = project(0, 0);
        ctx.strokeStyle = 'rgba(0, 255, 204, 0.12)';
        ctx.beginPath();
        ctx.moveTo(0, eqY);
        ctx.lineTo(w, eqY);
        ctx.stroke();

        // Landmass Polygons
        ctx.fillStyle = '#182438';
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.34)';
        ctx.lineWidth = 0.85;
        ctx.lineJoin = 'round';
        for (const poly of WORLD_LANDMASSES) {
            if (!poly.length) continue;
            ctx.beginPath();
            for (let i = 0; i < poly.length; i++) {
                const [px, py] = project(poly[i][0], poly[i][1]);
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }

        // Plot Visitor Hotspots from Cloudflare request.cf
        const pins = state.data?.worldMap || [];
        const pinColor = state.trafficClass === 'internal'
            ? { core: '#ffbd4a', glow: 'rgba(255, 170, 0, 0.5)' }
            : state.trafficClass === 'bot'
                ? { core: '#c084fc', glow: 'rgba(192, 132, 252, 0.5)' }
                : { core: '#00ffcc', glow: 'rgba(0, 255, 204, 0.55)' };

        const maxHits = pins.reduce((m, p) => Math.max(m, (p.visits || 0) + (p.clicks || 0)), 1);
        mapScreenPins = [];

        // Draw smaller pins first so biggest hotspots sit crisply on top
        const ordered = [...pins].sort((a, b) => ((a.visits || 0) + (a.clicks || 0)) - ((b.visits || 0) + (b.clicks || 0)));
        for (const pin of ordered) {
            if (!Number.isFinite(pin.lat) || !Number.isFinite(pin.lon)) continue;
            const [x, y] = project(pin.lon, pin.lat);
            if (x < 0 || x > w || y < 0 || y > h) continue;

            const weight = Math.max(1, (pin.visits || 0) + (pin.clicks || 0));
            const norm = Math.log10(weight + 1) / Math.log10(maxHits + 1);
            const r = 3 + norm * 6.5;
            const isHovered = state.mapHoverPin && state.mapHoverPin.lat === pin.lat && state.mapHoverPin.lon === pin.lon;

            // Outer glow halo
            const haloR = isHovered ? r * 3.2 : r * 2.4;
            const rad = ctx.createRadialGradient(x, y, 0.5, x, y, haloR);
            rad.addColorStop(0, pinColor.glow);
            rad.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = rad;
            ctx.beginPath();
            ctx.arc(x, y, haloR, 0, Math.PI * 2);
            ctx.fill();

            // Crisp ring on hovered or top pin
            if (isHovered) {
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 1.4;
                ctx.beginPath();
                ctx.arc(x, y, r + 3, 0, Math.PI * 2);
                ctx.stroke();
            }

            // Core dot
            ctx.fillStyle = isHovered ? '#ffffff' : pinColor.core;
            ctx.beginPath();
            ctx.arc(x, y, isHovered ? r + 0.8 : Math.max(2.4, r * 0.68), 0, Math.PI * 2);
            ctx.fill();

            mapScreenPins.push({ x, y, r: Math.max(8, r + 4), pin });
        }

        if (!pins.length) {
            ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
            ctx.font = '600 9.5px -apple-system, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('Visitor locations will light up here as traffic arrives', w / 2, h - 14);
        }
    }

    // ------------------------------------------------------------------------
    // Render Full Dashboard from state.data
    // ------------------------------------------------------------------------
    function renderAll() {
        const d = state.data;

        // Traffic class pill states + counts
        paneEl.querySelectorAll('.stats-class-pill').forEach((btn) => {
            btn.classList.toggle('active', btn.getAttribute('data-class') === state.trafficClass);
        });
        paneEl.querySelectorAll('.stats-range-btn').forEach((btn) => {
            btn.classList.toggle('active', btn.getAttribute('data-range') === state.range);
        });

        if (state.error) {
            noticeSlotEl.innerHTML = `<div class="stats-banner-notice error">⚠️ ${escHtml(state.error)}</div>`;
        } else if (d && d.configured === false) {
            noticeSlotEl.innerHTML = `<div class="stats-banner-notice">🔌 Cloudflare Analytics not active yet — deploy the updated website Worker to start collecting visitor data.</div>`;
        } else if (state.trafficClass === 'internal') {
            noticeSlotEl.innerHTML = `<div class="stats-banner-notice">🛠️ Showing <strong>VFX Studio maintenance tasks, live track pushes &amp; excluded admin visits</strong>. These are kept 100% separate from your genuine visitors.</div>`;
        } else if (state.trafficClass === 'bot') {
            noticeSlotEl.innerHTML = `<div class="stats-banner-notice">🤖 Showing <strong>filtered crawlers, scrapers &amp; automated probes</strong>. Automatically excluded from genuine audience metrics.</div>`;
        } else {
            noticeSlotEl.innerHTML = '';
        }

        if (!d) return;

        const tb = d.trafficBreakdown || {};
        const vCount = (tb.visitor?.pageviews || 0);
        const iCount = (tb.internal?.tasks || 0) + (tb.internal?.pageviews || 0);
        const bCount = (tb.bot?.pageviews || 0) + (tb.bot?.clicks || 0);
        paneEl.querySelector('#stats-cnt-visitor').textContent = fmtNum(vCount);
        paneEl.querySelector('#stats-cnt-internal').textContent = fmtNum(iCount);
        paneEl.querySelector('#stats-cnt-bot').textContent = fmtNum(bCount);

        onlineCountEl.textContent = fmtNum(d.kpis?.onlineNow || 0);
        updatedStampEl.textContent = d.generatedAt
            ? `Updated ${new Date(d.generatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`
            : '';

        // KPI Cards
        const k = d.kpis || {};
        const topCountryMeta = getCountryMeta(k.topCountry);
        if (state.trafficClass === 'internal') {
            kpiGridEl.innerHTML = `
                <div class="stats-kpi-card">
                    <span class="stats-kpi-label">VFX Tasks</span>
                    <span class="stats-kpi-val amber">${fmtNum(k.tasks)}</span>
                    <span class="stats-kpi-sub">Pushes &amp; Checks</span>
                </div>
                <div class="stats-kpi-card">
                    <span class="stats-kpi-label">Admin Views</span>
                    <span class="stats-kpi-val cyan">${fmtNum(k.pageviews)}</span>
                    <span class="stats-kpi-sub">Excluded visits</span>
                </div>
                <div class="stats-kpi-card">
                    <span class="stats-kpi-label">Admin Clicks</span>
                    <span class="stats-kpi-val pink">${fmtNum(k.clicks)}</span>
                    <span class="stats-kpi-sub">Excluded clicks</span>
                </div>
                <div class="stats-kpi-card">
                    <span class="stats-kpi-label">Genuine Safe</span>
                    <span class="stats-kpi-val blue">${fmtNum(tb.visitor?.uniqueVisitors || 0)}</span>
                    <span class="stats-kpi-sub">Isolated visitors</span>
                </div>
            `;
        } else {
            const clickRate = k.uniqueVisitors > 0 ? (k.clicks / k.uniqueVisitors).toFixed(1) : '0.0';
            kpiGridEl.innerHTML = `
                <div class="stats-kpi-card">
                    <span class="stats-kpi-label">Unique Visitors</span>
                    <span class="stats-kpi-val cyan">${fmtNum(k.uniqueVisitors)}</span>
                    <span class="stats-kpi-sub">${escHtml(d.rangeLabel || state.range.toUpperCase())}</span>
                </div>
                <div class="stats-kpi-card">
                    <span class="stats-kpi-label">Pageviews</span>
                    <span class="stats-kpi-val amber">${fmtNum(k.pageviews)}</span>
                    <span class="stats-kpi-sub">${k.liveSetPageviews > 0 ? `🎙️ ${fmtNum(k.liveSetPageviews)} On-Air` : 'Site loads'}</span>
                </div>
                <div class="stats-kpi-card">
                    <span class="stats-kpi-label">Total Clicks</span>
                    <span class="stats-kpi-val pink">${fmtNum(k.clicks)}</span>
                    <span class="stats-kpi-sub">${clickRate} clicks / visitor</span>
                </div>
                <div class="stats-kpi-card">
                    <span class="stats-kpi-label">Countries</span>
                    <span class="stats-kpi-val blue">${fmtNum(k.countriesCount)}</span>
                    <span class="stats-kpi-sub">${k.topCountry && k.topCountry !== '—' ? `Top: ${topCountryMeta.flag} ${topCountryMeta.code}` : 'No geo yet'}</span>
                </div>
            `;
        }

        // Chart Legend Chips
        chartTitleEl.textContent = state.trafficClass === 'internal'
            ? `🛠️ VFX & MAINTENANCE ACTIVITY (${state.range.toUpperCase()})`
            : state.trafficClass === 'bot'
                ? `🤖 FILTERED BOT TRAFFIC (${state.range.toUpperCase()})`
                : `📈 VISITOR TRAFFIC (${state.range.toUpperCase()})`;

        const legendItems = state.trafficClass === 'internal'
            ? [
                { key: 'tasks', label: 'Tasks', color: '#ffaa00' },
                { key: 'pageviews', label: 'Admin', color: '#00ffcc' }
            ]
            : state.trafficClass === 'bot'
                ? [{ key: 'pageviews', label: 'Bots', color: '#c084fc' }]
                : [
                    { key: 'visitors', label: 'Visitors', color: '#00ffcc' },
                    { key: 'pageviews', label: 'Views', color: '#ffbd4a' },
                    { key: 'clicks', label: 'Clicks', color: '#ff4fd8' }
                ];

        chartLegendEl.innerHTML = legendItems
            .map(
                (it) => `
                <button class="stats-chip ${state.seriesVisible[it.key] !== false ? 'active' : ''}" data-series="${it.key}">
                    <span class="stats-chip-dot" style="background:${it.color};"></span>
                    ${it.label}
                </button>`
            )
            .join('');

        chartLegendEl.querySelectorAll('.stats-chip').forEach((chip) => {
            chip.addEventListener('click', () => {
                const kName = chip.getAttribute('data-series');
                state.seriesVisible[kName] = state.seriesVisible[kName] === false;
                chip.classList.toggle('active', state.seriesVisible[kName]);
                drawTrafficChart();
            });
        });

        drawTrafficChart();

        // World Map
        const pins = d.worldMap || [];
        mapPinCountEl.textContent = `${pins.length} ${pins.length === 1 ? 'location' : 'locations'}`;
        drawWorldMap();

        // Top Countries
        const countries = d.countries || [];
        const totalCountryHits = countries.reduce((s, c) => s + (c.hits || 0), 0) || 1;
        if (!countries.length) {
            countriesListEl.innerHTML = '<div class="stats-empty-msg">No country data yet</div>';
        } else {
            countriesListEl.innerHTML = countries
                .slice(0, 12)
                .map((c) => {
                    const meta = getCountryMeta(c.code);
                    const pct = Math.round(((c.hits || 0) / totalCountryHits) * 100);
                    return `
                        <div class="stats-bar-row">
                            <div class="stats-bar-row-top">
                                <span class="stats-bar-label"><span>${meta.flag}</span><span>${escHtml(meta.name)}</span></span>
                                <span class="stats-bar-num">${fmtNum(c.hits)} (${pct}%)</span>
                            </div>
                            <div class="stats-bar-track"><div class="stats-bar-fill" style="width:${Math.max(3, pct)}%;"></div></div>
                        </div>`;
                })
                .join('');
        }

        // Devices & OS Breakdown (explicit Desktop Web, Mobile Web, iOS, Android)
        const devMap = new Map((d.devices || []).map((x) => [x.key, x.hits || 0]));
        const totalDev = Array.from(devMap.values()).reduce((s, v) => s + v, 0);
        const osRows = d.os || [];
        const totalOs = osRows.reduce((s, x) => s + (x.hits || 0), 0) || 1;

        if (totalDev === 0 && !osRows.length) {
            devicesBodyEl.innerHTML = '<div class="stats-empty-msg">No device data yet</div>';
        } else {
            const devOrder = ['desktop_web', 'mobile_web', 'tablet_web', 'pwa_mobile', 'pwa_desktop', 'service'];
            const stackedSegs = devOrder
                .filter((kName) => (devMap.get(kName) || 0) > 0)
                .map((kName) => {
                    const pct = ((devMap.get(kName) || 0) / Math.max(1, totalDev)) * 100;
                    const meta = DEVICE_META[kName] || { label: kName, color: '#64748b' };
                    return `<div class="stats-device-seg" style="width:${pct}%; background:${meta.color};" title="${meta.label}: ${Math.round(pct)}%"></div>`;
                })
                .join('');

            const deskHits = (devMap.get('desktop_web') || 0) + (devMap.get('pwa_desktop') || 0);
            const mobHits = (devMap.get('mobile_web') || 0) + (devMap.get('pwa_mobile') || 0);
            const tabHits = devMap.get('tablet_web') || 0;
            const osByName = new Map(osRows.map((x) => [x.key, x.hits || 0]));
            const iosHits = (osByName.get('iOS') || 0) + (osByName.get('iPadOS') || 0);
            const androidHits = osByName.get('Android') || 0;

            const osBarsHtml = osRows
                .slice(0, 6)
                .map((o) => {
                    const pct = Math.round(((o.hits || 0) / totalOs) * 100);
                    return `
                        <div class="stats-bar-row">
                            <div class="stats-bar-row-top">
                                <span class="stats-bar-label"><span>${OS_ICONS[o.key] || '🔹'}</span><span>${escHtml(o.key)}</span></span>
                                <span class="stats-bar-num">${fmtNum(o.hits)} (${pct}%)</span>
                            </div>
                            <div class="stats-bar-track"><div class="stats-bar-fill blue" style="width:${Math.max(3, pct)}%;"></div></div>
                        </div>`;
                })
                .join('');

            devicesBodyEl.innerHTML = `
                <div class="stats-device-stacked">${stackedSegs}</div>
                <div class="stats-pill-grid">
                    <div class="stats-mini-pill"><span>🖥️ Desktop</span><strong>${fmtNum(deskHits)}</strong></div>
                    <div class="stats-mini-pill"><span>📱 Mobile</span><strong>${fmtNum(mobHits)}</strong></div>
                    <div class="stats-mini-pill"><span>🍎 iOS</span><strong>${fmtNum(iosHits)}</strong></div>
                    <div class="stats-mini-pill"><span>🤖 Android</span><strong>${fmtNum(androidHits)}</strong></div>
                </div>
                ${tabHits > 0 ? `<div style="font-size:7.5px;color:#94a3b8;margin-bottom:5px;">📲 Tablet Web: <strong>${fmtNum(tabHits)}</strong></div>` : ''}
                <div class="stats-bar-list" style="max-height:92px;">${osBarsHtml}</div>
            `;
        }

        // Top Clicks
        const clicks = d.topClicks || [];
        const totalClickHits = clicks.reduce((s, c) => s + (c.hits || 0), 0) || 1;
        clicksTitleEl.textContent = state.trafficClass === 'internal' ? '🖱️ ADMIN CLICKS' : '🖱️ WHAT VISITORS CLICK';
        if (!clicks.length) {
            clicksListEl.innerHTML = '<div class="stats-empty-msg">No click events recorded yet</div>';
        } else {
            clicksListEl.innerHTML = clicks
                .slice(0, 12)
                .map((cl) => {
                    const pct = Math.round(((cl.hits || 0) / totalClickHits) * 100);
                    const catLabel = CLICK_CAT_LABELS[cl.category] || cl.category || 'click';
                    return `
                        <div class="stats-bar-row">
                            <div class="stats-bar-row-top">
                                <span class="stats-bar-label">
                                    <span class="stats-cat-tag ${escHtml(cl.category)}">${escHtml(catLabel)}</span>
                                    <span title="${escHtml(cl.label)}">${escHtml(cl.label)}</span>
                                </span>
                                <span class="stats-bar-num">${fmtNum(cl.hits)}</span>
                            </div>
                            <div class="stats-bar-track"><div class="stats-bar-fill pink" style="width:${Math.max(4, pct)}%;"></div></div>
                        </div>`;
                })
                .join('');
        }

        // Referrers + Browsers
        const refs = d.referrers || [];
        const browsers = d.browsers || [];
        const totalRef = refs.reduce((s, r) => s + (r.hits || 0), 0) || 1;
        const totalBr = browsers.reduce((s, b) => s + (b.hits || 0), 0) || 1;

        if (!refs.length && !browsers.length) {
            sourcesListEl.innerHTML = '<div class="stats-empty-msg">No source or browser data yet</div>';
        } else {
            const refHtml = refs.slice(0, 6).map((r) => {
                const pct = Math.round(((r.hits || 0) / totalRef) * 100);
                return `
                    <div class="stats-bar-row">
                        <div class="stats-bar-row-top">
                            <span class="stats-bar-label">🔗 ${escHtml(r.host)}</span>
                            <span class="stats-bar-num">${fmtNum(r.hits)} (${pct}%)</span>
                        </div>
                        <div class="stats-bar-track"><div class="stats-bar-fill amber" style="width:${Math.max(4, pct)}%;"></div></div>
                    </div>`;
            }).join('');

            const brHtml = browsers.slice(0, 5).map((b) => {
                const pct = Math.round(((b.hits || 0) / totalBr) * 100);
                return `
                    <div class="stats-bar-row">
                        <div class="stats-bar-row-top">
                            <span class="stats-bar-label">🧭 ${escHtml(b.key)}</span>
                            <span class="stats-bar-num">${fmtNum(b.hits)} (${pct}%)</span>
                        </div>
                        <div class="stats-bar-track"><div class="stats-bar-fill blue" style="width:${Math.max(4, pct)}%;"></div></div>
                    </div>`;
            }).join('');

            sourcesListEl.innerHTML = `
                ${refHtml}
                ${brHtml ? `<div style="margin-top:5px;padding-top:4px;border-top:1px solid #1f2433;font-size:7.5px;color:#7c8499;font-weight:800;letter-spacing:0.5px;">BROWSERS</div>${brHtml}` : ''}
            `;
        }

        // VFX Maintenance Breakdown Card
        const tasks = d.internalTasks || [];
        if (state.trafficClass === 'internal' || tasks.length > 0) {
            maintCardEl.style.display = state.trafficClass === 'internal' ? 'block' : 'none';
            if (state.trafficClass === 'internal') {
                const totalTasks = tasks.reduce((s, t) => s + (t.hits || 0), 0) || 1;
                maintListEl.innerHTML = !tasks.length
                    ? '<div class="stats-empty-msg">No VFX maintenance tasks recorded in this window</div>'
                    : tasks
                        .map((t) => {
                            const pct = Math.round(((t.hits || 0) / totalTasks) * 100);
                            const nice = TASK_LABELS[t.key] || t.label || t.key;
                            return `
                                <div class="stats-bar-row">
                                    <div class="stats-bar-row-top">
                                        <span class="stats-bar-label">🛠️ ${escHtml(nice)}</span>
                                        <span class="stats-bar-num">${fmtNum(t.hits)} (${pct}%)</span>
                                    </div>
                                    <div class="stats-bar-track"><div class="stats-bar-fill amber" style="width:${Math.max(4, pct)}%;"></div></div>
                                </div>`;
                        })
                        .join('');
            }
        } else {
            maintCardEl.style.display = 'none';
        }

        // Live Recent Activity Feed
        const feed = d.recentEvents || [];
        feedLabelEl.textContent = `${feed.length} latest`;
        if (!feed.length) {
            feedListEl.innerHTML = '<div class="stats-empty-msg">Waiting for live activity…</div>';
        } else {
            feedListEl.innerHTML = feed
                .slice(0, 20)
                .map((ev) => {
                    const cMeta = getCountryMeta(ev.country);
                    const loc = ev.city ? `${ev.city}, ${cMeta.code}` : cMeta.name;
                    const osIcon = OS_ICONS[ev.os] || '🔹';
                    let mainText = `Viewed ${ev.path || '/'}`;
                    let rowCls = '';
                    if (ev.eventType === 'click') {
                        mainText = `Clicked: ${ev.clickLabel || ev.clickCategory || 'Link'}`;
                        rowCls = 'click';
                    } else if (ev.eventType === 'task') {
                        mainText = `Task: ${TASK_LABELS[ev.internalReason] || ev.clickLabel || ev.internalReason}`;
                        rowCls = 'task';
                    }
                    const liveBadge = ev.isLiveSet ? ' 🎙️' : '';
                    return `
                        <div class="stats-feed-row ${rowCls}">
                            <span class="stats-feed-left" title="${escHtml(mainText)} • ${escHtml(loc)} (${escHtml(ev.os)} / ${escHtml(ev.browser)})">
                                <span>${cMeta.flag}</span>
                                <span>${osIcon}</span>
                                <span>${escHtml(mainText)}${liveBadge}</span>
                            </span>
                            <span class="stats-feed-right">
                                <span>${escHtml(loc)}</span>
                                <span>${timeAgo(ev.ts)}</span>
                            </span>
                        </div>`;
                })
                .join('');
        }
    }

    // ------------------------------------------------------------------------
    // Data Fetching & Polling Lifecycle
    // ------------------------------------------------------------------------
    async function fetchStats({ silent = false } = {}) {
        if (state.loading) return;
        state.loading = true;
        if (!silent) {
            btnRefresh.textContent = '…';
            updatedStampEl.textContent = 'Syncing…';
        }
        try {
            const res = await statsApiFetch(
                `/api/website-stats/summary?range=${encodeURIComponent(state.range)}&class=${encodeURIComponent(state.trafficClass)}`
            );
            if (res.endpointUrl) state.endpointUrl = res.endpointUrl;
            if (!res.ok) {
                state.error = res.error || 'Could not load website analytics';
            } else {
                state.error = '';
                state.data = res;
            }
        } catch (err) {
            state.error = err?.message || 'Bridge unavailable';
        } finally {
            state.loading = false;
            btnRefresh.textContent = '↻';
            renderAll();
        }
    }

    function syncPollTimer() {
        if (pollTimer) {
            clearInterval(pollTimer);
            pollTimer = null;
        }
        if (state.isActive && state.autoRefresh) {
            pollTimer = setInterval(() => {
                if (state.isActive && document.visibilityState === 'visible') {
                    fetchStats({ silent: true });
                }
            }, 60000);
        }
    }

    // ------------------------------------------------------------------------
    // Event Listeners (Range, Traffic Class, Hover Tooltips, Admin Exclude, Purge)
    // ------------------------------------------------------------------------
    paneEl.querySelectorAll('.stats-range-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            const r = btn.getAttribute('data-range');
            if (r && r !== state.range) {
                state.range = r;
                fetchStats();
            }
        });
    });

    paneEl.querySelectorAll('.stats-class-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
            const cls = btn.getAttribute('data-class');
            if (cls && cls !== state.trafficClass) {
                state.trafficClass = cls;
                fetchStats();
            }
        });
    });

    btnRefresh.addEventListener('click', () => fetchStats());

    btnAuto.addEventListener('click', () => {
        state.autoRefresh = !state.autoRefresh;
        btnAuto.classList.toggle('active', state.autoRefresh);
        syncPollTimer();
    });

    btnExcludeMe.addEventListener('click', () => {
        const target = `${(state.endpointUrl || 'https://jkmclaren.com').replace(/\/+$/, '')}/?notrack=1`;
        window.open(target, '_blank', 'noopener,noreferrer');
        showToast('🛠️ Opened site with ?notrack=1 — this browser is now tagged as Internal/Maintenance');
    });

    async function handlePurge(scope, label) {
        if (!window.confirm(`Clear all ${label} analytics logs from Cloudflare D1?\n(Genuine visitor statistics will NOT be touched.)`)) {
            return;
        }
        try {
            const res = await statsApiFetch('/api/website-stats/purge', {
                method: 'POST',
                body: JSON.stringify({ scope })
            });
            if (res.ok) {
                showToast(`🧹 Cleared ${label} logs`);
                fetchStats();
            } else {
                showToast(`⚠️ Purge failed: ${res.error || 'Unknown error'}`);
            }
        } catch (err) {
            showToast(`⚠️ Purge failed: ${err?.message || 'Bridge error'}`);
        }
    }

    btnPurgeInternal.addEventListener('click', () => handlePurge('internal', 'VFX & Maintenance'));
    btnPurgeBots.addEventListener('click', () => handlePurge('bot', 'Filtered Bot'));

    // Chart Hover Tooltip
    chartCanvas.addEventListener('mousemove', (e) => {
        if (!chartScreenPoints.length) return;
        const rect = chartCanvas.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        let nearest = chartScreenPoints[0];
        let bestDist = Infinity;
        for (const pt of chartScreenPoints) {
            const dist = Math.abs(pt.x - mx);
            if (dist < bestDist) {
                bestDist = dist;
                nearest = pt;
            }
        }
        state.chartHoverIdx = nearest.idx;
        drawTrafficChart();

        const b = nearest.bucket;
        let html = `<div style="font-weight:800;color:#00ffcc;margin-bottom:2px;">${escHtml(b.key.replace('T', ' '))}${state.range === '24h' ? ':00 UTC' : ''}</div>`;
        if (state.trafficClass === 'internal') {
            html += `<div>🛠️ VFX Tasks: <strong>${fmtNum(b.tasks)}</strong></div>`;
            html += `<div>👁️ Admin Views: <strong>${fmtNum(b.pageviews)}</strong></div>`;
        } else if (state.trafficClass === 'bot') {
            html += `<div>🤖 Bot Hits: <strong>${fmtNum(b.pageviews)}</strong></div>`;
        } else {
            html += `<div>👥 Visitors: <strong>${fmtNum(b.visitors)}</strong></div>`;
            html += `<div>👁️ Pageviews: <strong>${fmtNum(b.pageviews)}</strong></div>`;
            html += `<div>🖱️ Clicks: <strong>${fmtNum(b.clicks)}</strong></div>`;
            if (b.livePageviews > 0) html += `<div style="color:#34d399;">🎙️ On-Air Views: <strong>${fmtNum(b.livePageviews)}</strong></div>`;
        }

        chartTooltip.innerHTML = html;
        chartTooltip.style.display = 'block';
        const tipX = Math.min(rect.width - chartTooltip.offsetWidth - 8, Math.max(8, nearest.x + 10));
        chartTooltip.style.left = `${tipX}px`;
        chartTooltip.style.top = '8px';
    });

    chartCanvas.addEventListener('mouseleave', () => {
        state.chartHoverIdx = -1;
        chartTooltip.style.display = 'none';
        drawTrafficChart();
    });

    // World Map Hover Tooltip
    mapCanvas.addEventListener('mousemove', (e) => {
        if (!mapScreenPins.length) return;
        const rect = mapCanvas.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        let best = null;
        let bestDist = 16;
        for (const sp of mapScreenPins) {
            const dist = Math.hypot(sp.x - mx, sp.y - my);
            if (dist < bestDist) {
                bestDist = dist;
                best = sp;
            }
        }
        if (best) {
            state.mapHoverPin = best.pin;
            drawWorldMap();
            const meta = getCountryMeta(best.pin.country);
            const locName = best.pin.city ? `${best.pin.city}, ${meta.name}` : meta.name;
            mapTooltip.innerHTML = `
                <div style="font-weight:800;color:#00ffcc;">${meta.flag} ${escHtml(locName)}</div>
                <div>👁️ ${fmtNum(best.pin.visits)} visits • 🖱️ ${fmtNum(best.pin.clicks)} clicks</div>
            `;
            mapTooltip.style.display = 'block';
            const tipX = Math.min(rect.width - mapTooltip.offsetWidth - 8, Math.max(8, best.x + 10));
            const tipY = Math.min(rect.height - mapTooltip.offsetHeight - 8, Math.max(8, best.y - 34));
            mapTooltip.style.left = `${tipX}px`;
            mapTooltip.style.top = `${tipY}px`;
        } else if (state.mapHoverPin) {
            state.mapHoverPin = null;
            mapTooltip.style.display = 'none';
            drawWorldMap();
        }
    });

    mapCanvas.addEventListener('mouseleave', () => {
        if (state.mapHoverPin) {
            state.mapHoverPin = null;
            drawWorldMap();
        }
        mapTooltip.style.display = 'none';
    });

    // ------------------------------------------------------------------------
    // Public Activation Controller (called by switchTab in src/main.js)
    // ------------------------------------------------------------------------
    return {
        onTabActivated() {
            state.isActive = true;
            syncPollTimer();
            fetchStats();
        },
        onTabDeactivated() {
            state.isActive = false;
            syncPollTimer();
        },
        redraw() {
            drawTrafficChart();
            drawWorldMap();
        },
        refresh: () => fetchStats()
    };
}
