import * as THREE from 'three';
import { ROAD_COORDS } from '../world/cityData.js';

// Connected road-network graph built from actual city intersections (ROAD_COORDS x ROAD_COORDS)
function nodeKey(ix, iz) {
  return `${ix},${iz}`;
}

export class GPSSystem {
  constructor(scene) {
    this.scene = scene;
    this.routePoints = [];
    this.routeDistance = 0;
    this.nextTurn = { label: 'STRAIGHT', arrow: '↑', dist: 0 };

    // Build actual intersection adjacency graph
    this.nodes = [];
    this.adj = new Map();
    for (let ix = 0; ix < ROAD_COORDS.length; ix++) {
      for (let iz = 0; iz < ROAD_COORDS.length; iz++) {
        const k = nodeKey(ix, iz);
        this.nodes.push({ ix, iz, x: ROAD_COORDS[ix], z: ROAD_COORDS[iz], k });
        this.adj.set(k, []);
      }
    }
    for (let ix = 0; ix < ROAD_COORDS.length; ix++) {
      for (let iz = 0; iz < ROAD_COORDS.length; iz++) {
        const k = nodeKey(ix, iz);
        const list = this.adj.get(k);
        if (ix > 0) list.push(nodeKey(ix - 1, iz));
        if (ix < ROAD_COORDS.length - 1) list.push(nodeKey(ix + 1, iz));
        if (iz > 0) list.push(nodeKey(ix, iz - 1));
        if (iz < ROAD_COORDS.length - 1) list.push(nodeKey(ix, iz + 1));
      }
    }

    // 3D Glowing Checkpoint Beacon
    this.beaconGroup = new THREE.Group();
    const ringGeo = new THREE.TorusGeometry(4.2, 0.22, 12, 48);
    this.ringMat = new THREE.MeshBasicMaterial({ color: 0xf0c85c, transparent: true, opacity: 0.92 });
    this.ringMesh = new THREE.Mesh(ringGeo, this.ringMat);
    this.ringMesh.rotation.x = Math.PI / 2;
    this.ringMesh.position.y = 0.25;
    this.beaconGroup.add(this.ringMesh);

    const pillarGeo = new THREE.CylinderGeometry(2.6, 4.0, 26, 20, 1, true);
    this.pillarMat = new THREE.MeshBasicMaterial({
      color: 0xf0c85c,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const pillar = new THREE.Mesh(pillarGeo, this.pillarMat);
    pillar.position.y = 13;
    this.beaconGroup.add(pillar);

    this.diamondMat = new THREE.MeshStandardMaterial({
      color: 0xf0c85c,
      emissive: 0xf0c85c,
      emissiveIntensity: 1.8,
      roughness: 0.2
    });
    this.diamond = new THREE.Mesh(new THREE.OctahedronGeometry(1.05), this.diamondMat);
    this.diamond.position.y = 6.5;
    this.beaconGroup.add(this.diamond);

    this.beaconGroup.visible = false;
    this.scene.add(this.beaconGroup);

    // Floating 3D Directional Navigation Arrow above motorcycle
    this.arrowGroup = new THREE.Group();
    const coneMat = new THREE.MeshBasicMaterial({ color: 0xf5d061 });
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.65), coneMat);
    shaft.position.z = 0.22;
    this.arrowGroup.add(shaft);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.55, 4), coneMat);
    tip.rotation.x = -Math.PI / 2;
    tip.position.z = -0.35;
    this.arrowGroup.add(tip);
    this.arrowGroup.visible = false;
    this.scene.add(this.arrowGroup);

    this._pulse = 0;
  }

  _nearestRoadIndex(val) {
    let bestI = 0;
    let bestD = Infinity;
    for (let i = 0; i < ROAD_COORDS.length; i++) {
      const d = Math.abs(val - ROAD_COORDS[i]);
      if (d < bestD) {
        bestD = d;
        bestI = i;
      }
    }
    return { idx: bestI, coord: ROAD_COORDS[bestI], dist: bestD };
  }

  // Project arbitrary point onto the closest road centerline (never inside a building)
  _snapToRoad(x, z) {
    const rx = this._nearestRoadIndex(x);
    const rz = this._nearestRoadIndex(z);
    if (rx.dist <= rz.dist) {
      return { axis: 'NS', x: rx.coord, z, roadIdx: rx.idx };
    }
    return { axis: 'EW', x, z: rz.coord, roadIdx: rz.idx };
  }

  _nearestNodeForPoint(x, z) {
    const snap = this._snapToRoad(x, z);
    if (snap.axis === 'NS') {
      const iz = this._nearestRoadIndex(z).idx;
      return { snap, ix: snap.roadIdx, iz, k: nodeKey(snap.roadIdx, iz) };
    }
    const ix = this._nearestRoadIndex(x).idx;
    return { snap, ix, iz: snap.roadIdx, k: nodeKey(ix, snap.roadIdx) };
  }

  // Dijkstra shortest path along the actual connected road network
  _shortestNodePath(startK, goalK) {
    if (startK === goalK) return [startK];
    const dist = new Map();
    const prev = new Map();
    const unvisited = new Set(this.adj.keys());
    for (const k of unvisited) dist.set(k, Infinity);
    dist.set(startK, 0);

    while (unvisited.size > 0) {
      let cur = null;
      let best = Infinity;
      for (const k of unvisited) {
        const d = dist.get(k);
        if (d < best) {
          best = d;
          cur = k;
        }
      }
      if (!cur || cur === goalK || best === Infinity) break;
      unvisited.delete(cur);
      const [cix, ciz] = cur.split(',').map(Number);
      for (const nb of this.adj.get(cur)) {
        if (!unvisited.has(nb)) continue;
        const [nix, niz] = nb.split(',').map(Number);
        const step = Math.abs(ROAD_COORDS[nix] - ROAD_COORDS[cix]) + Math.abs(ROAD_COORDS[niz] - ROAD_COORDS[ciz]);
        const alt = best + step;
        if (alt < dist.get(nb)) {
          dist.set(nb, alt);
          prev.set(nb, cur);
        }
      }
    }

    const path = [];
    let u = goalK;
    while (u) {
      path.unshift(u);
      if (u === startK) break;
      u = prev.get(u);
    }
    return path;
  }

  computeRoute(fromX, fromZ, toX, toZ) {
    const start = this._nearestNodeForPoint(fromX, fromZ);
    const goal = this._nearestNodeForPoint(toX, toZ);

    const pts = [];
    // If both share the exact same road centerline, follow that road directly
    if (start.snap.axis === goal.snap.axis && start.snap.roadIdx === goal.snap.roadIdx) {
      pts.push({ x: start.snap.x, z: start.snap.z });
      pts.push({ x: goal.snap.x, z: goal.snap.z });
    } else {
      const nodePath = this._shortestNodePath(start.k, goal.k);
      pts.push({ x: start.snap.x, z: start.snap.z });
      for (const k of nodePath) {
        const [ix, iz] = k.split(',').map(Number);
        const nx = ROAD_COORDS[ix];
        const nz = ROAD_COORDS[iz];
        const last = pts[pts.length - 1];
        if (Math.hypot(nx - last.x, nz - last.z) > 2.5) {
          pts.push({ x: nx, z: nz });
        }
      }
      const last = pts[pts.length - 1];
      if (Math.hypot(goal.snap.x - last.x, goal.snap.z - last.z) > 2.5) {
        pts.push({ x: goal.snap.x, z: goal.snap.z });
      }
    }

    // Also connect destination curbside marker cleanly if off-centerline
    const end = pts[pts.length - 1];
    if (Math.hypot(toX - end.x, toZ - end.z) > 1.5 && Math.hypot(toX - end.x, toZ - end.z) < 12) {
      pts.push({ x: toX, z: toZ });
    }

    // Total road-network distance
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    }
    this.routePoints = pts;
    this.routeDistance = total;
    return pts;
  }

  _computeNextTurn(bikeHeading) {
    const pts = this.routePoints;
    if (!pts || pts.length < 2) {
      this.nextTurn = { label: 'READY', arrow: '•', dist: 0 };
      return;
    }
    if (this.routeDistance < 14) {
      this.nextTurn = { label: 'ARRIVING', arrow: '★', dist: Math.round(this.routeDistance) };
      return;
    }
    // Look at the next turn corner if there are >= 3 points
    const p0 = pts[0];
    const p1 = pts[1];
    const d01 = Math.hypot(p1.x - p0.x, p1.z - p0.z);

    if (pts.length >= 3 && d01 < 68) {
      const p2 = pts[2];
      const a1 = Math.atan2(-(p1.x - p0.x), -(p1.z - p0.z));
      const a2 = Math.atan2(-(p2.x - p1.x), -(p2.z - p1.z));
      let diff = a2 - a1;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (diff > 0.45) {
        this.nextTurn = { label: 'TURN LEFT', arrow: '↰', dist: Math.round(d01) };
        return;
      }
      if (diff < -0.45) {
        this.nextTurn = { label: 'TURN RIGHT', arrow: '↱', dist: Math.round(d01) };
        return;
      }
    }

    // Fallback directional cue relative to player heading
    const toNext = Math.atan2(-(p1.x - p0.x), -(p1.z - p0.z));
    let rel = toNext - bikeHeading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    if (Math.abs(rel) > 2.2) {
      this.nextTurn = { label: 'U-TURN', arrow: '↺', dist: Math.round(d01) };
    } else if (rel > 0.55) {
      this.nextTurn = { label: 'BEAR LEFT', arrow: '↖', dist: Math.round(d01) };
    } else if (rel < -0.55) {
      this.nextTurn = { label: 'BEAR RIGHT', arrow: '↗', dist: Math.round(d01) };
    } else {
      this.nextTurn = { label: 'STRAIGHT', arrow: '↑', dist: Math.round(d01) };
    }
  }

  update(dt, bikeState, target) {
    if (!target) {
      this.beaconGroup.visible = false;
      this.arrowGroup.visible = false;
      this.routePoints = [];
      this.routeDistance = 0;
      this.nextTurn = { label: 'FREE RIDE', arrow: '↑', dist: 0 };
      return;
    }

    this._pulse += dt;
    const isDropoff = target.kind === 'dropoff';
    const col = isDropoff ? 0xe11d2e : 0xf2c652;
    this.ringMat.color.setHex(col);
    this.pillarMat.color.setHex(col);
    this.diamondMat.color.setHex(col);
    this.diamondMat.emissive.setHex(col);

    this.beaconGroup.visible = true;
    this.beaconGroup.position.set(target.x, 0, target.z);
    const scale = 1 + Math.sin(this._pulse * 4) * 0.08;
    this.ringMesh.scale.set(scale, scale, 1);
    this.diamond.rotation.y += dt * 2.2;
    this.diamond.position.y = 6.2 + Math.sin(this._pulse * 3) * 0.6;

    // Update road-network path dynamically (auto-reroutes whenever rider deviates)
    this.computeRoute(bikeState.x, bikeState.z, target.x, target.z);
    this._computeNextTurn(bikeState.heading);

    // Point 3D floating arrow toward next road waypoint (never straight through a building)
    const nextPt = this.routePoints.length > 1 ? this.routePoints[1] : target;
    this.arrowGroup.visible = true;
    this.arrowGroup.position.set(bikeState.x, 2.85 + Math.sin(this._pulse * 3.5) * 0.08, bikeState.z);
    const dx = nextPt.x - bikeState.x;
    const dz = nextPt.z - bikeState.z;
    const angle = Math.atan2(-dx, -dz);
    this.arrowGroup.rotation.y = angle;
  }
}
