import * as THREE from 'three';
import { seededRandom } from '../utils/math.js';

export class TextureLibrary {
  constructor(maxAnisotropy = 4) {
    this.maxAnisotropy = maxAnisotropy;
    this.cache = new Map();
  }

  _makeCanvas(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas;
  }

  _toTexture(canvas, { repeatX = 1, repeatY = 1, srgb = true, wrap = true } = {}) {
    const tex = new THREE.CanvasTexture(canvas);
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    if (wrap) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX, repeatY);
    } else {
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
    }
    tex.needsUpdate = true;
    return tex;
  }

  _canvasToNormalMap(sourceCanvas, strength = 2.0, options = {}) {
    const w = sourceCanvas.width;
    const h = sourceCanvas.height;
    const sctx = sourceCanvas.getContext('2d');
    const src = sctx.getImageData(0, 0, w, h).data;
    const outCanvas = this._makeCanvas(w, h);
    const octx = outCanvas.getContext('2d');
    const out = octx.createImageData(w, h);
    const d = out.data;

    const sample = (x, y) => {
      const cx = (x + w) % w;
      const cy = (y + h) % h;
      const i = (cy * w + cx) * 4;
      return (src[i] * 0.299 + src[i + 1] * 0.587 + src[i + 2] * 0.114) / 255;
    };

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
        const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
        const dz = 1.0;
        const len = Math.hypot(dx, dy, dz) || 1;
        const idx = (y * w + x) * 4;
        d[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
        d[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
        d[idx + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
        d[idx + 3] = 255;
      }
    }
    octx.putImageData(out, 0, 0);
    return this._toTexture(outCanvas, { ...options, srgb: false });
  }

  _canvasToAoMap(sourceCanvas, options = {}) {
    const w = sourceCanvas.width;
    const h = sourceCanvas.height;
    const sctx = sourceCanvas.getContext('2d');
    const src = sctx.getImageData(0, 0, w, h).data;
    const outCanvas = this._makeCanvas(w, h);
    const octx = outCanvas.getContext('2d');
    const out = octx.createImageData(w, h);
    const d = out.data;
    for (let i = 0; i < src.length; i += 4) {
      const l = (src[i] * 0.299 + src[i + 1] * 0.587 + src[i + 2] * 0.114) / 255;
      const ao = Math.round(Math.min(255, Math.max(95, (0.48 + l * 0.62) * 255)));
      d[i] = ao;
      d[i + 1] = ao;
      d[i + 2] = ao;
      d[i + 3] = 255;
    }
    octx.putImageData(out, 0, 0);
    return this._toTexture(outCanvas, { ...options, srgb: false });
  }

  getAsphalt(repeatX = 1, repeatY = 1) {
    const key = `asphalt_${repeatX}_${repeatY}`;
    if (this.cache.has(key)) return this.cache.get(key);

    const size = 512;
    const c = this._makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const r = seededRandom(101);

    ctx.fillStyle = '#26292e';
    ctx.fillRect(0, 0, size, size);

    // Subtle aggregate noise
    for (let i = 0; i < 16000; i++) {
      const x = r() * size;
      const y = r() * size;
      const v = 24 + Math.floor(r() * 34);
      const a = 0.25 + r() * 0.45;
      ctx.fillStyle = `rgba(${v},${v + 2},${v + 4},${a})`;
      ctx.fillRect(x, y, 1 + r() * 2, 1 + r() * 2);
    }

    // Tire wear tracks
    ctx.fillStyle = 'rgba(14,16,19,0.22)';
    ctx.fillRect(size * 0.2, 0, size * 0.12, size);
    ctx.fillRect(size * 0.68, 0, size * 0.12, size);

    // Subtle dusty shoulder dirt along edges
    const dirtGradL = ctx.createLinearGradient(0, 0, 58, 0);
    dirtGradL.addColorStop(0, 'rgba(92,82,66,0.34)');
    dirtGradL.addColorStop(1, 'rgba(92,82,66,0)');
    ctx.fillStyle = dirtGradL;
    ctx.fillRect(0, 0, 58, size);
    const dirtGradR = ctx.createLinearGradient(size - 58, 0, size, 0);
    dirtGradR.addColorStop(0, 'rgba(92,82,66,0)');
    dirtGradR.addColorStop(1, 'rgba(92,82,66,0.34)');
    ctx.fillStyle = dirtGradR;
    ctx.fillRect(size - 58, 0, 58, size);

    // Realistic branching hairline road cracks
    ctx.strokeStyle = 'rgba(8,10,12,0.72)';
    for (let cIdx = 0; cIdx < 7; cIdx++) {
      let cx = r() * size;
      let cy = r() * size;
      ctx.lineWidth = 0.8 + r() * 1.4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 10; s++) {
        cx += (r() - 0.5) * 28;
        cy += 8 + r() * 18;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }

    // Subtle tar patches
    ctx.fillStyle = 'rgba(16,18,22,0.35)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(r() * size, r() * size, 12 + r() * 28, 6 + r() * 14, r() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    // Roughness map with smooth puddle spots
    const rc = this._makeCanvas(size, size);
    const rctx = rc.getContext('2d');
    rctx.fillStyle = '#d4d4d4';
    rctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 3000; i++) {
      const g = 180 + Math.floor(r() * 65);
      rctx.fillStyle = `rgb(${g},${g},${g})`;
      rctx.fillRect(r() * size, r() * size, 3, 3);
    }
    // Puddles (darker = glossier)
    for (let i = 0; i < 5; i++) {
      const px = r() * size;
      const py = r() * size;
      const pr = 28 + r() * 54;
      const grad = rctx.createRadialGradient(px, py, 4, px, py, pr);
      grad.addColorStop(0, 'rgba(20,20,20,0.85)');
      grad.addColorStop(0.65, 'rgba(45,45,45,0.55)');
      grad.addColorStop(1, 'rgba(210,210,210,0)');
      rctx.fillStyle = grad;
      rctx.beginPath();
      rctx.ellipse(px, py, pr, pr * (0.65 + r() * 0.4), r() * Math.PI, 0, Math.PI * 2);
      rctx.fill();
    }

    const result = {
      map: this._toTexture(c, { repeatX, repeatY, srgb: true }),
      roughnessMap: this._toTexture(rc, { repeatX, repeatY, srgb: false }),
      normalMap: this._canvasToNormalMap(c, 3.2, { repeatX, repeatY }),
      aoMap: this._canvasToAoMap(c, { repeatX, repeatY })
    };
    this.cache.set(key, result);
    return result;
  }

  getTireRubber() {
    const key = 'tire_rubber';
    if (this.cache.has(key)) return this.cache.get(key);
    const size = 256;
    const c = this._makeCanvas(size, size);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#181a1e';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#090a0c';
    ctx.lineWidth = 5;
    for (let y = -16; y < size + 32; y += 22) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size * 0.45, y + 18);
      ctx.moveTo(size, y);
      ctx.lineTo(size * 0.55, y + 18);
      ctx.stroke();
    }
    const result = {
      map: this._toTexture(c, { repeatX: 4, repeatY: 1, srgb: true }),
      normalMap: this._canvasToNormalMap(c, 4.0, { repeatX: 4, repeatY: 1 })
    };
    this.cache.set(key, result);
    return result;
  }

  getFabric() {
    const key = 'fabric_weave';
    if (this.cache.has(key)) return this.cache.get(key);
    const size = 128;
    const c = this._makeCanvas(size, size);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 4) {
      for (let x = 0; x < size; x += 4) {
        const alt = ((x + y) / 4) % 2 === 0;
        ctx.fillStyle = alt ? '#949494' : '#6c6c6c';
        ctx.fillRect(x, y, 3, 3);
      }
    }
    const normalMap = this._canvasToNormalMap(c, 2.2, { repeatX: 3, repeatY: 3 });
    this.cache.set(key, normalMap);
    return normalMap;
  }

  getPaverSidewalk(repeatX = 4, repeatY = 4) {
    const key = `paver_${repeatX}_${repeatY}`;
    if (this.cache.has(key)) return this.cache.get(key);

    const size = 256;
    const c = this._makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const r = seededRandom(202);

    ctx.fillStyle = '#5e5c58';
    ctx.fillRect(0, 0, size, size);

    const tileW = 32;
    const tileH = 16;
    for (let row = 0; row < size / tileH; row++) {
      const offset = (row % 2) * (tileW / 2);
      for (let col = -1; col < size / tileW + 1; col++) {
        const x = col * tileW + offset;
        const y = row * tileH;
        const shade = 112 + Math.floor(r() * 28);
        const warm = r() > 0.65 ? 10 : 0;
        ctx.fillStyle = `rgb(${shade + warm},${shade + Math.floor(warm * 0.3)},${shade - 4})`;
        ctx.fillRect(x + 1, y + 1, tileW - 2, tileH - 2);
      }
    }

    const result = this._toTexture(c, { repeatX, repeatY, srgb: true });
    this.cache.set(key, result);
    return result;
  }

  getKerbStripe(repeatX = 8) {
    const key = `kerb_${repeatX}`;
    if (this.cache.has(key)) return this.cache.get(key);
    const c = this._makeCanvas(256, 64);
    const ctx = c.getContext('2d');
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#1b1d22' : '#d9c84a';
      ctx.fillRect(i * 64, 0, 64, 64);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, 44, 256, 20);
    const tex = this._toTexture(c, { repeatX, repeatY: 1, srgb: true });
    this.cache.set(key, tex);
    return tex;
  }

  getGroundGrass(repeatX = 24, repeatY = 24) {
    const key = `ground_${repeatX}_${repeatY}`;
    if (this.cache.has(key)) return this.cache.get(key);
    const size = 256;
    const c = this._makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const r = seededRandom(303);
    ctx.fillStyle = '#3b4238';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 3200; i++) {
      const g = 52 + Math.floor(r() * 34);
      ctx.fillStyle = `rgba(${g - 4},${g + 6},${g - 8},0.35)`;
      ctx.fillRect(r() * size, r() * size, 3 + r() * 4, 3 + r() * 4);
    }
    const tex = this._toTexture(c, { repeatX, repeatY, srgb: true });
    this.cache.set(key, tex);
    return tex;
  }

  getGlassTower(variant = 0) {
    const key = `glass_tower_${variant}`;
    if (this.cache.has(key)) return this.cache.get(key);

    const w = 512;
    const h = 512;
    const c = this._makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const ec = this._makeCanvas(w, h);
    const ectx = ec.getContext('2d');
    const r = seededRandom(400 + variant * 17);

    const palettes = [
      { frame: '#1b2733', glass: '#28455e', lit: '#ffe0a3' },
      { frame: '#232830', glass: '#304854', lit: '#cfe8ff' },
      { frame: '#2b242c', glass: '#38465e', lit: '#ffd399' }
    ];
    const pal = palettes[variant % palettes.length];

    ctx.fillStyle = pal.frame;
    ctx.fillRect(0, 0, w, h);
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, w, h);

    const cols = 8;
    const rows = 12;
    const padX = 6;
    const padY = 6;
    const cw = w / cols;
    const ch = h / rows;

    for (let row = 0; row < rows; row++) {
      // Spandrel band
      ctx.fillStyle = pal.frame;
      ctx.fillRect(0, row * ch, w, padY + 4);
      for (let col = 0; col < cols; col++) {
        const x = col * cw + padX;
        const y = row * ch + padY + 2;
        const ww = cw - padX * 2;
        const wh = ch - padY - 6;
        const grad = ctx.createLinearGradient(x, y, x + ww, y + wh);
        grad.addColorStop(0, pal.glass);
        grad.addColorStop(1, '#192a38');
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, ww, wh);

        // Occasional lit office rooms
        const litChance = row === 0 ? 0.85 : 0.34;
        if (r() < litChance) {
          const alpha = 0.4 + r() * 0.5;
          ctx.fillStyle = `rgba(255,220,165,${alpha * 0.35})`;
          ctx.fillRect(x + 2, y + 2, ww - 4, wh - 4);
          ectx.fillStyle = pal.lit;
          ectx.globalAlpha = alpha * 0.78;
          ectx.fillRect(x + 2, y + 2, ww - 4, wh - 4);
          ectx.globalAlpha = 1;
        }
        // Subtle diagonal sky reflection
        ctx.fillStyle = 'rgba(180,220,255,0.08)';
        ctx.beginPath();
        ctx.moveTo(x, y + wh);
        ctx.lineTo(x + ww * 0.55, y);
        ctx.lineTo(x + ww, y);
        ctx.lineTo(x + ww * 0.45, y + wh);
        ctx.closePath();
        ctx.fill();
      }
    }

    const result = {
      map: this._toTexture(c, { repeatX: 1, repeatY: 1, srgb: true }),
      emissiveMap: this._toTexture(ec, { repeatX: 1, repeatY: 1, srgb: true })
    };
    this.cache.set(key, result);
    return result;
  }

  getJaipurFacade(variant = 0) {
    const key = `jaipur_${variant}`;
    if (this.cache.has(key)) return this.cache.get(key);

    const w = 512;
    const h = 512;
    const c = this._makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const ec = this._makeCanvas(w, h);
    const ectx = ec.getContext('2d');
    const r = seededRandom(500 + variant * 13);

    const walls = ['#b86b5e', '#c67d63', '#c8a57e', '#b56e68'];
    const base = walls[variant % walls.length];
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    ectx.fillStyle = '#000';
    ectx.fillRect(0, 0, w, h);

    // Plaster weathering
    for (let i = 0; i < 4000; i++) {
      ctx.fillStyle = r() > 0.5 ? 'rgba(255,245,230,0.045)' : 'rgba(60,30,25,0.05)';
      ctx.fillRect(r() * w, r() * h, 4, 4);
    }

    const floors = 4;
    const cols = 4;
    const fh = h / floors;
    const cw = w / cols;

    for (let f = 0; f < floors; f++) {
      // Cream sandstone cornice band
      ctx.fillStyle = '#e7d6be';
      ctx.fillRect(0, f * fh, w, 10);
      ctx.fillStyle = '#9c5247';
      ctx.fillRect(0, f * fh + 10, w, 4);

      for (let col = 0; col < cols; col++) {
        const cx = col * cw + cw * 0.5;
        const wy = f * fh + 32;
        const ww = 54;
        const wh = 68;

        // Arched jharokha border
        ctx.fillStyle = '#ecdcc4';
        ctx.beginPath();
        ctx.arc(cx, wy + 22, ww * 0.58, Math.PI, 0);
        ctx.lineTo(cx + ww * 0.58, wy + wh + 6);
        ctx.lineTo(cx - ww * 0.58, wy + wh + 6);
        ctx.closePath();
        ctx.fill();

        // Dark recessed window arch
        ctx.fillStyle = '#242023';
        ctx.beginPath();
        ctx.arc(cx, wy + 22, ww * 0.44, Math.PI, 0);
        ctx.lineTo(cx + ww * 0.44, wy + wh);
        ctx.lineTo(cx - ww * 0.44, wy + wh);
        ctx.closePath();
        ctx.fill();

        if (r() < 0.42) {
          ectx.fillStyle = '#ffd59a';
          ectx.globalAlpha = 0.7;
          ectx.beginPath();
          ectx.arc(cx, wy + 22, ww * 0.38, Math.PI, 0);
          ectx.lineTo(cx + ww * 0.38, wy + wh - 4);
          ectx.lineTo(cx - ww * 0.38, wy + wh - 4);
          ectx.closePath();
          ectx.fill();
          ectx.globalAlpha = 1;
        }

        // Balcony railing
        ctx.fillStyle = '#d7c3a8';
        ctx.fillRect(cx - ww * 0.65, wy + wh + 6, ww * 1.3, 14);
        ctx.fillStyle = '#2c2220';
        for (let bx = -24; bx <= 24; bx += 12) {
          ctx.fillRect(cx + bx, wy + wh + 8, 3, 10);
        }
      }
    }

    const result = {
      map: this._toTexture(c, { repeatX: 1, repeatY: 1, srgb: true }),
      emissiveMap: this._toTexture(ec, { repeatX: 1, repeatY: 1, srgb: true })
    };
    this.cache.set(key, result);
    return result;
  }

  getApartmentFacade(variant = 0) {
    const key = `apt_${variant}`;
    if (this.cache.has(key)) return this.cache.get(key);

    const w = 512;
    const h = 512;
    const c = this._makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const ec = this._makeCanvas(w, h);
    const ectx = ec.getContext('2d');
    const r = seededRandom(600 + variant * 19);

    const tones = ['#cbc4b8', '#b8b2a8', '#d2c2aa', '#a9afb6'];
    const accent = ['#7a362f', '#3d5161', '#8f6c47', '#4a5649'][variant % 4];
    ctx.fillStyle = tones[variant % tones.length];
    ctx.fillRect(0, 0, w, h);
    ectx.fillStyle = '#000';
    ectx.fillRect(0, 0, w, h);

    // Accent vertical strips
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 22, h);
    ctx.fillRect(w - 22, 0, 22, h);

    const floors = 6;
    const cols = 4;
    const fh = h / floors;
    const cw = (w - 44) / cols;

    for (let f = 0; f < floors; f++) {
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(0, f * fh, w, 6);
      for (let col = 0; col < cols; col++) {
        const x = 22 + col * cw + 10;
        const y = f * fh + 14;
        const ww = cw - 20;
        const wh = fh - 26;

        // Recessed balcony shadow
        ctx.fillStyle = '#383d44';
        ctx.fillRect(x, y, ww, wh);
        // Window glass
        ctx.fillStyle = '#253542';
        ctx.fillRect(x + 8, y + 6, ww - 16, wh - 20);
        // Warm interior glow
        if (r() < 0.38) {
          ectx.fillStyle = r() > 0.3 ? '#ffdda1' : '#c6e5ff';
          ectx.globalAlpha = 0.65;
          ectx.fillRect(x + 10, y + 8, ww - 20, wh - 24);
          ectx.globalAlpha = 1;
        }
        // Balcony parapet wall
        ctx.fillStyle = tones[variant % tones.length];
        ctx.fillRect(x - 2, y + wh - 16, ww + 4, 16);
        ctx.fillStyle = '#26292e';
        ctx.fillRect(x - 2, y + wh - 18, ww + 4, 3);
      }
    }

    const result = {
      map: this._toTexture(c, { repeatX: 1, repeatY: 1, srgb: true }),
      emissiveMap: this._toTexture(ec, { repeatX: 1, repeatY: 1, srgb: true })
    };
    this.cache.set(key, result);
    return result;
  }

  getSignboard(title, subtitle, bg = '#181417', accent = '#d4af37', text = '#ffffff') {
    const key = `sign_${title}_${bg}`;
    if (this.cache.has(key)) return this.cache.get(key);

    const c = this._makeCanvas(512, 128);
    const ctx = c.getContext('2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 500, 116);

    ctx.fillStyle = text;
    ctx.textAlign = 'center';
    ctx.font = '800 40px "Segoe UI", Arial, sans-serif';
    ctx.fillText(title, 256, 64);
    if (subtitle) {
      ctx.fillStyle = accent;
      ctx.font = '600 20px "Segoe UI", Arial, sans-serif';
      ctx.fillText(subtitle, 256, 98);
    }

    const tex = this._toTexture(c, { wrap: false, srgb: true });
    this.cache.set(key, tex);
    return tex;
  }

  getChinRiderLogo() {
    const key = 'chinrider_logo';
    if (this.cache.has(key)) return this.cache.get(key);

    const c = this._makeCanvas(512, 512);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#b91525';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle geometric diagonal sheen
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(260, 0);
    ctx.lineTo(120, 512);
    ctx.lineTo(0, 512);
    ctx.closePath();
    ctx.fill();

    // Gold border frame
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 10;
    ctx.strokeRect(26, 26, 460, 460);

    // Emblem circle
    ctx.fillStyle = '#0c0e12';
    ctx.beginPath();
    ctx.arc(256, 195, 92, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 6;
    ctx.stroke();

    // CR monogram
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 84px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CR', 256, 198);

    // Brand wordmark
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 56px "Segoe UI", Arial, sans-serif';
    ctx.fillText('CHINRIDER', 256, 355);

    ctx.fillStyle = '#f3d26c';
    ctx.font = '700 22px "Segoe UI", Arial, sans-serif';
    ctx.fillText('MADE FOR INDIA', 256, 405);

    // Reflective safety strip at bottom
    ctx.fillStyle = '#e8edf2';
    ctx.fillRect(26, 452, 460, 22);

    const tex = this._toTexture(c, { wrap: false, srgb: true });
    this.cache.set(key, tex);
    return tex;
  }

  getSpeedSign(speed = '50') {
    const key = `speed_sign_${speed}`;
    if (this.cache.has(key)) return this.cache.get(key);
    const c = this._makeCanvas(128, 128);
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);
    ctx.fillStyle = '#f4f4f4';
    ctx.beginPath();
    ctx.arc(64, 64, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d41b2a';
    ctx.lineWidth = 14;
    ctx.stroke();
    ctx.fillStyle = '#111111';
    ctx.font = '900 44px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(speed, 64, 66);
    const tex = this._toTexture(c, { wrap: false, srgb: true });
    this.cache.set(key, tex);
    return tex;
  }

  getPothole() {
    const key = 'pothole';
    if (this.cache.has(key)) return this.cache.get(key);
    const c = this._makeCanvas(128, 128);
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 56);
    grad.addColorStop(0, 'rgba(10,12,15,0.92)');
    grad.addColorStop(0.55, 'rgba(22,24,28,0.68)');
    grad.addColorStop(1, 'rgba(30,32,36,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(64, 64, 52, 36, 0.35, 0, Math.PI * 2);
    ctx.fill();
    const tex = this._toTexture(c, { wrap: false, srgb: true });
    this.cache.set(key, tex);
    return tex;
  }

  dispose() {
    this.cache.forEach((entry) => {
      if (entry.isTexture) entry.dispose();
      else {
        entry.map?.dispose();
        entry.roughnessMap?.dispose();
        entry.emissiveMap?.dispose();
      }
    });
    this.cache.clear();
  }
}
