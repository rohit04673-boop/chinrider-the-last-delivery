import * as THREE from 'three';
import { ROAD_COORDS, ROAD_WIDTH, SIDEWALK_WIDTH, LANDMARKS } from './cityData.js';
import { seededRandom } from '../utils/math.js';

export class CityBuilder {
  constructor(scene, textures, lighting, weather) {
    this.scene = scene;
    this.textures = textures;
    this.lighting = lighting;
    this.weather = weather;
    this.colliders = []; // { minX, maxX, minZ, maxZ, height }
    this.signals = [];   // { x, z, phaseOffset, axisNS, lights: {nsR, nsY, nsG, ewR, ewY, ewG} }
    this.signalTimer = 0;
    this.signalStates = new Map(); // "rx,rz" -> 'NS_GREEN' | 'NS_YELLOW' | 'EW_GREEN' | 'EW_YELLOW'
    this.lampPositions = [];
    this.pooledLights = [];
    for (let i = 0; i < 3; i++) {
      const pl = new THREE.PointLight(0xffcb80, 0, 26, 1.8);
      pl.position.set(0, 7.2, 0);
      this.scene.add(pl);
      this.pooledLights.push(pl);
    }
  }

  build() {
    this._buildGroundAndRoads();
    this._buildCityBlocks();
    this._buildLandmarks();
    this._buildTrafficSignals();
    this._buildStreetLights();
    this._buildTreesAndVendors();
    this._buildDistantSkyline();
    return {
      colliders: this.colliders,
      signals: this.signals
    };
  }

  _buildGroundAndRoads() {
    const worldSize = 460;
    const groundTex = this.textures.getGroundGrass(28, 28);
    const groundMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: 0.96,
      metalness: 0.02
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(worldSize, worldSize), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.06;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Road material (registered with weather system for wet puddle reflections)
    const asphaltNS = this.textures.getAsphalt(1, 16);
    const roadMatNS = new THREE.MeshStandardMaterial({
      map: asphaltNS.map,
      roughnessMap: asphaltNS.roughnessMap,
      normalMap: asphaltNS.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      aoMap: asphaltNS.aoMap,
      aoMapIntensity: 0.75,
      roughness: 0.88,
      metalness: 0.08
    });
    this.weather.registerRoadMaterial(roadMatNS);

    const asphaltEW = this.textures.getAsphalt(16, 1);
    const roadMatEW = new THREE.MeshStandardMaterial({
      map: asphaltEW.map,
      roughnessMap: asphaltEW.roughnessMap,
      normalMap: asphaltEW.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      aoMap: asphaltEW.aoMap,
      aoMapIntensity: 0.75,
      roughness: 0.88,
      metalness: 0.08
    });
    this.weather.registerRoadMaterial(roadMatEW);

    const lineMat = new THREE.MeshStandardMaterial({
      color: 0xe6e4dc,
      roughness: 0.72,
      metalness: 0.0
    });
    const yellowLineMat = new THREE.MeshStandardMaterial({
      color: 0xd9a834,
      roughness: 0.72,
      metalness: 0.0
    });
    const roadLen = 408;

    // North-South roads
    for (const rx of ROAD_COORDS) {
      const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, roadLen), roadMatNS);
      road.rotation.x = -Math.PI / 2;
      road.position.set(rx, 0.01, 0);
      road.receiveShadow = true;
      this.scene.add(road);

      // Yellow double center line
      for (const ox of [-0.22, 0.22]) {
        const line = new THREE.Mesh(new THREE.PlaneGeometry(0.18, roadLen), yellowLineMat);
        line.rotation.x = -Math.PI / 2;
        line.position.set(rx + ox, 0.025, 0);
        this.scene.add(line);
      }
      // Dashed white lane lines
      for (let z = -196; z <= 196; z += 10) {
        if (this._nearCoord(z)) continue;
        for (const ox of [-4.0, 4.0]) {
          const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 4.2), lineMat);
          dash.rotation.x = -Math.PI / 2;
          dash.position.set(rx + ox, 0.025, z);
          this.scene.add(dash);
        }
      }
    }

    // East-West roads
    for (const rz of ROAD_COORDS) {
      const road = new THREE.Mesh(new THREE.PlaneGeometry(roadLen, ROAD_WIDTH), roadMatEW);
      road.rotation.x = -Math.PI / 2;
      road.position.set(0, 0.015, rz);
      road.receiveShadow = true;
      this.scene.add(road);

      for (const oz of [-0.22, 0.22]) {
        const line = new THREE.Mesh(new THREE.PlaneGeometry(roadLen, 0.18), yellowLineMat);
        line.rotation.x = -Math.PI / 2;
        line.position.set(0, 0.028, rz + oz);
        this.scene.add(line);
      }
      for (let x = -196; x <= 196; x += 10) {
        if (this._nearCoord(x)) continue;
        for (const oz of [-4.0, 4.0]) {
          const dash = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.16), lineMat);
          dash.rotation.x = -Math.PI / 2;
          dash.position.set(x, 0.028, rz + oz);
          this.scene.add(dash);
        }
      }
    }

    // Intersection zebra crossings
    for (const rx of ROAD_COORDS) {
      for (const rz of ROAD_COORDS) {
        const patch = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, ROAD_WIDTH), roadMatNS);
        patch.rotation.x = -Math.PI / 2;
        patch.position.set(rx, 0.02, rz);
        patch.receiveShadow = true;
        this.scene.add(patch);

        // Zebra stripes on each approach
        for (let s = -6; s <= 6; s += 2) {
          const z1 = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.8), lineMat);
          z1.rotation.x = -Math.PI / 2;
          z1.position.set(rx + s, 0.032, rz + ROAD_WIDTH * 0.5 + 1.8);
          this.scene.add(z1);

          const z2 = z1.clone();
          z2.position.set(rx + s, 0.032, rz - ROAD_WIDTH * 0.5 - 1.8);
          this.scene.add(z2);

          const z3 = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.9), lineMat);
          z3.rotation.x = -Math.PI / 2;
          z3.position.set(rx + ROAD_WIDTH * 0.5 + 1.8, 0.032, rz + s);
          this.scene.add(z3);

          const z4 = z3.clone();
          z4.position.set(rx - ROAD_WIDTH * 0.5 - 1.8, 0.032, rz + s);
          this.scene.add(z4);
        }
      }
    }

    // Subtle Indian asphalt potholes along main roads
    const potholeMat = new THREE.MeshBasicMaterial({
      map: this.textures.getPothole(),
      transparent: true,
      depthWrite: false,
      opacity: 0.72
    });
    const rand = seededRandom(777);
    for (let i = 0; i < 24; i++) {
      const alongNS = rand() > 0.5;
      const road = ROAD_COORDS[Math.floor(rand() * ROAD_COORDS.length)];
      const pos = (rand() - 0.5) * 300;
      if (this._nearCoord(pos)) continue;
      const laneOff = (rand() > 0.5 ? 1 : -1) * (2.2 + rand() * 3.8);
      const scale = 1.2 + rand() * 1.1;
      const hole = new THREE.Mesh(new THREE.PlaneGeometry(scale, scale * 0.75), potholeMat);
      hole.rotation.x = -Math.PI / 2;
      hole.rotation.z = rand() * Math.PI;
      if (alongNS) hole.position.set(road + laneOff, 0.033, pos);
      else hole.position.set(pos, 0.033, road + laneOff);
      this.scene.add(hole);
    }
  }

  _nearCoord(v) {
    return ROAD_COORDS.some((c) => Math.abs(v - c) < ROAD_WIDTH * 0.5 + 4.5);
  }

  _buildCityBlocks() {
    const paverTex = this.textures.getPaverSidewalk(6, 6);
    const sidewalkMat = new THREE.MeshStandardMaterial({
      map: paverTex,
      roughness: 0.9,
      metalness: 0.04
    });
    const kerbTex = this.textures.getKerbStripe(10);
    const kerbMat = new THREE.MeshStandardMaterial({
      map: kerbTex,
      roughness: 0.85
    });

    // Build reusable emissive building materials
    const glassMats = [0, 1, 2].map((v) => {
      const t = this.textures.getGlassTower(v);
      const m = new THREE.MeshStandardMaterial({
        map: t.map,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: t.emissiveMap,
        emissiveIntensity: 1.0,
        roughness: 0.25,
        metalness: 0.65
      });
      this.lighting.registerBuildingMaterial(m);
      return m;
    });

    const jaipurMats = [0, 1, 2, 3].map((v) => {
      const t = this.textures.getJaipurFacade(v);
      const m = new THREE.MeshStandardMaterial({
        map: t.map,
        emissive: new THREE.Color(0xffdfa6),
        emissiveMap: t.emissiveMap,
        emissiveIntensity: 0.9,
        roughness: 0.82,
        metalness: 0.05
      });
      this.lighting.registerBuildingMaterial(m);
      return m;
    });

    const aptMats = [0, 1, 2, 3].map((v) => {
      const t = this.textures.getApartmentFacade(v);
      const m = new THREE.MeshStandardMaterial({
        map: t.map,
        emissive: new THREE.Color(0xffe6b8),
        emissiveMap: t.emissiveMap,
        emissiveIntensity: 0.9,
        roughness: 0.78,
        metalness: 0.08
      });
      this.lighting.registerBuildingMaterial(m);
      return m;
    });

    const roofMat = new THREE.MeshStandardMaterial({ color: 0x2a2e34, roughness: 0.92 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.6, metalness: 0.3 });

    const rand = seededRandom(1234);

    // Block centers between ROAD_COORDS
    for (let xi = 0; xi < ROAD_COORDS.length - 1; xi++) {
      for (let zi = 0; zi < ROAD_COORDS.length - 1; zi++) {
        const minX = ROAD_COORDS[xi] + ROAD_WIDTH * 0.5;
        const maxX = ROAD_COORDS[xi + 1] - ROAD_WIDTH * 0.5;
        const minZ = ROAD_COORDS[zi] + ROAD_WIDTH * 0.5;
        const maxZ = ROAD_COORDS[zi + 1] - ROAD_WIDTH * 0.5;
        const bw = maxX - minX;
        const bd = maxZ - minZ;
        const cx = (minX + maxX) * 0.5;
        const cz = (minZ + maxZ) * 0.5;

        // Raised sidewalk platform with Indian painted kerb
        const plat = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.22, bd), [
          kerbMat, kerbMat, sidewalkMat, sidewalkMat, kerbMat, kerbMat
        ]);
        plat.position.set(cx, 0.09, cz);
        plat.receiveShadow = true;
        this.scene.add(plat);

        // Determine architectural district vibe
        const isCyberDistrict = cz < 0 && cx >= 0;
        const isJaipurDistrict = cx < 0;

        // Populate 2x2 sub-buildings inside each block
        const pad = SIDEWALK_WIDTH + 2.2;
        const innerW = bw - pad * 2;
        const innerD = bd - pad * 2;
        const subW = innerW * 0.45;
        const subD = innerD * 0.45;

        for (let sx = -1; sx <= 1; sx += 2) {
          for (let sz = -1; sz <= 1; sz += 2) {
            const bx = cx + sx * (innerW * 0.27);
            const bz = cz + sz * (innerD * 0.27);
            const w = subW * (0.82 + rand() * 0.2);
            const d = subD * (0.82 + rand() * 0.2);

            let h;
            let mat;
            if (isCyberDistrict) {
              h = 26 + rand() * 34;
              mat = glassMats[Math.floor(rand() * glassMats.length)];
            } else if (isJaipurDistrict) {
              h = 11 + rand() * 14;
              mat = jaipurMats[Math.floor(rand() * jaipurMats.length)];
            } else {
              h = 16 + rand() * 24;
              mat = rand() > 0.35
                ? aptMats[Math.floor(rand() * aptMats.length)]
                : glassMats[Math.floor(rand() * glassMats.length)];
            }

            const bldg = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [
              mat, mat, roofMat, roofMat, mat, mat
            ]);
            bldg.position.set(bx, 0.2 + h * 0.5, bz);
            bldg.castShadow = true;
            bldg.receiveShadow = true;
            this.scene.add(bldg);

            // Rooftop parapet / HVAC / water tank details for realism
            const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.7, d + 0.4), trimMat);
            parapet.position.set(bx, 0.2 + h + 0.2, bz);
            this.scene.add(parapet);

            if (h < 32 && rand() > 0.35) {
              // Classic rooftop unit / Indian overhead tank
              const unit = new THREE.Mesh(new THREE.BoxGeometry(w * 0.28, 2.1, d * 0.24), roofMat);
              unit.position.set(bx + (rand() - 0.5) * w * 0.35, 0.2 + h + 1.05, bz + (rand() - 0.5) * d * 0.35);
              this.scene.add(unit);
            }
            if (isCyberDistrict && h > 36) {
              // Glowing corporate crown accent
              const crownMat = new THREE.MeshStandardMaterial({
                color: 0xe11d2e,
                emissive: 0xe11d2e,
                emissiveIntensity: 1.5
              });
              const crown = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.42, d + 0.6), crownMat);
              crown.position.set(bx, 0.2 + h - 0.6, bz);
              this.scene.add(crown);
              this.lighting.registerBuildingMaterial(crownMat);
            }

            this.colliders.push({
              minX: bx - w * 0.5 - 0.4,
              maxX: bx + w * 0.5 + 0.4,
              minZ: bz - d * 0.5 - 0.4,
              maxZ: bz + d * 0.5 + 0.4,
              height: h
            });
          }
        }
      }
    }
  }

  _buildLandmarks() {
    const awningRed = new THREE.MeshStandardMaterial({ color: 0xc91b2b, roughness: 0.7 });
    const awningGold = new THREE.MeshStandardMaterial({ color: 0x9b6b1d, roughness: 0.65 });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x1d2026, metalness: 0.6, roughness: 0.4 });

    const addSignBillboard = (x, y, z, rotY, title, subtitle, bg, accent, width = 9.5, height = 2.6) => {
      const tex = this.textures.getSignboard(title, subtitle, bg, accent);
      const boardMat = new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.55,
        roughness: 0.35
      });
      this.lighting.registerBuildingMaterial(boardMat);
      const board = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.35), boardMat);
      board.position.set(x, y, z);
      board.rotation.y = rotY;
      this.scene.add(board);

      // Support poles
      const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, y, 8), poleMat);
      pL.position.set(x - Math.cos(rotY) * (width * 0.38), y * 0.5, z + Math.sin(rotY) * (width * 0.38));
      this.scene.add(pL);
      const pR = pL.clone();
      pR.position.set(x + Math.cos(rotY) * (width * 0.38), y * 0.5, z - Math.sin(rotY) * (width * 0.38));
      this.scene.add(pR);
    };

    // ChinRider Hub overhead gantry at spawn
    addSignBillboard(0, 7.2, 134, 0, 'CHINRIDER HUB', 'GURUGRAM • JAIPUR DISPATCH', '#121014', '#d4af37', 14, 3.0);

    // Royal Biryani House
    addSignBillboard(
      LANDMARKS.royalBiryani.x + 2.8,
      5.2,
      LANDMARKS.royalBiryani.z,
      -Math.PI / 2,
      'ROYAL BIRYANI',
      'ORDER PICKUP • HOT & FRESH',
      '#3a0f14',
      '#f0c85c',
      8.5,
      2.3
    );

    // Jaipur Spice Kitchen
    addSignBillboard(
      LANDMARKS.jaipurSpice.x + 11.2,
      5.0,
      LANDMARKS.jaipurSpice.z,
      -Math.PI / 2,
      'JAIPUR SPICE',
      'HERITAGE KITCHEN',
      '#4f201b',
      '#f5d07a',
      8.5,
      2.3
    );

    // Old Bazaar Tandoor
    addSignBillboard(
      LANDMARKS.oldBazaarTandoor.x - 11.2,
      5.0,
      LANDMARKS.oldBazaarTandoor.z,
      Math.PI / 2,
      'OLD BAZAAR TANDOOR',
      'FINAL ORDER PICKUP',
      '#24140d',
      '#e59b3e',
      9.2,
      2.3
    );

    // TechPark Tower B
    addSignBillboard(
      LANDMARKS.techParkB.x + 11.2,
      5.6,
      LANDMARKS.techParkB.z,
      -Math.PI / 2,
      'TECHPARK TOWER B',
      'CYBER CITY CORPORATE DROP',
      '#0d1e2e',
      '#68c2ff',
      9.2,
      2.3
    );

    // Skyline Residences
    addSignBillboard(
      LANDMARKS.skylineResidences.x + 11.2,
      5.4,
      LANDMARKS.skylineResidences.z,
      -Math.PI / 2,
      'SKYLINE RESIDENCES',
      'SECTOR 28 • GATE 2',
      '#1d222b',
      '#d4af37',
      9.2,
      2.3
    );

    // Horizon Viewpoint scenic balustrade overlooking the skyline (Final Delivery & Ending!)
    const vpMat = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.72, metalness: 0.35 });
    const rail = new THREE.Mesh(new THREE.BoxGeometry(26, 1.15, 0.45), vpMat);
    rail.position.set(0, 0.6, -172);
    this.scene.add(rail);
    const vpArchL = new THREE.Mesh(new THREE.BoxGeometry(0.8, 7.5, 0.8), vpMat);
    vpArchL.position.set(-10, 3.75, -172);
    this.scene.add(vpArchL);
    const vpArchR = vpArchL.clone();
    vpArchR.position.x = 10;
    this.scene.add(vpArchR);
    addSignBillboard(0, 7.5, -172, 0, 'HORIZON VIEWPOINT', 'CHINRIDER • MADE FOR INDIA', '#160d10', '#d4af37', 16, 2.8);

    // Subtle colored awnings near restaurants
    const a1 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.25, 8), awningRed);
    a1.position.set(10.2, 3.4, LANDMARKS.royalBiryani.z);
    a1.rotation.z = 0.22;
    this.scene.add(a1);

    const a2 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.25, 8), awningGold);
    a2.position.set(-69.8, 3.4, LANDMARKS.jaipurSpice.z);
    a2.rotation.z = 0.22;
    this.scene.add(a2);
  }

  _buildTrafficSignals() {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x22262d, metalness: 0.65, roughness: 0.4 });
    const housingMat = new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.55 });
    const majorCoords = [-80, 0, 80];

    majorCoords.forEach((rx, ix) => {
      majorCoords.forEach((rz, iz) => {
        const makeLampMat = (color) =>
          new THREE.MeshStandardMaterial({
            color: 0x181818,
            emissive: new THREE.Color(color),
            emissiveIntensity: 0.05,
            roughness: 0.3
          });

        const nsR = makeLampMat(0xff2a38);
        const nsY = makeLampMat(0xffbb22);
        const nsG = makeLampMat(0x28e06c);
        const ewR = makeLampMat(0xff2a38);
        const ewY = makeLampMat(0xffbb22);
        const ewG = makeLampMat(0x28e06c);

        const buildPost = (px, pz, rotY, rMat, yMat, gMat) => {
          const g = new THREE.Group();
          g.position.set(px, 0, pz);
          g.rotation.y = rotY;
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 5.4, 8), poleMat);
          pole.position.y = 2.7;
          g.add(pole);
          const arm = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.16, 0.16), poleMat);
          arm.position.set(-1.3, 5.2, 0);
          g.add(arm);
          const box = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.45, 0.38), housingMat);
          box.position.set(-2.2, 4.9, 0);
          g.add(box);
          [rMat, yMat, gMat].forEach((m, idx) => {
            const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), m);
            bulb.position.set(-2.2, 5.35 - idx * 0.44, 0.19);
            g.add(bulb);
          });
          this.scene.add(g);
        };

        const o = ROAD_WIDTH * 0.5 + 1.2;
        buildPost(rx + o, rz + o, 0, nsR, nsY, nsG);
        buildPost(rx - o, rz - o, Math.PI, nsR, nsY, nsG);
        buildPost(rx - o, rz + o, Math.PI / 2, ewR, ewY, ewG);
        buildPost(rx + o, rz - o, -Math.PI / 2, ewR, ewY, ewG);

        const key = `${rx},${rz}`;
        this.signals.push({
          key,
          x: rx,
          z: rz,
          phaseOffset: (ix + iz) * 4.5,
          mats: { nsR, nsY, nsG, ewR, ewY, ewG }
        });
        this.signalStates.set(key, 'NS_GREEN');
      });
    });
  }

  _buildStreetLights() {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x262b33, metalness: 0.6, roughness: 0.45 });
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff0cc,
      emissive: 0xffc873,
      emissiveIntensity: 2.0
    });
    const poolMat = new THREE.MeshBasicMaterial({
      color: 0xffcc77,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.lighting.registerStreetLamp(bulbMat, poolMat);

    const poleGeo = new THREE.CylinderGeometry(0.09, 0.14, 7.6, 6);
    const armGeo = new THREE.BoxGeometry(2.2, 0.12, 0.12);
    const bulbGeo = new THREE.BoxGeometry(0.55, 0.14, 0.28);
    const poolGeo = new THREE.CircleGeometry(4.8, 12);

    for (const rx of [-80, 0, 80]) {
      for (let z = -140; z <= 140; z += 36) {
        if (this._nearCoord(z)) continue;
        for (const side of [-1, 1]) {
          const px = rx + side * (ROAD_WIDTH * 0.5 + 1.0);
          const pole = new THREE.Mesh(poleGeo, poleMat);
          pole.position.set(px, 3.8, z);
          this.scene.add(pole);

          const arm = new THREE.Mesh(armGeo, poleMat);
          arm.position.set(px - side * 1.0, 7.5, z);
          this.scene.add(arm);

          const bulb = new THREE.Mesh(bulbGeo, bulbMat);
          bulb.position.set(px - side * 1.8, 7.38, z);
          this.scene.add(bulb);

          const pool = new THREE.Mesh(poolGeo, poolMat);
          pool.rotation.x = -Math.PI / 2;
          pool.position.set(px - side * 2.2, 0.04, z);
          this.scene.add(pool);
        }
      }
    }
  }

  _buildTreesAndVendors() {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3b2e, roughness: 0.92 });
    const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x2e5230, roughness: 0.85 });
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x3b6639, roughness: 0.85 });

    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 3.4, 6);
    const crownGeo = new THREE.DodecahedronGeometry(2.1, 1);

    const rand = seededRandom(909);
    for (const rx of ROAD_COORDS) {
      for (let z = -150; z <= 150; z += 28) {
        if (this._nearCoord(z)) continue;
        if (Math.abs(rx) === 160 && rand() > 0.5) continue;
        const side = rand() > 0.5 ? 1 : -1;
        const tx = rx + side * (ROAD_WIDTH * 0.5 + 2.4);
        const trunk = new THREE.Mesh(trunkGeo, trunkMat);
        trunk.position.set(tx, 1.7, z);
        trunk.castShadow = true;
        this.scene.add(trunk);

        const c1 = new THREE.Mesh(crownGeo, rand() > 0.5 ? leafMat1 : leafMat2);
        c1.position.set(tx, 4.4, z);
        c1.scale.set(1, 0.85 + rand() * 0.35, 1);
        c1.castShadow = true;
        this.scene.add(c1);
      }
    }

    // Indian chai / fruit street vendor carts on select corners
    const cartMat = new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.88 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0xd83b2d, roughness: 0.78 });
    const canopyAlt = new THREE.MeshStandardMaterial({ color: 0x1b6ca8, roughness: 0.78 });
    const speedTex = this.textures.getSpeedSign('50');
    const signMat = new THREE.MeshStandardMaterial({ map: speedTex, roughness: 0.45 });

    const vendorSpots = [
      [-11.2, 22], [11.2, -26], [-91.2, 18], [91.2, 58], [-11.2, -62], [68.8, -18]
    ];
    vendorSpots.forEach(([vx, vz], i) => {
      const g = new THREE.Group();
      g.position.set(vx, 0.2, vz);
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 2.4), cartMat);
      base.position.y = 0.7;
      g.add(base);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.14, 2.7), i % 2 === 0 ? canopyMat : canopyAlt);
      roof.position.y = 2.15;
      g.add(roof);
      for (const px of [-0.7, 0.7]) {
        for (const pz of [-1.1, 1.1]) {
          const p = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.2, 6), cartMat);
          p.position.set(px, 1.6, pz);
          g.add(p);
        }
      }
      this.scene.add(g);
    });

    // Indian Speed Limit 50 road signs
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x4b515c, metalness: 0.5, roughness: 0.5 });
    [[-10.2, 95], [10.2, -15], [-90.2, 85], [90.2, -95]].forEach(([sx, sz]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.1, 6), poleMat);
      pole.position.set(sx, 1.55, sz);
      this.scene.add(pole);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.55, 16), signMat);
      disc.position.set(sx, 3.1, sz + 0.05);
      this.scene.add(disc);
    });
  }

  _buildDistantSkyline() {
    // Low-cost distant horizon tower ring so the city never feels cut off
    const rand = seededRandom(2026);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x202735,
      emissive: 0x3b4860,
      emissiveIntensity: 0.35,
      roughness: 0.75
    });
    this.lighting.registerBuildingMaterial(mat);
    const count = 44;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const radius = 215 + rand() * 55;
      const w = 16 + rand() * 24;
      const d = 16 + rand() * 24;
      const h = 28 + rand() * 68;
      const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      tower.position.set(Math.cos(angle) * radius, h * 0.5 - 2, Math.sin(angle) * radius);
      tower.rotation.y = rand() * 0.6;
      this.scene.add(tower);
    }
  }

  update(dt, focusPos, streetLightStrength = 1.0) {
    this.signalTimer += dt;
    const cycle = 16; // 6s NS green, 2s yellow, 6s EW green, 2s yellow
    for (const sig of this.signals) {
      const t = (this.signalTimer + sig.phaseOffset) % cycle;
      let state = 'NS_GREEN';
      if (t < 6) state = 'NS_GREEN';
      else if (t < 8) state = 'NS_YELLOW';
      else if (t < 14) state = 'EW_GREEN';
      else state = 'EW_YELLOW';

      this.signalStates.set(sig.key, state);
      const { nsR, nsY, nsG, ewR, ewY, ewG } = sig.mats;
      nsG.emissiveIntensity = state === 'NS_GREEN' ? 2.5 : 0.04;
      nsY.emissiveIntensity = state === 'NS_YELLOW' ? 2.5 : 0.04;
      nsR.emissiveIntensity = state === 'EW_GREEN' || state === 'EW_YELLOW' ? 2.5 : 0.04;
      ewG.emissiveIntensity = state === 'EW_GREEN' ? 2.5 : 0.04;
      ewY.emissiveIntensity = state === 'EW_YELLOW' ? 2.5 : 0.04;
      ewR.emissiveIntensity = state === 'NS_GREEN' || state === 'NS_YELLOW' ? 2.5 : 0.04;
    }

    // Move pooled dynamic PointLights to the 3 nearest streetlights around the player (throttled)
    this._lampSortTimer = (this._lampSortTimer || 0) - dt;
    if (focusPos && this.lampPositions.length >= 3 && this._lampSortTimer <= 0) {
      this._lampSortTimer = 0.35;
      const nearest = this.lampPositions
        .map((p) => {
          const dx = p.x - focusPos.x;
          const dz = p.z - focusPos.z;
          return { p, d: dx * dx + dz * dz };
        })
        .sort((a, b) => a.d - b.d);
      const inten = streetLightStrength * 14.0;
      for (let i = 0; i < this.pooledLights.length; i++) {
        const pl = this.pooledLights[i];
        const target = nearest[i].p;
        pl.position.set(target.x, target.y, target.z);
        pl.intensity = inten;
      }
    }
  }

  getSignalState(rx, rz) {
    return this.signalStates.get(`${rx},${rz}`) || 'NS_GREEN';
  }
}
