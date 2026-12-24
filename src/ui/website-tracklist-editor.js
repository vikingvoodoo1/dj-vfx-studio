// ============================================================================
// DJ VFX STUDIO — WEBSITE TRACKLIST EDITOR MODAL (src/ui/website-tracklist-editor.js)
//
// Lets the DJ inspect, edit, and delete live & archived sets/tracks on
// jkmclaren.com directly from the VFX Studio Web Console, and pull manual
// edits from the Airtable "Tracklists" table straight into Cloudflare D1.
// ============================================================================

function escapeHtml(value = '') {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatSecToMmSs(sec) {
    const s = Math.round(Number(sec) || 0);
    if (s <= 0) return '';
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${String(r).padStart(2, '0')}`;
}

function parseMmSsToSec(val) {
    const s = String(val || '').trim();
    if (!s) return 0;
    if (s.includes(':')) {
        const [m, r] = s.split(':').map(Number);
        return Math.max(0, (m || 0) * 60 + (r || 0));
    }
    return Math.max(0, Math.round(Number(s) || 0));
}

export function createWebsiteTracklistEditor({ apiFetch, showToast = () => {} }) {
    let modalEl = null;
    let setsData = [];
    let selectedSetId = '';
    let editingTrackId = '';

    function ensureModal() {
        if (modalEl) return modalEl;
        modalEl = document.createElement('div');
        modalEl.className = 'web-push-modal-backdrop';
        modalEl.id = 'web-tracklist-editor-modal';
        modalEl.innerHTML = `
            <div class="web-push-modal-card" style="max-width: 820px; max-height: 86vh; display:flex; flex-direction:column;" role="dialog" aria-modal="true" aria-label="Manage Website Tracklists">
                <div class="web-push-modal-header">
                    <h3>✏️ Manage Website Tracklists (jkmclaren.com &amp; Airtable)</h3>
                    <div style="display:flex; align-items:center; gap:6px;">
                        <button type="button" class="web-push-cfg-btn" id="btn-wte-sync-airtable" style="padding:3px 8px; font-size:9.5px; color:#7df2ff; border-color:rgba(0,225,255,0.4);" title="Pull manual edits from Airtable Tracklists table into jkmclaren.com">🔄 Sync Airtable → Web</button>
                        <button type="button" class="web-push-cfg-btn" id="btn-wte-refresh" style="padding:3px 8px; font-size:9.5px;" title="Reload live & archived sets">↻ Refresh</button>
                        <button type="button" class="web-push-cfg-btn" id="btn-wte-close">✕</button>
                    </div>
                </div>
                <div style="padding:10px 14px; border-bottom:1px solid rgba(255,255,255,0.08); display:flex; gap:8px; align-items:center; flex-wrap:wrap; background:rgba(0,0,0,0.22);">
                    <select id="wte-set-select" style="flex:1; min-width:240px; padding:6px 8px; border-radius:6px; background:#090c16; border:1px solid rgba(255,255,255,0.16); color:#fff; font-size:11px; font-family:'JetBrains Mono',monospace;"></select>
                    <button type="button" class="web-push-cfg-btn" id="btn-wte-toggle-archive" style="padding:5px 9px; font-size:10px; color:#7df2ff; border-color:rgba(0,225,255,0.4);" title="Show or hide the Recorded Set Tracklists section at the bottom of jkmclaren.com">📚 Bottom Archive: ON</button>
                    <button type="button" class="web-push-cfg-btn" id="btn-wte-clear-archived" style="padding:5px 9px; font-size:10px; color:#ff8c9a; border-color:rgba(255,66,117,0.45);" title="Delete all recorded archived sets from the bottom of jkmclaren.com">🧹 Clear Archived</button>
                    <button type="button" class="web-push-cfg-btn" id="btn-wte-rename-set" style="padding:5px 9px; font-size:10px;">✏️ Rename Set</button>
                    <button type="button" class="web-push-cfg-btn" id="btn-wte-delete-set" style="padding:5px 9px; font-size:10px; color:#ff8c9a; border-color:rgba(255,66,117,0.45);">🗑️ Delete Set</button>
                </div>
                <div id="wte-body" style="padding:12px 14px; overflow-y:auto; flex:1; display:flex; flex-direction:column; gap:8px;"></div>
                <div class="web-push-modal-footer">
                    <span class="web-push-modal-status" id="wte-status">Ready</span>
                    <button type="button" class="btn-micro" id="btn-wte-done" style="padding:5px 12px; font-size:10px; background:rgba(255,255,255,0.08); border:1px solid rgba(255,255,255,0.18); color:#fff; border-radius:5px; cursor:pointer;">Close</button>
                </div>
            </div>
        `;
        document.body.appendChild(modalEl);

        const close = () => modalEl.classList.remove('is-open');
        modalEl.addEventListener('click', (e) => { if (e.target === modalEl) close(); });
        modalEl.querySelector('#btn-wte-close').addEventListener('click', close);
        modalEl.querySelector('#btn-wte-done').addEventListener('click', close);
        modalEl.querySelector('#btn-wte-refresh').addEventListener('click', () => loadSets());

        modalEl.querySelector('#wte-set-select').addEventListener('change', (e) => {
            selectedSetId = e.target.value;
            editingTrackId = '';
            renderBody();
        });

        modalEl.querySelector('#btn-wte-sync-airtable').addEventListener('click', async () => {
            setStatus('Pulling manual edits from Airtable Tracklists table...');
            try {
                const res = await apiFetch('/api/website-live/sync-airtable', { method: 'POST', body: '{}' });
                if (res.ok) {
                    setStatus(`✅ Synced ${res.updated}/${res.totalRows} tracks from Airtable → jkmclaren.com`);
                    showToast(`🔄 Synced ${res.updated} tracks from Airtable → jkmclaren.com`);
                    await loadSets();
                } else {
                    setStatus(`❌ ${res.error || 'Airtable sync failed'}`);
                }
            } catch (err) {
                setStatus(`❌ ${err.message}`);
            }
        });

        modalEl.querySelector('#btn-wte-toggle-archive').addEventListener('click', async () => {
            const btn = modalEl.querySelector('#btn-wte-toggle-archive');
            const currentlyOn = !btn.dataset.archiveHidden;
            const nextVisible = !currentlyOn;
            setStatus(nextVisible ? 'Showing bottom Set Tracklists archive...' : 'Hiding bottom Set Tracklists archive...');
            try {
                const res = await apiFetch('/api/website-live/visibility', {
                    method: 'POST',
                    body: JSON.stringify({ archiveVisible: nextVisible })
                });
                if (res.ok) {
                    if (nextVisible) {
                        delete btn.dataset.archiveHidden;
                        btn.textContent = '📚 Bottom Archive: ON';
                        btn.style.color = '#7df2ff';
                    } else {
                        btn.dataset.archiveHidden = '1';
                        btn.textContent = '🙈 Bottom Archive: OFF';
                        btn.style.color = '#ffd166';
                    }
                    setStatus(nextVisible ? '✅ Bottom Set Tracklists archive visible on jkmclaren.com' : '🙈 Bottom Set Tracklists archive hidden on jkmclaren.com');
                    showToast(nextVisible ? '📚 Set Tracklists archive ON' : '🙈 Set Tracklists archive hidden');
                }
            } catch (err) {
                setStatus(`❌ ${err.message}`);
            }
        });

        modalEl.querySelector('#btn-wte-clear-archived').addEventListener('click', async () => {
            if (!window.confirm('Delete ALL recorded archived sets from the bottom of jkmclaren.com?')) return;
            setStatus('Clearing recorded archived tracklists...');
            try {
                const res = await apiFetch('/api/website-live/clear', {
                    method: 'POST',
                    body: JSON.stringify({ scope: 'archived' })
                });
                if (res.ok) {
                    selectedSetId = '';
                    setStatus('✅ All recorded archived tracklists removed from jkmclaren.com');
                    showToast('🧹 Recorded archived tracklists cleared');
                    await loadSets();
                } else {
                    setStatus(`❌ ${res.error || 'Clear failed'}`);
                }
            } catch (err) {
                setStatus(`❌ ${err.message}`);
            }
        });

        modalEl.querySelector('#btn-wte-rename-set').addEventListener('click', async () => {
            const setObj = setsData.find((s) => s.id === selectedSetId);
            if (!setObj) return;
            const nextTitle = window.prompt('Set Title:', setObj.title || '');
            if (!nextTitle || !nextTitle.trim()) return;
            const nextStation = window.prompt('Station:', setObj.station || '') ?? setObj.station;
            setStatus('Updating set metadata...');
            try {
                const res = await apiFetch('/api/website-live/set/update', {
                    method: 'POST',
                    body: JSON.stringify({ setId: setObj.id, title: nextTitle.trim(), station: nextStation.trim() })
                });
                if (res.ok) {
                    setStatus('✅ Set updated on jkmclaren.com');
                    showToast('✅ Website set metadata updated');
                    await loadSets();
                } else {
                    setStatus(`❌ ${res.error || 'Update failed'}`);
                }
            } catch (err) {
                setStatus(`❌ ${err.message}`);
            }
        });

        modalEl.querySelector('#btn-wte-delete-set').addEventListener('click', async () => {
            const setObj = setsData.find((s) => s.id === selectedSetId);
            if (!setObj) return;
            if (!window.confirm(`Delete "${setObj.title}" and all ${setObj.tracks?.length || 0} tracks from jkmclaren.com (and Airtable)?`)) return;
            setStatus('Deleting set...');
            try {
                const res = await apiFetch('/api/website-live/set/delete', {
                    method: 'POST',
                    body: JSON.stringify({ setId: setObj.id })
                });
                if (res.ok) {
                    selectedSetId = '';
                    setStatus('✅ Set deleted');
                    showToast('🗑️ Set deleted from jkmclaren.com');
                    await loadSets();
                } else {
                    setStatus(`❌ ${res.error || 'Delete failed'}`);
                }
            } catch (err) {
                setStatus(`❌ ${err.message}`);
            }
        });

        return modalEl;
    }

    function setStatus(msg) {
        const el = modalEl?.querySelector('#wte-status');
        if (el) el.textContent = msg;
    }

    async function loadSets() {
        setStatus('Loading live & archived sets from jkmclaren.com...');
        try {
            const res = await apiFetch('/api/website-live/sets');
            const list = [];
            if (res.live && res.activeSet) {
                list.push({ ...res.activeSet, tracks: res.activeTracks || [], _isLive: true });
            }
            for (const s of res.sets || []) {
                if (!list.some((x) => x.id === s.id)) list.push(s);
            }
            setsData = list;
            if (!selectedSetId || !setsData.some((s) => s.id === selectedSetId)) {
                selectedSetId = setsData[0]?.id || '';
            }
            renderSetDropdown();
            renderBody();
            setStatus(`Loaded ${setsData.length} set(s) from jkmclaren.com`);
        } catch (err) {
            setStatus(`❌ ${err.message}`);
        }
    }

    function renderSetDropdown() {
        const sel = modalEl?.querySelector('#wte-set-select');
        if (!sel) return;
        if (setsData.length === 0) {
            sel.innerHTML = `<option value="">No live or archived sets on jkmclaren.com yet</option>`;
            return;
        }
        sel.innerHTML = setsData
            .map((s) => {
                const tag = s._isLive || s.status === 'live' ? '🔴 LIVE' : (s.showDate || 'ARCHIVED');
                const cnt = s.tracks ? s.tracks.length : (s.trackCount || 0);
                return `<option value="${escapeHtml(s.id)}" ${s.id === selectedSetId ? 'selected' : ''}>[${tag}] ${escapeHtml(s.title)} (${cnt} tracks)</option>`;
            })
            .join('');
    }

    function renderBody() {
        const bodyEl = modalEl?.querySelector('#wte-body');
        if (!bodyEl) return;
        const setObj = setsData.find((s) => s.id === selectedSetId);
        if (!setObj) {
            bodyEl.innerHTML = `<div style="padding:24px; text-align:center; color:#8c98b2; font-size:11px;">No tracklists recorded on jkmclaren.com yet. Start an activated set in ON or AUTO mode to capture tracks (published 60s after playing on-air).</div>`;
            return;
        }
        const tracks = setObj.tracks || [];
        if (tracks.length === 0) {
            bodyEl.innerHTML = `<div style="padding:24px; text-align:center; color:#8c98b2; font-size:11px;">This set has 0 published tracks yet.</div>`;
            return;
        }

        bodyEl.innerHTML = tracks
            .map((t, idx) => {
                const isEditing = editingTrackId === t.id;
                const links = t.links || {};
                if (isEditing) {
                    return `
                        <div style="padding:10px; border-radius:8px; background:rgba(0,225,255,0.08); border:1px solid rgba(0,225,255,0.4); display:grid; grid-template-columns:1fr 1fr; gap:7px;">
                            <div class="web-push-field"><label>Artist</label><input type="text" data-ef="artist" value="${escapeHtml(t.artist)}"></div>
                            <div class="web-push-field"><label>Title</label><input type="text" data-ef="title" value="${escapeHtml(t.title)}"></div>
                            <div class="web-push-field"><label>Key</label><input type="text" data-ef="key" value="${escapeHtml(t.key || '')}"></div>
                            <div class="web-push-field"><label>BPM</label><input type="text" data-ef="bpm" value="${escapeHtml(t.bpm ?? '')}"></div>
                            <div class="web-push-field"><label>Length (mm:ss)</label><input type="text" data-ef="length" value="${escapeHtml(formatSecToMmSs(t.durationSec))}"></div>
                            <div class="web-push-field"><label>Artwork URL</label><input type="url" data-ef="artworkUrl" value="${escapeHtml(t.artworkUrl || '')}"></div>
                            <div class="web-push-field"><label>Traxsource URL</label><input type="url" data-ef="traxsource" value="${escapeHtml(links.traxsource || '')}"></div>
                            <div class="web-push-field"><label>Beatport URL</label><input type="url" data-ef="beatport" value="${escapeHtml(links.beatport || '')}"></div>
                            <div class="web-push-field"><label>Spotify URL</label><input type="url" data-ef="spotify" value="${escapeHtml(links.spotify || '')}"></div>
                            <div class="web-push-field"><label>Apple Music URL</label><input type="url" data-ef="appleMusic" value="${escapeHtml(links.appleMusic || '')}"></div>
                            <div style="grid-column:1/-1; display:flex; justify-content:flex-end; gap:6px; margin-top:4px;">
                                <button type="button" class="web-push-cfg-btn" data-wte-cancel="1" style="padding:4px 10px;">Cancel</button>
                                <button type="button" class="web-push-cfg-btn" data-wte-save="${escapeHtml(t.id)}" style="padding:4px 12px; background:rgba(0,255,136,0.22); border-color:#00ff88; color:#8affc8; font-weight:800;">💾 Save to Web &amp; Airtable</button>
                            </div>
                        </div>
                    `;
                }

                const linkCount = [links.traxsource, links.beatport, links.spotify, links.appleMusic].filter(Boolean).length;
                return `
                    <div style="display:flex; align-items:center; gap:10px; padding:7px 10px; border-radius:7px; background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.07);">
                        <span style="font-family:'JetBrains Mono',monospace; font-size:10px; color:#7d879e; width:20px;">${String(t.position || idx + 1).padStart(2, '0')}</span>
                        <div style="flex:1; min-width:0;">
                            <div style="font-size:11.5px; font-weight:700; color:#fff; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(t.title)}</div>
                            <div style="font-size:10px; color:#9ba5bc; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(t.artist)} • Key: ${escapeHtml(t.key || '—')} • ${t.bpm ? `${t.bpm} BPM` : '—'} • ${formatSecToMmSs(t.durationSec) || '—'} • ${linkCount} link(s)</div>
                        </div>
                        <button type="button" class="web-push-cfg-btn" data-wte-edit="${escapeHtml(t.id)}" style="padding:4px 8px; font-size:10px;">✏️ Edit</button>
                        <button type="button" class="web-push-cfg-btn" data-wte-del="${escapeHtml(t.id)}" style="padding:4px 8px; font-size:10px; color:#ff8c9a;">🗑️</button>
                    </div>
                `;
            })
            .join('');

        bodyEl.querySelectorAll('[data-wte-edit]').forEach((btn) => {
            btn.addEventListener('click', () => {
                editingTrackId = btn.getAttribute('data-wte-edit');
                renderBody();
            });
        });

        bodyEl.querySelectorAll('[data-wte-cancel]').forEach((btn) => {
            btn.addEventListener('click', () => {
                editingTrackId = '';
                renderBody();
            });
        });

        bodyEl.querySelectorAll('[data-wte-save]').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const trackId = btn.getAttribute('data-wte-save');
                const card = btn.closest('div').parentElement;
                const val = (name) => card.querySelector(`[data-ef="${name}"]`)?.value?.trim() || '';
                setStatus('Saving track changes...');
                try {
                    const res = await apiFetch('/api/website-live/track/update', {
                        method: 'POST',
                        body: JSON.stringify({
                            trackId,
                            setTitle: setObj.title,
                            station: setObj.station,
                            showDate: setObj.showDate,
                            artist: val('artist'),
                            title: val('title'),
                            key: val('key'),
                            bpm: val('bpm'),
                            durationSec: parseMmSsToSec(val('length')),
                            artworkUrl: val('artworkUrl'),
                            links: {
                                traxsource: val('traxsource'),
                                beatport: val('beatport'),
                                spotify: val('spotify'),
                                appleMusic: val('appleMusic')
                            }
                        })
                    });
                    if (res.ok) {
                        editingTrackId = '';
                        setStatus('✅ Saved to jkmclaren.com & mirrored to Airtable');
                        showToast('✅ Track updated on jkmclaren.com');
                        await loadSets();
                    } else {
                        setStatus(`❌ ${res.error || 'Save failed'}`);
                    }
                } catch (err) {
                    setStatus(`❌ ${err.message}`);
                }
            });
        });

        bodyEl.querySelectorAll('[data-wte-del]').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const trackId = btn.getAttribute('data-wte-del');
                if (!window.confirm('Delete this track from jkmclaren.com (and Airtable)?')) return;
                setStatus('Deleting track...');
                try {
                    const res = await apiFetch('/api/website-live/track/delete', {
                        method: 'POST',
                        body: JSON.stringify({ trackId })
                    });
                    if (res.ok) {
                        setStatus('✅ Track deleted');
                        showToast('🗑️ Track removed from jkmclaren.com');
                        await loadSets();
                    } else {
                        setStatus(`❌ ${res.error || 'Delete failed'}`);
                    }
                } catch (err) {
                    setStatus(`❌ ${err.message}`);
                }
            });
        });
    }

    return {
        open() {
            ensureModal().classList.add('is-open');
            loadSets();
        }
    };
}
