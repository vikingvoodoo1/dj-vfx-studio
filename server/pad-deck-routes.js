import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import {
    getOrGenerateVfxThumbnail,
    getOrGenerateVideoThumbnail,
    prewarmVideoThumbnails,
    prewarmVfxThumbnails
} from './pad-deck-thumbnails.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CONFIG_PATH = path.join(__dirname, 'pad-deck-config.json');
const TOUCH_UI_PATH = path.join(__dirname, 'pad-deck-ui.html');

const VFX_SCENE_CATALOG = [
    { id: 0,  label: 'Studio EQ',         icon: '📊', color: '#00ffcc', cats: ['eq'] },
    { id: 1,  label: 'Circular Spec',     icon: '🎯', color: '#00e5ff', cats: ['eq'] },
    { id: 2,  label: 'Fluid Wave',        icon: '🌊', color: '#00aaff', cats: ['eq'] },
    { id: 3,  label: 'Hellfire Wave',     icon: '🔥', color: '#ff5500', cats: ['eq', 'spooky'] },
    { id: 4,  label: 'Disco Ball',        icon: '🪩', color: '#ff00cc', cats: ['disco'] },
    { id: 5,  label: 'Dual Lasers',       icon: '⚡', color: '#00ff88', cats: ['laser'] },
    { id: 6,  label: 'Saber Beams',       icon: '💥', color: '#ff0055', cats: ['laser'] },
    { id: 7,  label: 'Strobe Rings',      icon: '💫', color: '#aa66ff', cats: ['laser'] },
    { id: 8,  label: 'Synthwave Grid',    icon: '🌅', color: '#ff00aa', cats: ['wire'] },
    { id: 9,  label: 'Synthwave Sun',     icon: '🌄', color: '#ff8800', cats: ['wire'] },
    { id: 10, label: 'Matrix Rain',       icon: '💻', color: '#00ff44', cats: ['wire'] },
    { id: 11, label: 'Retro Arcade',      icon: '👾', color: '#ffaa00', cats: ['wire'] },
    { id: 12, label: 'Warp Starfield',    icon: '🚀', color: '#44aaff', cats: ['space'] },
    { id: 13, label: 'Spiral Galaxy',     icon: '🌌', color: '#9955ff', cats: ['space'] },
    { id: 14, label: 'Hyper Particles',   icon: '✨', color: '#00e5ff', cats: ['space'] },
    { id: 15, label: 'Time.is Clock',     icon: '⏱️', color: '#ff3366', cats: ['wire'] },
    { id: 16, label: 'Sweeping Rays',     icon: '🔦', color: '#ffcc33', cats: ['disco'] },
    { id: 17, label: 'White Godrays',     icon: '☁️', color: '#dceeff', cats: ['disco'] },
    { id: 18, label: 'Disco Floor',       icon: '🪩', color: '#ff66cc', cats: ['disco'] },
    { id: 19, label: 'VHS Dreamlover',    icon: '📼', color: '#ff44cc', cats: ['anthems'] },
    { id: 20, label: 'Pumpkin Disco',     icon: '🎃', color: '#ff7700', cats: ['spooky'] },
    { id: 21, label: 'Haunted Manor',     icon: '🏚️', color: '#9955ff', cats: ['spooky'] },
    { id: 22, label: 'Cyber Cinema',      icon: '🎬', color: '#00ccff', cats: ['video'] },
    { id: 23, label: 'Retro VHS Text',    icon: '📼', color: '#ff3399', cats: ['wire'] },
    { id: 24, label: 'Another Chance',    icon: '❤️', color: '#ff1155', cats: ['anthems'] },
    { id: 25, label: 'Retro Glitch Xmas', icon: '🎄', color: '#00ff88', cats: ['christmas'] },
    { id: 26, label: 'Spinning Bauble',   icon: '🔴', color: '#ff2244', cats: ['christmas'] },
    { id: 27, label: 'Hanging Baubles',   icon: '✨', color: '#ffd166', cats: ['christmas'] },
    { id: 28, label: 'Ski Village',       icon: '🎿', color: '#7cb8ff', cats: ['christmas'] },
    { id: 29, label: 'Cosy Fireplace',    icon: '🔥', color: '#ff8822', cats: ['christmas'] },
    { id: 30, label: '8-Bit Winter',      icon: '🕹️', color: '#00e5ff', cats: ['christmas'] },
    { id: 31, label: 'Cyber Reindeer',    icon: '🦌', color: '#00e676', cats: ['christmas'] },
    { id: 32, label: 'London Big Ben',    icon: '🎡', color: '#ffd75e', cats: ['newyear'] },
    { id: 33, label: 'Beat Pyrotechnics', icon: '🎆', color: '#ff9e2c', cats: ['newyear'] },
    { id: 34, label: 'Liquid Champagne',  icon: '🥂', color: '#ffd75e', cats: ['newyear'] },
    { id: 35, label: 'Mirrorball Lasers', icon: '🪩', color: '#38bdf8', cats: ['newyear'] },
    { id: 36, label: '2026→2027 Morph',   icon: '✨', color: '#ffe082', cats: ['newyear'] },
    { id: 37, label: 'Laser Mirrorball',  icon: '🪩', color: '#ffd75e', cats: ['disco'] },
    { id: 38, label: 'Christmas Wave',    icon: '🎄', color: '#10e88a', cats: ['eq', 'christmas'] },
    { id: 39, label: 'VHS I Love You',    icon: '❤️', color: '#ff2266', cats: ['anthems'] },
    { id: 40, label: 'Crystal Snowfall',  icon: '❄️', color: '#b8ecff', cats: ['winter'] },
    { id: 41, label: 'Frosted Window',    icon: '🧊', color: '#7dd3fc', cats: ['winter'] },
    { id: 42, label: 'Aurora Borealis',   icon: '🌌', color: '#00ff9d', cats: ['winter'] },
    { id: 43, label: 'Glacial Cavern',    icon: '💎', color: '#38bdf8', cats: ['winter'] },
    { id: 44, label: 'Snowbelt Drift',    icon: '🌨️', color: '#bae6fd', cats: ['winter'] },
    { id: 45, label: 'Frozen Lake',       icon: '🏔️', color: '#93c5fd', cats: ['winter'] },
    { id: 46, label: 'Golden Embers',     icon: '🔥', color: '#f59e0b', cats: ['winter'] },
    { id: 47, label: 'Studio Test Card',  icon: '📺', color: '#00ffcc', cats: ['wire'] }
];

// Category slugs, labels & scene memberships strictly mirror Web Console VFX Scene Area (#fx-pane-cat-pills)
const VFX_CATEGORIES = [
    { id: 'all',       name: 'All',        icon: '⚡', color: '#00ffcc' },
    { id: 'favorites', name: 'Favourites', icon: '⭐', color: '#ffaa00' },
    { id: 'eq',        name: 'EQ',         icon: '📊', color: '#00e5ff' },
    { id: 'disco',     name: 'Disco',      icon: '🪩', color: '#ff00cc' },
    { id: 'laser',     name: 'Lasers',     icon: '⚡', color: '#00ff88' },
    { id: 'wire',      name: 'Cyber',      icon: '🕸️', color: '#ff44aa' },
    { id: 'anthems',   name: 'Anthems',    icon: '🎵', color: '#ff3377' },
    { id: 'space',     name: 'Space',      icon: '🌌', color: '#8866ff' },
    { id: 'spooky',    name: 'Spooky',     icon: '🎃', color: '#ff7700' },
    { id: 'christmas', name: 'Christmas',  icon: '🎄', color: '#ff2244', extraPads: [
        { type: 'action', action: 'xmas_reset_snow', label: 'Reset Snow Layer', icon: '❄️', color: '#88ddff' }
    ] },
    { id: 'newyear',   name: 'New Year',   icon: '🎆', color: '#ffd700', extraPads: [
        { type: 'action', action: 'ny_warmup',    label: 'Warm-Up Tier',    icon: '🕯️', color: '#fbbf24' },
        { type: 'action', action: 'ny_peak',      label: 'Peak Time Tier',  icon: '🔥', color: '#f97316' },
        { type: 'action', action: 'ny_midnight',  label: 'Midnight Climax', icon: '🎆', color: '#ffd700' },
        { type: 'action', action: 'ny_drop',      label: 'Drop Release!',   icon: '💥', color: '#ef4444' },
        { type: 'action', action: 'ny_countdown', label: 'Countdown HUD',   icon: '⏱️', color: '#fde047' },
        { type: 'action', action: 'ny_snow',      label: 'Snow Overlay',    icon: '❄️', color: '#93c5fd' },
        { type: 'action', action: 'ny_gold',      label: 'Gold Dust Layer', icon: '✨', color: '#f59e0b' }
    ] },
    { id: 'winter',    name: 'Winter',     icon: '❄️', color: '#7dd3fc' },
    { id: 'video',     name: 'Video',      icon: '🎬', color: '#00ccff' }
];

const LOGO_CATEGORIES = [
    {
        id: 'dj',
        name: 'DJ Logo',
        icon: '🎧',
        color: '#ff00aa',
        pads: [
            { slot: 1,  type: 'action', action: 'logo_toggle',                   label: 'DJ Logo ON/OFF', icon: '🎧', color: '#ff00aa' },
            { slot: 2,  type: 'action', action: 'logo_pop',                      label: 'Pop DJ Now',     icon: '⚡', color: '#00ccff' },
            { slot: 3,  type: 'action', action: 'logo_pop_off',                  label: 'Dismiss DJ',     icon: '⏹️', color: '#ff5577' },
            { slot: 4,  type: 'action', action: 'logo_mode', value: 'backdrop',  label: 'Backdrop Wall',  icon: '🖼️', color: '#aa66ff' },
            { slot: 5,  type: 'action', action: 'logo_spin', value: 'off',       label: 'Spin: Static',   icon: '⏸️', color: '#8899bb' },
            { slot: 6,  type: 'action', action: 'logo_spin', value: 'center',    label: 'Center Spin',    icon: '🔄', color: '#00ffcc' },
            { slot: 7,  type: 'action', action: 'logo_spin', value: 'orbit',     label: '3D Orbit',       icon: '🪐', color: '#00aaff' },
            { slot: 8,  type: 'action', action: 'logo_spin', value: 'freeroam',  label: 'Free Roam',      icon: '🦋', color: '#ffaa00' },
            { slot: 9,  type: 'action', action: 'logo_pos',  value: 'center',       label: 'Pos: Center', icon: '⏺️', color: '#00ffcc' },
            { slot: 10, type: 'action', action: 'logo_pos',  value: 'top',          label: 'Pos: Top',    icon: '⬆️', color: '#00e5ff' },
            { slot: 11, type: 'action', action: 'logo_pos',  value: 'top-right',    label: 'Pos: Top-R',  icon: '↗️', color: '#00e5ff' },
            { slot: 12, type: 'action', action: 'logo_pos',  value: 'bottom-right', label: 'Pos: Bot-R',  icon: '↘️', color: '#00e5ff' },
            { slot: 13, type: 'action', action: 'logo_mode', value: 'hologram',     label: '3D Front',    icon: '✨', color: '#ff66cc' },
            { slot: 14, type: 'action', action: 'logo_mode', value: 'overlay',      label: 'Watermark',   icon: '💧', color: '#66aaff' },
            { slot: 15, type: 'action', action: 'logo_scale_step', value: -0.15,    label: 'DJ Size -',   icon: '➖', color: '#ffaa00' },
            { slot: 16, type: 'action', action: 'logo_scale_step', value: 0.15,     label: 'DJ Size +',   icon: '➕', color: '#00ff88' }
        ]
    },
    {
        id: 'guest',
        name: 'Guest DJ',
        icon: '🎤',
        color: '#c084fc',
        pads: [
            { slot: 1,  type: 'action', action: 'guest_logo_toggle',               label: 'Guest DJ ON/OFF', icon: '🎤', color: '#c084fc' },
            { slot: 2,  type: 'action', action: 'guest_pop',                       label: 'Pop Guest Now',   icon: '⚡', color: '#a855f7' },
            { slot: 3,  type: 'action', action: 'guest_pop_off',                   label: 'Dismiss Guest',   icon: '⏹️', color: '#ff5577' },
            { slot: 4,  type: 'action', action: 'guest_follow_toggle',             label: 'Follow DJ Logo',  icon: '🔗', color: '#d8b4fe' },
            { slot: 5,  type: 'action', action: 'guest_spin', value: 'off',        label: 'Spin: Static',    icon: '⏸️', color: '#8899bb' },
            { slot: 6,  type: 'action', action: 'guest_spin', value: 'center',     label: 'Center Spin',     icon: '🔄', color: '#00ffcc' },
            { slot: 7,  type: 'action', action: 'guest_spin', value: 'orbit',      label: '3D Orbit',        icon: '🪐', color: '#00aaff' },
            { slot: 8,  type: 'action', action: 'guest_spin', value: 'freeroam',   label: 'Free Roam',       icon: '🦋', color: '#ffaa00' },
            { slot: 9,  type: 'action', action: 'guest_pos',  value: 'center',       label: 'Pos: Center',   icon: '⏺️', color: '#c084fc' },
            { slot: 10, type: 'action', action: 'guest_pos',  value: 'bottom',       label: 'Pos: Bottom',   icon: '⬇️', color: '#c084fc' },
            { slot: 11, type: 'action', action: 'guest_pos',  value: 'top-right',    label: 'Pos: Top-R',    icon: '↗️', color: '#c084fc' },
            { slot: 12, type: 'action', action: 'guest_pos',  value: 'bottom-right', label: 'Pos: Bot-R',    icon: '↘️', color: '#c084fc' },
            { slot: 13, type: 'action', action: 'guest_mode', value: 'hologram',     label: '3D Front',      icon: '✨', color: '#e879f9' },
            { slot: 14, type: 'action', action: 'guest_mode', value: 'overlay',      label: 'Watermark',     icon: '💧', color: '#66aaff' },
            { slot: 15, type: 'action', action: 'guest_scale_step', value: -0.08,    label: 'Guest Size -',  icon: '➖', color: '#ffaa00' },
            { slot: 16, type: 'action', action: 'guest_scale_step', value: 0.08,     label: 'Guest Size +',  icon: '➕', color: '#00ff88' }
        ]
    },
    {
        id: 'station',
        name: 'Station Logo',
        icon: '📡',
        color: '#00e5ff',
        pads: [
            { slot: 1,  type: 'action', action: 'station_toggle',                    label: 'Station ON/OFF', icon: '📡', color: '#00e5ff' },
            { slot: 2,  type: 'action', action: 'station_pop',                       label: 'Pop Station',    icon: '⚡', color: '#00ffcc' },
            { slot: 3,  type: 'action', action: 'station_pop_off',                   label: 'Dismiss Station',icon: '⏹️', color: '#ff5577' },
            { slot: 4,  type: 'action', action: 'station_mode', value: 'backdrop',   label: 'Backdrop Wall',  icon: '🖼️', color: '#aa66ff' },
            { slot: 5,  type: 'action', action: 'station_spin', value: 'off',        label: 'Spin: Static',   icon: '⏸️', color: '#8899bb' },
            { slot: 6,  type: 'action', action: 'station_spin', value: 'center',     label: 'Center Spin',    icon: '🔄', color: '#00ffcc' },
            { slot: 7,  type: 'action', action: 'station_spin', value: 'orbit',      label: '3D Orbit',       icon: '🪐', color: '#00aaff' },
            { slot: 8,  type: 'action', action: 'station_spin', value: 'freeroam',   label: 'Free Roam',      icon: '🦋', color: '#ffaa00' },
            { slot: 9,  type: 'action', action: 'station_pos',  value: 'top-right',    label: 'Pos: Top-R',   icon: '↗️', color: '#00e5ff' },
            { slot: 10, type: 'action', action: 'station_pos',  value: 'top-left',     label: 'Pos: Top-L',   icon: '↖️', color: '#00e5ff' },
            { slot: 11, type: 'action', action: 'station_pos',  value: 'center',       label: 'Pos: Center',  icon: '⏺️', color: '#00e5ff' },
            { slot: 12, type: 'action', action: 'station_pos',  value: 'bottom-right', label: 'Pos: Bot-R',   icon: '↘️', color: '#00e5ff' },
            { slot: 13, type: 'action', action: 'station_mode', value: 'overlay',      label: 'Watermark',    icon: '💧', color: '#66aaff' },
            { slot: 14, type: 'action', action: 'station_mode', value: 'hologram',     label: '3D Front',     icon: '✨', color: '#ff66cc' },
            { slot: 15, type: 'action', action: 'station_scale_step', value: -0.15,    label: 'Station Size -', icon: '➖', color: '#ffaa00' },
            { slot: 16, type: 'action', action: 'station_scale_step', value: 0.15,     label: 'Station Size +', icon: '➕', color: '#00ff88' }
        ]
    },
    {
        id: 'flyer',
        name: 'Flyer',
        icon: '🖼️',
        color: '#ffaa00',
        pads: [
            { slot: 1,  type: 'action', action: 'flyer_toggle',                    label: 'Flyer ON/OFF',   icon: '🖼️', color: '#ffaa00' },
            { slot: 2,  type: 'action', action: 'flyer_pop',                       label: 'Pop Flyer Now',  icon: '⚡', color: '#ffcc33' },
            { slot: 3,  type: 'action', action: 'flyer_pop_off',                   label: 'Dismiss Flyer',  icon: '⏹️', color: '#ff5577' },
            { slot: 4,  type: 'action', action: 'flyer_mode', value: 'backdrop',   label: 'Backdrop Wall',  icon: '🏟️', color: '#aa66ff' },
            { slot: 5,  type: 'action', action: 'flyer_spin', value: 'off',        label: 'Spin: Static',   icon: '⏸️', color: '#8899bb' },
            { slot: 6,  type: 'action', action: 'flyer_spin', value: 'center',     label: 'Center Spin',    icon: '🔄', color: '#00ffcc' },
            { slot: 7,  type: 'action', action: 'flyer_spin', value: 'orbit',      label: '3D Orbit',       icon: '🪐', color: '#00aaff' },
            { slot: 8,  type: 'action', action: 'flyer_spin', value: 'freeroam',   label: 'Free Roam',      icon: '🦋', color: '#ffaa00' },
            { slot: 9,  type: 'action', action: 'flyer_pos',  value: 'bottom-right', label: 'Pos: Bot-R',   icon: '↘️', color: '#ffaa00' },
            { slot: 10, type: 'action', action: 'flyer_pos',  value: 'center',       label: 'Pos: Center',  icon: '⏺️', color: '#ffaa00' },
            { slot: 11, type: 'action', action: 'flyer_pos',  value: 'top-right',    label: 'Pos: Top-R',   icon: '↗️', color: '#ffaa00' },
            { slot: 12, type: 'action', action: 'flyer_pos',  value: 'bottom-left',  label: 'Pos: Bot-L',   icon: '↙️', color: '#ffaa00' },
            { slot: 13, type: 'action', action: 'flyer_mode', value: 'overlay',      label: 'Overlay',      icon: '💧', color: '#66aaff' },
            { slot: 14, type: 'action', action: 'flyer_mode', value: 'hologram',     label: '3D Front',     icon: '✨', color: '#ff66cc' },
            { slot: 15, type: 'action', action: 'flyer_scale_step', value: -0.15,    label: 'Flyer Size -', icon: '➖', color: '#ffaa00' },
            { slot: 16, type: 'action', action: 'flyer_scale_step', value: 0.15,     label: 'Flyer Size +', icon: '➕', color: '#00ff88' }
        ]
    }
];

const VIDEO_EXTS = ['.mp4', '.webm', '.mov', '.m4v', '.mkv', '.ogv'];
const PREMAPPED_VIDEO_BANKS = [
    { id: 0, name: 'Big Screen', folderPath: '~/Documents/OBS jkmclaren/VIDEOWALL/LOOP VIDS/Big Screen' },
    { id: 1, name: 'Neon',       folderPath: '~/Documents/OBS jkmclaren/VIDEOWALL/LOOP VIDS/Neon' },
    { id: 2, name: 'Lights',     folderPath: '~/Documents/OBS jkmclaren/VIDEOWALL/LOOP VIDS/Lights' },
    { id: 3, name: 'Key',        folderPath: '~/Documents/OBS jkmclaren/VIDEOWALL/LOOP VIDS/Key' },
    { id: 4, name: 'xmaseve',    folderPath: '~/Documents/OBS jkmclaren/VIDEOWALL/LOOP VIDS/xmaseve' },
    { id: 5, name: 'Halloween',  folderPath: '~/Documents/OBS jkmclaren/VIDEOWALL/LOOP VIDS/Halloween' },
    { id: 6, name: 'Events',     folderPath: '~/Documents/OBS jkmclaren/VIDEOWALL/LOOP VIDS/Events' },
    { id: 7, name: 'Flight',     folderPath: '~/Documents/OBS jkmclaren/VIDEOWALL/LOOP VIDS/Flight' },
    { id: 8, name: 'other',      folderPath: '~/Documents/OBS jkmclaren/VIDEOWALL/LOOP VIDS/other' },
    { id: 9, name: 'Abstract',   folderPath: '~/Documents/OBS jkmclaren/VIDEOWALL/LOOP VIDS/Abstract' }
];

function resolveLocalFolderPath(folderPath) {
    let target = String(folderPath || '').trim();
    if (!target) return '';
    if (target.startsWith('~')) {
        target = path.join(os.homedir(), target.slice(1));
    }
    if (!path.isAbsolute(target)) {
        target = path.resolve(process.cwd(), target);
    }
    return target;
}

function scanVideoFolderOnDisk(folderPath) {
    const resolved = resolveLocalFolderPath(folderPath);
    const videos = [];
    if (!resolved) return { videos, folder: resolved, permissionDenied: false };
    try {
        if (fs.existsSync(resolved)) {
            const files = fs.readdirSync(resolved);
            for (const file of files) {
                if (file.startsWith('.')) continue;
                const ext = path.extname(file).toLowerCase();
                if (!VIDEO_EXTS.includes(ext)) continue;
                const fullPath = path.join(resolved, file);
                try {
                    const stat = fs.statSync(fullPath);
                    if (stat.isFile()) {
                        videos.push({
                            name: file,
                            title: path.basename(file, ext).replace(/[-_]/g, ' '),
                            path: fullPath,
                            url: `/api/videos/stream?file=${encodeURIComponent(fullPath)}`,
                            size: stat.size,
                            mtime: stat.mtimeMs
                        });
                    }
                } catch (_) {}
            }
            videos.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
        }
        return { videos, folder: resolved, permissionDenied: false };
    } catch (err) {
        const permissionDenied = Boolean(err && (err.code === 'EPERM' || err.code === 'EACCES'));
        return { videos: [], folder: resolved, permissionDenied, error: err?.message };
    }
}

function makeCleanPadVideoLabel(rawTitle, fallback = 'Video Clip') {
    let s = String(rawTitle || '').trim();
    if (!s) return fallback;
    s = s.replace(/\.[^.]+$/, '');
    s = s.replace(/^vecteezy[\s_-]+/i, '');
    s = s.replace(/^\d{5,}[\s_-]*(MotionElements[\s_-]*)?/i, '');
    s = s.replace(/[\s_-]+\d{6,}$/i, '');
    s = s.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!s) return fallback;
    // Title-case compactly for crisp pad display
    s = s.split(' ').map(w => w.length > 0 ? (w[0].toUpperCase() + w.slice(1)) : '').join(' ');
    return s.length > 24 ? (s.slice(0, 23).trim() + '…') : s;
}

export function createDefaultPadDeckConfig() {
    return {
        version: 1,
        updatedAt: Date.now(),
        banks: [
            {
                id: 1,
                key: 'scenes',
                name: 'VFX SCENES',
                icon: '✨',
                color: '#00ffcc',
                pads: [
                    { slot: 1,  type: 'scene', value: 0,  label: 'Studio EQ',       icon: '📊', color: '#00ffcc' },
                    { slot: 2,  type: 'scene', value: 1,  label: 'Circular Spec',   icon: '🎯', color: '#00e5ff' },
                    { slot: 3,  type: 'scene', value: 2,  label: 'Fluid Wave',      icon: '🌊', color: '#00aaff' },
                    { slot: 4,  type: 'scene', value: 3,  label: 'Hellfire Wave',   icon: '🔥', color: '#ff5500' },
                    { slot: 5,  type: 'scene', value: 4,  label: 'Disco Ball',      icon: '🪩', color: '#ff00cc' },
                    { slot: 6,  type: 'scene', value: 5,  label: 'Dual Lasers',     icon: '⚡', color: '#00ff88' },
                    { slot: 7,  type: 'scene', value: 6,  label: 'Saber Beams',     icon: '💥', color: '#ff0055' },
                    { slot: 8,  type: 'scene', value: 7,  label: 'Strobe Rings',    icon: '💫', color: '#aa66ff' },
                    { slot: 9,  type: 'scene', value: 8,  label: 'Synthwave Grid',  icon: '🌅', color: '#ff00aa' },
                    { slot: 10, type: 'scene', value: 9,  label: 'Synthwave Sun',   icon: '🌄', color: '#ff8800' },
                    { slot: 11, type: 'scene', value: 10, label: 'Matrix Rain',     icon: '💻', color: '#00ff44' },
                    { slot: 12, type: 'scene', value: 11, label: 'Retro Arcade',    icon: '👾', color: '#ffaa00' },
                    { slot: 13, type: 'scene', value: 12, label: 'Warp Starfield',  icon: '🚀', color: '#44aaff' },
                    { slot: 14, type: 'scene', value: 13, label: 'Spiral Galaxy',   icon: '🌌', color: '#9955ff' },
                    { slot: 15, type: 'scene', value: 16, label: 'Godrays',         icon: '🔦', color: '#ffcc33' },
                    { slot: 16, type: 'scene', value: 23, label: 'Retro VHS Text',  icon: '📺', color: '#ff3399' }
                ]
            },
            {
                id: 2,
                key: 'videos',
                name: 'VIDEO SCENES',
                icon: '🎬',
                color: '#00aaff',
                pads: [
                    { slot: 1,  type: 'video', bankIdx: 0, vidIdx: 0,  label: 'Video Clip 01', icon: '🎬', color: '#00aaff' },
                    { slot: 2,  type: 'video', bankIdx: 0, vidIdx: 1,  label: 'Video Clip 02', icon: '🎬', color: '#00aaff' },
                    { slot: 3,  type: 'video', bankIdx: 0, vidIdx: 2,  label: 'Video Clip 03', icon: '🎬', color: '#00aaff' },
                    { slot: 4,  type: 'video', bankIdx: 0, vidIdx: 3,  label: 'Video Clip 04', icon: '🎬', color: '#00aaff' },
                    { slot: 5,  type: 'video', bankIdx: 0, vidIdx: 4,  label: 'Video Clip 05', icon: '🎬', color: '#00ccff' },
                    { slot: 6,  type: 'video', bankIdx: 0, vidIdx: 5,  label: 'Video Clip 06', icon: '🎬', color: '#00ccff' },
                    { slot: 7,  type: 'video', bankIdx: 0, vidIdx: 6,  label: 'Video Clip 07', icon: '🎬', color: '#00ccff' },
                    { slot: 8,  type: 'video', bankIdx: 0, vidIdx: 7,  label: 'Video Clip 08', icon: '🎬', color: '#00ccff' },
                    { slot: 9,  type: 'video', bankIdx: 0, vidIdx: 8,  label: 'Video Clip 09', icon: '🎞️', color: '#6688ff' },
                    { slot: 10, type: 'video', bankIdx: 0, vidIdx: 9,  label: 'Video Clip 10', icon: '🎞️', color: '#6688ff' },
                    { slot: 11, type: 'video', bankIdx: 0, vidIdx: 10, label: 'Video Clip 11', icon: '🎞️', color: '#6688ff' },
                    { slot: 12, type: 'video', bankIdx: 0, vidIdx: 11, label: 'Video Clip 12', icon: '🎞️', color: '#6688ff' },
                    { slot: 13, type: 'scene', value: 22,             label: 'Cinema ON',     icon: '📺', color: '#00ff88' },
                    { slot: 14, type: 'action', action: 'video_prev',  label: 'Prev Video',    icon: '⏮️', color: '#ffaa00' },
                    { slot: 15, type: 'action', action: 'video_next',  label: 'Next Video',    icon: '⏭️', color: '#ffaa00' },
                    { slot: 16, type: 'action', action: 'video_pause', label: 'Play / Pause',  icon: '⏯️', color: '#ff007f' }
                ]
            },
            {
                id: 3,
                key: 'logo',
                name: 'LOGOS',
                icon: '🎨',
                color: '#ff00aa',
                pads: [
                    { slot: 1,  type: 'action', action: 'logo_toggle',      label: 'DJ Logo ON/OFF', icon: '🎧', color: '#ff00aa' },
                    { slot: 2,  type: 'action', action: 'logo_pop',         label: 'Pop Logo Now',   icon: '⚡', color: '#00ccff' },
                    { slot: 3,  type: 'action', action: 'logo_pop_off',     label: 'Dismiss Logo',   icon: '⏹️', color: '#ff5577' },
                    { slot: 4,  type: 'action', action: 'station_toggle',   label: 'Station Logo',   icon: '📡', color: '#aa66ff' },
                    { slot: 5,  type: 'action', action: 'logo_spin', value: 'off',      label: 'Spin: Static',  icon: '⏸️', color: '#8899bb' },
                    { slot: 6,  type: 'action', action: 'logo_spin', value: 'center',   label: 'Center Spin',   icon: '🔄', color: '#00ffcc' },
                    { slot: 7,  type: 'action', action: 'logo_spin', value: 'orbit',    label: '3D Orbit',      icon: '🪐', color: '#00aaff' },
                    { slot: 8,  type: 'action', action: 'logo_spin', value: 'freeroam', label: 'Free Roam',     icon: '🦋', color: '#ffaa00' },
                    { slot: 9,  type: 'action', action: 'logo_pos',  value: 'center',       label: 'Pos: Center',   icon: '⏺️', color: '#00ffcc' },
                    { slot: 10, type: 'action', action: 'logo_pos',  value: 'top',          label: 'Pos: Top',      icon: '⬆️', color: '#00e5ff' },
                    { slot: 11, type: 'action', action: 'logo_pos',  value: 'top-right',    label: 'Pos: Top-R',    icon: '↗️', color: '#00e5ff' },
                    { slot: 12, type: 'action', action: 'logo_pos',  value: 'bottom-right', label: 'Pos: Bot-R',    icon: '↘️', color: '#00e5ff' },
                    { slot: 13, type: 'action', action: 'logo_mode', value: 'hologram',     label: '3D Front',      icon: '✨', color: '#ff66cc' },
                    { slot: 14, type: 'action', action: 'logo_mode', value: 'overlay',      label: 'Watermark',     icon: '💧', color: '#66aaff' },
                    { slot: 15, type: 'action', action: 'logo_scale_step', value: -0.15,    label: 'Logo Size -',   icon: '➖', color: '#ffaa00' },
                    { slot: 16, type: 'action', action: 'logo_scale_step', value: 0.15,     label: 'Logo Size +',   icon: '➕', color: '#00ff88' }
                ]
            },
            {
                id: 4,
                key: 'lighting',
                name: 'LIGHTING',
                icon: '💡',
                color: '#ffaa00',
                pads: [
                    { slot: 1,  type: 'action', action: 'hue_sync_toggle',       label: 'Hue Sync',       icon: '⚡', color: '#00ffcc' },
                    { slot: 2,  type: 'action', action: 'hue_power_toggle',      label: 'Room Lights',    icon: '💡', color: '#ffaa00' },
                    { slot: 3,  type: 'action', action: 'hue_reset_white',       label: '70% Warm White', icon: '☀️', color: '#ffe088' },
                    { slot: 4,  type: 'action', action: 'hue_kick_strobe_toggle',label: 'Kick Strobe',    icon: '🥁', color: '#ff66aa' },
                    { slot: 5,  type: 'action', action: 'hue_mode', value: 'screen_colors', label: 'Screen Colors', icon: '🖥️', color: '#00e5ff' },
                    { slot: 6,  type: 'action', action: 'hue_mode', value: 'scene_sync',    label: 'Scene Sync',    icon: '🪩', color: '#ff00cc' },
                    { slot: 7,  type: 'action', action: 'hue_mode', value: 'bass_flash',    label: 'Bass Drop',     icon: '🔊', color: '#ff5500' },
                    { slot: 8,  type: 'action', action: 'hue_mode', value: 'rainbow_cycle', label: 'Rainbow Cycle', icon: '🌈', color: '#aa66ff' },
                    { slot: 9,  type: 'action', action: 'hue_mode', value: 'strobe_only',   label: 'Hue Strobe',    icon: '🚨', color: '#ff2255' },
                    { slot: 10, type: 'action', action: 'hue_test_strobe',                  label: 'Room Flash',    icon: '⚡', color: '#ff66aa' },
                    { slot: 11, type: 'action', action: 'vfx_strobe',                       label: 'VFX Strobe',    icon: '💥', color: '#ffffff' },
                    { slot: 12, type: 'action', action: 'vfx_autovj_toggle',                label: 'Auto-VJ',       icon: '🤖', color: '#00ff88' },
                    { slot: 13, type: 'action', action: 'dmx_toggle',                       label: 'DMX Output',    icon: '🎛️', color: '#bb88ff' },
                    { slot: 14, type: 'action', action: 'dmx_blackout',                     label: 'DMX Blackout',  icon: '⚫', color: '#ff3355' },
                    { slot: 15, type: 'action', action: 'dmx_blinder',                      label: 'DMX Blinder',   icon: '🔆', color: '#ffd280' },
                    { slot: 16, type: 'action', action: 'vfx_reset_macros',                 label: 'Reset Macros',  icon: '↺',  color: '#8899bb' }
                ]
            }
        ]
    };
}

function getLocalLanIp() {
    try {
        const nets = os.networkInterfaces();
        const candidates = [];
        for (const [name, list] of Object.entries(nets)) {
            if (!Array.isArray(list)) continue;
            for (const info of list) {
                if (info && info.family === 'IPv4' && !info.internal && info.address) {
                    // Prefer standard private LAN addresses (192.168.x.x, 10.x.x.x, 172.16-31.x.x)
                    const isPrivate =
                        info.address.startsWith('192.168.') ||
                        info.address.startsWith('10.') ||
                        /^172\.(1[6-9]|2\d|3[01])\./.test(info.address);
                    if (isPrivate) {
                        const priority = name.startsWith('en0') ? 1 : name.startsWith('en') ? 2 : 3;
                        candidates.push({ address: info.address, priority });
                    }
                }
            }
        }
        candidates.sort((a, b) => a.priority - b.priority);
        if (candidates.length > 0) return candidates[0].address;
    } catch (_) {}
    return 'localhost';
}

function sanitizeConfig(raw) {
    const def = createDefaultPadDeckConfig();
    if (!raw || !Array.isArray(raw.banks) || raw.banks.length === 0) return def;
    const banks = [];
    for (let i = 0; i < def.banks.length; i++) {
        const srcBank = raw.banks[i] || def.banks[i];
        const defBank = def.banks[i];
        const pads = [];
        for (let s = 0; s < 16; s++) {
            const srcPad = Array.isArray(srcBank.pads) ? srcBank.pads[s] : null;
            const defPad = defBank.pads[s];
            pads.push(srcPad && typeof srcPad === 'object' ? { ...srcPad, slot: s + 1 } : { ...defPad, slot: s + 1 });
        }
        const rawName = String(srcBank.name || defBank.name).slice(0, 24);
        const migratedName = (i === 2 && rawName === 'DJ LOGO') ? defBank.name : rawName;
        const migratedIcon = (i === 2 && rawName === 'DJ LOGO') ? defBank.icon : (srcBank.icon || defBank.icon);
        banks.push({
            id: i + 1,
            key: srcBank.key || defBank.key,
            name: migratedName,
            icon: migratedIcon,
            color: srcBank.color || defBank.color,
            pads
        });
    }
    return {
        version: 2,
        updatedAt: Date.now(),
        banks
    };
}

export function createPadDeckService({ port = 8080, broadcast, relayToOthers, getLiveBridgeMeta }) {
    let config = loadConfig();
    let activeBank = 1;
    let activeVideoBankIdx = 0;
    let activeVideoPage = 0;
    let videoBanksCache = PREMAPPED_VIDEO_BANKS.map((b) => ({
        id: b.id,
        name: b.name,
        folderPath: b.folderPath,
        videos: []
    }));

    let liveState = {
        fx: 0,
        fxName: '3D Studio EQ',
        videoTitle: '',
        videoBankIdx: 0,
        videoIdx: 0,
        logoVisible: true,
        logoSpin: 'off',
        logoPos: 'center',
        logoMode: 'hologram',
        stationVisible: false,
        flyerVisible: false,
        hueSync: false,
        huePower: false,
        hueMode: 'screen_colors',
        hueKickStrobe: false,
        dmxActive: false,
        dmxBlackout: false,
        autoVj: false,
        bpm: 0,
        trackTitle: '',
        trackArtist: ''
    };

    function getVideoCatalogSummary() {
        const curr = videoBanksCache[activeVideoBankIdx] || videoBanksCache[0];
        const currVids = (curr && Array.isArray(curr.videos)) ? curr.videos : [];
        const currCount = currVids.length;
        const totalPages = Math.max(1, Math.ceil(currCount / 12));
        const totalClips = videoBanksCache.reduce((sum, b) => sum + ((b && b.videos) ? b.videos.length : 0), 0);
        const padColors = ['#00aaff', '#00ccff', '#6688ff', '#8866ff'];
        return {
            activeVideoBankIdx,
            activeVideoPage: Math.min(activeVideoPage, totalPages - 1),
            totalPages,
            totalClips,
            activeVideos: currVids.map((v, vIdx) => ({
                slot: vIdx + 1,
                type: 'video',
                bankIdx: activeVideoBankIdx,
                vidIdx: vIdx,
                title: v.title || v.name || `Video ${vIdx + 1}`,
                path: v.path || '',
                url: v.url || '',
                thumbUrl: v.path ? `/api/vfx/thumb/video?file=${encodeURIComponent(v.path)}` : '',
                label: makeCleanPadVideoLabel(v.title || v.name, `Clip ${vIdx + 1}`),
                icon: vIdx % 2 === 0 ? '🎬' : '🎞️',
                color: padColors[Math.floor(vIdx / 4) % padColors.length]
            })),
            banks: videoBanksCache.map((b, idx) => ({
                id: idx,
                name: b.name || PREMAPPED_VIDEO_BANKS[idx]?.name || `Bank ${idx + 1}`,
                folderPath: b.folderPath || '',
                count: Array.isArray(b.videos) ? b.videos.length : 0
            }))
        };
    }

    function isBank2StillPlaceholder(cfg) {
        const b2 = cfg?.banks?.[1];
        if (!b2 || !Array.isArray(b2.pads)) return true;
        const slot1 = b2.pads[0];
        return !slot1 || !slot1.url || /^Video Clip \d+$/i.test(String(slot1.label || ''));
    }

    function applyVideoBankToPadBank2(targetBankIdx = activeVideoBankIdx, page = 0, { persistAndBroadcast = true } = {}) {
        const safeBankIdx = Math.max(0, Math.min(videoBanksCache.length - 1, Number(targetBankIdx) || 0));
        activeVideoBankIdx = safeBankIdx;
        const bankObj = videoBanksCache[safeBankIdx] || { id: safeBankIdx, name: `Bank ${safeBankIdx + 1}`, videos: [] };
        const vids = Array.isArray(bankObj.videos) ? bankObj.videos : [];
        const totalPages = Math.max(1, Math.ceil(vids.length / 12));
        activeVideoPage = Math.max(0, Math.min(totalPages - 1, Number(page) || 0));

        const startIdx = activeVideoPage * 12;
        const padColors = ['#00aaff', '#00ccff', '#6688ff'];
        const b2 = config.banks[1];
        if (b2 && Array.isArray(b2.pads)) {
            for (let s = 0; s < 12; s++) {
                const vIdx = startIdx + s;
                const v = vids[vIdx];
                if (v) {
                    const rowColor = padColors[Math.floor(s / 4)] || '#00aaff';
                    b2.pads[s] = {
                        slot: s + 1,
                        type: 'video',
                        bankIdx: safeBankIdx,
                        vidIdx: vIdx,
                        title: v.title || v.name || `Video ${vIdx + 1}`,
                        path: v.path || '',
                        url: v.url || '',
                        thumbUrl: v.path ? `/api/vfx/thumb/video?file=${encodeURIComponent(v.path)}` : '',
                        label: makeCleanPadVideoLabel(v.title || v.name, `Clip ${vIdx + 1}`),
                        icon: s < 8 ? '🎬' : '🎞️',
                        color: rowColor
                    };
                } else {
                    b2.pads[s] = {
                        slot: s + 1,
                        type: 'empty',
                        label: vids.length === 0 && s === 0 ? 'No Videos Found' : `Pad ${String(s + 1).padStart(2, '0')}`,
                        icon: '➕',
                        color: '#334155'
                    };
                }
            }
        }

        if (persistAndBroadcast) {
            saveConfig(config);
        }
        // Gently pre-warm cached JPEG thumbnails for all clips in the active folder
        prewarmVideoThumbnails(vids, 32);
        return {
            ok: true,
            bankIdx: safeBankIdx,
            bankName: bankObj.name,
            page: activeVideoPage,
            totalPages,
            count: vids.length,
            videoCatalog: getVideoCatalogSummary(),
            config
        };
    }

    function rescanVideoBanksOnDisk({ bankIdx = null, page = 0, forceApplyToBank2 = true, persistAndBroadcast = true } = {}) {
        let totalClips = 0;
        let populatedBanks = 0;
        let sawPermissionDenied = false;

        for (let i = 0; i < PREMAPPED_VIDEO_BANKS.length; i++) {
            const pm = PREMAPPED_VIDEO_BANKS[i];
            const prev = videoBanksCache[i] || pm;
            const folderToScan = prev.folderPath || pm.folderPath;
            const res = scanVideoFolderOnDisk(folderToScan);
            if (res.permissionDenied) sawPermissionDenied = true;
            const folderLabel = prev.name || pm.name;
            videoBanksCache[i] = {
                id: i,
                name: folderLabel,
                folderPath: folderToScan,
                videos: res.videos
            };
            if (res.videos.length > 0) {
                totalClips += res.videos.length;
                populatedBanks++;
            }
        }

        let targetIdx = (bankIdx !== null && bankIdx !== undefined) ? Number(bankIdx) : activeVideoBankIdx;
        if (Number.isNaN(targetIdx) || targetIdx < 0 || targetIdx >= videoBanksCache.length) targetIdx = 0;
        if (videoBanksCache[targetIdx].videos.length === 0 && totalClips > 0 && (bankIdx === null || bankIdx === undefined)) {
            const firstNonEmpty = videoBanksCache.findIndex(b => b.videos.length > 0);
            if (firstNonEmpty >= 0) targetIdx = firstNonEmpty;
        }

        if (forceApplyToBank2) {
            applyVideoBankToPadBank2(targetIdx, page, { persistAndBroadcast });
        } else if (persistAndBroadcast) {
            broadcast({ type: 'pad_deck_config', config, activeBank, vfxCatalog: getVfxCatalogPayload(), videoCatalog: getVideoCatalogSummary(), logoCatalog: { categories: LOGO_CATEGORIES } });
        }

        return {
            ok: !sawPermissionDenied || totalClips > 0,
            permissionDenied: sawPermissionDenied,
            bankIdx: targetIdx,
            bankName: videoBanksCache[targetIdx]?.name || `Bank ${targetIdx + 1}`,
            count: videoBanksCache[targetIdx]?.videos?.length || 0,
            totalClips,
            populatedBanks,
            videoCatalog: getVideoCatalogSummary(),
            config
        };
    }

    function syncVideoBankFromConsole({ bankIdx = 0, bankName = '', folderPath = '', videos = [], allBanks = null, page = 0 } = {}) {
        const safeIdx = Math.max(0, Math.min(videoBanksCache.length - 1, Number(bankIdx) || 0));
        if (Array.isArray(allBanks) && allBanks.length > 0) {
            allBanks.forEach((b, i) => {
                if (i >= videoBanksCache.length || !b) return;
                const cleanName = String(b.name || PREMAPPED_VIDEO_BANKS[i]?.name || `Bank ${i + 1}`)
                    .replace(/^Bank\s*\d+\s*:\s*/i, '')
                    .replace(/^[📁✨🎬]+\s*/u, '')
                    .trim() || PREMAPPED_VIDEO_BANKS[i]?.name || `Bank ${i + 1}`;
                videoBanksCache[i] = {
                    id: i,
                    name: cleanName,
                    folderPath: b.folderPath || videoBanksCache[i].folderPath,
                    videos: Array.isArray(b.videos) ? b.videos : videoBanksCache[i].videos
                };
            });
        }
        if (Array.isArray(videos) && videos.length > 0) {
            const cleanName = String(bankName || videoBanksCache[safeIdx]?.name || `Bank ${safeIdx + 1}`)
                .replace(/^Bank\s*\d+\s*:\s*/i, '')
                .replace(/^[📁✨🎬]+\s*/u, '')
                .trim() || `Bank ${safeIdx + 1}`;
            videoBanksCache[safeIdx] = {
                id: safeIdx,
                name: cleanName,
                folderPath: folderPath || videoBanksCache[safeIdx]?.folderPath || '',
                videos
            };
        }
        return applyVideoBankToPadBank2(safeIdx, page, { persistAndBroadcast: true });
    }

    function loadConfig() {
        try {
            if (fs.existsSync(CONFIG_PATH)) {
                const parsed = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
                return sanitizeConfig(parsed);
            }
        } catch (err) {
            console.warn('[PadDeck] Could not load saved pad-deck-config.json, using defaults:', err.message);
        }
        return createDefaultPadDeckConfig();
    }

    function saveConfig(nextCfg) {
        config = sanitizeConfig(nextCfg);
        try {
            fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf8');
        } catch (err) {
            console.warn('[PadDeck] Failed to persist pad-deck-config.json:', err.message);
        }
        broadcast({ type: 'pad_deck_config', config, activeBank, vfxCatalog: getVfxCatalogPayload(), videoCatalog: getVideoCatalogSummary(), logoCatalog: { categories: LOGO_CATEGORIES } });
        return config;
    }

    function getVfxCatalogPayload() {
        return {
            categories: VFX_CATEGORIES.map((cat) => {
                let count = 0;
                if (cat.id === 'all') count = VFX_SCENE_CATALOG.length;
                else if (cat.id === 'favorites') count = (config.banks?.[0]?.pads || []).filter(p => p && p.type !== 'empty').length;
                else {
                    count = VFX_SCENE_CATALOG.filter(s => s.cats.includes(cat.id)).length + (cat.extraPads ? cat.extraPads.length : 0);
                }
                return {
                    id: cat.id,
                    name: cat.name,
                    icon: cat.icon,
                    color: cat.color,
                    count,
                    extraPads: cat.extraPads || []
                };
            }),
            scenes: VFX_SCENE_CATALOG.map((s) => ({
                ...s,
                thumbUrl: `/api/vfx/thumb/vfx/${s.id}`
            }))
        };
    }

    // Pre-generate static VFX scene thumbnails & auto-scan local video folders once at startup
    try {
        prewarmVfxThumbnails(VFX_SCENE_CATALOG.length);
        const b2Pads = config?.banks?.[1]?.pads || [];
        const b2NeedsThumbHydrate = b2Pads.some(p => p && p.type === 'video' && !p.thumbUrl);
        const shouldAutoFill = isBank2StillPlaceholder(config) || b2NeedsThumbHydrate;
        rescanVideoBanksOnDisk({
            bankIdx: 0,
            page: 0,
            forceApplyToBank2: shouldAutoFill,
            persistAndBroadcast: false
        });
        if (shouldAutoFill && videoBanksCache[0]?.videos?.length > 0) {
            try { fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf8'); } catch (_) {}
        }
    } catch (_) {}

    function getStatusPayload() {
        const lanIp = getLocalLanIp();
        const bridgeMeta = typeof getLiveBridgeMeta === 'function' ? getLiveBridgeMeta() : {};
        return {
            ok: true,
            lanIp,
            port,
            padUrl: `http://${lanIp}:${port}/pad`,
            apiBase: `http://${lanIp}:${port}/api/vfx`,
            activeBank,
            vfxCatalog: getVfxCatalogPayload(),
            videoCatalog: getVideoCatalogSummary(),
            logoCatalog: { categories: LOGO_CATEGORIES },
            liveState: {
                ...liveState,
                ...(bridgeMeta.bpm ? { bpm: bridgeMeta.bpm } : {}),
                ...(bridgeMeta.trackTitle ? { trackTitle: bridgeMeta.trackTitle } : {}),
                ...(bridgeMeta.trackArtist ? { trackArtist: bridgeMeta.trackArtist } : {})
            },
            config
        };
    }

    function triggerPad(bankNum, slotNum) {
        const bankCount = Math.max(1, config.banks.length || 4);
        const bIdx = Math.max(1, Math.min(bankCount, parseInt(bankNum, 10) || activeBank)) - 1;
        const sIdx = Math.max(1, Math.min(16, parseInt(slotNum, 10) || 1)) - 1;
        const bank = config.banks[bIdx];
        const pad = bank?.pads?.[sIdx];
        if (!pad) return { ok: false, error: 'Pad not found' };
        broadcast({
            type: 'pad_deck_trigger',
            bank: bIdx + 1,
            slot: sIdx + 1,
            pad
        });
        return { ok: true, bank: bIdx + 1, slot: sIdx + 1, pad };
    }

    function triggerDirectAction(padPayload) {
        broadcast({
            type: 'pad_deck_trigger',
            bank: activeBank,
            slot: 0,
            pad: padPayload
        });
        return { ok: true, pad: padPayload };
    }

    function setCorsHeaders(res, contentType = 'application/json') {
        res.writeHead(200, {
            'Content-Type': contentType,
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type',
            'Cache-Control': 'no-store'
        });
    }

    function readJsonBody(req) {
        return new Promise((resolve, reject) => {
            let body = '';
            req.on('data', (chunk) => {
                body += chunk;
                if (body.length > 512 * 1024) {
                    reject(new Error('Payload too large'));
                }
            });
            req.on('end', () => {
                try {
                    resolve(body ? JSON.parse(body) : {});
                } catch (e) {
                    reject(e);
                }
            });
            req.on('error', reject);
        });
    }

    async function handleHttpRequest(req, res, reqUrl) {
        const pathname = reqUrl.pathname;

        // CORS preflight for /api/vfx/*
        if (req.method === 'OPTIONS' && pathname.startsWith('/api/vfx')) {
            res.writeHead(204, {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type'
            });
            res.end();
            return true;
        }

        // Serve standalone iPad / Mobile Touch Deck HTML page
        if (pathname === '/pad' || pathname === '/pad/' || pathname === '/touchpad' || pathname === '/touchpad/') {
            try {
                const html = fs.readFileSync(TOUCH_UI_PATH, 'utf8');
                res.writeHead(200, {
                    'Content-Type': 'text/html; charset=utf-8',
                    'Cache-Control': 'no-store'
                });
                res.end(html);
            } catch (err) {
                res.writeHead(500, { 'Content-Type': 'text/plain' });
                res.end('Pad Deck UI missing: ' + err.message);
            }
            return true;
        }

        // GET /api/vfx/thumb/vfx/:fxId — disk-cached static thumbnail for any 3D VFX Scene
        const vfxThumbMatch = pathname.match(/^\/api\/vfx\/thumb\/vfx\/(\d+)\/?$/);
        if (vfxThumbMatch) {
            try {
                const resThumb = getOrGenerateVfxThumbnail(vfxThumbMatch[1]);
                res.writeHead(200, {
                    'Content-Type': resThumb.contentType,
                    'Access-Control-Allow-Origin': '*',
                    'Cache-Control': 'public, max-age=604800, immutable'
                });
                res.end(resThumb.buffer);
            } catch (err) {
                res.writeHead(500, { 'Content-Type': 'text/plain' });
                res.end('VFX thumbnail error: ' + err.message);
            }
            return true;
        }

        // GET /api/vfx/thumb/video?file=... — disk-cached hardware JPEG thumbnail for local videos
        if (pathname === '/api/vfx/thumb/video') {
            try {
                const fileParam = reqUrl.searchParams.get('file') || '';
                const resThumb = await getOrGenerateVideoThumbnail(fileParam);
                if (resThumb.etag && req.headers['if-none-match'] === resThumb.etag) {
                    res.writeHead(304, {
                        'Access-Control-Allow-Origin': '*',
                        'Cache-Control': 'public, max-age=604800, immutable',
                        'ETag': resThumb.etag
                    });
                    res.end();
                    return true;
                }
                const headers = {
                    'Content-Type': resThumb.contentType,
                    'Access-Control-Allow-Origin': '*',
                    'Cache-Control': resThumb.cached ? 'public, max-age=604800, immutable' : 'public, max-age=60'
                };
                if (resThumb.etag) headers['ETag'] = resThumb.etag;
                res.writeHead(200, headers);
                res.end(resThumb.buffer);
            } catch (err) {
                res.writeHead(500, { 'Content-Type': 'text/plain' });
                res.end('Video thumbnail error: ' + err.message);
            }
            return true;
        }

        // GET / POST /api/vfx/pads — fetch or save full 4x16 pad config
        if (pathname === '/api/vfx/pads') {
            if (req.method === 'POST' || req.method === 'PUT') {
                try {
                    const body = await readJsonBody(req);
                    const saved = saveConfig(body.config || body);
                    setCorsHeaders(res);
                    res.end(JSON.stringify({ ok: true, config: saved }));
                } catch (err) {
                    res.writeHead(400, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
                    res.end(JSON.stringify({ ok: false, error: err.message }));
                }
                return true;
            }
            setCorsHeaders(res);
            res.end(JSON.stringify(getStatusPayload()));
            return true;
        }

        // GET /api/vfx/pads/reset — restore factory default 4x16 layout
        if (pathname === '/api/vfx/pads/reset') {
            const saved = saveConfig(createDefaultPadDeckConfig());
            setCorsHeaders(res);
            res.end(JSON.stringify({ ok: true, config: saved }));
            return true;
        }

        // GET /api/vfx/status — live status for Stream Deck / Bitfocus Companion
        if (pathname === '/api/vfx/status') {
            const payload = getStatusPayload();
            delete payload.config;
            setCorsHeaders(res);
            res.end(JSON.stringify(payload));
            return true;
        }

        // GET /api/vfx/bank/:bank (1..5, next, prev)
        const bankMatch = pathname.match(/^\/api\/vfx\/bank\/([^/]+)\/?$/);
        if (bankMatch) {
            const bankCount = Math.max(1, config.banks.length || 5);
            const rawBank = bankMatch[1].toLowerCase();
            if (rawBank === 'next') {
                activeBank = (activeBank % bankCount) + 1;
            } else if (rawBank === 'prev') {
                activeBank = ((activeBank - 2 + bankCount) % bankCount) + 1;
            } else {
                const n = parseInt(rawBank, 10);
                if (n >= 1 && n <= bankCount) activeBank = n;
            }
            broadcast({ type: 'pad_deck_bank', activeBank });
            setCorsHeaders(res);
            res.end(JSON.stringify({ ok: true, activeBank, bankName: config.banks[activeBank - 1]?.name }));
            return true;
        }

        // GET /api/vfx/pad/:bank/:slot (1-indexed bank 1..4, slot 1..16)
        const padBankSlotMatch = pathname.match(/^\/api\/vfx\/pad\/(\d+)\/(\d+)\/?$/);
        if (padBankSlotMatch) {
            const result = triggerPad(padBankSlotMatch[1], padBankSlotMatch[2]);
            setCorsHeaders(res);
            res.end(JSON.stringify(result));
            return true;
        }

        // GET /api/vfx/pad/:slot (1-indexed slot 1..16 on activeBank)
        const padSlotMatch = pathname.match(/^\/api\/vfx\/pad\/(\d+)\/?$/);
        if (padSlotMatch) {
            const result = triggerPad(activeBank, padSlotMatch[1]);
            setCorsHeaders(res);
            res.end(JSON.stringify(result));
            return true;
        }

        // GET /api/vfx/scene/:id (1-indexed 1..25 by default, or ?zero=1 for 0-indexed)
        const sceneMatch = pathname.match(/^\/api\/vfx\/scene\/([^/]+)\/?$/);
        if (sceneMatch) {
            const rawId = sceneMatch[1].toLowerCase();
            let result;
            if (rawId === 'next') {
                result = triggerDirectAction({ type: 'action', action: 'scene_next', label: 'Next Scene' });
            } else if (rawId === 'prev') {
                result = triggerDirectAction({ type: 'action', action: 'scene_prev', label: 'Prev Scene' });
            } else {
                const parsed = parseInt(rawId, 10);
                const zeroIndexed = reqUrl.searchParams.get('zero') === '1' ? parsed : Math.max(0, parsed - 1);
                result = triggerDirectAction({ type: 'scene', value: zeroIndexed, label: `Scene ${zeroIndexed + 1}` });
            }
            setCorsHeaders(res);
            res.end(JSON.stringify(result));
            return true;
        }

        // GET /api/vfx/videos/rescan?bank=0&page=0 — rescan all 10 Mac video folders & populate Pad Deck Bank 2
        if (pathname === '/api/vfx/videos/rescan') {
            const bankParam = reqUrl.searchParams.get('bank');
            const pageParam = parseInt(reqUrl.searchParams.get('page') || '0', 10) || 0;
            const bankIdx = bankParam !== null && bankParam !== '' ? parseInt(bankParam, 10) : null;
            const result = rescanVideoBanksOnDisk({
                bankIdx: Number.isNaN(bankIdx) ? null : bankIdx,
                page: pageParam,
                forceApplyToBank2: true,
                persistAndBroadcast: true
            });
            setCorsHeaders(res);
            res.end(JSON.stringify(result));
            return true;
        }

        // POST /api/vfx/videos/sync-bank — receive scanned video bank(s) from Console & populate Pad Deck Bank 2
        if (pathname === '/api/vfx/videos/sync-bank' && (req.method === 'POST' || req.method === 'PUT')) {
            try {
                const body = await readJsonBody(req);
                const result = syncVideoBankFromConsole(body || {});
                setCorsHeaders(res);
                res.end(JSON.stringify(result));
            } catch (err) {
                res.writeHead(400, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
                res.end(JSON.stringify({ ok: false, error: err.message }));
            }
            return true;
        }

        // GET /api/vfx/videos/bank/:idx?page=0 — switch Pad Deck Bank 2 to a specific video folder bank / page
        const videoBankSelectMatch = pathname.match(/^\/api\/vfx\/videos\/bank\/(\d+)\/?$/);
        if (videoBankSelectMatch) {
            const bIdx = parseInt(videoBankSelectMatch[1], 10) || 0;
            const pageParam = parseInt(reqUrl.searchParams.get('page') || '0', 10) || 0;
            if (!videoBanksCache[bIdx] || videoBanksCache[bIdx].videos.length === 0) {
                rescanVideoBanksOnDisk({ bankIdx: bIdx, page: pageParam, forceApplyToBank2: true, persistAndBroadcast: true });
            } else {
                applyVideoBankToPadBank2(bIdx, pageParam, { persistAndBroadcast: true });
            }
            setCorsHeaders(res);
            res.end(JSON.stringify({
                ok: true,
                bankIdx: activeVideoBankIdx,
                page: activeVideoPage,
                videoCatalog: getVideoCatalogSummary(),
                config
            }));
            return true;
        }

        // GET /api/vfx/video?bank=0&index=0 or ?name=...
        if (pathname === '/api/vfx/video') {
            const bankIdx = parseInt(reqUrl.searchParams.get('bank') || '0', 10) || 0;
            const vidIdx = parseInt(reqUrl.searchParams.get('index') || '0', 10) || 0;
            const name = reqUrl.searchParams.get('name') || '';
            const result = triggerDirectAction({
                type: 'video',
                bankIdx,
                vidIdx,
                title: name,
                label: name || `Video ${vidIdx + 1}`
            });
            setCorsHeaders(res);
            res.end(JSON.stringify(result));
            return true;
        }

        // GET /api/vfx/action/:action?value=... (or /api/vfx/macro/:action)
        const actionMatch = pathname.match(/^\/api\/vfx\/(?:action|macro)\/([^/]+)\/?$/);
        if (actionMatch) {
            const action = decodeURIComponent(actionMatch[1]);
            const value = reqUrl.searchParams.get('value');
            const result = triggerDirectAction({
                type: 'action',
                action,
                value: value !== null ? value : undefined,
                label: action
            });
            setCorsHeaders(res);
            res.end(JSON.stringify(result));
            return true;
        }

        return false;
    }

    function handleWsConnect(ws) {
        try {
            ws.send(JSON.stringify({
                type: 'pad_deck_init',
                ...getStatusPayload()
            }));
        } catch (_) {}
    }

    function handleWsMessage(ws, msg) {
        if (!msg || !msg.type) return false;
        if (msg.type === 'pad_deck_get') {
            handleWsConnect(ws);
            return true;
        }
        if (msg.type === 'pad_deck_save' && msg.config) {
            saveConfig(msg.config);
            return true;
        }
        if (msg.type === 'pad_deck_rescan_videos') {
            rescanVideoBanksOnDisk({
                bankIdx: msg.bankIdx !== undefined ? msg.bankIdx : null,
                page: msg.page || 0,
                forceApplyToBank2: true,
                persistAndBroadcast: true
            });
            return true;
        }
        if (msg.type === 'pad_deck_select_video_bank') {
            const targetIdx = Number(msg.bankIdx) || 0;
            const targetPage = Number(msg.page) || 0;
            if (!videoBanksCache[targetIdx] || videoBanksCache[targetIdx].videos.length === 0) {
                rescanVideoBanksOnDisk({ bankIdx: targetIdx, page: targetPage, forceApplyToBank2: true, persistAndBroadcast: true });
            } else {
                applyVideoBankToPadBank2(targetIdx, targetPage, { persistAndBroadcast: true });
            }
            return true;
        }
        if (msg.type === 'pad_deck_trigger') {
            if (msg.pad && typeof msg.pad === 'object') {
                broadcast({
                    type: 'pad_deck_trigger',
                    bank: msg.bank || activeBank,
                    slot: msg.slot || 0,
                    pad: msg.pad
                });
            } else if (msg.bank && msg.slot) {
                triggerPad(msg.bank, msg.slot);
            }
            return true;
        }
        if (msg.type === 'pad_live_state' && msg.state && typeof msg.state === 'object') {
            liveState = { ...liveState, ...msg.state };
            relayToOthers(ws, { type: 'pad_live_state', state: liveState });
            return true;
        }
        return false;
    }

    return {
        handleHttpRequest,
        handleWsConnect,
        handleWsMessage,
        getStatusPayload,
        triggerPad
    };
}
