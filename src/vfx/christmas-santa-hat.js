// =============================================================================
// CHRISTMAS SANTA HAT TEXTURE & DJ LOGO RIG (src/vfx/christmas-santa-hat.js)
//
// Shared plush crimson-velvet Santa Hat renderer used by:
//   1. European Alpine Red Squirrels in Ski Village (FX 28)
//   2. The active DJ Logo (`jkmclaren`) automatically on all Christmas scenes
//      (FX 25, 26, 27, 28, 29, 30, 31, 38)
//
// Baked ONCE into a crisp 256x256 RGBA CanvasTexture -> 1 draw call, 0 per-frame
// GC or CanvasTexture uploads (locked 60 FPS!).
// =============================================================================

import * as THREE from 'three';

const CHRISTMAS_FX_SET = new Set([25, 26, 27, 28, 29, 30, 31, 38]);

export function isChristmasSceneIndex(fxIndex) {
    return CHRISTMAS_FX_SET.has(fxIndex);
}

/**
 * Draws a rich, plush crimson-velvet Santa Hat with drooping tail, shaded
 * velvet folds, fluffy scalloped white faux-fur cuff, and snowball pom-pom.
 *
 * Coordinate convention:
 *   - (cx, cy) is the center of the bottom edge of the white fur brim
 *     (the exact contact point where the hat rests on a head or letter!).
 *   - `width` is the total width of the white fur brim in canvas pixels.
 *   - `tiltRad` rotates the hat around (cx, cy).
 *   - `flipX`: false = red tip & pom-pom droop to the LEFT; true = droop RIGHT.
 */
export function drawSantaHat(ctx, cx, cy, width, tiltRad = 0, flipX = false) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tiltRad);
    if (flipX) ctx.scale(-1, 1);

    const w = width;
    const h = width * 0.92;
    const halfW = w * 0.5;

    // 1. Subtle contact drop-shadow beneath the white fur cuff for crisp 3D grounding
    ctx.fillStyle = 'rgba(18, 6, 8, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, h * 0.04, halfW * 0.96, h * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Plush Crimson Velvet Crown & Playfully Drooping Tail (droops toward -X)
    const velvetGrad = ctx.createLinearGradient(halfW * 0.45, -h * 0.85, -halfW * 0.72, -h * 0.05);
    velvetGrad.addColorStop(0.0, '#ff3547');
    velvetGrad.addColorStop(0.32, '#dc142c');
    velvetGrad.addColorStop(0.72, '#a8091e');
    velvetGrad.addColorStop(1.0, '#6e0514');

    ctx.fillStyle = velvetGrad;
    ctx.beginPath();
    // Right base of crown -> graceful high dome -> curving over to drooping tip on the left
    ctx.moveTo(halfW * 0.84, -h * 0.08);
    ctx.bezierCurveTo(
        halfW * 0.78, -h * 0.68,
        halfW * 0.16, -h * 1.02,
        -halfW * 0.32, -h * 0.84
    );
    ctx.bezierCurveTo(
        -halfW * 0.76, -h * 0.68,
        -halfW * 1.02, -h * 0.30,
        -halfW * 1.06, -h * 0.04
    );
    // Underside of drooping tail back up to left edge of cuff
    ctx.bezierCurveTo(
        -halfW * 0.82, -h * 0.14,
        -halfW * 0.66, -h * 0.34,
        -halfW * 0.56, -h * 0.42
    );
    ctx.bezierCurveTo(
        -halfW * 0.68, -h * 0.24,
        -halfW * 0.78, -h * 0.12,
        -halfW * 0.82, -h * 0.08
    );
    ctx.closePath();
    ctx.fill();

    // Soft velvet crease shadow where the hat folds over to droop
    ctx.strokeStyle = 'rgba(72, 2, 12, 0.52)';
    ctx.lineWidth = Math.max(1.2, w * 0.036);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-halfW * 0.54, -h * 0.42);
    ctx.quadraticCurveTo(-halfW * 0.20, -h * 0.58, halfW * 0.12, -h * 0.46);
    ctx.stroke();

    // Plush specular velvet sheen along the upper sunlit dome
    const sheenGrad = ctx.createRadialGradient(
        halfW * 0.18, -h * 0.62, w * 0.02,
        halfW * 0.12, -h * 0.54, w * 0.42
    );
    sheenGrad.addColorStop(0.0, 'rgba(255, 175, 180, 0.58)');
    sheenGrad.addColorStop(0.55, 'rgba(255, 92, 108, 0.18)');
    sheenGrad.addColorStop(1.0, 'rgba(255, 50, 70, 0.0)');
    ctx.fillStyle = sheenGrad;
    ctx.beginPath();
    ctx.ellipse(halfW * 0.14, -h * 0.58, w * 0.34, h * 0.22, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Thin crisp rim highlight along top edge so hat pops against dark night sky
    ctx.strokeStyle = 'rgba(255, 165, 172, 0.55)';
    ctx.lineWidth = Math.max(0.9, w * 0.02);
    ctx.beginPath();
    ctx.moveTo(halfW * 0.76, -h * 0.24);
    ctx.bezierCurveTo(halfW * 0.64, -h * 0.72, halfW * 0.12, -h * 0.96, -halfW * 0.34, -h * 0.80);
    ctx.stroke();

    // 3. Fluffy Snow-White Pom-Pom dangling from the drooping left tip
    const pomX = -halfW * 1.06;
    const pomY = h * 0.02;
    const pomR = w * 0.19;

    // Soft cool shadow underside on pom-pom
    ctx.fillStyle = '#d4e2f2';
    ctx.beginPath();
    ctx.arc(pomX + pomR * 0.08, pomY + pomR * 0.12, pomR * 0.98, 0, Math.PI * 2);
    ctx.fill();

    // Fluffy outer pom-pom puffs
    const pomPuffs = 8;
    ctx.fillStyle = '#f8fbff';
    for (let i = 0; i < pomPuffs; i++) {
        const a = (i / pomPuffs) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(
            pomX + Math.cos(a) * pomR * 0.44,
            pomY + Math.sin(a) * pomR * 0.44,
            pomR * 0.58,
            0,
            Math.PI * 2
        );
        ctx.fill();
    }
    const pomGrad = ctx.createRadialGradient(
        pomX - pomR * 0.24, pomY - pomR * 0.26, pomR * 0.08,
        pomX, pomY, pomR
    );
    pomGrad.addColorStop(0.0, '#ffffff');
    pomGrad.addColorStop(0.68, '#eef4fb');
    pomGrad.addColorStop(1.0, '#c6d6ea');
    ctx.fillStyle = pomGrad;
    ctx.beginPath();
    ctx.arc(pomX, pomY, pomR * 0.88, 0, Math.PI * 2);
    ctx.fill();

    // 4. Plush Scalloped White Faux-Fur Brim Cuff hugging the base
    const cuffH = h * 0.27;
    const cuffY = -cuffH * 0.32;

    // Cool plush underside shadow strip
    ctx.fillStyle = '#c5d5e8';
    ctx.beginPath();
    ctx.roundRect(-halfW * 0.98, cuffY - cuffH * 0.36, w * 0.98, cuffH * 0.96, cuffH * 0.48);
    ctx.fill();

    // Fluffy overlapping fur puffs across the cuff
    const cuffPuffs = 9;
    const cuffGrad = ctx.createLinearGradient(0, cuffY - cuffH * 0.65, 0, cuffY + cuffH * 0.55);
    cuffGrad.addColorStop(0.0, '#ffffff');
    cuffGrad.addColorStop(0.62, '#f3f7fc');
    cuffGrad.addColorStop(1.0, '#d2e0f0');
    ctx.fillStyle = cuffGrad;

    for (let i = 0; i < cuffPuffs; i++) {
        const u = i / (cuffPuffs - 1);
        const px = -halfW * 0.88 + u * (w * 0.88);
        const arch = Math.sin(u * Math.PI) * (cuffH * 0.16);
        const r = cuffH * (0.50 + ((i % 2 === 0) ? 0.08 : -0.02));
        ctx.beginPath();
        ctx.arc(px, cuffY - arch, r, 0, Math.PI * 2);
        ctx.fill();
    }

    // Bright upper fur-edge highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.90)';
    for (let i = 0; i < 6; i++) {
        const u = (i + 0.5) / 6;
        const px = -halfW * 0.74 + u * (w * 0.74);
        const arch = Math.sin(u * Math.PI) * (cuffH * 0.18);
        ctx.beginPath();
        ctx.ellipse(px, cuffY - arch - cuffH * 0.22, cuffH * 0.34, cuffH * 0.18, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.restore();
}

/**
 * Bakes the crisp 256x256 RGBA DJ Logo Santa Hat CanvasTexture ONCE at init.
 * Anchor point (bottom-center of fur cuff) maps to normalized UV (0.56, 0.30)
 * -> mesh local offset (-0.06, +0.20) so it perches snugly on the top of "j"!
 */
export function createSantaHatTexture() {
    const W = 256;
    const H = 256;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, W, H);

    // Draw hat centered slightly right of canvas center so the drooping left pom-pom has full margin!
    drawSantaHat(ctx, 148, 192, 134, -0.22, false);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
}

/**
 * Modular 3D Christmas Santa Hat attachment mounted inside the DJ Logo's `logoPivot`.
 * Automatically tracks the DJ Logo's position, scale, bass pulse, transitions, and spin,
 * and shows ONLY on Christmas VFX scenes (FX 25..31, 38).
 */
export function createLogoSantaHatRig(logoPivot) {
    const hatTex = createSantaHatTexture();
    const hatMat = new THREE.MeshBasicMaterial({
        map: hatTex,
        transparent: true,
        opacity: 1.0,
        depthTest: false,
        depthWrite: false,
        fog: false,
        side: THREE.DoubleSide
    });

    const hatMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), hatMat);
    hatMesh.renderOrder = 10001;
    hatMesh.frustumCulled = false;
    hatMesh.visible = false;

    if (logoPivot) {
        logoPivot.add(hatMesh);
    }

    // Exact anchor for the "j" ascender/dot on `jkmclaren_shock.mp4` (measured from video frame:
    // j centerU = -0.430, topV = +0.119) — perched jauntily right on the top-left of the "j"!
    const ANCHOR_U = -0.422;
    const ANCHOR_V = 0.145;

    function update({
        visible = false,
        isChristmas = false,
        wBase = 4.8,
        hBase = 3.0,
        cosSpin = 1.0,
        rotX = 0,
        rotY = 0,
        rotZ = 0,
        opacity = 1.0,
        elapsedTime = 0,
        bassPop = 0,
        transient = 0,
        logoMode = 'hologram'
    }) {
        const shouldShow = Boolean(visible && isChristmas && logoMode !== 'backdrop' && opacity > 0.02);
        hatMesh.visible = shouldShow;
        if (!shouldShow) return;

        // Keep crisp square aspect ratio for the hat regardless of wide wordmark aspect ratio
        const hatSize = Math.max(0.32, hBase * 0.44);
        const bobY = Math.sin(elapsedTime * 3.2) * (hatSize * 0.022) + (transient * hatSize * 0.045);
        const swayZ = Math.sin(elapsedTime * 2.4) * 0.045 + (bassPop * 0.065);

        // Position in logoPivot local coordinates (respects center horizontal spin foreshortening!)
        const localX = (ANCHOR_U * wBase) * cosSpin - (hatSize * 0.08 * Math.sign(cosSpin || 1));
        const localY = (ANCHOR_V * hBase) + (hatSize * 0.21) + bobY;

        // If the logo is orbiting in 3D (rotY != 0), rotate the anchor around Y cleanly
        if (Math.abs(rotY) > 0.001) {
            const cY = Math.cos(rotY);
            const sY = Math.sin(rotY);
            hatMesh.position.set(localX * cY, localY, -localX * sY + 0.04);
        } else {
            hatMesh.position.set(localX, localY, 0.04);
        }

        hatMesh.scale.set(hatSize * (Math.abs(cosSpin) > 0.001 ? cosSpin : 0.001), hatSize, 1);
        hatMesh.rotation.order = 'YXZ';
        hatMesh.rotation.set(rotX, rotY, rotZ + swayZ);
        hatMat.opacity = Math.min(1.0, opacity);
    }

    return {
        mesh: hatMesh,
        update
    };
}
