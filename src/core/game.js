import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';

import { QUALITY_PRESETS, detectDefaultQuality } from './quality.js';
import { CinematicGradeShader } from './cinematicPass.js';
import { InputManager } from './input.js';
import { LightingManager } from './lighting.js';
import { TextureLibrary } from '../world/textures.js';
import { WeatherSystem } from '../world/weather.js';
import { VolumetricSystem } from '../world/volumetrics.js';
import { CityBuilder } from '../world/city.js';
import { LANDMARKS } from '../world/cityData.js';
import { Motorcycle } from '../vehicles/motorcycle.js';
import { TrafficManager } from '../vehicles/traffic.js';
import { PedestrianManager } from '../characters/pedestrians.js';
import { BikePhysics } from '../physics/bikePhysics.js';
import { CameraController } from '../camera/cameraController.js';
import { MissionManager } from '../missions/missionManager.js';
import { GPSSystem } from '../navigation/gps.js';
import { MinimapRenderer } from '../navigation/minimap.js';
import { AudioEngine } from '../audio/audioEngine.js';

export class ChinRiderGame {
  constructor(container, minimapCanvas, onUIUpdate, onGameEvent) {
    this.container = container;
    this.onUIUpdate = onUIUpdate;
    this.onGameEvent = onGameEvent;

    this.state = 'loading'; // 'loading' | 'title' | 'playing' | 'paused' | 'missionResult' | 'ending'
    this.qualityId = detectDefaultQuality();
    this.timePresetId = 'sunset';
    this.raining = false;
    this.motionBlurAmount = 0.6;
    this.lastTime = 0;
    this.rafId = null;

    this.input = new InputManager();
    this.audio = new AudioEngine();
    this.physics = new BikePhysics();
    this.missions = new MissionManager();
    this.minimap = new MinimapRenderer(minimapCanvas);

    this._initRenderer();
    this._initWorld();
    this._bindEvents();
  }

  _initRenderer() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      58,
      window.innerWidth / window.innerHeight,
      0.15,
      520
    );

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(this.renderer.domElement);

    // Subtle AAA post-processing (ACES + restrained bloom + filmic color grade + FXAA)
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.floor(window.innerWidth * 0.5), Math.floor(window.innerHeight * 0.5)),
      0.22,
      0.45,
      0.90
    );
    this.composer.addPass(this.bloomPass);
    this.cinematicPass = new ShaderPass(CinematicGradeShader);
    this.composer.addPass(this.cinematicPass);
    this.composer.addPass(new OutputPass());
    this.fxaaPass = new ShaderPass(FXAAShader);
    const pr = this.renderer.getPixelRatio();
    this.fxaaPass.material.uniforms.resolution.value.set(1 / (window.innerWidth * pr), 1 / (window.innerHeight * pr));
    this.composer.addPass(this.fxaaPass);
  }

  _initWorld() {
    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy() || 4);
    this.textures = new TextureLibrary(maxAniso);
    this.lighting = new LightingManager(this.scene, this.renderer);
    this.weather = new WeatherSystem(this.scene, 1600);
    this.volumetrics = new VolumetricSystem(this.scene, 420);
    this.cityBuilder = new CityBuilder(this.scene, this.textures, this.lighting, this.weather);
    const { colliders } = this.cityBuilder.build();
    this.colliders = colliders;

    this.motorcycle = new Motorcycle(this.scene, this.textures);
    this.traffic = new TrafficManager(this.scene, this.cityBuilder, this.audio, this.textures);
    this.pedestrians = new PedestrianManager(this.scene);
    this.gps = new GPSSystem(this.scene);
    this.camController = new CameraController(this.camera);

    this.applyQuality(this.qualityId);
    this.applyTimeOfDay(this.timePresetId);
    this.setRain(false);
    this.physics.reset(LANDMARKS.hub.x, LANDMARKS.hub.z, LANDMARKS.hub.heading);
    this.motorcycle.updateVisuals(0.016, this.physics, this.lighting.getPreset());
  }

  _bindEvents() {
    this.input.attachOrbitSurface(this.renderer.domElement);
    this.input.onAction = (action) => {
      this.audio.unlock();
      if (action === 'camera' && this.state === 'playing') {
        const mode = this.camController.cycleMode();
        this.onGameEvent?.('cameraMode', mode);
      } else if (action === 'pause') {
        if (this.state === 'playing') this.pause();
        else if (this.state === 'paused') this.resume();
      } else if (action === 'horn' && this.state === 'playing') {
        this.audio.playHorn();
      } else if (action === 'mute') {
        const next = !this.audio.muted;
        this.audio.setMuted(next);
        this.onGameEvent?.('muteChanged', next);
      } else if (action === 'resetBike' && this.state === 'playing') {
        this.restartCurrentMission();
      }
    };

    this.physics.onCollision = (dmg, impact) => {
      this.camController.triggerShake(impact);
      this.audio.playCollision(impact);
      this.onGameEvent?.('collision', { dmg, health: this.physics.health });
    };

    this.missions.onEvent = (type, payload) => {
      if (type === 'missionStart') {
        this.applyTimeOfDay(payload.lighting);
        this.setRain(payload.rain);
        this.audio.playNotification();
        this.onGameEvent?.('missionStart', payload);
      } else if (type === 'pickupComplete') {
        this.audio.playPickup();
        this.onGameEvent?.('pickupComplete', payload);
      } else if (type === 'deliveryComplete') {
        this.audio.playSuccess();
        this.state = 'missionResult';
        this.onGameEvent?.('deliveryComplete', payload);
      } else if (type === 'finalComplete') {
        this.audio.playSuccess();
        this.startEnding(true);
      } else if (type === 'failed') {
        this.state = 'missionResult';
        this.onGameEvent?.('failed', payload);
      }
    };

    window.addEventListener('resize', this._onResize);
  }

  _onResize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
    if (this.fxaaPass) {
      const pr = this.renderer.getPixelRatio();
      this.fxaaPass.material.uniforms.resolution.value.set(1 / (w * pr), 1 / (h * pr));
    }
  };

  setMotionBlur(amount) {
    this.motionBlurAmount = Math.max(0, Math.min(1, amount));
  }

  startLoop() {
    this.state = 'title';
    this.lastTime = performance.now();
    this.onGameEvent?.('ready');
    const tick = (now) => {
      this.rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this._update(dt);
      this._render();
    };
    this.rafId = requestAnimationFrame(tick);
  }

  startNewGame() {
    this.audio.unlock();
    this.missions.resetAll();
    this.physics.reset(LANDMARKS.hub.x, LANDMARKS.hub.z, LANDMARKS.hub.heading);
    this.camController.mode = 'chase';
    this.state = 'playing';
    this.audio.playTheme('gameplay');
    this.missions.startMission(0);
  }

  nextMission() {
    this.audio.unlock();
    const nextIdx = this.missions.currentIndex + 1;
    if (nextIdx >= this.missions.missions.length) {
      this.startEnding(true);
      return;
    }
    this.physics.health = Math.min(100, this.physics.health + 35);
    this.state = 'playing';
    this.audio.playTheme('gameplay');
    this.missions.startMission(nextIdx);
  }

  restartCurrentMission() {
    this.audio.unlock();
    const m = this.missions.getCurrentMission();
    if (this.missions.currentIndex === 0) {
      this.physics.reset(LANDMARKS.hub.x, LANDMARKS.hub.z, LANDMARKS.hub.heading);
    } else {
      const prevDrop = this.missions.missions[this.missions.currentIndex - 1].dropoff;
      this.physics.reset(prevDrop.x, prevDrop.z + 8, 0);
    }
    this.state = 'playing';
    this.audio.playTheme('gameplay');
    this.missions.startMission(this.missions.currentIndex);
    this.applyTimeOfDay(m.lighting);
    this.setRain(m.rain);
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.onGameEvent?.('paused');
  }

  resume() {
    if (this.state !== 'paused') return;
    this.audio.unlock();
    this.state = 'playing';
    this.onGameEvent?.('resumed');
  }

  returnToTitle() {
    this.state = 'title';
    this.physics.reset(LANDMARKS.hub.x, LANDMARKS.hub.z, LANDMARKS.hub.heading);
    this.applyTimeOfDay('sunset');
    this.setRain(false);
    this.gps.update(0.016, this.physics, null);
    this.audio.playTheme('intro');
    this.onGameEvent?.('title');
  }

  startEnding(fromFinalMission = false) {
    this.audio.unlock();
    this.state = 'ending';
    this.camController.endingTime = 0;
    this.physics.reset(LANDMARKS.horizonViewpoint.x, LANDMARKS.horizonViewpoint.z, 0);
    this.applyTimeOfDay('sunset');
    this.setRain(false);
    this.gps.update(0.016, this.physics, null);
    this.audio.playTheme('ending');
    this.onGameEvent?.('ending', { fromFinalMission });
  }

  applyQuality(id) {
    const q = QUALITY_PRESETS[id] || QUALITY_PRESETS.medium;
    this.qualityId = q.id;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pixelRatio));
    this.renderer.shadowMap.enabled = q.shadows;
    this.lighting.setShadowQuality(q.shadows, q.shadowMapSize);
    this.weather.setRainCount(q.rainCount);
    this.traffic.setActiveCount(q.trafficCount);
    this.pedestrians.setActiveCount(q.pedestrianCount);
    this.useBloom = q.bloom;
  }

  applyTimeOfDay(id) {
    this.timePresetId = id;
    this.lighting.applyPreset(id);
    if (this.volumetrics) this.volumetrics.applyAtmosphere(id);
  }

  setRain(enabled) {
    this.raining = !!enabled;
    this.weather.setRaining(this.raining);
  }

  _update(dt) {
    const active = this.state === 'playing';
    const preset = this.lighting.getPreset();
    this.cityBuilder.update(dt, this.physics, preset.streetLights);
    this.pedestrians.update(dt);

    if (active) {
      const inputState = this.input.getState();
      this.traffic.update(dt, this.physics, preset);
      this.physics.update(dt, inputState, this.colliders, this.traffic.getActiveVehicles());
      this.missions.update(dt, this.physics);
      const target = this.missions.getActiveTarget();
      this.gps.update(dt, this.physics, target);
      const orbitDelta = this.input.consumeOrbitDelta();
      this.camController.update(dt, this.physics, orbitDelta, this.colliders);
      this.minimap.render(dt, this.physics, this.traffic.getActiveVehicles(), target, this.gps.routePoints, {
        renderer: this.renderer,
        scene: this.scene,
        lighting: this.lighting,
        weather: this.weather,
        volumetrics: this.volumetrics,
        motorcycle: this.motorcycle
      });

      const roadDist = this.gps.routeDistance > 0
        ? Math.ceil(this.gps.routeDistance)
        : Math.ceil(this.missions.getDistanceToTarget(this.physics));

      this.onUIUpdate?.({
        speedKmh: this.physics.getSpeedKmh(),
        rpm: this.physics.rpm,
        gear: this.physics.gear,
        health: this.physics.health,
        distance: roadDist,
        nextTurn: this.gps.nextTurn,
        timeRemaining: this.missions.timeRemaining,
        mission: this.missions.getCurrentMission(),
        stage: this.missions.stage,
        target,
        coins: this.missions.coins,
        xp: this.missions.xp,
        cameraMode: this.camController.mode
      });
    } else if (this.state === 'title') {
      this.traffic.update(dt, { x: 9999, z: 9999, speed: 0 }, preset);
      this.camController.updateIntro(dt, this.physics);
    } else if (this.state === 'ending') {
      this.camController.updateEnding(dt, this.physics);
    } else {
      // paused or result keeps scene alive quietly
      this.input.consumeOrbitDelta();
    }

    this.motorcycle.updateVisuals(dt, this.physics, preset);
    this.lighting.update(dt, this.physics);
    this.weather.update(dt, this.physics);
    if (this.volumetrics) this.volumetrics.update(dt, this.physics);

    // Update cinematic post-processing (grain clock + adjustable speed radial motion blur)
    if (this.cinematicPass) {
      this.cinematicPass.uniforms.uTime.value += dt;
      const speedNorm = Math.max(0, Math.min(1, (Math.abs(this.physics.speed) - 10) / 22));
      this.cinematicPass.uniforms.uSpeedBlur.value = active ? speedNorm * this.motionBlurAmount : 0;
    }

    // 3D positional AudioListener + surface-reactive spatial audio
    this.audio.updateListener(this.physics.x, 1.5, this.physics.z, this.physics.heading);
    let surface = 'asphalt';
    if (this.physics.offRoad) surface = 'dirt';
    else if (this.raining) surface = 'water';
    else if (Math.abs(this.physics.z % 80) < 3.0) surface = 'steel';
    const pan = Math.max(-0.7, Math.min(0.7, -this.physics.steerAngle * 0.55));
    this.audio.updateBike(this.physics.rpm, this.physics.speed, active, this.raining && (active || this.state === 'title'), surface, pan);
  }

  _render() {
    if (this.useBloom) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }
}
