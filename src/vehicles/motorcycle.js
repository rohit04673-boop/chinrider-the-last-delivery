import * as THREE from 'three';
import { buildRiderMesh } from '../characters/rider.js';
import { VehicleModelLoader } from './modelLoader.js';

export class Motorcycle {
  constructor(scene, textures) {
    this.scene = scene;
    this.textures = textures;
    this.root = new THREE.Group();
    this.bodyPivot = new THREE.Group(); // leans & pitches
    this.root.add(this.bodyPivot);

    this.proceduralGroup = new THREE.Group();
    this.bodyPivot.add(this.proceduralGroup);

    this.frontForkGroup = new THREE.Group(); // steers
    this.frontWheelSpin = new THREE.Group();
    this.rearWheelSpin = new THREE.Group();

    this.glbLoader = new VehicleModelLoader();
    this.glbModel = null;
    this.glbWheels = [];
    this.glbBrakeMats = [];
    this.usingGLB = false;

    this.blinkTimer = 0;
    this.engineVibTime = 0;

    this._buildBike();
    this.scene.add(this.root);
    this._loadHeroGLB();
  }

  async _loadHeroGLB() {
    const manifest = await this.glbLoader.init();
    if (!manifest || !this.glbLoader.getEntry('heroBike')) return;

    const loaded = await this.glbLoader.load('heroBike', 2.15);
    if (!loaded) {
      window.__CHINRIDER_HERO_GLB__ = { loaded: false, fallback: true };
      return;
    }

    // Hide procedural bike, rider & box so zero duplicates ever render
    this.proceduralGroup.visible = false;

    this.glbModel = loaded.group;
    this.glbWheels = loaded.wheels;
    this.glbFork = null;

    // Locate GLB articulated front fork pivot & taillight material
    this.glbBrakeMats = [];
    this.glbModel.traverse((obj) => {
      if ((obj.name || '').toLowerCase() === 'fork_front') {
        this.glbFork = obj;
      }
      if (obj.isMesh && obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m.name === 'TaillightLED') {
            this.glbBrakeMats.push(m);
          }
        }
      }
    });

    // Attach crisp ChinRider branded logo decal onto rear of the GLB delivery box
    const logoTex = this.textures.getChinRiderLogo();
    const decalMat = new THREE.MeshStandardMaterial({
      map: logoTex,
      roughness: 0.36,
      metalness: 0.1
    });
    const decalBack = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.4), decalMat);
    decalBack.position.set(0, 1.18, 1.1);
    this.glbModel.add(decalBack);

    this.bodyPivot.add(this.glbModel);
    this.usingGLB = true;

    window.__CHINRIDER_HERO_GLB__ = {
      loaded: true,
      url: './models/chinrider_bike.glb',
      forkArticulated: !!this.glbFork,
      wheels: this.glbWheels.map((w) => w.name)
    };
    console.info('[ChinRider] Hero motorcycle GLB loaded & active:', window.__CHINRIDER_HERO_GLB__);
  }

  _createWheel() {
    const wheel = new THREE.Group();
    const rubber = this.textures.getTireRubber();
    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x1a1c20,
      map: rubber.map,
      normalMap: rubber.normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.88,
      metalness: 0.04
    });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x262a31, roughness: 0.35, metalness: 0.82 });
    const discMat = new THREE.MeshStandardMaterial({ color: 0x8f96a0, roughness: 0.28, metalness: 0.92 });
    const redAccent = new THREE.MeshStandardMaterial({ color: 0xd91d2b, roughness: 0.38, metalness: 0.55 });

    // Torus tire
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.092, 14, 28), tireMat);
    tire.rotation.y = Math.PI / 2;
    tire.castShadow = true;
    wheel.add(tire);

    // Outer alloy rim
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.025, 10, 24), rimMat);
    rim.rotation.y = Math.PI / 2;
    wheel.add(rim);

    // Subtle red rim pinstripe
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.228, 0.008, 6, 24), redAccent);
    stripe.rotation.y = Math.PI / 2;
    stripe.position.x = 0.032;
    wheel.add(stripe);
    const stripe2 = stripe.clone();
    stripe2.position.x = -0.032;
    wheel.add(stripe2);

    // 5 split spokes
    for (let i = 0; i < 5; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.38, 0.024), rimMat);
      spoke.rotation.x = (i / 5) * Math.PI;
      wheel.add(spoke);
    }

    // Center hub + brake disc
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.14, 12), rimMat);
    hub.rotation.z = Math.PI / 2;
    wheel.add(hub);

    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.012, 20), discMat);
    disc.rotation.z = Math.PI / 2;
    disc.position.x = 0.068;
    wheel.add(disc);

    return wheel;
  }

  _buildBike() {
    const redPaint = new THREE.MeshStandardMaterial({ color: 0xcc1827, roughness: 0.28, metalness: 0.45 });
    const matteBlack = new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.62, metalness: 0.25 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x7d8490, roughness: 0.32, metalness: 0.85 });
    const goldFork = new THREE.MeshStandardMaterial({ color: 0xc89d3c, roughness: 0.3, metalness: 0.88 });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x141518, roughness: 0.88 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xb8c0ca, roughness: 0.2, metalness: 0.94 });

    // Grounded chassis anchor (procedural fallback hierarchy)
    // Front wheel assembly (pivots with steering fork)
    this.frontForkGroup.position.set(0, 0.37, -0.78);
    this.proceduralGroup.add(this.frontForkGroup);

    const fWheel = this._createWheel();
    this.frontWheelSpin.add(fWheel);
    this.frontForkGroup.add(this.frontWheelSpin);

    // USD front forks
    for (const s of [-1, 1]) {
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.42, 8), metalMat);
      lower.position.set(s * 0.115, 0.2, 0.08);
      lower.rotation.x = -0.36;
      this.frontForkGroup.add(lower);

      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.029, 0.42, 8), goldFork);
      upper.position.set(s * 0.115, 0.48, 0.18);
      upper.rotation.x = -0.36;
      this.frontForkGroup.add(upper);
    }

    // Front fender
    const fFender = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.46), matteBlack);
    fFender.position.set(0, 0.36, -0.02);
    fFender.rotation.x = -0.15;
    this.frontForkGroup.add(fFender);

    // Handlebar & cockpit
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.72, 8), matteBlack);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 0.68, 0.28);
    this.frontForkGroup.add(bar);

    for (const s of [-1, 1]) {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.15, 8), seatMat);
      grip.rotation.z = Math.PI / 2;
      grip.position.set(s * 0.34, 0.68, 0.28);
      this.frontForkGroup.add(grip);

      // Mirrors
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 6), matteBlack);
      stalk.position.set(s * 0.28, 0.79, 0.24);
      stalk.rotation.z = s * -0.45;
      this.frontForkGroup.add(stalk);

      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.075, 0.025), matteBlack);
      mirror.position.set(s * 0.34, 0.87, 0.23);
      this.frontForkGroup.add(mirror);
    }

    // Digital instrument cluster
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.04, 0.11), matteBlack);
    dash.position.set(0, 0.72, 0.19);
    dash.rotation.x = 0.55;
    this.frontForkGroup.add(dash);

    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.16, 0.08),
      new THREE.MeshBasicMaterial({ color: 0x2299dd })
    );
    screen.position.set(0, 0.742, 0.202);
    screen.rotation.x = -1.02;
    this.frontForkGroup.add(screen);

    // Streetfighter LED headlight cowl
    const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.24), redPaint);
    cowl.position.set(0, 0.58, 0.04);
    cowl.rotation.x = 0.18;
    this.frontForkGroup.add(cowl);

    this.headlightLensMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff5e0,
      emissiveIntensity: 3.0,
      roughness: 0.1
    });
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.11, 0.04), this.headlightLensMat);
    lens.position.set(0, 0.57, -0.08);
    this.frontForkGroup.add(lens);

    // Real SpotLight beam from motorcycle (mounted on bodyPivot so active for both GLB and fallback)
    this.headlight = new THREE.SpotLight(0xfff1d6, 2.8, 36, Math.PI / 5, 0.55, 1.3);
    this.headlight.position.set(0, 0.95, -0.86);
    const hlTarget = new THREE.Object3D();
    hlTarget.position.set(0, -0.5, -16);
    this.bodyPivot.add(hlTarget);
    this.headlight.target = hlTarget;
    this.bodyPivot.add(this.headlight);

    // Volumetric headlight air-scatter cone
    this.beamConeMat = new THREE.MeshBasicMaterial({
      color: 0xfff0d0,
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
    const beamCone = new THREE.Mesh(new THREE.ConeGeometry(2.1, 12.5, 20, 1, true), this.beamConeMat);
    beamCone.rotation.x = Math.PI / 2 + 0.08;
    beamCone.position.set(0, 0.62, -7.0);
    this.bodyPivot.add(beamCone);

    // Rear wheel & swingarm
    this.rearWheelSpin.position.set(0, 0.37, 0.78);
    const rWheel = this._createWheel();
    this.rearWheelSpin.add(rWheel);
    this.proceduralGroup.add(this.rearWheelSpin);

    for (const s of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.07, 0.65), matteBlack);
      arm.position.set(s * 0.13, 0.42, 0.48);
      arm.rotation.x = -0.16;
      this.proceduralGroup.add(arm);
    }

    // Engine block & belly pan
    const engine = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.48), matteBlack);
    engine.position.set(0, 0.52, -0.02);
    engine.castShadow = true;
    this.proceduralGroup.add(engine);

    const belly = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.52), redPaint);
    belly.position.set(0, 0.34, -0.1);
    this.proceduralGroup.add(belly);

    // Muscular sculpted teardrop fuel tank (beveled curve profile, not a flat box)
    const tankShape = new THREE.Shape();
    tankShape.moveTo(-0.34, -0.05);
    tankShape.quadraticCurveTo(-0.32, 0.19, -0.05, 0.22);
    tankShape.quadraticCurveTo(0.24, 0.21, 0.32, 0.0);
    tankShape.lineTo(0.22, -0.08);
    tankShape.lineTo(-0.24, -0.08);
    tankShape.closePath();
    const tankGeo = new THREE.ExtrudeGeometry(tankShape, {
      depth: 0.28,
      bevelEnabled: true,
      bevelSegments: 3,
      bevelSize: 0.055,
      bevelThickness: 0.055
    });
    tankGeo.center();
    tankGeo.rotateY(Math.PI / 2);
    const tankPaint = new THREE.MeshPhysicalMaterial({
      color: 0xcc1827,
      roughness: 0.24,
      metalness: 0.56,
      clearcoat: 0.92,
      clearcoatRoughness: 0.09
    });
    const tank = new THREE.Mesh(tankGeo, tankPaint);
    tank.position.set(0, 0.9, -0.18);
    tank.castShadow = true;
    this.proceduralGroup.add(tank);

    // Metallic silver tank side knee panels & trellis frame tubes
    for (const s of [-1, 1]) {
      const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.34), metalMat);
      shroud.position.set(s * 0.2, 0.84, -0.28);
      shroud.rotation.y = s * -0.18;
      shroud.castShadow = true;
      this.proceduralGroup.add(shroud);

      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.55, 6), tankPaint);
      strut.position.set(s * 0.17, 0.68, 0.1);
      strut.rotation.x = 1.02;
      this.proceduralGroup.add(strut);
    }

    // Split stepped seat
    const riderSeat = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.09, 0.44), seatMat);
    riderSeat.position.set(0, 0.78, 0.24);
    this.proceduralGroup.add(riderSeat);

    const pillionSeat = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.09, 0.34), seatMat);
    pillionSeat.position.set(0, 0.88, 0.6);
    pillionSeat.rotation.x = -0.16;
    this.proceduralGroup.add(pillionSeat);

    // Swept tail section
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.46), tankPaint);
    tail.position.set(0, 0.82, 0.66);
    tail.rotation.x = -0.2;
    tail.castShadow = true;
    this.proceduralGroup.add(tail);

    // Rear-mounted red ChinRider delivery box with branding on steel rack
    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.44), matteBlack);
    rack.position.set(0, 0.94, 0.86);
    this.proceduralGroup.add(rack);
    const logoTex = this.textures.getChinRiderLogo();
    const boxRed = new THREE.MeshStandardMaterial({ color: 0xb71524, roughness: 0.44, metalness: 0.14 });
    const boxLogo = new THREE.MeshStandardMaterial({ map: logoTex, roughness: 0.38, metalness: 0.12 });
    const rearBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.42), [
      boxRed, boxRed, boxRed, boxRed, boxLogo, boxLogo
    ]);
    rearBox.position.set(0, 1.17, 0.88);
    rearBox.castShadow = true;
    this.proceduralGroup.add(rearBox);
    const boxLid = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.055, 0.44), matteBlack);
    boxLid.position.set(0, 1.4, 0.88);
    this.proceduralGroup.add(boxLid);

    // Soft contact shadow grounded under hero motorcycle (stays active for both GLB & procedural)
    const sc = document.createElement('canvas');
    sc.width = 128;
    sc.height = 128;
    const sctx = sc.getContext('2d');
    const sg = sctx.createRadialGradient(64, 64, 10, 64, 64, 58);
    sg.addColorStop(0, 'rgba(0,0,0,0.68)');
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, 128, 128);
    const bikeShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 2.55),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false })
    );
    bikeShadow.rotation.x = -Math.PI / 2;
    bikeShadow.position.y = 0.04;
    this.root.add(bikeShadow);

    // Exhaust muffler on right side
    const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.62, 10), chromeMat);
    muffler.position.set(0.2, 0.48, 0.54);
    muffler.rotation.x = 1.38;
    muffler.castShadow = true;
    this.proceduralGroup.add(muffler);

    // Rear LED taillight (fallback mesh)
    this.brakeLightMat = new THREE.MeshStandardMaterial({
      color: 0x7a000c,
      emissive: 0xff1122,
      emissiveIntensity: 1.0,
      roughness: 0.2
    });
    const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.065, 0.04), this.brakeLightMat);
    tailLight.position.set(0, 0.84, 0.9);
    this.proceduralGroup.add(tailLight);

    // Subtle rim/backlight so the bike and ChinRider bag read clearly at night
    this.rearRimLight = new THREE.PointLight(0xffccd2, 1.35, 6.5, 1.6);
    this.rearRimLight.position.set(0, 1.35, 1.55);
    this.bodyPivot.add(this.rearRimLight);

    // Amber turn indicators (active on both GLB & procedural)
    this.indLeftMat = new THREE.MeshStandardMaterial({
      color: 0x5c3600,
      emissive: 0xffaa00,
      emissiveIntensity: 0.05
    });
    this.indRightMat = this.indLeftMat.clone();

    const indGeo = new THREE.BoxGeometry(0.06, 0.035, 0.035);
    const indL = new THREE.Mesh(indGeo, this.indLeftMat);
    indL.position.set(-0.2, 0.8, 0.95);
    this.bodyPivot.add(indL);
    const indR = new THREE.Mesh(indGeo, this.indRightMat);
    indR.position.set(0.2, 0.8, 0.95);
    this.bodyPivot.add(indR);

    // Attach ChinRider rider (procedural fallback only; GLB includes its sculpted rider)
    this.rider = buildRiderMesh(this.textures);
    this.proceduralGroup.add(this.rider.group);
  }

  updateVisuals(dt, state, lightingPreset) {
    // Rotate wheels based on forward speed (both GLB wheel_* groups & fallback)
    const wheelRadius = 0.36;
    const spinDelta = (state.speed / wheelRadius) * dt;
    if (this.usingGLB && this.glbWheels.length > 0) {
      for (const w of this.glbWheels) {
        w.rotation.x -= spinDelta;
      }
      if (this.glbFork) {
        this.glbFork.rotation.y = state.steerAngle * 0.42;
      }
    } else {
      this.frontWheelSpin.rotation.x -= spinDelta;
      this.rearWheelSpin.rotation.x -= spinDelta;
      this.frontForkGroup.rotation.y = state.steerAngle * 0.42;
      this.rider.torsoPivot.rotation.z = state.leanAngle * 0.25;
    }

    // Lean bike body into turns & pitch on accel/brake
    this.bodyPivot.rotation.z = state.leanAngle;
    this.bodyPivot.rotation.x = state.pitchAngle;

    // Engine vibration micro-shake
    this.engineVibTime += dt * (18 + Math.abs(state.speed) * 1.4);
    const vibAmp = state.speed > 0.5 ? 0.0028 : 0.0018;
    this.bodyPivot.position.y = Math.sin(this.engineVibTime) * vibAmp;

    // Brake light intensity (both GLB & procedural)
    const brakeInt = state.braking ? 5.0 : 0.9;
    this.brakeLightMat.emissiveIntensity = brakeInt;
    for (const bm of this.glbBrakeMats) {
      bm.emissiveIntensity = brakeInt;
    }

    // Headlight intensity matched to lighting preset
    const hl = lightingPreset ? lightingPreset.headlightIntensity : 2.5;
    this.headlight.intensity = hl;
    if (this.beamConeMat) {
      this.beamConeMat.opacity = Math.min(0.14, hl * 0.026);
    }

    // Turn indicators blink when steering
    this.blinkTimer += dt;
    const blinkOn = Math.floor(this.blinkTimer * 3.5) % 2 === 0;
    this.indLeftMat.emissiveIntensity = state.steerInput > 0.2 && blinkOn ? 3.5 : 0.05;
    this.indRightMat.emissiveIntensity = state.steerInput < -0.2 && blinkOn ? 3.5 : 0.05;

    // Transform root
    this.root.position.set(state.x, 0, state.z);
    this.root.rotation.y = state.heading;
  }

  getPosition() {
    return this.root.position;
  }
}
