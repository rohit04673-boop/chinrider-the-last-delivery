import * as THREE from 'three';
import { LANDMARKS } from '../world/cityData.js';
import { dampAngle } from '../utils/math.js';

export class MinimapRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.size = 240;
    this.viewHalf = 78; // 156m x 156m real-time city radar radius
    this.smoothHeading = 0;

    // Dedicated top-down orthographic camera
    this.orthoCam = new THREE.OrthographicCamera(
      -this.viewHalf,
      this.viewHalf,
      this.viewHalf,
      -this.viewHalf,
      1,
      280
    );

    // Optimized offscreen WebGLRenderTarget (no bloom, no shadows, no post-processing)
    this.rtSize = 256;
    this.renderTarget = new THREE.WebGLRenderTarget(this.rtSize, this.rtSize, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false
    });
    this.pixelBuffer = new Uint8Array(this.rtSize * this.rtSize * 4);
    this.offscreen = document.createElement('canvas');
    this.offscreen.width = this.rtSize;
    this.offscreen.height = this.rtSize;
    this.offCtx = this.offscreen.getContext('2d');
    this.imgData = this.offCtx.createImageData(this.rtSize, this.rtSize);

    this.frameCounter = 0;
    this.hasBaseCapture = false;
    this.bgColor = new THREE.Color(0x525d66);
    this.lastHeading = 0;
  }

  // Project a 3D world point (wx, wz) onto the rotated minimap canvas (0..w, 0..h)
  _worldToMinimap(wx, wz, bikeX, bikeZ, heading, w, h) {
    const dx = wx - bikeX;
    const dz = wz - bikeZ;
    // Rotate into camera frame where forward (-sinH, -cosH) points UP (-Y on canvas)
    const cosH = Math.cos(heading);
    const sinH = Math.sin(heading);
    const localX = dx * cosH - dz * sinH;
    const localY = dx * sinH + dz * cosH;

    const scale = (w * 0.5) / this.viewHalf;
    return {
      x: w * 0.5 + localX * scale,
      y: h * 0.5 + localY * scale
    };
  }

  _captureWorldMap(renderer, scene, lighting, weather, volumetrics, motorcycle, bikeState) {
    if (!renderer || !scene) return;

    // Position orthographic camera directly above rider looking straight down
    const h = this.smoothHeading;
    this.orthoCam.position.set(bikeState.x, 150, bikeState.z);
    // Forward direction of bike maps to camera UP so map rotates naturally with heading
    this.orthoCam.up.set(-Math.sin(h), 0, -Math.cos(h));
    this.orthoCam.lookAt(bikeState.x, 0, bikeState.z);
    this.orthoCam.updateMatrixWorld(true);
    this.orthoCam.updateProjectionMatrix();

    // Save scene visual state
    const prevTarget = renderer.getRenderTarget();
    const prevFog = scene.fog;
    const prevBg = scene.background;
    const prevShadowAuto = renderer.shadowMap.autoUpdate;
    const prevToneExp = renderer.toneMappingExposure;

    const prevHemiInt = lighting?.hemiLight?.intensity;
    const prevHemiCol = lighting?.hemiLight?.color?.getHex();
    const prevHemiGnd = lighting?.hemiLight?.groundColor?.getHex();
    const prevSunInt = lighting?.sunLight?.intensity;
    const prevFillInt = lighting?.fillLight?.intensity;
    const prevSkyVis = lighting?.skyDome?.visible;
    const prevRainVis = weather?.rainLines?.visible;
    const prevDustVis = volumetrics?.dust?.visible;
    const prevBeamOpacity = motorcycle?.beamConeMat ? motorcycle.beamConeMat.opacity : null;
    const prevEnv = scene.environment;

    // Clean cartographic daylight override for muted grey roads & readable dark grey buildings
    scene.fog = null;
    scene.background = this.bgColor;
    scene.environment = null;
    renderer.shadowMap.autoUpdate = false;
    renderer.toneMappingExposure = 1.15;

    if (lighting?.skyDome) lighting.skyDome.visible = false;
    if (weather?.rainLines) weather.rainLines.visible = false;
    if (volumetrics?.dust) volumetrics.dust.visible = false;
    if (motorcycle?.beamConeMat) motorcycle.beamConeMat.opacity = 0;

    if (lighting?.hemiLight) {
      lighting.hemiLight.color.setHex(0xe8edf2);
      lighting.hemiLight.groundColor.setHex(0x88929b);
      lighting.hemiLight.intensity = 2.15;
    }
    if (lighting?.sunLight) lighting.sunLight.intensity = 0.85;
    if (lighting?.fillLight) lighting.fillLight.intensity = 0.65;

    // Render real 3D world into WebGLRenderTarget
    renderer.setRenderTarget(this.renderTarget);
    renderer.clear();
    renderer.render(scene, this.orthoCam);
    renderer.readRenderTargetPixels(this.renderTarget, 0, 0, this.rtSize, this.rtSize, this.pixelBuffer);
    renderer.setRenderTarget(prevTarget);

    // Restore scene visual state immediately
    scene.fog = prevFog;
    scene.background = prevBg;
    scene.environment = prevEnv;
    renderer.shadowMap.autoUpdate = prevShadowAuto;
    renderer.toneMappingExposure = prevToneExp;
    if (lighting?.skyDome) lighting.skyDome.visible = prevSkyVis;
    if (weather?.rainLines) weather.rainLines.visible = prevRainVis;
    if (volumetrics?.dust) volumetrics.dust.visible = prevDustVis;
    if (motorcycle?.beamConeMat && prevBeamOpacity !== null) motorcycle.beamConeMat.opacity = prevBeamOpacity;
    if (lighting?.hemiLight) {
      lighting.hemiLight.intensity = prevHemiInt;
      lighting.hemiLight.color.setHex(prevHemiCol);
      lighting.hemiLight.groundColor.setHex(prevHemiGnd);
    }
    if (lighting?.sunLight) lighting.sunLight.intensity = prevSunInt;
    if (lighting?.fillLight) lighting.fillLight.intensity = prevFillInt;

    // Copy pixels into offscreen 2D canvas with vertical Y flip + subtle GTA-style desaturation
    const dst = this.imgData.data;
    const src = this.pixelBuffer;
    const n = this.rtSize;
    for (let y = 0; y < n; y++) {
      const srcRow = (n - 1 - y) * n * 4;
      const dstRow = y * n * 4;
      for (let x = 0; x < n * 4; x += 4) {
        const r = src[srcRow + x];
        const g = src[srcRow + x + 1];
        const b = src[srcRow + x + 2];
        // Subtle desaturated slate-grey cartographic grading (not harsh black, not neon)
        const l = r * 0.3 + g * 0.59 + b * 0.11;
        dst[dstRow + x] = Math.min(255, Math.round(r * 0.42 + l * 0.58 + 12));
        dst[dstRow + x + 1] = Math.min(255, Math.round(g * 0.45 + l * 0.55 + 15));
        dst[dstRow + x + 2] = Math.min(255, Math.round(b * 0.48 + l * 0.52 + 20));
        dst[dstRow + x + 3] = 255;
      }
    }
    this.offCtx.putImageData(this.imgData, 0, 0);
    this.hasBaseCapture = true;
    this.lastHeading = this.smoothHeading;
  }

  _drawMarker(ctx, x, y, type, label) {
    ctx.save();
    ctx.translate(x, y);
    if (type === 'pickup') {
      // Gold restaurant pickup badge
      ctx.fillStyle = '#f5c84c';
      ctx.strokeStyle = '#11151b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#11151b';
      ctx.font = '900 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('R', 0, 0.5);
    } else if (type === 'dropoff') {
      // ChinRider red delivery destination marker
      ctx.fillStyle = '#e11d2e';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Subtle landmark icon
      ctx.fillStyle = type === 'hub' ? 'rgba(212,175,55,0.92)' : 'rgba(235,240,248,0.82)';
      ctx.strokeStyle = '#11151b';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (label) {
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.font = '700 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(label, 0, -9);
      }
    }
    ctx.restore();
  }

  render(dt, bikeState, traffic, target, routePoints, sceneRefs) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    // Smooth GTA-style heading rotation
    this.smoothHeading = dampAngle(this.smoothHeading, bikeState.heading, 6.5, dt || 0.016);

    // Refresh real 3D WebGLRenderTarget snapshot every 6 frames (~10 Hz) to avoid synchronous readPixels stalls on mobile
    this.frameCounter++;
    if (sceneRefs && (!this.hasBaseCapture || this.frameCounter % 6 === 0)) {
      this._captureWorldMap(
        sceneRefs.renderer,
        sceneRefs.scene,
        sceneRefs.lighting,
        sceneRefs.weather,
        sceneRefs.volumetrics,
        sceneRefs.motorcycle,
        bikeState
      );
    }

    // Clear with muted slate cartographic base (never pure black)
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#47515a';
    ctx.fillRect(0, 0, w, h);

    // Draw real 3D world top-down capture
    if (this.hasBaseCapture) {
      ctx.save();
      ctx.translate(w * 0.5, h * 0.5);
      // Apply tiny sub-frame heading delta between RT captures so rotation is buttery smooth
      ctx.rotate(this.smoothHeading - this.lastHeading);
      ctx.drawImage(this.offscreen, -w * 0.5, -h * 0.5, w, h);
      ctx.restore();
    }

    // Highlighted GTA V-style GPS route strictly following connected roads
    if (routePoints && routePoints.length > 1) {
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      // Dark outer casing for high contrast against grey roads
      ctx.strokeStyle = 'rgba(10, 12, 16, 0.85)';
      ctx.lineWidth = 9.5;
      ctx.beginPath();
      routePoints.forEach((pt, idx) => {
        const p = this._worldToMinimap(pt.x, pt.z, bikeState.x, bikeState.z, this.smoothHeading, w, h);
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();

      // Inner vibrant navigation path (Gold for pickup, ChinRider Red/Magenta for delivery)
      ctx.strokeStyle = target?.kind === 'dropoff' ? '#ff2a3c' : '#f5c84c';
      ctx.lineWidth = 5.5;
      ctx.stroke();
      ctx.restore();
    }

    // Subtle nearby traffic vehicle blips
    if (traffic) {
      ctx.fillStyle = 'rgba(245, 248, 252, 0.78)';
      ctx.strokeStyle = 'rgba(10, 14, 18, 0.6)';
      ctx.lineWidth = 1;
      for (const v of traffic) {
        const p = this._worldToMinimap(v.x, v.z, bikeState.x, bikeState.z, this.smoothHeading, w, h);
        if (p.x < -6 || p.x > w + 6 || p.y < -6 || p.y > h + 6) continue;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Fixed landmark icons at actual world coordinates
    const landmarkBadges = [
      { lm: LANDMARKS.hub, type: 'hub', short: 'HUB' },
      { lm: LANDMARKS.royalBiryani, type: 'shop', short: '' },
      { lm: LANDMARKS.jaipurSpice, type: 'shop', short: '' },
      { lm: LANDMARKS.oldBazaarTandoor, type: 'shop', short: '' },
      { lm: LANDMARKS.horizonViewpoint, type: 'landmark', short: 'VIEW' }
    ];
    for (const item of landmarkBadges) {
      const p = this._worldToMinimap(item.lm.x, item.lm.z, bikeState.x, bikeState.z, this.smoothHeading, w, h);
      if (p.x < -12 || p.x > w + 12 || p.y < -12 || p.y > h + 12) continue;
      this._drawMarker(ctx, p.x, p.y, item.type, item.short);
    }

    // Active mission pickup/dropoff marker (edge-clamped like GTA V so you always see its direction!)
    if (target) {
      const tp = this._worldToMinimap(target.x, target.z, bikeState.x, bikeState.z, this.smoothHeading, w, h);
      const pad = 16;
      const cx = w * 0.5;
      const cy = h * 0.5;
      const dx = tp.x - cx;
      const dy = tp.y - cy;
      const maxR = Math.min(cx, cy) - pad;
      const d = Math.hypot(dx, dy);
      const drawX = d > maxR ? cx + (dx / d) * maxR : tp.x;
      const drawY = d > maxR ? cy + (dy / d) * maxR : tp.y;
      this._drawMarker(ctx, drawX, drawY, target.kind, '');
    }

    // Centered crisp GTA-style Player Directional Arrow (always points UP while world rotates)
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0d1016';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(7.5, 8);
    ctx.lineTo(0, 3.8);
    ctx.lineTo(-7.5, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Subtle rotating North "N" compass badge on the outer radar ring
    const nAngle = this.smoothHeading;
    const nR = w * 0.5 - 14;
    const nx = w * 0.5 + Math.sin(nAngle) * nR;
    const ny = h * 0.5 - Math.cos(nAngle) * nR;
    ctx.save();
    ctx.fillStyle = 'rgba(10, 14, 20, 0.88)';
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(nx, ny, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f2d57c';
    ctx.font = '900 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', nx, ny + 0.5);
    ctx.restore();

    // Subtle vignette bezel sheen inside the map viewport
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.34, w * 0.5, h * 0.5, w * 0.54);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(6, 9, 14, 0.42)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }
}
