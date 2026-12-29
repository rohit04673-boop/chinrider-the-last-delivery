import * as THREE from 'three';

// Shared PBR materials cache for optimal mobile/desktop draw performance
function createMaterialLib(textures) {
  const rubberTex = textures ? textures.getTireRubber() : null;
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x16181c,
    map: rubberTex ? rubberTex.map : null,
    normalMap: rubberTex ? rubberTex.normalMap : null,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.9,
    metalness: 0.04
  });
  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0xbcc4ce,
    roughness: 0.26,
    metalness: 0.88
  });
  const darkRimMat = new THREE.MeshStandardMaterial({
    color: 0x2a2f37,
    roughness: 0.34,
    metalness: 0.82
  });
  const brakeDiscMat = new THREE.MeshStandardMaterial({
    color: 0x8e959f,
    roughness: 0.3,
    metalness: 0.92
  });
  const plasticTrim = new THREE.MeshStandardMaterial({
    color: 0x1b1f25,
    roughness: 0.72,
    metalness: 0.08
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee6,
    roughness: 0.14,
    metalness: 0.96
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x142230,
    roughness: 0.06,
    metalness: 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.78
  });
  const mirrorGlass = new THREE.MeshStandardMaterial({
    color: 0xd2deea,
    roughness: 0.05,
    metalness: 0.95
  });
  const plateMat = new THREE.MeshStandardMaterial({
    color: 0xebedf0,
    roughness: 0.45,
    metalness: 0.1
  });

  // Soft radial contact shadow texture under every vehicle
  const sc = document.createElement('canvas');
  sc.width = 128;
  sc.height = 128;
  const sctx = sc.getContext('2d');
  const sg = sctx.createRadialGradient(64, 64, 14, 64, 64, 62);
  sg.addColorStop(0, 'rgba(0,0,0,0.68)');
  sg.addColorStop(0.55, 'rgba(0,0,0,0.34)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 128, 128);
  const shadowTex = new THREE.CanvasTexture(sc);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.85
  });

  return {
    tireMat,
    alloyMat,
    darkRimMat,
    brakeDiscMat,
    plasticTrim,
    chromeMat,
    glassMat,
    mirrorGlass,
    plateMat,
    shadowMat
  };
}

function makeCarPaint(hex) {
  return new THREE.MeshPhysicalMaterial({
    color: hex,
    roughness: 0.34,
    metalness: 0.58,
    clearcoat: 0.88,
    clearcoatRoughness: 0.11
  });
}

function extrudeProfile(points2D, width, bevel = 0.08) {
  const shape = new THREE.Shape();
  shape.moveTo(points2D[0][0], points2D[0][1]);
  for (let i = 1; i < points2D.length; i++) {
    shape.lineTo(points2D[i][0], points2D[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: bevel > 0,
    bevelSegments: 2,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel
  });
  // Extrude runs along +Z; rotate so profile X becomes vehicle length (Z) and width becomes X
  geo.center();
  geo.rotateY(Math.PI / 2);
  return geo;
}

function buildWheelMesh(radius, width, lib, spokes = 5, useDarkRim = false) {
  const wheel = new THREE.Group();
  const tire = new THREE.Mesh(
    new THREE.TorusGeometry(radius - width * 0.28, width * 0.34, 12, 22),
    lib.tireMat
  );
  tire.rotation.y = Math.PI / 2;
  tire.castShadow = true;
  wheel.add(tire);

  const rimMat = useDarkRim ? lib.darkRimMat : lib.alloyMat;
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width * 0.72, 16),
    rimMat
  );
  barrel.rotation.z = Math.PI / 2;
  wheel.add(barrel);

  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.44, radius * 0.44, width * 0.78, 12),
    lib.brakeDiscMat
  );
  disc.rotation.z = Math.PI / 2;
  wheel.add(disc);

  for (let i = 0; i < spokes; i++) {
    const spoke = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.8, radius * 1.05, Math.max(0.03, radius * 0.14)),
      rimMat
    );
    spoke.rotation.x = (i / spokes) * Math.PI;
    wheel.add(spoke);
  }
  return wheel;
}

function addContactShadow(group, width, length, lib) {
  const s = new THREE.Mesh(new THREE.PlaneGeometry(width, length), lib.shadowMat);
  s.rotation.x = -Math.PI / 2;
  s.position.y = 0.04;
  group.add(s);
}

function addMirrorsAndHandles(group, halfW, mirrorY, mirrorZ, handleY, lib, paintMat, doorZs = [-0.25, 0.75]) {
  for (const s of [-1, 1]) {
    // Wing mirror stalk + housing
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.06), lib.plasticTrim);
    stalk.position.set(s * (halfW + 0.03), mirrorY, mirrorZ);
    group.add(stalk);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.16), paintMat);
    housing.position.set(s * (halfW + 0.12), mirrorY + 0.03, mirrorZ);
    group.add(housing);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.08), lib.mirrorGlass);
    glass.position.set(s * (halfW + 0.12), mirrorY + 0.03, mirrorZ + 0.082);
    group.add(glass);

    // Door handles
    for (const dz of doorZs) {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, 0.18), lib.chromeMat);
      handle.position.set(s * (halfW + 0.02), handleY, dz);
      group.add(handle);
    }
  }
}

function addLights(group, width, frontZ, rearZ, headY, tailY) {
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff0cc,
    emissiveIntensity: 0.6,
    roughness: 0.12
  });
  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0x700009,
    emissive: 0xff192c,
    emissiveIntensity: 0.55,
    roughness: 0.18
  });
  const indMat = new THREE.MeshStandardMaterial({
    color: 0x5c3600,
    emissive: 0xffaa00,
    emissiveIntensity: 0.05
  });

  const hx = width * 0.36;
  for (const s of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.08), headMat);
    hl.position.set(s * hx, headY, frontZ);
    group.add(hl);

    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.13, 0.08), brakeMat);
    bl.position.set(s * hx, tailY, rearZ);
    group.add(bl);

    const indF = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.07), indMat);
    indF.position.set(s * (hx + 0.2), headY - 0.02, frontZ);
    group.add(indF);
  }
  return { headMat, brakeMat, indMat };
}

function addBumpersAndGrille(group, width, frontZ, rearZ, y, lib) {
  const fBumper = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.22, 0.24), lib.plasticTrim);
  fBumper.position.set(0, y, frontZ + 0.04);
  group.add(fBumper);
  const rBumper = fBumper.clone();
  rBumper.position.set(0, y, rearZ - 0.04);
  group.add(rBumper);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(width * 0.54, 0.22, 0.09), lib.plasticTrim);
  grille.position.set(0, y + 0.22, frontZ + 0.02);
  group.add(grille);
  const chromeBar = new THREE.Mesh(new THREE.BoxGeometry(width * 0.5, 0.035, 0.11), lib.chromeMat);
  chromeBar.position.set(0, y + 0.26, frontZ + 0.02);
  group.add(chromeBar);

  const plateF = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.04), lib.plateMat);
  plateF.position.set(0, y + 0.03, frontZ + 0.15);
  group.add(plateF);
  const plateR = plateF.clone();
  plateR.position.set(0, y + 0.12, rearZ - 0.14);
  group.add(plateR);
}

export class VehicleModelFactory {
  constructor(textures) {
    this.lib = createMaterialLib(textures);
  }

  create(type, colorHex) {
    const g = new THREE.Group();
    const wheels = [];
    const paint = makeCarPaint(colorHex);
    let lights = null;
    let emergencyBar = null;
    let radius = 2.0;
    let length = 4.2;
    let wheelRadius = 0.34;
    let cruiseSpeed = 11;

    if (type === 'hatchback') {
      // Curved Indian urban hatchback (tall-boy silhouette)
      const bodyGeo = extrudeProfile([
        [-1.85, 0.0], [-1.72, 0.45], [-1.05, 0.54], [-0.45, 1.08],
        [0.95, 1.08], [1.48, 0.92], [1.72, 0.52], [1.78, 0.0]
      ], 1.62, 0.1);
      const body = new THREE.Mesh(bodyGeo, paint);
      body.position.y = 0.82;
      body.castShadow = true;
      g.add(body);

      const glassBand = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.42, 1.98), this.lib.glassMat);
      glassBand.position.set(0, 1.12, 0.24);
      g.add(glassBand);

      addBumpersAndGrille(g, 1.72, -1.86, 1.82, 0.38, this.lib);
      addMirrorsAndHandles(g, 0.88, 0.92, -0.58, 0.78, this.lib, paint, [-0.12, 0.78]);
      lights = addLights(g, 1.68, -1.88, 1.84, 0.64, 0.74);

      wheelRadius = 0.31;
      for (const sx of [-0.82, 0.82]) {
        for (const sz of [-1.18, 1.16]) {
          const w = buildWheelMesh(wheelRadius, 0.21, this.lib, 5);
          w.position.set(sx, wheelRadius, sz);
          g.add(w);
          wheels.push(w);
        }
      }
      addContactShadow(g, 2.25, 4.15, this.lib);
      radius = 1.9; length = 3.85; cruiseSpeed = 11.5;

    } else if (type === 'sedan') {
      // Sleek three-box curved Indian sedan
      const bodyGeo = extrudeProfile([
        [-2.22, 0.0], [-2.12, 0.44], [-1.18, 0.56], [-0.52, 1.06],
        [0.68, 1.06], [1.32, 0.62], [2.12, 0.54], [2.18, 0.0]
      ], 1.72, 0.09);
      const body = new THREE.Mesh(bodyGeo, paint);
      body.position.y = 0.8;
      body.castShadow = true;
      g.add(body);

      const glassBand = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.38, 1.88), this.lib.glassMat);
      glassBand.position.set(0, 1.1, 0.08);
      g.add(glassBand);

      addBumpersAndGrille(g, 1.82, -2.22, 2.2, 0.38, this.lib);
      addMirrorsAndHandles(g, 0.92, 0.9, -0.68, 0.76, this.lib, paint, [-0.15, 0.8]);
      lights = addLights(g, 1.78, -2.25, 2.22, 0.62, 0.72);

      wheelRadius = 0.34;
      for (const sx of [-0.88, 0.88]) {
        for (const sz of [-1.42, 1.38]) {
          const w = buildWheelMesh(wheelRadius, 0.22, this.lib, 6);
          w.position.set(sx, wheelRadius, sz);
          g.add(w);
          wheels.push(w);
        }
      }
      addContactShadow(g, 2.4, 4.9, this.lib);
      radius = 2.15; length = 4.65; cruiseSpeed = 12.8;

    } else if (type === 'compactSuv' || type === 'suv') {
      const big = type === 'suv';
      const L = big ? 2.42 : 2.02;
      const W = big ? 1.88 : 1.72;
      const H = big ? 1.35 : 1.16;
      const bodyGeo = extrudeProfile([
        [-L, 0.0], [-L + 0.12, 0.62], [-L * 0.48, 0.72], [-L * 0.22, H],
        [L * 0.82, H], [L - 0.08, 0.68], [L, 0.0]
      ], W, 0.1);
      const body = new THREE.Mesh(bodyGeo, paint);
      body.position.y = big ? 0.98 : 0.88;
      body.castShadow = true;
      g.add(body);

      const glassBand = new THREE.Mesh(new THREE.BoxGeometry(W - 0.04, big ? 0.5 : 0.42, L * 1.12), this.lib.glassMat);
      glassBand.position.set(0, big ? 1.34 : 1.2, 0.24);
      g.add(glassBand);

      // Roof rails & lower plastic cladding
      for (const s of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, L * 1.05), this.lib.chromeMat);
        rail.position.set(s * (W * 0.36), big ? 1.72 : 1.54, 0.26);
        g.add(rail);
        const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, L * 1.65), this.lib.plasticTrim);
        skirt.position.set(s * (W * 0.52), 0.38, 0);
        g.add(skirt);
      }

      addBumpersAndGrille(g, W + 0.12, -L, L, 0.42, this.lib);
      addMirrorsAndHandles(g, W * 0.54, big ? 1.14 : 1.02, -L * 0.3, 0.92, this.lib, paint, [-0.2, 0.85]);
      lights = addLights(g, W + 0.06, -L - 0.03, L + 0.03, 0.78, 0.9);

      wheelRadius = big ? 0.4 : 0.36;
      for (const sx of [-(W * 0.52), W * 0.52]) {
        for (const sz of [-(L * 0.64), L * 0.64]) {
          const w = buildWheelMesh(wheelRadius, 0.25, this.lib, 6, true);
          w.position.set(sx, wheelRadius, sz);
          g.add(w);
          wheels.push(w);
        }
      }
      addContactShadow(g, W + 0.65, L * 2.15, this.lib);
      radius = big ? 2.4 : 2.1; length = L * 2.1; cruiseSpeed = big ? 12.2 : 12.0;

    } else if (type === 'auto') {
      // Iconic curved green & yellow Indian Auto-Rickshaw (3-wheeler)
      const green = makeCarPaint(0x146334);
      const yellow = new THREE.MeshStandardMaterial({ color: 0xe3b122, roughness: 0.48, metalness: 0.08 });
      const baseGeo = extrudeProfile([
        [-1.32, 0.0], [-1.18, 0.55], [-0.45, 0.6], [-0.25, 0.72],
        [1.22, 0.72], [1.28, 0.0]
      ], 1.24, 0.08);
      const base = new THREE.Mesh(baseGeo, green);
      base.position.y = 0.56;
      base.castShadow = true;
      g.add(base);

      const canopyGeo = extrudeProfile([
        [-0.98, 0.0], [-0.72, 0.68], [0.98, 0.72], [1.18, 0.16], [1.15, 0.0]
      ], 1.22, 0.1);
      const canopy = new THREE.Mesh(canopyGeo, yellow);
      canopy.position.set(0, 1.32, 0.14);
      canopy.castShadow = true;
      g.add(canopy);

      const ws = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.52, 0.06), this.lib.glassMat);
      ws.position.set(0, 1.26, -0.82);
      ws.rotation.x = 0.24;
      g.add(ws);

      const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.1, 0.1), this.lib.chromeMat);
      bumper.position.set(0, 0.34, -1.32);
      g.add(bumper);

      wheelRadius = 0.24;
      const fw = buildWheelMesh(wheelRadius, 0.13, this.lib, 4, true);
      fw.position.set(0, wheelRadius, -1.08);
      g.add(fw);
      wheels.push(fw);
      for (const sx of [-0.62, 0.62]) {
        const rw = buildWheelMesh(wheelRadius, 0.13, this.lib, 4, true);
        rw.position.set(sx, wheelRadius, 0.88);
        g.add(rw);
        wheels.push(rw);
      }
      addContactShadow(g, 1.75, 2.95, this.lib);
      lights = addLights(g, 0.65, -1.34, 1.28, 0.68, 0.68);
      radius = 1.45; length = 2.7; cruiseSpeed = 7.6;

    } else if (type === 'bus') {
      // Modern Indian city transit bus (Gurugram/Jaipur low-floor)
      const busPaint = makeCarPaint(colorHex);
      const bodyGeo = extrudeProfile([
        [-4.6, 0.0], [-4.55, 1.9], [-4.32, 2.42], [4.35, 2.42], [4.55, 2.1], [4.58, 0.0]
      ], 2.38, 0.08);
      const body = new THREE.Mesh(bodyGeo, busPaint);
      body.position.y = 1.56;
      body.castShadow = true;
      g.add(body);

      const winBand = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.92, 8.2), this.lib.glassMat);
      winBand.position.set(0, 1.92, 0.0);
      g.add(winBand);

      const ws = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.25, 0.08), this.lib.glassMat);
      ws.position.set(0, 1.88, -4.62);
      g.add(ws);

      // LED Destination route board
      const led = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.24, 0.08),
        new THREE.MeshBasicMaterial({ color: 0xffb32c })
      );
      led.position.set(0, 2.66, -4.55);
      g.add(led);

      // Roof AC pods
      for (const z of [-1.4, 1.4]) {
        const pod = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.34, 1.7), this.lib.plateMat);
        pod.position.set(0, 2.98, z);
        g.add(pod);
      }

      wheelRadius = 0.5;
      for (const sx of [-1.18, 1.18]) {
        for (const sz of [-2.8, 2.6]) {
          const w = buildWheelMesh(wheelRadius, 0.32, this.lib, 6, true);
          w.position.set(sx, wheelRadius, sz);
          g.add(w);
          wheels.push(w);
        }
      }
      addContactShadow(g, 3.05, 9.8, this.lib);
      lights = addLights(g, 2.15, -4.68, 4.65, 0.85, 0.98);
      radius = 3.2; length = 9.4; cruiseSpeed = 8.4;

    } else if (type === 'van' || type === 'emergency') {
      const isEmergency = type === 'emergency';
      const vPaint = makeCarPaint(isEmergency ? 0xf0f2f5 : colorHex);
      const bodyGeo = extrudeProfile([
        [-2.35, 0.0], [-2.25, 0.85], [-1.72, 1.56], [-1.35, 1.72],
        [2.28, 1.72], [2.36, 0.0]
      ], 1.88, 0.09);
      const body = new THREE.Mesh(bodyGeo, vPaint);
      body.position.y = 1.15;
      body.castShadow = true;
      g.add(body);

      const ws = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.66, 0.08), this.lib.glassMat);
      ws.position.set(0, 1.48, -1.96);
      ws.rotation.x = 0.34;
      g.add(ws);

      // Brand/emergency side stripe
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(1.94, 0.16, 4.3),
        new THREE.MeshStandardMaterial({ color: isEmergency ? 0xd91b2b : 0x26486b, roughness: 0.45 })
      );
      stripe.position.set(0, 0.98, 0.12);
      g.add(stripe);

      if (isEmergency) {
        const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.1, 0.28), this.lib.plasticTrim);
        barBase.position.set(0, 2.08, -0.78);
        g.add(barBase);
        const redM = new THREE.MeshStandardMaterial({ color: 0xff1e2d, emissive: 0xff1e2d, emissiveIntensity: 3.0 });
        const blueM = new THREE.MeshStandardMaterial({ color: 0x1e6cff, emissive: 0x1e6cff, emissiveIntensity: 0.2 });
        const rL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.24), redM);
        rL.position.set(-0.34, 2.16, -0.78);
        g.add(rL);
        const bR = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.24), blueM);
        bR.position.set(0.34, 2.16, -0.78);
        g.add(bR);
        emergencyBar = { redM, blueM };
      }

      addBumpersAndGrille(g, 1.96, -2.35, 2.34, 0.42, this.lib);
      addMirrorsAndHandles(g, 0.98, 1.24, -1.25, 0.96, this.lib, vPaint, [-0.85, 0.25]);
      lights = addLights(g, 1.82, -2.38, 2.38, 0.78, 0.92);

      wheelRadius = 0.37;
      for (const sx of [-0.96, 0.96]) {
        for (const sz of [-1.42, 1.48]) {
          const w = buildWheelMesh(wheelRadius, 0.24, this.lib, 5, true);
          w.position.set(sx, wheelRadius, sz);
          g.add(w);
          wheels.push(w);
        }
      }
      addContactShadow(g, 2.55, 5.2, this.lib);
      radius = 2.35; length = 4.9; cruiseSpeed = isEmergency ? 13.8 : 9.2;

    } else if (type === 'truck') {
      // Indian Urban Light Commercial Truck (cab + cargo box)
      const cabPaint = makeCarPaint(colorHex);
      const cabGeo = extrudeProfile([
        [-0.95, 0.0], [-0.9, 1.05], [-0.55, 1.72], [0.85, 1.72], [0.92, 0.0]
      ], 1.92, 0.08);
      const cab = new THREE.Mesh(cabGeo, cabPaint);
      cab.position.set(0, 1.22, -1.9);
      cab.castShadow = true;
      g.add(cab);

      const ws = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.68, 0.08), this.lib.glassMat);
      ws.position.set(0, 1.62, -2.68);
      ws.rotation.x = 0.16;
      g.add(ws);

      const cargo = new THREE.Mesh(
        new THREE.BoxGeometry(2.08, 2.15, 3.85),
        new THREE.MeshStandardMaterial({ color: 0xd0d4d9, roughness: 0.56, metalness: 0.25 })
      );
      cargo.position.set(0, 1.62, 1.0);
      cargo.castShadow = true;
      g.add(cargo);

      wheelRadius = 0.42;
      for (const sx of [-0.98, 0.98]) {
        for (const sz of [-1.85, 1.65]) {
          const w = buildWheelMesh(wheelRadius, 0.26, this.lib, 6, true);
          w.position.set(sx, wheelRadius, sz);
          g.add(w);
          wheels.push(w);
        }
      }
      addBumpersAndGrille(g, 1.96, -2.84, 2.92, 0.48, this.lib);
      addContactShadow(g, 2.65, 6.2, this.lib);
      lights = addLights(g, 1.85, -2.86, 2.95, 0.82, 0.72);
      radius = 2.65; length = 5.9; cruiseSpeed = 8.2;

    } else {
      // Commuter Scooter / Delivery Motorcycle
      const isDelivery = type === 'deliveryBike';
      const sPaint = makeCarPaint(isDelivery ? 0xb51726 : colorHex);
      const bodyGeo = extrudeProfile([
        [-0.74, 0.0], [-0.55, 0.52], [-0.22, 0.62], [0.68, 0.46], [0.76, 0.0]
      ], 0.34, 0.06);
      const body = new THREE.Mesh(bodyGeo, sPaint);
      body.position.y = 0.55;
      body.castShadow = true;
      g.add(body);

      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.62, 8), this.lib.plasticTrim);
      handle.rotation.z = Math.PI / 2;
      handle.position.set(0, 0.98, -0.45);
      g.add(handle);

      // Commuter rider silhouette
      const shirt = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.5, 0.24),
        new THREE.MeshStandardMaterial({ color: isDelivery ? 0xc21828 : 0x2a3340, roughness: 0.78 })
      );
      shirt.position.set(0, 1.12, 0.06);
      shirt.rotation.x = -0.18;
      g.add(shirt);
      const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), this.lib.plasticTrim);
      helmet.position.set(0, 1.5, 0.0);
      g.add(helmet);

      if (isDelivery) {
        const bag = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.44, 0.32),
          new THREE.MeshStandardMaterial({ color: 0xb91525, roughness: 0.55 })
        );
        bag.position.set(0, 1.18, 0.36);
        g.add(bag);
      }

      wheelRadius = 0.26;
      const fw = buildWheelMesh(wheelRadius, 0.11, this.lib, 5, true);
      fw.position.set(0, wheelRadius, -0.66);
      g.add(fw);
      wheels.push(fw);
      const rw = buildWheelMesh(wheelRadius, 0.11, this.lib, 5, true);
      rw.position.set(0, wheelRadius, 0.64);
      g.add(rw);
      wheels.push(rw);
      addContactShadow(g, 1.0, 2.0, this.lib);
      lights = addLights(g, 0.22, -0.82, 0.78, 0.88, 0.76);
      radius = 1.05; length = 1.85; cruiseSpeed = isDelivery ? 11.8 : 10.6;
    }

    return {
      group: g,
      wheels,
      wheelRadius,
      brakeMat: lights.brakeMat,
      headMat: lights.headMat,
      indMat: lights.indMat,
      emergencyBar,
      radius,
      length,
      cruiseSpeed
    };
  }
}
