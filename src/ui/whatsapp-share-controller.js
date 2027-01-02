// =============================================================================
// WHATSAPP CHAT SHARE & SHOW NOTES CONTROLLER (src/ui/whatsapp-share-controller.js)
// Console pane (#pane-whatsapp) for quick copy-and-paste into WhatsApp chat rooms:
//   - Editable & persistent Web, Audio Stream, Video Stream & Custom Extra URLs
//   - Savable Show Title & Show Notes with reusable Show Note Snapshots
//   - Live WhatsApp-formatted message composer with 1-click Copy buttons
//   - Dual persistence: instant localStorage + Bridge Server JSON (/api/whatsapp-share)
// =============================================================================

const STORAGE_KEY = 'djvfx_whatsapp_share_v1';

const DEFAULT_STATE = {
    webUrl: 'https://jkmclaren.com',
    audioUrl: '',
    videoUrl: '',
    extraLinks: [
        { id: 'links-default', label: 'All Links & Socials', url: 'https://jkmclaren.com/links' }
    ],
    showTitle: '',
    showNotes: '',
    includeTitleNotes: true,
    includeWebUrl: true,
    includeAudioUrl: true,
    includeVideoUrl: true,
    includeExtraLinks: false,
    includeNowPlaying: false,
    savedNotes: [],
    updatedAt: 0
};

function getApiUrl() {
    const host = (typeof window !== 'undefined' && window.location && window.location.hostname)
        ? window.location.hostname
        : 'localhost';
    return `http://${host}:8080/api/whatsapp-share`;
}

function escapeHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

async function copyTextReliable(text) {
    const value = String(text || '');
    if (!value) return false;
    try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            await navigator.clipboard.writeText(value);
            return true;
        }
    } catch (_) {
        // Fallback below for non-secure LAN contexts
    }
    try {
        const ta = document.createElement('textarea');
        ta.value = value;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-9999px';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, value.length);
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        return Boolean(ok);
    } catch (_) {
        return false;
    }
}

function readCurrentNowPlayingText() {
    const titleEl = document.getElementById('np-title') || document.getElementById('sl-track-title');
    const artistEl = document.getElementById('np-artist') || document.getElementById('sl-track-artist');
    const title = titleEl ? titleEl.textContent.trim() : '';
    const artist = artistEl ? artistEl.textContent.trim() : '';
    if (!title || title === '—' || /awaiting|no track|offline|standby/i.test(title)) return '';
    return artist && artist !== '—' ? `${artist} – ${title}` : title;
}

function normalizeState(raw) {
    const src = (raw && typeof raw === 'object') ? raw : {};
    return {
        ...DEFAULT_STATE,
        ...src,
        webUrl: String(src.webUrl !== undefined ? src.webUrl : DEFAULT_STATE.webUrl),
        audioUrl: String(src.audioUrl !== undefined ? src.audioUrl : ''),
        videoUrl: String(src.videoUrl !== undefined ? src.videoUrl : ''),
        showTitle: String(src.showTitle !== undefined ? src.showTitle : ''),
        showNotes: String(src.showNotes !== undefined ? src.showNotes : ''),
        extraLinks: Array.isArray(src.extraLinks)
            ? src.extraLinks.filter(l => l && (l.label || l.url)).slice(0, 24)
            : DEFAULT_STATE.extraLinks.map(l => ({ ...l })),
        savedNotes: Array.isArray(src.savedNotes)
            ? src.savedNotes.filter(n => n && (n.title || n.notes)).slice(0, 50)
            : []
    };
}

export function initWhatsappShareController({ showToast = () => {} } = {}) {
    const pane = document.getElementById('pane-whatsapp');
    if (!pane) return null;

    const statusBadge = document.getElementById('wa-save-status-badge');
    const webInput = document.getElementById('wa-web-url');
    const audioInput = document.getElementById('wa-audio-url');
    const videoInput = document.getElementById('wa-video-url');

    const btnCopyWeb = document.getElementById('btn-wa-copy-web');
    const btnCopyAudio = document.getElementById('btn-wa-copy-audio');
    const btnCopyVideo = document.getElementById('btn-wa-copy-video');

    const extraListEl = document.getElementById('wa-extra-links-list');
    const newLinkLabelInput = document.getElementById('wa-new-link-label');
    const newLinkUrlInput = document.getElementById('wa-new-link-url');
    const btnAddLink = document.getElementById('btn-wa-add-link');

    const titleInput = document.getElementById('wa-show-title');
    const notesTextarea = document.getElementById('wa-show-notes');
    const notesCountEl = document.getElementById('wa-notes-char-count');
    const btnSaveNow = document.getElementById('btn-wa-save-now');
    const btnSaveSnapshot = document.getElementById('btn-wa-save-snapshot');
    const btnClearNotes = document.getElementById('btn-wa-clear-notes');
    const savedNotesListEl = document.getElementById('wa-saved-notes-list');

    const chkIncNotes = document.getElementById('chk-wa-inc-notes');
    const chkIncWeb = document.getElementById('chk-wa-inc-web');
    const chkIncAudio = document.getElementById('chk-wa-inc-audio');
    const chkIncVideo = document.getElementById('chk-wa-inc-video');
    const chkIncExtra = document.getElementById('chk-wa-inc-extra');
    const chkIncTrack = document.getElementById('chk-wa-inc-track');

    const previewEl = document.getElementById('wa-preview-box');
    const btnCopyFull = document.getElementById('btn-wa-copy-full');
    const btnCopyUrls = document.getElementById('btn-wa-copy-urls');
    const btnCopyNotes = document.getElementById('btn-wa-copy-notes');

    let state = normalizeState(null);
    let saveTimer = null;

    // 1. Load local cache immediately
    try {
        const cached = localStorage.getItem(STORAGE_KEY);
        if (cached) state = normalizeState(JSON.parse(cached));
    } catch (_) {}

    function setSaveStatus(text, tone = 'saved') {
        if (!statusBadge) return;
        statusBadge.textContent = text;
        statusBadge.classList.remove('wa-badge-saved', 'wa-badge-dirty', 'wa-badge-saving');
        statusBadge.classList.add(
            tone === 'dirty' ? 'wa-badge-dirty' : (tone === 'saving' ? 'wa-badge-saving' : 'wa-badge-saved')
        );
    }

    function flashButton(btn, successText = '✅ COPIED!') {
        if (!btn) return;
        const orig = btn.dataset.origLabel || btn.textContent;
        btn.dataset.origLabel = orig;
        btn.textContent = successText;
        btn.classList.add('wa-btn-copied');
        clearTimeout(btn._flashTimer);
        btn._flashTimer = setTimeout(() => {
            btn.textContent = orig;
            btn.classList.remove('wa-btn-copied');
        }, 1400);
    }

    function buildUrlsBlock({ includeExtra = true } = {}) {
        const lines = [];
        const web = (state.webUrl || '').trim();
        const audio = (state.audioUrl || '').trim();
        const video = (state.videoUrl || '').trim();

        if (state.includeWebUrl && web) lines.push(`🌐 Web & Live Tracklist:\n${web}`);
        if (state.includeAudioUrl && audio) lines.push(`🎧 Audio Stream:\n${audio}`);
        if (state.includeVideoUrl && video) lines.push(`📺 Video Stream:\n${video}`);

        if (includeExtra && state.includeExtraLinks && state.extraLinks.length > 0) {
            state.extraLinks.forEach((item) => {
                const url = String(item.url || '').trim();
                const label = String(item.label || 'Link').trim();
                if (url) lines.push(`🔗 ${label}:\n${url}`);
            });
        }
        return lines.join('\n\n');
    }

    function buildNotesBlock() {
        const parts = [];
        const title = (state.showTitle || '').trim();
        const notes = (state.showNotes || '').trim();
        if (title) parts.push(`*${title}*`);
        if (notes) parts.push(notes);
        return parts.join('\n');
    }

    function buildFullWhatsappPost() {
        const sections = [];

        if (state.includeTitleNotes) {
            const notesBlock = buildNotesBlock();
            if (notesBlock) sections.push(notesBlock);
        }

        if (state.includeNowPlaying) {
            const track = readCurrentNowPlayingText();
            if (track) sections.push(`🎵 Now Playing: *${track}*`);
        }

        const urlsBlock = buildUrlsBlock({ includeExtra: true });
        if (urlsBlock) sections.push(urlsBlock);

        return sections.join('\n\n');
    }

    function renderPreview() {
        if (!previewEl) return;
        const post = buildFullWhatsappPost();
        previewEl.textContent = post || '(Add a URL or Show Notes above to preview your ready-to-paste WhatsApp message)';
        if (notesCountEl) {
            const len = (state.showNotes || '').length;
            notesCountEl.textContent = `${len} chars`;
        }
    }

    function renderExtraLinks() {
        if (!extraListEl) return;
        if (!state.extraLinks || state.extraLinks.length === 0) {
            extraListEl.innerHTML = '<div class="wa-empty-hint">No extra links saved yet — add Mixcloud, socials, or request links below.</div>';
            return;
        }
        extraListEl.innerHTML = state.extraLinks.map((item, idx) => `
            <div class="wa-extra-row" data-idx="${idx}">
                <div class="wa-extra-info">
                    <div class="wa-extra-label">${escapeHtml(item.label || 'Link')}</div>
                    <div class="wa-extra-url" title="${escapeHtml(item.url)}">${escapeHtml(item.url)}</div>
                </div>
                <div class="wa-extra-actions">
                    <button type="button" class="wa-mini-btn wa-copy-btn" data-extra-copy="${idx}" title="Copy URL to clipboard">📋 Copy</button>
                    <button type="button" class="wa-mini-btn wa-del-btn" data-extra-del="${idx}" title="Remove link">✕</button>
                </div>
            </div>
        `).join('');

        extraListEl.querySelectorAll('[data-extra-copy]').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const idx = Number(btn.getAttribute('data-extra-copy'));
                const item = state.extraLinks[idx];
                if (!item || !item.url) return;
                const ok = await copyTextReliable(item.url);
                if (ok) {
                    flashButton(btn, '✅');
                    showToast(`📋 Copied ${item.label || 'Link'} URL for WhatsApp`);
                }
            });
        });

        extraListEl.querySelectorAll('[data-extra-del]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const idx = Number(btn.getAttribute('data-extra-del'));
                if (idx >= 0 && idx < state.extraLinks.length) {
                    state.extraLinks.splice(idx, 1);
                    renderExtraLinks();
                    renderPreview();
                    persistState(true);
                }
            });
        });
    }

    function renderSavedNotes() {
        if (!savedNotesListEl) return;
        if (!state.savedNotes || state.savedNotes.length === 0) {
            savedNotesListEl.innerHTML = '<div class="wa-empty-hint">No saved show note snapshots yet — click "Save Snapshot" to store reusable templates.</div>';
            return;
        }
        savedNotesListEl.innerHTML = state.savedNotes.map((snap, idx) => {
            const dateStr = snap.updatedAt
                ? new Date(snap.updatedAt).toLocaleDateString(undefined, { day: '2-digit', month: 'short' })
                : '';
            const preview = String(snap.notes || '').replace(/\s+/g, ' ').trim().slice(0, 72);
            return `
                <div class="wa-saved-note-item" data-snap-idx="${idx}">
                    <div class="wa-saved-note-meta">
                        <div class="wa-saved-note-title">${escapeHtml(snap.title || 'Untitled Show Notes')} ${dateStr ? `<span class="wa-saved-note-date">${escapeHtml(dateStr)}</span>` : ''}</div>
                        <div class="wa-saved-note-preview">${escapeHtml(preview)}${snap.notes && snap.notes.length > 72 ? '…' : ''}</div>
                    </div>
                    <div class="wa-saved-note-actions">
                        <button type="button" class="wa-mini-btn" data-snap-load="${idx}" title="Load into editor">Load</button>
                        <button type="button" class="wa-mini-btn wa-copy-btn" data-snap-copy="${idx}" title="Copy snapshot to clipboard">📋</button>
                        <button type="button" class="wa-mini-btn wa-del-btn" data-snap-del="${idx}" title="Delete snapshot">✕</button>
                    </div>
                </div>
            `;
        }).join('');

        savedNotesListEl.querySelectorAll('[data-snap-load]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const idx = Number(btn.getAttribute('data-snap-load'));
                const snap = state.savedNotes[idx];
                if (!snap) return;
                state.showTitle = snap.title || '';
                state.showNotes = snap.notes || '';
                syncInputsFromState();
                renderPreview();
                persistState(true);
                showToast(`📝 Loaded show notes: ${snap.title || 'Untitled'}`);
            });
        });

        savedNotesListEl.querySelectorAll('[data-snap-copy]').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const idx = Number(btn.getAttribute('data-snap-copy'));
                const snap = state.savedNotes[idx];
                if (!snap) return;
                const text = [snap.title ? `*${snap.title}*` : '', snap.notes || ''].filter(Boolean).join('\n');
                const ok = await copyTextReliable(text);
                if (ok) {
                    flashButton(btn, '✅');
                    showToast('📋 Copied saved show notes for WhatsApp');
                }
            });
        });

        savedNotesListEl.querySelectorAll('[data-snap-del]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const idx = Number(btn.getAttribute('data-snap-del'));
                if (idx >= 0 && idx < state.savedNotes.length) {
                    state.savedNotes.splice(idx, 1);
                    renderSavedNotes();
                    persistState(true);
                }
            });
        });
    }

    function syncInputsFromState() {
        if (webInput) webInput.value = state.webUrl || '';
        if (audioInput) audioInput.value = state.audioUrl || '';
        if (videoInput) videoInput.value = state.videoUrl || '';
        if (titleInput) titleInput.value = state.showTitle || '';
        if (notesTextarea) notesTextarea.value = state.showNotes || '';
        if (chkIncNotes) chkIncNotes.checked = Boolean(state.includeTitleNotes);
        if (chkIncWeb) chkIncWeb.checked = Boolean(state.includeWebUrl);
        if (chkIncAudio) chkIncAudio.checked = Boolean(state.includeAudioUrl);
        if (chkIncVideo) chkIncVideo.checked = Boolean(state.includeVideoUrl);
        if (chkIncExtra) chkIncExtra.checked = Boolean(state.includeExtraLinks);
        if (chkIncTrack) chkIncTrack.checked = Boolean(state.includeNowPlaying);
    }

    function readStateFromInputs() {
        if (webInput) state.webUrl = webInput.value.trim();
        if (audioInput) state.audioUrl = audioInput.value.trim();
        if (videoInput) state.videoUrl = videoInput.value.trim();
        if (titleInput) state.showTitle = titleInput.value;
        if (notesTextarea) state.showNotes = notesTextarea.value;
        if (chkIncNotes) state.includeTitleNotes = chkIncNotes.checked;
        if (chkIncWeb) state.includeWebUrl = chkIncWeb.checked;
        if (chkIncAudio) state.includeAudioUrl = chkIncAudio.checked;
        if (chkIncVideo) state.includeVideoUrl = chkIncVideo.checked;
        if (chkIncExtra) state.includeExtraLinks = chkIncExtra.checked;
        if (chkIncTrack) state.includeNowPlaying = chkIncTrack.checked;
    }

    async function persistState(immediate = false) {
        state.updatedAt = Date.now();
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch (_) {}

        const doPost = async () => {
            setSaveStatus('SAVING…', 'saving');
            try {
                const res = await fetch(getApiUrl(), {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(state)
                });
                if (res.ok) {
                    setSaveStatus('SAVED', 'saved');
                    return;
                }
            } catch (_) {}
            setSaveStatus('SAVED LOCAL', 'saved');
        };

        clearTimeout(saveTimer);
        if (immediate) {
            await doPost();
        } else {
            setSaveStatus('UNSAVED…', 'dirty');
            saveTimer = setTimeout(doPost, 700);
        }
    }

    function handleFieldChange() {
        readStateFromInputs();
        renderPreview();
        persistState(false);
    }

    [webInput, audioInput, videoInput, titleInput, notesTextarea].forEach((el) => {
        if (el) el.addEventListener('input', handleFieldChange);
    });

    [chkIncNotes, chkIncWeb, chkIncAudio, chkIncVideo, chkIncExtra, chkIncTrack].forEach((chk) => {
        if (chk) {
            chk.addEventListener('change', () => {
                readStateFromInputs();
                renderPreview();
                persistState(true);
            });
        }
    });

    // Individual URL Copy Buttons
    if (btnCopyWeb) {
        btnCopyWeb.addEventListener('click', async () => {
            const url = (webInput ? webInput.value : state.webUrl).trim();
            if (!url) { showToast('⚠️ Enter a Website URL first'); return; }
            if (await copyTextReliable(url)) {
                flashButton(btnCopyWeb, '✅');
                showToast('📋 Copied Website URL for WhatsApp');
            }
        });
    }
    if (btnCopyAudio) {
        btnCopyAudio.addEventListener('click', async () => {
            const url = (audioInput ? audioInput.value : state.audioUrl).trim();
            if (!url) { showToast('⚠️ Enter an Audio Stream URL first'); return; }
            if (await copyTextReliable(url)) {
                flashButton(btnCopyAudio, '✅');
                showToast('📋 Copied Audio Stream URL for WhatsApp');
            }
        });
    }
    if (btnCopyVideo) {
        btnCopyVideo.addEventListener('click', async () => {
            const url = (videoInput ? videoInput.value : state.videoUrl).trim();
            if (!url) { showToast('⚠️ Enter a Video Stream URL first'); return; }
            if (await copyTextReliable(url)) {
                flashButton(btnCopyVideo, '✅');
                showToast('📋 Copied Video Stream URL for WhatsApp');
            }
        });
    }

    // Add Extra Custom Link
    if (btnAddLink) {
        btnAddLink.addEventListener('click', () => {
            const label = newLinkLabelInput ? newLinkLabelInput.value.trim() : '';
            const url = newLinkUrlInput ? newLinkUrlInput.value.trim() : '';
            if (!url) {
                showToast('⚠️ Enter a URL to add');
                return;
            }
            state.extraLinks.push({
                id: `link-${Date.now()}`,
                label: label || 'Link',
                url
            });
            if (newLinkLabelInput) newLinkLabelInput.value = '';
            if (newLinkUrlInput) newLinkUrlInput.value = '';
            renderExtraLinks();
            renderPreview();
            persistState(true);
            showToast(`🔗 Saved link: ${label || url}`);
        });
    }

    // Save Now Button
    if (btnSaveNow) {
        btnSaveNow.addEventListener('click', async () => {
            readStateFromInputs();
            renderPreview();
            await persistState(true);
            flashButton(btnSaveNow, '✅ SAVED');
            showToast('💾 Saved WhatsApp links & show notes');
        });
    }

    // Save Snapshot Button (stores reusable template in savedNotes list)
    if (btnSaveSnapshot) {
        btnSaveSnapshot.addEventListener('click', async () => {
            readStateFromInputs();
            const title = (state.showTitle || '').trim() || `Show Notes (${new Date().toLocaleDateString()})`;
            const notes = (state.showNotes || '').trim();
            if (!notes && !state.showTitle.trim()) {
                showToast('⚠️ Write some show notes before saving a snapshot');
                return;
            }
            const existingIdx = state.savedNotes.findIndex(
                (n) => n.title && n.title.toLowerCase() === title.toLowerCase()
            );
            const entry = {
                id: `note-${Date.now()}`,
                title,
                notes,
                updatedAt: Date.now()
            };
            if (existingIdx >= 0) {
                state.savedNotes[existingIdx] = entry;
            } else {
                state.savedNotes.unshift(entry);
            }
            renderSavedNotes();
            await persistState(true);
            flashButton(btnSaveSnapshot, '✅ SAVED');
            showToast(`📚 Saved snapshot: ${title}`);
        });
    }

    // Clear Current Notes Editor
    if (btnClearNotes) {
        btnClearNotes.addEventListener('click', () => {
            state.showTitle = '';
            state.showNotes = '';
            syncInputsFromState();
            renderPreview();
            persistState(true);
            showToast('🧹 Cleared current show notes');
        });
    }

    // Copy Full Formatted WhatsApp Post
    if (btnCopyFull) {
        btnCopyFull.addEventListener('click', async () => {
            readStateFromInputs();
            const post = buildFullWhatsappPost();
            if (!post) {
                showToast('⚠️ Add at least one URL or Show Note to copy');
                return;
            }
            if (await copyTextReliable(post)) {
                flashButton(btnCopyFull, '✅ COPIED FOR WHATSAPP!');
                showToast('💬 Copied full WhatsApp post to clipboard!');
            }
        });
    }

    // Copy URLs Only
    if (btnCopyUrls) {
        btnCopyUrls.addEventListener('click', async () => {
            readStateFromInputs();
            const urlsBlock = buildUrlsBlock({ includeExtra: true });
            if (!urlsBlock) {
                showToast('⚠️ No URLs enabled or filled in');
                return;
            }
            if (await copyTextReliable(urlsBlock)) {
                flashButton(btnCopyUrls, '✅ COPIED URLS');
                showToast('🔗 Copied Web / Audio / Video URLs for WhatsApp');
            }
        });
    }

    // Copy Notes Only
    if (btnCopyNotes) {
        btnCopyNotes.addEventListener('click', async () => {
            readStateFromInputs();
            const notesBlock = buildNotesBlock();
            if (!notesBlock) {
                showToast('⚠️ Show notes are empty');
                return;
            }
            if (await copyTextReliable(notesBlock)) {
                flashButton(btnCopyNotes, '✅ COPIED NOTES');
                showToast('📝 Copied show notes for WhatsApp');
            }
        });
    }

    // Initial render from local cache
    syncInputsFromState();
    renderExtraLinks();
    renderSavedNotes();
    renderPreview();
    setSaveStatus('READY', 'saved');

    // Hydrate from Bridge Server JSON (authoritative across browser profiles/restarts)
    fetch(getApiUrl())
        .then((r) => (r.ok ? r.json() : null))
        .then((payload) => {
            if (!payload || !payload.ok || !payload.data) return;
            const remote = normalizeState(payload.data);
            // Prefer whichever copy was updated more recently
            if ((remote.updatedAt || 0) >= (state.updatedAt || 0)) {
                state = remote;
                try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {}
                syncInputsFromState();
                renderExtraLinks();
                renderSavedNotes();
                renderPreview();
            } else if (state.updatedAt > 0) {
                // Local cache is newer than server — push local cache up
                persistState(true);
            }
            setSaveStatus('SAVED', 'saved');
        })
        .catch(() => {});

    return {
        getState: () => ({ ...state }),
        refreshPreview: renderPreview
    };
}
