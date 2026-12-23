#!/usr/bin/env node
// =============================================================================
// DJ VFX STUDIO — 60 FPS WEBGL SCENE PERFORMANCE AUDITOR (scene-perf-auditor)
// Runs automated static performance guardrails across every modular VFX scene
// in src/vfx/*.js and src/effects.js so newly created scenes never ship with
// frame-stuttering anti-patterns:
//   1. Per-frame GC allocations inside update() (new THREE.Vector3/Color/etc.)
//   2. Oversized / unthrottled dynamic CanvasTexture uploads (gl.texImage2D stalls)
//   3. Draw-call explosions (loops creating >24 individual THREE.Mesh instances)
//   4. Large CPU particle position buffer uploads (use GPU vertex shaders!)
//   5. Excessive dynamic PointLights / real-time shadow maps
//   6. Renderer pixelRatio cap & audio/RAF hygiene in src/effects.js
// =============================================================================

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

let passCount = 0;
let warnCount = 0;
let failCount = 0;
const failures = [];
const warnings = [];

function pass(scope, msg) {
    passCount++;
    console.log(`  ✅ [${scope}] ${msg}`);
}

function warn(scope, msg) {
    warnCount++;
    warnings.push(`[${scope}] ${msg}`);
    console.warn(`  ⚠️  [${scope}] ${msg}`);
}

function fail(scope, msg) {
    failCount++;
    failures.push(`[${scope}] ${msg}`);
    console.error(`  ❌ [${scope}] ${msg}`);
}

// Helper: Extract the body of `function update(...) { ... }` via balanced braces
function extractFunctionBody(src, fnName) {
    const re = new RegExp(`function\\s+${fnName}\\s*\\([^)]*\\)\\s*\\{`);
    const m = re.exec(src);
    if (!m) return null;
    let depth = 1;
    let i = m.index + m[0].length;
    while (i < src.length && depth > 0) {
        const ch = src[i];
        if (ch === '{') depth++;
        else if (ch === '}') depth--;
        i++;
    }
    return src.slice(m.index + m[0].length, i - 1);
}

console.log('\n' + '='.repeat(70));
console.log('🚀 DJ VFX STUDIO — 60 FPS WEBGL SCENE PERFORMANCE AUDITOR');
console.log('='.repeat(70));

const vfxDir = path.join(ROOT, 'src/vfx');
const vfxFiles = fs.readdirSync(vfxDir)
    .filter(f => f.endsWith('.js') && !f.startsWith('textures-') && f !== 'shaders.js' && f !== 'deck-hud-renderer.js' && f !== 'guest-logo-rig.js' && f !== 'ski-village-folie-dancers.js')
    .sort();

console.log(`\n🎬 Auditing ${vfxFiles.length} Modular VFX Scene Engines in src/vfx/...\n`);

for (const file of vfxFiles) {
    const rel = `src/vfx/${file}`;
    const src = fs.readFileSync(path.join(vfxDir, file), 'utf8');
    const updateBody = extractFunctionBody(src, 'update');

    console.log(`  ▸ Inspecting ${rel}`);

    // 1. Hot-Loop GC Allocation Check inside update()
    if (updateBody) {
        const gcMatches = updateBody.match(/\bnew\s+THREE\.(Vector2|Vector3|Vector4|Color|Matrix3|Matrix4|Quaternion|Euler|Box3)\s*\(/g) || [];
        if (gcMatches.length === 0) {
            pass(file, 'Zero per-frame THREE math object GC allocations in update()');
        } else {
            fail(file, `Found ${gcMatches.length} per-frame allocation(s) in update(): ${[...new Set(gcMatches)].join(', ')} — pre-allocate scratch objects outside update()`);
        }
    } else {
        warn(file, 'No standard `function update(...)` found to audit hot-loop allocations');
    }

    // 2. Dynamic CanvasTexture Upload Bandwidth, Throttle & Mipmap Check
    // Identify CanvasTexture variable names declared in this file so geometry attribute updates don't false-positive
    const canvasTexNames = [];
    const ctRe = /(?:const|let|var)\s+(\w+)\s*=\s*new\s+THREE\.CanvasTexture\s*\(/g;
    let ctm;
    while ((ctm = ctRe.exec(src)) !== null) canvasTexNames.push(ctm[1]);
    const hasDynamicCanvasUpload = canvasTexNames.some(
        (name) => new RegExp(`\\b${name}\\.needsUpdate\\s*=\\s*true`).test(updateBody || '')
    );
    if (hasDynamicCanvasUpload) {
        // Check if dynamic canvas dimensions are reasonable (flag > 900k pixels e.g. 1536x1024 = 1.57M px!)
        const canvasDims = [];
        const dimRe = /(\w+)\.width\s*=\s*(\d+);\s*\n\s*\1\.height\s*=\s*(\d+);/g;
        let dm;
        while ((dm = dimRe.exec(src)) !== null) {
            const name = dm[1];
            const w = Number(dm[2]);
            const h = Number(dm[3]);
            // Only evaluate canvases whose texture is uploaded dynamically inside update()
            const isDynamic = /windows|dynamic|live|clock|hud|scroll|snowFloor/i.test(name) ||
                new RegExp(`${name.replace(/Canvas$/i, '')}\\w*\\.needsUpdate\\s*=\\s*true`, 'i').test(updateBody || '');
            if (isDynamic) canvasDims.push({ name, w, h, px: w * h });
        }
        const oversized = canvasDims.filter(c => c.px > 800000);
        if (oversized.length > 0) {
            fail(file, `Oversized dynamic CanvasTexture upload in update(): ${oversized.map(c => `${c.name} (${c.w}x${c.h} = ${(c.px * 4 / 1048576).toFixed(1)} MB/upload)`).join(', ')} — keep dynamic canvases <= 800k px (~3MB) and throttle >= 66ms`);
        } else {
            const hasThrottle = /(performance\.now\(\)|last\w*Ms|elapsedTime\s*-\s*last|>= 6\d|>= 8\d|>= 100|accum|timer)/i.test(updateBody || '');
            if (hasThrottle) {
                pass(file, 'Dynamic CanvasTexture upload is sized efficiently & frame-throttled');
            } else {
                warn(file, 'Dynamic CanvasTexture upload in update() may benefit from an explicit ms throttle (10–15 FPS)');
            }
        }
        // Guardrail: Dynamic CanvasTextures updated at runtime MUST disable mipmap regeneration
        // to avoid macOS Metal/ANGLE gl.generateMipmap() stalls on every needsUpdate = true!
        if (/\.generateMipmaps\s*=\s*false/.test(src)) {
            pass(file, 'Dynamic CanvasTexture disables generateMipmaps (zero GPU mipmap rebuild stalls)');
        } else {
            fail(file, 'Dynamic CanvasTexture updated in update() is missing `tex.generateMipmaps = false` + `THREE.LinearFilter` — causes severe macOS Metal/ANGLE FPS drops!');
        }
    } else {
        pass(file, 'No heavy per-frame CanvasTexture GPU uploads in update()');
    }

    // 3. Draw-Call Explosion Guard (loops instantiating >24 separate THREE.Mesh objects)
    const meshLoopRe = /for\s*\(\s*let\s+\w+\s*=\s*0\s*;\s*\w+\s*<\s*(\d+)\s*;[\s\S]{0,420}?new\s+THREE\.Mesh\s*\(/g;
    const heavyLoops = [];
    let lm;
    while ((lm = meshLoopRe.exec(src)) !== null) {
        const count = Number(lm[1]);
        if (count > 24) heavyLoops.push(count);
    }
    if (heavyLoops.length === 0) {
        pass(file, 'Draw-call budget healthy (no loops spawning >24 unbatched THREE.Mesh draw calls)');
    } else {
        fail(file, `Unbatched draw-call loop(s) creating ${heavyLoops.join(', ')} individual THREE.Mesh objects — batch with THREE.Points or THREE.InstancedMesh!`);
    }

    // 4. Real-time Shadow Map & Excessive Dynamic PointLights Check
    const pointLightCount = (src.match(/new\s+THREE\.(PointLight|SpotLight)\s*\(/g) || []).length;
    const shadowCasterCount = (src.match(/\.castShadow\s*=\s*true/g) || []).length;
    if (pointLightCount <= 5 && shadowCasterCount === 0) {
        pass(file, `Lighting budget healthy (${pointLightCount} Point/SpotLights, 0 real-time shadow maps)`);
    } else if (shadowCasterCount > 0) {
        fail(file, `Found ${shadowCasterCount} real-time castShadow=true assignments — use baked/painterly shadows for 60 FPS!`);
    } else {
        warn(file, `Scene creates ${pointLightCount} Point/SpotLights — consider keeping <= 5 for laptop GPUs`);
    }

    // 5. Large CPU Particle Position Upload Check inside update()
    if (updateBody && /attributes\.position\.needsUpdate\s*=\s*true/.test(updateBody)) {
        // Check if particle count looks large (>450) in a JS loop
        const hugeParticleLoop = /for\s*\([^)]*<\s*(?:[5-9]\d{2}|\d{4,}|layer\.count)/;
        if (hugeParticleLoop.test(updateBody)) {
            warn(file, 'CPU-side particle buffer upload detected in update() — prefer GPU vertex shader for >450 particles');
        } else {
            pass(file, 'Small dynamic particle trail buffer upload within 60 FPS budget');
        }
    } else {
        pass(file, 'Zero heavy CPU particle position buffer uploads in update()');
    }

    // 6. Fragment Shader ALU Guardrail (flag expensive exp(-pow(...)) or 3+ vnoise() calls)
    const fragMatches = [...src.matchAll(/fragmentShader\s*:\s*`([\s\S]*?)`/g)];
    if (fragMatches.length > 0) {
        let heavyShaderIssues = [];
        for (const fm of fragMatches) {
            const fragSrc = fm[1];
            if (/exp\s*\(\s*-\s*pow\s*\(/.test(fragSrc)) {
                heavyShaderIssues.push('exp(-pow(...)) in fragmentShader (use algebraic 1/(1+k2+0.42*k2*k2))');
            }
            const vnoiseCalls = (fragSrc.match(/\bvnoise\s*\(/g) || []).length;
            if (vnoiseCalls >= 3) {
                heavyShaderIssues.push(`${vnoiseCalls}x vnoise() calls in fragmentShader (use fast trig drift + early discard)`);
            }
        }
        if (heavyShaderIssues.length === 0) {
            pass(file, `Fragment shader ALU hygiene healthy (${fragMatches.length} custom shader(s) inspected)`);
        } else {
            fail(file, `Expensive fragment shader ALU detected: ${heavyShaderIssues.join('; ')}`);
        }
    }

    // 7. Hot Canvas2D Renderer Allocation Guardrail (no radial/linear gradient or shadowBlur spam inside dynamic redraws)
    if (hasDynamicCanvasUpload) {
        const dynamicDrawNames = ['draw', 'render', 'drawWalkers', 'drawParty', 'renderFrame', 'redraw'];
        let hotBody = updateBody || '';
        for (const fn of dynamicDrawNames) {
            const body = extractFunctionBody(src, fn);
            if (body) hotBody += '\n' + body;
        }
        const gradCount = (hotBody.match(/create(Radial|Linear)Gradient\s*\(/g) || []).length;
        const shadowBlurCount = (hotBody.match(/\.shadowBlur\s*=\s*[1-9]/g) || []).length;
        if (gradCount > 3 || shadowBlurCount > 0) {
            warn(file, `Dynamic Canvas2D redraw uses ${gradCount} gradient alloc(s) and ${shadowBlurCount} shadowBlur call(s) — prefer pre-baked textures or flat layered fills`);
        } else {
            pass(file, 'Dynamic Canvas2D redraw avoids heavy per-frame gradient/shadowBlur allocations');
        }
    }
}

// Also audit exported dynamic `render*` Canvas2D animators in textures-*.js
const textureFiles = fs.readdirSync(vfxDir).filter(f => f.startsWith('textures-') && f.endsWith('.js')).sort();
for (const file of textureFiles) {
    const src = fs.readFileSync(path.join(vfxDir, file), 'utf8');
    const renderFnRe = /export\s+function\s+(render\w+)\s*\(/g;
    let rm;
    while ((rm = renderFnRe.exec(src)) !== null) {
        const fnName = rm[1];
        const body = extractFunctionBody(src, fnName);
        if (!body) continue;
        const gradCount = (body.match(/create(Radial|Linear)Gradient\s*\(/g) || []).length;
        const clipCount = (body.match(/\.clip\s*\(\s*\)/g) || []).length;
        const shadowCount = (body.match(/\.shadowBlur\s*=\s*[1-9]/g) || []).length;
        if (gradCount > 4 || clipCount > 2 || shadowCount > 0) {
            warn(`${file}:${fnName}`, `Dynamic Canvas2D animator has ${gradCount} gradient(s), ${clipCount} clip(s), ${shadowCount} shadowBlur(s) — simplify for 60 FPS`);
        } else {
            pass(`${file}:${fnName}`, 'Dynamic Canvas2D animator avoids gradient/clip/shadowBlur allocation spam');
        }
    }
}

// -----------------------------------------------------------------------------
// 6. GLOBAL RENDERER & PIXEL RATIO GUARDRAILS (src/effects.js)
// -----------------------------------------------------------------------------
console.log('\n🖥️  Auditing Global WebGL Renderer Guardrails in src/effects.js...');
const effectsJs = fs.readFileSync(path.join(ROOT, 'src/effects.js'), 'utf8');

if (/getOptimalPixelRatio/.test(effectsJs) && /Math\.min\(dpr,\s*1\.25\)/.test(effectsJs)) {
    pass('renderer', 'Global renderer caps devicePixelRatio (<= 1.0x on >=1920px, <= 1.25x otherwise) for 60 FPS on Retina/4K');
} else {
    fail('renderer', 'Missing devicePixelRatio cap in src/effects.js — uncapped Retina DPR kills 60 FPS!');
}

if (/shadowsEnabled|shadowMap\.enabled\s*=\s*true/.test(effectsJs)) {
    warn('renderer', 'Global WebGL shadowMap is enabled — verify shadow map resolution is <= 1024');
} else {
    pass('renderer', 'Global shadowMap disabled (zero shadow-pass overhead)');
}

// -----------------------------------------------------------------------------
// SUMMARY
// -----------------------------------------------------------------------------
console.log('\n' + '='.repeat(70));
if (failCount === 0) {
    console.log(`🎉 ALL ${passCount} SCENE 60 FPS PERFORMANCE CHECKS PASSED!${warnCount > 0 ? ` (${warnCount} advisory warning(s))` : ''}`);
    if (warnings.length > 0) {
        for (const w of warnings) console.warn(`   • ${w}`);
    }
    console.log('='.repeat(70) + '\n');
    process.exit(0);
} else {
    console.error(`⚠️  PERFORMANCE AUDIT FAILED: ${failCount} failure(s), ${warnCount} warning(s), ${passCount} passed.`);
    for (const f of failures) console.error(`   • ${f}`);
    console.log('='.repeat(70) + '\n');
    process.exit(1);
}
