import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * Production-ready progressive GLB/glTF vehicle loader.
 *
 * Reads ./models/manifest.json so ONLY verified local GLB files are fetched
 * (preventing 404 console errors when a slot uses the procedural fallback).
 * Every loaded GLB is automatically:
 *   - normalized to the target vehicle length in meters
 *   - grounded cleanly so its lowest vertex touches y = 0
 *   - centered on X/Z
 *   - shadow-enabled with PBR environment reflections preserved
 *   - scanned for wheel sub-meshes so wheels rotate with real vehicle speed
 */
export class VehicleModelLoader {
  constructor() {
    this.loader = new GLTFLoader();
    this.manifest = null;
    this.cache = new Map();
    this.loading = new Map();
  }

  async init() {
    try {
      const res = await fetch('./models/manifest.json', { cache: 'no-cache' });
      if (!res.ok) return null;
      this.manifest = await res.json();
      return this.manifest;
    } catch {
      return null;
    }
  }

  getEntry(type) {
    if (!this.manifest || !this.manifest.vehicles) return null;
    const entry = this.manifest.vehicles[type];
    if (!entry || !entry.enabled || !entry.url) return null;
    return entry;
  }

  async load(type, targetLength = 4.2, rotationOffsetY = 0) {
    const entry = this.getEntry(type);
    if (!entry) return null;

    if (this.cache.has(type)) {
      return this._cloneInstance(this.cache.get(type));
    }

    if (this.loading.has(type)) {
      const base = await this.loading.get(type);
      return base ? this._cloneInstance(base) : null;
    }

    const promise = new Promise((resolve) => {
      this.loader.load(
        entry.url,
        (gltf) => {
          const root = gltf.scene;
          const len = entry.targetLength || targetLength;
          const rotY = entry.rotationOffsetY ?? rotationOffsetY;

          const holder = new THREE.Group();
          root.rotation.y = rotY;
          holder.add(root);
          holder.updateMatrixWorld(true);

          // Normalize scale to exact real-world length (meters)
          const box = new THREE.Box3().setFromObject(holder);
          const size = box.getSize(new THREE.Vector3());
          const maxHoriz = Math.max(size.x, size.z, 0.001);
          const scale = len / maxHoriz;
          root.scale.multiplyScalar(scale);
          holder.updateMatrixWorld(true);

          // Center X/Z and ground lowest vertex to y = 0
          const scaledBox = new THREE.Box3().setFromObject(holder);
          const center = scaledBox.getCenter(new THREE.Vector3());
          root.position.x -= center.x;
          root.position.z -= center.z;
          root.position.y -= scaledBox.min.y;

          const wheelNames = [];
          holder.traverse((obj) => {
            if (obj.isMesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
            }
            const lname = (obj.name || '').toLowerCase();
            if (/^wheel_[a-z0-9]+$/.test(lname)) {
              wheelNames.push(obj.name);
            }
          });

          const template = { holder, wheelNames };
          this.cache.set(type, template);
          resolve(template);
        },
        undefined,
        () => resolve(null)
      );
    });

    this.loading.set(type, promise);
    const tpl = await promise;
    this.loading.delete(type);
    return tpl ? this._cloneInstance(tpl) : null;
  }

  _cloneInstance(template) {
    const clone = template.holder.clone(true);
    const wheels = [];
    if (template.wheelNames.length > 0) {
      clone.traverse((obj) => {
        if (template.wheelNames.includes(obj.name)) {
          wheels.push(obj);
        }
      });
    }
    return { group: clone, wheels };
  }
}
