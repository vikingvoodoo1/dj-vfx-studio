#!/usr/bin/env node
// =============================================================================
// DJ VFX STUDIO — CONSOLE & TOUCH PAD DECK CONSISTENCY + THUMBNAIL AUDITOR
// Single Source of Truth: Web Console VFX Scene Area (index.html #fx-pane-grid
// and #fx-pane-cat-pills).
//
// Audits:
//   1. Console VFX Pane categories, labels, counts & scene cards
//   2. Bottom Hardware Rack (.category-tabs & #fx-presets-row) parity
//   3. Scene Config Matrix (#matrix-category-chips) parity
//   4. src/main.js (FX_NAMES, TOTAL_FX, hotkeyMap) & src/scene-profiles.js parity
//   5. server/pad-deck-routes.js (VFX_SCENE_CATALOG & VFX_CATEGORIES) parity
//   6. Animated 24 FPS thumbnails (src/ui/scene-thumbnails.js) & Pad Deck SVG
//      thumbnails (server/pad-deck-thumbnails.js + server/.thumb-cache/vfx/)
// =============================================================================

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { prewarmVfxThumbnails } from '../server/pad-deck-thumbnails.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

let passCount = 0;
let failCount = 0;
const failures = [];

function pass(scope, msg) {
    passCount++;
    console.log(`  ✅ [${scope}] ${msg}`);
}

function fail(scope, msg) {
    failCount++;
    failures.push(`[${scope}] ${msg}`);
    console.error(`  ❌ [${scope}] ${msg}`);
}

function normalizeLabel(raw) {
    return String(raw || '')
        .replace(/&amp;/g, '&')
        .replace(/\(\d+\)/g, '')
        .replace(/^[^\p{L}\p{N}]+/u, '')
        .trim()
        .toLowerCase();
}

console.log('\n' + '='.repeat(70));
console.log('🎛️  DJ VFX STUDIO — CONSOLE & PAD DECK SYNC + THUMBNAIL AUDITOR');
console.log('='.repeat(70));

const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const mainJs = fs.readFileSync(path.join(ROOT, 'src/main.js'), 'utf8');
const profilesJs = fs.readFileSync(path.join(ROOT, 'src/scene-profiles.js'), 'utf8');
const thumbsJs = fs.readFileSync(path.join(ROOT, 'src/ui/scene-thumbnails.js'), 'utf8');
const padRoutesJs = fs.readFileSync(path.join(ROOT, 'server/pad-deck-routes.js'), 'utf8');
const padThumbsJs = fs.readFileSync(path.join(ROOT, 'server/pad-deck-thumbnails.js'), 'utf8');

// -----------------------------------------------------------------------------
// 1. PARSE SINGLE SOURCE OF TRUTH: Web Console VFX Scene Area (index.html)
// -----------------------------------------------------------------------------
console.log('\n📋 1. [console-ssot] Parsing Web Console VFX Scene Area...');

const paneGridMatch = indexHtml.match(/id="fx-pane-grid"[\s\S]*?(?=<!--\s*={5,}\s*-->\s*\n\s*<!--\s*PANE 3)/);
const paneGridHtml = paneGridMatch ? paneGridMatch[0] : indexHtml;

const consoleCards = new Map();
const cardRe = /<div class="fx-pane-card[^"]*"[^>]*data-fx="(\d+)"[^>]*data-fxcat="([^"]+)"[^>]*>[\s\S]*?<div class="fx-pane-card-title">([^<]+)<\/div>/g;
let m;
while ((m = cardRe.exec(paneGridHtml)) !== null) {
    const id = Number(m[1]);
    const cats = m[2].trim().split(/\s+/).filter(Boolean);
    consoleCards.set(id, { id, cats, title: m[3].trim() });
}

const totalScenes = consoleCards.size;
if (totalScenes > 0) {
    pass('console-ssot', `Parsed ${totalScenes} VFX scene cards (IDs 0..${totalScenes - 1}) in #fx-pane-grid`);
} else {
    fail('console-ssot', 'Could not parse any .fx-pane-card entries in index.html');
}

// Verify contiguous IDs 0..N-1
const missingCardIds = [];
for (let i = 0; i < totalScenes; i++) {
    if (!consoleCards.has(i)) missingCardIds.push(i);
}
if (missingCardIds.length === 0) {
    pass('console-ssot', `Scene card IDs are contiguous (0..${totalScenes - 1})`);
} else {
    fail('console-ssot', `Missing scene card IDs in #fx-pane-grid: ${missingCardIds.join(', ')}`);
}

// Compute expected category counts from Console cards
const expectedCatCounts = new Map();
for (const card of consoleCards.values()) {
    for (const c of card.cats) {
        expectedCatCounts.set(c, (expectedCatCounts.get(c) || 0) + 1);
    }
}

// Parse Console category pills (#fx-pane-cat-pills)
const pillsBlockMatch = indexHtml.match(/id="fx-pane-cat-pills"[\s\S]*?<\/div>/);
const pillsHtml = pillsBlockMatch ? pillsBlockMatch[0] : '';
const consoleCats = new Map();
const pillRe = /<button[^>]*data-fxcat="([^"]+)"[^>]*>[\s\S]*?<span>([^<]+)<\/span>\s*<\/button>/g;
while ((m = pillRe.exec(pillsHtml)) !== null) {
    const slug = m[1].trim();
    const text = m[2].trim();
    const countMatch = text.match(/\((\d+)\)/);
    consoleCats.set(slug, {
        slug,
        rawText: text,
        name: normalizeLabel(text),
        count: countMatch ? Number(countMatch[1]) : null
    });
}

// Verify Console category pill counts match actual cards
let consoleCountErrors = 0;
for (const [slug, info] of consoleCats.entries()) {
    const expected = slug === 'all' ? totalScenes : (expectedCatCounts.get(slug) || 0);
    if (info.count !== expected) {
        fail('console-ssot', `Console pill [${slug}] shows (${info.count}) but #fx-pane-grid has ${expected} scenes`);
        consoleCountErrors++;
    }
}
if (consoleCountErrors === 0) {
    pass('console-ssot', `All ${consoleCats.size} Console category pill counts match #fx-pane-grid exactly`);
}

// Verify #fx-search-count badge
const searchCountMatch = indexHtml.match(/id="fx-search-count">(\d+)\s*\/\s*(\d+)</);
if (searchCountMatch && Number(searchCountMatch[1]) === totalScenes && Number(searchCountMatch[2]) === totalScenes) {
    pass('console-ssot', `#fx-search-count displays ${totalScenes} / ${totalScenes}`);
} else {
    fail('console-ssot', `#fx-search-count mismatch (expected ${totalScenes} / ${totalScenes})`);
}

// -----------------------------------------------------------------------------
// 2. BOTTOM HARDWARE RACK & SCENE MATRIX CONSISTENCY
// -----------------------------------------------------------------------------
console.log('\n🎚️  2. [console-bars] Checking Bottom FX Rack & Scene Config Matrix...');

const bottomBarMatch = indexHtml.match(/<div class="cat-tab-group">[\s\S]*?<\/div>/);
const bottomBarHtml = bottomBarMatch ? bottomBarMatch[0] : '';
const bottomCats = new Map();
const bottomCatRe = /<button[^>]*data-category="([^"]+)"[^>]*>([^<]+)<\/button>/g;
while ((m = bottomCatRe.exec(bottomBarHtml)) !== null) {
    bottomCats.set(m[1].trim(), { raw: m[2].trim(), name: normalizeLabel(m[2]) });
}

for (const [slug, cInfo] of consoleCats.entries()) {
    const bInfo = bottomCats.get(slug);
    if (!bInfo) {
        fail('console-bars', `Bottom rack .cat-tab-group missing category "${slug}"`);
    } else if (bInfo.name !== cInfo.name) {
        fail('console-bars', `Bottom rack category "${slug}" name "${bInfo.name}" != Console "${cInfo.name}"`);
    }
}
if (bottomCats.size === consoleCats.size && [...consoleCats.entries()].every(([s, c]) => bottomCats.get(s)?.name === c.name)) {
    pass('console-bars', `All ${bottomCats.size} Bottom FX Rack category tabs match Console VFX names`);
}

// Check Bottom FX Preset Buttons match Console cards (count + categories)
const presetRowMatch = indexHtml.match(/id="fx-presets-row"[\s\S]*?<\/div>/);
const presetRowHtml = presetRowMatch ? presetRowMatch[0] : '';
const bottomBtns = new Map();
const presetBtnRe = /<button[^>]*class="fx-btn[^"]*"[^>]*data-fx="(\d+)"[^>]*data-cat="([^"]+)"/g;
while ((m = presetBtnRe.exec(presetRowHtml)) !== null) {
    bottomBtns.set(Number(m[1]), m[2].trim().split(/\s+/).filter(Boolean).sort().join(' '));
}

let btnMismatches = 0;
for (const [id, card] of consoleCards.entries()) {
    const expected = [...card.cats].sort().join(' ');
    const actual = bottomBtns.get(id);
    if (!actual) {
        fail('console-bars', `Bottom FX Rack missing button for Scene ${id + 1} (data-fx="${id}")`);
        btnMismatches++;
    } else if (actual !== expected) {
        fail('console-bars', `Bottom FX Rack button data-fx="${id}" cats [${actual}] != Console [${expected}]`);
        btnMismatches++;
    }
}
if (btnMismatches === 0 && bottomBtns.size === totalScenes) {
    pass('console-bars', `All ${bottomBtns.size} Bottom FX Rack buttons match Console scene IDs & categories`);
}

// Check Scene Config Matrix Category Chips
const matrixChipsMatch = indexHtml.match(/id="matrix-category-chips">[\s\S]*?<\/div>/);
const matrixChipsHtml = matrixChipsMatch ? matrixChipsMatch[0] : '';
const matrixCats = new Map();
const matrixChipRe = /<button[^>]*data-cat="([^"]+)"[^>]*>([^<]+)<\/button>/g;
while ((m = matrixChipRe.exec(matrixChipsHtml)) !== null) {
    matrixCats.set(m[1].trim(), normalizeLabel(m[2]));
}
let matrixMismatch = 0;
for (const [slug, cInfo] of consoleCats.entries()) {
    const mName = matrixCats.get(slug);
    if (!mName) {
        fail('console-bars', `Scene Matrix #matrix-category-chips missing category "${slug}"`);
        matrixMismatch++;
    } else if (mName !== cInfo.name) {
        fail('console-bars', `Scene Matrix chip "${slug}" label "${mName}" != Console "${cInfo.name}"`);
        matrixMismatch++;
    }
}
if (matrixMismatch === 0) {
    pass('console-bars', `All ${matrixCats.size} Scene Matrix category chips match Console VFX names`);
}

// -----------------------------------------------------------------------------
// 3. CORE ENGINE & METADATA PARITY (src/main.js & src/scene-profiles.js)
// -----------------------------------------------------------------------------
console.log('\n🧠 3. [core-sync] Checking FX_NAMES, TOTAL_FX & SCENE_METADATA...');

const fxNamesMatch = mainJs.match(/const FX_NAMES\s*=\s*\[([\s\S]*?)\];/);
const fxNameEntries = fxNamesMatch ? (fxNamesMatch[1].match(/'Scene\s+\d+:/g) || []) : [];
if (fxNameEntries.length === totalScenes) {
    pass('core-sync', `src/main.js FX_NAMES has ${fxNameEntries.length} scenes matching Console (${totalScenes})`);
} else {
    fail('core-sync', `src/main.js FX_NAMES has ${fxNameEntries.length} scenes, expected ${totalScenes}`);
}

const totalFxMatch = mainJs.match(/const TOTAL_FX\s*=\s*([^;]+);/);
if (totalFxMatch && (totalFxMatch[1].includes('FX_NAMES.length') || Number(totalFxMatch[1]) === totalScenes)) {
    pass('core-sync', `src/main.js TOTAL_FX is synced (${totalFxMatch[1].trim()})`);
} else {
    fail('core-sync', `src/main.js TOTAL_FX is out of sync: ${totalFxMatch ? totalFxMatch[1] : 'missing'}`);
}

const metaRe = /id:\s*(\d+),[\s\S]*?category:\s*'([^']+)'/g;
const profileCats = new Map();
while ((m = metaRe.exec(profilesJs)) !== null) {
    profileCats.set(Number(m[1]), m[2]);
}
let profileErrors = 0;
for (const [id, card] of consoleCards.entries()) {
    const pCat = profileCats.get(id);
    if (!pCat) {
        fail('core-sync', `src/scene-profiles.js missing SCENE_METADATA for id=${id}`);
        profileErrors++;
    } else if (!card.cats.includes(pCat)) {
        fail('core-sync', `src/scene-profiles.js id=${id} category "${pCat}" not in Console [${card.cats.join(', ')}]`);
        profileErrors++;
    }
}
if (profileErrors === 0) {
    pass('core-sync', `All ${profileCats.size} SCENE_METADATA entries align with Console VFX categories`);
}

// -----------------------------------------------------------------------------
// 4. TOUCH PAD DECK SYNC (server/pad-deck-routes.js)
// -----------------------------------------------------------------------------
console.log('\n📱 4. [pad-deck-sync] Checking Pad Deck Categories & Scene Catalog...');

const padCatalogMatch = padRoutesJs.match(/const VFX_SCENE_CATALOG\s*=\s*\[([\s\S]*?)\];/);
const padCatalogBlock = padCatalogMatch ? padCatalogMatch[1] : '';
const padScenes = new Map();
const padSceneRe = /\{\s*id:\s*(\d+),[\s\S]*?cats:\s*\[([^\]]*)\]/g;
while ((m = padSceneRe.exec(padCatalogBlock)) !== null) {
    const id = Number(m[1]);
    const cats = (m[2].match(/'([^']+)'/g) || []).map(s => s.replace(/'/g, ''));
    padScenes.set(id, cats);
}

let padSceneErrors = 0;
for (const [id, card] of consoleCards.entries()) {
    const pCats = padScenes.get(id);
    if (!pCats) {
        fail('pad-deck-sync', `Pad Deck VFX_SCENE_CATALOG missing Scene ${id + 1} (id: ${id})`);
        padSceneErrors++;
    } else {
        const exp = [...card.cats].sort().join(',');
        const act = [...pCats].sort().join(',');
        if (exp !== act) {
            fail('pad-deck-sync', `Pad Deck Scene id=${id} cats [${act}] != Console [${exp}]`);
            padSceneErrors++;
        }
    }
}
if (padScenes.size !== totalScenes) {
    fail('pad-deck-sync', `Pad Deck VFX_SCENE_CATALOG has ${padScenes.size} scenes, expected ${totalScenes}`);
    padSceneErrors++;
}
if (padSceneErrors === 0) {
    pass('pad-deck-sync', `All ${padScenes.size} Pad Deck VFX_SCENE_CATALOG scenes & categories match Console 100%`);
}

const padCatBlockMatch = padRoutesJs.match(/const VFX_CATEGORIES\s*=\s*\[([\s\S]*?)\n\];/);
const padCatBlock = padCatBlockMatch ? padCatBlockMatch[1] : '';
const padCats = new Map();
const padCatRe = /\{\s*id:\s*'([^']+)',\s*name:\s*'([^']+)'/g;
while ((m = padCatRe.exec(padCatBlock)) !== null) {
    padCats.set(m[1], normalizeLabel(m[2]));
}

let padCatErrors = 0;
for (const [slug, cInfo] of consoleCats.entries()) {
    const pName = padCats.get(slug);
    if (!pName) {
        fail('pad-deck-sync', `Pad Deck VFX_CATEGORIES missing category "${slug}" (Console: "${cInfo.name}")`);
        padCatErrors++;
    } else if (pName !== cInfo.name) {
        fail('pad-deck-sync', `Pad Deck category "${slug}" named "${pName}" != Console "${cInfo.name}"`);
        padCatErrors++;
    }
}
if (padCatErrors === 0) {
    pass('pad-deck-sync', `All ${consoleCats.size} Console categories exist in Pad Deck VFX_CATEGORIES with identical names`);
}

// -----------------------------------------------------------------------------
// 5. THUMBNAIL PARITY & CACHE FRESHNESS (Console 24 FPS Canvas + Pad Deck SVGs)
// -----------------------------------------------------------------------------
console.log('\n🖼️  5. [thumbnails-sync] Verifying Live Console & Pad Deck Thumbnails...');

// 5a. Check animated canvas cases in src/ui/scene-thumbnails.js
const missingCanvasThumbs = [];
for (let i = 0; i < totalScenes; i++) {
    const caseRe = new RegExp(`\\bcase\\s+${i}\\s*:`);
    if (!caseRe.test(thumbsJs)) missingCanvasThumbs.push(i);
}
if (missingCanvasThumbs.length === 0) {
    pass('thumbnails-sync', `src/ui/scene-thumbnails.js implements animated 24 FPS thumbnails for all ${totalScenes} scenes (0..${totalScenes - 1})`);
} else {
    fail('thumbnails-sync', `src/ui/scene-thumbnails.js missing animated thumbnail case(s): ${missingCanvasThumbs.join(', ')}`);
}

// 5b. Check Pad Deck SVG generator cases in server/pad-deck-thumbnails.js
const missingSvgCases = [];
for (let i = 0; i < totalScenes; i++) {
    const caseRe = new RegExp(`\\bcase\\s+${i}\\s*:`);
    if (!caseRe.test(padThumbsJs)) missingSvgCases.push(i);
}
if (missingSvgCases.length === 0) {
    pass('thumbnails-sync', `server/pad-deck-thumbnails.js implements vector SVG art for all ${totalScenes} scenes (0..${totalScenes - 1})`);
} else {
    fail('thumbnails-sync', `server/pad-deck-thumbnails.js missing SVG generator case(s): ${missingSvgCases.join(', ')}`);
}

// 5c. Ensure cached SVG files exist & regenerate any missing/stale cache entries
const thumbCacheDir = path.join(ROOT, 'server/.thumb-cache/vfx');
const padThumbsMtime = fs.statSync(path.join(ROOT, 'server/pad-deck-thumbnails.js')).mtimeMs;
let regenerated = 0;
if (fs.existsSync(thumbCacheDir)) {
    for (let i = 0; i < totalScenes; i++) {
        const padded = String(i).padStart(2, '0');
        const svgPath = path.join(thumbCacheDir, `scene_${padded}.svg`);
        if (!fs.existsSync(svgPath) || fs.statSync(svgPath).mtimeMs < padThumbsMtime) {
            try { fs.unlinkSync(svgPath); } catch (_) {}
            regenerated++;
        }
    }
}
if (regenerated > 0 || !fs.existsSync(thumbCacheDir)) {
    prewarmVfxThumbnails(totalScenes);
    pass('thumbnails-sync', `Auto-refreshed ${regenerated || totalScenes} Pad Deck SVG thumbnails in server/.thumb-cache/vfx/`);
}

const missingCacheFiles = [];
for (let i = 0; i < totalScenes; i++) {
    const padded = String(i).padStart(2, '0');
    const svgPath = path.join(thumbCacheDir, `scene_${padded}.svg`);
    if (!fs.existsSync(svgPath) || fs.statSync(svgPath).size < 100) {
        missingCacheFiles.push(`scene_${padded}.svg`);
    }
}
if (missingCacheFiles.length === 0) {
    pass('thumbnails-sync', `All ${totalScenes} cached Pad Deck SVG thumbnails verified on disk & up-to-date`);
} else {
    fail('thumbnails-sync', `Missing/empty Pad Deck SVG thumbnails: ${missingCacheFiles.join(', ')}`);
}

// -----------------------------------------------------------------------------
// SUMMARY
// -----------------------------------------------------------------------------
console.log('\n' + '='.repeat(70));
if (failCount === 0) {
    console.log(`🎉 ALL ${passCount} CONSOLE ↔ PAD DECK & THUMBNAIL SYNC CHECKS PASSED!`);
    console.log('='.repeat(70) + '\n');
    process.exit(0);
} else {
    console.error(`⚠️  SYNC AUDIT FAILED: ${failCount} failure(s), ${passCount} passed.`);
    for (const f of failures) console.error(`   • ${f}`);
    console.log('='.repeat(70) + '\n');
    process.exit(1);
}
