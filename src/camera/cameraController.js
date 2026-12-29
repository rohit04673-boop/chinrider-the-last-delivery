import * as THREE from 'three';
import { clamp, damp } from '../utils/math.js';

export const CAMERA_MODES = ['chase', 'firstPerson', 'cinematic', 'showcase'];

export class CameraController {
  constructor(camera) {
    this.camera = camera;
    this.mode = 'chase';
    this.orbitYaw = 0;
    this.orbitPitch = 0.22;
    this.shakeAmount = 0;
    this.introTime = 0;
    this.endingTime = 0;
    this._currentPos = new THREE.Vector3(0, 4, 158);
    this._currentLook = new THREE.Vector3(0, 1.5, 146);
  }

  cycleMode() {
    const idx = CAMERA_MODES.indexOf(this.mode);
    this.mode = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length];
    this.orbitYaw = 0;
    return this.mode;
  }

  triggerShake(amount) {
    this.shakeAmount = Math.max(this.shakeAmount, amount);
  }

  updateIntro(dt, bikeState) {
    this.introTime += dt;
    const angle = this.introTime * 0.22;
    const radius = 9.5 + Math.sin(this.introTime * 0.35) * 1.6;
    const y = 3.2 + Math.sin(this.introTime * 0.28) * 1.2;
    const tx = bikeState.x + Math.sin(angle) * radius;
    const tz = bikeState.z + Math.cos(angle) * radius;

    this._currentPos.x = damp(this._currentPos.x, tx, 4, dt);
    this._currentPos.y = damp(this._currentPos.y, y, 4, dt);
    this._currentPos.z = damp(this._currentPos.z, tz, 4, dt);
    this.camera.position.copy(this._currentPos);
    this.camera.lookAt(bikeState.x, 1.35, bikeState.z - 0.5);
    this.camera.fov = damp(this.camera.fov, 54, 4, dt);
    this.camera.updateProjectionMatrix();
  }

  updateEnding(dt, bikeState) {
    this.endingTime += dt;
    const angle = Math.PI * 0.15 + Math.sin(this.endingTime * 0.16) * 0.65;
    const radius = 7.2 + Math.min(4.5, this.endingTime * 0.28);
    const y = 2.6 + Math.min(2.4, this.endingTime * 0.14);

    const tx = bikeState.x + Math.sin(angle) * radius;
    const tz = bikeState.z + Math.cos(angle) * radius;
    this._currentPos.x = damp(this._currentPos.x, tx, 2.5, dt);
    this._currentPos.y = damp(this._currentPos.y, y, 2.5, dt);
    this._currentPos.z = damp(this._currentPos.z, tz, 2.5, dt);
    this.camera.position.copy(this._currentPos);
    this.camera.lookAt(bikeState.x, 1.65, bikeState.z - 3.0);
    this.camera.fov = damp(this.camera.fov, 50, 2.5, dt);
    this.camera.updateProjectionMatrix();
  }

  update(dt, bikeState, orbitDelta, colliders) {
    if (orbitDelta.active) {
      this.orbitYaw -= orbitDelta.dx * 0.0055;
      this.orbitPitch = clamp(this.orbitPitch + orbitDelta.dy * 0.004, 0.05, 0.62);
    } else if (Math.abs(bikeState.speed) > 2) {
      // Smoothly recenter behind bike while moving
      this.orbitYaw = damp(this.orbitYaw, 0, 2.4, dt);
      this.orbitPitch = damp(this.orbitPitch, 0.22, 2.4, dt);
    }

    const sinH = Math.sin(bikeState.heading + this.orbitYaw);
    const cosH = Math.cos(bikeState.heading + this.orbitYaw);
    const speedRatio = clamp(Math.abs(bikeState.speed) / 28, 0, 1);

    let desiredPos = new THREE.Vector3();
    let desiredLook = new THREE.Vector3();
    let desiredFov = 58 + speedRatio * 14;

    if (this.mode === 'firstPerson') {
      const fx = Math.sin(bikeState.heading);
      const fz = Math.cos(bikeState.heading);
      desiredPos.set(bikeState.x - fx * 0.05, 1.68, bikeState.z - fz * 0.05);
      desiredLook.set(bikeState.x - fx * 18, 1.38 - bikeState.pitchAngle * 6, bikeState.z - fz * 18);
      desiredFov = 68 + speedRatio * 12;
      this._currentPos.copy(desiredPos);
      this._currentLook.copy(desiredLook);
    } else if (this.mode === 'showcase') {
      const a = performance.now() * 0.00055 + this.orbitYaw;
      desiredPos.set(
        bikeState.x + Math.sin(a) * 3.8,
        1.45 + Math.sin(a * 0.7) * 0.35,
        bikeState.z + Math.cos(a) * 3.8
      );
      desiredLook.set(bikeState.x, 1.05, bikeState.z);
      desiredFov = 46;
      this._currentPos.lerp(desiredPos, 1 - Math.exp(-7 * dt));
      this._currentLook.lerp(desiredLook, 1 - Math.exp(-10 * dt));
    } else if (this.mode === 'cinematic') {
      const side = Math.cos(performance.now() * 0.00045) * 3.4;
      const fx = Math.sin(bikeState.heading);
      const fz = Math.cos(bikeState.heading);
      const rx = fz;
      const rz = -fx;
      desiredPos.set(
        bikeState.x + fx * 6.8 + rx * side,
        1.75 + speedRatio * 0.6,
        bikeState.z + fz * 6.8 + rz * side
      );
      desiredLook.set(bikeState.x - fx * 8, 1.25, bikeState.z - fz * 8);
      desiredFov = 52 + speedRatio * 10;
      this._currentPos.lerp(desiredPos, 1 - Math.exp(-5 * dt));
      this._currentLook.lerp(desiredLook, 1 - Math.exp(-8 * dt));
    } else {
      // GTA-style third-person chase camera
      const dist = 5.6 + speedRatio * 1.4;
      const height = 2.35 + this.orbitPitch * 3.2;
      desiredPos.set(
        bikeState.x + sinH * dist,
        height,
        bikeState.z + cosH * dist
      );
      desiredLook.set(
        bikeState.x - Math.sin(bikeState.heading) * 7.5,
        1.35,
        bikeState.z - Math.cos(bikeState.heading) * 7.5
      );
      this._currentPos.lerp(desiredPos, 1 - Math.exp(-7.5 * dt));
      this._currentLook.lerp(desiredLook, 1 - Math.exp(-11 * dt));
    }

    // Collision-safe clamp so camera never clips inside buildings
    if (this.mode !== 'firstPerson' && colliders) {
      for (let i = 0; i < colliders.length; i++) {
        const b = colliders[i];
        if (
          this._currentPos.x > b.minX - 0.5 &&
          this._currentPos.x < b.maxX + 0.5 &&
          this._currentPos.z > b.minZ - 0.5 &&
          this._currentPos.z < b.maxZ + 0.5 &&
          this._currentPos.y < b.height
        ) {
          this._currentPos.x = damp(this._currentPos.x, bikeState.x, 14, dt);
          this._currentPos.z = damp(this._currentPos.z, bikeState.z, 14, dt);
          this._currentPos.y = Math.max(this._currentPos.y, 4.2);
          break;
        }
      }
    }

    // High-speed organic micro-shake + collision shake
    this.shakeAmount = damp(this.shakeAmount, 0, 7, dt);
    const t = performance.now() * 0.001;
    const highSpeedShake = speedRatio > 0.55 ? (speedRatio - 0.55) * 0.095 : 0;
    const totalShake = this.shakeAmount * 0.35 + highSpeedShake;
    const sx = (Math.sin(t * 23.1) + Math.sin(t * 41.7) * 0.5) * totalShake * 0.5;
    const sy = (Math.cos(t * 19.3) + Math.sin(t * 37.9) * 0.5) * totalShake * 0.38;

    this.camera.position.set(
      this._currentPos.x + sx,
      this._currentPos.y + sy,
      this._currentPos.z
    );
    this.camera.lookAt(this._currentLook);

    // Subtle cornering banking tilt + acceleration FOV kick
    this.camera.rotation.z += -bikeState.leanAngle * (this.mode === 'firstPerson' ? 0.38 : 0.14);
    const accelKick = bikeState.pitchAngle > 0.02 ? 4.5 : bikeState.braking ? -2.2 : 0;
    this.camera.fov = damp(this.camera.fov, desiredFov + accelKick, 6.5, dt);
    this.camera.updateProjectionMatrix();
  }
}
