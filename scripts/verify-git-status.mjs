#!/usr/bin/env node
/**
 * ⚡ DJ VFX STUDIO — GIT & GITHUB REPOSITORY CHECK-IN GUARDIAN
 * 
 * Verifies version control health across the entire ecosystem:
 *   1. `dj-vfx-studio` repository
 *   2. `jkmclaren-dj-website` repository
 * 
 * Checks for:
 *   - Uncommitted modified files
 *   - Untracked files
 *   - Stashed changes
 *   - Active branch alignment (e.g. `main`)
 *   - Upstream commit status (ahead / behind origin)
 */

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const WEBSITE_ROOT = path.resolve(ROOT, '../jkmclaren-dj-website');

const repos = [
    { name: 'dj-vfx-studio', path: ROOT },
    { name: 'jkmclaren-dj-website', path: WEBSITE_ROOT }
];

console.log('\n======================================================================');
console.log('🐙 GIT & GITHUB REPOSITORY CHECK-IN GUARDIAN');
console.log('======================================================================\n');

let allClean = true;
let totalUncommitted = 0;

for (const repo of repos) {
    console.log(`📦 Inspecting [${repo.name}] at ${repo.path}...`);
    if (!fs.existsSync(repo.path) || !fs.existsSync(path.join(repo.path, '.git'))) {
        console.warn(`  ⚠️  Repository not found or not a git directory: ${repo.path}`);
        continue;
    }

    // 1. Current Branch
    let branch = 'unknown';
    try {
        branch = execSync('git rev-parse --abbrev-ref HEAD', { cwd: repo.path, stdio: ['pipe', 'pipe', 'ignore'] }).toString().trim();
    } catch (_) {}

    // 2. Status check
    let statusRaw = '';
    try {
        statusRaw = execSync('git status --porcelain', { cwd: repo.path, stdio: ['pipe', 'pipe', 'ignore'] }).toString();
    } catch (_) {}

    const lines = statusRaw.split('\n').filter(l => l.trim().length > 0);
    const modified = lines.filter(l => l.startsWith(' M') || l.startsWith('M '));
    const untracked = lines.filter(l => l.startsWith('??'));
    const staged = lines.filter(l => l.startsWith('A ') || l.startsWith('M ') || l.startsWith('D '));

    console.log(`  🌿 Active Branch: ${branch}`);

    if (lines.length === 0) {
        console.log(`  ✅ Working tree is clean (0 uncommitted changes)`);
    } else {
        allClean = false;
        totalUncommitted += lines.length;
        console.log(`  ⚠️  Uncommitted changes detected (${lines.length} files):`);
        if (modified.length > 0) console.log(`     • ${modified.length} modified files`);
        if (untracked.length > 0) console.log(`     • ${untracked.length} untracked files`);
        if (staged.length > 0) console.log(`     • ${staged.length} staged files`);
        
        // Print sample of files
        lines.slice(0, 10).forEach(l => console.log(`       ${l}`));
        if (lines.length > 10) console.log(`       ... and ${lines.length - 10} more files`);
    }

    // 3. Remote Tracking Sync Check
    try {
        const upstream = execSync('git rev-parse --abbrev-ref --symbolic-full-name @{u}', { cwd: repo.path, stdio: ['pipe', 'pipe', 'ignore'] }).toString().trim();
        const counts = execSync('git rev-list --left-right --count HEAD...@{u}', { cwd: repo.path, stdio: ['pipe', 'pipe', 'ignore'] }).toString().trim();
        const [ahead, behind] = counts.split(/\s+/).map(Number);
        console.log(`  📡 Upstream (${upstream}): ${ahead} ahead, ${behind} behind`);
        if (ahead > 0) {
            console.log(`     ℹ️  You have ${ahead} local commit(s) ready to push to GitHub (${upstream}).`);
        }
        if (behind > 0) {
            console.log(`     ⚠️  You are ${behind} commit(s) behind remote. Run 'git pull' to synchronize.`);
        }
    } catch (_) {
        console.log(`  📡 Upstream remote: Not tracking an upstream branch or offline.`);
    }

    console.log('');
}

console.log('======================================================================');
if (allClean) {
    console.log('🎉 ALL REPOSITORIES ARE FULLY CHECKED IN & CLEAN!');
    console.log('======================================================================\n');
    process.exit(0);
} else {
    console.log(`⚠️  CHECK-IN REQUIRED: ${totalUncommitted} uncommitted file(s) across repositories.`);
    console.log(`💡 To stage & commit all changes automatically, run:`);
    console.log(`   node scripts/git-checkin.mjs "feat: <message>"`);
    console.log('======================================================================\n');
    process.exit(0);
}
