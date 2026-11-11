#!/usr/bin/env node
/**
 * ⚡ DJ VFX STUDIO — GIT CHECK-IN & REPO SYNC UTILITY
 * 
 * Safely stages, commits with semantic commit message, and optionally pushes
 * to GitHub across both `dj-vfx-studio` and `jkmclaren-dj-website`.
 * 
 * Usage:
 *   node scripts/git-checkin.mjs "feat(launcher): add flight deck tab & native parity check"
 *   node scripts/git-checkin.mjs --push "feat(launcher): ..."
 */

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const WEBSITE_ROOT = path.resolve(ROOT, '../jkmclaren-dj-website');

const args = process.argv.slice(2);
const shouldPush = args.includes('--push');
const commitMsg = args.find(a => !a.startsWith('--')) || `chore: automated ecosystem sync [${new Date().toISOString().replace('T', ' ').substring(0, 19)}]`;

const repos = [
    { name: 'dj-vfx-studio', path: ROOT },
    { name: 'jkmclaren-dj-website', path: WEBSITE_ROOT }
];

console.log('\n======================================================================');
console.log('🐙 EXECUTING ECOSYSTEM GIT CHECK-IN');
console.log(`💬 Commit Message: "${commitMsg}"`);
console.log(`🚀 Push to Remote: ${shouldPush ? 'YES' : 'NO (Commit locally only)'}`);
console.log('======================================================================\n');

for (const repo of repos) {
    console.log(`📦 Checking [${repo.name}]...`);
    if (!fs.existsSync(repo.path) || !fs.existsSync(path.join(repo.path, '.git'))) {
        console.warn(`  ⚠️  Skipping non-git directory: ${repo.path}`);
        continue;
    }

    try {
        const status = execSync('git status --porcelain', { cwd: repo.path }).toString().trim();
        if (!status) {
            console.log(`  ✅ Clean: Nothing to commit in ${repo.name}`);
        } else {
            console.log(`  ➕ Staging modified & new files...`);
            execSync('git add -A', { cwd: repo.path, stdio: 'inherit' });
            
            console.log(`  💾 Committing: "${commitMsg}"...`);
            execSync(`git commit -m "${commitMsg.replace(/"/g, '\\"')}"`, { cwd: repo.path, stdio: 'inherit' });
            console.log(`  ✅ Committed successfully in ${repo.name}!`);
        }

        if (shouldPush) {
            const branch = execSync('git rev-parse --abbrev-ref HEAD', { cwd: repo.path }).toString().trim();
            console.log(`  🔄 Synchronizing with remote (git pull --rebase origin ${branch})...`);
            try {
                execSync(`git pull --rebase origin ${branch}`, { cwd: repo.path, stdio: 'inherit' });
            } catch (pullErr) {
                console.warn(`  ⚠️ Pull rebase warning:`, pullErr.message);
            }
            console.log(`  🚀 Pushing to origin/${branch}...`);
            execSync(`git push origin ${branch}`, { cwd: repo.path, stdio: 'inherit' });
            console.log(`  ✅ Pushed to origin/${branch} successfully!`);
        }
    } catch (err) {
        console.error(`  ❌ Error processing ${repo.name}:`, err.message);
    }
    console.log('');
}

console.log('======================================================================');
console.log('🎉 GIT CHECK-IN FINISHED.');
console.log('======================================================================\n');
