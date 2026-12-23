// =============================================================================
// GUEST DJ LOGO CONSOLE CONTROLLER (src/ui/guest-logo-controller.js)
// Complete self-contained UI, IndexedDB bank, Follow-DJ-Logo mode, Scheduler,
// Live Performance Deck switch & Stage Display / OBS sync controller.
// Default behaviour: Guest DJ Logo starts INACTIVE (visible = false) on boot.
// =============================================================================

const STORAGE_KEY = 'dj_vfx_guest_logo_settings_v1';

const PRELOADED_GUEST_LOGOS = [
    {
        url: '/images/guest_logos/grantmac_wordmark.png',
        title: 'GrantMac Wordmark',
        isVideo: false
    },
    {
        url: '/images/guest_logos/grantmac_gm_logo.png',
        title: 'GrantMac GM Emblem',
        isVideo: false
    }
];

function getDefaultGuestState() {
    return {
        visible: false, // ALWAYS default OFF on startup
        url: PRELOADED_GUEST_LOGOS[0].url,
        title: PRELOADED_GUEST_LOGOS[0].title,
        isVideo: false,
        mode: 'hologram',
        blend: 2, // Direct Solid for crisp transparent PNGs
        position: 'bottom',
        spin: 'off',
        spinSpeed: 0.2,
        scale: 0.58,
        matchDjScale: true,
        edgeMargin: 16,
        offsetX: 0,
        offsetY: 0,
        pulse: 25,
        contrast: 1.25,
        bright: 1.05,
        shield: true,
        followDjLogo: true,
        followOffsetX: 0.0,
        followOffsetY: -1.55,
        followMatchSpin: true,
        schedMode: 'always',
        schedFreq: 300,
        schedDur: 20,
        transition: 'smooth_fade'
    };
}

export function initGuestLogoController({
    vfx,
    MediaDB,
    broadcastSync,
    showToast,
    isDisplayOnly = false
}) {
    const state = getDefaultGuestState();

    // Load persisted preferences (but ALWAYS enforce visible = false on cold startup)
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            Object.assign(state, parsed, { visible: false });
        }
        // One-time migration: default Follow DJ Logo ON (right below DJ logo at -1.55) & 16% bottom margin so it is never hidden behind bottom bar
        const migKey = 'dj_vfx_guest_logo_follow_default_v2';
        if (!localStorage.getItem(migKey)) {
            state.matchDjScale = true;
            state.followDjLogo = true;
            state.followOffsetY = -1.55;
            if (state.scale === 0.72) state.scale = 0.58;
            if (state.edgeMargin <= 4) state.edgeMargin = 16;
            localStorage.setItem(migKey, '1');
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, visible: false }));
        }
    } catch (_) {}

    let schedTimer = null;
    const bootedAt = performance.now();

    // DOM references
    const btnTopPower = document.getElementById('btn-toggle-guest-logo-top');
    const topStatusText = document.getElementById('guest-power-status-text');
    const badge = document.getElementById('guest-logo-badge');
    const previewImg = document.getElementById('guest-media-preview-img');
    const previewVideo = document.getElementById('guest-media-preview-video');
    const activeNameEl = document.getElementById('guest-logo-active-name');
    const previewTypeEl = document.getElementById('guest-media-preview-type');
    const liveBadgeEl = document.getElementById('guest-media-live-badge');
    const btnReset = document.getElementById('btn-reset-guest-default');
    const btnUpload = document.getElementById('btn-upload-guest-logo');
    const fileInput = document.getElementById('file-guest-logo');
    const cardsContainer = document.getElementById('guest-logos-container');

    // Follow DJ Logo controls
    const btnFollowDj = document.getElementById('btn-guest-follow-dj');
    const sliderFollowY = document.getElementById('slider-guest-follow-y');
    const followYVal = document.getElementById('guest-follow-y-val');
    const sliderFollowX = document.getElementById('slider-guest-follow-x');
    const followXVal = document.getElementById('guest-follow-x-val');
    const checkFollowSpin = document.getElementById('check-guest-follow-spin');
    const followPresets = document.querySelectorAll('.guest-follow-preset');

    // Scheduler & Pop controls
    const schedStatusBadge = document.getElementById('guest-sched-status-badge');
    const schedPills = document.querySelectorAll('#guest-sched-mode-pills .mode-pill[data-guest-sched]');
    const selectFreq = document.getElementById('select-guest-freq');
    const selectDur = document.getElementById('select-guest-dur');
    const selectTrans = document.getElementById('select-guest-trans');
    const btnPopNow = document.getElementById('btn-pop-guest-now');
    const btnPopOff = document.getElementById('btn-pop-off-guest-now');

    // Standard Logo controls (parity with DJ & Station logos)
    const modePills = document.querySelectorAll('#guest-mode-pills .mode-pill[data-guest-mode]');
    const blendPills = document.querySelectorAll('#guest-blend-pills .mode-pill[data-guest-blend]');
    const posPills = document.querySelectorAll('#guest-pos-pills .mode-pill[data-guest-pos]');
    const spinPills = document.querySelectorAll('#guest-spin-pills .mode-pill[data-guest-spin]');
    const sliderSpinSpeed = document.getElementById('slider-guest-spin-speed');
    const spinSpeedVal = document.getElementById('guest-spin-speed-val');
    const sliderScale = document.getElementById('slider-guest-scale');
    const scaleVal = document.getElementById('guest-scale-val');
    const checkMatchDjScale = document.getElementById('check-guest-match-dj-scale');
    const sliderMargin = document.getElementById('slider-guest-edge-margin');
    const marginVal = document.getElementById('guest-edge-margin-val');
    const sliderOffsetY = document.getElementById('slider-guest-offset-y');
    const offsetYVal = document.getElementById('guest-offset-y-val');
    const sliderOffsetX = document.getElementById('slider-guest-offset-x');
    const offsetXVal = document.getElementById('guest-offset-x-val');
    const sliderPulse = document.getElementById('slider-guest-pulse');
    const pulseVal = document.getElementById('guest-pulse-val');
    const sliderContrast = document.getElementById('slider-guest-contrast');
    const contrastVal = document.getElementById('guest-contrast-val');
    const sliderBright = document.getElementById('slider-guest-bright');
    const brightVal = document.getElementById('guest-bright-val');
    const checkShield = document.getElementById('check-guest-shield');

    function persistSettings() {
        if (isDisplayOnly) return;
        try {
            const toSave = { ...state, visible: false }; // Never auto-enable on next boot
            localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
        } catch (_) {}
    }

    function syncToRig(immediateVisibility = false) {
        if (!vfx || !vfx.guestLogoRig) return;
        const rig = vfx.guestLogoRig;
        rig.setMode(state.mode);
        rig.setBlendMode(state.blend);
        rig.setPosition(state.position);
        rig.setSpinMode(state.spin);
        rig.setSpinSpeed(state.spinSpeed);
        rig.setScale(state.scale);
        rig.setMatchDjScale(state.matchDjScale !== false);
        rig.setEdgeMargin(state.edgeMargin / 100);
        rig.setOffsetX(state.offsetX / 100);
        rig.setOffsetY(state.offsetY / 100);
        rig.setBassPulse(state.pulse / 100);
        rig.setContrast(state.contrast);
        rig.setBrightness(state.bright);
        rig.setShieldVisible(state.shield);
        rig.setTransitionEffect(state.transition);
        rig.setFollowDjLogo(state.followDjLogo);
        rig.setFollowOffsetX(state.followOffsetX);
        rig.setFollowOffsetY(state.followOffsetY);
        rig.setFollowMatchSpin(state.followMatchSpin);
        rig.setVisible(state.visible, immediateVisibility);
    }

    function pushBroadcast(fromFullSync = false) {
        if (isDisplayOnly || typeof broadcastSync !== 'function') return;
        // Must start with 'set_' so StageLinQ Bridge (:8080) relays & caches across Launcher WKWebView <-> Chrome <-> OBS!
        broadcastSync({
            type: 'set_guest_logo_state',
            fromFullSync: Boolean(fromFullSync),
            state: { ...state }
        });
    }

    function updateVisibilityUI() {
        const on = Boolean(state.visible);
        if (btnTopPower) btnTopPower.classList.toggle('active', on);
        if (topStatusText) {
            topStatusText.textContent = on ? (state.followDjLogo ? 'ACTIVE • FOLLOW DJ' : 'ACTIVE ON') : 'OFF';
        }
        if (badge) {
            badge.textContent = on ? 'GUEST: ON' : 'GUEST: OFF';
            badge.style.color = on ? '#d8b4fe' : 'rgba(255,255,255,0.4)';
            badge.style.borderColor = on ? '#a855f7' : '#323542';
        }
        if (liveBadgeEl) {
            liveBadgeEl.textContent = on ? (state.followDjLogo ? '● FOLLOWING DJ' : '● LIVE ON STAGE') : '○ STANDBY (OFF)';
            liveBadgeEl.style.background = on ? 'rgba(168,85,247,0.2)' : 'rgba(255,255,255,0.08)';
            liveBadgeEl.style.color = on ? '#d8b4fe' : '#9aa4ba';
            liveBadgeEl.style.borderColor = on ? 'rgba(168,85,247,0.5)' : 'rgba(255,255,255,0.18)';
        }
    }

    function updateFollowUI() {
        const following = Boolean(state.followDjLogo);
        if (btnFollowDj) {
            btnFollowDj.textContent = following ? '🔗 FOLLOW: ON (BELOW DJ)' : 'FOLLOW: OFF';
            btnFollowDj.style.background = following ? 'rgba(168,85,247,0.28)' : 'rgba(255,255,255,0.06)';
            btnFollowDj.style.borderColor = following ? '#c084fc' : 'rgba(255,255,255,0.22)';
            btnFollowDj.style.color = following ? '#ffffff' : '#a8b2c8';
        }
        if (sliderFollowY) sliderFollowY.value = String(state.followOffsetY);
        if (followYVal) followYVal.textContent = `${Number(state.followOffsetY).toFixed(1)}`;
        if (sliderFollowX) sliderFollowX.value = String(state.followOffsetX);
        if (followXVal) followXVal.textContent = `${Number(state.followOffsetX).toFixed(1)}`;
        if (checkFollowSpin) checkFollowSpin.checked = Boolean(state.followMatchSpin);
        updateVisibilityUI();
    }

    function updatePreviewUI() {
        if (activeNameEl) activeNameEl.textContent = state.title || 'Guest DJ Logo';
        if (state.isVideo) {
            if (previewImg) previewImg.style.display = 'none';
            if (previewVideo) {
                previewVideo.style.display = 'block';
                previewVideo.src = state.url;
                previewVideo.play().catch(() => {});
            }
            if (previewTypeEl) previewTypeEl.textContent = '🎬 VIDEO LOGO';
        } else {
            if (previewVideo) {
                previewVideo.style.display = 'none';
                try { previewVideo.pause(); } catch (_) {}
            }
            if (previewImg) {
                previewImg.style.display = 'block';
                previewImg.src = state.url;
            }
            if (previewTypeEl) previewTypeEl.textContent = '🖼️ PNG LOGO';
        }

        if (cardsContainer) {
            cardsContainer.querySelectorAll('.guest-card').forEach(card => {
                card.classList.toggle('active', card.dataset.guestUrl === state.url);
            });
        }
    }

    function hydrateAllControlsUI() {
        updatePreviewUI();
        updateFollowUI();
        updateVisibilityUI();

        modePills.forEach(p => p.classList.toggle('active', p.dataset.guestMode === state.mode));
        blendPills.forEach(p => p.classList.toggle('active', String(p.dataset.guestBlend) === String(state.blend)));
        posPills.forEach(p => p.classList.toggle('active', p.dataset.guestPos === state.position));
        spinPills.forEach(p => p.classList.toggle('active', p.dataset.guestSpin === state.spin));
        schedPills.forEach(p => p.classList.toggle('active', p.dataset.guestSched === state.schedMode));

        if (schedStatusBadge) schedStatusBadge.textContent = state.schedMode === 'interval' ? `EVERY ${state.schedFreq}s` : 'ALWAYS ON';
        if (selectFreq) selectFreq.value = String(state.schedFreq);
        if (selectDur) selectDur.value = String(state.schedDur);
        if (selectTrans) selectTrans.value = state.transition;

        if (sliderSpinSpeed) sliderSpinSpeed.value = String(state.spinSpeed);
        if (spinSpeedVal) spinSpeedVal.textContent = `${Number(state.spinSpeed).toFixed(1)}x`;
        if (sliderScale) sliderScale.value = String(state.scale);
        if (scaleVal) scaleVal.textContent = `${Number(state.scale).toFixed(2)}x${state.matchDjScale !== false ? ' of DJ' : ''}`;
        if (checkMatchDjScale) checkMatchDjScale.checked = state.matchDjScale !== false;
        if (sliderMargin) sliderMargin.value = String(state.edgeMargin);
        if (marginVal) marginVal.textContent = `${state.edgeMargin}%`;
        if (sliderOffsetY) sliderOffsetY.value = String(state.offsetY);
        if (offsetYVal) offsetYVal.textContent = `${state.offsetY}%`;
        if (sliderOffsetX) sliderOffsetX.value = String(state.offsetX);
        if (offsetXVal) offsetXVal.textContent = `${state.offsetX}%`;
        if (sliderPulse) sliderPulse.value = String(state.pulse);
        if (pulseVal) pulseVal.textContent = `${state.pulse}%`;
        if (sliderContrast) sliderContrast.value = String(state.contrast);
        if (contrastVal) contrastVal.textContent = `${Number(state.contrast).toFixed(2)}x`;
        if (sliderBright) sliderBright.value = String(state.bright);
        if (brightVal) brightVal.textContent = `${Number(state.bright).toFixed(2)}x`;
        if (checkShield) checkShield.checked = Boolean(state.shield);
    }

    function restartScheduler() {
        if (schedTimer) {
            clearInterval(schedTimer);
            schedTimer = null;
        }
        if (isDisplayOnly || state.schedMode !== 'interval' || !state.visible) return;
        const freqMs = Math.max(10, Number(state.schedFreq) || 300) * 1000;
        const durSec = Math.max(3, Number(state.schedDur) || 20);
        schedTimer = setInterval(() => {
            if (vfx && vfx.guestLogoRig) {
                vfx.guestLogoRig.triggerPopIn(durSec);
            }
            if (typeof broadcastSync === 'function') {
                broadcastSync({ type: 'pop_guest_logo', duration: durSec, transition: state.transition });
            }
        }, freqMs);
    }

    function setGuestVisible(nextVisible, announce = true) {
        state.visible = Boolean(nextVisible);
        if (vfx && vfx.guestLogoRig) {
            vfx.guestLogoRig.setVisible(state.visible);
        }
        updateVisibilityUI();
        restartScheduler();
        pushBroadcast();
        if (announce && typeof showToast === 'function') {
            showToast(state.visible
                ? (state.followDjLogo ? `🎤 Guest DJ Logo: ON (Following DJ Logo)` : `🎤 Guest DJ Logo: ON (${state.title})`)
                : '🎤 Guest DJ Logo: OFF');
        }
    }

    function selectGuestMedia(url, title, isVideo = false) {
        state.url = url;
        state.title = title || 'Guest DJ Logo';
        state.isVideo = Boolean(isVideo);
        if (vfx && vfx.guestLogoRig) {
            vfx.guestLogoRig.loadMedia(state.url, state.isVideo);
        }
        updatePreviewUI();
        persistSettings();
        pushBroadcast();
    }

    function createCustomGuestCard(item) {
        if (!cardsContainer) return;
        const card = document.createElement('div');
        card.className = 'station-card guest-card';
        card.dataset.guestUrl = item.url;
        card.dataset.guestTitle = item.title;
        card.dataset.guestType = item.isVideo ? 'video' : 'img';
        card.dataset.customId = item.id;
        card.style.position = 'relative';

        const thumbHtml = item.isVideo
            ? `<video class="station-card-thumb" src="${item.url}" autoplay loop muted playsinline style="background:#080a10; object-fit:contain;"></video>`
            : `<img class="station-card-thumb" src="${item.url}" alt="${item.title}" style="background:#080a10; object-fit:contain; padding:3px;">`;

        card.innerHTML = `
            ${thumbHtml}
            <div class="station-card-info">
                <span class="station-card-title">${item.title}</span>
                <span class="station-card-sub">${item.isVideo ? 'Custom Video' : 'Custom Logo'}</span>
            </div>
            <button type="button" class="btn-del-custom-guest" title="Delete custom guest logo" style="position:absolute; top:3px; right:3px; width:16px; height:16px; border-radius:3px; border:1px solid rgba(255,68,102,0.5); background:rgba(20,8,12,0.85); color:#ff6680; font-size:9px; line-height:1; cursor:pointer; display:flex; align-items:center; justify-content:center;">✕</button>
        `;

        card.addEventListener('click', (e) => {
            if (e.target.closest('.btn-del-custom-guest')) return;
            selectGuestMedia(item.url, item.title, item.isVideo);
        });

        card.querySelector('.btn-del-custom-guest')?.addEventListener('click', async (e) => {
            e.stopPropagation();
            try {
                if (MediaDB && item.id) await MediaDB.delete('guest_logos', item.id);
                card.remove();
                if (state.url === item.url) {
                    selectGuestMedia(PRELOADED_GUEST_LOGOS[0].url, PRELOADED_GUEST_LOGOS[0].title, false);
                }
                if (typeof showToast === 'function') showToast(`🗑️ Removed Guest DJ logo: ${item.title}`);
            } catch (_) {}
        });

        cardsContainer.appendChild(card);
    }

    async function loadSavedCustomGuestLogos() {
        if (!MediaDB || isDisplayOnly) return;
        try {
            const items = await MediaDB.getAll('guest_logos');
            items.forEach(item => createCustomGuestCard(item));
            updatePreviewUI();
        } catch (err) {
            console.warn('[GuestLogoController] Failed loading saved guest logos:', err);
        }
    }

    // Bind preloaded card clicks
    if (cardsContainer) {
        cardsContainer.querySelectorAll('.guest-card').forEach(card => {
            card.addEventListener('click', () => {
                selectGuestMedia(
                    card.dataset.guestUrl,
                    card.dataset.guestTitle,
                    card.dataset.guestType === 'video'
                );
            });
        });
    }

    // Upload custom Guest DJ Logo / Video
    if (btnUpload && fileInput) {
        btnUpload.addEventListener('click', () => fileInput.click());
        fileInput.addEventListener('change', (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const isVid = file.type.startsWith('video/');
            const title = file.name.replace(/\.[^/.]+$/, '').slice(0, 24);
            const reader = new FileReader();
            reader.onload = async (ev) => {
                const dataUrl = ev.target.result;
                const item = {
                    id: `guest_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                    url: dataUrl,
                    title,
                    isVideo: isVid,
                    createdAt: Date.now()
                };
                try {
                    if (MediaDB) await MediaDB.save('guest_logos', item);
                } catch (_) {}
                createCustomGuestCard(item);
                selectGuestMedia(item.url, item.title, item.isVideo);
                if (typeof showToast === 'function') showToast(`🎤 Added Guest DJ Logo: ${title}`);
            };
            reader.readAsDataURL(file);
            fileInput.value = '';
        });
    }

    // Live Deck & Header Badge Power Toggles
    if (btnTopPower) btnTopPower.addEventListener('click', () => setGuestVisible(!state.visible));
    if (badge) badge.addEventListener('click', () => setGuestVisible(!state.visible));

    // Reset Guest DJ defaults
    if (btnReset) {
        btnReset.addEventListener('click', () => {
            const wasVisible = state.visible;
            Object.assign(state, getDefaultGuestState(), { visible: wasVisible });
            if (vfx && vfx.guestLogoRig) vfx.guestLogoRig.loadMedia(state.url, state.isVideo);
            syncToRig(true);
            hydrateAllControlsUI();
            persistSettings();
            pushBroadcast();
            if (typeof showToast === 'function') showToast('↺ Guest DJ Logo reset to GrantMac defaults');
        });
    }

    // Follow DJ Logo Controls
    if (btnFollowDj) {
        btnFollowDj.addEventListener('click', () => {
            state.followDjLogo = !state.followDjLogo;
            if (vfx && vfx.guestLogoRig) vfx.guestLogoRig.setFollowDjLogo(state.followDjLogo);
            updateFollowUI();
            persistSettings();
            pushBroadcast();
            if (typeof showToast === 'function') {
                showToast(state.followDjLogo ? '🔗 Guest DJ Logo now follows active DJ Logo' : '📍 Guest DJ Logo using independent position');
            }
        });
    }

    if (sliderFollowY) {
        sliderFollowY.addEventListener('input', (e) => {
            state.followOffsetY = parseFloat(e.target.value);
            if (followYVal) followYVal.textContent = state.followOffsetY.toFixed(1);
            if (vfx && vfx.guestLogoRig) vfx.guestLogoRig.setFollowOffsetY(state.followOffsetY);
            persistSettings();
            pushBroadcast();
        });
    }

    if (sliderFollowX) {
        sliderFollowX.addEventListener('input', (e) => {
            state.followOffsetX = parseFloat(e.target.value);
            if (followXVal) followXVal.textContent = state.followOffsetX.toFixed(1);
            if (vfx && vfx.guestLogoRig) vfx.guestLogoRig.setFollowOffsetX(state.followOffsetX);
            persistSettings();
            pushBroadcast();
        });
    }

    if (checkFollowSpin) {
        checkFollowSpin.addEventListener('change', (e) => {
            state.followMatchSpin = e.target.checked;
            if (vfx && vfx.guestLogoRig) vfx.guestLogoRig.setFollowMatchSpin(state.followMatchSpin);
            persistSettings();
            pushBroadcast();
        });
    }

    followPresets.forEach(btn => {
        btn.addEventListener('click', () => {
            state.followDjLogo = true;
            state.followOffsetX = parseFloat(btn.dataset.fx) || 0.0;
            state.followOffsetY = parseFloat(btn.dataset.fy) || -2.2;
            if (vfx && vfx.guestLogoRig) {
                vfx.guestLogoRig.setFollowDjLogo(true);
                vfx.guestLogoRig.setFollowOffsetX(state.followOffsetX);
                vfx.guestLogoRig.setFollowOffsetY(state.followOffsetY);
            }
            updateFollowUI();
            persistSettings();
            pushBroadcast();
        });
    });

    // Scheduler & Pop Controls
    schedPills.forEach(pill => {
        pill.addEventListener('click', () => {
            state.schedMode = pill.dataset.guestSched;
            schedPills.forEach(p => p.classList.toggle('active', p === pill));
            if (schedStatusBadge) schedStatusBadge.textContent = state.schedMode === 'interval' ? `EVERY ${state.schedFreq}s` : 'ALWAYS ON';
            restartScheduler();
            persistSettings();
        });
    });
    if (selectFreq) selectFreq.addEventListener('change', (e) => {
        state.schedFreq = parseInt(e.target.value, 10) || 300;
        if (schedStatusBadge && state.schedMode === 'interval') schedStatusBadge.textContent = `EVERY ${state.schedFreq}s`;
        restartScheduler();
        persistSettings();
    });
    if (selectDur) selectDur.addEventListener('change', (e) => {
        state.schedDur = parseInt(e.target.value, 10) || 20;
        persistSettings();
    });
    if (selectTrans) selectTrans.addEventListener('change', (e) => {
        state.transition = e.target.value;
        if (vfx && vfx.guestLogoRig) vfx.guestLogoRig.setTransitionEffect(state.transition);
        persistSettings();
        pushBroadcast();
    });
    if (btnPopNow) btnPopNow.addEventListener('click', () => {
        const dur = Math.max(3, Number(state.schedDur) || 20);
        state.visible = true;
        if (vfx && vfx.guestLogoRig) vfx.guestLogoRig.triggerPopIn(dur);
        updateVisibilityUI();
        if (typeof broadcastSync === 'function') {
            broadcastSync({ type: 'pop_guest_logo', duration: dur, transition: state.transition });
        }
        if (typeof showToast === 'function') showToast(`⚡ Popped Guest DJ Logo (${dur}s)`);
    });
    if (btnPopOff) btnPopOff.addEventListener('click', () => setGuestVisible(false));

    // Standard Logo Mode / Blend / Position / Spin / Sliders
    modePills.forEach(pill => pill.addEventListener('click', () => {
        state.mode = pill.dataset.guestMode;
        modePills.forEach(p => p.classList.toggle('active', p === pill));
        if (vfx && vfx.guestLogoRig) vfx.guestLogoRig.setMode(state.mode);
        persistSettings();
        pushBroadcast();
    }));

    blendPills.forEach(pill => pill.addEventListener('click', () => {
        state.blend = parseInt(pill.dataset.guestBlend, 10);
        blendPills.forEach(p => p.classList.toggle('active', p === pill));
        if (vfx && vfx.guestLogoRig) vfx.guestLogoRig.setBlendMode(state.blend);
        persistSettings();
        pushBroadcast();
    }));

    posPills.forEach(pill => pill.addEventListener('click', () => {
        state.position = pill.dataset.guestPos;
        posPills.forEach(p => p.classList.toggle('active', p === pill));
        if (vfx && vfx.guestLogoRig) vfx.guestLogoRig.setPosition(state.position);
        persistSettings();
        pushBroadcast();
    }));

    spinPills.forEach(pill => pill.addEventListener('click', () => {
        state.spin = pill.dataset.guestSpin;
        spinPills.forEach(p => p.classList.toggle('active', p === pill));
        if (vfx && vfx.guestLogoRig) vfx.guestLogoRig.setSpinMode(state.spin);
        persistSettings();
        pushBroadcast();
    }));

    if (sliderSpinSpeed) sliderSpinSpeed.addEventListener('input', (e) => {
        state.spinSpeed = parseFloat(e.target.value);
        if (spinSpeedVal) spinSpeedVal.textContent = `${state.spinSpeed.toFixed(1)}x`;
        if (vfx && vfx.guestLogoRig) vfx.guestLogoRig.setSpinSpeed(state.spinSpeed);
        persistSettings();
        pushBroadcast();
    });

    if (sliderScale) sliderScale.addEventListener('input', (e) => {
        state.scale = parseFloat(e.target.value);
        if (scaleVal) scaleVal.textContent = `${state.scale.toFixed(2)}x${state.matchDjScale !== false ? ' of DJ' : ''}`;
        if (vfx && vfx.guestLogoRig) vfx.guestLogoRig.setScale(state.scale);
        persistSettings();
        pushBroadcast();
    });

    if (checkMatchDjScale) checkMatchDjScale.addEventListener('change', (e) => {
        state.matchDjScale = e.target.checked;
        if (scaleVal) scaleVal.textContent = `${Number(state.scale).toFixed(2)}x${state.matchDjScale ? ' of DJ' : ''}`;
        if (vfx && vfx.guestLogoRig) vfx.guestLogoRig.setMatchDjScale(state.matchDjScale);
        persistSettings();
        pushBroadcast();
    });

    if (sliderMargin) sliderMargin.addEventListener('input', (e) => {
        state.edgeMargin = parseInt(e.target.value, 10);
        if (marginVal) marginVal.textContent = `${state.edgeMargin}%`;
        if (vfx && vfx.guestLogoRig) vfx.guestLogoRig.setEdgeMargin(state.edgeMargin / 100);
        persistSettings();
        pushBroadcast();
    });

    if (sliderOffsetY) sliderOffsetY.addEventListener('input', (e) => {
        state.offsetY = parseInt(e.target.value, 10);
        if (offsetYVal) offsetYVal.textContent = `${state.offsetY}%`;
        if (vfx && vfx.guestLogoRig) vfx.guestLogoRig.setOffsetY(state.offsetY / 100);
        persistSettings();
        pushBroadcast();
    });

    if (sliderOffsetX) sliderOffsetX.addEventListener('input', (e) => {
        state.offsetX = parseInt(e.target.value, 10);
        if (offsetXVal) offsetXVal.textContent = `${state.offsetX}%`;
        if (vfx && vfx.guestLogoRig) vfx.guestLogoRig.setOffsetX(state.offsetX / 100);
        persistSettings();
        pushBroadcast();
    });

    if (sliderPulse) sliderPulse.addEventListener('input', (e) => {
        state.pulse = parseInt(e.target.value, 10);
        if (pulseVal) pulseVal.textContent = `${state.pulse}%`;
        if (vfx && vfx.guestLogoRig) vfx.guestLogoRig.setBassPulse(state.pulse / 100);
        persistSettings();
        pushBroadcast();
    });

    if (sliderContrast) sliderContrast.addEventListener('input', (e) => {
        state.contrast = parseFloat(e.target.value);
        if (contrastVal) contrastVal.textContent = `${state.contrast.toFixed(2)}x`;
        if (vfx && vfx.guestLogoRig) vfx.guestLogoRig.setContrast(state.contrast);
        persistSettings();
        pushBroadcast();
    });

    if (sliderBright) sliderBright.addEventListener('input', (e) => {
        state.bright = parseFloat(e.target.value);
        if (brightVal) brightVal.textContent = `${state.bright.toFixed(2)}x`;
        if (vfx && vfx.guestLogoRig) vfx.guestLogoRig.setBrightness(state.bright);
        persistSettings();
        pushBroadcast();
    });

    if (checkShield) checkShield.addEventListener('change', (e) => {
        state.shield = e.target.checked;
        if (vfx && vfx.guestLogoRig) vfx.guestLogoRig.setShieldVisible(state.shield);
        persistSettings();
        pushBroadcast();
    });

    // Incoming Stage Display / OBS / Detached Console sync handler
    function handleSyncMessage(msg) {
        if (!msg) return false;
        if ((msg.type === 'set_guest_logo_state' || msg.type === 'guest_logo_sync') && msg.state) {
            // Prevent background full-state snapshots (or stale replays right on cold page load)
            // from turning Guest DJ ON by default when refreshing a Master Console!
            if (!isDisplayOnly && (msg.fromFullSync || (performance.now() - bootedAt) < 2000)) {
                return true;
            }
            const urlChanged = msg.state.url && msg.state.url !== state.url;
            Object.assign(state, msg.state);
            if (urlChanged && vfx && vfx.guestLogoRig) {
                vfx.guestLogoRig.loadMedia(state.url, state.isVideo);
            }
            syncToRig(false);
            hydrateAllControlsUI();
            return true;
        }
        if (msg.type === 'pop_guest_logo' || msg.type === 'guest_logo_pop') {
            if (vfx && vfx.guestLogoRig) {
                if (msg.transition) vfx.guestLogoRig.setTransitionEffect(msg.transition);
                vfx.guestLogoRig.triggerPopIn(msg.duration || 20);
            }
            state.visible = true;
            updateVisibilityUI();
            return true;
        }
        return false;
    }

    // Initial boot hydration (media preloaded, layer strictly OFF by default!)
    if (vfx && vfx.guestLogoRig) {
        vfx.guestLogoRig.loadMedia(state.url, state.isVideo);
        syncToRig(true);
    }
    hydrateAllControlsUI();
    loadSavedCustomGuestLogos();

    return {
        getState: () => ({ ...state }),
        setVisible: setGuestVisible,
        toggle: () => setGuestVisible(!state.visible),
        broadcastState: () => pushBroadcast(true),
        handleSyncMessage
    };
}
