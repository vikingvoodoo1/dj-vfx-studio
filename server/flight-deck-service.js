import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn, execSync } from 'child_process';
import https from 'https';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class FlightDeckService {
    constructor(customSiteDir = null) {
        // Resolve jkmclaren website directory (default: sibling folder in agy workspace)
        this.siteDir = customSiteDir || process.env.JKMCLAREN_SITE_DIR || path.resolve(__dirname, '../../jkmclaren-dj-website');
        this.isSyncRunning = false;
        this.activeProcess = null;
        this.cachedStatus = null;
        this.lastStatusFetch = 0;

        console.log(`[Flight Deck Service] 🌐 Linked to website repository at: ${this.siteDir}`);
        if (!fs.existsSync(this.siteDir)) {
            console.warn(`[Flight Deck Service] ⚠️ Website repository not found at ${this.siteDir}`);
        }
    }

    fetchJson(url) {
        return new Promise((resolve) => {
            https.get(url, {
                headers: { 'User-Agent': 'jkmclaren-FlightDeck/2.0', 'Cache-Control': 'no-cache' },
                timeout: 8000
            }, (res) => {
                let data = '';
                res.on('data', chunk => { data += chunk; });
                res.on('end', () => {
                    try {
                        resolve(JSON.parse(data));
                    } catch (e) {
                        resolve(null);
                    }
                });
            }).on('error', () => resolve(null));
        });
    }

    getCountApiKey(key) {
        return new Promise((resolve) => {
            https.get(`https://countapi.mileshilliard.com/api/v1/get/${key}`, { timeout: 5000 }, (res) => {
                let data = '';
                res.on('data', chunk => { data += chunk; });
                res.on('end', () => {
                    try {
                        const parsed = JSON.parse(data);
                        resolve(parsed && typeof parsed.value === 'number' ? parsed.value : 0);
                    } catch (e) {
                        resolve(0);
                    }
                });
            }).on('error', () => resolve(0));
        });
    }

    getLocalStatus() {
        const buildInfo = { version: 'unknown', timestamp: '', commit: '', nodeVersion: process.version };
        const mixcloudInfo = { count: 0, totalPlays: 0, latest: null };
        const soundcloudInfo = { count: 0, totalPlays: 0, latest: null };
        const eventsInfo = { count: 0 };
        let gitInfo = {
            branch: 'main',
            commit: '',
            dirty: false,
            commitDate: '',
            commitIso: '',
            commitRelative: '',
            commitAuthor: '',
            commitMessage: ''
        };
        let lastSyncInfo = {
            source: 'unknown',
            sourceLabel: 'Unknown',
            date: '',
            iso: '',
            relative: '',
            commit: '',
            author: '',
            message: '',
            localCacheUpdatedAt: ''
        };

        if (!fs.existsSync(this.siteDir)) {
            return { error: 'Website repository directory not found', siteDir: this.siteDir };
        }

        try {
            const buildPath = path.join(this.siteDir, 'public/build.json');
            if (fs.existsSync(buildPath)) {
                Object.assign(buildInfo, JSON.parse(fs.readFileSync(buildPath, 'utf8')));
            }
        } catch (e) {}

        try {
            const mixPath = path.join(this.siteDir, 'public/mixcloud.json');
            if (fs.existsSync(mixPath)) {
                const sets = JSON.parse(fs.readFileSync(mixPath, 'utf8'));
                mixcloudInfo.count = Array.isArray(sets) ? sets.length : 0;
                mixcloudInfo.totalPlays = Array.isArray(sets) ? sets.reduce((sum, s) => sum + (s.play_count || 0), 0) : 0;
                if (mixcloudInfo.count > 0 && sets[0]) {
                    mixcloudInfo.latest = {
                        name: sets[0].name,
                        date: sets[0].created_time,
                        url: sets[0].key ? `https://www.mixcloud.com${sets[0].key}` : '',
                        picture: sets[0].pictures?.large || sets[0].pictures?.extra_large || ''
                    };
                }
            }
        } catch (e) {}

        try {
            const scPath = path.join(this.siteDir, 'public/soundcloud.json');
            if (fs.existsSync(scPath)) {
                const tracks = JSON.parse(fs.readFileSync(scPath, 'utf8'));
                soundcloudInfo.count = Array.isArray(tracks) ? tracks.length : 0;
                soundcloudInfo.totalPlays = Array.isArray(tracks) ? tracks.reduce((sum, t) => sum + (t.play_count || t.playback_count || 0), 0) : 0;
                if (soundcloudInfo.count > 0 && tracks[0]) {
                    soundcloudInfo.latest = {
                        name: tracks[0].name || tracks[0].title,
                        date: tracks[0].created_time || tracks[0].created_at,
                        url: tracks[0].key || '',
                        picture: tracks[0].pictures?.large || tracks[0].pictures?.thumbnail || ''
                    };
                }
            }
        } catch (e) {}

        try {
            const evPath = path.join(this.siteDir, 'public/events.json');
            if (fs.existsSync(evPath)) {
                const evs = JSON.parse(fs.readFileSync(evPath, 'utf8'));
                eventsInfo.count = Array.isArray(evs) ? evs.length : 0;
            }
        } catch (e) {}

        try {
            const branch = execSync('git rev-parse --abbrev-ref HEAD', { cwd: this.siteDir, stdio: ['pipe', 'pipe', 'ignore'] }).toString().trim();
            const commit = execSync('git rev-parse --short HEAD', { cwd: this.siteDir, stdio: ['pipe', 'pipe', 'ignore'] }).toString().trim();
            const status = execSync('git status --porcelain', { cwd: this.siteDir, stdio: ['pipe', 'pipe', 'ignore'] }).toString().trim();
            const headMetaRaw = execSync(`git log -1 --pretty=format:"%cd||%cI||%cr||%an||%s" --date=format:"%d %b %Y %H:%M UTC"`, {
                cwd: this.siteDir,
                stdio: ['pipe', 'pipe', 'ignore']
            }).toString().trim();
            const [commitDate = '', commitIso = '', commitRelative = '', commitAuthor = '', commitMessage = ''] = headMetaRaw.split('||');
            gitInfo = {
                branch,
                commit,
                dirty: status.length > 0,
                commitDate,
                commitIso,
                commitRelative,
                commitAuthor,
                commitMessage
            };

            // Determine most recent sync commit & whether it was Auto (GitHub Actions) or Manual (Flight Deck / Local)
            const logRaw = execSync(`git log -n 20 --pretty=format:"%h||%an||%cI||%cd||%cr||%s" --date=format:"%d %b %Y %H:%M UTC"`, {
                cwd: this.siteDir,
                stdio: ['pipe', 'pipe', 'ignore']
            }).toString().trim();
            if (logRaw) {
                const entries = logRaw.split('\n').map(line => {
                    const [hash, author, iso, date, relative, message] = line.split('||');
                    return { hash, author: author || '', iso: iso || '', date: date || '', relative: relative || '', message: message || '' };
                });
                const syncEntry = entries.find(e => /sync/i.test(e.message) || /github-actions/i.test(e.author)) || entries[0];
                if (syncEntry) {
                    const isAuto = /github-actions|\[bot\]/i.test(syncEntry.author) || /4x daily|automated 4x|scheduled/i.test(syncEntry.message);
                    const isFlightDeck = /flight deck/i.test(syncEntry.message);
                    lastSyncInfo = {
                        source: isAuto ? 'auto' : 'manual',
                        sourceLabel: isAuto
                            ? '🤖 Auto (GitHub Actions)'
                            : (isFlightDeck ? '🖐️ Manual (Flight Deck)' : '🖐️ Manual (Local Git)'),
                        date: syncEntry.date,
                        iso: syncEntry.iso,
                        relative: syncEntry.relative,
                        commit: syncEntry.hash,
                        author: syncEntry.author,
                        message: syncEntry.message,
                        localCacheUpdatedAt: ''
                    };
                }
            }
        } catch (e) {}

        // Also inspect local JSON cache mtimes in case a local-only sync ran after the last git commit
        try {
            const cacheFiles = ['public/events.json', 'public/mixcloud.json', 'public/soundcloud.json'];
            let newestMs = 0;
            for (const rel of cacheFiles) {
                const p = path.join(this.siteDir, rel);
                if (fs.existsSync(p)) {
                    const mtime = fs.statSync(p).mtimeMs;
                    if (mtime > newestMs) newestMs = mtime;
                }
            }
            if (newestMs > 0) {
                lastSyncInfo.localCacheUpdatedAt = new Date(newestMs).toISOString();
            }
        } catch (e) {}

        return {
            build: buildInfo,
            mixcloud: mixcloudInfo,
            soundcloud: soundcloudInfo,
            events: eventsInfo,
            git: gitInfo,
            lastSync: lastSyncInfo,
            isSyncRunning: this.isSyncRunning
        };
    }

    getBuildHistory(limit = 15) {
        try {
            const raw = execSync(`git log -n ${limit} --pretty=format:'%h||%an||%ad||%ar||%s' --date=format:'%d %b %Y %H:%M UTC'`, {
                cwd: this.siteDir,
                stdio: ['pipe', 'pipe', 'ignore']
            }).toString().trim();

            if (!raw) return [];

            return raw.split('\n').map(line => {
                const [hash, author, date, relative, message] = line.split('||');
                return { hash, author, date, relative, message };
            });
        } catch (e) {
            return [];
        }
    }

    getRecentSets(limit = 20) {
        const combined = [];

        try {
            const scPath = path.join(this.siteDir, 'public/soundcloud.json');
            if (fs.existsSync(scPath)) {
                const tracks = JSON.parse(fs.readFileSync(scPath, 'utf8'));
                if (Array.isArray(tracks)) {
                    tracks.forEach(t => {
                        combined.push({
                            id: `sc_${t.name || t.title}`,
                            platform: 'soundcloud',
                            platformLabel: 'SoundCloud',
                            title: t.name || t.title,
                            created_time: t.created_time || t.created_at || '',
                            audio_length: t.audio_length || 0,
                            play_count: t.play_count || t.playback_count || 0,
                            artwork: t.pictures?.large || t.pictures?.thumbnail || '',
                            url: t.key || '',
                            tags: Array.isArray(t.tags) ? t.tags : ['House']
                        });
                    });
                }
            }
        } catch (e) {}

        try {
            const mcPath = path.join(this.siteDir, 'public/mixcloud.json');
            if (fs.existsSync(mcPath)) {
                const sets = JSON.parse(fs.readFileSync(mcPath, 'utf8'));
                if (Array.isArray(sets)) {
                    sets.forEach(s => {
                        combined.push({
                            id: `mc_${s.name}`,
                            platform: 'mixcloud',
                            platformLabel: 'Mixcloud',
                            title: s.name,
                            created_time: s.created_time || '',
                            audio_length: s.audio_length || 0,
                            play_count: s.play_count || 0,
                            artwork: s.pictures?.['1024wx1024h'] || s.pictures?.extra_large || s.pictures?.large || '',
                            url: s.key ? `https://www.mixcloud.com${s.key}` : '',
                            tags: Array.isArray(s.tags) ? s.tags : ['Afro House']
                        });
                    });
                }
            }
        } catch (e) {}

        // Sort descending by date
        combined.sort((a, b) => new Date(b.created_time).getTime() - new Date(a.created_time).getTime());

        return combined.slice(0, limit);
    }

    runCommandWithStream(cmd, args, onData) {
        return new Promise((resolve, reject) => {
            const child = spawn(cmd, args, {
                cwd: this.siteDir,
                env: { ...process.env, CI: 'false' },
                stdio: ['ignore', 'pipe', 'pipe']
            });

            this.activeProcess = child;

            child.stdout.on('data', (data) => {
                onData(data.toString());
            });

            child.stderr.on('data', (data) => {
                onData(data.toString());
            });

            child.on('close', (code) => {
                this.activeProcess = null;
                if (code === 0) resolve();
                else reject(new Error(`Command "${cmd} ${args.join(' ')}" exited with code ${code}`));
            });

            child.on('error', (err) => {
                this.activeProcess = null;
                reject(err);
            });
        });
    }

    async handleStatus(res) {
        const local = this.getLocalStatus();
        const productionPromise = this.fetchJson('https://jkmclaren.com/build.json?t=' + Date.now());
        const buildHistory = this.getBuildHistory(15);
        const recentSets = this.getRecentSets(12);

        const [visits, linktree, instagram, calendar, bookings, mcHits, scHits] = await Promise.all([
            this.getCountApiKey('jkmclaren_com_visits'),
            this.getCountApiKey('jkmclaren_hit_linktree'),
            this.getCountApiKey('jkmclaren_hit_instagram'),
            this.getCountApiKey('jkmclaren_hit_calendar'),
            this.getCountApiKey('jkmclaren_hit_bookings'),
            this.getCountApiKey('jkmclaren_hit_mixcloud'),
            this.getCountApiKey('jkmclaren_hit_soundcloud')
        ]);

        const production = await productionPromise;

        res.writeHead(200, {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*'
        });
        res.end(JSON.stringify({
            success: true,
            local,
            production,
            buildHistory,
            recentSets,
            analytics: {
                visits,
                linktree,
                instagram,
                calendar,
                bookings,
                mixcloud: mcHits,
                soundcloud: scHits
            }
        }));
    }

    async handleSyncStream(req, res, deployToProd = false) {
        if (this.isSyncRunning) {
            res.writeHead(429, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify({ error: 'A sync is already in progress' }));
            return;
        }

        this.isSyncRunning = true;

        res.writeHead(200, {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            'Connection': 'keep-alive',
            'X-Accel-Buffering': 'no',
            'Access-Control-Allow-Origin': '*'
        });
        if (typeof res.flushHeaders === 'function') res.flushHeaders();
        res.write(': connected\n\n');

        const sendSSE = (obj) => {
            if (!res.writableEnded) {
                res.write(`data: ${JSON.stringify(obj)}\n\n`);
            }
        };

        try {
            sendSSE({ log: '🚀 Starting JkMcLaren Sync & Deploy Sequence...\n' });
            sendSSE({ log: `📁 Repository: ${this.siteDir}\n` });

            // Step 1: Pull git updates
            sendSSE({ log: '\n[Step 1/6] Pulling latest git updates from origin main...\n' });
            await this.runCommandWithStream('git', ['pull', '--rebase', 'origin', 'main'], (msg) => {
                sendSSE({ log: msg });
            }).catch((e) => {
                sendSSE({ log: `[Git Pull Notice]: ${e.message}\n` });
            });

            // Step 2: Run Data Fetchers
            sendSSE({ log: '\n[Step 2/6] Running data fetchers (SoundCloud, Mixcloud, Airtable)...\n' });
            await this.runCommandWithStream('node', ['scripts/update-build.js'], msg => sendSSE({ log: msg }));
            await this.runCommandWithStream('node', ['scripts/fetch-soundcloud.js'], msg => sendSSE({ log: msg }));
            await this.runCommandWithStream('node', ['scripts/fetch-mixcloud.js'], msg => sendSSE({ log: msg }));
            await this.runCommandWithStream('node', ['scripts/sync-airtable.js'], msg => sendSSE({ log: msg }));

            // Step 3: Run Vite Build Test
            sendSSE({ log: '\n[Step 3/6] Running local production Vite build check...\n' });
            await this.runCommandWithStream('npx', ['vite', 'build'], msg => sendSSE({ log: msg }));

            if (deployToProd) {
                // Step 4: Staging updated data caches
                sendSSE({ log: '\n[Step 4/6] Staging updated data caches & version bump...\n' });
                await this.runCommandWithStream('git', [
                    'add',
                    'public/soundcloud.json',
                    'public/mixcloud.json',
                    'public/events.json',
                    'public/build.json',
                    'public/images/',
                    'package.json',
                    'package-lock.json',
                    'index.html'
                ], msg => sendSSE({ log: msg }));

                let hasChanges = false;
                try {
                    execSync('git diff --staged --quiet', { cwd: this.siteDir });
                    hasChanges = false;
                } catch (e) {
                    hasChanges = true;
                }

                if (hasChanges) {
                    sendSSE({ log: '[Step 5/6] Committing & pushing to GitHub main...\n' });
                    const commitMsg = `chore(sync): automated DJ sets sync via VFX Flight Deck [${new Date().toISOString().substring(0, 16).replace('T', ' ')} UTC]`;
                    await this.runCommandWithStream('git', ['commit', '-m', commitMsg], msg => sendSSE({ log: msg }));
                    await this.runCommandWithStream('git', ['push', 'origin', 'main'], msg => sendSSE({ log: msg }));
                    sendSSE({ log: '[Git] 🟢 Successfully pushed commit to origin/main!\n' });

                    sendSSE({ log: '\n[Step 6/6] Cloudflare Pages deployment initiated!\n' });
                    sendSSE({ log: 'Watching https://jkmclaren.com/build.json for deployment to go live...\n' });

                    const targetBuild = this.getLocalStatus().build.version;
                    const pushedHash = this.getLocalStatus().git.commit;
                    let deployed = false;
                    for (let i = 0; i < 18; i++) {
                        await new Promise(r => setTimeout(r, 5000));
                        const prod = await this.fetchJson('https://jkmclaren.com/build.json?t=' + Date.now());
                        if (prod && (prod.commit === pushedHash || prod.version === targetBuild)) {
                            deployed = true;
                            sendSSE({ log: `\n🎉 Cloudflare Pages Deployment LIVE! Version: ${prod.version} (commit ${prod.commit || pushedHash})\n` });
                            break;
                        } else {
                            sendSSE({ log: `... waiting for Cloudflare build to finish (attempt ${i + 1}/18) ...\n` });
                        }
                    }

                    if (!deployed) {
                        sendSSE({ log: '\n⚠️ Cloudflare deployment is still building in the background. Check jkmclaren.com shortly!\n' });
                    }
                } else {
                    sendSSE({ log: '\n✨ Everything is already up to date! No changes needed committing.\n' });
                }
            } else {
                sendSSE({ log: '\n✨ Data sync completed locally! (Deploy skipped as requested).\n' });
            }

            sendSSE({ done: true, success: true });
        } catch (err) {
            sendSSE({ log: `\n❌ [ERROR] Pipeline failed: ${err.message}\n`, done: true, success: false });
        } finally {
            this.isSyncRunning = false;
            res.end();
        }
    }

    async handleSingleSync(req, res, target) {
        if (this.isSyncRunning) {
            res.writeHead(429, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify({ error: 'A sync is already in progress' }));
            return;
        }

        const scriptMap = {
            'soundcloud': 'scripts/fetch-soundcloud.js',
            'mixcloud': 'scripts/fetch-mixcloud.js',
            'airtable': 'scripts/sync-airtable.js',
            'build': 'scripts/update-build.js'
        };

        const targetScript = scriptMap[target];
        if (!targetScript) {
            res.writeHead(400, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify({ error: `Unknown sync target: ${target}` }));
            return;
        }

        this.isSyncRunning = true;
        try {
            const output = execSync(`node ${targetScript}`, { cwd: this.siteDir, encoding: 'utf8', timeout: 30000 });
            this.isSyncRunning = false;
            res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify({ success: true, target, output }));
        } catch (err) {
            this.isSyncRunning = false;
            res.writeHead(500, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
            res.end(JSON.stringify({ success: false, error: err.message, stderr: err.stderr?.toString() }));
        }
    }

    handleRequest(req, res, reqUrl) {
        // CORS pre-flight
        if (req.method === 'OPTIONS') {
            res.writeHead(204, {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type'
            });
            res.end();
            return true;
        }

        if (reqUrl.pathname === '/api/flightdeck/status') {
            this.handleStatus(res);
            return true;
        }

        if (reqUrl.pathname === '/api/flightdeck/sync-stream') {
            const deploy = reqUrl.searchParams.get('deploy') === '1';
            this.handleSyncStream(req, res, deploy);
            return true;
        }

        if (reqUrl.pathname === '/api/flightdeck/sync-single') {
            const target = reqUrl.searchParams.get('target') || 'soundcloud';
            this.handleSingleSync(req, res, target);
            return true;
        }

        if (reqUrl.pathname === '/api/flightdeck/sets') {
            const sets = this.getRecentSets(50);
            res.writeHead(200, {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            });
            res.end(JSON.stringify({ success: true, count: sets.length, sets }));
            return true;
        }

        return false;
    }
}
