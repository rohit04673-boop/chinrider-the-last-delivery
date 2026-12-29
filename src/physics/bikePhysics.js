import { clamp, damp } from '../utils/math.js';
import { WORLD_LIMIT, isOnRoad } from '../world/cityData.js';

export class BikePhysics {
  constructor() {
    this.x = 0;
    this.z = 148;
    this.heading = 0; // 0 faces -Z
    this.speed = 0;   // m/s
    this.rpm = 1200;
    this.gear = 1;
    this.leanAngle = 0;
    this.pitchAngle = 0;
    this.steerAngle = 0;
    this.steerInput = 0;
    this.braking = false;
    this.health = 100;
    this.offRoad = false;
    this.collisionCooldown = 0;
    this.lastImpact = 0;
    this.onCollision = null;
  }

  reset(x = 0, z = 148, heading = 0) {
    this.x = x;
    this.z = z;
    this.heading = heading;
    this.speed = 0;
    this.rpm = 1200;
    this.gear = 1;
    this.leanAngle = 0;
    this.pitchAngle = 0;
    this.steerAngle = 0;
    this.health = 100;
    this.collisionCooldown = 0;
  }

  update(dt, input, colliders, trafficVehicles) {
    if (this.collisionCooldown > 0) this.collisionCooldown -= dt;

    this.offRoad = !isOnRoad(this.x, this.z);
    const maxSpeed = (input.boost ? 34 : 28) * (this.offRoad ? 0.62 : 1.0); // ~100–122 km/h

    const accelRate = input.boost ? 17.5 : 13.5;
    const brakeRate = 24.0;
    const drag = this.offRoad ? 8.5 : 4.2;

    this.braking = false;
    if (input.gas) {
      this.speed += accelRate * dt;
    } else if (input.brake) {
      if (this.speed > 0.5) {
        this.speed -= brakeRate * dt;
        this.braking = true;
      } else {
        // Gentle reverse walk
        this.speed -= 5.0 * dt;
      }
    } else {
      if (Math.abs(this.speed) < 0.25) this.speed = 0;
      else this.speed -= Math.sign(this.speed) * drag * dt;
    }

    this.speed = clamp(this.speed, -5.5, maxSpeed);

    // Steering responsiveness scales gracefully with speed
    this.steerInput = input.steer;
    const speedFactor = clamp(Math.abs(this.speed) / 4.5, 0, 1);
    const turnRate = (2.15 - clamp(Math.abs(this.speed) / 48, 0, 0.72)) * speedFactor;
    const dirSign = this.speed >= -0.05 ? 1 : -1;
    this.heading += input.steer * turnRate * dirSign * dt;

    // Visual angles
    this.steerAngle = damp(this.steerAngle, input.steer, 12, dt);
    const targetLean = input.steer * clamp(Math.abs(this.speed) / 14, 0, 1) * 0.42;
    this.leanAngle = damp(this.leanAngle, targetLean, 9, dt);

    const targetPitch = input.gas && this.speed < maxSpeed - 1 ? 0.045 : this.braking ? -0.065 : 0;
    this.pitchAngle = damp(this.pitchAngle, targetPitch, 8, dt);

    // Integrate motion (heading=0 moves along -Z)
    const prevX = this.x;
    const prevZ = this.z;
    const sinH = Math.sin(this.heading);
    const cosH = Math.cos(this.heading);
    this.x -= sinH * this.speed * dt;
    this.z -= cosH * this.speed * dt;

    // Keep inside city boundary
    if (Math.abs(this.x) > WORLD_LIMIT) {
      this.x = clamp(this.x, -WORLD_LIMIT, WORLD_LIMIT);
      this.speed *= 0.5;
    }
    if (Math.abs(this.z) > WORLD_LIMIT) {
      this.z = clamp(this.z, -WORLD_LIMIT, WORLD_LIMIT);
      this.speed *= 0.5;
    }

    // Building AABB collisions
    const bikeR = 0.75;
    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      if (
        this.x + bikeR > b.minX &&
        this.x - bikeR < b.maxX &&
        this.z + bikeR > b.minZ &&
        this.z - bikeR < b.maxZ
      ) {
        const impact = Math.abs(this.speed);
        this.x = prevX;
        this.z = prevZ;
        this.speed *= -0.22;
        if (impact > 4 && this.collisionCooldown <= 0) {
          this._registerImpact(impact * 1.15);
        }
        break;
      }
    }

    // Traffic vehicle collisions
    if (trafficVehicles) {
      for (let i = 0; i < trafficVehicles.length; i++) {
        const v = trafficVehicles[i];
        const dx = this.x - v.x;
        const dz = this.z - v.z;
        const minDist = v.radius + bikeR;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq) || 0.01;
          const nx = dx / dist;
          const nz = dz / dist;
          const push = minDist - dist + 0.08;
          this.x += nx * push;
          this.z += nz * push;
          const impact = Math.max(Math.abs(this.speed), Math.abs(v.speed) * 0.8);
          this.speed *= 0.35;
          if (impact > 3.5 && this.collisionCooldown <= 0) {
            this._registerImpact(impact * 1.25);
          }
        }
      }
    }

    // Gear & RPM simulation (6-speed 200cc streetbike)
    const kmh = Math.abs(this.speed) * 3.6;
    if (kmh < 20) this.gear = 1;
    else if (kmh < 38) this.gear = 2;
    else if (kmh < 58) this.gear = 3;
    else if (kmh < 78) this.gear = 4;
    else if (kmh < 98) this.gear = 5;
    else this.gear = 6;

    const gearBase = (this.gear - 1) * 18;
    const targetRpm = 1250 + clamp((kmh - gearBase) / 22, 0, 1) * 7600 + (input.gas ? 650 : 0);
    this.rpm = damp(this.rpm, clamp(targetRpm, 1150, 9800), 10, dt);
  }

  _registerImpact(severity) {
    this.collisionCooldown = 0.65;
    const dmg = clamp(Math.round(severity * 0.85), 4, 22);
    this.health = Math.max(0, this.health - dmg);
    this.lastImpact = clamp(severity / 22, 0.25, 1.0);
    if (this.onCollision) this.onCollision(dmg, this.lastImpact);
  }

  getSpeedKmh() {
    return Math.round(Math.abs(this.speed) * 3.6);
  }
}
