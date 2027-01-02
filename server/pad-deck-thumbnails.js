/**
 * DJ VFX Studio — Pad Deck Static Thumbnail Generator & Disk Cache
 * ---------------------------------------------------------------------------
 * Generates & persistently caches crisp static thumbnails for:
 *  1) All 28 3D VFX Scenes (0..27) -> cached in server/.thumb-cache/vfx/
 *  2) All local Video Clips (.mp4, .mov, .webm, .m4v, .mkv) -> hardware-
 *     extracted via macOS QuickLook (qlmanage) + sips JPEG compression (or
 *     ffmpeg if installed), cached in server/.thumb-cache/videos/ keyed by
 *     SHA-1(path|mtime|size) so repeat loads return from disk in <2ms.
 */

import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { execFile } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CACHE_ROOT = path.join(__dirname, '.thumb-cache');
const VFX_CACHE_DIR = path.join(CACHE_ROOT, 'vfx');
const VIDEO_CACHE_DIR = path.join(CACHE_ROOT, 'videos');

const MAX_CONCURRENT_VIDEO_JOBS = 2;
let activeVideoJobs = 0;
const videoJobQueue = [];
const inFlightVideoThumbs = new Map();

function ensureCacheDirs() {
    try { fs.mkdirSync(VFX_CACHE_DIR, { recursive: true }); } catch (_) {}
    try { fs.mkdirSync(VIDEO_CACHE_DIR, { recursive: true }); } catch (_) {}
}

function escXml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function execFileAsync(cmd, args, timeoutMs = 12000) {
    return new Promise((resolve, reject) => {
        execFile(cmd, args, { timeout: timeoutMs }, (err, stdout, stderr) => {
            if (err) reject(err);
            else resolve({ stdout, stderr });
        });
    });
}

function runBoundedVideoJob(fn) {
    return new Promise((resolve, reject) => {
        const execute = () => {
            activeVideoJobs++;
            Promise.resolve()
                .then(fn)
                .then(resolve, reject)
                .finally(() => {
                    activeVideoJobs--;
                    if (videoJobQueue.length > 0 && activeVideoJobs < MAX_CONCURRENT_VIDEO_JOBS) {
                        const next = videoJobQueue.shift();
                        next();
                    }
                });
        };
        if (activeVideoJobs < MAX_CONCURRENT_VIDEO_JOBS) {
            execute();
        } else {
            videoJobQueue.push(execute);
        }
    });
}

// =========================================================================
// 1. ART-DIRECTED STATIC THUMBNAILS FOR ALL 28 VFX SCENES (320x180 SVG)
// =========================================================================

function buildVfxSceneSvg(fxId) {
    const id = Number(fxId) || 0;
    const w = 320;
    const h = 180;
    let body = '';

    switch (id) {
        case 0: {
            // 01: 3D Studio EQ
            const heights = [48, 86, 118, 96, 128, 108, 76, 54];
            const bars = heights.map((bh, i) => {
                const x = 30 + i * 33;
                const y = 138 - bh;
                return `<rect x="${x}" y="${y}" width="24" height="${bh}" rx="3" fill="url(#eqg)" opacity="0.95"/>
                        <rect x="${x}" y="${y - 6}" width="24" height="3" rx="1.5" fill="#ffffff" opacity="0.9"/>
                        <rect x="${x}" y="142" width="24" height="${Math.round(bh * 0.25)}" rx="2" fill="url(#eqg)" opacity="0.22"/>`;
            }).join('');
            body = `
                <defs>
                    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#060c1a"/><stop offset="100%" stop-color="#05070e"/></linearGradient>
                    <linearGradient id="eqg" x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stop-color="#00aaff"/><stop offset="55%" stop-color="#00ffcc"/><stop offset="100%" stop-color="#ff00aa"/></linearGradient>
                </defs>
                <rect width="${w}" height="${h}" fill="url(#bg)"/>
                <line x1="16" y1="140" x2="304" y2="140" stroke="#00ffcc" stroke-opacity="0.35" stroke-width="1.5"/>
                ${bars}`;
            break;
        }
        case 1: {
            // 02: Circular Spectrum
            let spikes = '';
            for (let i = 0; i < 36; i++) {
                const ang = (i / 36) * Math.PI * 2;
                const len = 18 + Math.round((Math.sin(i * 1.7) * 0.5 + 0.5) * 34);
                const x1 = (160 + Math.cos(ang) * 36).toFixed(1);
                const y1 = (88 + Math.sin(ang) * 36).toFixed(1);
                const x2 = (160 + Math.cos(ang) * (36 + len)).toFixed(1);
                const y2 = (88 + Math.sin(ang) * (36 + len)).toFixed(1);
                const col = i % 3 === 0 ? '#00ffcc' : (i % 3 === 1 ? '#00b4ff' : '#bb44ff');
                spikes += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="3.2" stroke-linecap="round"/>`;
            }
            body = `
                <defs><radialGradient id="cg" cx="50%" cy="49%" r="55%"><stop offset="0%" stop-color="#00e5ff" stop-opacity="0.4"/><stop offset="55%" stop-color="#1b0d38" stop-opacity="0.5"/><stop offset="100%" stop-color="#060812"/></radialGradient></defs>
                <rect width="${w}" height="${h}" fill="url(#cg)"/>
                ${spikes}
                <circle cx="160" cy="88" r="32" fill="#070a14" stroke="#00ffcc" stroke-width="2.5"/>
                <circle cx="160" cy="88" r="18" fill="none" stroke="#ff00aa" stroke-width="1.5" stroke-dasharray="4 3"/>`;
            break;
        }
        case 2: {
            // 03: Fluid Wave Matrix
            body = `
                <defs>
                    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#040d1e"/><stop offset="100%" stop-color="#0a061c"/></linearGradient>
                    <linearGradient id="w1" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#00aaff"/><stop offset="50%" stop-color="#00ffcc"/><stop offset="100%" stop-color="#7744ff"/></linearGradient>
                </defs>
                <rect width="${w}" height="${h}" fill="url(#bg)"/>
                <path d="M0 104 Q 55 44, 110 92 T 220 84 T 320 96 L320 180 L0 180 Z" fill="#00aaff" opacity="0.16"/>
                <path d="M0 98 Q 60 32, 120 90 T 240 82 T 320 92" fill="none" stroke="url(#w1)" stroke-width="4"/>
                <path d="M0 112 Q 75 62, 150 105 T 320 86" fill="none" stroke="#ff33aa" stroke-width="2.5" opacity="0.8"/>
                <path d="M0 78 Q 80 120, 160 72 T 320 108" fill="none" stroke="#00ffcc" stroke-width="2" opacity="0.7"/>`;
            break;
        }
        case 3: {
            // 04: Hellfire Waveforms
            body = `
                <defs>
                    <radialGradient id="fg" cx="50%" cy="75%" r="70%"><stop offset="0%" stop-color="#ff6600" stop-opacity="0.75"/><stop offset="50%" stop-color="#880800" stop-opacity="0.5"/><stop offset="100%" stop-color="#090204"/></radialGradient>
                </defs>
                <rect width="${w}" height="${h}" fill="url(#fg)"/>
                <path d="M0 125 L25 90 L48 114 L74 52 L102 108 L130 42 L160 110 L188 36 L216 105 L245 58 L272 112 L296 76 L320 118 L320 180 L0 180 Z" fill="#ff3300" opacity="0.45"/>
                <path d="M0 112 L28 74 L55 104 L85 44 L118 98 L150 30 L180 96 L210 42 L240 100 L270 60 L300 94 L320 82" fill="none" stroke="#ffcc22" stroke-width="3.2"/>
                <path d="M0 128 L34 94 L72 120 L114 76 L160 118 L204 72 L248 118 L288 88 L320 112" fill="none" stroke="#ff2200" stroke-width="3"/>`;
            break;
        }
        case 4: {
            // 05: Spinning Disco Ball
            let facets = '';
            for (let r = -3; r <= 3; r++) {
                for (let c = -4; c <= 4; c++) {
                    const fx = 160 + c * 11;
                    const fy = 86 + r * 11;
                    if ((fx - 160) ** 2 + (fy - 86) ** 2 < 46 * 46) {
                        const luma = ((r + c) % 2 === 0) ? '#ffffff' : ((r * c) % 3 === 0 ? '#ff66dd' : '#88ddff');
                        facets += `<rect x="${fx - 4}" y="${fy - 4}" width="8" height="8" rx="1" fill="${luma}" opacity="${0.35 + ((Math.abs(r + c * 3) % 5) * 0.13)}"/>`;
                    }
                }
            }
            body = `
                <defs><radialGradient id="dbg" cx="50%" cy="48%" r="60%"><stop offset="0%" stop-color="#3a0a48"/><stop offset="100%" stop-color="#05060d"/></radialGradient></defs>
                <rect width="${w}" height="${h}" fill="url(#dbg)"/>
                <polygon points="160,86 15,20 45,0" fill="#ff00cc" opacity="0.22"/>
                <polygon points="160,86 305,22 275,0" fill="#00e5ff" opacity="0.24"/>
                <polygon points="160,86 0,145 30,180" fill="#ffaa00" opacity="0.18"/>
                <polygon points="160,86 320,140 280,180" fill="#ff44bb" opacity="0.2"/>
                <line x1="160" y1="0" x2="160" y2="38" stroke="#dddddd" stroke-width="2"/>
                <circle cx="160" cy="86" r="48" fill="#1b2236" stroke="#ffffff" stroke-opacity="0.55" stroke-width="1.5"/>
                ${facets}
                <circle cx="144" cy="68" r="10" fill="#ffffff" opacity="0.55"/>`;
            break;
        }
        case 5: {
            // 06: Dual-Bank Lasers
            body = `
                <rect width="${w}" height="${h}" fill="#04080e"/>
                <polygon points="36,16 320,110 270,180 120,180" fill="#00ff88" opacity="0.14"/>
                <polygon points="284,16 0,110 50,180 200,180" fill="#00e5ff" opacity="0.14"/>
                <line x1="36" y1="16" x2="155" y2="180" stroke="#00ff88" stroke-width="2.5"/>
                <line x1="36" y1="16" x2="235" y2="180" stroke="#00ff88" stroke-width="3"/>
                <line x1="36" y1="16" x2="315" y2="135" stroke="#88ffcc" stroke-width="2"/>
                <line x1="284" y1="16" x2="165" y2="180" stroke="#00e5ff" stroke-width="2.5"/>
                <line x1="284" y1="16" x2="85" y2="180" stroke="#00e5ff" stroke-width="3"/>
                <line x1="284" y1="16" x2="5" y2="135" stroke="#aaffff" stroke-width="2"/>
                <circle cx="36" cy="16" r="7" fill="#ffffff"/><circle cx="284" cy="16" r="7" fill="#ffffff"/>`;
            break;
        }
        case 6: {
            // 07: Saber Multi-Beams
            body = `
                <rect width="${w}" height="${h}" fill="#0a0312"/>
                <line x1="20" y1="165" x2="280" y2="18" stroke="#ff0055" stroke-width="10" stroke-opacity="0.35" stroke-linecap="round"/>
                <line x1="20" y1="165" x2="280" y2="18" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
                <line x1="300" y1="165" x2="40" y2="18" stroke="#00e5ff" stroke-width="10" stroke-opacity="0.35" stroke-linecap="round"/>
                <line x1="300" y1="165" x2="40" y2="18" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
                <line x1="160" y1="172" x2="160" y2="12" stroke="#bb44ff" stroke-width="8" stroke-opacity="0.35" stroke-linecap="round"/>
                <line x1="160" y1="172" x2="160" y2="12" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/>
                <circle cx="160" cy="91" r="18" fill="#ffffff" opacity="0.25"/>`;
            break;
        }
        case 7: {
            // 08: Strobe Rings
            body = `
                <defs><radialGradient id="sr" cx="50%" cy="50%" r="55%"><stop offset="0%" stop-color="#9944ff" stop-opacity="0.45"/><stop offset="100%" stop-color="#05040d"/></radialGradient></defs>
                <rect width="${w}" height="${h}" fill="url(#sr)"/>
                <circle cx="160" cy="88" r="78" fill="none" stroke="#aa66ff" stroke-width="2" opacity="0.45"/>
                <circle cx="160" cy="88" r="60" fill="none" stroke="#ff33cc" stroke-width="3.2" opacity="0.75"/>
                <circle cx="160" cy="88" r="42" fill="none" stroke="#00ffcc" stroke-width="3.5" opacity="0.9"/>
                <circle cx="160" cy="88" r="24" fill="none" stroke="#ffffff" stroke-width="3" opacity="0.95"/>
                <circle cx="160" cy="88" r="9" fill="#ffffff"/>`;
            break;
        }
        case 8: {
            // 09: Synthwave Grid
            let lines = '';
            for (let i = -5; i <= 5; i++) {
                lines += `<line x1="${160 + i * 16}" y1="74" x2="${160 + i * 56}" y2="180" stroke="#ff00aa" stroke-width="1.6" opacity="0.8"/>`;
            }
            for (let y of [82, 93, 108, 128, 152]) {
                lines += `<line x1="0" y1="${y}" x2="320" y2="${y}" stroke="#00e5ff" stroke-width="1.5" opacity="0.75"/>`;
            }
            body = `
                <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#14042a"/><stop offset="42%" stop-color="#4e0854"/><stop offset="45%" stop-color="#070414"/></linearGradient></defs>
                <rect width="${w}" height="${h}" fill="url(#sky)"/>
                <line x1="0" y1="74" x2="320" y2="74" stroke="#ff44dd" stroke-width="2.5"/>
                ${lines}`;
            break;
        }
        case 9: {
            // 10: Synthwave River & Sun
            body = `
                <defs>
                    <linearGradient id="swsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#190535"/><stop offset="52%" stop-color="#7c1258"/><stop offset="55%" stop-color="#090418"/></linearGradient>
                    <linearGradient id="sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffee44"/><stop offset="50%" stop-color="#ff6600"/><stop offset="100%" stop-color="#ff0088"/></linearGradient>
                </defs>
                <rect width="${w}" height="${h}" fill="url(#swsky)"/>
                <circle cx="160" cy="82" r="46" fill="url(#sun)"/>
                <rect x="110" y="76" width="100" height="4" fill="#3a0a3c"/>
                <rect x="110" y="85" width="100" height="5" fill="#3a0a3c"/>
                <rect x="110" y="95" width="100" height="6" fill="#3a0a3c"/>
                <rect x="0" y="98" width="320" height="82" fill="#090418"/>
                <polygon points="140,98 180,98 220,180 100,180" fill="url(#sun)" opacity="0.28"/>
                <polygon points="0,98 75,66 132,98" fill="#16062c"/><polygon points="188,98 250,62 320,98" fill="#16062c"/>
                <line x1="0" y1="98" x2="320" y2="98" stroke="#ff22aa" stroke-width="2"/>`;
            break;
        }
        case 10: {
            // 11: Matrix Code Rain
            const cols = [18, 44, 72, 100, 128, 156, 184, 212, 240, 268, 294];
            const glyphs = cols.map((x, i) => {
                const top = (i * 19) % 55;
                return `<text x="${x}" y="${top + 26}" fill="#00ff55" opacity="0.45" font-family="monospace" font-size="14" font-weight="700">0</text>
                        <text x="${x}" y="${top + 48}" fill="#00ff66" opacity="0.7" font-family="monospace" font-size="14" font-weight="700">1</text>
                        <text x="${x}" y="${top + 70}" fill="#00ff88" opacity="0.9" font-family="monospace" font-size="14" font-weight="700">7</text>
                        <text x="${x}" y="${top + 92}" fill="#ccffdd" font-family="monospace" font-size="15" font-weight="900">9</text>`;
            }).join('');
            body = `<rect width="${w}" height="${h}" fill="#020b05"/>${glyphs}`;
            break;
        }
        case 11: {
            // 12: Retro Arcade 80s
            body = `
                <rect width="${w}" height="${h}" fill="#0c0622"/>
                <g fill="#00ffcc">
                    <rect x="82" y="42" width="12" height="12"/><rect x="130" y="42" width="12" height="12"/>
                    <rect x="94" y="54" width="36" height="12"/><rect x="70" y="66" width="84" height="24"/>
                    <rect x="82" y="90" width="12" height="12"/><rect x="130" y="90" width="12" height="12"/>
                </g>
                <g fill="#ffaa00">
                    <rect x="196" y="48" width="10" height="10"/><rect x="236" y="48" width="10" height="10"/>
                    <rect x="186" y="58" width="70" height="22"/><rect x="196" y="80" width="12" height="10"/><rect x="234" y="80" width="12" height="10"/>
                </g>
                <rect x="0" y="128" width="320" height="4" fill="#ff00aa" opacity="0.8"/>`;
            break;
        }
        case 12: {
            // 13: Warp Starfield
            let streaks = '';
            for (let i = 0; i < 28; i++) {
                const ang = (i / 28) * Math.PI * 2;
                const r1 = 16 + (i % 4) * 10;
                const r2 = r1 + 36 + (i % 3) * 24;
                const x1 = (160 + Math.cos(ang) * r1).toFixed(1);
                const y1 = (88 + Math.sin(ang) * r1).toFixed(1);
                const x2 = (160 + Math.cos(ang) * r2).toFixed(1);
                const y2 = (88 + Math.sin(ang) * r2).toFixed(1);
                streaks += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${i % 2 ? '#ffffff' : '#55bbff'}" stroke-width="${1.4 + (i % 3) * 0.6}" stroke-linecap="round"/>`;
            }
            body = `<rect width="${w}" height="${h}" fill="#020512"/>${streaks}<circle cx="160" cy="88" r="10" fill="#66ccff" opacity="0.45"/>`;
            break;
        }
        case 13: {
            // 14: Spiral Galaxy Vortex
            body = `
                <defs><radialGradient id="gal" cx="50%" cy="48%" r="55%"><stop offset="0%" stop-color="#ffe6a8"/><stop offset="28%" stop-color="#aa55ff" stop-opacity="0.8"/><stop offset="70%" stop-color="#1b0c3b" stop-opacity="0.6"/><stop offset="100%" stop-color="#04040c"/></radialGradient></defs>
                <rect width="${w}" height="${h}" fill="url(#gal)"/>
                <ellipse cx="160" cy="88" rx="110" ry="38" transform="rotate(-18 160 88)" fill="none" stroke="#cc88ff" stroke-width="5" stroke-dasharray="28 14" opacity="0.7"/>
                <ellipse cx="160" cy="88" rx="76" ry="25" transform="rotate(-18 160 88)" fill="none" stroke="#66ddff" stroke-width="4" stroke-dasharray="20 12" opacity="0.8"/>
                <circle cx="160" cy="88" r="16" fill="#ffffff" opacity="0.88"/>`;
            break;
        }
        case 14: {
            // 15: Hyper Particle Stream
            let dots = '';
            for (let i = 0; i < 34; i++) {
                const t = i / 33;
                const x = (12 + t * 296).toFixed(1);
                const y = (90 + Math.sin(t * Math.PI * 2.5) * 34 + Math.cos(i * 2.1) * 14).toFixed(1);
                const r = 2 + (i % 5) * 1.3;
                const col = i % 3 === 0 ? '#00ffcc' : (i % 3 === 1 ? '#ffcc44' : '#ff44cc');
                dots += `<circle cx="${x}" cy="${y}" r="${r}" fill="${col}" opacity="${0.45 + (i % 4) * 0.16}"/>`;
            }
            body = `<rect width="${w}" height="${h}" fill="#050814"/><path d="M0 95 Q 85 45, 160 90 T 320 82" fill="none" stroke="#00ffcc" stroke-width="2" opacity="0.35"/>${dots}`;
            break;
        }
        case 15: {
            // 16: Time.is Clock
            body = `
                <rect width="${w}" height="${h}" fill="#0a0408"/>
                <rect x="26" y="42" width="268" height="78" rx="8" fill="#14060b" stroke="#ff2244" stroke-width="2"/>
                <text x="160" y="96" text-anchor="middle" fill="#ffffff" font-family="ui-monospace, Menlo, monospace" font-size="40" font-weight="900" letter-spacing="3">00:00:00</text>
                <text x="160" y="136" text-anchor="middle" fill="#ff4466" font-family="ui-monospace, Menlo, monospace" font-size="11" font-weight="800" letter-spacing="2">ATOMIC SYNC • LIVE</text>`;
            break;
        }
        case 16: {
            // 17: Sweeping Godrays
            body = `
                <rect width="${w}" height="${h}" fill="#0c0804"/>
                <polygon points="90,0 130,0 220,180 40,180" fill="#ffcc33" opacity="0.28"/>
                <polygon points="150,0 190,0 310,180 140,180" fill="#ff9922" opacity="0.24"/>
                <polygon points="210,0 245,0 130,180 10,180" fill="#ffe688" opacity="0.2"/>
                <circle cx="110" cy="8" r="14" fill="#fff4cc" opacity="0.85"/>
                <circle cx="170" cy="8" r="14" fill="#fff4cc" opacity="0.85"/>
                <circle cx="228" cy="8" r="14" fill="#fff4cc" opacity="0.85"/>`;
            break;
        }
        case 17: {
            // 18: White Godrays & Fog
            body = `
                <defs><linearGradient id="fog" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0b101b"/><stop offset="100%" stop-color="#1c273b"/></linearGradient></defs>
                <rect width="${w}" height="${h}" fill="url(#fog)"/>
                <polygon points="60,0 95,0 175,180 20,180" fill="#ffffff" opacity="0.24"/>
                <polygon points="142,0 178,0 240,180 85,180" fill="#e6f4ff" opacity="0.28"/>
                <polygon points="225,0 260,0 310,180 170,180" fill="#ffffff" opacity="0.22"/>`;
            break;
        }
        case 18: {
            // 19: Disco Floor & Godrays
            let tiles = '';
            const cols = ['#ff00aa', '#00e5ff', '#ffcc00', '#aa44ff', '#00ff88'];
            for (let r = 0; r < 3; r++) {
                for (let c = 0; c < 6; c++) {
                    const col = cols[(r * 3 + c) % cols.length];
                    tiles += `<rect x="${20 + c * 47}" y="${102 + r * 24}" width="42" height="19" rx="2" fill="${col}" opacity="0.72"/>`;
                }
            }
            body = `
                <rect width="${w}" height="${h}" fill="#090414"/>
                <polygon points="100,0 130,0 210,110 60,110" fill="#ff66dd" opacity="0.24"/>
                <polygon points="190,0 220,0 270,110 120,110" fill="#00e5ff" opacity="0.24"/>
                ${tiles}`;
            break;
        }
        case 19: {
            // 20: VHS Dreamlover
            body = `
                <defs><linearGradient id="dl" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2c083a"/><stop offset="50%" stop-color="#7a155a"/><stop offset="100%" stop-color="#141a4a"/></linearGradient></defs>
                <rect width="${w}" height="${h}" fill="url(#dl)"/>
                <rect x="0" y="34" width="320" height="4" fill="#00ffcc" opacity="0.35"/>
                <rect x="0" y="128" width="320" height="6" fill="#ff66cc" opacity="0.35"/>
                <text x="162" y="88" text-anchor="middle" fill="#00ffff" opacity="0.65" font-family="sans-serif" font-size="28" font-weight="900" font-style="italic">DREAMLOVER</text>
                <text x="158" y="86" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="28" font-weight="900" font-style="italic">DREAMLOVER</text>
                <text x="24" y="28" fill="#00ff88" font-family="monospace" font-size="11" font-weight="800">▶ PLAY VHS</text>`;
            break;
        }
        case 20: {
            // 21: Pumpkin Disco
            body = `
                <defs><radialGradient id="pk" cx="50%" cy="55%" r="60%"><stop offset="0%" stop-color="#662200"/><stop offset="100%" stop-color="#0b0414"/></radialGradient></defs>
                <rect width="${w}" height="${h}" fill="url(#pk)"/>
                <polygon points="160,86 0,10 40,0" fill="#ff7700" opacity="0.26"/>
                <polygon points="160,86 320,10 280,0" fill="#bb44ff" opacity="0.24"/>
                <rect x="154" y="28" width="12" height="18" rx="3" fill="#44aa33"/>
                <ellipse cx="160" cy="88" rx="54" ry="44" fill="#ff6a00" stroke="#ffaa22" stroke-width="2"/>
                <polygon points="134,72 150,72 142,84" fill="#ffee55"/>
                <polygon points="170,72 186,72 178,84" fill="#ffee55"/>
                <path d="M132 100 Q 160 120, 188 100 L180 108 L170 102 L160 110 L150 102 L140 108 Z" fill="#ffee55"/>`;
            break;
        }
        case 21: {
            // 22: Haunted Manor
            body = `
                <defs><linearGradient id="hm" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#12092a"/><stop offset="100%" stop-color="#05050d"/></linearGradient></defs>
                <rect width="${w}" height="${h}" fill="url(#hm)"/>
                <circle cx="242" cy="48" r="28" fill="#efe7ff" opacity="0.88"/>
                <polygon points="90,145 90,74 115,44 140,74 140,145" fill="#0d0a1a"/>
                <polygon points="140,145 140,60 165,30 190,60 190,145" fill="#090714"/>
                <polygon points="190,145 190,82 215,58 236,82 236,145" fill="#0d0a1a"/>
                <rect x="108" y="88" width="14" height="20" fill="#ffaa22"/>
                <rect x="158" y="72" width="14" height="22" fill="#ffaa22"/>
                <rect x="206" y="96" width="12" height="18" fill="#88ff44"/>`;
            break;
        }
        case 22: {
            // 23: Cyber Cinema Video Arena
            body = `
                <rect width="${w}" height="${h}" fill="#050914"/>
                <rect x="34" y="24" width="252" height="118" rx="10" fill="#0b182c" stroke="#00e5ff" stroke-width="2.5"/>
                <polygon points="144,62 190,83 144,104" fill="#00ffcc"/>
                <circle cx="160" cy="83" r="32" fill="none" stroke="#00ffcc" stroke-width="2" opacity="0.6"/>`;
            break;
        }
        case 23: {
            // 24: Retro VHS Text
            body = `
                <rect width="${w}" height="${h}" fill="#0b0518"/>
                <rect x="0" y="40" width="320" height="3" fill="#ff00aa" opacity="0.4"/>
                <rect x="0" y="122" width="320" height="3" fill="#00ffcc" opacity="0.4"/>
                <text x="163" y="96" text-anchor="middle" fill="#ff00aa" opacity="0.7" font-family="monospace" font-size="38" font-weight="900">VHS FX</text>
                <text x="157" y="94" text-anchor="middle" fill="#00ffff" opacity="0.7" font-family="monospace" font-size="38" font-weight="900">VHS FX</text>
                <text x="160" y="95" text-anchor="middle" fill="#ffffff" font-family="monospace" font-size="38" font-weight="900">VHS FX</text>`;
            break;
        }
        case 24: {
            // 25: Another Chance
            body = `
                <defs><radialGradient id="ac" cx="50%" cy="48%" r="58%"><stop offset="0%" stop-color="#880838"/><stop offset="100%" stop-color="#09030c"/></radialGradient></defs>
                <rect width="${w}" height="${h}" fill="url(#ac)"/>
                <circle cx="160" cy="86" r="64" fill="none" stroke="#ff2266" stroke-width="2" opacity="0.4"/>
                <path d="M160 124 C160 124, 108 92, 108 64 C108 46, 124 36, 140 36 C150 36, 157 42, 160 49 C163 42, 170 36, 180 36 C196 36, 212 46, 212 64 C212 92, 160 124, 160 124 Z" fill="#ff1155" stroke="#ff99bb" stroke-width="3"/>`;
            break;
        }
        case 25: {
            // 26: Retro Glitch Xmas
            body = `
                <rect width="${w}" height="${h}" fill="#0a0318"/>
                <polygon points="163,24 114,126 212,126" fill="none" stroke="#ff00cc" stroke-width="3" opacity="0.7"/>
                <polygon points="157,24 108,126 206,126" fill="none" stroke="#00ffff" stroke-width="3" opacity="0.75"/>
                <polygon points="160,24 112,126 208,126" fill="#00ff88" opacity="0.22" stroke="#00ff88" stroke-width="2.5"/>
                <rect x="134" y="70" width="52" height="5" fill="#ff00aa"/>
                <rect x="122" y="92" width="76" height="5" fill="#00ffff"/>
                <rect x="114" y="112" width="92" height="5" fill="#ffee44"/>
                <polygon points="160,12 164,22 174,22 166,28 169,38 160,32 151,38 154,28 146,22 156,22" fill="#ffee44"/>`;
            break;
        }
        case 26: {
            // 27: Spinning Xmas Bauble
            body = `
                <defs>
                    <radialGradient id="xb" cx="38%" cy="35%" r="60%"><stop offset="0%" stop-color="#ff6677"/><stop offset="48%" stop-color="#cc0022"/><stop offset="100%" stop-color="#44000c"/></radialGradient>
                </defs>
                <rect width="${w}" height="${h}" fill="#070510"/>
                <line x1="160" y1="0" x2="160" y2="34" stroke="#ffd166" stroke-width="2.5"/>
                <rect x="148" y="34" width="24" height="12" rx="3" fill="#ffd166"/>
                <path d="M160 36 C138 20, 128 40, 148 44 M160 36 C182 20, 192 40, 172 44" fill="none" stroke="#ff2244" stroke-width="5" stroke-linecap="round"/>
                <circle cx="160" cy="96" r="50" fill="url(#xb)" stroke="#ffd166" stroke-opacity="0.65" stroke-width="2"/>
                <path d="M112 96 Q 160 112, 208 96" fill="none" stroke="#ffd166" stroke-width="3" stroke-dasharray="6 4"/>
                <circle cx="64" cy="40" r="2.5" fill="#ffffff" opacity="0.8"/><circle cx="256" cy="54" r="3" fill="#ffffff" opacity="0.85"/><circle cx="88" cy="134" r="2" fill="#ffffff" opacity="0.7"/>`;
            break;
        }
        case 27: {
            // 28: Hanging Xmas Baubles (multiple gold/red/silver/purple baubles on silver strings + snow)
            const baubles = [
                { x: 54,  y: 66,  r: 20, c1: '#ffe699', c2: '#b87a00' },
                { x: 108, y: 92,  r: 24, c1: '#ff6677', c2: '#99001c' },
                { x: 162, y: 64,  r: 26, c1: '#ffffff', c2: '#7a8a9e' },
                { x: 218, y: 96,  r: 22, c1: '#d899ff', c2: '#5a189a' },
                { x: 270, y: 68,  r: 20, c1: '#ffe699', c2: '#b87a00' }
            ];
            const defs = baubles.map((b, i) =>
                `<radialGradient id="hb${i}" cx="35%" cy="32%" r="65%"><stop offset="0%" stop-color="${b.c1}"/><stop offset="100%" stop-color="${b.c2}"/></radialGradient>`
            ).join('');
            const items = baubles.map((b, i) => `
                <line x1="${b.x}" y1="0" x2="${b.x}" y2="${b.y - b.r}" stroke="#d8e2f0" stroke-width="1.6" opacity="0.85"/>
                <rect x="${b.x - 5}" y="${b.y - b.r - 4}" width="10" height="6" rx="1.5" fill="#e2e8f0"/>
                <circle cx="${b.x}" cy="${b.y}" r="${b.r}" fill="url(#hb${i})"/>
                <path d="M${b.x - b.r * 0.72} ${b.y - b.r * 0.55} Q ${b.x} ${b.y - b.r * 1.05}, ${b.x + b.r * 0.72} ${b.y - b.r * 0.55}" fill="none" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round" opacity="0.88"/>
            `).join('');
            body = `
                <defs>${defs}</defs>
                <rect width="${w}" height="${h}" fill="#000000"/>
                ${items}
                <path d="M0 158 Q 80 144, 160 154 T 320 150 L320 180 L0 180 Z" fill="#e8f2ff" opacity="0.85"/>
                <circle cx="36" cy="116" r="3" fill="#ffffff" opacity="0.85"/><circle cx="136" cy="40" r="2.8" fill="#ffffff" opacity="0.8"/><circle cx="246" cy="126" r="3.4" fill="#ffffff" opacity="0.9"/><circle cx="190" cy="134" r="2.5" fill="#ffffff" opacity="0.8"/>`;
            break;
        }
        case 28: {
            // 29: Christmas Ski Village (Alpine Twilight, Aurora, Fractal Mountains, Santa Sleigh, Ski Lift, Glowing Lodge & Big Tree)
            body = `
                <defs>
                    <linearGradient id="svSky" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stop-color="#030815"/><stop offset="58%" stop-color="#112b54"/><stop offset="100%" stop-color="#2c4e7c"/>
                    </linearGradient>
                    <linearGradient id="svAurora" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stop-color="#2af5b4" stop-opacity="0.15"/><stop offset="50%" stop-color="#2af5b4" stop-opacity="0.78"/><stop offset="100%" stop-color="#6c88ff" stop-opacity="0.22"/>
                    </linearGradient>
                </defs>
                <rect width="${w}" height="${h}" fill="url(#svSky)"/>
                <path d="M0 36 Q 82 10, 165 32 T 320 24" fill="none" stroke="url(#svAurora)" stroke-width="14" stroke-linecap="round"/>
                <circle cx="44" cy="34" r="14" fill="#eef7ff" opacity="0.95"/>
                <path d="M96 36 C 110 30, 128 32, 146 28" stroke="#ffe488" stroke-width="1.8" fill="none" opacity="0.85"/>
                <rect x="90" y="32" width="12" height="6" rx="2" fill="#d61c32"/>
                <circle cx="148" cy="27" r="2.2" fill="#ff263a"/>
                <path d="M0 148 Q 34 78, 72 86 Q 108 54, 146 92 Q 186 44, 232 82 Q 274 62, 320 74 L320 180 L0 180 Z" fill="#527aa8"/>
                <path d="M0 150 Q 42 96, 86 106 Q 132 122, 178 112 Q 240 84, 320 94 L320 180 L0 180 Z" fill="#82acd8"/>
                <path d="M12 96 Q 112 114, 185 152" fill="none" stroke="#fff4d6" stroke-width="8" opacity="0.62"/>
                <line x1="22" y1="62" x2="298" y2="100" stroke="#1b2c44" stroke-width="1.8" opacity="0.72"/>
                <rect x="132" y="74" width="12" height="14" rx="3" fill="#d62436"/><rect x="135" y="77" width="6" height="5" fill="#ffe699"/>
                <rect x="0" y="152" width="${w}" height="28" fill="#d8ebfc"/>
                <rect x="66" y="106" width="84" height="48" fill="#4a2c1c"/>
                <polygon points="56,108 108,64 160,108" fill="#eef7ff"/>
                <rect x="78" y="120" width="16" height="18" fill="#ffcf6e"/><rect x="102" y="120" width="16" height="18" fill="#ffae42"/><rect x="126" y="120" width="16" height="18" fill="#ffcf6e"/>
                <polygon points="184,72 208,154 160,154" fill="#144d2e"/><circle cx="184" cy="70" r="6" fill="#fff4b8"/>
                <circle cx="176" cy="108" r="3" fill="#ff334b"/><circle cx="192" cy="118" r="3" fill="#ffd866"/><circle cx="180" cy="134" r="3.2" fill="#52dcff"/>
                <rect x="228" y="96" width="28" height="58" fill="#9fb2c8"/><polygon points="224,96 242,48 260,96" fill="#e2f0ff"/><circle cx="242" cy="110" r="5" fill="#ffe488"/>
                <path d="M0 166 Q 80 156, 160 168 T 320 162 L320 180 L0 180 Z" fill="#ffffff" opacity="0.9"/>
                <circle cx="38" cy="112" r="2.5" fill="#ffffff" opacity="0.85"/><circle cx="154" cy="46" r="2.2" fill="#ffffff" opacity="0.8"/><circle cx="284" cy="52" r="2.8" fill="#ffffff" opacity="0.85"/><circle cx="268" cy="134" r="2.4" fill="#ffffff" opacity="0.85"/>`;
            break;
        }
        case 29: {
            // 30: Cosy Realistic Brick Fireplace (Warm Stone Hearth, Cast-Iron Fireback, Charred Oak Logs & Golden Flames)
            body = `
                <defs>
                    <radialGradient id="cfWall" cx="50%" cy="68%" r="65%">
                        <stop offset="0%" stop-color="#6b2e12"/><stop offset="55%" stop-color="#281209"/><stop offset="100%" stop-color="#0b0503"/>
                    </radialGradient>
                </defs>
                <rect width="${w}" height="${h}" fill="url(#cfWall)"/>
                <rect x="54" y="18" width="212" height="148" rx="14" fill="#170d09" stroke="#5c2e16" stroke-width="5"/>
                <path d="M84 156 Q114 58, 160 44 Q206 58, 236 156 Z" fill="#b82406" opacity="0.92"/>
                <path d="M100 156 Q126 76, 160 62 Q194 76, 220 156 Z" fill="#ff620a" opacity="0.95"/>
                <path d="M118 156 Q138 92, 160 80 Q182 92, 202 156 Z" fill="#ffbe2e" opacity="0.96"/>
                <path d="M138 156 Q148 112, 160 102 Q172 112, 182 156 Z" fill="#fff5b8"/>
                <line x1="94" y1="152" x2="210" y2="128" stroke="#180c08" stroke-width="14" stroke-linecap="round"/>
                <line x1="226" y1="152" x2="110" y2="126" stroke="#1c0e09" stroke-width="13" stroke-linecap="round"/>
                <rect x="44" y="156" width="232" height="10" rx="3" fill="#0d0705"/>
                <rect x="40" y="72" width="10" height="94" fill="#140b08"/><rect x="270" y="72" width="10" height="94" fill="#140b08"/>`;
            break;
        }
        case 30: {
            // 31: Old-School 8-Bit / Arcade Winter Level (Pixel Mountains, Pine Trees, Jumping Santa Sleigh & Power-Up Sparkles)
            body = `
                <rect width="${w}" height="64" fill="#0a1238"/>
                <rect y="64" width="${w}" height="52" fill="#172c6e"/>
                <rect y="116" width="${w}" height="32" fill="#254896"/>
                <rect x="260" y="18" width="24" height="24" fill="#fff6b8"/>
                <polygon points="0,124 58,56 116,124" fill="#2a4e96"/><polygon points="36,82 58,56 80,82" fill="#cce6ff"/>
                <polygon points="100,124 172,48 244,124" fill="#224285"/><polygon points="148,74 172,48 196,74" fill="#e6f4ff"/>
                <rect x="0" y="146" width="${w}" height="10" fill="#f0f8ff"/>
                <rect x="0" y="156" width="${w}" height="24" fill="#4672b8"/>
                <polygon points="44,88 64,146 24,146" fill="#12703d"/><polygon points="44,88 52,108 36,108" fill="#ffffff"/>
                <polygon points="246,82 268,146 224,146" fill="#168248"/><circle cx="246" cy="80" r="5" fill="#ffdd44"/>
                <rect x="92" y="102" width="46" height="18" fill="#e81c38"/><rect x="86" y="120" width="58" height="6" fill="#ffd83b"/>
                <rect x="154" y="106" width="26" height="12" fill="#a85c2c"/><rect x="180" y="106" width="6" height="6" fill="#ff2244"/>
                <rect x="112" y="74" width="6" height="6" fill="#ffee44"/><rect x="132" y="84" width="6" height="6" fill="#00f0ff"/><rect x="174" y="80" width="6" height="6" fill="#ff44cc"/>
                <rect x="28" y="34" width="5" height="5" fill="#ffffff"/><rect x="128" y="28" width="5" height="5" fill="#ffffff"/><rect x="212" y="42" width="5" height="5" fill="#a8d8ff"/>`;
            break;
        }
        case 31: {
            // 32: Cyber-Reindeer Wireframe Herd (Christmas Wonderland, Glowing Full Winter Moon, Santa Sleigh + Magic Trail)
            body = `
                <defs>
                    <linearGradient id="crSky" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stop-color="#020816"/><stop offset="60%" stop-color="#072236"/><stop offset="100%" stop-color="#104c42"/>
                    </linearGradient>
                    <radialGradient id="crMoon" cx="42%" cy="38%" r="60%">
                        <stop offset="0%" stop-color="#fffdf2"/><stop offset="70%" stop-color="#dbeafe"/><stop offset="100%" stop-color="#93c5fd"/>
                    </radialGradient>
                </defs>
                <rect width="${w}" height="104" fill="url(#crSky)"/>
                <circle cx="160" cy="56" r="36" fill="url(#crMoon)"/>
                <path d="M40 62 Q 112 46, 178 52" fill="none" stroke="#ffe066" stroke-width="3" stroke-dasharray="5 4" opacity="0.9"/>
                <rect x="168" y="46" width="16" height="8" rx="2" fill="#090b16" stroke="#ffd966" stroke-width="1.2"/>
                <circle cx="198" cy="49" r="3" fill="#ff1e42"/>
                <rect y="102" width="${w}" height="78" fill="#041012"/>
                <g stroke="#00e676" stroke-width="1.4" opacity="0.72">
                    <line x1="160" y1="102" x2="160" y2="180"/><line x1="130" y1="102" x2="40" y2="180"/><line x1="190" y1="102" x2="280" y2="180"/>
                    <line x1="100" y1="102" x2="-40" y2="180"/><line x1="220" y1="102" x2="360" y2="180"/>
                </g>
                <g stroke="#ff1e42" stroke-width="1.4" opacity="0.72">
                    <line x1="0" y1="112" x2="320" y2="112"/><line x1="0" y1="126" x2="320" y2="126"/><line x1="0" y1="146" x2="320" y2="146"/><line x1="0" y1="170" x2="320" y2="170"/>
                </g>
                <path d="M168 62 Q122 50, 52 72" fill="none" stroke="#ffe066" stroke-width="4" opacity="0.9"/>
                <path d="M180 62 Q132 58, 64 82" fill="none" stroke="#ff2244" stroke-width="3.5" opacity="0.88"/>
                <g stroke="#00f078" stroke-width="2.4" fill="none" stroke-linejoin="round">
                    <polygon points="130,118 176,112 184,132 136,134"/>
                    <polyline points="172,114 186,88 202,94 188,100"/>
                    <polyline points="184,88 174,64 164,56"/><polyline points="186,88 194,64 206,56"/>
                    <line x1="138" y1="134" x2="122" y2="162"/><line x1="148" y1="134" x2="144" y2="164"/>
                    <line x1="174" y1="132" x2="192" y2="162"/><line x1="182" y1="130" x2="206" y2="154"/>
                </g>
                <circle cx="204" cy="94" r="4.5" fill="#ff1448"/>`;
            break;
        }
        case 32: {
            // 33: London NYE — Big Ben & Illuminated London Eye over the River Thames
            body = `
                <defs>
                    <linearGradient id="lonBg" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stop-color="#040510"/><stop offset="72%" stop-color="#1a0d1c"/><stop offset="100%" stop-color="#070a18"/>
                    </linearGradient>
                </defs>
                <rect width="${w}" height="${h}" fill="url(#lonBg)"/>
                <circle cx="62" cy="48" r="24" fill="none" stroke="#ff2a48" stroke-width="2.5" stroke-dasharray="4 6"/>
                <circle cx="230" cy="40" r="28" fill="none" stroke="#ffd75e" stroke-width="2.5" stroke-dasharray="4 6"/>
                <polygon points="96,10 118,54 74,54" fill="#231c17"/>
                <rect x="74" y="54" width="44" height="16" fill="#ffd966"/>
                <rect x="70" y="70" width="52" height="72" fill="#2b1c15"/>
                <circle cx="96" cy="96" r="19" fill="#fff3b8" stroke="#18120e" stroke-width="3"/>
                <line x1="96" y1="96" x2="96" y2="82" stroke="#18120e" stroke-width="2.6"/>
                <line x1="96" y1="96" x2="106" y2="96" stroke="#d91c36" stroke-width="2"/>
                <circle cx="212" cy="86" r="52" fill="none" stroke="#ff2248" stroke-width="4.5"/>
                <circle cx="212" cy="86" r="44" fill="none" stroke="#ffd75e" stroke-width="2"/>
                <g stroke="#cbe4ff" stroke-width="1.2" opacity="0.65">
                    <line x1="212" y1="34" x2="212" y2="138"/><line x1="160" y1="86" x2="264" y2="86"/>
                    <line x1="175" y1="49" x2="249" y2="123"/><line x1="249" y1="49" x2="175" y2="123"/>
                </g>
                <line x1="212" y1="86" x2="184" y2="146" stroke="#1b2234" stroke-width="4"/>
                <line x1="212" y1="86" x2="240" y2="146" stroke="#1b2234" stroke-width="4"/>
                <rect x="0" y="142" width="${w}" height="38" fill="#090c1a"/>
                <line x1="68" y1="154" x2="124" y2="154" stroke="#ffd966" stroke-width="3" opacity="0.65"/>
                <line x1="164" y1="160" x2="260" y2="160" stroke="#ff2a55" stroke-width="3" opacity="0.65"/>`;
            break;
        }
        case 33: {
            // 34: Beat-Synced Pyrotechnics (Golden-hour chromatic bursts over midnight skyline)
            body = `
                <defs>
                    <linearGradient id="nyPyroBg" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stop-color="#030310"/><stop offset="72%" stop-color="#190e24"/><stop offset="100%" stop-color="#07050c"/>
                    </linearGradient>
                </defs>
                <rect width="${w}" height="${h}" fill="url(#nyPyroBg)"/>
                <g stroke-linecap="round">
                    <circle cx="96" cy="64" r="34" fill="none" stroke="#ffd56b" stroke-width="3" stroke-dasharray="4 7"/>
                    <circle cx="96" cy="64" r="18" fill="none" stroke="#ff7b29" stroke-width="2.5" stroke-dasharray="3 6"/>
                    <circle cx="212" cy="54" r="42" fill="none" stroke="#ff5e92" stroke-width="3.5" stroke-dasharray="5 7"/>
                    <circle cx="212" cy="54" r="24" fill="none" stroke="#fff3cc" stroke-width="2.5" stroke-dasharray="3 6"/>
                    <circle cx="156" cy="40" r="24" fill="none" stroke="#7dd3fc" stroke-width="2.5" stroke-dasharray="4 6"/>
                </g>
                <circle cx="96" cy="64" r="6" fill="#fffbeb"/>
                <circle cx="212" cy="54" r="7" fill="#fffbeb"/>
                <path d="M0 140 H36 V118 H56 V140 H86 V108 H114 V140 H150 V122 H182 V140 H218 V112 H250 V140 H282 V124 H320 V180 H0 Z" fill="#05050d"/>
                <line x1="20" y1="154" x2="300" y2="154" stroke="#ffd56b" stroke-width="2" opacity="0.45" stroke-dasharray="18 10"/>`;
            break;
        }
        case 34: {
            // 35: Liquid Gold & Champagne Effervescence
            body = `
                <defs>
                    <linearGradient id="nyGoldWave" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stop-color="#fff5cc"/><stop offset="40%" stop-color="#d49b27"/><stop offset="100%" stop-color="#3a1e03"/>
                    </linearGradient>
                </defs>
                <rect width="${w}" height="${h}" fill="#080503"/>
                <g fill="none" stroke="#ffe49e" stroke-width="2">
                    <circle cx="62" cy="96" r="14" opacity="0.85"/><circle cx="112" cy="54" r="18" opacity="0.9"/>
                    <circle cx="168" cy="82" r="22" opacity="0.95"/><circle cx="232" cy="48" r="15" opacity="0.85"/>
                    <circle cx="268" cy="102" r="12" opacity="0.8"/><circle cx="142" cy="116" r="10" opacity="0.75"/>
                </g>
                <path d="M0 132 Q 60 108, 120 128 T 240 122 T 320 134 L320 180 L0 180 Z" fill="url(#nyGoldWave)"/>`;
            break;
        }
        case 35: {
            // 36: Laser Tunnel & Mirrorball Refraction
            body = `
                <defs>
                    <radialGradient id="nyBall" cx="38%" cy="35%" r="60%">
                        <stop offset="0%" stop-color="#ffffff"/><stop offset="55%" stop-color="#cbd5e1"/><stop offset="100%" stop-color="#334155"/>
                    </radialGradient>
                </defs>
                <rect width="${w}" height="${h}" fill="#04020b"/>
                <g stroke-width="3" opacity="0.82">
                    <line x1="0" y1="0" x2="160" y2="90" stroke="#ffd75e"/>
                    <line x1="320" y1="0" x2="160" y2="90" stroke="#38bdf8"/>
                    <line x1="0" y1="180" x2="160" y2="90" stroke="#ff4d8d"/>
                    <line x1="320" y1="180" x2="160" y2="90" stroke="#ffd75e"/>
                    <line x1="160" y1="0" x2="160" y2="90" stroke="#fef3c7"/>
                    <line x1="0" y1="90" x2="160" y2="90" stroke="#38bdf8"/>
                    <line x1="320" y1="90" x2="160" y2="90" stroke="#ff4d8d"/>
                </g>
                <circle cx="160" cy="90" r="34" fill="url(#nyBall)"/>
                <polygon points="82,42 90,54 82,66 74,54" fill="#ffd75e"/>
                <polygon points="242,112 250,124 242,136 234,124" fill="#38bdf8"/>
                <polygon points="246,40 254,52 246,64 238,52" fill="#ff4d8d"/>`;
            break;
        }
        case 36: {
            // 37: 2026 -> 2027 Kinetic Typography Year Morph
            body = `
                <defs>
                    <linearGradient id="nyYrGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stop-color="#fff8d6"/><stop offset="50%" stop-color="#f6c95e"/><stop offset="100%" stop-color="#b47818"/>
                    </linearGradient>
                </defs>
                <rect width="${w}" height="${h}" fill="#06040a"/>
                <rect x="16" y="86" width="288" height="8" rx="4" fill="#ffd75e" opacity="0.35"/>
                <text x="160" y="106" text-anchor="middle" fill="url(#nyYrGrad)" font-family="Arial Black, sans-serif" font-size="72" font-weight="900">2027</text>
                <text x="160" y="144" text-anchor="middle" fill="#ffe58f" font-family="sans-serif" font-size="14" font-weight="800" letter-spacing="4">2026 → 2027 MORPH</text>`;
            break;
        }
        case 37: {
            // 38: Laser Mirrorball (Pure black void, chrome chain, oversized mirrorball & converging volumetric lasers)
            body = `
                <defs>
                    <radialGradient id="dlmBall" cx="38%" cy="34%" r="62%">
                        <stop offset="0%" stop-color="#ffffff"/><stop offset="52%" stop-color="#cbd5e1"/><stop offset="100%" stop-color="#1e293b"/>
                    </radialGradient>
                </defs>
                <rect width="${w}" height="${h}" fill="#000000"/>
                <g stroke-width="4" opacity="0.82">
                    <line x1="0" y1="14" x2="160" y2="104" stroke="#ffd75e"/>
                    <line x1="320" y1="14" x2="160" y2="104" stroke="#38bdf8"/>
                    <line x1="0" y1="172" x2="160" y2="104" stroke="#ff4d8d"/>
                    <line x1="320" y1="172" x2="160" y2="104" stroke="#ffd75e"/>
                    <line x1="0" y1="98" x2="160" y2="104" stroke="#38bdf8"/>
                    <line x1="320" y1="98" x2="160" y2="104" stroke="#ff4d8d"/>
                </g>
                <line x1="160" y1="0" x2="160" y2="54" stroke="#e2e8f0" stroke-width="5" stroke-dasharray="7 4"/>
                <rect x="148" y="48" width="24" height="9" rx="3" fill="#cbd5e1"/>
                <circle cx="160" cy="104" r="52" fill="url(#dlmBall)"/>
                <circle cx="144" cy="88" r="7" fill="#ffffff" opacity="0.9"/>
                <circle cx="182" cy="112" r="5" fill="#ffd75e" opacity="0.85"/>`;
            break;
        }
        case 38: {
            // 39: Christmas Wave (Crimson & Emerald dual waveforms, golden star playhead, aurora EQ & festive baubles)
            body = `
                <defs>
                    <linearGradient id="xwBg" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="#031512"/><stop offset="100%" stop-color="#14050b"/>
                    </linearGradient>
                    <linearGradient id="xwEq" x1="0" y1="1" x2="0" y2="0">
                        <stop offset="0%" stop-color="#ffd75e"/><stop offset="55%" stop-color="#10e88a"/><stop offset="100%" stop-color="#38d9ff" stop-opacity="0"/>
                    </linearGradient>
                </defs>
                <rect width="${w}" height="${h}" fill="url(#xwBg)"/>
                <rect x="14" y="138" width="292" height="34" fill="url(#xwEq)" opacity="0.55"/>
                <path d="M 10 88 Q 50 48, 90 88 T 170 88 T 250 88 T 310 88" fill="none" stroke="#ff2a55" stroke-width="5" opacity="0.92"/>
                <path d="M 10 96 Q 50 132, 90 96 T 170 96 T 250 96 T 310 96" fill="none" stroke="#10e88a" stroke-width="5" opacity="0.92"/>
                <line x1="160" y1="36" x2="160" y2="146" stroke="#ffd75e" stroke-width="4"/>
                <circle cx="44" cy="20" r="8" fill="#ff2244"/>
                <circle cx="102" cy="16" r="8" fill="#ffd75e"/>
                <circle cx="160" cy="14" r="8" fill="#10e88a"/>
                <circle cx="218" cy="16" r="8" fill="#38d9ff"/>
                <circle cx="276" cy="20" r="8" fill="#ff2244"/>
                <g fill="#ffffff" opacity="0.85">
                    <circle cx="64" cy="56" r="2.2"/><circle cx="122" cy="46" r="2.5"/><circle cx="204" cy="52" r="2.2"/><circle cx="262" cy="64" r="2"/>
                </g>`;
            break;
        }
        case 39: {
            // 40: VHS I Love You (Golden & rose arena godrays, glossy ruby 3D heart & Dreamlover CRT "I LOVE YOU")
            body = `
                <defs>
                    <linearGradient id="ilyBg" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="#0a030c"/><stop offset="100%" stop-color="#1e0410"/>
                    </linearGradient>
                    <radialGradient id="ilyAura" cx="50%" cy="38%" r="36%">
                        <stop offset="0%" stop-color="#ff1414" stop-opacity="0.72"/>
                        <stop offset="100%" stop-color="#ff1414" stop-opacity="0"/>
                    </radialGradient>
                </defs>
                <rect width="${w}" height="${h}" fill="url(#ilyBg)"/>
                <polygon points="48,0 14,172 96,172" fill="#ffd866" opacity="0.16"/>
                <polygon points="124,0 82,172 178,172" fill="#ff1818" opacity="0.22"/>
                <polygon points="196,0 142,172 238,172" fill="#ff1818" opacity="0.22"/>
                <polygon points="272,0 224,172 306,172" fill="#ffd866" opacity="0.16"/>
                <rect width="${w}" height="${h}" fill="url(#ilyAura)"/>
                <path d="M156 88 C156 88 118 64 118 44 C118 30 130 22 142 25 C150 27 154 33 156 39 C158 33 162 27 170 25 C182 22 194 30 194 44 C194 64 156 88 156 88 Z" fill="#ff1414" opacity="0.62"/>
                <path d="M164 88 C164 88 126 64 126 44 C126 30 138 22 150 25 C158 27 162 33 164 39 C166 33 170 27 178 25 C190 22 202 30 202 44 C202 64 164 88 164 88 Z" fill="#00e5ff" opacity="0.48"/>
                <path d="M160 88 C160 88 122 64 122 44 C122 30 134 22 146 25 C154 27 158 33 160 39 C162 33 166 27 174 25 C186 22 198 30 198 44 C198 64 160 88 160 88 Z" fill="#e00010" stroke="#ffe8e4" stroke-width="2.2"/>
                <text x="157" y="138" text-anchor="middle" font-family="Impact, Arial Black, sans-serif" font-size="36" font-weight="900" fill="#ff2e63" opacity="0.75">I LOVE YOU</text>
                <text x="163" y="138" text-anchor="middle" font-family="Impact, Arial Black, sans-serif" font-size="36" font-weight="900" fill="#00e5ff" opacity="0.70">I LOVE YOU</text>
                <text x="160" y="138" text-anchor="middle" font-family="Impact, Arial Black, sans-serif" font-size="36" font-weight="900" fill="#ffffff" stroke="#000000" stroke-width="2">I LOVE YOU</text>`;
            break;
        }
        case 40: {
            // 41: Crystal Snowfall (Arctic twilight, cold moonbeams & crisp 6-point dendritic snowflakes)
            body = `
                <defs>
                    <linearGradient id="csBg" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="#040d22"/><stop offset="100%" stop-color="#0f2c4e"/>
                    </linearGradient>
                    <radialGradient id="csGlow" cx="50%" cy="22%" r="48%">
                        <stop offset="0%" stop-color="#7dd3fc" stop-opacity="0.45"/><stop offset="100%" stop-color="#7dd3fc" stop-opacity="0"/>
                    </radialGradient>
                </defs>
                <rect width="${w}" height="${h}" fill="url(#csBg)"/>
                <rect width="${w}" height="${h}" fill="url(#csGlow)"/>
                <polygon points="56,0 16,172 96,172" fill="#93c5fd" opacity="0.14"/>
                <polygon points="160,0 112,172 208,172" fill="#bae6fd" opacity="0.18"/>
                <polygon points="264,0 220,172 308,172" fill="#93c5fd" opacity="0.14"/>
                <g stroke="#e0f7ff" stroke-linecap="round" fill="none">
                    <g transform="translate(160,84)" stroke-width="3.2">
                        <line x1="-34" y1="0" x2="34" y2="0"/><line x1="-17" y1="-29" x2="17" y2="29"/><line x1="-17" y1="29" x2="17" y2="-29"/>
                        <polygon points="0,-12 10,-6 10,6 0,12 -10,6 -10,-6" stroke-width="2" fill="rgba(186,230,253,0.22)"/>
                    </g>
                    <g transform="translate(74,56)" stroke-width="2.2" opacity="0.88">
                        <line x1="-18" y1="0" x2="18" y2="0"/><line x1="-9" y1="-16" x2="9" y2="16"/><line x1="-9" y1="16" x2="9" y2="-16"/>
                    </g>
                    <g transform="translate(248,112)" stroke-width="2.4" opacity="0.88">
                        <line x1="-20" y1="0" x2="20" y2="0"/><line x1="-10" y1="-17" x2="10" y2="17"/><line x1="-10" y1="17" x2="10" y2="-17"/>
                    </g>
                </g>
                <g fill="#e0f7ff" opacity="0.85">
                    <circle cx="38" cy="118" r="2.6"/><circle cx="112" cy="36" r="2.2"/><circle cx="212" cy="42" r="2.8"/><circle cx="278" cy="54" r="2.4"/><circle cx="122" cy="136" r="2.5"/><circle cx="198" cy="142" r="2.0"/>
                </g>`;
            break;
        }
        case 41: {
            // 42: Frosted Window (Hoarfrost fern crystals framing a moonlit winter glass pane)
            body = `
                <defs>
                    <linearGradient id="fwBg" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="#051024"/><stop offset="100%" stop-color="#0f2c4e"/>
                    </linearGradient>
                </defs>
                <rect width="${w}" height="${h}" fill="url(#fwBg)"/>
                <g fill="#e0f7ff" opacity="0.75">
                    <circle cx="110" cy="52" r="2.2"/><circle cx="164" cy="78" r="2.6"/><circle cx="206" cy="48" r="2.0"/>
                    <circle cx="136" cy="112" r="2.4"/><circle cx="188" cy="122" r="2.2"/>
                </g>
                <g stroke="#d8f4ff" stroke-width="2.4" stroke-linecap="round" opacity="0.88">
                    <line x1="0" y1="0" x2="64" y2="48"/><line x1="0" y1="22" x2="54" y2="28"/><line x1="26" y1="0" x2="38" y2="56"/>
                    <line x1="${w}" y1="0" x2="256" y2="48"/><line x1="${w}" y1="22" x2="266" y2="28"/><line x1="294" y1="0" x2="282" y2="56"/>
                    <line x1="0" y1="${h}" x2="64" y2="124"/><line x1="0" y1="150" x2="54" y2="144"/><line x1="26" y1="${h}" x2="38" y2="116"/>
                    <line x1="${w}" y1="${h}" x2="256" y2="124"/><line x1="${w}" y1="150" x2="266" y2="144"/><line x1="294" y1="${h}" x2="282" y2="116"/>
                </g>
                <rect x="6" y="6" width="${w - 12}" height="${h - 12}" fill="none" stroke="#bae6fd" stroke-width="2" opacity="0.38" rx="6"/>`;
            break;
        }
        case 42: {
            // 43: Pure Photorealistic Aurora Borealis (Full-sky starry emerald, cyan & magenta northern lights)
            body = `
                <defs>
                    <linearGradient id="abSky" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="#020512"/><stop offset="100%" stop-color="#06192c"/>
                    </linearGradient>
                    <linearGradient id="abCurtain" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="#c026d3" stop-opacity="0.06"/>
                        <stop offset="32%" stop-color="#a855f7" stop-opacity="0.72"/>
                        <stop offset="68%" stop-color="#00d9ff" stop-opacity="0.82"/>
                        <stop offset="92%" stop-color="#00ff9d" stop-opacity="0.94"/>
                        <stop offset="100%" stop-color="#00ff9d" stop-opacity="0.0"/>
                    </linearGradient>
                </defs>
                <rect width="${w}" height="${h}" fill="url(#abSky)"/>
                <g fill="#e0f2fe" opacity="0.75">
                    <circle cx="34" cy="24" r="1.4"/><circle cx="92" cy="18" r="1.2"/><circle cx="148" cy="28" r="1.5"/>
                    <circle cx="212" cy="20" r="1.3"/><circle cx="274" cy="30" r="1.6"/><circle cx="58" cy="148" r="1.2"/><circle cx="246" cy="142" r="1.4"/>
                </g>
                <path d="M0,74 Q64,26 132,60 T262,42 T320,62 L320,146 Q248,120 176,140 T60,124 L0,140 Z" fill="url(#abCurtain)"/>
                <path d="M18,34 Q96,6 176,36 T310,22 L310,104 Q234,82 158,100 T18,90 Z" fill="url(#abCurtain)" opacity="0.65"/>`;
            break;
        }
        case 43: {
            // 44: Glacial Ice Cavern (Subterranean sapphire vault, stalactites & floating diamond monoliths)
            body = `
                <defs>
                    <radialGradient id="gcBg" cx="50%" cy="10%" r="72%">
                        <stop offset="0%" stop-color="#38bdf8"/><stop offset="38%" stop-color="#0c3a6e"/><stop offset="100%" stop-color="#020918"/>
                    </radialGradient>
                </defs>
                <rect width="${w}" height="${h}" fill="url(#gcBg)"/>
                <polygon points="124,0 76,172 152,172" fill="#7dd3fc" opacity="0.20"/>
                <polygon points="196,0 168,172 244,172" fill="#818cf8" opacity="0.18"/>
                <g fill="#7dd3fc" opacity="0.72">
                    <polygon points="14,0 38,0 26,48"/><polygon points="56,0 82,0 69,36"/><polygon points="238,0 264,0 251,38"/><polygon points="282,0 308,0 295,52"/>
                    <polygon points="24,172 52,172 38,132"/><polygon points="268,172 296,172 282,128"/>
                </g>
                <g stroke="#e0f7ff" stroke-width="1.8">
                    <polygon points="160,46 180,88 160,130 140,88" fill="#38bdf8" opacity="0.92"/>
                    <polygon points="104,64 118,92 104,120 90,92" fill="#60a5fa" opacity="0.85"/>
                    <polygon points="216,64 230,92 216,120 202,92" fill="#818cf8" opacity="0.85"/>
                </g>`;
            break;
        }
        case 44: {
            // 45: Snowbelt Drift (Forward-travelling 3D snowfall belt in cold winter night mist)
            body = `
                <defs>
                    <radialGradient id="sbBg" cx="50%" cy="50%" r="65%">
                        <stop offset="0%" stop-color="#143b5e"/><stop offset="55%" stop-color="#07182e"/><stop offset="100%" stop-color="#020712"/>
                    </radialGradient>
                </defs>
                <rect width="${w}" height="${h}" fill="url(#sbBg)"/>
                <g stroke="#e0f7ff" stroke-linecap="round">
                    <g transform="translate(86,54)" stroke-width="2.4"><line x1="-14" y1="0" x2="14" y2="0"/><line x1="-7" y1="-12" x2="7" y2="12"/><line x1="-7" y1="12" x2="7" y2="-12"/></g>
                    <g transform="translate(238,118)" stroke-width="2.6"><line x1="-16" y1="0" x2="16" y2="0"/><line x1="-8" y1="-14" x2="8" y2="14"/><line x1="-8" y1="14" x2="8" y2="-14"/></g>
                    <g transform="translate(242,46)" stroke-width="1.8" opacity="0.8"><line x1="-10" y1="0" x2="10" y2="0"/><line x1="-5" y1="-9" x2="5" y2="9"/><line x1="-5" y1="9" x2="5" y2="-9"/></g>
                    <g transform="translate(76,126)" stroke-width="2.0" opacity="0.8"><line x1="-11" y1="0" x2="11" y2="0"/><line x1="-6" y1="-10" x2="6" y2="10"/><line x1="-6" y1="10" x2="6" y2="-10"/></g>
                </g>
                <g fill="#bae6fd" opacity="0.78">
                    <circle cx="160" cy="86" r="2.2"/><circle cx="142" cy="76" r="2.6"/><circle cx="182" cy="96" r="2.8"/><circle cx="130" cy="102" r="3.0"/><circle cx="194" cy="68" r="3.0"/>
                </g>`;
            break;
        }
        case 45: {
            // 46: Moonlit Frozen Lake (Giant silver winter moon, frost pines & glossy black-ice reflection)
            body = `
                <defs>
                    <linearGradient id="flSky" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="#040b1c"/><stop offset="56%" stop-color="#143256"/><stop offset="100%" stop-color="#050e20"/>
                    </linearGradient>
                </defs>
                <rect width="${w}" height="${h}" fill="url(#flSky)"/>
                <circle cx="160" cy="52" r="40" fill="none" stroke="#93c5fd" stroke-width="1.6" opacity="0.38"/>
                <circle cx="160" cy="52" r="24" fill="#eef6ff"/>
                <circle cx="152" cy="46" r="5" fill="#bfd7ee" opacity="0.5"/>
                <circle cx="168" cy="58" r="6" fill="#bfd7ee" opacity="0.45"/>
                <rect x="0" y="102" width="${w}" height="70" fill="#061428"/>
                <ellipse cx="160" cy="132" rx="72" ry="12" fill="none" stroke="#38bdf8" stroke-width="1.8" opacity="0.58"/>
                <ellipse cx="160" cy="132" rx="42" ry="7" fill="none" stroke="#bae6fd" stroke-width="1.6" opacity="0.72"/>
                <polygon points="146,104 174,104 196,172 124,172" fill="#dbeafe" opacity="0.34"/>
                <g fill="#051120">
                    <polygon points="24,62 6,108 42,108"/><polygon points="56,70 40,108 72,108"/><polygon points="84,78 72,108 96,108"/>
                    <polygon points="236,78 224,108 248,108"/><polygon points="264,70 248,108 280,108"/><polygon points="296,62 278,108 314,108"/>
                </g>`;
            break;
        }
        case 46: {
            // 47: Golden Ember Drift (Warm mahogany-amber hearth glow & rising golden embers)
            body = `
                <defs>
                    <linearGradient id="geBg" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="#120604"/><stop offset="55%" stop-color="#3c1506"/><stop offset="100%" stop-color="#802f08"/>
                    </linearGradient>
                    <radialGradient id="geGlow" cx="50%" cy="88%" r="55%">
                        <stop offset="0%" stop-color="#fbbf24" stop-opacity="0.72"/><stop offset="100%" stop-color="#f59e0b" stop-opacity="0"/>
                    </radialGradient>
                </defs>
                <rect width="${w}" height="${h}" fill="url(#geBg)"/>
                <rect width="${w}" height="${h}" fill="url(#geGlow)"/>
                <g fill="#fde68a">
                    <circle cx="62" cy="118" r="3.2"/><circle cx="114" cy="76" r="2.6"/><circle cx="158" cy="54" r="3.8"/>
                    <circle cx="204" cy="92" r="3.0"/><circle cx="256" cy="64" r="2.8"/><circle cx="136" cy="128" r="4.0"/><circle cx="228" cy="134" r="3.4"/>
                </g>`;
            break;
        }
        case 47: {
            // 48: Studio Test Screen (Broadcast calibration grid, color bars & center target reticle)
            body = `
                <rect width="${w}" height="${h}" fill="#090c14"/>
                <g stroke="#1b263b" stroke-width="1">
                    <line x1="80" y1="0" x2="80" y2="${h}"/><line x1="160" y1="0" x2="160" y2="${h}"/><line x1="240" y1="0" x2="240" y2="${h}"/>
                    <line x1="0" y1="43" x2="${w}" y2="43"/><line x1="0" y1="86" x2="${w}" y2="86"/><line x1="0" y1="129" x2="${w}" y2="129"/>
                </g>
                <g>
                    <rect x="44" y="18" width="33" height="16" fill="#e5e7eb"/><rect x="77" y="18" width="33" height="16" fill="#f59e0b"/>
                    <rect x="110" y="18" width="33" height="16" fill="#06b6d4"/><rect x="143" y="18" width="33" height="16" fill="#10b981"/>
                    <rect x="176" y="18" width="33" height="16" fill="#d946ef"/><rect x="209" y="18" width="33" height="16" fill="#ef4444"/>
                    <rect x="242" y="18" width="34" height="16" fill="#3b82f6"/>
                </g>
                <circle cx="160" cy="96" r="38" fill="none" stroke="#00ffcc" stroke-width="2.2"/>
                <circle cx="160" cy="96" r="24" fill="none" stroke="#f59e0b" stroke-width="1.6"/>
                <text x="160" y="101" text-anchor="middle" font-family="monospace" font-size="13" font-weight="800" fill="#ffffff">TEST CARD</text>`;
            break;
        }
        default: {
            body = `
                <rect width="${w}" height="${h}" fill="#0a0e1a"/>
                <circle cx="160" cy="86" r="40" fill="#00ffcc" opacity="0.25"/>`;
            break;
        }
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
}

export function getOrGenerateVfxThumbnail(fxId) {
    ensureCacheDirs();
    const id = Math.max(0, Math.min(99, parseInt(fxId, 10) || 0));
    const padded = String(id).padStart(2, '0');

    // Allow custom raster snapshots (scene_XX.jpg / .png) to override vector art if present
    for (const ext of ['.jpg', '.png']) {
        const customPath = path.join(VFX_CACHE_DIR, `scene_${padded}${ext}`);
        if (fs.existsSync(customPath)) {
            return {
                filePath: customPath,
                contentType: ext === '.jpg' ? 'image/jpeg' : 'image/png',
                buffer: fs.readFileSync(customPath)
            };
        }
    }

    const svgPath = path.join(VFX_CACHE_DIR, `scene_${padded}.svg`);
    if (fs.existsSync(svgPath)) {
        return {
            filePath: svgPath,
            contentType: 'image/svg+xml; charset=utf-8',
            buffer: fs.readFileSync(svgPath)
        };
    }

    const svg = buildVfxSceneSvg(id);
    const buffer = Buffer.from(svg, 'utf8');
    try { fs.writeFileSync(svgPath, buffer); } catch (_) {}
    return {
        filePath: svgPath,
        contentType: 'image/svg+xml; charset=utf-8',
        buffer
    };
}

// =========================================================================
// 2. STATIC VIDEO THUMBNAILS (macOS qlmanage + sips JPEG, disk-cached)
// =========================================================================

function buildFallbackVideoSvg(filePath) {
    const title = path.basename(filePath || 'Video', path.extname(filePath || '')).replace(/[-_]+/g, ' ').slice(0, 26);
    const hash = crypto.createHash('sha1').update(String(filePath || '')).digest()[0] || 0;
    const palettes = [
        ['#0a1a2e', '#00aaff', '#00ffcc'],
        ['#1e0a2e', '#ff00aa', '#7744ff'],
        ['#081e18', '#00ff88', '#00ccff'],
        ['#241006', '#ff8800', '#ff2266']
    ];
    const pal = palettes[hash % palettes.length];
    return `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">
        <defs><linearGradient id="vg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${pal[0]}"/><stop offset="60%" stop-color="${pal[1]}" stop-opacity="0.45"/><stop offset="100%" stop-color="${pal[2]}" stop-opacity="0.65"/></linearGradient></defs>
        <rect width="320" height="180" fill="#070a12"/>
        <rect width="320" height="180" fill="url(#vg)"/>
        <circle cx="160" cy="76" r="24" fill="rgba(0,0,0,0.55)" stroke="${pal[2]}" stroke-width="2"/>
        <polygon points="153,65 173,76 153,87" fill="${pal[2]}"/>
        <text x="160" y="128" text-anchor="middle" fill="#ffffff" font-family="-apple-system, sans-serif" font-size="12" font-weight="800">${escXml(title)}</text>
    </svg>`;
}

async function generateVideoJpeg(videoPath, destJpgPath) {
    const tmpDir = path.join(os.tmpdir(), `djvfx_thumb_${crypto.randomBytes(6).toString('hex')}`);
    fs.mkdirSync(tmpDir, { recursive: true });
    try {
        // 1. macOS native hardware QuickLook thumbnail (fast, zero external installs)
        if (process.platform === 'darwin') {
            try {
                await execFileAsync('/usr/bin/qlmanage', ['-t', '-s', '320', '-o', tmpDir, videoPath], 10000);
                const generated = fs.readdirSync(tmpDir).find(f => f.toLowerCase().endsWith('.png') || f.toLowerCase().endsWith('.jpg'));
                if (generated) {
                    const srcImg = path.join(tmpDir, generated);
                    await execFileAsync('/usr/bin/sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '76', '-Z', '320', srcImg, '--out', destJpgPath], 8000);
                    if (fs.existsSync(destJpgPath) && fs.statSync(destJpgPath).size > 800) {
                        return true;
                    }
                }
            } catch (_) {}
        }

        // 2. Fallback to ffmpeg if available (e.g. .webm files or non-macOS)
        try {
            await execFileAsync('ffmpeg', [
                '-y', '-ss', '00:00:01.000', '-i', videoPath,
                '-frames:v', '1', '-vf', 'scale=320:-2', '-q:v', '5',
                destJpgPath
            ], 10000);
            if (fs.existsSync(destJpgPath) && fs.statSync(destJpgPath).size > 800) {
                return true;
            }
        } catch (_) {}

        return false;
    } finally {
        try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (_) {}
    }
}

export async function getOrGenerateVideoThumbnail(rawFilePath) {
    ensureCacheDirs();
    let target = String(rawFilePath || '').trim();
    if (!target) {
        return { contentType: 'image/svg+xml; charset=utf-8', buffer: Buffer.from(buildFallbackVideoSvg('Video'), 'utf8'), cached: false };
    }
    if (target.startsWith('~')) {
        target = path.join(os.homedir(), target.slice(1));
    }
    if (!fs.existsSync(target)) {
        return { contentType: 'image/svg+xml; charset=utf-8', buffer: Buffer.from(buildFallbackVideoSvg(target), 'utf8'), cached: false };
    }

    let stat;
    try {
        stat = fs.statSync(target);
        if (!stat.isFile()) throw new Error('Not a file');
    } catch (_) {
        return { contentType: 'image/svg+xml; charset=utf-8', buffer: Buffer.from(buildFallbackVideoSvg(target), 'utf8'), cached: false };
    }

    const hash = crypto.createHash('sha1').update(`${target}|${stat.mtimeMs}|${stat.size}`).digest('hex').slice(0, 18);
    const cacheJpg = path.join(VIDEO_CACHE_DIR, `${hash}.jpg`);

    // Fast disk-cache hit (<2ms)
    if (fs.existsSync(cacheJpg) && fs.statSync(cacheJpg).size > 800) {
        return {
            contentType: 'image/jpeg',
            buffer: fs.readFileSync(cacheJpg),
            etag: `"${hash}"`,
            cached: true
        };
    }

    // Deduplicate concurrent requests for the same clip
    if (inFlightVideoThumbs.has(hash)) {
        return await inFlightVideoThumbs.get(hash);
    }

    const jobPromise = runBoundedVideoJob(async () => {
        if (fs.existsSync(cacheJpg) && fs.statSync(cacheJpg).size > 800) {
            return { contentType: 'image/jpeg', buffer: fs.readFileSync(cacheJpg), etag: `"${hash}"`, cached: true };
        }
        const ok = await generateVideoJpeg(target, cacheJpg);
        if (ok && fs.existsSync(cacheJpg)) {
            return { contentType: 'image/jpeg', buffer: fs.readFileSync(cacheJpg), etag: `"${hash}"`, cached: true };
        }
        return {
            contentType: 'image/svg+xml; charset=utf-8',
            buffer: Buffer.from(buildFallbackVideoSvg(target), 'utf8'),
            etag: `"svg-${hash}"`,
            cached: false
        };
    }).finally(() => {
        inFlightVideoThumbs.delete(hash);
    });

    inFlightVideoThumbs.set(hash, jobPromise);
    return await jobPromise;
}

/**
 * Gently pre-warm cached thumbnails in the background for a list of video files
 * (e.g. first 12 clips of the active bank) without blocking HTTP responses.
 */
export function prewarmVideoThumbnails(videoItems = [], maxCount = 12) {
    ensureCacheDirs();
    const list = (videoItems || []).slice(0, maxCount);
    list.forEach((v) => {
        if (v && v.path) {
            getOrGenerateVideoThumbnail(v.path).catch(() => {});
        }
    });
}

/**
 * Pre-generate all 32 VFX scene SVG thumbnails on disk at startup (<5ms total).
 */
export function prewarmVfxThumbnails(totalScenes = 32) {
    ensureCacheDirs();
    for (let i = 0; i < totalScenes; i++) {
        try { getOrGenerateVfxThumbnail(i); } catch (_) {}
    }
}
