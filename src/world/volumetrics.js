import * as THREE from 'three';

export class VolumetricSystem {
  constructor(scene, count = 420) {
    this.scene = scene;
    this.count = count;
    this.spread = 68;
    this.height = 18;

    // Soft glowing radial dust mote sprite
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(255, 240, 210, 0.95)');
    g.addColorStop(0.45, 'rgba(255, 224, 175, 0.45)');
    g.addColorStop(1, 'rgba(255, 220, 170, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const sprite = new THREE.CanvasTexture(c);

    const positions = new Float32Array(count * 3);
    this.drifts = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3 + 0] = (Math.random() - 0.5) * this.spread;
      positions[i * 3 + 1] = 0.6 + Math.random() * this.height;
      positions[i * 3 + 2] = (Math.random() - 0.5) * this.spread;
      this.drifts[i * 3 + 0] = (Math.random() - 0.5) * 0.65;
      this.drifts[i * 3 + 1] = (Math.random() - 0.5) * 0.18;
      this.drifts[i * 3 + 2] = (Math.random() - 0.5) * 0.65;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    this.dustMat = new THREE.PointsMaterial({
      map: sprite,
      size: 0.48,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: 0xffd7a8
    });

    this.dust = new THREE.Points(geo, this.dustMat);
    this.dust.frustumCulled = false;
    this.scene.add(this.dust);
  }

  applyAtmosphere(presetId) {
    if (presetId === 'day') {
      this.dustMat.color.setHex(0xfff4df);
      this.dustMat.opacity = 0.28;
    } else if (presetId === 'evening') {
      this.dustMat.color.setHex(0xffd0b0);
      this.dustMat.opacity = 0.36;
    } else if (presetId === 'sunset') {
      this.dustMat.color.setHex(0xffbe80);
      this.dustMat.opacity = 0.48;
    } else {
      this.dustMat.color.setHex(0xb4ccf0);
      this.dustMat.opacity = 0.32;
    }
  }

  update(dt, focusPos) {
    this.dust.position.set(focusPos.x, 0, focusPos.z);
    const arr = this.dust.geometry.attributes.position.array;
    const half = this.spread * 0.5;
    for (let i = 0; i < this.count; i++) {
      const ix = i * 3;
      arr[ix] += this.drifts[ix] * dt;
      arr[ix + 1] += this.drifts[ix + 1] * dt;
      arr[ix + 2] += this.drifts[ix + 2] * dt;
      if (arr[ix] > half) arr[ix] = -half;
      else if (arr[ix] < -half) arr[ix] = half;
      if (arr[ix + 2] > half) arr[ix + 2] = -half;
      else if (arr[ix + 2] < -half) arr[ix + 2] = half;
      if (arr[ix + 1] < 0.5) arr[ix + 1] = this.height;
      else if (arr[ix + 1] > this.height) arr[ix + 1] = 0.6;
    }
    this.dust.geometry.attributes.position.needsUpdate = true;
  }
}
