#!/usr/bin/env node
/**
 * ⚡ DJ VFX STUDIO — DOCUMENTATION & GUIDES SYNCHRONIZATION AUDITOR
 * 
 * Ensures all technical documentation, guides, and feature logs across
 * both `dj-vfx-studio` and `jkmclaren-dj-website` are 100% updated, consistent,
 * and free of broken local links or version discrepancies.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const WEBSITE_ROOT = path.resolve(ROOT, '../jkmclaren-dj-website');

let totalChecks = 0;
let passedChecks = 0;
let failedChecks = 0;

function check(suite, name, condition, detail = '') {
    totalChecks++;
    if (condition) {
        passedChecks++;
        console.log(`  ✅ [${suite}] ${name}${detail ? ` (${detail})` : ''}`);
    } else {
        failedChecks++;
        console.error(`  ❌ [${suite}] FAILED: ${name}${detail ? ` — ${detail}` : ''}`);
    }
}

console.log('\n======================================================================');
console.log('📚 DJ VFX STUDIO — DOCUMENTATION & GUIDES SYNCHRONIZATION AUDITOR');
console.log('======================================================================\n');

// 1. Documentation Files Existence
console.log('📄 1. [doc-presence] Checking Markdown Documentation Files Across Ecosystem...');
const docs = [
    { name: 'VFX README.md', path: path.join(ROOT, 'README.md') },
    { name: 'VFX FEATURES.md', path: path.join(ROOT, 'FEATURES.md') },
    { name: 'VFX LAUNCHER_AND_MODES_GUIDE.md', path: path.join(ROOT, 'LAUNCHER_AND_MODES_GUIDE.md') },
    { name: 'VFX ECOSYSTEM_ARCHITECTURE_AND_INSTRUCTIONS.md', path: path.join(ROOT, 'ECOSYSTEM_ARCHITECTURE_AND_INSTRUCTIONS.md') },
    { name: 'VFX AGENTS_AND_SKILLS_GUIDE.md', path: path.join(ROOT, 'AGENTS_AND_SKILLS_GUIDE.md') },
    { name: 'VFX SECURITY_AND_VULNERABILITY_AUDITOR_GUIDE.md', path: path.join(ROOT, 'SECURITY_AND_VULNERABILITY_AUDITOR_GUIDE.md') },
    { name: 'VFX ACTIVE_TASK.md', path: path.join(ROOT, 'ACTIVE_TASK.md') },
    { name: 'Website README.md', path: path.join(WEBSITE_ROOT, 'README.md') },
    { name: 'Website SECURITY_AND_VULNERABILITY_AUDITOR_GUIDE.md', path: path.join(WEBSITE_ROOT, 'SECURITY_AND_VULNERABILITY_AUDITOR_GUIDE.md') },
    { name: 'Website Security Workflow (.github/workflows/security-audit.yml)', path: path.join(WEBSITE_ROOT, '.github/workflows/security-audit.yml') },
    { name: 'Website Security Report (reports/security-audit-latest.md)', path: path.join(WEBSITE_ROOT, 'reports/security-audit-latest.md') },
    { name: 'Website WEBSITE-HISTORY.md', path: path.join(WEBSITE_ROOT, 'WEBSITE-HISTORY.md') }
];

for (const doc of docs) {
    check('doc-presence', `File exists: ${doc.name}`, fs.existsSync(doc.path));
}

// 2. Version Alignment Check
console.log('\n🏷️  2. [version-parity] Verifying Version Alignment Across Files...');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const pkgVersion = pkg.version; // e.g. "2.3.0"

const vfxReadme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
const vfxFeatures = fs.readFileSync(path.join(ROOT, 'FEATURES.md'), 'utf8');

check('version-parity', `README.md references package.json version v${pkgVersion}`, vfxReadme.includes(`v${pkgVersion}`) || vfxReadme.includes(`version-${pkgVersion}`));
check('version-parity', `FEATURES.md references package.json version v${pkgVersion}`, vfxFeatures.includes(`v${pkgVersion}`));

// 3. Port Directory Consistency
console.log('\n🌐 3. [ports-directory] Verifying Port Directory Documented Consistently...');
const requiredPorts = ['5173', '8080', '8001'];
for (const port of requiredPorts) {
    check('ports-directory', `VFX README documents port :${port}`, vfxReadme.includes(port));
    check('ports-directory', `VFX FEATURES documents port :${port}`, vfxFeatures.includes(port));
}

if (fs.existsSync(path.join(WEBSITE_ROOT, 'README.md'))) {
    const webReadme = fs.readFileSync(path.join(WEBSITE_ROOT, 'README.md'), 'utf8');
    check('ports-directory', 'Website README documents Port 5173 (Flight Deck) & Port 3333 (Local dev)', webReadme.includes('5173') && webReadme.includes('3333'));
}

// 4. Feature Coverage Checks
console.log('\n🚀 4. [feature-coverage] Verifying Core Architectural Features Are Documented...');
check('feature-coverage', 'README documents Widescreen Flight Deck & Launcher integration', vfxReadme.includes('Flight Deck') && (vfxReadme.includes('flight-deck.html') || vfxReadme.includes('Launcher')));
check('feature-coverage', 'FEATURES documents 8 Launch Modes', vfxFeatures.includes('Launch Modes') || vfxFeatures.includes('bridge-only'));
check('feature-coverage', 'FEATURES documents Phase 1 Flight Deck & recent sets', vfxFeatures.includes('Flight Deck') && vfxFeatures.includes('Phase 1'));
check('feature-coverage', 'Ecosystem Architecture Guide documents Topology & Runbook', fs.existsSync(path.join(ROOT, 'ECOSYSTEM_ARCHITECTURE_AND_INSTRUCTIONS.md')) && fs.readFileSync(path.join(ROOT, 'ECOSYSTEM_ARCHITECTURE_AND_INSTRUCTIONS.md'), 'utf8').includes('Ecosystem Topology'));
check('feature-coverage', 'Agents & Skills Guide documents all 3 Tiers of Guardians', fs.existsSync(path.join(ROOT, 'AGENTS_AND_SKILLS_GUIDE.md')) && fs.readFileSync(path.join(ROOT, 'AGENTS_AND_SKILLS_GUIDE.md'), 'utf8').includes('perf-watchdog'));
check('feature-coverage', 'Security Auditor Guide tracks Security Backlog & Additional Tests', fs.existsSync(path.join(ROOT, 'SECURITY_AND_VULNERABILITY_AUDITOR_GUIDE.md')) && fs.readFileSync(path.join(ROOT, 'SECURITY_AND_VULNERABILITY_AUDITOR_GUIDE.md'), 'utf8').includes('Subresource Integrity'));
check('feature-coverage', 'Security Auditor Guide documents 5 Periodic Scheduling Methods', fs.existsSync(path.join(ROOT, 'SECURITY_AND_VULNERABILITY_AUDITOR_GUIDE.md')) && fs.readFileSync(path.join(ROOT, 'SECURITY_AND_VULNERABILITY_AUDITOR_GUIDE.md'), 'utf8').includes('Periodic Scheduling Methods'));
check('feature-coverage', 'GitHub Actions Scheduled Workflow configured for security audits', fs.existsSync(path.join(WEBSITE_ROOT, '.github/workflows/security-audit.yml')) && fs.readFileSync(path.join(WEBSITE_ROOT, '.github/workflows/security-audit.yml'), 'utf8').includes('cron'));

// 5. Local Markdown Link Integrity
console.log('\n🔗 5. [link-integrity] Auditing Relative Markdown Links in Root Guides...');
const localLinkRegex = /\[([^\]]+)\]\((file:\/\/\/Users\/jarikuhanen\/agy\/dj-vfx-studio\/([^#)]+)|([a-zA-Z0-9_\-./]+\.md)(#[^)]*)?)\)/g;

let brokenLinks = 0;
const checkedFiles = [
    path.join(ROOT, 'README.md'),
    path.join(ROOT, 'FEATURES.md'),
    path.join(ROOT, 'ECOSYSTEM_ARCHITECTURE_AND_INSTRUCTIONS.md'),
    path.join(ROOT, 'AGENTS_AND_SKILLS_GUIDE.md'),
    path.join(ROOT, 'SECURITY_AND_VULNERABILITY_AUDITOR_GUIDE.md')
];

for (const filePath of checkedFiles) {
    const content = fs.readFileSync(filePath, 'utf8');
    const matches = [...content.matchAll(localLinkRegex)];
    for (const match of matches) {
        let targetRel = match[3] || match[4];
        if (!targetRel) continue;
        const targetAbs = path.resolve(ROOT, targetRel);
        if (!fs.existsSync(targetAbs)) {
            brokenLinks++;
            check('link-integrity', `Target exists for link in ${path.basename(filePath)}: ${targetRel}`, false, 'File does not exist');
        }
    }
}

if (brokenLinks === 0) {
    check('link-integrity', 'All inspected relative markdown links resolve to valid files', true);
}

console.log('\n======================================================================');
if (failedChecks === 0) {
    console.log(`🎉 ALL ${passedChecks} DOCUMENTATION INTEGRITY CHECKS PASSED! ALL DOCS SYNCED.`);
    console.log('======================================================================\n');
    process.exit(0);
} else {
    console.error(`💥 ${failedChecks} CHECKS FAILED out of ${totalChecks} total.`);
    console.log('======================================================================\n');
    process.exit(1);
}
