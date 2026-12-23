/**
 * DJ VFX Studio — Video Bank Rescan Controller
 * ---------------------------------------------------------------------------
 * Modular helper for scanning and rescanning local video loop folders across
 * all 10 Video Banks with:
 *  - Automatic Vite (:5173) -> Hardware Bridge (:8080) endpoint fallback
 *  - Preservation of per-clip settings (config, included, thumbnails, previewTime)
 *  - macOS TCC Files & Folders permission error detection & user guidance
 *  - Single-bank rescan & full 10-bank rescan with live button feedback
 */

export function createVideoBankRescanner({
    getBanks,
    getPremappedBanks,
    getActiveBankIndex,
    saveBanks,
    renderBankSelector,
    renderVideoGrid,
    playVideoItem,
    showToast,
    onRescanComplete
}) {
    let isScanningAll = false;

    function getBridgeOrigin() {
        const host = window.location.hostname || 'localhost';
        return `http://${host}:8080`;
    }

    /**
     * Push the Console's scanned video banks to the Hardware Bridge (:8080)
     * so Pad Deck Bank 2 (in DJ VFX Launcher.app & iPad) updates live with
     * the real video clip names and folder counts.
     */
    async function syncToPadDeck(targetBankIdx = null) {
        const banks = getBanks() || [];
        const activeIdx = (targetBankIdx !== null && targetBankIdx !== undefined)
            ? Number(targetBankIdx)
            : Number(getActiveBankIndex() || 0);
        const curr = banks[activeIdx] || banks[0];
        const bridgeOrigin = getBridgeOrigin();
        try {
            const payload = {
                bankIdx: activeIdx,
                bankName: curr?.name || `Bank ${activeIdx + 1}`,
                folderPath: curr?.folderPath || '',
                videos: (curr?.videos || []).map(v => ({
                    name: v.name || '',
                    title: v.title || v.name || '',
                    path: v.path || '',
                    url: v.url || ''
                })),
                allBanks: banks.map((b, i) => ({
                    id: i,
                    name: b?.name || `Bank ${i + 1}`,
                    folderPath: b?.folderPath || '',
                    videos: (b?.videos || []).map(v => ({
                        name: v.name || '',
                        title: v.title || v.name || '',
                        path: v.path || '',
                        url: v.url || ''
                    }))
                }))
            };
            const res = await fetch(`${bridgeOrigin}/api/vfx/videos/sync-bank`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
                signal: AbortSignal.timeout(4000)
            });
            if (res.ok) return await res.json();
        } catch (_) {
            // Fallback to Bridge's own disk rescan endpoint if POST failed
            try {
                const res = await fetch(`${bridgeOrigin}/api/vfx/videos/rescan?bank=${encodeURIComponent(activeIdx)}`, {
                    signal: AbortSignal.timeout(4000)
                });
                if (res.ok) return await res.json();
            } catch (_) {}
        }
        return null;
    }

    /**
     * Fetch `/api/videos/scan` from Vite (:5173) first, falling back to
     * StageLinQ Bridge (:8080) if Vite is unavailable, returns an error, or
     * returns 0 clips while Bridge can read the folder.
     */
    async function fetchFolderScan(folderPath) {
        const qs = `?folder=${encodeURIComponent(folderPath)}`;
        const currentPort = String(window.location.port || '');
        const bridgeOrigin = getBridgeOrigin();
        const tryBridgeToo = currentPort !== '8080';

        let primaryResult = null;
        let primaryErr = null;

        try {
            const res = await fetch(`/api/videos/scan${qs}`, {
                signal: AbortSignal.timeout(4500)
            });
            const data = await res.json();
            primaryResult = { data, streamPrefix: '' };
            if (data && data.success && Array.isArray(data.videos) && data.videos.length > 0) {
                return primaryResult;
            }
        } catch (err) {
            primaryErr = err;
        }

        if (tryBridgeToo) {
            try {
                const res = await fetch(`${bridgeOrigin}/api/videos/scan${qs}`, {
                    signal: AbortSignal.timeout(4500)
                });
                const data = await res.json();
                if (data && data.success && Array.isArray(data.videos) && data.videos.length > 0) {
                    return { data, streamPrefix: bridgeOrigin };
                }
                if (!primaryResult) {
                    primaryResult = { data, streamPrefix: bridgeOrigin };
                }
            } catch (_) {
                // Bridge offline or unreachable; fall through to primaryResult
            }
        }

        if (primaryResult) return primaryResult;
        throw primaryErr || new Error('Video scan endpoints (:5173 and :8080) unreachable');
    }

    /**
     * Merge freshly scanned video entries with any previously saved entries in
     * the same bank so user per-clip settings, inclusion flags, and cached
     * thumbnails survive rescans.
     */
    function mergeScannedVideos(existingVideos, scannedVideos, streamPrefix = '') {
        const existingByKey = new Map();
        (existingVideos || []).forEach((v) => {
            if (!v) return;
            if (v.path) existingByKey.set(v.path, v);
            if (v.name) existingByKey.set(`name:${v.name}`, v);
        });

        return scannedVideos.map((v) => {
            const prev = (v.path && existingByKey.get(v.path)) || (v.name && existingByKey.get(`name:${v.name}`)) || null;
            const rawUrl = v.url || (v.path ? `/api/videos/stream?file=${encodeURIComponent(v.path)}` : '');
            const resolvedUrl = (streamPrefix && rawUrl.startsWith('/')) ? `${streamPrefix}${rawUrl}` : rawUrl;
            const prevThumb = (prev && prev.thumbnailUrl && prev.thumbnailUrl.startsWith('data:image/jpeg') && prev.thumbnailUrl.length > 1800)
                ? prev.thumbnailUrl
                : '';

            const merged = {
                ...v,
                url: resolvedUrl,
                included: prev ? (prev.included !== false) : (v.included !== false),
                duration: (prev && prev.duration) || v.duration || 10,
                thumbnailUrl: prevThumb,
                previewTime: (prev && prev.previewTime) || v.previewTime || 1.0
            };
            if (prev && prev.config && typeof prev.config === 'object') {
                merged.config = { ...prev.config };
            }
            return merged;
        });
    }

    /**
     * Scan a single folder into `bankIndex`.
     * Returns `{ ok, count, folder, permissionDenied, error }`.
     */
    async function scanFolder(folderPath, bankIndex, { autoPlay = false, allowEmptyClear = false } = {}) {
        const banks = getBanks();
        const premapped = getPremappedBanks();
        if (!banks || !banks[bankIndex]) {
            return { ok: false, count: 0, error: 'Invalid bank index' };
        }

        let targetFolder = (folderPath || '').trim();
        if (!targetFolder || targetFolder === 'Demo VJ Loops' || targetFolder === 'Custom Folder') {
            targetFolder = premapped?.[bankIndex]?.folderPath || '';
        }
        if (!targetFolder) {
            return { ok: false, count: 0, error: 'No folder path assigned to this bank' };
        }

        try {
            const { data, streamPrefix } = await fetchFolderScan(targetFolder);
            if (data && data.permissionDenied) {
                return { ok: false, count: 0, folder: data.folder || targetFolder, permissionDenied: true, error: data.message || 'Permission denied' };
            }
            if (data && data.success && Array.isArray(data.videos)) {
                if (data.videos.length > 0 || allowEmptyClear) {
                    const folderName = targetFolder.split('/').filter(Boolean).pop() || `Bank ${bankIndex + 1}`;
                    banks[bankIndex].name = `Bank ${bankIndex + 1}: 📁 ${folderName}`;
                    banks[bankIndex].folderPath = targetFolder;
                    banks[bankIndex].videos = mergeScannedVideos(banks[bankIndex].videos, data.videos, streamPrefix);
                    saveBanks();
                    renderBankSelector();
                    if (bankIndex === getActiveBankIndex()) {
                        renderVideoGrid();
                        if (autoPlay && banks[bankIndex].videos.length > 0) {
                            playVideoItem(0, false);
                        }
                    }
                    if (typeof onRescanComplete === 'function') {
                        onRescanComplete({ bankIndex, count: banks[bankIndex].videos.length });
                    }
                    return { ok: true, count: banks[bankIndex].videos.length, folder: data.folder || targetFolder };
                }
                return { ok: false, count: 0, folder: data.folder || targetFolder, error: 'Folder is empty or not found' };
            }
            return { ok: false, count: 0, folder: targetFolder, error: data?.message || 'Scan returned no videos' };
        } catch (err) {
            console.warn(`[Bank ${bankIndex + 1}] Folder scan error:`, err);
            return { ok: false, count: 0, folder: targetFolder, error: err?.message || 'Scan failed' };
        }
    }

    function setButtonsBusy(buttons, busy, busyLabel = '⏳ SCANNING...') {
        buttons.filter(Boolean).forEach((btn) => {
            if (busy) {
                if (!btn.dataset.origLabel) btn.dataset.origLabel = btn.textContent;
                btn.disabled = true;
                btn.textContent = busyLabel;
            } else {
                btn.disabled = false;
                if (btn.dataset.origLabel) btn.textContent = btn.dataset.origLabel;
            }
        });
    }

    /**
     * Rescan the currently active bank (and automatically backfill any other
     * empty banks in the background if requested).
     */
    async function rescanActiveBank({ alsoFillEmpty = true, triggerBtn = null } = {}) {
        const banks = getBanks();
        const premapped = getPremappedBanks();
        const activeIdx = getActiveBankIndex();
        const currBank = banks[activeIdx];
        const targetFolder = (currBank && currBank.folderPath && currBank.folderPath !== 'Demo VJ Loops')
            ? currBank.folderPath
            : (premapped?.[activeIdx]?.folderPath || '');

        const btns = [triggerBtn].filter(Boolean);
        setButtonsBusy(btns, true, '⏳ SCANNING...');

        try {
            const res = await scanFolder(targetFolder, activeIdx, {
                autoPlay: (currBank?.videos?.length || 0) === 0,
                allowEmptyClear: false
            });

            if (res.permissionDenied) {
                showToast('⚠️ macOS blocked Documents access — grant Files & Folders permission in Launcher → 🛡️ Setup');
                return res;
            }

            if (res.ok && res.count > 0) {
                const label = targetFolder.split('/').filter(Boolean).pop() || `Bank ${activeIdx + 1}`;
                await syncToPadDeck(activeIdx);
                showToast(`🔄 Rescanned Bank ${activeIdx + 1} (${label}): ${res.count} video${res.count === 1 ? '' : 's'} synced to Pad Deck`);
            } else {
                showToast(`⚠️ No videos found in ${targetFolder || `Bank ${activeIdx + 1}`}. Check path or use 📁 OPEN FOLDER.`);
            }

            if (alsoFillEmpty) {
                banks.forEach((b, idx) => {
                    if (idx !== activeIdx && (!b.videos || b.videos.length === 0)) {
                        const fp = b.folderPath || premapped?.[idx]?.folderPath;
                        if (fp) {
                            setTimeout(() => { scanFolder(fp, idx, { autoPlay: false }); }, (idx + 1) * 120);
                        }
                    }
                });
            }
            return res;
        } finally {
            setButtonsBusy(btns, false);
        }
    }

    /**
     * Rescan all 10 banks sequentially/in small parallel batches and report total
     * clips found.
     */
    async function rescanAllBanks({ triggerBtn = null, notify = true } = {}) {
        if (isScanningAll) return { ok: false, totalClips: 0 };
        isScanningAll = true;
        const banks = getBanks();
        const premapped = getPremappedBanks();
        const activeIdx = getActiveBankIndex();
        const btns = [triggerBtn].filter(Boolean);
        setButtonsBusy(btns, true, '⏳ SCANNING ALL...');

        if (notify) showToast('🔄 Rescanning all 10 video banks...');

        let totalClips = 0;
        let populatedBanks = 0;
        let sawPermissionDenied = false;

        try {
            for (let i = 0; i < banks.length; i++) {
                const b = banks[i];
                const fp = (b && b.folderPath && b.folderPath !== 'Demo VJ Loops')
                    ? b.folderPath
                    : (premapped?.[i]?.folderPath || '');
                if (!fp) continue;
                const res = await scanFolder(fp, i, { autoPlay: false, allowEmptyClear: false });
                if (res.permissionDenied) sawPermissionDenied = true;
                if (res.ok && res.count > 0) {
                    totalClips += res.count;
                    populatedBanks++;
                }
            }

            renderBankSelector();
            renderVideoGrid();

            const activeBank = banks[activeIdx];
            if (activeBank && activeBank.videos && activeBank.videos.length > 0) {
                const titleEl = document.getElementById('video-active-title');
                if (titleEl && (titleEl.textContent.includes('No Video') || !titleEl.textContent.trim())) {
                    playVideoItem(0, false);
                }
            }

            if (totalClips > 0) {
                await syncToPadDeck(activeIdx);
            }

            if (notify) {
                if (sawPermissionDenied && totalClips === 0) {
                    showToast('⚠️ macOS blocked Documents folder — open Launcher → 🛡️ Setup to grant Files & Folders access');
                } else if (totalClips > 0) {
                    showToast(`🎬 Rescanned ${populatedBanks} video banks (${totalClips} clips) & updated Pad Deck!`);
                } else {
                    showToast('⚠️ No videos found across the 10 bank folders. Use 📁 OPEN FOLDER or 🔍 PATH to pick a folder.');
                }
            }

            return { ok: totalClips > 0, totalClips, populatedBanks, permissionDenied: sawPermissionDenied };
        } finally {
            isScanningAll = false;
            setButtonsBusy(btns, false);
        }
    }

    /**
     * Update the VFX Scene Bank's `🎬 VIDEO` helper banner count if present.
     */
    function updateFxBannerVideoStats() {
        const badge = document.getElementById('fx-banner-video-count');
        if (!badge) return;
        const banks = getBanks() || [];
        const totalClips = banks.reduce((sum, b) => sum + ((b && b.videos) ? b.videos.length : 0), 0);
        const nonEmptyBanks = banks.filter(b => b && b.videos && b.videos.length > 0).length;
        badge.textContent = totalClips > 0
            ? `${totalClips} clips across ${nonEmptyBanks} bank${nonEmptyBanks === 1 ? '' : 's'}`
            : '0 clips scanned — click 🔄 RESCAN';
    }

    return {
        scanFolder,
        rescanActiveBank,
        rescanAllBanks,
        syncToPadDeck,
        updateFxBannerVideoStats
    };
}
