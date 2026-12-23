// =============================================================================
// GUEST DJ LOGO 3D RIG (src/vfx/guest-logo-rig.js)
// Modular 3D overlay layer for Guest DJ Logos with full parity to DJ & Station
// logo layers PLUS live "Follow DJ Logo" positioning (tracks right below the
// active DJ Logo with customizable X/Y offsets and optional spin sync).
// Default state: INACTIVE (visible = false) until manually activated.
// =============================================================================

import * as THREE from 'three';
import { HighClarityLogoShader } from './shaders.js';

export function createGuestLogoRig({
    scene,
    camera,
    setMediaSrcIfChanged,
    triggerLayerVisibility,
    updateTransitionState,
    computeTransitionTransforms
}) {
    const guestLogoGroup = new THREE.Group();
    guestLogoGroup.renderOrder = 10005;
    guestLogoGroup.visible = false;
    scene.add(guestLogoGroup);

    let videoElement = null;
    let texture = null;
    let lastVidTime = -1;
    let visible = false; // Default OFF as requested
    let mode = 'hologram'; // 'hologram' | 'overlay' | 'backdrop'
    let position = 'bottom'; // 9-way position when not following DJ logo
    let baseOpacity = 1.0;
    let baseScale = 0.58; // Balanced subordinate proportion relative to main DJ logo
    let bassPulseAmount = 0.25;
    let aspectRatio = 3.2; // Default wide wordmark ratio (updated dynamically on load)
    let contrast = 1.25;
    let brightness = 1.05;
    let shieldActive = true;
    let spinMode = 'off'; // 'off' | 'center' | 'orbit' | 'freeroam'
    let spinSpeed = 0.2;
    let spinAngle = 0.0;
    let offsetX = 0.0;
    let offsetY = 0.0;
    let edgeMargin = 0.16;

    // Follow Active DJ Logo Mode & Proportional Scaling (Default ON so Guest DJ sits cleanly below main DJ logo!)
    let followDjLogo = true;
    let followOffsetX = 0.0;   // World units horizontal offset relative to DJ Logo
    let followOffsetY = -1.55; // World units vertical offset (directly below DJ Logo)
    let followMatchSpin = true;
    let matchDjScale = true;   // Automatically scale proportionally to active DJ Logo width

    let currentPosX = 0.0;
    let currentPosY = -2.4;
    let currentBaseZ = 7.0;
    let currentScaleFactor = 1.0;

    let popTimeout = null;
    const transition = {
        state: 'hidden',
        progress: 0.0,
        effect: 'smooth_fade',
        duration: 0.65
    };

    // Dark Contrast Shield for high legibility against bright VFX
    const shieldCanvas = document.createElement('canvas');
    shieldCanvas.width = 256;
    shieldCanvas.height = 256;
    const sCtx = shieldCanvas.getContext('2d');
    const sGrad = sCtx.createRadialGradient(128, 128, 20, 128, 128, 128);
    sGrad.addColorStop(0, 'rgba(2, 2, 8, 0.82)');
    sGrad.addColorStop(0.65, 'rgba(2, 2, 8, 0.45)');
    sGrad.addColorStop(1, 'rgba(2, 2, 8, 0.0)');
    sCtx.fillStyle = sGrad;
    sCtx.fillRect(0, 0, 256, 256);

    const shieldTexture = new THREE.CanvasTexture(shieldCanvas);
    const shieldMat = new THREE.MeshBasicMaterial({
        map: shieldTexture,
        transparent: true,
        opacity: 0.78,
        depthTest: false,
        depthWrite: false,
        fog: false
    });
    const shieldMesh = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), shieldMat);
    shieldMesh.renderOrder = 10003;
    shieldMesh.frustumCulled = false;
    shieldMesh.visible = false; // Replaced by tight glyph-contour shadow inside HighClarityLogoShader

    const logoGeo = new THREE.PlaneGeometry(16, 16);
    const shaderMat = new THREE.ShaderMaterial({
        uniforms: {
            map: { value: null },
            uOpacity: { value: baseOpacity },
            uContrast: { value: contrast },
            uBrightness: { value: brightness },
            uLumaCutoff: { value: 0.10 },
            uLumaSmooth: { value: 0.09 },
            uBlendMode: { value: 2 }, // Direct Solid (2) keeps crisp transparent white PNGs
            uShadowStrength: { value: 0.72 }
        },
        vertexShader: HighClarityLogoShader.vertexShader,
        fragmentShader: HighClarityLogoShader.fragmentShader,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        fog: false,
        side: THREE.DoubleSide
    });

    const logoMesh = new THREE.Mesh(logoGeo, shaderMat);
    logoMesh.renderOrder = 10006;
    logoMesh.frustumCulled = false;

    const pivot = new THREE.Group();
    guestLogoGroup.add(pivot);
    pivot.add(shieldMesh);
    pivot.add(logoMesh);

    function applyPlacement() {
        let baseZ = 7.0;
        let baseW = 5.4 * baseScale;

        if (mode === 'backdrop') {
            baseZ = -19.5;
            baseW = 42 * baseScale;
            shaderMat.blending = THREE.AdditiveBlending;
            shieldMesh.visible = false;
            shaderMat.uniforms.uShadowStrength.value = 0.0;
        } else if (mode === 'overlay') {
            baseZ = 12.05;
            baseW = 4.6 * baseScale;
            shaderMat.blending = THREE.NormalBlending;
            shieldMesh.visible = false;
            shaderMat.uniforms.uShadowStrength.value = shieldActive ? 0.72 : 0.0;
        } else {
            // Default: 3D Front Hologram
            baseZ = 7.0;
            baseW = (position === 'center' ? 6.8 : 5.0) * baseScale;
            shaderMat.blending = THREE.NormalBlending;
            shieldMesh.visible = false;
            shaderMat.uniforms.uShadowStrength.value = shieldActive ? 0.72 : 0.0;
        }

        const w = baseW;
        const h = baseW / (aspectRatio || 1.0);
        const camZ = 16.0;
        const dist = Math.max(0.1, camZ - baseZ);
        const visibleHalfH = dist * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
        const visibleHalfW = visibleHalfH * camera.aspect;

        const halfW = w * 0.5;
        const halfH = h * 0.5;
        const marginX = visibleHalfW * edgeMargin;
        const marginY = visibleHalfH * edgeMargin;

        let posX = 0;
        let posY = 0;
        switch (position) {
            case 'top-left':
                posX = -visibleHalfW + halfW + marginX;
                posY = visibleHalfH - halfH - marginY;
                break;
            case 'top-right':
                posX = visibleHalfW - halfW - marginX;
                posY = visibleHalfH - halfH - marginY;
                break;
            case 'bottom-left':
                posX = -visibleHalfW + halfW + marginX;
                posY = -visibleHalfH + halfH + marginY;
                break;
            case 'bottom-right':
                posX = visibleHalfW - halfW - marginX;
                posY = -visibleHalfH + halfH + marginY;
                break;
            case 'top':
            case 'top-center':
                posX = 0;
                posY = visibleHalfH - halfH - marginY;
                break;
            case 'bottom':
            case 'bottom-center':
                posX = 0;
                posY = -visibleHalfH + halfH + marginY;
                break;
            case 'left':
                posX = -visibleHalfW + halfW + marginX;
                posY = 0;
                break;
            case 'right':
                posX = visibleHalfW - halfW - marginX;
                posY = 0;
                break;
            case 'center':
            default:
                posX = 0;
                posY = 0;
                break;
        }

        posX += offsetX * visibleHalfW;
        posY += offsetY * visibleHalfH;

        currentPosX = posX;
        currentPosY = posY;
        currentBaseZ = baseZ;
        currentScaleFactor = 1.0;

        shieldMesh.scale.set((w * 1.4) / 16, (h * 1.4) / 16, 1);
    }

    function loadMedia(sourceUrl, isVideo = false) {
        if (!sourceUrl) return;
        const lowerUrl = String(sourceUrl).toLowerCase();
        const treatAsVideo = isVideo || lowerUrl.endsWith('.mp4') || lowerUrl.endsWith('.webm') || lowerUrl.startsWith('data:video');

        if (treatAsVideo) {
            if (!videoElement) {
                videoElement = document.createElement('video');
                videoElement.loop = true;
                videoElement.muted = true;
                videoElement.playsInline = true;
                videoElement.crossOrigin = 'anonymous';
            }
            const changed = setMediaSrcIfChanged(videoElement, sourceUrl);
            const onMeta = () => {
                if (videoElement.videoWidth && videoElement.videoHeight) {
                    aspectRatio = videoElement.videoWidth / videoElement.videoHeight;
                    applyPlacement();
                }
            };
            videoElement.onloadedmetadata = onMeta;
            if (videoElement.readyState >= 1) onMeta();
            if (changed || !texture || !(texture instanceof THREE.VideoTexture)) {
                if (texture) texture.dispose();
                texture = new THREE.VideoTexture(videoElement);
                texture.minFilter = THREE.LinearFilter;
                texture.magFilter = THREE.LinearFilter;
                texture.format = THREE.RGBAFormat;
                shaderMat.uniforms.map.value = texture;
                shaderMat.needsUpdate = true;
            }
            if (visible) {
                videoElement.play().catch(() => {});
            }
        } else {
            if (videoElement) {
                try { videoElement.pause(); } catch (_) {}
            }
            const loader = new THREE.TextureLoader();
            if (/^https?:\/\//i.test(sourceUrl)) {
                loader.setCrossOrigin('anonymous');
            }
            const formattedSrc = (typeof sourceUrl === 'string' && (sourceUrl.startsWith('data:') || sourceUrl.startsWith('blob:')))
                ? sourceUrl
                : encodeURI(sourceUrl);
            loader.load(formattedSrc, (tex) => {
                tex.minFilter = THREE.LinearFilter;
                tex.magFilter = THREE.LinearFilter;
                tex.colorSpace = THREE.SRGBColorSpace;
                if (tex.image && tex.image.width && tex.image.height) {
                    aspectRatio = tex.image.width / tex.image.height;
                }
                const prevTex = texture;
                texture = tex;
                shaderMat.uniforms.map.value = texture;
                shaderMat.needsUpdate = true;
                if (prevTex && prevTex !== tex && typeof prevTex.dispose === 'function') {
                    try { prevTex.dispose(); } catch (_) {}
                }
                applyPlacement();
            }, undefined, (err) => {
                console.error('[GuestLogo] Texture load error:', err);
            });
        }
    }

    function playVideo() {
        if (videoElement && visible) {
            videoElement.play().catch(() => {});
        }
    }

    function setVisible(nextVisible, immediate = false) {
        // Always cancel any pending timed Pop-Off when visibility is explicitly changed
        if (popTimeout) {
            clearTimeout(popTimeout);
            popTimeout = null;
        }
        const wasVisible = visible;
        visible = Boolean(nextVisible);
        if (immediate) {
            transition.state = visible ? 'visible' : 'hidden';
            transition.progress = visible ? 1.0 : 0.0;
            guestLogoGroup.visible = visible;
        } else if (visible && wasVisible && transition.state === 'visible') {
            guestLogoGroup.visible = true;
        } else {
            triggerLayerVisibility(transition, visible, guestLogoGroup);
        }
        if (visible) playVideo();
    }

    function setMode(nextMode) {
        mode = nextMode || 'hologram';
        applyPlacement();
    }

    function setBlendMode(modeIdx) {
        const idx = parseInt(modeIdx, 10);
        shaderMat.uniforms.uBlendMode.value = Number.isNaN(idx) ? 2 : idx;
    }

    function setPosition(pos) {
        position = pos || 'bottom';
        applyPlacement();
    }

    function setScale(val) {
        baseScale = Math.max(0.15, Math.min(3.5, parseFloat(val) || 0.72));
        applyPlacement();
    }

    function setEdgeMargin(val) {
        edgeMargin = Math.max(0, Math.min(0.35, parseFloat(val) || 0.04));
        applyPlacement();
    }

    function setOffsetX(val) {
        offsetX = Math.max(-1.0, Math.min(1.0, parseFloat(val) || 0.0));
        applyPlacement();
    }

    function setOffsetY(val) {
        offsetY = Math.max(-1.0, Math.min(1.0, parseFloat(val) || 0.0));
        applyPlacement();
    }

    function setBassPulse(val) {
        bassPulseAmount = Math.max(0, Math.min(2.0, parseFloat(val) || 0.0));
    }

    function setContrast(val) {
        contrast = Math.max(0.5, Math.min(3.0, parseFloat(val) || 1.25));
        shaderMat.uniforms.uContrast.value = contrast;
    }

    function setBrightness(val) {
        brightness = Math.max(0.3, Math.min(3.0, parseFloat(val) || 1.05));
        shaderMat.uniforms.uBrightness.value = brightness;
    }

    function setShieldVisible(v) {
        shieldActive = Boolean(v);
        shieldMesh.visible = false;
        shaderMat.uniforms.uShadowStrength.value = (shieldActive && mode !== 'backdrop') ? 0.72 : 0.0;
    }

    function setSpinMode(nextSpin) {
        spinMode = nextSpin || 'off';
        if (spinMode === 'off') spinAngle = 0.0;
    }

    function setSpinSpeed(speed) {
        spinSpeed = Math.max(0.1, Math.min(5.0, parseFloat(speed) || 0.2));
    }

    function setTransitionEffect(effect) {
        transition.effect = effect || 'smooth_fade';
    }

    function triggerPopIn(durationSec = 20) {
        if (popTimeout) clearTimeout(popTimeout);
        setVisible(true);
        if (durationSec > 0) {
            popTimeout = setTimeout(() => {
                setVisible(false);
                popTimeout = null;
            }, durationSec * 1000);
        }
    }

    function setFollowDjLogo(enabled) {
        followDjLogo = Boolean(enabled);
        applyPlacement();
    }

    function setFollowOffsetX(val) {
        followOffsetX = Math.max(-10.0, Math.min(10.0, parseFloat(val) || 0.0));
    }

    function setFollowOffsetY(val) {
        followOffsetY = Math.max(-10.0, Math.min(10.0, parseFloat(val) || -2.2));
    }

    function setFollowMatchSpin(enabled) {
        followMatchSpin = Boolean(enabled);
    }

    function setMatchDjScale(enabled) {
        matchDjScale = Boolean(enabled);
        applyPlacement();
    }

    function syncVisibilityOnSceneSwitch() {
        if (visible) {
            if (transition.state === 'hidden') {
                transition.state = 'visible';
                transition.progress = 1.0;
            }
            guestLogoGroup.visible = true;
            playVideo();
        } else {
            guestLogoGroup.visible = false;
        }
    }

    function update(delta, elapsedTime, bassPop, transient, djLogoRef) {
        updateTransitionState(transition, guestLogoGroup, delta);
        if (!guestLogoGroup.visible || !logoMesh) return;

        if (videoElement) {
            if (videoElement.paused) videoElement.play().catch(() => {});
            if (texture && videoElement.readyState >= 2 && videoElement.currentTime !== lastVidTime) {
                lastVidTime = videoElement.currentTime;
                texture.needsUpdate = true;
            }
        }

        const trans = computeTransitionTransforms(transition);
        shaderMat.uniforms.uOpacity.value = baseOpacity * trans.opacity;

        const pulse = (bassPop * bassPulseAmount * 0.25) + (transient * bassPulseAmount * 0.2);
        const hasActiveDjRef = Boolean(djLogoRef && djLogoRef.visible && djLogoRef.widthWorld > 0.1);
        const standaloneBaseW = mode === 'backdrop' ? 42 : (mode === 'overlay' ? 4.2 : (position === 'center' || followDjLogo ? 5.2 : 4.2));
        // When Auto-Scale to Main DJ Logo is ON, size proportionally to the active DJ Logo's live width
        const targetW = (matchDjScale && hasActiveDjRef && mode !== 'backdrop')
            ? (djLogoRef.widthWorld * baseScale)
            : (standaloneBaseW * baseScale * currentScaleFactor);
        const wBase = targetW * (1.0 + pulse * 0.25) * trans.scale;
        const hBase = wBase / (aspectRatio || 1.0);

        if (shieldMesh && shieldActive && mode !== 'backdrop') {
            shieldMesh.position.set(0, 0, -0.18);
            shieldMesh.rotation.set(0, 0, 0);
            shieldMesh.scale.set((wBase * 1.35) / 16, (hBase * 1.35) / 16, 1);
            shieldMat.opacity = 0.78 * trans.opacity;
        }

        // Check if actively following the live DJ Logo (right below it with user offsets)
        const isFollowingLive = followDjLogo && djLogoRef && djLogoRef.visible && djLogoRef.pivot;

        if (isFollowingLive) {
            const djPos = djLogoRef.pivot.position;
            const targetX = djPos.x + followOffsetX + trans.offX;
            const targetY = djPos.y + followOffsetY + trans.offY;
            const targetZ = djPos.z + 0.08;

            pivot.position.set(targetX, targetY, targetZ);
            pivot.quaternion.copy(camera.quaternion);

            if (spinMode === 'center') {
                spinAngle += delta * spinSpeed * 2.5;
                logoMesh.scale.set((wBase / 16) * Math.cos(spinAngle), hBase / 16, 1);
                logoMesh.rotation.set(trans.rotX, trans.rotY, trans.rotZ);
            } else if (spinMode === 'orbit') {
                spinAngle += delta * spinSpeed * 2.5;
                logoMesh.scale.set(wBase / 16, hBase / 16, 1);
                logoMesh.rotation.order = 'YXZ';
                logoMesh.rotation.set(trans.rotX, spinAngle + trans.rotY, trans.rotZ);
            } else if (followMatchSpin && djLogoRef.mesh) {
                // Mirror the active DJ Logo's spin seamlessly so both act as a paired lockup
                if (djLogoRef.spinMode === 'center') {
                    const cosSpin = Math.cos(djLogoRef.spinAngle || 0);
                    logoMesh.scale.set((wBase / 16) * cosSpin, hBase / 16, 1);
                    logoMesh.rotation.set(trans.rotX, trans.rotY, trans.rotZ);
                } else if (djLogoRef.spinMode === 'orbit' || djLogoRef.spinMode === 'freeroam') {
                    logoMesh.scale.set(wBase / 16, hBase / 16, 1);
                    logoMesh.rotation.order = 'YXZ';
                    logoMesh.rotation.set(
                        djLogoRef.mesh.rotation.x + trans.rotX,
                        djLogoRef.mesh.rotation.y + trans.rotY,
                        djLogoRef.mesh.rotation.z + trans.rotZ
                    );
                } else {
                    logoMesh.scale.set(wBase / 16, hBase / 16, 1);
                    logoMesh.rotation.set(trans.rotX, trans.rotY, trans.rotZ);
                }
            } else {
                logoMesh.scale.set(wBase / 16, hBase / 16, 1);
                logoMesh.rotation.set(trans.rotX, trans.rotY, trans.rotZ);
            }
            logoMesh.position.set(0, 0, 0);
            return;
        }

        // Standard independent positioning & spin modes (identical to DJ & Station Logo)
        if (spinMode === 'center') {
            pivot.position.set(currentPosX + trans.offX, currentPosY + trans.offY, currentBaseZ);
            pivot.quaternion.copy(camera.quaternion);
            spinAngle += delta * spinSpeed * 2.5;
            logoMesh.scale.set((wBase / 16) * Math.cos(spinAngle), hBase / 16, 1);
            logoMesh.position.set(0, 0, 0);
            logoMesh.rotation.set(trans.rotX, trans.rotY, trans.rotZ);
        } else if (spinMode === 'orbit') {
            pivot.position.set(currentPosX + trans.offX, currentPosY + trans.offY, currentBaseZ);
            pivot.quaternion.copy(camera.quaternion);
            spinAngle += delta * spinSpeed * 2.5;
            logoMesh.scale.set(wBase / 16, hBase / 16, 1);
            logoMesh.position.set(0, 0, 0);
            logoMesh.rotation.order = 'YXZ';
            logoMesh.rotation.set(trans.rotX, spinAngle + trans.rotY, trans.rotZ);
        } else if (spinMode === 'freeroam') {
            spinAngle += delta * spinSpeed * 1.5;
            const roamTime = elapsedTime * spinSpeed * 0.45;
            const boundX = mode === 'backdrop' ? 14.0 : (mode === 'overlay' ? 2.2 : 5.8);
            const boundY = mode === 'backdrop' ? 8.0 : (mode === 'overlay' ? 1.2 : 3.4);

            const freeX = Math.sin(roamTime * 1.05 + 2.4) * boundX + trans.offX;
            const freeY = Math.cos(roamTime * 0.88 + 1.7) * boundY + trans.offY;
            const freeZ = currentBaseZ + Math.sin(roamTime * 0.68) * 1.0;

            pivot.position.set(freeX, freeY, freeZ);
            pivot.quaternion.copy(camera.quaternion);
            logoMesh.scale.set(wBase / 16, hBase / 16, 1);
            logoMesh.position.set(0, 0, 0);
            logoMesh.rotation.order = 'YXZ';
            logoMesh.rotation.set(
                Math.sin(roamTime * 1.35) * 0.2 + trans.rotX,
                spinAngle + trans.rotY,
                Math.cos(roamTime * 1.05) * 0.15 + trans.rotZ
            );
        } else {
            pivot.position.set(currentPosX + trans.offX, currentPosY + trans.offY, currentBaseZ);
            pivot.quaternion.copy(camera.quaternion);
            logoMesh.scale.set(wBase / 16, hBase / 16, 1);
            logoMesh.position.set(0, 0, 0);
            if (Math.abs(logoMesh.rotation.y) > 0.001 || Math.abs(logoMesh.rotation.x) > 0.001 || Math.abs(logoMesh.rotation.z) > 0.001) {
                logoMesh.rotation.y = THREE.MathUtils.lerp(logoMesh.rotation.y, 0, delta * 8.0);
                logoMesh.rotation.x = THREE.MathUtils.lerp(logoMesh.rotation.x, 0, delta * 8.0);
                logoMesh.rotation.z = THREE.MathUtils.lerp(logoMesh.rotation.z, 0, delta * 8.0);
                if (Math.abs(logoMesh.rotation.y) < 0.001) {
                    logoMesh.rotation.set(trans.rotX, trans.rotY, trans.rotZ);
                    spinAngle = 0;
                }
            } else {
                logoMesh.rotation.set(trans.rotX, trans.rotY, trans.rotZ);
                spinAngle = 0;
            }
        }
    }

    // Preload default GrantMac Wordmark silently (layer stays OFF until activated!)
    loadMedia('/images/guest_logos/grantmac_wordmark.png', false);
    applyPlacement();

    return {
        group: guestLogoGroup,
        pivot,
        mesh: logoMesh,
        loadMedia,
        playVideo,
        setVisible,
        isVisible: () => visible,
        setMode,
        setBlendMode,
        setPosition,
        setScale,
        setEdgeMargin,
        setOffsetX,
        setOffsetY,
        setBassPulse,
        setContrast,
        setBrightness,
        setShieldVisible,
        setSpinMode,
        setSpinSpeed,
        setTransitionEffect,
        triggerPopIn,
        setFollowDjLogo,
        setFollowOffsetX,
        setFollowOffsetY,
        setFollowMatchSpin,
        setMatchDjScale,
        applyPlacement,
        syncVisibilityOnSceneSwitch,
        update
    };
}
