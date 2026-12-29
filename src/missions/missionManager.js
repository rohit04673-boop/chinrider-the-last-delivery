import { MISSIONS } from './missions.js';

export class MissionManager {
  constructor() {
    this.missions = MISSIONS;
    this.currentIndex = 0;
    this.stage = 'idle'; // 'idle' | 'toPickup' | 'toDropoff' | 'completed' | 'failed'
    this.timeRemaining = 0;
    this.coins = 0;
    this.xp = 0;
    this.completedCount = 0;
    this.onEvent = null;
  }

  startMission(index = 0) {
    this.currentIndex = index;
    const m = this.missions[index];
    this.stage = 'toPickup';
    this.timeRemaining = m.timeLimit;
    if (this.onEvent) this.onEvent('missionStart', m);
  }

  restartCurrentMission() {
    this.startMission(this.currentIndex);
  }

  resetAll() {
    this.coins = 0;
    this.xp = 0;
    this.completedCount = 0;
    this.currentIndex = 0;
    this.stage = 'idle';
  }

  getCurrentMission() {
    return this.missions[this.currentIndex] || this.missions[0];
  }

  getActiveTarget() {
    const m = this.getCurrentMission();
    if (this.stage === 'toPickup') return { ...m.pickup, kind: 'pickup' };
    if (this.stage === 'toDropoff') return { ...m.dropoff, kind: 'dropoff' };
    return null;
  }

  getDistanceToTarget(bikeState) {
    const t = this.getActiveTarget();
    if (!t) return 0;
    const dx = t.x - bikeState.x;
    const dz = t.z - bikeState.z;
    return Math.sqrt(dx * dx + dz * dz);
  }

  update(dt, bikeState) {
    if (this.stage !== 'toPickup' && this.stage !== 'toDropoff') return;

    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.timeRemaining <= 0) {
      this.stage = 'failed';
      if (this.onEvent) this.onEvent('failed', { reason: 'Delivery timer expired!' });
      return;
    }

    if (bikeState.health <= 0) {
      this.stage = 'failed';
      if (this.onEvent) this.onEvent('failed', { reason: 'Motorcycle damaged from collisions.' });
      return;
    }

    const target = this.getActiveTarget();
    const dist = this.getDistanceToTarget(bikeState);
    if (dist <= 7.2) {
      const m = this.getCurrentMission();
      if (this.stage === 'toPickup') {
        this.stage = 'toDropoff';
        if (this.onEvent) this.onEvent('pickupComplete', m);
      } else if (this.stage === 'toDropoff') {
        const timeBonus = Math.round(this.timeRemaining * 2);
        this.coins += m.rewardCoins + timeBonus;
        this.xp += m.rewardXp;
        this.completedCount += 1;
        this.stage = 'completed';
        if (this.onEvent) {
          this.onEvent(m.isFinal ? 'finalComplete' : 'deliveryComplete', {
            mission: m,
            timeBonus
          });
        }
      }
    }
  }
}
