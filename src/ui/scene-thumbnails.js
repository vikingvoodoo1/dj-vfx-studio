// =========================================================================
// Procedural Live Animated Thumbnails for Scene Selection Grid (22 Scenes)
// =========================================================================
export function initSceneCardThumbnails() {
    const urlParams = new URLSearchParams(window.location.search);
    const isCleanOrObs = urlParams.get('clean') === 'true' || urlParams.get('mode') === 'stage' || urlParams.get('mode') === 'obs';
    if (isCleanOrObs) return;

    const thumbCanvases = document.querySelectorAll('.fx-card-thumb-canvas');
    if (!thumbCanvases.length) return;

    const hudEl = document.getElementById('hud');
    const paneFx = document.getElementById('pane-fx');

    // Pre-cache DOM & 2D contexts once instead of querying 600 times/sec
    const cachedThumbs = Array.from(thumbCanvases).map((canvas) => ({
        canvas,
        ctx: canvas.getContext('2d'),
        card: canvas.closest('.fx-pane-card'),
        fxId: parseInt(canvas.getAttribute('data-fx-thumb'), 10),
        w: canvas.width,
        h: canvas.height,
        inView: true
    })).filter(item => item.ctx);

    // Track ONLY cards actually visible inside #fx-pane-grid so off-screen cards consume 0% CPU/GPU!
    const fxGridEl = document.getElementById('fx-pane-grid');
    if (typeof IntersectionObserver === 'function' && fxGridEl) {
        const cardMap = new Map();
        cachedThumbs.forEach(item => {
            if (item.card) {
                item.inView = false;
                cardMap.set(item.card, item);
            }
        });
        const io = new IntersectionObserver((entries) => {
            for (let i = 0; i < entries.length; i++) {
                const it = cardMap.get(entries[i].target);
                if (it) it.inView = entries[i].isIntersecting;
            }
        }, { root: fxGridEl, rootMargin: '80px' });
        cardMap.forEach((_, cardEl) => io.observe(cardEl));
    }

    let frameCount = 0;
    let lastThumbDrawTime = 0;
    let batchCursor = 0;

    function renderThumbnails(timestamp) {
        requestAnimationFrame(renderThumbnails);

        // Consume 0% CPU when tab is hidden, HUD is hidden/collapsed, or pane-fx is not active
        if (document.hidden) return;
        if (hudEl && (hudEl.classList.contains('hidden') || hudEl.classList.contains('collapsed') || hudEl.style.display === 'none')) {
            return;
        }
        if (paneFx && !paneFx.classList.contains('active')) {
            return;
        }

        // Throttle to ~10 FPS & paint at most 6 visible cards per tick (eliminates main-thread & WebKit compositor jank!)
        if (timestamp - lastThumbDrawTime < 100) {
            return;
        }
        lastThumbDrawTime = timestamp;
        frameCount++;
        const t = frameCount * 0.11;

        let painted = 0;
        const total = cachedThumbs.length;
        for (let step = 0; step < total && painted < 6; step++) {
            const idx = (batchCursor + step) % total;
            const item = cachedThumbs[idx];
            const { ctx, card, fxId, w, h, inView } = item;
            if (!inView || (card && card.style.display === 'none')) continue;
            painted++;
            if (painted === 6) batchCursor = (idx + 1) % total;

            // Clear background
            ctx.fillStyle = '#06080d';
            ctx.fillRect(0, 0, w, h);

            switch (fxId) {
                case 0: {
                    // 📊 3D Studio EQ: 8 neon equalizer spectrum bars
                    const bars = 8;
                    const barW = (w - (bars + 1) * 3) / bars;
                    for (let i = 0; i < bars; i++) {
                        const barH = (Math.sin(t * 2.5 + i * 0.9) * 0.4 + 0.55) * (h - 8);
                        const x = 3 + i * (barW + 3);
                        const y = h - 3 - barH;
                        const grad = ctx.createLinearGradient(0, h, 0, 0);
                        grad.addColorStop(0, '#00ff88');
                        grad.addColorStop(0.6, '#00e1ff');
                        grad.addColorStop(1, '#ff0055');
                        ctx.fillStyle = grad;
                        ctx.fillRect(x, y, barW, barH);
                        // Peak dot
                        ctx.fillStyle = '#ffffff';
                        ctx.fillRect(x, Math.max(2, y - 2), barW, 1.5);
                    }
                    break;
                }
                case 1: {
                    // 🎯 Circular Spectrum: Radial pulsing rings & arcs
                    const cx = w / 2, cy = h / 2;
                    for (let r = 0; r < 3; r++) {
                        const radius = 6 + r * 7 + Math.sin(t * 3 + r) * 3;
                        ctx.beginPath();
                        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
                        ctx.strokeStyle = r === 0 ? '#00ffff' : (r === 1 ? '#00ff88' : '#ff00aa');
                        ctx.lineWidth = 1.4;
                        ctx.stroke();
                    }
                    // Center pulse
                    ctx.beginPath();
                    ctx.arc(cx, cy, 3, 0, Math.PI * 2);
                    ctx.fillStyle = '#ffffff';
                    ctx.fill();
                    break;
                }
                case 2: {
                    // 🌊 Fluid Wave Matrix: Sine wave mesh
                    ctx.strokeStyle = '#00e5ff';
                    ctx.lineWidth = 1.5;
                    ctx.beginPath();
                    for (let x = 0; x < w; x += 3) {
                        const y = h / 2 + Math.sin(x * 0.08 + t * 2) * 12 * Math.cos(t + x * 0.03);
                        if (x === 0) ctx.moveTo(x, y);
                        else ctx.lineTo(x, y);
                    }
                    ctx.stroke();
                    // Second harmonic
                    ctx.strokeStyle = 'rgba(255, 0, 128, 0.6)';
                    ctx.lineWidth = 1.0;
                    ctx.beginPath();
                    for (let x = 0; x < w; x += 3) {
                        const y = h / 2 + Math.sin(x * 0.12 - t * 2.5) * 8;
                        if (x === 0) ctx.moveTo(x, y);
                        else ctx.lineTo(x, y);
                    }
                    ctx.stroke();
                    break;
                }
                case 3: {
                    // 🔥 Hellfire Waveforms: Roaring fire waveform + center cursor + ember glow
                    const midY = h / 2;
                    for (let x = 0; x < w; x += 2) {
                        const amp = (Math.sin(x * 0.18 + t * 5) * 0.5 + 0.5) * 15;
                        const flameCol = x % 6 === 0 ? '#fffae0' : (x % 4 === 0 ? '#ffaa00' : '#ff3300');
                        ctx.fillStyle = flameCol;
                        ctx.fillRect(x, midY - amp, 1.6, amp * 2);
                    }
                    // Hellfire Playhead cursor
                    ctx.fillStyle = '#ffeedd';
                    ctx.shadowColor = '#ff6600';
                    ctx.shadowBlur = 6;
                    ctx.fillRect(w / 2 - 0.75, 2, 1.5, h - 4);
                    ctx.shadowBlur = 0;
                    break;
                }
                case 5: {
                    // ⚡ Dual Lasers: 2 emerald crossing laser beams
                    ctx.lineWidth = 1.8;
                    ctx.strokeStyle = '#00ff88';
                    ctx.shadowColor = '#00ff88';
                    ctx.shadowBlur = 6;
                    const sweep1 = Math.sin(t * 3) * (w * 0.4) + w * 0.5;
                    const sweep2 = Math.cos(t * 2.8) * (w * 0.4) + w * 0.5;
                    ctx.beginPath();
                    ctx.moveTo(10, h - 2);
                    ctx.lineTo(sweep1, 2);
                    ctx.stroke();
                    ctx.beginPath();
                    ctx.moveTo(w - 10, h - 2);
                    ctx.lineTo(sweep2, 2);
                    ctx.stroke();
                    ctx.shadowBlur = 0;
                    break;
                }
                case 6: {
                    // 💥 Multi-Beams: Fan of concert laser beams
                    const count = 5;
                    const originX = w / 2;
                    const originY = h - 2;
                    ctx.lineWidth = 1.2;
                    for (let b = 0; b < count; b++) {
                        const angle = ((b / (count - 1)) - 0.5) * 1.6 + Math.sin(t * 2.5) * 0.3;
                        const targetX = originX + Math.sin(angle) * (w * 0.6);
                        const targetY = originY - Math.cos(angle) * (h * 0.95);
                        ctx.strokeStyle = b % 2 === 0 ? '#00ffff' : '#ffaa00';
                        ctx.beginPath();
                        ctx.moveTo(originX, originY);
                        ctx.lineTo(targetX, targetY);
                        ctx.stroke();
                    }
                    break;
                }
                case 7: {
                    // 💫 Strobe Rings: Expanding strobe ring bursts
                    const cx = w / 2, cy = h / 2;
                    for (let k = 0; k < 4; k++) {
                        const rad = ((t * 20 + k * 12) % 40) + 2;
                        const alpha = Math.max(0, 1 - rad / 40);
                        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
                        ctx.lineWidth = 1.5;
                        ctx.beginPath();
                        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
                        ctx.stroke();
                    }
                    break;
                }
                case 4: {
                    // 🪩 Disco Ball: Sphere with rotating mirror sparkles
                    const cx = w / 2, cy = h / 2, r = 14;
                    ctx.beginPath();
                    ctx.arc(cx, cy, r, 0, Math.PI * 2);
                    ctx.fillStyle = '#181b24';
                    ctx.fill();
                    ctx.strokeStyle = '#4a5068';
                    ctx.lineWidth = 1;
                    ctx.stroke();
                    // Sparkles
                    for (let s = 0; s < 7; s++) {
                        const ang = t * 1.8 + s * (Math.PI * 2 / 7);
                        const sx = cx + Math.cos(ang) * (r * 0.85);
                        const sy = cy + Math.sin(ang) * (r * 0.85);
                        ctx.fillStyle = s % 2 === 0 ? '#00ffff' : '#ffdd00';
                        ctx.fillRect(sx - 1, sy - 1, 2.5, 2.5);
                    }
                    break;
                }
                case 16: {
                    // 🔦 Sweeping Godrays: Stage spotlight cone
                    const sweep = Math.sin(t * 1.5) * (w * 0.35) + w * 0.5;
                    const grad = ctx.createRadialGradient(sweep, 2, 2, sweep, h, h);
                    grad.addColorStop(0, 'rgba(0, 255, 204, 0.8)');
                    grad.addColorStop(1, 'rgba(0, 255, 204, 0)');
                    ctx.fillStyle = grad;
                    ctx.beginPath();
                    ctx.moveTo(sweep, 2);
                    ctx.lineTo(sweep - 25, h);
                    ctx.lineTo(sweep + 25, h);
                    ctx.closePath();
                    ctx.fill();
                    break;
                }
                case 17: {
                    // ☁️ White Godrays & Fog: Vertical misty shafts
                    for (let v = 0; v < 4; v++) {
                        const vx = 20 + v * 32 + Math.sin(t + v) * 8;
                        const grad = ctx.createLinearGradient(0, 0, 0, h);
                        grad.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
                        grad.addColorStop(1, 'rgba(255, 255, 255, 0.02)');
                        ctx.fillStyle = grad;
                        ctx.fillRect(vx - 8, 0, 16, h);
                    }
                    break;
                }
                case 18: {
                    // 🪩 Disco Floor: Flashing checkered floor tiles
                    const cols = 6, rows = 3;
                    const tw = w / cols, th = h / rows;
                    for (let r = 0; r < rows; r++) {
                        for (let c = 0; c < cols; c++) {
                            const on = (Math.sin(t * 4 + c * 1.5 + r * 2) > 0.1);
                            ctx.fillStyle = on ? ((c + r) % 3 === 0 ? '#ff0055' : ((c + r) % 3 === 1 ? '#00ffcc' : '#ffaa00')) : '#10121a';
                            ctx.fillRect(c * tw + 1, r * th + 1, tw - 2, th - 2);
                        }
                    }
                    break;
                }
                case 20: {
                    // 🎃 Pumpkin Disco Ball: Jack-o'-lantern with radiating gold rays
                    const cx = w / 2, cy = h / 2;
                    // Orange head
                    ctx.fillStyle = '#ff7700';
                    ctx.beginPath();
                    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
                    ctx.fill();
                    // Eyes
                    ctx.fillStyle = '#0a0500';
                    ctx.beginPath();
                    ctx.moveTo(cx - 5, cy - 3);
                    ctx.lineTo(cx - 2, cy - 3);
                    ctx.lineTo(cx - 3.5, cy - 6);
                    ctx.fill();
                    ctx.beginPath();
                    ctx.moveTo(cx + 2, cy - 3);
                    ctx.lineTo(cx + 5, cy - 3);
                    ctx.lineTo(cx + 3.5, cy - 6);
                    ctx.fill();
                    // Mouth
                    ctx.fillRect(cx - 4, cy + 2, 8, 2.5);
                    // Rotating rays
                    for (let ray = 0; ray < 6; ray++) {
                        const rAngle = t * 1.5 + ray * (Math.PI / 3);
                        ctx.strokeStyle = 'rgba(255, 170, 0, 0.5)';
                        ctx.lineWidth = 1.2;
                        ctx.beginPath();
                        ctx.moveTo(cx, cy);
                        ctx.lineTo(cx + Math.cos(rAngle) * 26, cy + Math.sin(rAngle) * 20);
                        ctx.stroke();
                    }
                    break;
                }
                case 21: {
                    // 🏚️ Haunted Manor: Dark spire with green eerie mist
                    ctx.fillStyle = '#061a10';
                    ctx.fillRect(0, 0, w, h);
                    // Green mist wave
                    ctx.fillStyle = 'rgba(0, 255, 100, 0.15)';
                    ctx.beginPath();
                    ctx.arc(w / 2 + Math.sin(t) * 20, h - 2, 28, 0, Math.PI, true);
                    ctx.fill();
                    // Manor silhouette spire
                    ctx.fillStyle = '#0a0d12';
                    ctx.beginPath();
                    ctx.moveTo(w / 2, 4);
                    ctx.lineTo(w / 2 + 10, h);
                    ctx.lineTo(w / 2 - 10, h);
                    ctx.closePath();
                    ctx.fill();
                    break;
                }
                case 22: {
                    // 🎬 Cyber Cinema: Glowing 16:9 cinema screen & play badge
                    ctx.fillStyle = '#05070d';
                    ctx.fillRect(0, 0, w, h);
                    const scrW = w * 0.72;
                    const scrH = h * 0.65;
                    const scrX = (w - scrW) / 2;
                    const scrY = (h - scrH) / 2;
                    const scrGrad = ctx.createLinearGradient(scrX, scrY, scrX + scrW, scrY + scrH);
                    scrGrad.addColorStop(0, '#00e5ff');
                    scrGrad.addColorStop(0.5, '#7a33ff');
                    scrGrad.addColorStop(1, '#ff007f');
                    ctx.fillStyle = scrGrad;
                    ctx.fillRect(scrX, scrY, scrW, scrH);
                    ctx.strokeStyle = '#00ffcc';
                    ctx.lineWidth = 1.2;
                    ctx.strokeRect(scrX, scrY, scrW, scrH);
                    ctx.fillStyle = '#ffffff';
                    ctx.beginPath();
                    ctx.moveTo(w / 2 - 3, h / 2 - 4);
                    ctx.lineTo(w / 2 + 5, h / 2);
                    ctx.lineTo(w / 2 - 3, h / 2 + 4);
                    ctx.closePath();
                    ctx.fill();
                    break;
                }
                case 8: {
                    // 🌅 Synthwave Grid: Perspective rolling grid
                    const horizon = h * 0.4;
                    // Sun
                    ctx.fillStyle = '#ff0077';
                    ctx.beginPath();
                    ctx.arc(w / 2, horizon - 2, 10, Math.PI, 0, false);
                    ctx.fill();
                    // Horizontal rolling lines
                    ctx.strokeStyle = '#00ffff';
                    ctx.lineWidth = 1;
                    for (let y = 1; y <= 4; y++) {
                        const lineY = horizon + Math.pow(y / 4, 1.8) * (h - horizon);
                        ctx.beginPath();
                        ctx.moveTo(0, lineY);
                        ctx.lineTo(w, lineY);
                        ctx.stroke();
                    }
                    // Perspective lines
                    for (let p = -3; p <= 3; p++) {
                        ctx.beginPath();
                        ctx.moveTo(w / 2, horizon);
                        ctx.lineTo(w / 2 + p * (w * 0.22), h);
                        ctx.stroke();
                    }
                    break;
                }
                case 9: {
                    // 🌄 River & Sun: Sunset reflecting on wavy river
                    const sunY = h * 0.35;
                    ctx.fillStyle = '#ffaa00';
                    ctx.beginPath();
                    ctx.arc(w / 2, sunY, 11, 0, Math.PI * 2);
                    ctx.fill();
                    // Wavy river ripples
                    ctx.strokeStyle = 'rgba(255, 170, 0, 0.7)';
                    ctx.lineWidth = 1.4;
                    for (let y = sunY + 8; y < h - 2; y += 4) {
                        const offset = Math.sin(y * 0.5 + t * 3) * 6;
                        ctx.beginPath();
                        ctx.moveTo(w / 2 - 14 + offset, y);
                        ctx.lineTo(w / 2 + 14 + offset, y);
                        ctx.stroke();
                    }
                    break;
                }
                case 10: {
                    // 💻 Matrix Rain: Cascading green digital glyphs
                    const cols = 9;
                    const colW = w / cols;
                    ctx.fillStyle = '#00ff66';
                    ctx.font = '8px monospace';
                    for (let c = 0; c < cols; c++) {
                        const dropY = ((t * 30 + c * 17) % (h + 20)) - 10;
                        const char = String.fromCharCode(0x30A0 + ((c * 7 + frameCount) % 40));
                        ctx.fillText(char, c * colW + 2, dropY);
                    }
                    break;
                }
                case 11: {
                    // 👾 Arcade 80s: Retro pixel invaders
                    const invaderX = (Math.sin(t * 1.8) * 0.35 + 0.5) * (w - 20);
                    const invaderY = h / 2 - 6;
                    ctx.fillStyle = '#ff0088';
                    ctx.fillRect(invaderX + 4, invaderY, 8, 2);
                    ctx.fillRect(invaderX + 2, invaderY + 2, 12, 4);
                    ctx.fillRect(invaderX + 4, invaderY + 6, 8, 4);
                    ctx.fillRect(invaderX, invaderY + 4, 3, 6);
                    ctx.fillRect(invaderX + 13, invaderY + 4, 3, 6);
                    break;
                }
                case 15: {
                    // ⏱️ Time.is Clock: Cyber clock digits and pulsing ring
                    const cx = w / 2, cy = h / 2;
                    ctx.strokeStyle = '#00ffcc';
                    ctx.lineWidth = 1.2;
                    ctx.beginPath();
                    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
                    ctx.stroke();
                    // Clock hand
                    const handAngle = t * 2;
                    ctx.beginPath();
                    ctx.moveTo(cx, cy);
                    ctx.lineTo(cx + Math.cos(handAngle) * 11, cy + Math.sin(handAngle) * 11);
                    ctx.stroke();
                    // Digital readout text
                    ctx.fillStyle = '#ffffff';
                    ctx.font = '8px monospace';
                    ctx.textAlign = 'center';
                    ctx.fillText('NIST', cx, cy + 4);
                    break;
                }
                case 19: {
                    // 📼 VHS Dreamlover: Glitch scanline & chromatic split
                    ctx.fillStyle = '#220033';
                    ctx.fillRect(0, 0, w, h);
                    // Tracking distortion bar
                    const barY = (t * 25) % h;
                    ctx.fillStyle = 'rgba(255, 0, 128, 0.6)';
                    ctx.fillRect(0, barY, w, 3);
                    // Scanlines
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
                    for (let y = 0; y < h; y += 2) {
                        ctx.fillRect(0, y, w, 1);
                    }
                    // VHS stamp
                    ctx.fillStyle = '#00ffff';
                    ctx.font = '7px monospace';
                    ctx.fillText('PLAY ►', 6, 12);
                    break;
                }
                case 23: {
                    // 📼 Retro VHS Text: Animated 3-line CRT typography & tracking wave
                    ctx.fillStyle = '#10081c';
                    ctx.fillRect(0, 0, w, h);
                    // Scanlines
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
                    for (let y = 0; y < h; y += 2) {
                        ctx.fillRect(0, y, w, 1);
                    }
                    // Animated tracking bar
                    const trackY = (t * 22) % h;
                    ctx.fillStyle = 'rgba(0, 255, 204, 0.5)';
                    ctx.fillRect(0, trackY, w, 2.5);
                    // VCR Timecode & Stamp
                    ctx.fillStyle = '#ff007f';
                    ctx.font = '7px monospace';
                    ctx.fillText('REC ● 00:24', 6, 12);
                    // Glowing Retro Text
                    ctx.fillStyle = '#ffffff';
                    ctx.font = 'bold 9px sans-serif';
                    ctx.textAlign = 'center';
                    const phrases = ['JKMCLAREN', 'IN THE MIX', 'RETRO VHS'];
                    const phrase = phrases[Math.floor((t * 0.8) % phrases.length)];
                    ctx.fillText(phrase, w / 2, h / 2 + 3);
                    break;
                }
                case 24: {
                    // ❤️ Another Chance: 3D Ray-Shaded Heart, Spotlight Beam & Slow Majestic Pulse
                    ctx.fillStyle = '#06070e';
                    ctx.fillRect(0, 0, w, h);

                    // Soft Circular Sodium Bokeh in Background
                    for (let k = 0; k < 6; k++) {
                        const bx = (k * 25 + Math.sin(t * 0.3 + k) * 6) % w;
                        const by = 8 + (k * 7) % (h * 0.5);
                        const bRad = 3 + (k % 3) * 2;
                        const bAlpha = 0.18 + 0.12 * Math.sin(t + k);
                        ctx.fillStyle = `rgba(255, 175, 70, ${bAlpha})`;
                        ctx.beginPath();
                        ctx.arc(bx, by, bRad, 0, Math.PI * 2);
                        ctx.fill();
                    }

                    // Wet asphalt reflection ground
                    const groundY = h * 0.74;
                    ctx.fillStyle = '#0a0b12';
                    ctx.fillRect(0, groundY, w, h - groundY);

                    // Red heart glow reflection & pool
                    const rippleAlpha = 0.25 + 0.15 * Math.sin(t * 2);
                    ctx.fillStyle = `rgba(255, 8, 68, ${rippleAlpha})`;
                    ctx.fillRect(w / 2 - 16, groundY + 3, 32, 2.5);

                    // Spotlight pool on wet asphalt
                    ctx.fillStyle = 'rgba(255, 245, 230, 0.18)';
                    ctx.fillRect(w / 2 - 8, groundY + 5, 20, 1.5);

                    // Rising Particles: subtle molecules on floor -> hearts near top
                    for (let p = 0; p < 2; p++) {
                        const px = 25 + ((p * 55 + t * 8) % (w - 50));
                        const py = groundY - ((t * 11 + p * 16) % (groundY + 8));
                        if (py > groundY * 0.55) {
                            // Red glowing molecule with orbital ring near floor
                            ctx.fillStyle = 'rgba(210, 20, 45, 0.75)';
                            ctx.beginPath();
                            ctx.arc(px, py, 2.2, 0, Math.PI * 2);
                            ctx.fill();
                            ctx.strokeStyle = 'rgba(255, 180, 200, 0.6)';
                            ctx.lineWidth = 0.7;
                            ctx.beginPath();
                            ctx.ellipse(px, py, 3.2, 1.3, -0.4, 0, Math.PI * 2);
                            ctx.stroke();
                        } else {
                            // Right-side-up mini heart near top
                            const hs = 2.8;
                            ctx.save();
                            ctx.translate(px, py);
                            ctx.beginPath();
                            ctx.moveTo(0, hs * 0.3);
                            ctx.bezierCurveTo(-hs, -hs * 0.6, -hs * 1.3, hs * 0.4, 0, hs * 1.15);
                            ctx.bezierCurveTo(hs * 1.3, hs * 0.4, hs, -hs * 0.6, 0, hs * 0.3);
                            ctx.fillStyle = 'rgba(210, 20, 45, 0.75)';
                            ctx.fill();
                            ctx.strokeStyle = 'rgba(255, 170, 190, 0.6)';
                            ctx.lineWidth = 0.5;
                            ctx.stroke();
                            ctx.restore();
                        }
                    }

                    // Slow, Deep Resting Heartbeat Pulse (~48 slow beats per min)
                    const beatPhase = (t * 0.78) % 1.0;
                    let pulse = 1.0;
                    if (beatPhase < 0.22) {
                        pulse = 1.0 + Math.sin((beatPhase / 0.22) * Math.PI) * 0.18;
                    } else if (beatPhase >= 0.30 && beatPhase < 0.48) {
                        pulse = 1.0 + Math.sin(((beatPhase - 0.30) / 0.18) * Math.PI) * 0.09;
                    }

                    // Macro breathing cycle: grows small to large and back down
                    const macroSwell = 0.62 + 0.42 * (0.5 + 0.5 * Math.sin(t * 0.35));

                    // Slow 3D Rotation Projection (Y-axis turntable effect)
                    const rotY = t * 0.26;
                    const cosRot = Math.cos(rotY);
                    const scaleX = (0.7 + 0.3 * Math.abs(cosRot)) * (cosRot >= 0 ? 1 : -1);

                    // Center 3D Volumetric Heart with Specular Ray Glint
                    const hx = w / 2;
                    const hy = h * 0.44;
                    const size = 11.0 * pulse * macroSwell;

                    ctx.save();
                    ctx.translate(hx, hy);
                    ctx.scale(scaleX, 1.0); // 3D rotating perspective foreshortening

                    // Heart Base Path
                    ctx.beginPath();
                    ctx.moveTo(0, size * 0.3);
                    ctx.bezierCurveTo(-size, -size * 0.6, -size * 1.3, size * 0.4, 0, size * 1.15);
                    ctx.bezierCurveTo(size * 1.3, size * 0.4, size, -size * 0.6, 0, size * 0.3);

                    // Deep velvet red gradient
                    const heartGrad = ctx.createRadialGradient(-size * 0.3, -size * 0.2, 1, 0, 0, size * 1.2);
                    heartGrad.addColorStop(0, '#ff3366');
                    heartGrad.addColorStop(0.65, '#cc0033');
                    heartGrad.addColorStop(1, '#550011');
                    ctx.fillStyle = heartGrad;
                    ctx.shadowColor = '#ff0844';
                    ctx.shadowBlur = 10;
                    ctx.fill();

                    // Ray-shaded Specular Glint from Spotlight
                    ctx.shadowBlur = 0;
                    const glintX = -size * 0.25 + Math.sin(rotY) * (size * 0.3);
                    const glintY = -size * 0.35;
                    ctx.beginPath();
                    ctx.ellipse(glintX, glintY, size * 0.28, size * 0.16, -0.4, 0, Math.PI * 2);
                    ctx.fillStyle = 'rgba(255, 250, 240, 0.75)';
                    ctx.fill();

                    ctx.restore();
                    break;
                }
                case 12: {
                    // 🚀 Warp Starfield: Stars accelerating from center
                    const cx = w / 2, cy = h / 2;
                    for (let s = 0; s < 16; s++) {
                        const angle = s * (Math.PI * 2 / 16);
                        const dist = ((t * 35 + s * 9) % (w * 0.55)) + 2;
                        const px = cx + Math.cos(angle) * dist;
                        const py = cy + Math.sin(angle) * dist * 0.7;
                        ctx.fillStyle = '#ffffff';
                        ctx.fillRect(px, py, 1.8, 1.8);
                    }
                    break;
                }
                case 13: {
                    // 🌌 Spiral Galaxy: Two-arm cosmic swirl
                    const cx = w / 2, cy = h / 2;
                    for (let arm = 0; arm < 2; arm++) {
                        const armOffset = arm * Math.PI;
                        for (let step = 0; step < 18; step++) {
                            const theta = step * 0.35 + t * 1.5 + armOffset;
                            const rad = step * 1.3;
                            const gx = cx + Math.cos(theta) * rad * 1.6;
                            const gy = cy + Math.sin(theta) * rad;
                            ctx.fillStyle = arm === 0 ? '#ff00aa' : '#00e5ff';
                            ctx.fillRect(gx, gy, 1.6, 1.6);
                        }
                    }
                    // Galaxy core
                    ctx.fillStyle = '#ffffff';
                    ctx.beginPath();
                    ctx.arc(cx, cy, 3, 0, Math.PI * 2);
                    ctx.fill();
                    break;
                }
                case 14: {
                    // ✨ Particle Stream: Twisting glowing ribbon
                    ctx.strokeStyle = '#ffaa00';
                    ctx.lineWidth = 1.4;
                    ctx.beginPath();
                    for (let x = 0; x < w; x += 3) {
                        const py = h / 2 + Math.sin(x * 0.1 + t * 3) * 11;
                        if (x === 0) ctx.moveTo(x, py);
                        else ctx.lineTo(x, py);
                    }
                    ctx.stroke();
                    // Floating particle dots
                    for (let p = 0; p < 8; p++) {
                        const px = ((p * 18 + t * 25) % w);
                        const py = h / 2 + Math.sin(px * 0.1 + t * 3) * 11 + Math.cos(p) * 4;
                        ctx.fillStyle = '#ffffff';
                        ctx.fillRect(px, py, 2, 2);
                    }
                    break;
                }
                case 25: {
                    // 🎄 Retro Glitch Xmas: Cycling Retro Christmas Palettes (Tree -> DJ Logo)
                    const palettes = [
                        { bg: '#26064f', left: 'rgba(0, 240, 255, 0.78)',  right: 'rgba(255, 0, 204, 0.78)',  sub: 'rgba(255, 42, 166, 0.75)' },
                        { bg: '#07381f', left: 'rgba(0, 255, 136, 0.78)',  right: 'rgba(255, 20, 72, 0.78)',   sub: 'rgba(255, 204, 51, 0.75)' },
                        { bg: '#092a63', left: 'rgba(0, 246, 255, 0.78)',  right: 'rgba(82, 108, 255, 0.78)',  sub: 'rgba(136, 232, 255, 0.75)' },
                        { bg: '#3e071c', left: 'rgba(255, 212, 71, 0.78)', right: 'rgba(255, 23, 90, 0.78)',   sub: 'rgba(255, 207, 64, 0.75)' }
                    ];
                    const pal = palettes[Math.floor(t / 6.0) % palettes.length];
                    const bgGrad = ctx.createRadialGradient(w * 0.45, h * 0.5, 4, w * 0.5, h * 0.5, w * 0.7);
                    bgGrad.addColorStop(0, '#05010d');
                    bgGrad.addColorStop(1, pal.bg);
                    ctx.fillStyle = bgGrad;
                    ctx.fillRect(0, 0, w, h);

                    // Subtle VHS scanline static streaks
                    ctx.fillStyle = pal.right.replace('0.78', '0.22');
                    for (let r = 0; r < 6; r++) {
                        const sy = ((r * 8 + t * 10) % h);
                        ctx.fillRect((r * 23) % (w - 25), sy, 28, 1.2);
                    }

                    const cycle = t % 6.0;
                    const cx = w * 0.5;
                    const glitchShift = (Math.sin(t * 14) > 0.86) ? 2.2 : 0.9;

                    if (cycle < 3.0) {
                        // Phase 1: Tiered Retro Equalizer Xmas Tree + Top Star
                        ctx.fillStyle = '#ffffff';
                        ctx.fillRect(cx - 1.5, 4, 3, 3);
                        const tiers = [
                            { y: 9,  halfW: 5,  h: 4 },
                            { y: 14, halfW: 9,  h: 4 },
                            { y: 19, halfW: 13, h: 4 },
                            { y: 24, halfW: 17, h: 4 },
                            { y: 29, halfW: 21, h: 4 }
                        ];
                        tiers.forEach((tr, ti) => {
                            ctx.fillStyle = pal.left;
                            ctx.fillRect(cx - tr.halfW - glitchShift, tr.y, tr.halfW * 2, tr.h);
                            ctx.fillStyle = pal.right;
                            ctx.fillRect(cx - tr.halfW + glitchShift, tr.y, tr.halfW * 2, tr.h);
                            ctx.fillStyle = '#ffffff';
                            const cols = 3 + ti * 2;
                            const step = (tr.halfW * 2) / cols;
                            for (let c = 0; c < cols; c++) {
                                const bh = tr.h * (0.65 + 0.35 * Math.sin(t * 4.5 + ti + c));
                                ctx.fillRect(cx - tr.halfW + c * step + 0.5, tr.y + (tr.h - bh), Math.max(1.2, step - 1.2), bh);
                            }
                        });
                        // "MERRY XMAS" glowing underline
                        ctx.fillStyle = pal.right;
                        ctx.fillRect(cx - 26 + glitchShift * 0.6, 36.5, 52, 2.5);
                        ctx.fillStyle = '#ffffff';
                        ctx.fillRect(cx - 25, 36.5, 50, 2);
                    } else {
                        // Phase 2: Clean Neon Retro DJ Logo Reveal (no brackets)
                        ctx.save();
                        ctx.font = 'bold 11px monospace';
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.fillStyle = pal.left;
                        ctx.fillText('DJ LOGO', cx - glitchShift, 19);
                        ctx.fillStyle = pal.right;
                        ctx.fillText('DJ LOGO', cx + glitchShift, 19);
                        ctx.fillStyle = '#ffffff';
                        ctx.fillText('DJ LOGO', cx, 19);

                        // Subtitle bar
                        ctx.fillStyle = pal.sub;
                        ctx.fillRect(cx - 20, 32, 40, 2);
                        ctx.restore();
                    }
                    break;
                }
                case 26: {
                    // 🔴 Spinning Xmas Bauble: Colour-Cycling Faceted Ornament, Velvet Bow & Tumbling Snowflakes
                    const cx = w * 0.5;
                    const cy = h * 0.58;
                    const rad = 14.0;
                    const baubleCols = [
                        ['#ff8aa0', '#e01032', '#6e0215'], // Ruby Crimson
                        ['#88ffbb', '#0c9e4c', '#033619'], // Emerald Pine
                        ['#fff0a8', '#e6ad2e', '#614104'], // Champagne Gold
                        ['#99d2ff', '#1652e0', '#061a59']  // Midnight Sapphire
                    ];
                    const pal = baubleCols[Math.floor(t / 4.5) % baubleCols.length];

                    // Swaying crystal snowflakes
                    for (let s = 0; s < 16; s++) {
                        const sx = (s * 17 + Math.sin(t * 1.1 + s * 1.3) * 6 + w) % w;
                        const sy = (s * 9 + t * (6 + (s % 3) * 3)) % h;
                        ctx.fillStyle = s % 4 === 0 ? 'rgba(255, 224, 130, 0.72)' : 'rgba(235, 248, 255, 0.75)';
                        ctx.fillRect(sx, sy, 1.8, 1.8);
                    }

                    // Gold hanging chain
                    ctx.strokeStyle = '#ffd166';
                    ctx.lineWidth = 1.4;
                    ctx.beginPath();
                    ctx.moveTo(cx, 0);
                    ctx.lineTo(cx, cy - rad - 2);
                    ctx.stroke();

                    // Fluted antique-gold crown cap
                    ctx.fillStyle = '#ffd166';
                    ctx.fillRect(cx - 4.5, cy - rad - 3.5, 9, 4);

                    // Faceted glass bauble sphere
                    const grad = ctx.createRadialGradient(cx - 4, cy - 5, 2, cx, cy, rad);
                    grad.addColorStop(0.0, pal[0]);
                    grad.addColorStop(0.35, pal[1]);
                    grad.addColorStop(0.85, pal[2]);
                    grad.addColorStop(1.0, '#100408');
                    ctx.fillStyle = grad;
                    ctx.beginPath();
                    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
                    ctx.fill();

                    // Rotating mirror facet highlights & gold equator filigree
                    ctx.save();
                    ctx.beginPath();
                    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
                    ctx.clip();

                    ctx.strokeStyle = 'rgba(255, 217, 102, 0.85)';
                    ctx.lineWidth = 1.1;
                    ctx.beginPath();
                    ctx.moveTo(cx - rad, cy - 4);
                    ctx.lineTo(cx + rad, cy - 4);
                    ctx.moveTo(cx - rad, cy + 4);
                    ctx.lineTo(cx + rad, cy + 4);
                    ctx.stroke();

                    for (let f = 0; f < 6; f++) {
                        const fx = cx - rad + (((f * 6.5) + t * 11) % (rad * 2.2));
                        ctx.fillStyle = f % 2 === 0 ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 224, 130, 0.85)';
                        ctx.fillRect(fx, cy - 1.5, 2.5, 3);
                    }
                    ctx.restore();

                    // Sculpted velvet ribbon bow loops on crown
                    ctx.fillStyle = '#cc1032';
                    ctx.strokeStyle = '#ffd970';
                    ctx.lineWidth = 0.8;
                    ctx.beginPath();
                    ctx.ellipse(cx - 4.5, cy - rad - 2, 4.2, 2.2, -0.25, 0, Math.PI * 2);
                    ctx.ellipse(cx + 4.5, cy - rad - 2, 4.2, 2.2, 0.25, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();

                    // Specular white pinspot glint
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
                    ctx.beginPath();
                    ctx.arc(cx - 5, cy - 5, 2.3, 0, Math.PI * 2);
                    ctx.fill();
                    break;
                }
                case 27: {
                    // ✨ Hanging Xmas Baubles: Black Sky, Varied Red/Gold/Silver/Purple Arch on Silver Cords, Sticking Snow & Subtle 2D Floor
                    ctx.fillStyle = '#000000';
                    ctx.fillRect(0, 0, w, h);

                    const jewelCols = {
                        red: ['#ff94a8', '#d20a28', '#5a0210'],
                        gold: ['#fff6cc', '#f2b938', '#7a4d06'],
                        silver: ['#ffffff', '#dce6f5', '#4e5d74'],
                        purple: ['#e2b4ff', '#7d22d8', '#2a0854']
                    };
                    const arch = [
                        { x: w * 0.08, y: 18, r: 4.0, c: 'purple', ph: 0.3 },
                        { x: w * 0.19, y: 12, r: 4.8, c: 'gold',   ph: 1.1 },
                        { x: w * 0.31, y: 19, r: 5.6, c: 'red',    ph: 2.0 },
                        { x: w * 0.42, y: 10, r: 3.6, c: 'silver', ph: 2.8 },
                        { x: w * 0.51, y: 9,  r: 4.2, c: 'gold',   ph: 3.6 },
                        { x: w * 0.62, y: 11, r: 4.0, c: 'purple', ph: 4.3 },
                        { x: w * 0.72, y: 18, r: 5.5, c: 'gold',   ph: 5.0 },
                        { x: w * 0.83, y: 12, r: 4.6, c: 'red',    ph: 5.7 },
                        { x: w * 0.93, y: 19, r: 3.8, c: 'silver', ph: 0.9 }
                    ];
                    arch.forEach(item => {
                        const swayX = Math.sin(t * 0.9 + item.ph) * 0.9;
                        const bx = item.x + swayX;
                        const by = item.y;

                        // Silver hanging string
                        ctx.strokeStyle = 'rgba(226, 236, 252, 0.85)';
                        ctx.lineWidth = 0.75;
                        ctx.beginPath();
                        ctx.moveTo(item.x, 0);
                        ctx.lineTo(bx, by - item.r - 1.1);
                        ctx.stroke();

                        ctx.fillStyle = '#dce6f5';
                        ctx.fillRect(bx - item.r * 0.28, by - item.r - 1.7, item.r * 0.56, 1.8);

                        const pal = jewelCols[item.c];
                        const g = ctx.createRadialGradient(bx - item.r * 0.32, by - item.r * 0.35, 0.7, bx, by, item.r);
                        g.addColorStop(0.0, pal[0]);
                        g.addColorStop(0.38, pal[1]);
                        g.addColorStop(0.92, pal[2]);
                        g.addColorStop(1.0, '#0a0810');
                        ctx.fillStyle = g;
                        ctx.beginPath();
                        ctx.arc(bx, by, item.r, 0, Math.PI * 2);
                        ctx.fill();

                        // Subtle clinging snow cap on upper curve of bauble
                        ctx.fillStyle = 'rgba(240, 248, 255, 0.75)';
                        ctx.beginPath();
                        ctx.arc(bx, by, item.r, -Math.PI * 0.82, -Math.PI * 0.18);
                        ctx.fill();
                    });

                    // Subtle, softly shaded 2D rising snow bank at bottom
                    const snowRise = 3.5 + ((t * 0.5) % 4.5);
                    const sg = ctx.createLinearGradient(0, h - snowRise - 4, 0, h);
                    sg.addColorStop(0.0, 'rgba(228, 240, 255, 0.78)');
                    sg.addColorStop(0.55, 'rgba(130, 155, 190, 0.55)');
                    sg.addColorStop(1.0, 'rgba(32, 46, 70, 0.70)');
                    ctx.fillStyle = sg;
                    ctx.beginPath();
                    ctx.moveTo(0, h);
                    for (let x = 0; x <= w; x += 10) {
                        const mound = Math.sin(x * 0.055) * 1.4 + Math.pow((x - w * 0.5) / (w * 0.5), 2) * 2.0;
                        ctx.lineTo(x, h - snowRise - mound);
                    }
                    ctx.lineTo(w, h);
                    ctx.closePath();
                    ctx.fill();

                    // Randomized falling snowflakes
                    for (let s = 0; s < 16; s++) {
                        const sx = (s * 19 + Math.sin(t * 1.0 + s * 1.7) * 5 + w) % w;
                        const sy = (s * 9 + t * (5.0 + (s % 4) * 2.4)) % (h - 3);
                        const sz = (s % 5 === 0) ? 2.3 : 1.25;
                        ctx.fillStyle = 'rgba(245, 250, 255, 0.9)';
                        ctx.beginPath();
                        ctx.arc(sx, sy, sz * 0.55, 0, Math.PI * 2);
                        ctx.fill();
                    }
                    break;
                }
                case 28: {
                    // 🎿 Christmas Ski Village: Alpine Twilight, Aurora, Snow Peaks, Ski Lift, Glowing Chalet & Tree
                    const skyG = ctx.createLinearGradient(0, 0, 0, h);
                    skyG.addColorStop(0.0, '#040a1a');
                    skyG.addColorStop(0.55, '#112a52');
                    skyG.addColorStop(1.0, '#2a4d78');
                    ctx.fillStyle = skyG;
                    ctx.fillRect(0, 0, w, h);

                    // Soft undulating emerald-blue aurora ribbon
                    ctx.save();
                    ctx.strokeStyle = `rgba(46, 245, 184, ${0.32 + 0.14 * Math.sin(t * 1.5)})`;
                    ctx.lineWidth = 4.5;
                    ctx.beginPath();
                    for (let x = 0; x <= w; x += 10) {
                        const ay = 7 + Math.sin(x * 0.045 + t * 0.9) * 3.2;
                        if (x === 0) ctx.moveTo(x, ay);
                        else ctx.lineTo(x, ay);
                    }
                    ctx.stroke();
                    ctx.restore();

                    // Winter moon
                    ctx.fillStyle = '#eef7ff';
                    ctx.beginPath();
                    ctx.arc(20, 10, 4.2, 0, Math.PI * 2);
                    ctx.fill();

                    // Snow-capped Alpine peaks & ski slope
                    ctx.fillStyle = '#89b4e0';
                    ctx.beginPath();
                    ctx.moveTo(0, h);
                    ctx.lineTo(28, 17);
                    ctx.lineTo(54, 29);
                    ctx.lineTo(86, 13);
                    ctx.lineTo(118, 26);
                    ctx.lineTo(w, 16);
                    ctx.lineTo(w, h);
                    ctx.closePath();
                    ctx.fill();

                    // Illuminated ski piste & gliding gondola dot
                    ctx.strokeStyle = 'rgba(255, 244, 214, 0.65)';
                    ctx.lineWidth = 3;
                    ctx.beginPath();
                    ctx.moveTo(4, 22);
                    ctx.quadraticCurveTo(46, 28, 80, 38);
                    ctx.stroke();

                    ctx.strokeStyle = 'rgba(26, 42, 66, 0.7)';
                    ctx.lineWidth = 0.8;
                    ctx.beginPath();
                    ctx.moveTo(10, 14);
                    ctx.lineTo(130, 26);
                    ctx.stroke();
                    const gt = (t * 0.14) % 1.0;
                    ctx.fillStyle = '#e02838';
                    ctx.fillRect(10 + gt * 116, 14 + gt * 12, 3.5, 4);

                    // Snowy valley floor
                    ctx.fillStyle = '#c8e0f8';
                    ctx.fillRect(0, h - 8, w, 8);

                    // Grand Alpine Ski Lodge silhouette + glowing warm hearth windows
                    ctx.fillStyle = '#3d2416';
                    ctx.fillRect(36, 25, 36, 13);
                    ctx.fillStyle = '#e8f4ff';
                    ctx.beginPath();
                    ctx.moveTo(31, 26);
                    ctx.lineTo(54, 15);
                    ctx.lineTo(77, 26);
                    ctx.closePath();
                    ctx.fill();

                    // Flickering warm golden chalet windows
                    const wFlick = 0.78 + 0.22 * Math.sin(t * 5.2);
                    ctx.fillStyle = `rgba(255, 206, 98, ${wFlick})`;
                    ctx.fillRect(41, 28, 6, 5);
                    ctx.fillRect(51, 28, 6, 5);
                    ctx.fillRect(61, 28, 6, 5);

                    // Alpine church spire
                    ctx.fillStyle = '#9db2ca';
                    ctx.fillRect(92, 23, 12, 15);
                    ctx.fillStyle = '#dcecff';
                    ctx.beginPath();
                    ctx.moveTo(90, 23);
                    ctx.lineTo(98, 10);
                    ctx.lineTo(106, 23);
                    ctx.closePath();
                    ctx.fill();
                    ctx.fillStyle = '#ffe588';
                    ctx.beginPath();
                    ctx.arc(98, 27, 2.1, 0, Math.PI * 2);
                    ctx.fill();

                    // Village Christmas Tree + twinkling star
                    ctx.fillStyle = '#14472c';
                    ctx.beginPath();
                    ctx.moveTo(82, 20);
                    ctx.lineTo(89, 37);
                    ctx.lineTo(75, 37);
                    ctx.closePath();
                    ctx.fill();
                    ctx.fillStyle = '#fff3b0';
                    ctx.beginPath();
                    ctx.arc(82, 19.5, 1.8 + 0.6 * Math.sin(t * 4), 0, Math.PI * 2);
                    ctx.fill();

                    // Gentle falling snowflakes
                    for (let s = 0; s < 14; s++) {
                        const sx = (s * 17 + Math.sin(t * 1.1 + s) * 4 + w) % w;
                        const sy = (s * 8 + t * (5.5 + (s % 3) * 2.2)) % h;
                        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
                        ctx.beginPath();
                        ctx.arc(sx, sy, 0.85, 0, Math.PI * 2);
                        ctx.fill();
                    }
                    break;
                }
                case 29: {
                    // 🔥 Cosy Realistic Fireplace: Warm stone masonry, ornate fireback, charred logs & golden-amber flames
                    const bg = ctx.createRadialGradient(w * 0.5, h * 0.72, 6, w * 0.5, h * 0.5, w * 0.65);
                    bg.addColorStop(0.0, '#6a2e12');
                    bg.addColorStop(0.55, '#2b130a');
                    bg.addColorStop(1.0, '#0c0604');
                    ctx.fillStyle = bg;
                    ctx.fillRect(0, 0, w, h);

                    // Recessed stone brick sides & dark iron fireback
                    ctx.fillStyle = '#180d09';
                    ctx.fillRect(26, 6, w - 52, h - 8);
                    ctx.strokeStyle = 'rgba(255, 160, 76, 0.35)';
                    ctx.lineWidth = 1.2;
                    ctx.strokeRect(26, 6, w - 52, h - 8);

                    // Layered realistic crackling golden-amber flames
                    const surge = 0.5 + 0.5 * Math.sin(t * 4.2);
                    const flameLayers = [
                        { col: '#b82406', rx: 32, ry: 22 + surge * 5 },
                        { col: '#ff5d0a', rx: 24, ry: 18 + surge * 4 },
                        { col: '#ffb627', rx: 16, ry: 14 + surge * 4 },
                        { col: '#fff5b8', rx: 8,  ry: 9 + surge * 2 }
                    ];
                    for (let f = 0; f < flameLayers.length; f++) {
                        const fl = flameLayers[f];
                        const sway = Math.sin(t * (4.6 + f) + f) * 3.2;
                        ctx.fillStyle = fl.col;
                        ctx.beginPath();
                        ctx.moveTo(w * 0.5 - fl.rx, h - 5);
                        ctx.quadraticCurveTo(w * 0.5 + sway, h - 8 - fl.ry * 1.65, w * 0.5 + fl.rx, h - 5);
                        ctx.closePath();
                        ctx.fill();
                    }

                    // Crossed charred oak logs & foreground wrought-iron grate teeth
                    ctx.strokeStyle = '#140a07';
                    ctx.lineWidth = 4;
                    ctx.beginPath();
                    ctx.moveTo(42, h - 7); ctx.lineTo(86, h - 14);
                    ctx.moveTo(98, h - 7); ctx.lineTo(54, h - 15);
                    ctx.stroke();
                    ctx.fillStyle = '#0d0705';
                    ctx.fillRect(24, h - 5, w - 48, 3);
                    break;
                }
                case 30: {
                    // 🕹️ 8-Bit Winter Arcade: Pixelated night sky, scrolling pines, jumping Santa sleigh & power-up sparkles
                    ctx.fillStyle = '#0c1642';
                    ctx.fillRect(0, 0, w, h);
                    ctx.fillStyle = '#1b2f78';
                    ctx.fillRect(0, 14, w, 16);
                    ctx.fillStyle = '#e8f6ff';
                    ctx.fillRect(0, h - 8, w, 8);
                    ctx.fillStyle = '#5a8cd4';
                    ctx.fillRect(0, h - 4, w, 4);

                    // Scrolling pixelated pine trees
                    const scroll = (t * 28) % 36;
                    for (let i = -1; i < 5; i++) {
                        const tx = Math.floor(i * 36 - scroll);
                        ctx.fillStyle = '#147a42';
                        ctx.fillRect(tx + 5, 18, 4, 4);
                        ctx.fillRect(tx + 3, 22, 8, 5);
                        ctx.fillRect(tx + 1, 27, 12, 6);
                        ctx.fillStyle = '#ffffff';
                        ctx.fillRect(tx + 5, 18, 4, 2);
                        ctx.fillStyle = '#60351c';
                        ctx.fillRect(tx + 6, 33, 2, 3);
                    }

                    // Jumping 8-bit Santa sleigh & reindeer
                    const jump = Math.abs(Math.sin(t * 2.6)) * 10;
                    const sy = Math.floor(h - 15 - jump);
                    ctx.fillStyle = '#e81c38';
                    ctx.fillRect(26, sy, 14, 6);
                    ctx.fillStyle = '#ffd83b';
                    ctx.fillRect(24, sy + 6, 18, 2);
                    ctx.fillStyle = '#a45a2a';
                    ctx.fillRect(46, sy + 1, 8, 4);
                    ctx.fillStyle = '#ff2244';
                    ctx.fillRect(54, sy + 1, 2, 2);

                    // Retro power-up sparkles & pixel snow
                    for (let s = 0; s < 10; s++) {
                        const sx = Math.floor((s * 19 - t * 24 + w * 4) % w);
                        const sy2 = Math.floor((s * 11 + t * 14) % (h - 8));
                        ctx.fillStyle = s % 3 === 0 ? '#ffee44' : '#ffffff';
                        ctx.fillRect(sx, sy2, 2, 2);
                    }
                    break;
                }
                case 31: {
                    // 🦌 Cyber-Reindeer Herd: Christmas Wonderland midnight sky, Full Winter Moon, Santa Sleigh + Magic Trail & festive grid
                    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.6);
                    sky.addColorStop(0.0, '#020816');
                    sky.addColorStop(1.0, '#104c42');
                    ctx.fillStyle = sky;
                    ctx.fillRect(0, 0, w, h);

                    // Luminous Full Winter Moon
                    ctx.fillStyle = '#eef7ff';
                    ctx.beginPath();
                    ctx.arc(w * 0.5, 13, 9, 0, Math.PI * 2);
                    ctx.fill();

                    // Flying Santa Sleigh crossing the moon with golden magic stardust trail!
                    const sx = ((t * 24) % (w + 30)) - 15;
                    ctx.strokeStyle = 'rgba(255, 224, 102, 0.85)';
                    ctx.lineWidth = 1.4;
                    ctx.beginPath();
                    ctx.moveTo(sx - 22, 14);
                    ctx.quadraticCurveTo(sx - 10, 11, sx, 13);
                    ctx.stroke();
                    ctx.fillStyle = '#090b16';
                    ctx.fillRect(sx - 3, 11, 7, 3.5);
                    ctx.fillStyle = '#ff2244';
                    ctx.fillRect(sx + 5, 11.5, 2, 2);

                    // Festive Holly-Red & Emerald perspective grid horizon
                    ctx.fillStyle = '#041012';
                    ctx.fillRect(0, 22, w, h - 22);
                    ctx.strokeStyle = 'rgba(0, 230, 118, 0.65)';
                    ctx.lineWidth = 0.8;
                    for (let gx = -3; gx <= 3; gx++) {
                        ctx.beginPath();
                        ctx.moveTo(w * 0.5 + gx * 8, 22);
                        ctx.lineTo(w * 0.5 + gx * 34, h);
                        ctx.stroke();
                    }
                    const gOff = (t * 14) % 7;
                    ctx.strokeStyle = 'rgba(255, 30, 66, 0.62)';
                    for (let gy = 23 + gOff; gy < h; gy += 6) {
                        ctx.beginPath();
                        ctx.moveTo(0, gy);
                        ctx.lineTo(w, gy);
                        ctx.stroke();
                    }

                    // Festive Red/Emerald wireframe reindeer silhouettes & golden antler ribbons
                    const bounce = Math.sin(t * 7.5) * 1.8;
                    const deerX = [42, 70, 98];
                    for (let d = 0; d < deerX.length; d++) {
                        const dx = deerX[d];
                        const dy = 27 + (d === 1 ? 3 : 0) + Math.sin(t * 7.5 + d) * 1.6;
                        ctx.strokeStyle = d % 2 === 0 ? 'rgba(255, 224, 102, 0.88)' : 'rgba(255, 34, 68, 0.85)';
                        ctx.lineWidth = 1.6;
                        ctx.beginPath();
                        ctx.moveTo(dx, dy - 7);
                        ctx.quadraticCurveTo(dx - 14, dy - 11 + bounce, dx - 26, dy - 6);
                        ctx.stroke();
                        ctx.strokeStyle = d === 1 ? '#ff264a' : '#00f078';
                        ctx.lineWidth = 1.1;
                        ctx.beginPath();
                        ctx.moveTo(dx - 6, dy);
                        ctx.lineTo(dx + 4, dy);
                        ctx.lineTo(dx + 6, dy - 6);
                        ctx.moveTo(dx + 5, dy - 6);
                        ctx.lineTo(dx + 2, dy - 10);
                        ctx.moveTo(dx + 6, dy - 6);
                        ctx.lineTo(dx + 9, dy - 10);
                        ctx.moveTo(dx - 5, dy);
                        ctx.lineTo(dx - 8, dy + 6);
                        ctx.moveTo(dx + 3, dy);
                        ctx.lineTo(dx + 6, dy + 6);
                        ctx.stroke();
                    }
                    break;
                }
                case 32: {
                    // 33: London NYE — Big Ben & Illuminated Rotating London Eye over the River Thames
                    ctx.fillStyle = '#060714';
                    ctx.fillRect(0, 0, w, h);
                    const fxAge = (t * 0.9) % 1.0;
                    ctx.strokeStyle = '#ff3b5c';
                    ctx.globalAlpha = 1 - fxAge * 0.85;
                    ctx.lineWidth = 1.0;
                    for (let r = 0; r < 8; r++) {
                        const a = (r / 8) * Math.PI * 2;
                        ctx.beginPath();
                        ctx.moveTo(30 + Math.cos(a) * 3, 12 + Math.sin(a) * 3);
                        ctx.lineTo(30 + Math.cos(a) * (4 + fxAge * 11), 12 + Math.sin(a) * (4 + fxAge * 11));
                        ctx.stroke();
                    }
                    ctx.globalAlpha = 1;
                    // Big Ben Elizabeth Tower (left)
                    ctx.fillStyle = '#251912';
                    ctx.fillRect(36, 10, 14, 26);
                    ctx.fillStyle = '#ffd966';
                    ctx.fillRect(37, 8, 12, 3);
                    ctx.beginPath();
                    ctx.moveTo(36, 8); ctx.lineTo(43, 1); ctx.lineTo(50, 8);
                    ctx.closePath();
                    ctx.fillStyle = '#2c231c';
                    ctx.fill();
                    ctx.fillStyle = '#fff3b8';
                    ctx.beginPath();
                    ctx.arc(43, 18, 4.5, 0, Math.PI * 2);
                    ctx.fill();
                    // Illuminated Rotating London Eye (right)
                    const ex = 92, ey = 19, er = 13;
                    ctx.strokeStyle = Math.floor(t) % 2 === 0 ? '#ff2a55' : '#38bdf8';
                    ctx.lineWidth = 1.6;
                    ctx.beginPath();
                    ctx.arc(ex, ey, er, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.strokeStyle = 'rgba(200, 230, 255, 0.55)';
                    ctx.lineWidth = 0.7;
                    for (let s = 0; s < 6; s++) {
                        const a = (s / 6) * Math.PI * 2 + t * 0.6;
                        ctx.beginPath();
                        ctx.moveTo(ex, ey);
                        ctx.lineTo(ex + Math.cos(a) * er, ey + Math.sin(a) * er);
                        ctx.stroke();
                    }
                    ctx.fillStyle = 'rgba(255, 210, 100, 0.35)';
                    ctx.fillRect(0, h - 8, w, 8);
                    break;
                }
                case 33: {
                    // 34: Beat-Synced Pyrotechnics (Golden-hour bursts + water reflections)
                    const sky = ctx.createLinearGradient(0, 0, 0, h);
                    sky.addColorStop(0, '#040412');
                    sky.addColorStop(0.75, '#170d1f');
                    sky.addColorStop(1, '#09060e');
                    ctx.fillStyle = sky;
                    ctx.fillRect(0, 0, w, h);
                    const bursts = [
                        { x: 38, y: 16, col: '#ffd56b', ph: 0.0 },
                        { x: 74, y: 13, col: '#ff6b9d', ph: 0.35 },
                        { x: 108, y: 18, col: '#7dd3fc', ph: 0.68 }
                    ];
                    for (let b = 0; b < bursts.length; b++) {
                        const br = bursts[b];
                        const age = (t * 0.75 + br.ph) % 1.0;
                        const rad = 2 + age * 15;
                        const alpha = Math.max(0, 1 - age * 0.95);
                        ctx.strokeStyle = br.col;
                        ctx.globalAlpha = alpha;
                        ctx.lineWidth = 1.2;
                        for (let r = 0; r < 10; r++) {
                            const a = (r / 10) * Math.PI * 2;
                            ctx.beginPath();
                            ctx.moveTo(br.x + Math.cos(a) * rad * 0.35, br.y + Math.sin(a) * rad * 0.35);
                            ctx.lineTo(br.x + Math.cos(a) * rad, br.y + Math.sin(a) * rad + age * 4);
                            ctx.stroke();
                        }
                    }
                    ctx.globalAlpha = 1;
                    // Horizon shimmer
                    ctx.fillStyle = 'rgba(255, 200, 90, 0.38)';
                    ctx.fillRect(0, h - 8, w, 1.5);
                    break;
                }
                case 34: {
                    // 35: Liquid Gold & Champagne (Refractive bubbles + molten bottom wave)
                    ctx.fillStyle = '#090503';
                    ctx.fillRect(0, 0, w, h);
                    // Rising golden champagne bubbles
                    for (let i = 0; i < 16; i++) {
                        const bx = (i * 19 + Math.sin(t * 2.2 + i) * 5 + w) % w;
                        const by = h - ((t * (12 + (i % 4) * 5) + i * 9) % (h + 6));
                        const br = 1.4 + (i % 3) * 1.1;
                        ctx.strokeStyle = 'rgba(255, 228, 150, 0.85)';
                        ctx.lineWidth = 1;
                        ctx.beginPath();
                        ctx.arc(bx, by, br, 0, Math.PI * 2);
                        ctx.stroke();
                    }
                    // Molten liquid-gold bottom wave
                    const gWave = ctx.createLinearGradient(0, h - 16, 0, h);
                    gWave.addColorStop(0, '#fff3c4');
                    gWave.addColorStop(0.35, '#d49b27');
                    gWave.addColorStop(1, '#3b2104');
                    ctx.fillStyle = gWave;
                    ctx.beginPath();
                    ctx.moveTo(0, h);
                    for (let x = 0; x <= w; x += 6) {
                        const wy = h - 10 - Math.sin(x * 0.08 + t * 4.2) * 3.8 - Math.cos(x * 0.16 - t * 2.7) * 2.2;
                        ctx.lineTo(x, wy);
                    }
                    ctx.lineTo(w, h);
                    ctx.closePath();
                    ctx.fill();
                    break;
                }
                case 35: {
                    // 36: Laser Tunnel & Mirrorball Refraction (Prism beams + center mirrorball)
                    ctx.fillStyle = '#04020c';
                    ctx.fillRect(0, 0, w, h);
                    const cx = w * 0.5;
                    const cy = h * 0.5;
                    // Volumetric converging laser beams
                    const lCols = ['#ffd75e', '#38bdf8', '#ff4d8d', '#fef3c7'];
                    for (let i = 0; i < 8; i++) {
                        const a = (i / 8) * Math.PI * 2 + t * 0.7;
                        ctx.strokeStyle = lCols[i % lCols.length];
                        ctx.lineWidth = 1.4;
                        ctx.globalAlpha = 0.72;
                        ctx.beginPath();
                        ctx.moveTo(cx + Math.cos(a) * 65, cy + Math.sin(a) * 32);
                        ctx.lineTo(cx, cy);
                        ctx.stroke();
                    }
                    ctx.globalAlpha = 1;
                    // Spinning faceted mirrorball
                    const mg = ctx.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, 11);
                    mg.addColorStop(0, '#ffffff');
                    mg.addColorStop(0.55, '#cbd5e1');
                    mg.addColorStop(1, '#334155');
                    ctx.fillStyle = mg;
                    ctx.beginPath();
                    ctx.arc(cx, cy, 10.5, 0, Math.PI * 2);
                    ctx.fill();
                    // Beat-quantized diamond light shards
                    for (let s = 0; s < 10; s++) {
                        const sa = (s / 10) * Math.PI * 2 + Math.floor(t * 2.5) * 0.4;
                        const sr = 16 + (s % 3) * 7;
                        ctx.fillStyle = lCols[s % lCols.length];
                        ctx.fillRect(cx + Math.cos(sa) * sr - 1.5, cy + Math.sin(sa) * sr * 0.55 - 1.5, 3, 3);
                    }
                    break;
                }
                case 36: {
                    // 37: Dynamic CurrentYear -> NextYear Kinetic Typography Year Morph
                    ctx.fillStyle = '#07050b';
                    ctx.fillRect(0, 0, w, h);
                    const curYr = new Date().getFullYear();
                    const phase = (t * 0.45) % 2.0;
                    const yr = phase < 1.0 ? String(curYr) : String(curYr + 1);
                    const shatter = Math.max(0, 1.0 - Math.abs(phase - 1.0) * 5.0);
                    // Anamorphic golden lens flare streak
                    const fl = ctx.createLinearGradient(10, 0, w - 10, 0);
                    fl.addColorStop(0, 'rgba(255,215,94,0)');
                    fl.addColorStop(0.5, 'rgba(255,225,130,0.55)');
                    fl.addColorStop(1, 'rgba(255,215,94,0)');
                    ctx.fillStyle = fl;
                    ctx.fillRect(10, h * 0.5 - 2, w - 20, 4);
                    // Bold metallic year text
                    ctx.font = '900 24px "Arial Black", sans-serif';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillStyle = '#ffd75e';
                    ctx.fillText(yr, w * 0.5 + (shatter * Math.sin(t * 35) * 3), h * 0.52);
                    break;
                }
                case 37: {
                    // 38: Laser Mirrorball (Pure black void, chrome chain, oversized mirrorball & converging laser beams)
                    ctx.fillStyle = '#000000';
                    ctx.fillRect(0, 0, w, h);
                    const cx = w * 0.5;
                    const cy = h * 0.56;
                    // Hanging chrome chain from top to ball collar
                    ctx.strokeStyle = '#cbd5e1';
                    ctx.lineWidth = 1.6;
                    ctx.beginPath();
                    ctx.moveTo(cx, 0);
                    ctx.lineTo(cx, cy - 13);
                    ctx.stroke();
                    // Volumetric laser beams firing straight into the oversized mirrorball
                    const lCols = ['#ffd75e', '#38bdf8', '#ff4d8d', '#fef3c7'];
                    for (let i = 0; i < 8; i++) {
                        const a = (i / 8) * Math.PI * 2 + t * 0.55;
                        ctx.strokeStyle = lCols[i % lCols.length];
                        ctx.lineWidth = 1.5;
                        ctx.globalAlpha = 0.78;
                        ctx.beginPath();
                        ctx.moveTo(cx + Math.cos(a) * 68, cy + Math.sin(a) * 34);
                        ctx.lineTo(cx, cy);
                        ctx.stroke();
                    }
                    ctx.globalAlpha = 1;
                    // Big faceted hero mirrorball
                    const mg = ctx.createRadialGradient(cx - 4, cy - 4, 1.5, cx, cy, 14);
                    mg.addColorStop(0, '#ffffff');
                    mg.addColorStop(0.55, '#cbd5e1');
                    mg.addColorStop(1, '#1e293b');
                    ctx.fillStyle = mg;
                    ctx.beginPath();
                    ctx.arc(cx, cy, 13.5, 0, Math.PI * 2);
                    ctx.fill();
                    // Specular facet glint dot
                    ctx.fillStyle = '#ffffff';
                    ctx.beginPath();
                    ctx.arc(cx + Math.sin(t * 3) * 5, cy - 4, 2.2, 0, Math.PI * 2);
                    ctx.fill();
                    break;
                }
                case 38: {
                    // 39: Christmas Wave (Crimson & Emerald dual waveforms, gold fairy lights & falling snow)
                    const bg = ctx.createLinearGradient(0, 0, 0, h);
                    bg.addColorStop(0, '#031312');
                    bg.addColorStop(1, '#0a0408');
                    ctx.fillStyle = bg;
                    ctx.fillRect(0, 0, w, h);
                    // Festive crimson Deck 1 wave & emerald Deck 2 wave
                    ctx.lineWidth = 1.6;
                    ctx.strokeStyle = '#ff2a55';
                    ctx.beginPath();
                    for (let x = 0; x < w; x += 3) {
                        const y = h * 0.44 + Math.sin(x * 0.11 + t * 3.2) * (5 + 4 * Math.sin(x * 0.04 + t));
                        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                    }
                    ctx.stroke();
                    ctx.strokeStyle = '#10e88a';
                    ctx.beginPath();
                    for (let x = 0; x < w; x += 3) {
                        const y = h * 0.56 + Math.cos(x * 0.10 - t * 2.8) * (5 + 3.5 * Math.cos(x * 0.05 - t));
                        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                    }
                    ctx.stroke();
                    // Gold center playhead
                    ctx.strokeStyle = '#ffd75e';
                    ctx.lineWidth = 1.4;
                    ctx.beginPath();
                    ctx.moveTo(w * 0.5, 5);
                    ctx.lineTo(w * 0.5, h - 5);
                    ctx.stroke();
                    // Twinkling snowflakes & top bauble dots
                    const bCols = ['#ff2244', '#ffd75e', '#10e88a', '#38d9ff'];
                    for (let i = 0; i < 6; i++) {
                        ctx.fillStyle = bCols[i % 4];
                        ctx.beginPath();
                        ctx.arc(14 + i * 22, 5 + (i % 2) * 2, 2.2, 0, Math.PI * 2);
                        ctx.fill();
                    }
                    ctx.fillStyle = '#ffffff';
                    for (let s = 0; s < 8; s++) {
                        const sx = ((s * 23 + t * 14) % w);
                        const sy = ((s * 17 + t * 12) % h);
                        ctx.fillRect(sx, sy, 1.5, 1.5);
                    }
                    break;
                }
                case 39: {
                    // 40: VHS I Love You (Golden & rose godray beams, beating crimson 3D heart & white VHS "I LOVE YOU")
                    const bg = ctx.createLinearGradient(0, 0, 0, h);
                    bg.addColorStop(0, '#09030b');
                    bg.addColorStop(1, '#1a040e');
                    ctx.fillStyle = bg;
                    ctx.fillRect(0, 0, w, h);
                    // Subtle golden outer & crimson-red inner godray cones
                    for (let i = 0; i < 4; i++) {
                        const gx = 18 + i * 34;
                        const sway = Math.sin(t * 1.4 + i) * 6;
                        ctx.fillStyle = (i === 1 || i === 2) ? 'rgba(255, 24, 24, 0.20)' : 'rgba(255, 216, 102, 0.16)';
                        ctx.beginPath();
                        ctx.moveTo(gx, 0);
                        ctx.lineTo(gx - 12 + sway, h);
                        ctx.lineTo(gx + 12 + sway, h);
                        ctx.closePath();
                        ctx.fill();
                    }
                    // Beating VHS CRT red heart with RGB chromatic shift & crisp cathode rim
                    const beat = 1 + 0.14 * Math.pow(Math.max(0, Math.sin(t * 4.2)), 4);
                    ctx.save();
                    ctx.translate(w * 0.5, h * 0.34);
                    ctx.scale(beat, beat);
                    const drawMiniHeart = (ox, fill, stroke) => {
                        ctx.beginPath();
                        ctx.moveTo(ox, 5);
                        ctx.bezierCurveTo(ox - 11, -3, ox - 9, -11, ox, -4);
                        ctx.bezierCurveTo(ox + 9, -11, ox + 11, -3, ox, 5);
                        ctx.closePath();
                        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
                        if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 0.9; ctx.stroke(); }
                    };
                    drawMiniHeart(-1.3, 'rgba(255, 20, 20, 0.65)', null);
                    drawMiniHeart(1.3, 'rgba(0, 235, 255, 0.50)', null);
                    drawMiniHeart(0, '#e60012', '#ffe8e4');
                    ctx.restore();
                    // Crisp Dreamlover VHS "I LOVE YOU" text with RGB split
                    ctx.font = '900 11px "Impact", "Arial Black", sans-serif';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    const pop = Math.sin(t * 3.0) * 0.8;
                    ctx.fillStyle = 'rgba(255, 40, 100, 0.75)';
                    ctx.fillText('I LOVE YOU', w * 0.5 - 1.2, h * 0.75 + pop);
                    ctx.fillStyle = 'rgba(0, 235, 255, 0.70)';
                    ctx.fillText('I LOVE YOU', w * 0.5 + 1.2, h * 0.75 + pop);
                    ctx.fillStyle = '#ffffff';
                    ctx.fillText('I LOVE YOU', w * 0.5, h * 0.75 + pop);
                    break;
                }
                case 40: {
                    // 41: Crystal Snowfall (Arctic twilight, moonbeams & spinning 6-point snowflakes)
                    const bg = ctx.createLinearGradient(0, 0, 0, h);
                    bg.addColorStop(0, '#040c1f');
                    bg.addColorStop(1, '#0c2444');
                    ctx.fillStyle = bg;
                    ctx.fillRect(0, 0, w, h);
                    // Diagonal moonbeams
                    for (let i = 0; i < 3; i++) {
                        const bx = 24 + i * 44 + Math.sin(t * 0.8 + i) * 6;
                        ctx.fillStyle = 'rgba(130, 215, 255, 0.12)';
                        ctx.beginPath();
                        ctx.moveTo(bx, 0);
                        ctx.lineTo(bx - 14, h);
                        ctx.lineTo(bx + 10, h);
                        ctx.closePath();
                        ctx.fill();
                    }
                    // Hero 6-pointed rotating snowflake crystals + powder snow
                    for (let i = 0; i < 6; i++) {
                        const fx = ((i * 25 + t * (6 + (i % 3) * 3) + Math.sin(t + i) * 5) % (w + 16)) - 8;
                        const fy = ((i * 11 + t * (9 + (i % 2) * 5)) % (h + 10)) - 5;
                        const r = 3.2 + (i % 3) * 1.4;
                        ctx.save();
                        ctx.translate(fx, fy);
                        ctx.rotate(t * (0.8 + i * 0.2));
                        ctx.strokeStyle = 'rgba(225, 248, 255, 0.92)';
                        ctx.lineWidth = 0.9;
                        for (let k = 0; k < 3; k++) {
                            const a = (k / 3) * Math.PI;
                            ctx.beginPath();
                            ctx.moveTo(-Math.cos(a) * r, -Math.sin(a) * r);
                            ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
                            ctx.stroke();
                        }
                        ctx.restore();
                    }
                    ctx.fillStyle = 'rgba(205, 240, 255, 0.72)';
                    for (let i = 0; i < 16; i++) {
                        const sx = ((i * 17 + Math.sin(t * 1.3 + i) * 6) % w + w) % w;
                        const sy = ((i * 9 + t * (10 + (i % 4) * 4)) % h);
                        ctx.fillRect(sx, sy, 1.4, 1.4);
                    }
                    break;
                }
                case 41: {
                    // 42: Frosted Window (Hoarfrost fern corners around clear dark winter glass + snow outside)
                    const bg = ctx.createLinearGradient(0, 0, 0, h);
                    bg.addColorStop(0, '#051024');
                    bg.addColorStop(1, '#0e2848');
                    ctx.fillStyle = bg;
                    ctx.fillRect(0, 0, w, h);
                    // Falling snow behind clear center pane
                    ctx.fillStyle = 'rgba(215, 245, 255, 0.8)';
                    for (let i = 0; i < 14; i++) {
                        const sx = 24 + ((i * 19 + Math.sin(t + i) * 5) % (w - 48));
                        const sy = (i * 11 + t * 14) % h;
                        ctx.fillRect(sx, sy, 1.5, 1.5);
                    }
                    // Frosted ice fern borders hugging all 4 window corners
                    ctx.strokeStyle = 'rgba(210, 244, 255, 0.78)';
                    ctx.lineWidth = 1.1;
                    const cPts = [[0, 0, 1, 1], [w, 0, -1, 1], [0, h, 1, -1], [w, h, -1, -1]];
                    for (let c = 0; c < cPts.length; c++) {
                        const [cx, cy, dx, dy] = cPts[c];
                        for (let k = 0; k < 4; k++) {
                            const len = 14 + (k % 2) * 8 + Math.sin(t * 1.5 + k) * 1.5;
                            ctx.beginPath();
                            ctx.moveTo(cx, cy);
                            ctx.lineTo(cx + dx * len * (0.4 + k * 0.28), cy + dy * len * (1.0 - k * 0.2));
                            ctx.stroke();
                        }
                    }
                    break;
                }
                case 42: {
                    // 43: Pure Photorealistic Aurora Borealis (Emerald, cyan & violet curtains in starry night sky)
                    const bg = ctx.createLinearGradient(0, 0, 0, h);
                    bg.addColorStop(0, '#020512');
                    bg.addColorStop(1, '#051526');
                    ctx.fillStyle = bg;
                    ctx.fillRect(0, 0, w, h);
                    // Crisp Arctic stars
                    ctx.fillStyle = 'rgba(220, 240, 255, 0.7)';
                    for (let s = 0; s < 14; s++) {
                        ctx.fillRect((s * 23 + 7) % w, (s * 11 + 3) % (h * 0.7), 1.1, 1.1);
                    }
                    // Pure full-sky undulating volumetric silk aurora ribbons
                    for (let x = 0; x < w; x += 2.5) {
                        const wave = Math.sin(x * 0.055 + t * 1.4) * 6 + Math.cos(x * 0.11 - t * 0.9) * 3.5;
                        const topY = 4 + wave * 0.65;
                        const botY = 38 + wave * 0.55;
                        const grad = ctx.createLinearGradient(0, topY, 0, botY);
                        grad.addColorStop(0, 'rgba(180, 60, 240, 0.0)');
                        grad.addColorStop(0.28, 'rgba(168, 85, 247, 0.62)');
                        grad.addColorStop(0.65, 'rgba(0, 217, 255, 0.72)');
                        grad.addColorStop(0.90, 'rgba(0, 255, 157, 0.90)');
                        grad.addColorStop(1, 'rgba(0, 255, 157, 0.0)');
                        ctx.fillStyle = grad;
                        ctx.fillRect(x, topY, 2.2, Math.max(6, botY - topY));
                    }
                    break;
                }
                case 43: {
                    // 44: Glacial Ice Cavern (Sapphire vault, stalactites & floating diamond monoliths)
                    const bg = ctx.createRadialGradient(w * 0.5, 4, 2, w * 0.5, h * 0.5, w * 0.7);
                    bg.addColorStop(0, '#38bdf8');
                    bg.addColorStop(0.35, '#0c3566');
                    bg.addColorStop(1, '#020918');
                    ctx.fillStyle = bg;
                    ctx.fillRect(0, 0, w, h);
                    // Ceiling stalactites & floor stalagmites
                    ctx.fillStyle = 'rgba(125, 211, 252, 0.58)';
                    for (let i = 0; i < 9; i++) {
                        const sx = 6 + i * 16;
                        const sh = 7 + (i % 3) * 4;
                        ctx.beginPath();
                        ctx.moveTo(sx - 4, 0);
                        ctx.lineTo(sx + 4, 0);
                        ctx.lineTo(sx, sh);
                        ctx.closePath();
                        ctx.fill();
                        if (i % 2 === 0) {
                            ctx.beginPath();
                            ctx.moveTo(sx - 4, h);
                            ctx.lineTo(sx + 4, h);
                            ctx.lineTo(sx, h - sh * 0.8);
                            ctx.closePath();
                            ctx.fill();
                        }
                    }
                    // Floating translucent diamond monoliths
                    for (let i = 0; i < 4; i++) {
                        const mx = 28 + i * 28;
                        const my = 22 + Math.sin(t * 2.1 + i * 1.4) * 4;
                        ctx.fillStyle = 'rgba(205, 245, 255, 0.86)';
                        ctx.beginPath();
                        ctx.moveTo(mx, my - 7);
                        ctx.lineTo(mx + 4.5, my);
                        ctx.lineTo(mx, my + 7);
                        ctx.lineTo(mx - 4.5, my);
                        ctx.closePath();
                        ctx.fill();
                    }
                    break;
                }
                case 44: {
                    // 45: Snowbelt Drift (Forward-travelling 3D snowfall belt through winter night mist)
                    const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 2, w * 0.5, h * 0.5, w * 0.65);
                    bg.addColorStop(0, '#133556');
                    bg.addColorStop(1, '#040a16');
                    ctx.fillStyle = bg;
                    ctx.fillRect(0, 0, w, h);
                    ctx.strokeStyle = 'rgba(232, 250, 255, 0.90)';
                    ctx.lineWidth = 0.9;
                    for (let i = 0; i < 16; i++) {
                        const ang = i * 2.3999 + Math.sin(t * 0.4) * 0.3;
                        const z = ((t * 0.55 + i * 0.0625) % 1);
                        const dist = z * z * 68;
                        const sx = w * 0.5 + Math.cos(ang) * dist;
                        const sy = h * 0.5 + Math.sin(ang) * dist * 0.45;
                        const r = 1.0 + z * 3.0;
                        ctx.beginPath();
                        ctx.moveTo(sx - r, sy); ctx.lineTo(sx + r, sy);
                        ctx.moveTo(sx, sy - r); ctx.lineTo(sx, sy + r);
                        ctx.stroke();
                    }
                    break;
                }
                case 45: {
                    // 46: Moonlit Frozen Lake (Giant silver winter moon, black-ice mirror & pine silhouettes)
                    const bg = ctx.createLinearGradient(0, 0, 0, h);
                    bg.addColorStop(0, '#040a1a');
                    bg.addColorStop(0.55, '#122c4c');
                    bg.addColorStop(1, '#050d1c');
                    ctx.fillStyle = bg;
                    ctx.fillRect(0, 0, w, h);
                    // Giant silver winter moon + ice halo
                    const mx = w * 0.5;
                    const my = 14;
                    ctx.strokeStyle = 'rgba(165, 212, 255, 0.35)';
                    ctx.lineWidth = 1.0;
                    ctx.beginPath();
                    ctx.arc(mx, my, 12.5, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.fillStyle = '#e8f4ff';
                    ctx.beginPath();
                    ctx.arc(mx, my, 7.2, 0, Math.PI * 2);
                    ctx.fill();
                    // Glassy black-ice reflection column & audio ripples
                    for (let y = 26; y < h; y += 2.5) {
                        const spread = 6 + (y - 26) * 0.65;
                        const wob = Math.sin(t * 2.5 + y * 0.4) * 2.0;
                        ctx.fillStyle = 'rgba(195, 232, 255, 0.55)';
                        ctx.fillRect(mx - spread * 0.5 + wob, y, spread, 1.3);
                    }
                    const rip = ((t * 14) % 24) + 6;
                    ctx.strokeStyle = `rgba(120, 220, 255, ${(1 - rip / 30) * 0.7})`;
                    ctx.beginPath();
                    ctx.ellipse(mx, 35, rip * 1.6, rip * 0.25, 0, 0, Math.PI * 2);
                    ctx.stroke();
                    // Frost-rimmed shoreline pines
                    ctx.fillStyle = '#061120';
                    const pineXs = [10, 22, 34, 106, 118, 130];
                    for (let i = 0; i < pineXs.length; i++) {
                        const px = pineXs[i];
                        ctx.beginPath();
                        ctx.moveTo(px, 16 + (i % 2) * 3);
                        ctx.lineTo(px - 7, 29);
                        ctx.lineTo(px + 7, 29);
                        ctx.closePath();
                        ctx.fill();
                    }
                    break;
                }
                case 46: {
                    // 47: Golden Ember Drift (Warm amber hearth glow & rising firefly embers)
                    const bg = ctx.createLinearGradient(0, 0, 0, h);
                    bg.addColorStop(0, '#120604');
                    bg.addColorStop(0.55, '#3b1506');
                    bg.addColorStop(1, '#7c2d08');
                    ctx.fillStyle = bg;
                    ctx.fillRect(0, 0, w, h);
                    for (let i = 0; i < 20; i++) {
                        const ex = ((i * 19 + Math.sin(t * 1.6 + i) * 8) % w + w) % w;
                        const ey = h - ((i * 9 + t * (12 + (i % 4) * 5)) % h);
                        ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 195, 72, 0.92)' : 'rgba(255, 115, 32, 0.85)';
                        ctx.fillRect(ex, ey, 2.0, 2.0);
                    }
                    break;
                }
                case 47: {
                    // 48: Studio Test Screen (Broadcast calibration grid, color bars & radar reticle)
                    ctx.fillStyle = '#090b12';
                    ctx.fillRect(0, 0, w, h);
                    const bars = ['#e5e7eb', '#f59e0b', '#06b6d4', '#10b981', '#d946ef', '#ef4444', '#3b82f6'];
                    const bw = (w - 28) / bars.length;
                    for (let i = 0; i < bars.length; i++) {
                        ctx.fillStyle = bars[i];
                        ctx.fillRect(14 + i * bw, 5, bw - 1, 6);
                    }
                    ctx.strokeStyle = 'rgba(0, 255, 204, 0.78)';
                    ctx.lineWidth = 1.1;
                    ctx.beginPath();
                    ctx.arc(w * 0.5, h * 0.56, 13, 0, Math.PI * 2);
                    ctx.stroke();
                    const ang = t * 2.2;
                    ctx.beginPath();
                    ctx.moveTo(w * 0.5, h * 0.56);
                    ctx.lineTo(w * 0.5 + Math.cos(ang) * 13, h * 0.56 + Math.sin(ang) * 13);
                    ctx.stroke();
                    break;
                }
                default: {
                    // Default generic dynamic wave
                    ctx.strokeStyle = '#00ffcc';
                    ctx.lineWidth = 1.4;
                    ctx.beginPath();
                    for (let x = 0; x < w; x += 3) {
                        const y = h / 2 + Math.sin(x * 0.08 + t * 2) * 8;
                        if (x === 0) ctx.moveTo(x, y);
                        else ctx.lineTo(x, y);
                    }
                    ctx.stroke();
                    break;
                }
            }
        }
    }

    requestAnimationFrame(renderThumbnails);
}
