#!/usr/bin/env node
// =============================================================================
// DJ VFX STUDIO — LIVE RETINA METAL GPU SCENE FPS BENCHMARK
// Usage:
//   npm run bench:scene -- <fxIndex>          (0-based FX index, e.g. 28 = Scene 29)
//   npm run bench:scene -- 28 --url http://localhost:5173/ --min-fps 55
//
// Launches headless Chrome with Metal ANGLE at 2560x1440 (DPR 2), switches to
// the target VFX scene, measures both Console-HUD-Open and Stage-View frame
// timings over 3 seconds each, and fails if Stage FPS < minFps or any
// WebGL/Shader/JS runtime error occurs.
// =============================================================================

import { spawn } from 'child_process';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';

const args = process.argv.slice(2);
const fxIndex = Number(args.find(a => /^\d+$/.test(a)) ?? 28);
const urlArgIdx = args.indexOf('--url');
const targetUrl = urlArgIdx !== -1 && args[urlArgIdx + 1] ? args[urlArgIdx + 1] : 'http://localhost:5173/';
const minFpsIdx = args.indexOf('--min-fps');
const minFps = minFpsIdx !== -1 && args[minFpsIdx + 1] ? Number(args[minFpsIdx + 1]) : 55;

const CHROME_PATHS = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    'google-chrome',
    'chromium'
];
const chromeBin = CHROME_PATHS.find(p => p.startsWith('/') ? fs.existsSync(p) : false) || CHROME_PATHS[0];

async function waitForPort(port, timeoutMs = 15000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
        try {
            const data = await new Promise((res, rej) => {
                http.get(`http://127.0.0.1:${port}/json`, r => {
                    let b = '';
                    r.on('data', c => (b += c));
                    r.on('end', () => {
                        try { res(JSON.parse(b)); } catch (e) { rej(e); }
                    });
                }).on('error', rej);
            });
            if (Array.isArray(data) && data.length > 0) return data;
        } catch {
            // retry
        }
        await new Promise(r => setTimeout(r, 250));
    }
    throw new Error(`Timed out waiting for Chrome DevTools on port ${port}`);
}

async function checkDevServer(url) {
    return new Promise(res => {
        const req = http.get(url, r => {
            r.resume();
            res(r.statusCode >= 200 && r.statusCode < 500);
        });
        req.on('error', () => res(false));
        req.setTimeout(2500, () => { req.destroy(); res(false); });
    });
}

(async () => {
    console.log('\n' + '='.repeat(70));
    console.log(`🎬 DJ VFX STUDIO — RETINA METAL GPU BENCHMARK (FX ${fxIndex} / Scene ${fxIndex + 1})`);
    console.log('='.repeat(70));

    const serverUp = await checkDevServer(targetUrl);
    if (!serverUp) {
        console.error(`❌ Dev server not reachable at ${targetUrl}. Start it with \`npm run dev\` first.`);
        process.exit(1);
    }

    const port = 9340 + (Math.floor(Math.random() * 40));
    const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'djvfx-bench-'));
    const chromeArgs = [
        '--headless=new',
        '--disable-gpu-sandbox',
        '--use-gl=angle',
        ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []),
        '--window-size=2560,1440',
        '--force-device-scale-factor=2',
        `--remote-debugging-port=${port}`,
        `--user-data-dir=${userDataDir}`,
        targetUrl
    ];

    const chrome = spawn(chromeBin, chromeArgs, { stdio: 'ignore' });
    const errors = [];
    let exitCode = 1;
    let cleanedUp = false;
    const cleanup = () => {
        if (cleanedUp) return;
        cleanedUp = true;
        try { chrome.kill('SIGKILL'); } catch {}
        try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
    };
    process.once('SIGINT', () => { cleanup(); process.exit(130); });
    process.once('SIGTERM', () => { cleanup(); process.exit(143); });

    try {
        const targets = await waitForPort(port);
        const page = targets.find(t => t.type === 'page');
        if (!page || !page.webSocketDebuggerUrl) {
            throw new Error('No inspectable browser page target found');
        }

        const ws = new WebSocket(page.webSocketDebuggerUrl);
        await new Promise((res, rej) => {
            ws.addEventListener('open', res, { once: true });
            ws.addEventListener('error', rej, { once: true });
        });

        let msgId = 1;
        const send = (method, params = {}) => new Promise((res, rej) => {
            const id = msgId++;
            const onMsg = ev => {
                const d = JSON.parse(ev.data);
                if (d.id === id) {
                    ws.removeEventListener('message', onMsg);
                    if (d.error) rej(new Error(JSON.stringify(d.error)));
                    else res(d.result);
                }
            };
            ws.addEventListener('message', onMsg);
            ws.send(JSON.stringify({ id, method, params }));
        });

        ws.addEventListener('message', ev => {
            const d = JSON.parse(ev.data);
            if (d.method === 'Runtime.exceptionThrown') {
                errors.push('EXCEPTION: ' + (d.params.exceptionDetails?.text || JSON.stringify(d.params.exceptionDetails)));
            } else if (d.method === 'Runtime.consoleAPICalled' && (d.params.type === 'error' || d.params.type === 'warning')) {
                const txt = d.params.args.map(a => a.value || a.description).join(' ');
                if (/webgl|shader|three|syntax|typeerror|referenceerror|rangeerror/i.test(txt)) {
                    errors.push(`${d.params.type.toUpperCase()}: ${txt}`);
                }
            }
        });

        await send('Runtime.enable');
        await send('Log.enable');
        await new Promise(r => setTimeout(r, 2000));

        const switchRes = await send('Runtime.evaluate', {
            returnByValue: true,
            expression: `(() => {
                const btn = document.querySelector('button.fx-btn[data-fx="${fxIndex}"]') || document.querySelector('[data-fx="${fxIndex}"]');
                if (btn) btn.click();
                const glCanvas = document.querySelector('#canvas-container canvas');
                return {
                    found: !!btn,
                    label: btn ? (btn.title || btn.textContent.trim()) : null,
                    dpr: window.devicePixelRatio,
                    viewport: window.innerWidth + 'x' + window.innerHeight,
                    glBuffer: glCanvas ? glCanvas.width + 'x' + glCanvas.height : 'none'
                };
            })()`
        });

        const info = switchRes.result.value;
        if (!info || !info.found) {
            throw new Error(`Could not find scene button [data-fx="${fxIndex}"] on page`);
        }
        console.log(`  ▸ Target : ${info.label}`);
        console.log(`  ▸ Display: ${info.viewport} @ DPR ${info.dpr} (WebGL buffer ${info.glBuffer})`);

        await new Promise(r => setTimeout(r, 2200));

        async function sampleFps(durationMs = 3000) {
            const res = await send('Runtime.evaluate', {
                awaitPromise: true,
                returnByValue: true,
                expression: `new Promise(resolve => {
                    const times = [];
                    let last = performance.now();
                    const start = last;
                    function tick(now) {
                        times.push(now - last);
                        last = now;
                        if (now - start < ${durationMs}) requestAnimationFrame(tick);
                        else {
                            times.shift();
                            const avg = times.reduce((a, b) => a + b, 0) / times.length;
                            const sorted = [...times].sort((a, b) => a - b);
                            resolve({
                                frames: times.length,
                                fps: +(1000 / avg).toFixed(1),
                                avgMs: +avg.toFixed(2),
                                p95Ms: +sorted[Math.floor(sorted.length * 0.95)].toFixed(2),
                                maxMs: +sorted[sorted.length - 1].toFixed(2)
                            });
                        }
                    }
                    requestAnimationFrame(tick);
                })`
            });
            return res.result.value;
        }

        const hudStats = await sampleFps(3000);
        console.log(`  📊 HUD Open   : ${hudStats.fps} FPS (avg ${hudStats.avgMs}ms | p95 ${hudStats.p95Ms}ms | max ${hudStats.maxMs}ms)`);

        // Also test FX Bank Tab Open (live animated thumbnails stress test!)
        await send('Runtime.evaluate', {
            expression: `document.querySelector('.activity-tab[data-tab="fx"]')?.click()`
        });
        await new Promise(r => setTimeout(r, 600));
        const fxTabStats = await sampleFps(2500);
        console.log(`  🎛️  FX Bank Tab: ${fxTabStats.fps} FPS (avg ${fxTabStats.avgMs}ms | p95 ${fxTabStats.p95Ms}ms | max ${fxTabStats.maxMs}ms)`);

        // Toggle HUD off for pure Stage View
        await send('Runtime.evaluate', {
            expression: `window.dispatchEvent(new KeyboardEvent('keydown', { key: 'h', code: 'KeyH' }))`
        });
        await new Promise(r => setTimeout(r, 900));

        const stageStats = await sampleFps(3000);
        console.log(`  🚀 Stage View : ${stageStats.fps} FPS (avg ${stageStats.avgMs}ms | p95 ${stageStats.p95Ms}ms | max ${stageStats.maxMs}ms)`);
        console.log(`  🛡️  Errors     : ${errors.length}`);

        ws.close();

        const passed = stageStats.fps >= minFps && errors.length === 0;
        console.log('\n' + '='.repeat(70));
        if (passed) {
            console.log(`🎉 BENCHMARK PASSED: FX ${fxIndex} hit ${stageStats.fps} FPS (>= ${minFps} FPS) with 0 errors!`);
            console.log('='.repeat(70) + '\n');
            exitCode = 0;
        } else {
            if (stageStats.fps < minFps) {
                console.error(`❌ BENCHMARK FAILED: Stage FPS ${stageStats.fps} is below minimum ${minFps} FPS.`);
            }
            if (errors.length > 0) {
                console.error('❌ Runtime/WebGL Errors:');
                for (const e of errors) console.error('   •', e);
            }
            console.log('='.repeat(70) + '\n');
            exitCode = 1;
        }
    } catch (err) {
        console.error('❌ Benchmark error:', err.message);
        exitCode = 1;
    } finally {
        cleanup();
    }
    process.exit(exitCode);
})();
