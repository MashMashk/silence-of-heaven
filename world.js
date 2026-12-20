// Сборка мира: рельеф, здания, улицы, реквизит, коллайдеры, интерактивные объекты.
import * as THREE from 'three';
import { createMaterials } from './materials.js';
import { Builder } from './builder.js';
import { rng, noise2, smoothstep, fbm } from './textures.js';
import { buildHouse, buildTower } from './architecture.js';
import { buildChurch, buildClockHall, buildTownGate, buildMansion, buildIronGate } from './landmarks.js';
import {
  addLamp, ironFence, stoneWall, addBench, addDrift, makeTreeVariant, addTree,
  makeSpruceGeometry, buildFountain, buildCarousel,
} from './props.js';

const PI = Math.PI;

export const WORLD = {
  bounds: { minX: -62.2, maxX: 63.2, minZ: -64.6, maxZ: 64.2 },
  spawn: { x: 5, z: 23, yaw: 0.28 },
  fountain: { x: -8, z: -4 },
  carousel: { x: 11, z: -7 },
};

export function heightAt(x, z) {
  const r = Math.hypot(x, z);
  const small = (noise2(x * 0.13 + 40, z * 0.13 + 40, 256, 256, 3) - 0.5) * 0.16 + (noise2(x * 0.45 + 10, z * 0.45, 256, 256, 7) - 0.5) * 0.05;
  const far = smoothstep(105, 260, r);
  const hills = far * (6 + 34 * noise2(x * 0.011 + 12, z * 0.011 + 12, 256, 256, 5));
  return small + hills;
}

export function createWorld(scene) {
  const M = createMaterials();
  const R = rng(20240);
  const root = new THREE.Group();
  root.name = 'world';
  scene.add(root);
  const colliders = [];
  const interactables = [];
  const lamps = [];
  const benches = [];
  const disposables = [];

  const obb = (cx, cz, hx, hz, rot = 0) => colliders.push({ t: 'obb', x: cx, z: cz, hx, hz, c: Math.cos(rot), s: Math.sin(rot) });
  const circ = (x, z, r) => colliders.push({ t: 'circle', x, z, r });
  // коллайдер прямоугольной постройки в локальной рамке (фасад +Z)
  const buildingCollider = (cx, cz, rot, w, d, front = 0.6, back = 0) => {
    const zc = (front - back) / 2;
    const hz = (d + front + back) / 2;
    const s = Math.sin(rot), c = Math.cos(rot);
    obb(cx + s * zc, cz + c * zc, w / 2 + 0.25, hz, rot);
  };

  // ---------- РЕЛЬЕФ ----------
  {
    const SIZE = 1300, SEG = 300;
    const g = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
    g.rotateX(-PI / 2);
    const p = g.attributes.position, uv = g.attributes.uv;
    const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      p.setY(i, heightAt(x, z));
      uv.setXY(i, x, z);
      const v = noise2(x * 0.05 + 3, z * 0.05 + 3, 256, 256, 2);
      const k = 0.9 + v * 0.14;
      cols[i * 3] = k * 0.96;
      cols[i * 3 + 1] = k * 0.99;
      cols[i * 3 + 2] = k * 1.04;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    g.computeVertexNormals();
    const ground = new THREE.Mesh(g, M.ground);
    ground.receiveShadow = true;
    ground.name = 'ground';
    root.add(ground);
    disposables.push(g);
  }

  // ---------- ЗДАНИЯ ----------
  const mats = M;
  const addBuilding = (fn, cx, cz, rot, w, d, opt = {}, coll = true) => {
    const b = new Builder();
    b.push([cx, -0.1, cz], rot);
    const info = fn(b, R, opt);
    // сугробы у основания
    const n = Math.round(w / 3.2);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (w / n) * (i + 0.5) + (R() - 0.5) * 1.2;
      if (info && info.doorX !== undefined && Math.abs(x - info.doorX) < 2.2) continue;
      addDrift(b, x, 0.02, d / 2 + 0.55 + R() * 0.6, 0.9 + R() * 0.9, 0.22 + R() * 0.25, 0.8 + R() * 0.5, R() * 6, (R() * 4) | 0);
    }
    b.pop();
    const grp = b.build(mats);
    grp.name = opt.name || 'building';
    root.add(grp);
    if (coll) buildingCollider(cx, cz, rot, w, d);
    return info;
  };
  const house = (cx, cz, rot, w, d, o) => addBuilding((b, r) => buildHouse(b, r, { w, d, ...o }), cx, cz, rot, w, d, { name: 'house' });

  // Церковь
  const churchX = -20.2, churchZ = -43;
  addBuilding((b, r) => buildChurch(b, r), churchX, churchZ, 0, 20, 30, { name: 'church' }, false);
  obb(churchX, churchZ + 0.3, 9.9, 15.6);
  interactables.push({ id: 'church', type: 'church', x: churchX, z: churchZ + 15 + 1.3, radius: 3.6, fx: churchX, fz: churchZ + 15 });

  // Северная сторона
  house(-8.3, -34, 0, 4.6, 12, { floors: 4, style: 'dutch', roof: 'front', gable: 'curved', gableH: 4.2, wall: 'plasterBlue', cols: 2, sides: [1], lit: 0.5, pl: 0.8 });
  // готический зал с угловой башней
  addBuilding((b, r) => {
    const info = buildHouse(b, r, { w: 14, d: 20, floors: 4, style: 'gothic', wall: 'stoneDark', trimKey: 'trimStone', roof: 'front', gable: 'pediment', gableH: 6.2, cols: 4, skipCols: [0], sides: [-1], lit: 0.6, pl: 1.0, doorType: 'pointed', doorWood: 'woodDark' });
    b.push([-6.8, 0, 7.8]);
    buildTower(b, r, {
      w: 4.8, h: 17.5, wall: 'stoneDark', buttress: false,
      levels: [
        { y0: 3.2, h: 2.8, w: 0.9, type: 'pointed', lit: 0.5 },
        { y0: 8.2, h: 2.8, w: 0.9, type: 'pointed', lit: 0.8 },
        { y0: 13.0, h: 3.0, w: 1.0, type: 'pointed', lit: 0.9 },
      ],
      bands: [7.2, 12.0], roofH: 10, roofKey: 'roofDark', cross: false, lucarnes: false,
    });
    b.pop();
    return info;
  }, 13, -38, 0, 14, 20, { name: 'gothic' }, true);
  obb(13 - 6.8, -38 + 7.8, 2.6, 2.6);
  house(24.25, -35, 0, 8.5, 14, { floors: 4, style: 'baroque', wall: 'plasterOchre', cols: 3, balcony: true, lit: 0.45 });
  // восточная сторона (фасад смотрит на -X)
  house(35, -22.5, -PI / 2, 11, 14, { floors: 4, style: 'dutch', roof: 'front', gable: 'stepped', gableH: 5.2, wall: 'plasterSand', cols: 3, lit: 0.5 });
  house(35, -11.5, -PI / 2, 11, 14, { floors: 3, style: 'townhouse', wall: 'plasterBlue', cols: 3, balcony: true, dormers: true, sides: [1], lit: 0.4 });
  house(35, 11.5, -PI / 2, 11, 14, { floors: 3, style: 'baroque', wall: 'plasterMauve', cols: 3, balcony: true, sides: [-1], lit: 0.5 });
  house(35, 22.5, -PI / 2, 11, 14, { floors: 4, style: 'dutch', roof: 'front', gable: 'curved', gableH: 5.0, wall: 'plasterCream', cols: 3, lit: 0.45 });
  // южная сторона (фасад на -Z)
  house(-22.5, 35, PI, 11, 14, { floors: 4, style: 'townhouse', wall: 'plasterOchre', cols: 3, dormers: true, balcony: true, lit: 0.45 });
  house(-11.5, 35, PI, 11, 14, { floors: 4, style: 'dutch', roof: 'front', gable: 'curved', gableH: 5.0, wall: 'plasterGray', cols: 3, sides: [-1], lit: 0.5 });
  house(11.5, 35, PI, 11, 14, { floors: 3, style: 'baroque', wall: 'plasterSand', cols: 3, balcony: true, sides: [1], lit: 0.5 });
  house(22.5, 35, PI, 11, 14, { floors: 3, style: 'townhouse', wall: 'plasterMauve', cols: 3, dormers: true, balcony: true, lit: 0.4 });
  // западная сторона (фасад на +X)
  house(-35, -22.5, PI / 2, 11, 14, { floors: 3, style: 'baroque', wall: 'plasterBlue', cols: 3, balcony: true, lit: 0.45 });
  house(-35, -11.5, PI / 2, 11, 14, { floors: 4, style: 'dutch', roof: 'front', gable: 'stepped', gableH: 5.2, wall: 'plasterRose', cols: 3, sides: [-1], lit: 0.5 });
  house(-35, 11.5, PI / 2, 11, 14, { floors: 3, style: 'townhouse', wall: 'plasterCream', cols: 3, balcony: true, dormers: true, sides: [1], lit: 0.4 });
  house(-35, 22.5, PI / 2, 11, 14, { floors: 4, style: 'dutch', roof: 'front', gable: 'curved', gableH: 5.0, wall: 'plasterOchre', cols: 3, lit: 0.5 });
  // продолжения улиц
  house(47.5, -12, 0, 11, 12, { floors: 3, style: 'townhouse', wall: 'plasterGray', cols: 3, dormers: true, balcony: true, lit: 0.45 });
  house(47.5, 12, PI, 11, 12, { floors: 3, style: 'baroque', wall: 'plasterBlue', cols: 3, lit: 0.5 });
  house(-47.5, -12, 0, 11, 12, { floors: 4, style: 'dutch', roof: 'front', gable: 'stepped', gableH: 5.0, wall: 'plasterSand', cols: 3, lit: 0.45 });
  house(-47.5, 12, PI, 11, 12, { floors: 3, style: 'townhouse', wall: 'plasterRose', cols: 3, dormers: true, balcony: true, lit: 0.45 });
  house(12, -55, -PI / 2, 14, 12, { floors: 3, style: 'baroque', wall: 'plasterOchre', cols: 4, balcony: true, lit: 0.5 });
  house(-68, 0, PI / 2, 26, 12, { floors: 3, style: 'baroque', wall: 'plasterMauve', cols: 7, lit: 0.5, balcony: true, doorCol: 3 });
  // Ратуша с часовой башней — замыкает северную улицу
  addBuilding((b, r) => buildClockHall(b, r), 0, -73, 0, 26, 14, { name: 'clockhall' });
  // Городские ворота — замыкают южную улицу
  addBuilding((b, r) => buildTownGate(b, r), 0, 68, PI, 40, 6, { name: 'gate' });
  circ(-8.2, 67.2, 3.7);
  circ(8.2, 67.2, 3.7);
  // Особняк за коваными воротами
  addBuilding((b, r) => buildMansion(b, r), 96, 0, -PI / 2, 58, 18, { name: 'mansion' }, false);
  obb(96 - 1, 0, 11, 30);

  // ---------- РЕКВИЗИТ (общий билдер) ----------
  const P = new Builder();

  // Кованые ворота у особняка
  P.push([64, 0, 0], -PI / 2);
  buildIronGate(P, R, 11.4);
  P.pop();
  const gateFenceZ = 40;
  ironFence(P, 64, 7.15, 64, gateFenceZ, 2.4);
  ironFence(P, 64, -7.15, 64, -gateFenceZ, 2.4);
  obb(64, 0, 0.5, 66);
  for (const s of [-1, 1]) {
    stoneWall(P, 53, s * 6.4, 64, s * 6.4, 1.0, 0.7);
    ironFence(P, 53, s * 6.4, 64, s * 6.4, 1.0, 1.25);
    obb(58.5, s * 6.4, 5.8, 0.55);
    stoneWall(P, -53, s * 6.4, -62, s * 6.4, 1.0, 0.7);
    ironFence(P, -53, s * 6.4, -62, s * 6.4, 1.0, 1.25);
    obb(-57.5, s * 6.4, 4.8, 0.55);
    stoneWall(P, s * 6.4, 42, s * 6.4, 65, 1.0, 0.7);
    ironFence(P, s * 6.4, 42, s * 6.4, 65, 1.0, 1.25);
    obb(s * 6.4, 53.5, 0.55, 11.8);
  }
  // северная улица
  stoneWall(P, -6.4, -40, -6.4, -66, 1.0, 0.7);
  ironFence(P, -6.4, -40, -6.4, -66, 1.0, 1.25);
  obb(-6.4, -53, 0.55, 13.2);
  stoneWall(P, 6.4, -62, 6.4, -66, 1.0, 0.7);
  obb(6.4, -64, 0.55, 2.2);

  // фонари
  const lampAt = (x, z) => {
    const l = addLamp(P, x, z, heightAt(x, z));
    lamps.push(l);
    circ(x, z, 0.32);
    // световое пятно на снегу
    P.add('pool', new THREE.PlaneGeometry(10, 10), [x, heightAt(x, z) + 0.16, z], [-PI / 2, 0, 0]);
  };
  for (const k of [-23, -14, 14, 23]) {
    lampAt(k, -25.5);
    lampAt(k, 25.5);
    lampAt(-25.5, k);
    lampAt(25.5, k);
  }
  [[3, -1], [-16, -11], [19, -2], [-5, 9], [2, -14]].forEach(([x, z]) => lampAt(x, z));
  for (const s of [-1, 1]) {
    for (const z of [-36, -47, -58]) lampAt(s * 5.2, z);
    for (const z of [38, 49, 59]) lampAt(s * 5.2, z);
    for (const x of [35, 46, 57]) lampAt(x, s * 5.2);
    for (const x of [-35, -46, -56]) lampAt(x, s * 5.2);
  }

  // фонтан
  const F = WORLD.fountain;
  P.push([F.x, 0, F.z]);
  buildFountain(P, R);
  P.pop();
  circ(F.x, F.z, 6.5);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2 + PI / 8;
    circ(F.x + Math.cos(a) * 7.3, F.z + Math.sin(a) * 7.3, 0.35);
  }
  interactables.push({ id: 'fountain', type: 'fountain', x: F.x, z: F.z, radius: 10.5, minR: 0 });

  // скамьи
  const faceTo = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
  const benchAt = (x, z, tx, tz) => {
    const yaw = faceTo(x, z, tx, tz);
    addBench(P, x, z, yaw);
    obb(x, z, 0.98, 0.3, yaw);
    benches.push({ x, z, yaw });
    interactables.push({ id: 'bench' + benches.length, type: 'bench', x, z, radius: 2.4, yaw, bench: benches[benches.length - 1] });
  };
  for (const deg of [58, 128, 212, 300]) {
    const a = (deg * PI) / 180;
    benchAt(F.x + Math.cos(a) * 10.4, F.z + Math.sin(a) * 10.4, F.x, F.z);
  }
  const C = WORLD.carousel;
  for (const deg of [20, 95, 160, 310]) {
    const a = (deg * PI) / 180;
    benchAt(C.x + Math.cos(a) * 8.8, C.z + Math.sin(a) * 8.8, C.x, C.z);
  }
  benchAt(4.2, 40, -5, 40);
  benchAt(-4.2, -44, 5, -44);

  // карусель
  const car = buildCarousel(M, R);
  car.group.position.set(C.x, 0, C.z);
  root.add(car.group);
  car.group.traverse((o) => {
    if (o.isMesh) {
      const ns = o.material.userData && o.material.userData.noShadow;
      o.castShadow = !ns;
      o.receiveShadow = !ns;
    }
  });
  circ(C.x, C.z, 5.55);
  interactables.push({ id: 'carousel', type: 'carousel', x: C.x, z: C.z, radius: 9.0 });

  // деревья
  const variants = [makeTreeVariant(11), makeTreeVariant(23), makeTreeVariant(37)];
  const trees = [
    [-17.5, -1.5, 0, 1.2], [3, -19, 1, 1.0], [21.5, -15, 2, 1.1], [-20, 19, 0, 1.0], [19, 20, 1, 0.95],
    [-22, 13, 2, 1.05], [24, 12, 0, 1.0], [-24.5, -17, 1, 0.9], [7, -22, 2, 0.9], [-4.4, -51, 1, 1.0],
    [4.6, -41, 0, 0.9], [-4.6, 52, 2, 1.0], [4.7, 44, 1, 0.95], [41, 4.5, 0, 0.8], [-41, -4.6, 2, 0.85],
    [-9, -37, 1, 0.9], [-8, -50, 0, 1.1],
  ];
  for (const [x, z, v, s] of trees) {
    addTree(P, variants[v], x, heightAt(x, z) - 0.05, z, R() * 6, s);
    circ(x, z, 0.5);
    addDrift(P, x, heightAt(x, z), z, 1.5 * s, 0.28, 1.4 * s, R() * 6, 1);
  }
  // огороженные деревья
  for (const [x, z] of [[-20, 19], [19, 20]]) {
    const h = 2.6;
    ironFence(P, x - h, z - h, x + h, z - h, 1.0);
    ironFence(P, x + h, z - h, x + h, z + h, 1.0);
    ironFence(P, x + h, z + h, x - h, z + h, 1.0);
    ironFence(P, x - h, z + h, x - h, z - h, 1.0);
    obb(x, z - h, h, 0.2);
    obb(x, z + h, h, 0.2);
    obb(x - h, z, 0.2, h);
    obb(x + h, z, 0.2, h);
  }

  // сугробы: случайные, у кромок площади и улиц
  const inAny = (x, z, m = 0) =>
    colliders.some((c) => {
      if (c.t === 'circle') return Math.hypot(x - c.x, z - c.z) < c.r + m;
      const dx = x - c.x, dz = z - c.z;
      const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c;
      return Math.abs(lx) < c.hx + m && Math.abs(lz) < c.hz + m;
    });
  let drifts = 0;
  for (let i = 0; i < 700 && drifts < 120; i++) {
    const x = (R() - 0.5) * 120, z = (R() - 0.5) * 130;
    const inPlaza = Math.abs(x) < 28 && Math.abs(z) < 28;
    const inStreet = Math.abs(x) < 6 || Math.abs(z) < 6;
    if (!inPlaza && !inStreet) continue;
    if (inAny(x, z, 1.2)) continue;
    // ближе к кромкам
    const edge = inPlaza ? Math.min(28 - Math.abs(x), 28 - Math.abs(z)) : 0;
    if (inPlaza && edge > 9 && R() > 0.25) continue;
    const s = 0.6 + R() * 1.2;
    addDrift(P, x, heightAt(x, z) - 0.02, z, s * 1.4, 0.12 + R() * 0.2 * s, s, R() * 6, (R() * 4) | 0);
    drifts++;
  }
  // большой сугроб как на референсе
  addDrift(P, -2.5, 0, 4.5, 1.9, 0.62, 1.5, 0.4, 0);
  addDrift(P, 15.5, 0, 6, 1.5, 0.42, 1.2, 1.4, 2);

  const props = P.build(M);
  props.name = 'props';
  root.add(props);

  // ---------- ХВОЙНЫЙ ЛЕС (инстансинг) ----------
  {
    const geo = makeSpruceGeometry();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    const N = 900;
    const mesh = new THREE.InstancedMesh(geo, mat, N);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    let n = 0, tries = 0;
    while (n < N && tries < 8000) {
      tries++;
      const a = R() * PI * 2, r = 62 + Math.pow(R(), 0.8) * 190;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (r < 110 && (Math.abs(x) < 12 || Math.abs(z) < 12)) continue;
      if (inAny(x, z, 9)) continue;
      if (x > 62 && x < 90 && Math.abs(z) < 36 && R() > 0.3) continue;
      if (noise2(x * 0.02 + 5, z * 0.02 + 5, 256, 256, 9) < 0.34) continue;
      const s = 0.8 + R() * 1.1;
      e.set((R() - 0.5) * 0.06, R() * 6, (R() - 0.5) * 0.06);
      q.setFromEuler(e);
      v.set(x, heightAt(x, z) - 0.2, z);
      sc.set(s, s * (0.9 + R() * 0.4), s);
      m.compose(v, q, sc);
      mesh.setMatrixAt(n++, m);
    }
    mesh.count = n;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    root.add(mesh);
    disposables.push(geo, mat);
  }

  // ---------- ГАЛО ФОНАРЕЙ (точки-спрайты) ----------
  const haloGeo = new THREE.BufferGeometry();
  const hp = new Float32Array(lamps.length * 3);
  lamps.forEach((l, i) => { hp[i * 3] = l.x; hp[i * 3 + 1] = l.y - 0.15; hp[i * 3 + 2] = l.z; });
  haloGeo.setAttribute('position', new THREE.BufferAttribute(hp, 3));
  const haloMat = new THREE.PointsMaterial({
    map: M.glowTex, size: 4.2, sizeAttenuation: true, transparent: true, opacity: 0.85,
    color: 0xffa650, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const halo = new THREE.Points(haloGeo, haloMat);
  halo.frustumCulled = false;
  root.add(halo);
  disposables.push(haloGeo, haloMat);

  return {
    root, M, colliders, interactables, lamps, benches, carousel: car,
    lightSpots: {
      carousel: { x: C.x, y: 2.4, z: C.z },
      church: { x: churchX, y: 3.2, z: churchZ + 15 + 3.5 },
      mansion: { x: 62.5, y: 4.4, z: 0 },
    },
    dispose() {
      scene.remove(root);
      root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
      });
      disposables.forEach((d) => d.dispose());
      Object.values(M).forEach((m) => {
        if (m && m.dispose) {
          if (m.map && m.map.dispose) m.map.dispose();
          m.dispose();
        }
      });
    },
  };
}

void fbm;
