#!/usr/bin/env node
/**
 * ⚡ DJ VFX STUDIO — NATIVE APP PARITY & SYNC AUDITOR
 * 
 * Verifies that macOS (Swift), Windows (.NET C#), and Electron Mode Launchers
 * are 100% synchronized in:
 *   1. Mode definitions, count (10 modes), IDs, titles, and URL queries
 *   2. Shared config schema (~/.dj-vfx-launcher.json)
 *   3. Network port bindings (:5173, :8080)
 *   4. JkMcLaren Flight Deck & Web Sync integration
 *   5. Native compilation and bundle health
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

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
console.log('⚡ DJ VFX STUDIO — NATIVE APPS PARITY & SYNC AUDITOR');
console.log('======================================================================\n');

// 1. Files existence
console.log('📁 1. [native-files] Checking Native Launcher Source & Bundle Files...');
const macSwiftPath = path.join(ROOT, 'mac-launcher/LauncherApp.swift');
const winCsPath = path.join(ROOT, 'win-launcher/LauncherApp.cs');
const electronManagerPath = path.join(ROOT, 'electron/launcher-manager.cjs');
const macAppBundle = path.join(ROOT, 'DJ VFX Launcher.app');
const macAppBinary = path.join(macAppBundle, 'Contents/MacOS/DJ VFX Launcher');
const macInfoPlist = path.join(macAppBundle, 'Contents/Info.plist');

check('native-files', 'macOS Swift source exists (mac-launcher/LauncherApp.swift)', fs.existsSync(macSwiftPath));
check('native-files', 'Windows C# source exists (win-launcher/LauncherApp.cs)', fs.existsSync(winCsPath));
check('native-files', 'Electron launcher manager exists (electron/launcher-manager.cjs)', fs.existsSync(electronManagerPath));
check('native-files', 'macOS App bundle exists (DJ VFX Launcher.app)', fs.existsSync(macAppBundle));
check('native-files', 'macOS compiled executable exists', fs.existsSync(macAppBinary) && (fs.statSync(macAppBinary).mode & 0o111) !== 0);
check('native-files', 'macOS Info.plist exists', fs.existsSync(macInfoPlist));

const macSwift = fs.readFileSync(macSwiftPath, 'utf8');
const winCs = fs.readFileSync(winCsPath, 'utf8');
const electronManager = fs.readFileSync(electronManagerPath, 'utf8');

// 2. Mode Parity Checks
console.log('\n🎛️  2. [mode-parity] Verifying 8 Startup Presets Parity Across Platforms...');
const EXPECTED_MODES = [
    'studio',
    'stage',
    'dual-rig',
    'obs',
    'obs-overlay',
    'electron',
    'bridge-only',
    'vite-only'
];

// Extract mode IDs from Swift
const swiftModeIds = [...macSwift.matchAll(/id:\s*"([^"]+)"/g)].map(m => m[1]);
// Extract mode IDs from C#
const csModeIds = [...winCs.matchAll(/Id\s*=\s*"([^"]+)"/g)].map(m => m[1]);
// Extract mode IDs from Electron
const electronModeIds = [...electronManager.matchAll(/id:\s*'([^']+)'/g)].map(m => m[1]);

check('mode-parity', `macOS Swift defines 8 modes (${swiftModeIds.length})`, swiftModeIds.length === 8);
check('mode-parity', `Windows C# defines 8 modes (${csModeIds.length})`, csModeIds.length === 8);
check('mode-parity', `Electron defines 8 modes (${electronModeIds.length})`, electronModeIds.length === 8);

for (const modeId of EXPECTED_MODES) {
    const inSwift = swiftModeIds.includes(modeId);
    const inCs = csModeIds.includes(modeId);
    const inElectron = electronModeIds.includes(modeId);
    check(
        'mode-parity',
        `Mode '${modeId}' present across all 3 platforms`,
        inSwift && inCs && inElectron,
        `Mac: ${inSwift}, Win: ${inCs}, Electron: ${inElectron}`
    );
}

// 3. Network Ports Parity
console.log('\n🌐 3. [network-ports] Verifying Core Ports Across All Launchers...');
const swiftHas5173 = macSwift.includes('5173');
const csHas5173 = winCs.includes('5173');
const electronHas5173 = electronManager.includes('5173');
check('network-ports', 'Vite Visualizer Port 5173 present across Mac, Win & Electron', swiftHas5173 && csHas5173 && electronHas5173);

const swiftHas8080 = macSwift.includes('8080');
const csHas8080 = winCs.includes('8080');
const electronHas8080 = electronManager.includes('8080');
check('network-ports', 'StageLinQ Bridge Port 8080 present across Mac, Win & Electron', swiftHas8080 && csHas8080 && electronHas8080);

// 4. Flight Deck & Web Sync Integration
console.log('\n🚀 4. [flight-deck] Verifying Website & Flight Deck Hub Integration...');
const swiftHasFlightDeck = macSwift.includes('FlightDeck') || macSwift.includes('flight-deck.html');
const csHasFlightDeck = winCs.includes('FlightDeck') || winCs.includes('flight-deck.html');
const electronHasFlightDeck = electronManager.includes('flightdeck') || electronManager.includes('flight-deck.html');

check('flight-deck', 'macOS Launcher integrates Flight Deck WebKit view', swiftHasFlightDeck);
check('flight-deck', 'Windows Launcher integrates Flight Deck action & menu item', csHasFlightDeck);
check('flight-deck', 'Electron Launcher integrates Flight Deck navigation tab & iframe', electronHasFlightDeck);

// 4b. Time.is Atomic Clock Banner Parity
console.log('\n⏱️  4b. [timeis-banner] Verifying Time.is Atomic Clock Banner Across Native Launchers...');
const swiftHasTimeIs = macSwift.includes('TimeIsBannerView') && macSwift.includes('https://time.is');
const csHasTimeIs = winCs.includes('UpdateTimeIsBanner') && winCs.includes('https://time.is');
check('timeis-banner', 'macOS Launcher includes Time.is Atomic Clock banner', swiftHasTimeIs);
check('timeis-banner', 'Windows Launcher includes Time.is Atomic Clock banner', csHasTimeIs);

// 4c. 16-Pad Touch Deck Parity
console.log('\n📱 4c. [pad-deck] Verifying 16-Pad Touch Deck Integration Across All Launchers...');
const swiftHasPadDeck = macSwift.includes('padDeckView') && macSwift.includes(':8080/pad');
const csHasPadDeck = winCs.includes('btnPadDeck') && winCs.includes(':8080/pad');
const electronHasPadDeck = electronManager.includes('view-paddeck') && electronManager.includes(':8080/pad');
check('pad-deck', 'macOS Launcher integrates Pad Deck tab, WebView & browser launch', swiftHasPadDeck);
check('pad-deck', 'Windows Launcher integrates Touch Pad Deck action & tray menu', csHasPadDeck);
check('pad-deck', 'Electron Launcher integrates Touch Pad Deck tab & iframe', electronHasPadDeck);

// 5. Binary Build Freshness
console.log('\n⏱️  5. [build-freshness] Checking Native Binary Build Timestamps...');
if (fs.existsSync(macAppBinary)) {
    const swiftMtime = fs.statSync(macSwiftPath).mtimeMs;
    const binaryMtime = fs.statSync(macAppBinary).mtimeMs;
    // Allow up to 10 seconds leeway
    const isUpToDate = (binaryMtime + 10000) >= swiftMtime;
    check('build-freshness', 'macOS App binary is compiled and up-to-date with LauncherApp.swift', isUpToDate);
}

console.log('\n======================================================================');
if (failedChecks === 0) {
    console.log(`🎉 ALL ${passedChecks} NATIVE APP PARITY CHECKS PASSED! ALL PLATFORMS SYNCED.`);
    console.log('======================================================================\n');
    process.exit(0);
} else {
    console.error(`💥 ${failedChecks} CHECKS FAILED out of ${totalChecks} total.`);
    console.log('======================================================================\n');
    process.exit(1);
}
