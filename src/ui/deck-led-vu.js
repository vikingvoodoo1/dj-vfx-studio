// ============================================================================
// DJ VFX STUDIO — CONSOLE DECK-STYLE SEGMENTED LED VU METER
// (src/ui/deck-led-vu.js)
//
// Renders a classic 16-LED DJ mixer/deck ladder (green -> amber -> red)
// with peak-hold LEDs right beneath the ON AIR box so DJs can immediately
// confirm live audio interface signal pickup. Zero per-frame allocations.
// ============================================================================

import '../styles/deck-led-vu.css';

const THRESHOLDS_DB = [-48, -42, -36, -30, -24, -18, -15, -12, -9, -6, -4, -3, -2, -1, -0.5, -0.1];

export function initDeckLedVuMeter() {
    const root = document.getElementById('console-deck-vu-strip');
    if (!root) {
        return { update: () => {} };
    }

    const sourceEl = document.getElementById('console-deck-vu-source');
    const dbEl = document.getElementById('console-deck-vu-db');
    const badgeEl = document.getElementById('console-deck-vu-badge');
    const rowPeakEl = document.getElementById('console-deck-vu-leds-peak');
    const rowRmsEl = document.getElementById('console-deck-vu-leds-rms');

    const buildLeds = (container) => {
        if (!container) return [];
        container.innerHTML = '';
        const nodes = [];
        for (let i = 0; i < THRESHOLDS_DB.length; i++) {
            const led = document.createElement('span');
            const zone = i >= 14 ? 'red' : (i >= 10 ? 'amber' : 'green');
            led.className = `deck-vu-led ${zone}`;
            container.appendChild(led);
            nodes.push(led);
        }
        return nodes;
    };

    const peakLeds = buildLeds(rowPeakEl);
    const rmsLeds = buildLeds(rowRmsEl);

    let lastPeakLit = -1;
    let lastPeakHold = -1;
    let lastRmsLit = -1;
    let lastSignal = null;
    let lastClip = null;
    let lastSourceSig = '';
    let lastDbText = '';
    let holdDb = -60;
    let holdTs = 0;
    let clipUntilTs = 0;

    function countLit(db) {
        let n = 0;
        for (let i = 0; i < THRESHOLDS_DB.length; i++) {
            if (db >= THRESHOLDS_DB[i]) n = i + 1;
        }
        return n;
    }

    function applyRow(leds, litCount, holdIdx, prevLit, prevHold) {
        if (litCount === prevLit && holdIdx === prevHold) return;
        for (let i = 0; i < leds.length; i++) {
            const shouldLit = i < litCount;
            const shouldHold = !shouldLit && i === holdIdx;
            leds[i].classList.toggle('lit', shouldLit);
            leds[i].classList.toggle('hold', shouldHold);
        }
    }

    return {
        update(data, now = performance.now()) {
            if (!data) return;

            const isLiveAudio = data.sourceType === 'audio_interface';
            const peakDb = Number.isFinite(data.peakDb) ? data.peakDb : -60;
            const rmsDb = Number.isFinite(data.rmsDb)
                ? data.rmsDb
                : (Number.isFinite(data.vuRmsPercent) ? -48 + (data.vuRmsPercent / 100) * 48 : peakDb - 5);

            // Smooth peak-hold decay
            if (peakDb >= holdDb || (now - holdTs > 1100)) {
                holdDb = Math.max(peakDb, holdDb - 1.5);
                if (peakDb >= holdDb - 0.2) holdTs = now;
            }

            if (data.isClipping || peakDb >= -0.5) {
                clipUntilTs = now + 2000;
            }
            const isClip = now < clipUntilTs;
            const hasSignal = peakDb > -46;

            const peakLit = countLit(peakDb);
            const rmsLit = countLit(rmsDb);
            const holdIdx = holdDb > -48 ? Math.max(0, countLit(holdDb) - 1) : -1;

            applyRow(peakLeds, peakLit, holdIdx, lastPeakLit, lastPeakHold);
            applyRow(rmsLeds, rmsLit, -1, lastRmsLit, -1);
            lastPeakLit = peakLit;
            lastPeakHold = holdIdx;
            lastRmsLit = rmsLit;

            if (hasSignal !== lastSignal) {
                lastSignal = hasSignal;
                root.classList.toggle('has-signal', hasSignal);
            }
            if (isClip !== lastClip) {
                lastClip = isClip;
                root.classList.toggle('is-clipping', isClip);
            }

            if (badgeEl) {
                const nextBadge = isClip ? 'CLIP' : (hasSignal ? (isLiveAudio ? 'SIGNAL' : 'DECK') : 'QUIET');
                if (badgeEl.textContent !== nextBadge) badgeEl.textContent = nextBadge;
            }

            if (dbEl) {
                const nextDb = peakDb <= -58 ? '-∞ dB' : `${peakDb.toFixed(1)} dB`;
                if (nextDb !== lastDbText) {
                    lastDbText = nextDb;
                    dbEl.textContent = nextDb;
                }
            }

            if (sourceEl) {
                const rawName = isLiveAudio ? (data.sourceLabel || 'AUDIO IN') : 'AUDIO STANDBY';
                const sig = `${isLiveAudio}|${rawName}`;
                if (sig !== lastSourceSig) {
                    lastSourceSig = sig;
                    sourceEl.textContent = rawName.toUpperCase();
                    sourceEl.title = isLiveAudio
                        ? `Live audio interface input: ${rawName}`
                        : 'Waiting for audio interface input (click Audio Setup to select UMC404HD)';
                }
            }
        }
    };
}
