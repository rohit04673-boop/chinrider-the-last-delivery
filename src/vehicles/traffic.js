import { ROAD_COORDS, WORLD_LIMIT } from '../world/cityData.js';
import { seededRandom } from '../utils/math.js';
import { VehicleModelFactory } from './vehicleModels.js';
import { VehicleModelLoader } from './modelLoader.js';

// Realistic Indian urban road color palette (no toy/cartoon neon)
const INDIAN_COLORS = [
  0xe7e9ec, // Pearl White
  0xb8bec6, // Metallic Silver
  0x565e68, // Slate Metallic Grey
  0x181c22, // Obsidian Black
  0x1e334d, // Deep Navy Blue
  0x7c1d24, // Wine Red
  0xbfb59f  // Urban Beige
];

// Full Gurugram/Jaipur traffic mix (no repeated box clones)
const VEHICLE_ROSTER = [
  'hatchback',
  'sedan',
  'auto',
  'compactSuv',
  'scooter',
  'suv',
  'van',
  'deliveryBike',
  'bus',
  'auto',
  'hatchback',
  'truck',
  'sedan',
  'emergency',
  'compactSuv',
  'scooter',
  'van',
  'hatchback',
  'sedan',
  'auto',
  'suv',
  'deliveryBike',
  'truck',
  'bus',
  'compactSuv',
  'hatchback',
  'sedan',
  'scooter'
];

export class TrafficManager {
  constructor(scene, city, audio, textures) {
    this.scene = scene;
    this.city = city;
    this.audio = audio;
    this.factory = new VehicleModelFactory(textures);
    this.glbLoader = new VehicleModelLoader();
    this.vehicles = [];
    this.maxVehicles = 28;
    this.activeCount = 20;
    this.hornCooldown = 0;
    this.emergencyTimer = 0;

    this._buildPool();
    this._upgradeEnabledGLBs();
  }

  async _upgradeEnabledGLBs() {
    const manifest = await this.glbLoader.init();
    if (!manifest) return;
    for (const v of this.vehicles) {
      if (!this.glbLoader.getEntry(v.type)) continue;
      const loaded = await this.glbLoader.load(v.type, v.length);
      if (!loaded) continue;
      // Replace procedural body cleanly while preserving lane AI, collision radius, and transform
      const x = v.group.position.x;
      const z = v.group.position.z;
      const ry = v.group.rotation.y;
      const vis = v.group.visible;
      this.scene.remove(v.group);
      loaded.group.position.set(x, 0, z);
      loaded.group.rotation.y = ry;
      loaded.group.visible = vis;
      this.scene.add(loaded.group);
      v.group = loaded.group;
      if (loaded.wheels.length > 0) v.wheels = loaded.wheels;
    }
  }

  _buildPool() {
    const rand = seededRandom(5555);
    const lanes = [-80, 0, 80];

    for (let i = 0; i < this.maxVehicles; i++) {
      const type = VEHICLE_ROSTER[i % VEHICLE_ROSTER.length];
      let colorHex = INDIAN_COLORS[(i * 3 + Math.floor(rand() * 2)) % INDIAN_COLORS.length];
      if (type === 'bus') colorHex = i % 2 === 0 ? 0x1c5c6b : 0xb55e28; // Teal/Orange Indian city bus
      if (type === 'truck') colorHex = i % 2 === 0 ? 0x3b4d5e : 0x5c4b37;

      const built = this.factory.create(type, colorHex);
      const axis = i % 2 === 0 ? 'NS' : 'EW';
      const dir = rand() > 0.5 ? 1 : -1;
      const roadCoord = lanes[i % lanes.length];
      const laneOffset = dir * 3.85;
      // Spread evenly along roads so identical types never clump
      const travelPos = -155 + ((i * 37) % 310);

      const x = axis === 'NS' ? roadCoord + laneOffset : travelPos;
      const z = axis === 'NS' ? travelPos : roadCoord - laneOffset;

      let heading = 0;
      if (axis === 'NS') heading = dir > 0 ? Math.PI : 0;
      else heading = dir > 0 ? -Math.PI / 2 : Math.PI / 2;

      built.group.position.set(x, 0, z);
      built.group.rotation.y = heading;
      this.scene.add(built.group);

      this.vehicles.push({
        group: built.group,
        wheels: built.wheels,
        wheelRadius: built.wheelRadius,
        brakeMat: built.brakeMat,
        headMat: built.headMat,
        indMat: built.indMat,
        emergencyBar: built.emergencyBar,
        radius: built.radius,
        length: built.length,
        type,
        axis,
        dir,
        roadCoord,
        x,
        z,
        heading,
        cruiseSpeed: built.cruiseSpeed,
        speed: built.cruiseSpeed * 0.75
      });
    }
  }

  setActiveCount(count) {
    this.activeCount = Math.min(this.maxVehicles, Math.max(6, count));
    this.vehicles.forEach((v, i) => {
      v.group.visible = i < this.activeCount;
    });
  }

  getActiveVehicles() {
    return this.vehicles.slice(0, this.activeCount);
  }

  update(dt, bikeState, lightingPreset) {
    if (this.hornCooldown > 0) this.hornCooldown -= dt;
    this.emergencyTimer += dt;
    const flashA = Math.floor(this.emergencyTimer * 5.5) % 2 === 0;
    const nightBoost = lightingPreset && lightingPreset.streetLights > 0.35 ? 3.2 : 0.45;

    for (let i = 0; i < this.activeCount; i++) {
      const v = this.vehicles[i];
      let shouldStop = false;

      // Stop cleanly at upcoming red/yellow traffic signals
      for (const c of [-80, 0, 80]) {
        const dist = v.axis === 'NS' ? (c - v.z) * v.dir : (c - v.x) * v.dir;
        if (dist > 8 && dist < 18 + v.length * 0.45) {
          const state = v.axis === 'NS'
            ? this.city.getSignalState(v.roadCoord, c)
            : this.city.getSignalState(c, v.roadCoord);
          if (v.axis === 'NS' && (state === 'EW_GREEN' || state === 'EW_YELLOW')) shouldStop = true;
          if (v.axis === 'EW' && (state === 'NS_GREEN' || state === 'NS_YELLOW')) shouldStop = true;
        }
      }

      // Check distance to player motorcycle
      const dxP = bikeState.x - v.x;
      const dzP = bikeState.z - v.z;
      const forwardP = v.axis === 'NS' ? dzP * v.dir : dxP * v.dir;
      const lateralP = v.axis === 'NS' ? Math.abs(dxP) : Math.abs(dzP);
      if (forwardP > 0 && forwardP < v.length * 0.65 + 7.5 && lateralP < 2.6) {
        shouldStop = true;
        if (this.hornCooldown <= 0 && Math.abs(bikeState.speed) < 4 && forwardP < 10) {
          this.hornCooldown = 5.5;
          if (this.audio) this.audio.playHorn();
        }
      }

      // Safe following distance behind traffic ahead in same lane
      for (let j = 0; j < this.activeCount; j++) {
        if (i === j) continue;
        const o = this.vehicles[j];
        if (o.axis !== v.axis || o.dir !== v.dir || o.roadCoord !== v.roadCoord) continue;
        const dAhead = v.axis === 'NS' ? (o.z - v.z) * v.dir : (o.x - v.x) * v.dir;
        if (dAhead > 0 && dAhead < (v.length + o.length) * 0.5 + 6.2) {
          shouldStop = true;
          break;
        }
      }

      const prevSpeed = v.speed;
      const targetSpeed = shouldStop ? 0 : v.cruiseSpeed;
      v.speed += (targetSpeed - v.speed) * Math.min(1, dt * (shouldStop ? 4.2 : 1.9));
      const slowing = shouldStop || v.speed < prevSpeed - 0.08;

      // Active headlights (sunset/night) & brake lights (slowing/stopped)
      v.headMat.emissiveIntensity = nightBoost;
      v.brakeMat.emissiveIntensity = slowing ? 3.8 : 0.45;

      // Flashing emergency lightbar
      if (v.emergencyBar) {
        v.emergencyBar.redM.emissiveIntensity = flashA ? 4.2 : 0.2;
        v.emergencyBar.blueM.emissiveIntensity = flashA ? 0.2 : 4.2;
      }

      // Move along lane & wrap cleanly
      if (v.axis === 'NS') {
        v.z += v.dir * v.speed * dt;
        if (v.z > WORLD_LIMIT - 6) v.z = -(WORLD_LIMIT - 6);
        if (v.z < -(WORLD_LIMIT - 6)) v.z = WORLD_LIMIT - 6;
      } else {
        v.x += v.dir * v.speed * dt;
        if (v.x > WORLD_LIMIT - 6) v.x = -(WORLD_LIMIT - 6);
        if (v.x < -(WORLD_LIMIT - 6)) v.x = WORLD_LIMIT - 6;
      }

      // Rotate all wheels according to actual forward velocity
      const spinDelta = (v.speed / (v.wheelRadius || 0.34)) * dt;
      for (let w = 0; w < v.wheels.length; w++) {
        v.wheels[w].rotation.x -= spinDelta;
      }

      v.group.position.set(v.x, 0, v.z);
    }
  }
}
