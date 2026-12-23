#!/usr/bin/env node
/**
 * 🧹 DJ VFX STUDIO — MAC HYGIENE & DISK GUARDIAN (`mac-hygiene-guardian`)
 *
 * Audits and safely purges recurring macOS / DJ VFX Studio temp bloat without
 * ever touching user documents, music, recordings, active projects, or open files.
 *
 * Usage:
 *   node scripts/mac-hygiene-purge.mjs                   # Dry-run audit (check only)
 *   node scripts/mac-hygiene-purge.mjs --purge           # Execute safe purge
 *   node scripts/mac-hygiene-purge.mjs --purge --notify  # Purge + macOS notification if notable
 *   node scripts/mac-hygiene-purge.mjs --install-schedule    # Install daily 11:00 AM LaunchAgent
 *   node scripts/mac-hygiene-purge.mjs --uninstall-schedule  # Remove LaunchAgent
 */

import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const HOME = os.homedir();
const TMPDIR = os.tmpdir();
const LAUNCH_AGENT_LABEL = 'com.djvfx.mac-hygiene';
const LAUNCH_AGENT_PATH = path.join(HOME, 'Library', 'LaunchAgents', `${LAUNCH_AGENT_LABEL}.plist`);
const LOG_PATH = path.join(HOME, 'Library', 'Logs', 'dj-vfx-mac-hygiene.log');

const args = new Set(process.argv.slice(2));
const IS_PURGE = args.has('--purge');
const SHOULD_NOTIFY = args.has('--notify');
const INSTALL_SCHEDULE = args.has('--install-schedule');
const UNINSTALL_SCHEDULE = args.has('--uninstall-schedule');

const MB = 1024 * 1024;
const GB = 1024 * MB;
const WARN_FREE_GIB = 35;
const CRIT_FREE_GIB = 20;

function fmtBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
    if (bytes >= GB) return `${(bytes / GB).toFixed(2)} GiB`;
    if (bytes >= MB) return `${(bytes / MB).toFixed(1)} MiB`;
    if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
    return `${bytes} B`;
}

function safeExec(cmd, cmdArgs, fallback = '') {
    try {
        return execFileSync(cmd, cmdArgs, {
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'ignore'],
            timeout: 10000
        }).trim();
    } catch {
        return fallback;
    }
}

function getDirBytes(targetPath) {
    if (!fs.existsSync(targetPath)) return 0;
    const out = safeExec('/usr/bin/du', ['-sk', targetPath]);
    const kb = parseInt(out.split(/\s+/)[0], 10);
    return Number.isFinite(kb) ? kb * 1024 : 0;
}

function getDataVolumeFreeGiB() {
    const target = fs.existsSync('/System/Volumes/Data') ? '/System/Volumes/Data' : '/';
    const out = safeExec('/bin/df', ['-k', target]);
    const lines = out.split('\n').filter(Boolean);
    if (lines.length < 2) return null;
    const parts = lines[lines.length - 1].trim().split(/\s+/);
    const availKb = parseInt(parts[3], 10);
    return Number.isFinite(availKb) ? availKb / (1024 * 1024) : null;
}

function isProcessRunning(exactName) {
    return safeExec('/usr/bin/pgrep', ['-x', exactName]).length > 0;
}

function getOpenPathsMatching(processName, regex) {
    const out = safeExec('/usr/sbin/lsof', ['-c', processName]);
    const matches = new Set();
    if (!out) return matches;
    for (const line of out.split('\n')) {
        const m = line.match(regex);
        if (m) matches.add(m[0]);
    }
    return matches;
}

function notifyMac(title, message) {
    if (process.platform !== 'darwin') return;
    const esc = s => String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    safeExec('/usr/bin/osascript', [
        '-e',
        `display notification "${esc(message)}" with title "${esc(title)}"`
    ]);
}

function appendLog(lines) {
    try {
        fs.mkdirSync(path.dirname(LOG_PATH), { recursive: true });
        const stamp = new Date().toISOString();
        const entry = `[${stamp}] ${lines.join(' | ')}\n`;
        fs.appendFileSync(LOG_PATH, entry, 'utf8');
        // Keep log bounded to last 200 entries so it never grows unbounded
        const existing = fs.readFileSync(LOG_PATH, 'utf8').split('\n').filter(Boolean);
        if (existing.length > 200) {
            fs.writeFileSync(LOG_PATH, existing.slice(-200).join('\n') + '\n', 'utf8');
        }
    } catch {
        // Non-fatal
    }
}

function installSchedule() {
    if (process.platform !== 'darwin') {
        console.error('❌ LaunchAgent scheduling is macOS-only.');
        process.exit(1);
    }
    fs.mkdirSync(path.dirname(LAUNCH_AGENT_PATH), { recursive: true });
    fs.mkdirSync(path.dirname(LOG_PATH), { recursive: true });

    const stableNodeBin = fs.existsSync('/opt/homebrew/bin/node')
        ? '/opt/homebrew/bin/node'
        : (fs.existsSync('/usr/local/bin/node') ? '/usr/local/bin/node' : process.execPath);

    const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>${LAUNCH_AGENT_LABEL}</string>
    <key>ProgramArguments</key>
    <array>
        <string>${stableNodeBin}</string>
        <string>${__filename}</string>
        <string>--purge</string>
        <string>--notify</string>
    </array>
    <key>EnvironmentVariables</key>
    <dict>
        <key>PATH</key>
        <string>/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin</string>
    </dict>
    <key>StartCalendarInterval</key>
    <dict>
        <key>Hour</key>
        <integer>11</integer>
        <key>Minute</key>
        <integer>0</integer>
    </dict>
    <key>StandardOutPath</key>
    <string>${LOG_PATH}</string>
    <key>StandardErrorPath</key>
    <string>${LOG_PATH}</string>
    <key>ProcessType</key>
    <string>Background</string>
    <key>LowPriorityIO</key>
    <true/>
</dict>
</plist>
`;
    const uid = String(process.getuid());
    safeExec('/bin/launchctl', ['bootout', `gui/${uid}`, LAUNCH_AGENT_PATH]);
    fs.writeFileSync(LAUNCH_AGENT_PATH, plist, 'utf8');
    try {
        execFileSync('/bin/launchctl', ['bootstrap', `gui/${uid}`, LAUNCH_AGENT_PATH], { stdio: 'inherit' });
    } catch {
        execFileSync('/bin/launchctl', ['load', '-w', LAUNCH_AGENT_PATH], { stdio: 'inherit' });
    }
    console.log(`✅ Installed daily LaunchAgent (11:00 AM): ${LAUNCH_AGENT_PATH}`);
    console.log(`   Node binary : ${stableNodeBin}`);
    console.log(`   Log file    : ${LOG_PATH}`);
}

function uninstallSchedule() {
    if (process.platform !== 'darwin') return;
    const uid = String(process.getuid());
    safeExec('/bin/launchctl', ['bootout', `gui/${uid}`, LAUNCH_AGENT_PATH]);
    if (fs.existsSync(LAUNCH_AGENT_PATH)) {
        fs.unlinkSync(LAUNCH_AGENT_PATH);
        console.log(`✅ Removed LaunchAgent: ${LAUNCH_AGENT_PATH}`);
    } else {
        console.log(`ℹ️  LaunchAgent not installed: ${LAUNCH_AGENT_PATH}`);
    }
}

function removeEntry(targetPath) {
    try {
        fs.rmSync(targetPath, { recursive: true, force: true });
        return true;
    } catch {
        return false;
    }
}

function cleanDirContents(dirPath) {
    if (!fs.existsSync(dirPath)) return 0;
    let removed = 0;
    for (const name of fs.readdirSync(dirPath)) {
        if (removeEntry(path.join(dirPath, name))) removed++;
    }
    return removed;
}

function runAuditOrPurge() {
    if (process.platform !== 'darwin') {
        console.log('ℹ️  mac-hygiene-guardian is macOS-specific; skipping on non-macOS host.');
        return;
    }

    const modeLabel = IS_PURGE ? 'PURGE MODE' : 'DRY-RUN AUDIT';
    console.log('\n' + '='.repeat(70));
    console.log(`🧹 DJ VFX STUDIO — MAC HYGIENE GUARDIAN (${modeLabel})`);
    console.log('='.repeat(70));

    const freeBefore = getDataVolumeFreeGiB();
    if (freeBefore !== null) {
        console.log(`  💾 Free Disk Space (before): ${freeBefore.toFixed(1)} GiB`);
    }

    const now = Date.now();
    const results = [];
    let totalCandidateBytes = 0;
    let totalPurgedBytes = 0;

    // 1. DJ VFX Studio leaked temp dirs (djvfx-bench-* / djdiag-* older than 30 min)
    {
        const minAgeMs = 30 * 60 * 1000;
        let bytes = 0;
        let count = 0;
        try {
            for (const entry of fs.readdirSync(TMPDIR)) {
                if (!entry.startsWith('djvfx-bench-') && !entry.startsWith('djdiag-')) continue;
                const full = path.join(TMPDIR, entry);
                const st = fs.statSync(full);
                if (now - st.mtimeMs < minAgeMs) continue;
                const sz = getDirBytes(full);
                bytes += sz;
                count++;
                if (IS_PURGE && removeEntry(full)) totalPurgedBytes += sz;
            }
        } catch {}
        totalCandidateBytes += bytes;
        results.push({ label: 'DJ VFX temp profiles (djvfx-bench/djdiag)', count, bytes });
    }

    // 2. Stale Chrome code_sign_clone directories (not open by Chrome & > 1h old)
    {
        const cloneRoot = path.resolve(TMPDIR, '..', 'X', 'com.google.Chrome.code_sign_clone');
        const minAgeMs = 60 * 60 * 1000;
        let bytes = 0;
        let count = 0;
        if (fs.existsSync(cloneRoot)) {
            const activeClones = getOpenPathsMatching('Google Chrome', /code_sign_clone\.[A-Za-z0-9]+/);
            try {
                for (const entry of fs.readdirSync(cloneRoot)) {
                    if (!entry.startsWith('code_sign_clone.')) continue;
                    if (activeClones.has(entry)) continue;
                    const full = path.join(cloneRoot, entry);
                    const st = fs.statSync(full);
                    if (now - st.mtimeMs < minAgeMs) continue;
                    const sz = getDirBytes(full);
                    bytes += sz;
                    count++;
                    if (IS_PURGE && removeEntry(full)) totalPurgedBytes += sz;
                }
            } catch {}
        }
        totalCandidateBytes += bytes;
        results.push({ label: 'Stale Chrome code_sign_clone dirs', count, bytes });
    }

    // 3. Orphaned Audacity .aup3unsaved* crash sessions (not open & > 7 days old)
    {
        const audacityDir = path.join(HOME, 'Library', 'Application Support', 'audacity', 'SessionData');
        const minAgeMs = 7 * 24 * 60 * 60 * 1000;
        let bytes = 0;
        let count = 0;
        if (fs.existsSync(audacityDir)) {
            const openAudacity = isProcessRunning('Audacity')
                ? safeExec('/usr/sbin/lsof', ['-c', 'Audacity'])
                : '';
            try {
                for (const entry of fs.readdirSync(audacityDir)) {
                    if (!entry.includes('.aup3unsaved')) continue;
                    if (openAudacity && openAudacity.includes(entry)) continue;
                    const full = path.join(audacityDir, entry);
                    const st = fs.statSync(full);
                    if (now - st.mtimeMs < minAgeMs) continue;
                    bytes += st.size;
                    count++;
                    if (IS_PURGE && removeEntry(full)) totalPurgedBytes += st.size;
                }
            } catch {}
        }
        totalCandidateBytes += bytes;
        results.push({ label: 'Orphaned Audacity crash sessions (>7d)', count, bytes });
    }

    // 4. Apple Podcasts audio cache ONLY (Library/Cache > 500 MiB; never touches Documents DB)
    {
        const podcastsCache = path.join(
            HOME, 'Library', 'Group Containers',
            '243LU875E5.groups.com.apple.podcasts', 'Library', 'Cache'
        );
        const threshold = 500 * MB;
        let bytes = 0;
        let count = 0;
        if (fs.existsSync(podcastsCache) && !isProcessRunning('Podcasts')) {
            const sz = getDirBytes(podcastsCache);
            if (sz >= threshold) {
                bytes = sz;
                count = 1;
                if (IS_PURGE) {
                    cleanDirContents(podcastsCache);
                    totalPurgedBytes += sz;
                }
            }
        }
        totalCandidateBytes += bytes;
        results.push({ label: 'Apple Podcasts audio cache (>500 MiB)', count, bytes });
    }

    // 4b. Stale Sleeve Disco Prep decoded .wav cache (>7 days old, only when app is closed)
    {
        const sleeveBase = path.join(HOME, 'Library', 'Application Support', 'Sleeve Audio', 'Disco Prep');
        const sleeveDirs = [path.join(sleeveBase, 'Audio'), path.join(sleeveBase, 'DJ Edit Cache')];
        const minAgeMs = 7 * 24 * 60 * 60 * 1000;
        let bytes = 0;
        let count = 0;
        if (!isProcessRunning('Finishline')) {
            for (const dir of sleeveDirs) {
                if (!fs.existsSync(dir)) continue;
                try {
                    for (const entry of fs.readdirSync(dir)) {
                        const full = path.join(dir, entry);
                        const st = fs.statSync(full);
                        if (now - st.mtimeMs < minAgeMs) continue;
                        const sz = st.isDirectory() ? getDirBytes(full) : st.size;
                        bytes += sz;
                        count++;
                        if (IS_PURGE && removeEntry(full)) totalPurgedBytes += sz;
                    }
                } catch {}
            }
        }
        totalCandidateBytes += bytes;
        results.push({ label: 'Stale Sleeve Disco Prep WAV cache (>7d)', count, bytes });
    }

    // 5. Safe auto-regenerating dev/app caches (only when exceeding thresholds)
    const cacheTargets = [
        { label: 'Antigravity ShipIt updater cache (>100 MiB)', dir: path.join(HOME, 'Library', 'Caches', 'com.google.antigravity.ShipIt'), threshold: 100 * MB },
        { label: 'Codex app cache (>250 MiB)', dir: path.join(HOME, 'Library', 'Caches', 'com.openai.codex'), threshold: 250 * MB },
        { label: 'Codex CLI cache (>250 MiB)', dir: path.join(HOME, 'Library', 'Caches', 'Codex'), threshold: 250 * MB },
        { label: 'macOS Help cache (>50 MiB)', dir: path.join(HOME, 'Library', 'Caches', 'com.apple.helpd'), threshold: 50 * MB },
        { label: 'npm _cacache (>300 MiB)', dir: path.join(HOME, '.npm', '_cacache'), threshold: 300 * MB },
        { label: 'npm _npx cache (>300 MiB)', dir: path.join(HOME, '.npm', '_npx'), threshold: 300 * MB },
        { label: 'User Xcode DerivedData', dir: path.join(HOME, 'Library', 'Developer', 'Xcode', 'DerivedData'), threshold: 50 * MB },
        { label: 'User CoreSimulator Caches/Temp', dir: path.join(HOME, 'Library', 'Developer', 'CoreSimulator', 'Caches'), threshold: 50 * MB }
    ];

    for (const t of cacheTargets) {
        let bytes = 0;
        let count = 0;
        if (fs.existsSync(t.dir)) {
            const sz = getDirBytes(t.dir);
            if (sz >= t.threshold) {
                bytes = sz;
                count = 1;
                if (IS_PURGE) {
                    cleanDirContents(t.dir);
                    totalPurgedBytes += sz;
                }
            }
        }
        totalCandidateBytes += bytes;
        results.push({ label: t.label, count, bytes });
    }

    // Print category summary
    console.log('\n  📋 Safe Purge Targets:');
    for (const r of results) {
        const icon = r.bytes > 0 ? (IS_PURGE ? '🗑️ ' : '⚠️ ') : '✅';
        const suffix = r.bytes > 0 ? `${fmtBytes(r.bytes)} (${r.count} item${r.count === 1 ? '' : 's'})` : 'clean';
        console.log(`     ${icon} ${r.label}: ${suffix}`);
    }

    // Watchdog checks (never auto-deleted, alert-only)
    const warnings = [];
    const freeAfter = getDataVolumeFreeGiB();
    if (freeAfter !== null && freeAfter < CRIT_FREE_GIB) {
        warnings.push(`CRITICAL: Only ${freeAfter.toFixed(1)} GiB free on macOS Data volume (< ${CRIT_FREE_GIB} GiB)`);
    } else if (freeAfter !== null && freeAfter < WARN_FREE_GIB) {
        warnings.push(`LOW DISK: ${freeAfter.toFixed(1)} GiB free on macOS Data volume (< ${WARN_FREE_GIB} GiB)`);
    }

    if (fs.existsSync('/Applications/Xcode.app')) {
        warnings.push('Xcode.app reappeared in /Applications (watch for 40+ GB Simulator regrowth)');
    }
    const simAssetsBytes = getDirBytes('/System/Library/AssetsV2/com_apple_MobileAsset_iOSSimulatorRuntime');
    if (simAssetsBytes > 9.5 * GB) {
        warnings.push(`iOS Simulator MobileAssets grew to ${fmtBytes(simAssetsBytes)}`);
    }

    // DJ audio app bloat watchdogs (alert-only; never auto-deletes user backups or active scan caches)
    const pnBackupBytes = getDirBytes(path.join(HOME, 'Music', 'PN Backup'));
    if (pnBackupBytes > 5 * GB) {
        warnings.push(`Platinum Notes WAV backups at ${fmtBytes(pnBackupBytes)} (~/Music/PN Backup — prune or move to Baldur)`);
    }
    const sleeveAudioBytes = getDirBytes(path.join(HOME, 'Library', 'Application Support', 'Sleeve Audio', 'Disco Prep', 'Audio'));
    if (sleeveAudioBytes > 10 * GB) {
        warnings.push(`Sleeve Disco Prep Audio cache is ${fmtBytes(sleeveAudioBytes)} (auto-purges files >7d when closed)`);
    }
    const mixSleuthBytes = getDirBytes(path.join(HOME, 'Library', 'Containers', 'fm.mixsleuth.app', 'Data', 'Library', 'Caches', 'MixSleuth'));
    if (mixSleuthBytes > 25 * GB) {
        warnings.push(`MixSleuth feature cache grew to ${fmtBytes(mixSleuthBytes)}`);
    }

    const psOut = safeExec('/bin/ps', ['-axo', 'pcpu,comm']);
    for (const line of psOut.split('\n')) {
        const m = line.trim().match(/^(\d+(?:\.\d+)?)\s+(.+)$/);
        if (!m) continue;
        const cpu = parseFloat(m[1]);
        const comm = m[2];
        if (cpu >= 80 && /CleanMyMac5\.HealthMonitor|CoreSimulatorService/i.test(comm)) {
            warnings.push(`Runaway background CPU hog: ${path.basename(comm)} at ${cpu.toFixed(0)}% CPU`);
        }
    }

    const scheduleInstalled = fs.existsSync(LAUNCH_AGENT_PATH);
    console.log('\n  🛡️  Watchdogs:');
    console.log(`     • Daily LaunchAgent (11:00 AM): ${scheduleInstalled ? '✅ Active' : '⚪ Not installed (run npm run hygiene:schedule)'}`);
    if (warnings.length === 0) {
        console.log('     • System health watchdogs     : ✅ All clear');
    } else {
        for (const w of warnings) console.log(`     • ⚠️  ${w}`);
    }

    const summaryLine = IS_PURGE
        ? `Purged ${fmtBytes(totalPurgedBytes)} | Free: ${freeAfter !== null ? freeAfter.toFixed(1) + ' GiB' : 'n/a'} | Warnings: ${warnings.length}`
        : `Reclaimable: ${fmtBytes(totalCandidateBytes)} | Free: ${freeAfter !== null ? freeAfter.toFixed(1) + ' GiB' : 'n/a'} | Warnings: ${warnings.length}`;

    console.log('\n' + '='.repeat(70));
    console.log(`  ✨ ${summaryLine}`);
    console.log('='.repeat(70) + '\n');

    if (IS_PURGE) {
        appendLog([summaryLine, ...warnings]);
        if (SHOULD_NOTIFY) {
            if (warnings.length > 0) {
                notifyMac('DJ VFX Mac Hygiene Alert', `${warnings[0]} (${freeAfter?.toFixed(1) ?? '?'} GiB free)`);
            } else if (totalPurgedBytes >= 500 * MB) {
                notifyMac('DJ VFX Mac Hygiene', `Reclaimed ${fmtBytes(totalPurgedBytes)} — ${freeAfter?.toFixed(1) ?? '?'} GiB free.`);
            }
        }
    }
}

if (INSTALL_SCHEDULE) {
    installSchedule();
} else if (UNINSTALL_SCHEDULE) {
    uninstallSchedule();
} else {
    runAuditOrPurge();
}
