import * as THREE from 'three';
import { ROAD_COORDS, ROAD_WIDTH, WORLD_LIMIT } from '../world/cityData.js';
import { seededRandom } from '../utils/math.js';

export class PedestrianManager {
  constructor(scene) {
    this.scene = scene;
    this.peds = [];
    this.maxCount = 24;
    this.activeCount = 18;
    this._buildPool();
  }

  _buildPool() {
    const rand = seededRandom(8080);
    const shirtColors = [0xd64a3a, 0x2c6ca8, 0xe8b948, 0x4b8756, 0xe8e4dc, 0x7b4c8c, 0x2f3542];
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xa4714e, roughness: 0.78 });
    const pantMat = new THREE.MeshStandardMaterial({ color: 0x21262e, roughness: 0.85 });

    for (let i = 0; i < this.maxCount; i++) {
      const g = new THREE.Group();
      const shirtMat = new THREE.MeshStandardMaterial({
        color: shirtColors[i % shirtColors.length],
        roughness: 0.82
      });

      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.56, 0.22), shirtMat);
      torso.position.y = 1.15;
      torso.castShadow = true;
      g.add(torso);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), skinMat);
      head.position.y = 1.58;
      g.add(head);

      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.65, 0.14), pantMat);
      legL.position.set(-0.1, 0.52, 0);
      g.add(legL);
      const legR = legL.clone();
      legR.position.x = 0.1;
      g.add(legR);

      const road = ROAD_COORDS[1 + Math.floor(rand() * 3)]; // -80, 0, 80
      const side = rand() > 0.5 ? 1 : -1;
      const dir = rand() > 0.5 ? 1 : -1;
      const z = (rand() - 0.5) * 280;
      const x = road + side * (ROAD_WIDTH * 0.5 + 2.1);

      g.position.set(x, 0.2, z);
      g.rotation.y = dir > 0 ? 0 : Math.PI;
      this.scene.add(g);

      this.peds.push({
        group: g,
        legL,
        legR,
        x,
        z,
        dir,
        speed: 1.3 + rand() * 0.7,
        phase: rand() * Math.PI * 2
      });
    }
  }

  setActiveCount(count) {
    this.activeCount = Math.min(this.maxCount, Math.max(0, count));
    this.peds.forEach((p, i) => {
      p.group.visible = i < this.activeCount;
    });
  }

  update(dt) {
    for (let i = 0; i < this.activeCount; i++) {
      const p = this.peds[i];
      p.z += p.dir * p.speed * dt;
      if (p.z > WORLD_LIMIT - 16) p.dir = -1;
      if (p.z < -(WORLD_LIMIT - 16)) p.dir = 1;
      p.group.position.set(p.x, 0.2, p.z);
      p.group.rotation.y = p.dir > 0 ? 0 : Math.PI;

      p.phase += dt * p.speed * 4.8;
      const swing = Math.sin(p.phase) * 0.38;
      p.legL.rotation.x = swing;
      p.legR.rotation.x = -swing;
    }
  }
}
