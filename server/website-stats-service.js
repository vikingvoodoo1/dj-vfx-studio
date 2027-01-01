// ============================================================================
// DJ VFX STUDIO — WEBSITE ANALYTICS BRIDGE PROXY SERVICE
// (server/website-stats-service.js)
//
// Proxies authenticated analytics queries from the local Studio Console
// (/api/website-stats/*) to https://jkmclaren.com/api/analytics/* using the
// local server/website-push-config.json Bearer secret so credentials never
// touch browser JavaScript.
// ============================================================================

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CONFIG_PATH = path.join(__dirname, 'website-push-config.json');

const ALLOWED_RANGES = new Set(['24h', '7d', '30d', '3m', '1y']);
const ALLOWED_CLASSES = new Set(['visitor', 'internal', 'bot']);

function readPushConfig() {
    try {
        if (fs.existsSync(CONFIG_PATH)) {
            const raw = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
            return {
                endpointUrl: String(raw.endpointUrl || 'https://jkmclaren.com').replace(/\/+$/, ''),
                pushSecret: String(raw.pushSecret || '').trim()
            };
        }
    } catch (_) {}
    return {
        endpointUrl: 'https://jkmclaren.com',
        pushSecret: ''
    };
}

function sendJson(res, status, payload) {
    res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Cache-Control': 'no-store'
    });
    res.end(JSON.stringify(payload));
}

function readRequestBody(req) {
    return new Promise((resolve) => {
        const chunks = [];
        req.on('data', (c) => chunks.push(c));
        req.on('end', () => {
            try {
                const raw = Buffer.concat(chunks).toString('utf8');
                resolve(raw ? JSON.parse(raw) : {});
            } catch (_) {
                resolve({});
            }
        });
        req.on('error', () => resolve({}));
    });
}

export class WebsiteStatsService {
    async handleHttpRequest(req, res, reqUrl) {
        const pathname = reqUrl.pathname.replace(/\/+$/, '');
        if (!pathname.startsWith('/api/website-stats')) return false;

        if (req.method === 'OPTIONS') {
            res.writeHead(204, {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type'
            });
            res.end();
            return true;
        }

        const cfg = readPushConfig();

        // 1. GET /api/website-stats/config (safe non-secret metadata)
        if (req.method === 'GET' && pathname === '/api/website-stats/config') {
            sendJson(res, 200, {
                ok: true,
                endpointUrl: cfg.endpointUrl,
                secretConfigured: Boolean(cfg.pushSecret)
            });
            return true;
        }

        if (!cfg.pushSecret) {
            sendJson(res, 200, {
                ok: false,
                configured: false,
                error: 'Website Push Secret is not configured. Open ⚙️ Live Track Push Settings to set LIVE_PUSH_SECRET.'
            });
            return true;
        }

        // 2. GET /api/website-stats/summary?range=24h|7d|30d|3m|1y&class=visitor|internal|bot
        if (req.method === 'GET' && pathname === '/api/website-stats/summary') {
            const rawRange = (reqUrl.searchParams.get('range') || '7d').toLowerCase();
            const rawClass = (reqUrl.searchParams.get('class') || 'visitor').toLowerCase();
            const range = ALLOWED_RANGES.has(rawRange) ? rawRange : '7d';
            const cls = ALLOWED_CLASSES.has(rawClass) ? rawClass : 'visitor';

            try {
                const targetUrl = `${cfg.endpointUrl}/api/analytics/summary?range=${encodeURIComponent(range)}&class=${encodeURIComponent(cls)}`;
                const upstream = await fetch(targetUrl, {
                    method: 'GET',
                    headers: {
                        'Authorization': `Bearer ${cfg.pushSecret}`,
                        'X-JKM-Internal': '1',
                        'User-Agent': 'DJ-VFX-Studio-Stats/1.0'
                    }
                });
                const text = await upstream.text();
                let data = null;
                try {
                    data = JSON.parse(text);
                } catch (_) {
                    data = { ok: false, error: `Unexpected response (${upstream.status})` };
                }
                sendJson(res, upstream.ok ? 200 : upstream.status, {
                    ...data,
                    endpointUrl: cfg.endpointUrl
                });
            } catch (err) {
                sendJson(res, 502, {
                    ok: false,
                    error: `Could not reach ${cfg.endpointUrl}: ${err?.message || 'Network error'}`
                });
            }
            return true;
        }

        // 3. POST /api/website-stats/purge { scope: 'internal' | 'bot' | 'all' }
        if (req.method === 'POST' && pathname === '/api/website-stats/purge') {
            const body = await readRequestBody(req);
            const scope = String(body.scope || 'internal').toLowerCase();
            try {
                const upstream = await fetch(`${cfg.endpointUrl}/api/analytics/purge`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${cfg.pushSecret}`,
                        'X-JKM-Internal': '1',
                        'User-Agent': 'DJ-VFX-Studio-Stats/1.0'
                    },
                    body: JSON.stringify({ scope })
                });
                const data = await upstream.json().catch(() => ({ ok: false, error: 'Invalid response' }));
                sendJson(res, upstream.ok ? 200 : upstream.status, data);
            } catch (err) {
                sendJson(res, 502, { ok: false, error: err?.message || 'Purge request failed' });
            }
            return true;
        }

        sendJson(res, 404, { ok: false, error: 'Unknown website-stats endpoint' });
        return true;
    }
}
