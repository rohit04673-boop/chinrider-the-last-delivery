import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

// Lightweight FileReader polyfill for Node.js so GLTFExporter can emit binary .glb cleanly
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class FileReader {
    constructor() {
      this.onload = null;
      this.onloadend = null;
      this.onerror = null;
      this.result = null;
    }
    readAsArrayBuffer(blob) {
      blob
        .arrayBuffer()
        .then((buf) => {
          this.result = buf;
          if (this.onload) this.onload({ target: this });
          if (this.onloadend) this.onloadend({ target: this });
        })
        .catch((err) => {
          if (this.onerror) this.onerror(err);
        });
    }
  };
}

const OUT_DIR = path.resolve(process.cwd(), 'public/models');
fs.mkdirSync(OUT_DIR, { recursive: true });

// Shared PBR materials
const mat = {
  tire: new THREE.MeshStandardMaterial({ name: 'TireRubber', color: 0x16181c, roughness: 0.9, metalness: 0.04 }),
  alloy: new THREE.MeshStandardMaterial({ name: 'AlloyRim', color: 0xc2cad4, roughness: 0.24, metalness: 0.88 }),
  darkRim: new THREE.MeshStandardMaterial({ name: 'DarkAlloy', color: 0x262b33, roughness: 0.34, metalness: 0.82 }),
  disc: new THREE.MeshStandardMaterial({ name: 'BrakeDisc', color: 0x9097a1, roughness: 0.28, metalness: 0.92 }),
  caliperRed: new THREE.MeshStandardMaterial({ name: 'BrakeCaliper', color: 0xc41a28, roughness: 0.35, metalness: 0.45 }),
  plastic: new THREE.MeshStandardMaterial({ name: 'MatteTrim', color: 0x1b1f25, roughness: 0.72, metalness: 0.08 }),
  chrome: new THREE.MeshStandardMaterial({ name: 'Chrome', color: 0xd9dfe7, roughness: 0.14, metalness: 0.95 }),
  goldFork: new THREE.MeshStandardMaterial({ name: 'GoldAnodized', color: 0xc99c3a, roughness: 0.28, metalness: 0.86 }),
  glass: new THREE.MeshStandardMaterial({ name: 'TintedGlass', color: 0x152332, roughness: 0.08, metalness: 0.65, transparent: true, opacity: 0.8 }),
  mirror: new THREE.MeshStandardMaterial({ name: 'MirrorGlass', color: 0xd2deea, roughness: 0.05, metalness: 0.95 }),
  headlight: new THREE.MeshStandardMaterial({ name: 'HeadlightLED', color: 0xffffff, emissive: 0xfff0cc, emissiveIntensity: 0.8, roughness: 0.12 }),
  taillight: new THREE.MeshStandardMaterial({ name: 'TaillightLED', color: 0x80000c, emissive: 0xff1e2d, emissiveIntensity: 0.7, roughness: 0.18 }),
  indicator: new THREE.MeshStandardMaterial({ name: 'AmberIndicator', color: 0x704200, emissive: 0xffaa00, emissiveIntensity: 0.2, roughness: 0.25 }),
  plate: new THREE.MeshStandardMaterial({ name: 'NumberPlate', color: 0xecedef, roughness: 0.45, metalness: 0.08 }),
  seat: new THREE.MeshStandardMaterial({ name: 'LeatherSeat', color: 0x141518, roughness: 0.88, metalness: 0.02 }),
  bikeRed: new THREE.MeshStandardMaterial({ name: 'ChinRiderRed', color: 0xc81726, roughness: 0.24, metalness: 0.56 }),
  silver: new THREE.MeshStandardMaterial({ name: 'MetallicSilver', color: 0xbac1ca, roughness: 0.26, metalness: 0.72 }),
  suvBlue: new THREE.MeshStandardMaterial({ name: 'SlateBluePaint', color: 0x22384f, roughness: 0.28, metalness: 0.62 }),
  sedanGrey: new THREE.MeshStandardMaterial({ name: 'MetallicGreyPaint', color: 0x5c646e, roughness: 0.26, metalness: 0.68 }),
  autoGreen: new THREE.MeshStandardMaterial({ name: 'AutoGreen', color: 0x146334, roughness: 0.42, metalness: 0.28 }),
  autoYellow: new THREE.MeshStandardMaterial({ name: 'AutoYellow', color: 0xe3b122, roughness: 0.48, metalness: 0.08 }),
  busTeal: new THREE.MeshStandardMaterial({ name: 'BusTeal', color: 0x1c5c6b, roughness: 0.36, metalness: 0.38 }),
  ledBoard: new THREE.MeshStandardMaterial({ name: 'LEDBoard', color: 0xffb32c, emissive: 0xffa812, emissiveIntensity: 0.9 }),
  riderJacket: new THREE.MeshStandardMaterial({ name: 'RiderJacketRed', color: 0xb81625, roughness: 0.76, metalness: 0.05 }),
  riderBlack: new THREE.MeshStandardMaterial({ name: 'RiderArmorBlack', color: 0x181b21, roughness: 0.82, metalness: 0.08 }),
  helmetMat: new THREE.MeshStandardMaterial({ name: 'HelmetShell', color: 0x14171c, roughness: 0.2, metalness: 0.48 }),
  visorMat: new THREE.MeshStandardMaterial({ name: 'HelmetVisor', color: 0x0c1b29, roughness: 0.06, metalness: 0.92 }),
  goldStripe: new THREE.MeshStandardMaterial({ name: 'ChinRiderGold', color: 0xd4af37, roughness: 0.28, metalness: 0.86 })
};

function makeWheel(name, radius, width, spokes = 6, dark = false) {
  const w = new THREE.Group();
  w.name = name;
  const tire = new THREE.Mesh(
    new THREE.TorusGeometry(radius - width * 0.28, width * 0.33, 14, 28),
    mat.tire
  );
  tire.rotation.y = Math.PI / 2;
  tire.name = `${name}_tire`;
  w.add(tire);

  const rimMat = dark ? mat.darkRim : mat.alloy;
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width * 0.66, 20),
    rimMat
  );
  barrel.rotation.z = Math.PI / 2;
  w.add(barrel);

  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.45, radius * 0.45, width * 0.72, 16),
    mat.disc
  );
  disc.rotation.z = Math.PI / 2;
  w.add(disc);

  const caliper = new THREE.Mesh(new THREE.BoxGeometry(width * 0.25, radius * 0.24, radius * 0.2), mat.caliperRed);
  caliper.position.set(width * 0.34, radius * 0.22, -radius * 0.24);
  w.add(caliper);

  for (let i = 0; i < spokes; i++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(width * 0.76, radius * 1.06, Math.max(0.025, radius * 0.12)), rimMat);
    sp.rotation.x = (i / spokes) * Math.PI;
    w.add(sp);
  }
  return w;
}

function extrudeSideProfile(pts, width, bevel = 0.08, segments = 3) {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i];
    if (p.length === 4) s.quadraticCurveTo(p[0], p[1], p[2], p[3]);
    else s.lineTo(p[0], p[1]);
  }
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: bevel > 0,
    bevelSegments: segments,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel
  });
  geo.center();
  geo.rotateY(Math.PI / 2);
  return geo;
}

function addCarDetails(g, { width, frontZ, rearZ, headY, tailY, mirrorY, mirrorZ, handleY, doorZs }) {
  const fBumper = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.24, 0.26), mat.plastic);
  fBumper.position.set(0, 0.38, frontZ + 0.04);
  g.add(fBumper);
  const rBumper = fBumper.clone();
  rBumper.position.set(0, 0.4, rearZ - 0.04);
  g.add(rBumper);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(width * 0.56, 0.24, 0.08), mat.plastic);
  grille.position.set(0, 0.62, frontZ + 0.02);
  g.add(grille);
  for (let i = 0; i < 3; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(width * 0.5, 0.022, 0.1), mat.chrome);
    slat.position.set(0, 0.56 + i * 0.06, frontZ + 0.015);
    g.add(slat);
  }

  const plateF = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.11, 0.04), mat.plate);
  plateF.position.set(0, 0.38, frontZ + 0.17);
  g.add(plateF);
  const plateR = plateF.clone();
  plateR.position.set(0, 0.48, rearZ - 0.16);
  g.add(plateR);

  const hx = width * 0.36;
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.08), mat.headlight);
    hl.position.set(s * hx, headY, frontZ);
    g.add(hl);
    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.13, 0.08), mat.taillight);
    bl.position.set(s * hx, tailY, rearZ);
    g.add(bl);
    const ind = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.07), mat.indicator);
    ind.position.set(s * (hx + 0.2), headY - 0.02, frontZ);
    g.add(ind);

    // Wing mirror
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.06), mat.plastic);
    stalk.position.set(s * (width * 0.5 + 0.04), mirrorY, mirrorZ);
    g.add(stalk);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.11, 0.18), mat.plastic);
    housing.position.set(s * (width * 0.5 + 0.13), mirrorY + 0.03, mirrorZ);
    g.add(housing);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.08), mat.mirror);
    glass.position.set(s * (width * 0.5 + 0.13), mirrorY + 0.03, mirrorZ + 0.092);
    g.add(glass);

    // Chrome door handles
    for (const dz of doorZs) {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.042, 0.19), mat.chrome);
      handle.position.set(s * (width * 0.5 + 0.04), handleY, dz);
      g.add(handle);
    }
  }
}

function buildHeroBike() {
  const g = new THREE.Group();
  g.name = 'ChinRider_HeroBike_200cc';

  // Separate named wheels
  const fw = makeWheel('wheel_front', 0.36, 0.11, 10, true);
  fw.position.set(0, 0.36, -0.78);
  g.add(fw);

  const rw = makeWheel('wheel_rear', 0.36, 0.13, 10, true);
  rw.position.set(0, 0.36, 0.78);
  g.add(rw);

  // USD Gold Front Forks & Mudguard
  for (const s of [-1, 1]) {
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.44, 10), mat.silver);
    lower.position.set(s * 0.11, 0.55, -0.7);
    lower.rotation.x = -0.36;
    g.add(lower);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.44, 10), mat.goldFork);
    upper.position.set(s * 0.11, 0.84, -0.59);
    upper.rotation.x = -0.36;
    g.add(upper);
  }
  const fFender = new THREE.Mesh(
    extrudeSideProfile([[-0.22, 0], [-0.14, 0.09], [0.16, 0.08], [0.24, -0.02]], 0.14, 0.02, 2),
    mat.plastic
  );
  fFender.position.set(0, 0.72, -0.78);
  g.add(fFender);

  // Rear swingarm & monoshock
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.068, 0.66), mat.plastic);
    arm.position.set(s * 0.125, 0.42, 0.48);
    arm.rotation.x = -0.15;
    g.add(arm);
  }
  const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.34, 10), mat.caliperRed);
  shock.position.set(0, 0.62, 0.36);
  shock.rotation.x = 0.48;
  g.add(shock);

  // Finned engine block + oil cooler + belly pan
  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.48), mat.plastic);
  engine.position.set(0, 0.52, -0.02);
  g.add(engine);
  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.018, 0.32), mat.silver);
    fin.position.set(0, 0.48 + i * 0.055, -0.04);
    g.add(fin);
  }
  const belly = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.11, 0.5), mat.bikeRed);
  belly.position.set(0, 0.33, -0.1);
  g.add(belly);

  // Exhaust pipe + swept chrome canister
  const header = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.65, 10), mat.silver);
  header.position.set(0.14, 0.36, 0.14);
  header.rotation.x = Math.PI / 2 - 0.18;
  g.add(header);
  const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.046, 0.66, 14), mat.chrome);
  muffler.position.set(0.21, 0.5, 0.56);
  muffler.rotation.x = 1.38;
  g.add(muffler);

  // Trellis frame tubes
  for (const s of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.58, 8), mat.bikeRed);
    strut.position.set(s * 0.17, 0.7, 0.08);
    strut.rotation.x = 1.02;
    g.add(strut);
  }

  // Sculpted teardrop sport fuel tank
  const tank = new THREE.Mesh(
    extrudeSideProfile([
      [-0.36, -0.05], [-0.33, 0.19, -0.05, 0.24], [0.24, 0.22, 0.33, 0.0],
      [0.24, -0.08], [-0.26, -0.08]
    ], 0.28, 0.055, 3),
    mat.bikeRed
  );
  tank.position.set(0, 0.9, -0.18);
  g.add(tank);

  for (const s of [-1, 1]) {
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.34), mat.silver);
    shroud.position.set(s * 0.2, 0.84, -0.28);
    shroud.rotation.y = s * -0.18;
    g.add(shroud);
  }

  // Split seat & swept tail fairing
  const rSeat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.44), mat.seat);
  rSeat.position.set(0, 0.78, 0.24);
  g.add(rSeat);
  const pSeat = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.34), mat.seat);
  pSeat.position.set(0, 0.88, 0.58);
  pSeat.rotation.x = -0.16;
  g.add(pSeat);
  const tail = new THREE.Mesh(
    extrudeSideProfile([[-0.22, 0], [0.26, 0.12], [0.3, 0.02], [-0.18, -0.08]], 0.24, 0.03, 2),
    mat.bikeRed
  );
  tail.position.set(0, 0.84, 0.66);
  g.add(tail);

  // LED headlight cowl, handlebars, mirrors, tail light, indicators
  const cowl = new THREE.Mesh(
    extrudeSideProfile([[-0.14, 0], [-0.08, 0.2], [0.16, 0.18], [0.12, -0.08]], 0.22, 0.03, 2),
    mat.bikeRed
  );
  cowl.position.set(0, 0.94, -0.68);
  g.add(cowl);
  const lens = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.11, 0.05), mat.headlight);
  lens.position.set(0, 0.95, -0.84);
  g.add(lens);

  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.72, 10), mat.plastic);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 1.05, -0.49);
  g.add(bar);
  for (const s of [-1, 1]) {
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 6), mat.plastic);
    stalk.position.set(s * 0.28, 1.16, -0.52);
    stalk.rotation.z = s * -0.45;
    g.add(stalk);
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.075, 0.025), mat.mirror);
    mir.position.set(s * 0.34, 1.24, -0.53);
    g.add(mir);
    const ind = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.035, 0.035), mat.indicator);
    ind.position.set(s * 0.18, 0.8, 0.92);
    g.add(ind);
  }
  const tl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.065, 0.04), mat.taillight);
  tl.position.set(0, 0.85, 0.94);
  g.add(tl);

  // Rear-mounted Red ChinRider Delivery Box with Gold Trim
  const rack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.44), mat.plastic);
  rack.position.set(0, 0.94, 0.86);
  g.add(rack);
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.42), mat.bikeRed);
  box.position.set(0, 1.18, 0.88);
  g.add(box);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.06, 0.45), mat.plastic);
  lid.position.set(0, 1.41, 0.88);
  g.add(lid);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.035, 0.43), mat.goldStripe);
  trim.position.set(0, 1.06, 0.88);
  g.add(trim);

  // ChinRider Rider (jacket, armor, helmet, tinted visor, arms, legs)
  const torso = new THREE.Group();
  torso.position.set(0, 1.04, 0.22);
  torso.rotation.x = -0.34;
  g.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.23), mat.riderJacket);
  chest.position.y = 0.3;
  torso.add(chest);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.25), mat.goldStripe);
  stripe.position.y = 0.5;
  torso.add(stripe);
  for (const s of [-1, 1]) {
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), mat.riderBlack);
    sh.position.set(s * 0.24, 0.5, 0);
    torso.add(sh);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.42, 10), mat.riderBlack);
    arm.position.set(s * 0.27, 0.4, -0.17);
    arm.rotation.x = 1.02;
    arm.rotation.z = s * -0.14;
    torso.add(arm);
    const fArm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.042, 0.32, 10), mat.riderJacket);
    fArm.position.set(s * 0.31, 0.28, -0.4);
    fArm.rotation.x = 1.25;
    torso.add(fArm);
  }
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.165, 20, 16), mat.helmetMat);
  helmet.position.set(0, 0.72, -0.04);
  helmet.scale.set(0.95, 1.0, 1.12);
  torso.add(helmet);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.146, 16, 12, 0, Math.PI * 2, 0.55, 0.9), mat.visorMat);
  visor.position.set(0, 0.73, -0.1);
  visor.scale.set(0.95, 0.75, 0.95);
  torso.add(visor);

  for (const s of [-1, 1]) {
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.07, 0.42, 10), mat.riderBlack);
    thigh.position.set(s * 0.21, 0.9, 0.02);
    thigh.rotation.x = 1.08;
    thigh.rotation.z = s * -0.14;
    g.add(thigh);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.055, 0.42, 10), mat.riderBlack);
    shin.position.set(s * 0.25, 0.64, -0.14);
    shin.rotation.x = -0.25;
    g.add(shin);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.22), mat.seat);
    boot.position.set(s * 0.25, 0.42, -0.18);
    g.add(boot);
  }

  return g;
}

function buildCompactSUV() {
  const g = new THREE.Group();
  g.name = 'Indian_CompactSUV';
  const body = new THREE.Mesh(
    extrudeSideProfile([
      [-2.04, 0.0], [-1.96, 0.6], [-1.05, 0.72], [-0.46, 1.2],
      [1.62, 1.18], [1.94, 0.68], [2.04, 0.0]
    ], 1.72, 0.1, 3),
    mat.suvBlue
  );
  body.position.y = 0.88;
  g.add(body);

  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.42, 2.26), mat.glass);
  glass.position.set(0, 1.22, 0.26);
  g.add(glass);

  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 2.08), mat.chrome);
    rail.position.set(s * 0.64, 1.56, 0.28);
    g.add(rail);
    const clad = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 3.2), mat.plastic);
    clad.position.set(s * 0.9, 0.38, 0);
    g.add(clad);
  }

  addCarDetails(g, {
    width: 1.84, frontZ: -2.06, rearZ: 2.06,
    headY: 0.76, tailY: 0.88, mirrorY: 1.02, mirrorZ: -0.62,
    handleY: 0.92, doorZs: [-0.2, 0.85]
  });

  [
    ['wheel_fl', -0.92, -1.28], ['wheel_fr', 0.92, -1.28],
    ['wheel_rl', -0.92, 1.28], ['wheel_rr', 0.92, 1.28]
  ].forEach(([name, x, z]) => {
    const w = makeWheel(name, 0.36, 0.24, 6, true);
    w.position.set(x, 0.36, z);
    g.add(w);
  });
  return g;
}

function buildSedan() {
  const g = new THREE.Group();
  g.name = 'Indian_Sedan';
  const body = new THREE.Mesh(
    extrudeSideProfile([
      [-2.24, 0.0], [-2.12, 0.44], [-1.18, 0.56], [-0.5, 1.06],
      [0.68, 1.06], [1.34, 0.62], [2.12, 0.54], [2.2, 0.0]
    ], 1.72, 0.09, 3),
    mat.sedanGrey
  );
  body.position.y = 0.8;
  g.add(body);

  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.38, 1.88), mat.glass);
  glass.position.set(0, 1.1, 0.08);
  g.add(glass);

  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.045, 0.14), mat.plastic);
  spoiler.position.set(0, 0.96, 2.08);
  g.add(spoiler);

  addCarDetails(g, {
    width: 1.82, frontZ: -2.24, rearZ: 2.22,
    headY: 0.62, tailY: 0.72, mirrorY: 0.9, mirrorZ: -0.68,
    handleY: 0.76, doorZs: [-0.15, 0.8]
  });

  [
    ['wheel_fl', -0.9, -1.42], ['wheel_fr', 0.9, -1.42],
    ['wheel_rl', -0.9, 1.38], ['wheel_rr', 0.9, 1.38]
  ].forEach(([name, x, z]) => {
    const w = makeWheel(name, 0.34, 0.22, 6, false);
    w.position.set(x, 0.34, z);
    g.add(w);
  });
  return g;
}

function buildAutoRickshaw() {
  const g = new THREE.Group();
  g.name = 'Indian_AutoRickshaw';
  const base = new THREE.Mesh(
    extrudeSideProfile([
      [-1.32, 0.0], [-1.18, 0.56], [-0.45, 0.62], [-0.25, 0.72], [1.22, 0.72], [1.28, 0.0]
    ], 1.24, 0.08, 3),
    mat.autoGreen
  );
  base.position.y = 0.56;
  g.add(base);

  const canopy = new THREE.Mesh(
    extrudeSideProfile([
      [-0.98, 0.0], [-0.72, 0.68], [0.98, 0.72], [1.18, 0.16], [1.15, 0.0]
    ], 1.22, 0.1, 3),
    mat.autoYellow
  );
  canopy.position.set(0, 1.32, 0.14);
  g.add(canopy);

  const ws = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.52, 0.06), mat.glass);
  ws.position.set(0, 1.26, -0.82);
  ws.rotation.x = 0.24;
  g.add(ws);

  const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.1, 0.1), mat.chrome);
  bumper.position.set(0, 0.34, -1.32);
  g.add(bumper);

  const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 14), mat.headlight);
  hl.rotation.x = Math.PI / 2;
  hl.position.set(0, 0.7, -1.32);
  g.add(hl);
  for (const s of [-1, 1]) {
    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.06), mat.taillight);
    bl.position.set(s * 0.44, 0.68, 1.3);
    g.add(bl);
  }

  const fw = makeWheel('wheel_front', 0.24, 0.13, 5, true);
  fw.position.set(0, 0.24, -1.08);
  g.add(fw);
  const rl = makeWheel('wheel_rl', 0.24, 0.13, 5, true);
  rl.position.set(-0.62, 0.24, 0.88);
  g.add(rl);
  const rr = makeWheel('wheel_rr', 0.24, 0.13, 5, true);
  rr.position.set(0.62, 0.24, 0.88);
  g.add(rr);
  return g;
}

function buildCityBus() {
  const g = new THREE.Group();
  g.name = 'Indian_CityBus';
  const body = new THREE.Mesh(
    extrudeSideProfile([
      [-4.6, 0.0], [-4.55, 1.9], [-4.32, 2.42], [4.35, 2.42], [4.55, 2.1], [4.58, 0.0]
    ], 2.38, 0.08, 2),
    mat.busTeal
  );
  body.position.y = 1.56;
  g.add(body);

  const sideWin = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.94, 8.2), mat.glass);
  sideWin.position.set(0, 1.92, 0);
  g.add(sideWin);

  const ws = new THREE.Mesh(new THREE.BoxGeometry(2.22, 1.28, 0.08), mat.glass);
  ws.position.set(0, 1.88, -4.64);
  g.add(ws);

  const board = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.24, 0.08), mat.ledBoard);
  board.position.set(0, 2.66, -4.56);
  g.add(board);

  for (const z of [-1.45, 1.45]) {
    const ac = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.34, 1.72), mat.plate);
    ac.position.set(0, 2.98, z);
    g.add(ac);
  }
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 0.08), mat.headlight);
    hl.position.set(s * 0.85, 0.84, -4.68);
    g.add(hl);
    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.08), mat.taillight);
    bl.position.set(s * 0.88, 0.96, 4.65);
    g.add(bl);
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.2), mat.plastic);
    mir.position.set(s * 1.32, 2.08, -4.35);
    g.add(mir);
  }

  [
    ['wheel_fl', -1.2, -2.8], ['wheel_fr', 1.2, -2.8],
    ['wheel_rl', -1.2, 2.6], ['wheel_rr', 1.2, 2.6]
  ].forEach(([name, x, z]) => {
    const w = makeWheel(name, 0.5, 0.3, 6, true);
    w.position.set(x, 0.5, z);
    g.add(w);
  });
  return g;
}

const exporter = new GLTFExporter();

function exportGLB(name, object3D) {
  return new Promise((resolve, reject) => {
    exporter.parse(
      object3D,
      (result) => {
        if (result instanceof ArrayBuffer) {
          const outPath = path.join(OUT_DIR, name);
          fs.writeFileSync(outPath, Buffer.from(result));
          console.log(`EXPORTED ${name} (${(result.byteLength / 1024).toFixed(1)} KB)`);
          resolve(outPath);
        } else {
          reject(new Error(`Expected binary ArrayBuffer for ${name}`));
        }
      },
      (err) => reject(err),
      { binary: true }
    );
  });
}

await exportGLB('chinrider_bike.glb', buildHeroBike());
await exportGLB('compact_suv.glb', buildCompactSUV());
await exportGLB('sedan.glb', buildSedan());
await exportGLB('auto_rickshaw.glb', buildAutoRickshaw());
await exportGLB('city_bus.glb', buildCityBus());
