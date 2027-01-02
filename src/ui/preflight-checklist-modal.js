// =============================================================================
// PRE-FLIGHT SHOW CHECKLIST POP-UP (src/ui/preflight-checklist-modal.js)
// Automatically pops up 15 minutes before any scheduled live show (T-15 min)
// in the DJ VFX Studio Web Console (never on clean External Stage/OBS output).
// Also openable anytime via the header "✈️ PRE-FLIGHT" pill or window.openPreflightChecklistModal().
// =============================================================================

const DISMISS_STORAGE_KEY = 'djvfx_preflight_dismissed_v1';
const CHECKS_STORAGE_KEY = 'djvfx_preflight_checks_v1';

const MANUAL_ITEMS = [
    { id: 'audio_levels', label: 'Audio levels & BUTT / OBS headroom checked (-3 dBFS / -1 dBFS)' },
    { id: 'whatsapp_post', label: 'WhatsApp chat links & show notes posted', hasWhatsappAction: true },
    { id: 'stage_clean', label: 'External Stage monitor clean (no menu/URL bar) & opening VFX scene ready' },
    { id: 'obs_stream', label: 'OBS Studio stream / recording target & mic check verified' },
    { id: 'outro_armed', label: 'OBS Ticker, Auto-Color Match & 5-Min Thank-You Outro armed' }
];

function getBridgeBaseUrl() {
    const host = (typeof window !== 'undefined' && window.location && window.location.hostname)
        ? window.location.hostname
        : 'localhost';
    return `http://${host}:8080`;
}

function escapeHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function formatCountdown(ms) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (hrs > 0) return `${hrs}h ${String(mins).padStart(2, '0')}m`;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function isCleanStageDisplay() {
    const root = document.documentElement;
    if (!root) return false;
    const isStageOrObs = root.classList.contains('stage-mode') || root.classList.contains('obs-mode');
    const isController = root.classList.contains('controller-mode');
    return isStageOrObs && !isController;
}

export function initPreflightChecklistModal({ showToast = () => {} } = {}) {
    if (typeof document === 'undefined' || isCleanStageDisplay()) return null;

    let backdropEl = null;
    let isOpen = false;
    let latestData = null;
    let activeShowKey = '';
    let snoozeUntilMs = 0;
    let countdownTimer = null;

    function loadDismissedMap() {
        try { return JSON.parse(localStorage.getItem(DISMISS_STORAGE_KEY) || '{}') || {}; } catch (_) { return {}; }
    }
    function markDismissed(showKey) {
        if (!showKey) return;
        const map = loadDismissedMap();
        map[showKey] = Date.now();
        try { localStorage.setItem(DISMISS_STORAGE_KEY, JSON.stringify(map)); } catch (_) {}
    }

    function loadChecksMap() {
        try { return JSON.parse(localStorage.getItem(CHECKS_STORAGE_KEY) || '{}') || {}; } catch (_) { return {}; }
    }
    function getChecksForShow(showKey) {
        const key = showKey || new Date().toISOString().slice(0, 10);
        const map = loadChecksMap();
        return map[key] || {};
    }
    function saveCheckForShow(showKey, itemId, checked) {
        const key = showKey || new Date().toISOString().slice(0, 10);
        const map = loadChecksMap();
        if (!map[key]) map[key] = {};
        map[key][itemId] = Boolean(checked);
        try { localStorage.setItem(CHECKS_STORAGE_KEY, JSON.stringify(map)); } catch (_) {}
    }

    function ensureModalDom() {
        if (backdropEl) return backdropEl;
        backdropEl = document.createElement('div');
        backdropEl.id = 'preflight-checklist-backdrop';
        backdropEl.className = 'preflight-modal-backdrop';
        backdropEl.innerHTML = `
            <div class="preflight-modal" role="dialog" aria-modal="true" aria-labelledby="pf-modal-title">
                <div class="pf-header">
                    <div class="pf-title-group">
                        <div class="pf-eyebrow" id="pf-eyebrow">✈️ PRE-FLIGHT SHOW CHECKLIST</div>
                        <h2 id="pf-modal-title" class="pf-title">Ready for Live Broadcast</h2>
                        <div id="pf-show-meta" class="pf-subtitle">Checking scheduled show &amp; live studio systems…</div>
                    </div>
                    <div class="pf-countdown-box">
                        <div class="pf-countdown-lbl" id="pf-countdown-lbl">SHOW COUNTDOWN</div>
                        <div class="pf-countdown-val" id="pf-countdown-val">--:--</div>
                    </div>
                </div>

                <div class="pf-section">
                    <div class="pf-section-hdr">
                        <span>📡 LIVE HARDWARE &amp; STUDIO CHECKS</span>
                        <span id="pf-auto-score" class="pf-score-pill">Checking…</span>
                    </div>
                    <div id="pf-auto-checks" class="pf-auto-grid"></div>
                </div>

                <div class="pf-section">
                    <div class="pf-section-hdr">
                        <span>✅ DJ PRE-SHOW CHECKLIST</span>
                        <span id="pf-manual-score" class="pf-score-pill">0 / ${MANUAL_ITEMS.length}</span>
                    </div>
                    <div id="pf-manual-list" class="pf-manual-list"></div>
                </div>

                <div class="pf-footer">
                    <div class="pf-footer-left">
                        <button type="button" id="pf-btn-arm-ticker" class="pf-btn pf-btn-amber">📢 Arm Ticker &amp; Outro</button>
                        <button type="button" id="pf-btn-recheck" class="pf-btn pf-btn-ghost">🔄 Re-Check</button>
                        <button type="button" id="pf-btn-snooze" class="pf-btn pf-btn-ghost">⏰ Snooze 5m</button>
                    </div>
                    <button type="button" id="pf-btn-ready" class="pf-btn pf-btn-primary">🚀 Ready for Take-Off</button>
                </div>
            </div>
        `;
        document.body.appendChild(backdropEl);

        backdropEl.addEventListener('click', (e) => {
            if (e.target === backdropEl) closeModal(false);
        });

        backdropEl.querySelector('#pf-btn-recheck')?.addEventListener('click', () => {
            pollStatus({ allowAutoOpen: false, forceRender: true });
            showToast('🔄 Re-checking all live studio systems…');
        });

        backdropEl.querySelector('#pf-btn-snooze')?.addEventListener('click', () => {
            snoozeUntilMs = Date.now() + 5 * 60 * 1000;
            closeModal(false);
            showToast('⏰ Pre-Flight Checklist snoozed for 5 minutes');
        });

        backdropEl.querySelector('#pf-btn-ready')?.addEventListener('click', () => {
            if (activeShowKey) markDismissed(activeShowKey);
            closeModal(false);
            showToast('✈️ Pre-Flight complete — have an awesome show!');
        });

        backdropEl.querySelector('#pf-btn-arm-ticker')?.addEventListener('click', async () => {
            try {
                await fetch(`${getBridgeBaseUrl()}/api/ticker`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ enabled: true, outroEnabled: true, autoColorMatch: true })
                });
                showToast('📢 OBS Ticker, Auto-Color & 5-Min Thank-You Outro ARMED!');
                pollStatus({ allowAutoOpen: false, forceRender: true });
            } catch (_) {
                showToast('⚠️ Could not reach Bridge to arm ticker');
            }
        });

        return backdropEl;
    }

    function computeSystemChecks(data) {
        const audioBadge = document.getElementById('audio-device-badge');
        const audioGreen = audioBadge ? audioBadge.classList.contains('badge-green') : false;
        const audioLabel = audioBadge ? audioBadge.textContent.trim() : 'Line-In';

        const decksOnline = Boolean(data?.decks?.online);
        const obsOnline = Boolean(data?.obs?.online);
        const obsScene = data?.obs?.currentScene ? `Scene: ${data.obs.currentScene}` : (obsOnline ? 'Connected' : 'OBS Offline / Check WebSocket');
        const wpOk = Boolean(data?.websitePush?.secretConfigured && data?.websitePush?.mode !== 'off');
        const wpLabel = `Mode: ${String(data?.websitePush?.mode || 'auto').toUpperCase()}${data?.websitePush?.isPushingLive ? ' • LIVE' : ''}`;
        const tickerArmed = Boolean(data?.ticker?.enabled || data?.ticker?.outroEnabled);
        const tickerLabel = `${data?.ticker?.enabled ? 'Ticker ON' : 'Ticker OFF'} • ${data?.ticker?.outroEnabled ? `Outro ${data.ticker.outroLeadMinutes || 5}m` : 'Outro OFF'}`;
        const lightOk = Boolean(data?.lighting?.hueConnected || data?.lighting?.dmxConnected);
        const lightLabel = lightOk
            ? `${data?.lighting?.hueConnected ? 'Hue Ready' : ''}${data?.lighting?.hueConnected && data?.lighting?.dmxConnected ? ' + ' : ''}${data?.lighting?.dmxConnected ? 'DMX Ready' : ''}`
            : 'Standby (Optional)';

        return [
            {
                icon: '🎛️',
                name: 'DJ Decks (StageLinQ)',
                detail: decksOnline
                    ? `${data.decks.deviceName || 'Denon Prime'}${data.decks.loadedTitle ? ` • ${data.decks.loadedTitle}` : ' • Connected'}`
                    : 'Awaiting hardware decks',
                status: decksOnline ? 'ok' : 'warn'
            },
            {
                icon: '🎧',
                name: 'Audio Interface',
                detail: audioGreen ? `${audioLabel} Connected` : 'Check Line-In Audio Input',
                status: audioGreen ? 'ok' : 'warn'
            },
            {
                icon: '🎥',
                name: 'OBS Studio',
                detail: obsScene,
                status: obsOnline ? 'ok' : 'warn'
            },
            {
                icon: '🌐',
                name: 'jkmclaren.com Live Push',
                detail: wpLabel,
                status: wpOk ? 'ok' : 'err'
            },
            {
                icon: '📢',
                name: 'OBS Ticker & 5m Outro',
                detail: `${tickerLabel}${data?.ticker?.autoColorMatch ? ' • Auto-Color' : ''}`,
                status: data?.ticker?.enabled ? 'ok' : (tickerArmed ? 'warn' : 'warn')
            },
            {
                icon: '💡',
                name: 'Stage Lighting',
                detail: lightLabel,
                status: lightOk ? 'ok' : 'info'
            }
        ];
    }

    function updateCountdownHeader() {
        if (!backdropEl || !isOpen) return;
        const lblEl = backdropEl.querySelector('#pf-countdown-lbl');
        const valEl = backdropEl.querySelector('#pf-countdown-val');
        const live = latestData?.schedule?.liveScheduledShow;
        const next = latestData?.schedule?.nextScheduledShow;
        const now = Date.now();

        if (live && live.isPreWindow && live.startedAtIso) {
            const diff = Date.parse(live.startedAtIso) - now;
            if (lblEl) lblEl.textContent = 'GOES LIVE IN';
            if (valEl) {
                valEl.textContent = diff > 0 ? `T-${formatCountdown(diff)}` : 'LIVE NOW';
                valEl.style.color = '#fbbf24';
            }
        } else if (live && live.isExactLive && live.expectedEndAtIso) {
            const diff = Date.parse(live.expectedEndAtIso) - now;
            if (lblEl) lblEl.textContent = 'LIVE • ENDS IN';
            if (valEl) {
                valEl.textContent = formatCountdown(diff);
                valEl.style.color = '#4ade80';
            }
        } else if (next && next.startsAtIso) {
            const diff = Date.parse(next.startsAtIso) - now;
            if (lblEl) lblEl.textContent = 'NEXT SHOW IN';
            if (valEl) {
                valEl.textContent = formatCountdown(diff);
                valEl.style.color = '#38bdf8';
            }
        } else {
            if (lblEl) lblEl.textContent = 'PRE-FLIGHT MODE';
            if (valEl) {
                valEl.textContent = 'STANDBY';
                valEl.style.color = '#94a3b8';
            }
        }
    }

    function renderModal(data) {
        ensureModalDom();
        latestData = data || latestData;

        const live = latestData?.schedule?.liveScheduledShow;
        const next = latestData?.schedule?.nextScheduledShow;
        const targetShow = live || next;
        activeShowKey = targetShow ? `${targetShow.id || targetShow.title}_${targetShow.date || ''}` : new Date().toISOString().slice(0, 10);

        const titleEl = backdropEl.querySelector('#pf-modal-title');
        const metaEl = backdropEl.querySelector('#pf-show-meta');
        const eyebrowEl = backdropEl.querySelector('#pf-eyebrow');

        if (live && live.isPreWindow) {
            if (eyebrowEl) eyebrowEl.textContent = '✈️ T-15 MIN PRE-FLIGHT ALERT';
            if (titleEl) titleEl.textContent = live.title || 'Upcoming Live Show';
            if (metaEl) metaEl.textContent = `${live.station || 'Live Broadcast'} • Starts at ${live.time || ''} UK (${live.duration || 2}h)`;
        } else if (live && live.isExactLive) {
            if (eyebrowEl) eyebrowEl.textContent = '🔴 LIVE SHOW PRE-FLIGHT CHECK';
            if (titleEl) titleEl.textContent = live.title || 'Live DJ Session';
            if (metaEl) metaEl.textContent = `${live.station || 'On Air'} • ${live.time || ''} UK (${live.remainingMin || 0}m remaining)`;
        } else if (next) {
            if (eyebrowEl) eyebrowEl.textContent = '✈️ MANUAL PRE-FLIGHT CHECKLIST';
            if (titleEl) titleEl.textContent = next.title || 'Next Scheduled Show';
            if (metaEl) metaEl.textContent = `${next.station || 'Upcoming'} • ${next.dateLabel || ''} at ${next.time || ''} UK`;
        } else {
            if (eyebrowEl) eyebrowEl.textContent = '✈️ STUDIO PRE-FLIGHT CHECKLIST';
            if (titleEl) titleEl.textContent = 'DJ VFX Studio Readiness Check';
            if (metaEl) metaEl.textContent = 'Verify hardware, OBS, audio & chat links before going live';
        }

        // Render Auto-Verified Checks
        const sysChecks = computeSystemChecks(latestData);
        const passCount = sysChecks.filter(c => c.status === 'ok').length;
        const scoreEl = backdropEl.querySelector('#pf-auto-score');
        if (scoreEl) {
            scoreEl.textContent = `${passCount} / ${sysChecks.length} GREEN`;
            scoreEl.style.color = passCount >= 4 ? '#4ade80' : '#fbbf24';
        }

        const autoGrid = backdropEl.querySelector('#pf-auto-checks');
        if (autoGrid) {
            autoGrid.innerHTML = sysChecks.map((c) => {
                const badge = c.status === 'ok' ? '🟢' : (c.status === 'err' ? '🔴' : (c.status === 'info' ? '⚪' : '🟡'));
                return `
                    <div class="pf-auto-item pf-status-${c.status}">
                        <span class="pf-auto-dot">${badge}</span>
                        <div class="pf-auto-text">
                            <div class="pf-auto-name">${c.icon} ${escapeHtml(c.name)}</div>
                            <div class="pf-auto-detail">${escapeHtml(c.detail)}</div>
                        </div>
                    </div>
                `;
            }).join('');
        }

        // Render Manual Tickable Checklist
        const checkedMap = getChecksForShow(activeShowKey);
        const manualList = backdropEl.querySelector('#pf-manual-list');
        const updateManualScore = () => {
            const cur = getChecksForShow(activeShowKey);
            const done = MANUAL_ITEMS.filter(item => cur[item.id]).length;
            const ms = backdropEl.querySelector('#pf-manual-score');
            if (ms) {
                ms.textContent = `${done} / ${MANUAL_ITEMS.length}`;
                ms.style.color = done === MANUAL_ITEMS.length ? '#4ade80' : '#94a3b8';
            }
        };

        if (manualList) {
            manualList.innerHTML = MANUAL_ITEMS.map((item) => {
                const isChecked = Boolean(checkedMap[item.id]);
                const extraBtn = item.hasWhatsappAction
                    ? `<button type="button" class="pf-inline-btn" data-pf-wa-open="1" title="Open WhatsApp Links & Show Notes tab">💬 WhatsApp Tab</button>`
                    : '';
                return `
                    <label class="pf-manual-row ${isChecked ? 'is-checked' : ''}">
                        <input type="checkbox" data-pf-check="${item.id}" ${isChecked ? 'checked' : ''} />
                        <span class="pf-manual-lbl">${escapeHtml(item.label)}</span>
                        ${extraBtn}
                    </label>
                `;
            }).join('');

            manualList.querySelectorAll('input[data-pf-check]').forEach((chk) => {
                chk.addEventListener('change', () => {
                    const id = chk.getAttribute('data-pf-check');
                    saveCheckForShow(activeShowKey, id, chk.checked);
                    chk.closest('.pf-manual-row')?.classList.toggle('is-checked', chk.checked);
                    updateManualScore();
                });
            });

            manualList.querySelector('[data-pf-wa-open]')?.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                closeModal(false);
                if (typeof window.switchTab === 'function') window.switchTab('whatsapp');
            });
        }
        updateManualScore();
        updateCountdownHeader();
    }

    function openModal(data = null) {
        ensureModalDom();
        isOpen = true;
        renderModal(data || latestData);
        backdropEl.classList.add('open');
        clearInterval(countdownTimer);
        countdownTimer = setInterval(updateCountdownHeader, 1000);
        if (!data) pollStatus({ allowAutoOpen: false, forceRender: true });
    }

    function closeModal() {
        isOpen = false;
        if (backdropEl) backdropEl.classList.remove('open');
        clearInterval(countdownTimer);
    }

    function updateHeaderPill(data) {
        const pill = document.getElementById('console-badge-preflight');
        if (!pill) return;
        const live = data?.schedule?.liveScheduledShow;
        if (live && live.isPreWindow && !live.preRecorded) {
            const mins = live.startedAtIso ? Math.max(1, Math.ceil((Date.parse(live.startedAtIso) - Date.now()) / 60000)) : 15;
            pill.textContent = `✈️ T-${mins}m`;
            pill.className = 'console-status-pill badge-amber';
        } else {
            pill.textContent = '✈️ CHECK';
            pill.className = 'console-status-pill badge-cyan';
        }
    }

    async function pollStatus({ allowAutoOpen = true, forceRender = false } = {}) {
        try {
            const res = await fetch(`${getBridgeBaseUrl()}/api/preflight/status`, { cache: 'no-store' });
            if (!res.ok) return;
            const data = await res.json();
            if (!data || !data.ok) return;
            latestData = data;
            updateHeaderPill(data);

            if (isOpen || forceRender) {
                renderModal(data);
            }

            // Auto-Pop-Up at T-15 minutes before scheduled live (non-pre-recorded) show!
            const live = data.schedule?.liveScheduledShow;
            if (allowAutoOpen && !isOpen && live && live.isPreWindow && !live.preRecorded) {
                const showKey = `${live.id || live.title}_${live.date || ''}`;
                const dismissed = loadDismissedMap();
                if (!dismissed[showKey] && Date.now() >= snoozeUntilMs) {
                    openModal(data);
                    showToast(`✈️ 15-Min Pre-Flight Checklist: ${live.title || 'Show starting soon!'}`);
                }
            }
        } catch (_) {}
    }

    // Wire header quick-open pill
    const headerPill = document.getElementById('console-badge-preflight');
    if (headerPill) {
        headerPill.addEventListener('click', () => openModal());
    }

    // Global hook so Advisor / Launcher / buttons can trigger anytime
    window.openPreflightChecklistModal = () => openModal();

    // Poll every 15 seconds (lightweight) and once immediately on startup
    setTimeout(() => pollStatus({ allowAutoOpen: true }), 1800);
    setInterval(() => pollStatus({ allowAutoOpen: true }), 15000);

    return {
        open: () => openModal(),
        close: () => closeModal(),
        poll: () => pollStatus({ allowAutoOpen: false, forceRender: true })
    };
}
