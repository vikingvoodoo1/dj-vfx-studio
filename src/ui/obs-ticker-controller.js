// =============================================================================
// OBS SCROLLING TICKER CONTROLLER & IN-STAGE OVERLAY (src/ui/obs-ticker-controller.js)
// Powers:
//   1. Live Scrolling Ticker DOM overlay ON TOP of the VFX Stage / OBS Feed
//   2. Real-time WebSocket sync to Standalone Transparent OBS Browser Source
//      (http://localhost:8080/ticker) & Native Mac Launcher Ticker Tab
//   3. Configurable Auto-Schedule (e.g. show for 2 min, hide, return every 15 min)
//      with Bridge-authoritative timer, live countdown & Show/Hide Now overrides!
// =============================================================================

const STORAGE_KEY = 'dj_vfx_obs_ticker_state_v2';

export const DEFAULT_TICKER_STATE = {
    enabled: false,
    showOnVfx: true,
    showOnStandalone: true,
    includeWebsitePromo: true,
    websitePromoText: 'Live track & playlist updated in real time — see jkmclaren.com',
    includeSocials: true,
    includeLiveTrack: true,
    customMessages: [],
    textColor: '#ffffff',
    accentColor: '#f59e0b',
    barStyle: 'glass',
    fontFamily: "'Space Grotesk', sans-serif",
    fontSize: 24,
    speed: 65,
    position: 'bottom', // 'top' | 'bottom' | 'lower-third'
    barOpacity: 0.80,
    scheduleMode: 'interval', // 'always' | 'interval'
    showMinutes: 2,
    intervalMinutes: 15,
    currentlyVisible: false,
    phase: 'off',
    nextPhaseAt: 0,
    socials: {
        instagram: '@jkmclaren',
        facebook: '@jkmclaren',
        mixcloud: 'mixcloud.com/jkmclaren',
        soundcloud: 'soundcloud.com/jkmclaren',
        website: 'jkmclaren.com'
    }
};

const SVG_ICONS = {
    web: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
    ig: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>',
    fb: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>',
    mc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3z"/><path d="M3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>',
    sc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/></svg>',
    music: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>'
};

function escHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function formatRemaining(targetMs) {
    const diffSec = Math.max(0, Math.ceil((targetMs - Date.now()) / 1000));
    const m = Math.floor(diffSec / 60);
    const s = diffSec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
}

export function initObsTickerController({ sendBridgeMessage, showToast, isControllerMode = false } = {}) {
    let state = loadSavedState();
    let liveTrack = { title: '', artist: '' };

    const overlayEl = document.getElementById('obs-ticker-overlay');
    const trackEl = document.getElementById('obs-ticker-track');
    const segA = document.getElementById('obs-ticker-seg-a');
    const segB = document.getElementById('obs-ticker-seg-b');

    function loadSavedState() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                return {
                    ...DEFAULT_TICKER_STATE,
                    ...parsed,
                    socials: { ...DEFAULT_TICKER_STATE.socials, ...(parsed.socials || {}) }
                };
            }
        } catch (_) {}
        return { ...DEFAULT_TICKER_STATE, socials: { ...DEFAULT_TICKER_STATE.socials } };
    }

    function saveState() {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {}
    }

    function buildTickerHtml() {
        const parts = [];
        const s = state.socials || DEFAULT_TICKER_STATE.socials;
        const web = escHtml(s.website || 'jkmclaren.com');

        if (state.includeLiveTrack && liveTrack.title) {
            const lbl = liveTrack.artist
                ? `${escHtml(liveTrack.title)} — ${escHtml(liveTrack.artist)}`
                : escHtml(liveTrack.title);
            parts.push(`<span class="obs-ticker-item"><span class="obs-ticker-pill">${SVG_ICONS.music} NOW PLAYING</span><span>${lbl}</span></span>`);
        }

        if (state.includeWebsitePromo) {
            const promoRaw = (state.websitePromoText && String(state.websitePromoText).trim())
                ? escHtml(state.websitePromoText)
                : `Live track &amp; playlist updated in real time — see <strong style="color:var(--ticker-accent)">${web}</strong>`;
            parts.push(`<span class="obs-ticker-item"><span class="obs-ticker-pill">${SVG_ICONS.web} LIVE TRACKLIST</span><span>${promoRaw}</span></span>`);
        }

        if (state.includeSocials) {
            const chips = [];
            if (s.instagram) chips.push(`<span class="obs-ticker-social">${SVG_ICONS.ig} ${escHtml(s.instagram)}</span>`);
            if (s.facebook)  chips.push(`<span class="obs-ticker-social">${SVG_ICONS.fb} ${escHtml(s.facebook)}</span>`);
            if (s.mixcloud)  chips.push(`<span class="obs-ticker-social">${SVG_ICONS.mc} ${escHtml(s.mixcloud)}</span>`);
            if (s.soundcloud)chips.push(`<span class="obs-ticker-social">${SVG_ICONS.sc} ${escHtml(s.soundcloud)}</span>`);
            if (chips.length > 0) {
                parts.push(`<span class="obs-ticker-item"><span class="obs-ticker-pill">FOLLOW</span>${chips.join(' ')}</span>`);
            }
        }

        if (Array.isArray(state.customMessages)) {
            for (const msg of state.customMessages) {
                const clean = String(msg || '').trim();
                if (clean) {
                    parts.push(`<span class="obs-ticker-item"><span>${escHtml(clean)}</span></span>`);
                }
            }
        }

        if (parts.length === 0) {
            parts.push(`<span class="obs-ticker-item"><span class="obs-ticker-pill">${SVG_ICONS.web} JKMCLAREN.COM</span><span>Live DJ Broadcast &amp; Tracklist</span></span>`);
        }
        return parts.join('<span class="obs-ticker-sep">✦</span>');
    }

    function updateCountdownStatusUI() {
        const phaseEl = document.getElementById('ticker-schedule-status');
        const paneBadge = document.getElementById('ticker-status-badge');
        const perfBadge = document.getElementById('console-badge-ticker');

        let statusText = 'STANDBY';
        let phaseLabel = 'Ticker is OFF';
        let isVisNow = false;

        if (state.enabled) {
            if (state.scheduleMode === 'always' || state.phase === 'always') {
                isVisNow = true;
                statusText = '● LIVE ALWAYS ON';
                phaseLabel = '🟢 Showing continuously (Always On)';
            } else if (state.currentlyVisible || state.phase === 'showing') {
                isVisNow = true;
                const rem = state.nextPhaseAt ? formatRemaining(state.nextPhaseAt) : `${state.showMinutes}m`;
                statusText = `● ON AIR (${rem})`;
                phaseLabel = `🟢 SHOWING NOW • hides in ${rem} (cycles every ${state.intervalMinutes}m)`;
            } else {
                isVisNow = false;
                const rem = state.nextPhaseAt ? formatRemaining(state.nextPhaseAt) : `${state.intervalMinutes}m`;
                statusText = `⏳ NEXT ${rem}`;
                phaseLabel = `⏳ HIDDEN • comes back in ${rem} for ${state.showMinutes}m`;
            }
        }

        if (phaseEl) {
            phaseEl.textContent = phaseLabel;
            phaseEl.style.color = isVisNow ? '#00ff88' : (state.enabled ? '#fde68a' : '#8c95ad');
        }
        if (paneBadge) {
            paneBadge.textContent = statusText;
            paneBadge.style.color = isVisNow ? '#00ff88' : (state.enabled ? '#f59e0b' : '#8c95ad');
            paneBadge.style.borderColor = isVisNow ? '#00ff88' : (state.enabled ? '#f59e0b' : '#323542');
            paneBadge.style.background = isVisNow ? 'rgba(0, 255, 136, 0.14)' : (state.enabled ? 'rgba(245, 158, 11, 0.14)' : 'rgba(255, 255, 255, 0.05)');
        }
        if (perfBadge) {
            perfBadge.textContent = isVisNow ? '📢 LIVE' : (state.enabled ? '📢 AUTO' : '📢 OFF');
            perfBadge.className = 'console-status-pill ' + (isVisNow ? 'badge-green' : (state.enabled ? 'badge-amber' : 'badge-dim'));
        }
    }

    function renderOverlay() {
        updateCountdownStatusUI();
        if (!overlayEl || !segA || !segB || !trackEl) return;

        const isVis = state.currentlyVisible !== undefined ? Boolean(state.currentlyVisible) : Boolean(state.enabled);
        const showHere = Boolean(state.enabled && isVis && state.showOnVfx && !isControllerMode);
        overlayEl.className = `obs-ticker-overlay pos-${state.position || 'bottom'} style-${state.barStyle || 'glass'}${showHere ? ' visible' : ''}`;
        overlayEl.style.setProperty('--ticker-text', state.textColor || '#ffffff');
        overlayEl.style.setProperty('--ticker-accent', state.accentColor || '#f59e0b');
        overlayEl.style.setProperty('--ticker-font', state.fontFamily || "'Space Grotesk', sans-serif");
        overlayEl.style.setProperty('--ticker-size', `${Number(state.fontSize) || 24}px`);
        overlayEl.style.setProperty('--ticker-opacity', String(state.barOpacity !== undefined ? state.barOpacity : 0.80));

        const html = buildTickerHtml();
        segA.innerHTML = html;
        segB.innerHTML = html;

        requestAnimationFrame(() => {
            const pxWidth = segA.scrollWidth || 1200;
            const pxPerSec = Math.max(25, Math.min(240, Number(state.speed) || 65));
            const durSec = Math.max(8, pxWidth / pxPerSec);
            trackEl.style.setProperty('--ticker-duration', `${durSec.toFixed(1)}s`);
        });
    }

    function syncFormFromState() {
        const setChk = (id, val) => { const el = document.getElementById(id); if (el) el.checked = Boolean(val); };
        const setVal = (id, val) => { const el = document.getElementById(id); if (el && document.activeElement !== el) el.value = val; };
        const setTxt = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };

        setChk('chk-ticker-enabled', state.enabled);
        setChk('chk-ticker-on-vfx', state.showOnVfx);
        setChk('chk-ticker-on-standalone', state.showOnStandalone);
        setChk('chk-ticker-preset-web', state.includeWebsitePromo);
        setChk('chk-ticker-preset-socials', state.includeSocials);
        setChk('chk-ticker-preset-track', state.includeLiveTrack);

        setVal('input-ticker-web-promo', state.websitePromoText || DEFAULT_TICKER_STATE.websitePromoText);
        setVal('input-ticker-custom', Array.isArray(state.customMessages) ? state.customMessages.join('\n') : '');
        setVal('input-ticker-text-color', state.textColor || '#ffffff');
        setVal('input-ticker-accent-color', state.accentColor || '#f59e0b');
        setVal('select-ticker-style', state.barStyle || 'glass');
        setVal('select-ticker-font', state.fontFamily || "'Space Grotesk', sans-serif");
        setVal('select-ticker-position', state.position || 'bottom');
        setVal('select-ticker-schedule-mode', state.scheduleMode || 'interval');
        setVal('input-ticker-show-mins', state.showMinutes ?? 2);
        setVal('input-ticker-interval-mins', state.intervalMinutes ?? 15);
        setVal('slider-ticker-size', state.fontSize || 24);
        setTxt('val-ticker-size', `${state.fontSize || 24}px`);
        setVal('slider-ticker-speed', state.speed || 65);
        setTxt('val-ticker-speed', `${state.speed || 65} px/s`);
        setVal('slider-ticker-opacity', Math.round((state.barOpacity ?? 0.8) * 100));
        setTxt('val-ticker-opacity', `${Math.round((state.barOpacity ?? 0.8) * 100)}%`);

        // Highlight active Top / Bottom / Lower-Third position pills
        document.querySelectorAll('[data-ticker-pos]').forEach((btn) => {
            btn.classList.toggle('active', btn.getAttribute('data-ticker-pos') === (state.position || 'bottom'));
        });

        const s = state.socials || DEFAULT_TICKER_STATE.socials;
        setVal('input-ticker-ig', s.instagram || '');
        setVal('input-ticker-fb', s.facebook || '');
        setVal('input-ticker-mc', s.mixcloud || '');
        setVal('input-ticker-sc', s.soundcloud || '');
        setVal('input-ticker-web', s.website || 'jkmclaren.com');

        const toggleBtn = document.getElementById('btn-ticker-master-toggle');
        if (toggleBtn) {
            toggleBtn.textContent = state.enabled ? '🟢 TICKER ARMED / LIVE (CLICK TO STOP)' : '⚪ START SCROLLING TICKER';
            toggleBtn.classList.toggle('is-live', Boolean(state.enabled));
        }

        const urlInput = document.getElementById('input-ticker-obs-url');
        if (urlInput) {
            const host = window.location.hostname || 'localhost';
            urlInput.value = `http://${host}:8080/ticker`;
        }
    }

    function pushState(announce = false, extraAction = null) {
        const payload = extraAction ? { ...state, action: extraAction } : { ...state };
        if (extraAction === 'show_now') {
            state.enabled = true;
            state.currentlyVisible = true;
        } else if (extraAction === 'hide_now') {
            state.currentlyVisible = false;
        } else if (state.enabled && state.scheduleMode === 'always') {
            state.currentlyVisible = true;
            state.phase = 'always';
        } else if (!state.enabled) {
            state.currentlyVisible = false;
            state.phase = 'off';
        }

        saveState();
        renderOverlay();
        syncFormFromState();

        if (typeof sendBridgeMessage === 'function') {
            sendBridgeMessage({ type: 'ticker_state', ticker: payload });
        }
        const host = window.location.hostname || 'localhost';
        fetch(`http://${host}:8080/api/ticker`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        })
            .then(r => (r.ok ? r.json() : null))
            .then(d => { if (d && d.ticker) applyRemoteState(d.ticker); })
            .catch(() => {});

        if (announce && typeof showToast === 'function') {
            if (extraAction === 'show_now') showToast(`⚡ Ticker showing NOW for ${state.showMinutes} min`);
            else if (extraAction === 'hide_now') showToast('🙈 Ticker hidden until next scheduled cycle');
            else showToast(state.enabled ? '📢 Scrolling Ticker updated LIVE across OBS' : '📢 Scrolling Ticker stopped');
        }
    }

    function wireControls() {
        const masterBtn = document.getElementById('btn-ticker-master-toggle');
        if (masterBtn) {
            masterBtn.addEventListener('click', () => {
                state.enabled = !state.enabled;
                pushState(true);
            });
        }

        const showNowBtn = document.getElementById('btn-ticker-show-now');
        if (showNowBtn) showNowBtn.addEventListener('click', () => pushState(true, 'show_now'));
        const hideNowBtn = document.getElementById('btn-ticker-hide-now');
        if (hideNowBtn) hideNowBtn.addEventListener('click', () => pushState(true, 'hide_now'));

        const bindChk = (id, key) => {
            const el = document.getElementById(id);
            if (!el) return;
            el.addEventListener('change', () => { state[key] = el.checked; pushState(false); });
        };
        bindChk('chk-ticker-enabled', 'enabled');
        bindChk('chk-ticker-on-vfx', 'showOnVfx');
        bindChk('chk-ticker-on-standalone', 'showOnStandalone');
        bindChk('chk-ticker-preset-web', 'includeWebsitePromo');
        bindChk('chk-ticker-preset-socials', 'includeSocials');
        bindChk('chk-ticker-preset-track', 'includeLiveTrack');

        const bindVal = (id, key, transform = v => v) => {
            const el = document.getElementById(id);
            if (!el) return;
            el.addEventListener('input', () => { state[key] = transform(el.value); pushState(false); });
        };
        bindVal('input-ticker-text-color', 'textColor');
        bindVal('input-ticker-accent-color', 'accentColor');
        bindVal('select-ticker-style', 'barStyle');
        bindVal('select-ticker-font', 'fontFamily');
        bindVal('select-ticker-position', 'position');
        bindVal('select-ticker-schedule-mode', 'scheduleMode');
        bindVal('input-ticker-show-mins', 'showMinutes', v => Math.max(0.25, Math.min(60, Number(v) || 2)));
        bindVal('input-ticker-interval-mins', 'intervalMinutes', v => Math.max(1, Math.min(180, Number(v) || 15)));
        bindVal('slider-ticker-size', 'fontSize', Number);
        bindVal('slider-ticker-speed', 'speed', Number);
        bindVal('slider-ticker-opacity', 'barOpacity', v => Math.max(0, Math.min(1, Number(v) / 100)));

        // Top / Bottom / Lower-Third quick toggle buttons
        document.querySelectorAll('[data-ticker-pos]').forEach((btn) => {
            btn.addEventListener('click', () => {
                state.position = btn.getAttribute('data-ticker-pos');
                pushState(false);
            });
        });

        // Quick-add text snippets into additional scrolling text
        document.querySelectorAll('[data-ticker-quick-add]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const snippet = btn.getAttribute('data-ticker-quick-add') || '';
                if (!snippet) return;
                const customEl = document.getElementById('input-ticker-custom');
                const existing = customEl ? customEl.value.split('\n').map(s => s.trim()).filter(Boolean) : [...(state.customMessages || [])];
                if (!existing.includes(snippet)) existing.push(snippet);
                state.customMessages = existing;
                if (customEl) customEl.value = existing.join('\n');
                pushState(true);
            });
        });

        document.querySelectorAll('[data-ticker-text-swatch]').forEach((btn) => {
            btn.addEventListener('click', () => { state.textColor = btn.getAttribute('data-ticker-text-swatch'); pushState(false); });
        });
        document.querySelectorAll('[data-ticker-accent-swatch]').forEach((btn) => {
            btn.addEventListener('click', () => { state.accentColor = btn.getAttribute('data-ticker-accent-swatch'); pushState(false); });
        });

        const readTextFields = () => {
            const promoEl = document.getElementById('input-ticker-web-promo');
            if (promoEl) state.websitePromoText = promoEl.value.trim();
            const customEl = document.getElementById('input-ticker-custom');
            if (customEl) state.customMessages = customEl.value.split('\n').map(s => s.trim()).filter(Boolean);
            const getV = (id) => (document.getElementById(id)?.value || '').trim();
            state.socials = {
                instagram: getV('input-ticker-ig'),
                facebook: getV('input-ticker-fb'),
                mixcloud: getV('input-ticker-mc'),
                soundcloud: getV('input-ticker-sc'),
                website: getV('input-ticker-web') || 'jkmclaren.com'
            };
        };

        const pushCustomBtn = document.getElementById('btn-ticker-push-custom');
        if (pushCustomBtn) {
            pushCustomBtn.addEventListener('click', () => { readTextFields(); pushState(true); });
        }
        ['input-ticker-web-promo', 'input-ticker-ig', 'input-ticker-fb', 'input-ticker-mc', 'input-ticker-sc', 'input-ticker-web'].forEach((id) => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('change', () => { readTextFields(); pushState(false); });
        });

        const copyBtn = document.getElementById('btn-copy-ticker-url');
        if (copyBtn) {
            copyBtn.addEventListener('click', () => {
                const urlInput = document.getElementById('input-ticker-obs-url');
                const url = urlInput ? urlInput.value : `http://${window.location.hostname || 'localhost'}:8080/ticker`;
                if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).catch(() => {});
                if (typeof showToast === 'function') showToast(`📋 Copied OBS Ticker URL: ${url}`);
            });
        }

        const previewBtn = document.getElementById('btn-open-ticker-preview');
        if (previewBtn) {
            previewBtn.addEventListener('click', () => {
                const host = window.location.hostname || 'localhost';
                window.open(`http://${host}:8080/ticker`, 'JKMCLAREN_OBS_TICKER', 'width=1280,height=180,menubar=no,toolbar=no');
            });
        }
    }

    function applyRemoteState(remoteTicker) {
        if (!remoteTicker || typeof remoteTicker !== 'object') return;
        state = {
            ...state,
            ...remoteTicker,
            socials: { ...state.socials, ...(remoteTicker.socials || {}) }
        };
        saveState();
        renderOverlay();
        syncFormFromState();
    }

    function updateLiveTrack(title, artist) {
        const cleanTitle = String(title || '').trim();
        const cleanArtist = String(artist || '').trim();
        if (cleanTitle === liveTrack.title && cleanArtist === liveTrack.artist) return;
        liveTrack = { title: cleanTitle, artist: cleanArtist };
        if (state.includeLiveTrack) renderOverlay();
    }

    wireControls();
    syncFormFromState();
    renderOverlay();

    // Refresh countdown text every 1s when schedule timer is active
    setInterval(() => {
        if (state.enabled && state.scheduleMode === 'interval') {
            updateCountdownStatusUI();
        }
    }, 1000);

    const host = window.location.hostname || 'localhost';
    fetch(`http://${host}:8080/api/ticker`)
        .then(r => (r.ok ? r.json() : null))
        .then(data => { if (data && data.ticker) applyRemoteState(data.ticker); })
        .catch(() => {});

    return {
        getState: () => state,
        applyRemoteState,
        updateLiveTrack,
        pushState
    };
}
