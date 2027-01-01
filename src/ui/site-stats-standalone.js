// ============================================================================
// DJ VFX STUDIO — STANDALONE WIDESCREEN WEBSITE STATS ENTRY
// (src/ui/site-stats-standalone.js)
//
// Powers /site-stats.html inside DJ VFX Launcher.app (macOS), Electron
// Launcher, and external browser windows with full widescreen responsiveness.
// ============================================================================

import { initSiteStatsPane } from './site-stats-pane.js';

let toastTimer = null;
function showToast(msg) {
    const el = document.getElementById('stats-toast');
    if (!el) return;
    el.textContent = String(msg || '');
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}

const controller = initSiteStatsPane({ showToast });
if (controller) {
    controller.onTabActivated();
    let resizeRaf = 0;
    window.addEventListener('resize', () => {
        if (resizeRaf) cancelAnimationFrame(resizeRaf);
        resizeRaf = requestAnimationFrame(() => {
            if (typeof controller.redraw === 'function') controller.redraw();
        });
    });
}
