import * as THREE from 'three';

export class WeatherSystem {
  constructor(scene, maxCount = 1600) {
    this.scene = scene;
    this.maxCount = maxCount;
    this.activeCount = 900;
    this.raining = false;
    this.wetness = 0;

    // Rain streaks rendered via LineSegments for crisp cinematic rain
    const positions = new Float32Array(maxCount * 2 * 3);
    this.velocities = new Float32Array(maxCount);
    this.spread = 76;
    this.height = 38;

    for (let i = 0; i < maxCount; i++) {
      const x = (Math.random() - 0.5) * this.spread;
      const y = Math.random() * this.height;
      const z = (Math.random() - 0.5) * this.spread;
      const len = 0.8 + Math.random() * 0.9;
      positions[i * 6 + 0] = x;
      positions[i * 6 + 1] = y;
      positions[i * 6 + 2] = z;
      positions[i * 6 + 3] = x + 0.08;
      positions[i * 6 + 4] = y - len;
      positions[i * 6 + 5] = z + 0.14;
      this.velocities[i] = 28 + Math.random() * 14;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setDrawRange(0, this.activeCount * 2);

    this.material = new THREE.LineBasicMaterial({
      color: 0xcfe2ff,
      transparent: true,
      opacity: 0.38,
      depthWrite: false
    });

    this.rainLines = new THREE.LineSegments(geo, this.material);
    this.rainLines.visible = false;
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);

    this.roadMaterials = [];
  }

  registerRoadMaterial(mat) {
    this.roadMaterials.push(mat);
  }

  setRaining(enabled) {
    this.raining = enabled;
    this.rainLines.visible = enabled;
  }

  setRainCount(count) {
    this.activeCount = Math.min(this.maxCount, Math.max(100, count));
    this.rainLines.geometry.setDrawRange(0, this.activeCount * 2);
  }

  update(dt, focusPos) {
    const targetWet = this.raining ? 1 : 0;
    this.wetness += (targetWet - this.wetness) * Math.min(1, dt * 1.4);

    // Dynamically adjust road roughness & metalness for wet puddle reflections
    for (const m of this.roadMaterials) {
      m.roughness = 0.88 - this.wetness * 0.58;
      m.metalness = 0.08 + this.wetness * 0.42;
    }

    if (!this.raining) return;

    this.rainLines.position.set(focusPos.x, 0, focusPos.z);
    const pos = this.rainLines.geometry.attributes.position.array;
    const half = this.spread * 0.5;
    for (let i = 0; i < this.activeCount; i++) {
      const drop = this.velocities[i] * dt;
      pos[i * 6 + 1] -= drop;
      pos[i * 6 + 4] -= drop;
      if (pos[i * 6 + 4] < 0) {
        const x = (Math.random() - 0.5) * this.spread;
        const y = this.height * (0.7 + Math.random() * 0.35);
        const z = (Math.random() - 0.5) * this.spread;
        const len = 0.9 + Math.random() * 0.85;
        pos[i * 6 + 0] = x;
        pos[i * 6 + 1] = y;
        pos[i * 6 + 2] = z;
        pos[i * 6 + 3] = x + 0.09;
        pos[i * 6 + 4] = y - len;
        pos[i * 6 + 5] = z + 0.14;
      } else if (pos[i * 6 + 0] > half || pos[i * 6 + 0] < -half) {
        pos[i * 6 + 0] = (Math.random() - 0.5) * this.spread;
        pos[i * 6 + 3] = pos[i * 6 + 0] + 0.09;
      }
    }
    this.rainLines.geometry.attributes.position.needsUpdate = true;
  }
}
