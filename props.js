// Уличные объекты: фонари, скамьи, заборы, деревья, сугробы, фонтан, карусель.
import * as THREE from 'three';
import { Builder, boxGeo, cylGeo, coneGeo, lathe } from './builder.js';
import { icicles } from './architecture.js';
import { rng, noise2 } from './textures.js';

const PI = Math.PI;
const bx = (B, key, w, h, d, x, y, z, ry = 0) => B.add(key, boxGeo(w, h, d), [x, y, z], [0, ry, 0]);

// ---------- фонарь (голова) ----------
export function addLanternHead(B, x, y, z, s = 1) {
  B.add('iron', new THREE.CylinderGeometry(0.2 * s, 0.14 * s, 0.1 * s, 6), [x, y + 0.05 * s, z]);
  B.add('lampGlass', new THREE.CylinderGeometry(0.27 * s, 0.17 * s, 0.62 * s, 6), [x, y + 0.4 * s, z]);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * PI * 2;
    B.add('iron', boxGeo(0.03 * s, 0.64 * s, 0.03 * s), [x + Math.cos(a) * 0.22 * s, y + 0.4 * s, z + Math.sin(a) * 0.22 * s], [0, -a, 0]);
  }
  B.add('iron', new THREE.CylinderGeometry(0.3 * s, 0.3 * s, 0.05 * s, 6), [x, y + 0.73 * s, z]);
  B.add('iron', coneGeo(0.38 * s, 0.32 * s, 6), [x, y + 0.9 * s, z]);
  B.add('snow', coneGeo(0.34 * s, 0.2 * s, 6), [x, y + 0.92 * s, z]);
  B.add('iron', new THREE.TorusGeometry(0.07 * s, 0.015 * s, 4, 8), [x, y + 1.12 * s, z]);
  return y + 0.4 * s;
}

export function addLamp(B, x, z, gy = 0) {
  B.add('stoneDark', cylGeo(0.2, 0.26, 0.5, 8), [x, gy + 0.25, z]);
  B.add('iron', cylGeo(0.12, 0.2, 0.5, 8), [x, gy + 0.7, z]);
  B.add('iron', cylGeo(0.055, 0.075, 3.0, 8), [x, gy + 2.3, z]);
  for (const yy of [0.98, 1.9, 3.15]) B.add('iron', cylGeo(0.1, 0.1, 0.1, 8), [x, gy + yy, z]);
  B.add('iron', new THREE.TorusGeometry(0.2, 0.015, 4, 10, PI * 1.2), [x + 0.1, gy + 3.0, z], [0, 0, 0]);
  B.add('iron', new THREE.SphereGeometry(0.12, 8, 6), [x, gy + 3.4, z]);
  addLanternHead(B, x, gy + 3.45, z, 1);
  B.add('snow', new THREE.SphereGeometry(0.34, 8, 5), [x, gy + 0.08, z], [0, 0, 0], [1, 0.4, 1]);
  return { x, y: gy + 3.85, z };
}

// ---------- забор ----------
export function ironFence(B, x1, z1, x2, z2, h = 1.15, y0 = 0) {
  const dx = x2 - x1, dz = z2 - z1;
  const L = Math.hypot(dx, dz);
  const ry = Math.atan2(-dz, dx);
  B.push([x1, y0, z1], ry);
  const n = Math.max(1, Math.round(L / 2.4));
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * L;
    B.add('iron', cylGeo(0.05, 0.06, h + 0.15, 6), [x, (h + 0.15) / 2, 0]);
    B.add('iron', new THREE.SphereGeometry(0.075, 6, 5), [x, h + 0.2, 0]);
    B.add('snow', new THREE.SphereGeometry(0.06, 5, 4), [x, h + 0.29, 0]);
  }
  bx(B, 'iron', L, 0.045, 0.045, L / 2, h - 0.12, 0);
  bx(B, 'iron', L, 0.045, 0.045, L / 2, 0.22, 0);
  bx(B, 'snow', L, 0.05, 0.09, L / 2, h - 0.07, 0);
  const cnt = Math.floor(L / 0.15);
  for (let i = 1; i < cnt; i++) {
    const x = (i / cnt) * L;
    B.add('iron', boxGeo(0.022, h - 0.05, 0.022), [x, (h - 0.05) / 2 + 0.05, 0]);
    if (i % 2 === 0) B.add('iron', coneGeo(0.028, 0.12, 4), [x, h + 0.04, 0]);
  }
  for (let i = 0; i < n; i++) B.add('iron', new THREE.TorusGeometry(0.16, 0.012, 4, 10), [((i + 0.5) / n) * L, 0.5, 0]);
  B.pop();
}

// каменная стенка со снежной шапкой
export function stoneWall(B, x1, z1, x2, z2, h = 1.1, th = 0.7) {
  const L = Math.hypot(x2 - x1, z2 - z1);
  const ry = Math.atan2(-(z2 - z1), x2 - x1);
  B.push([(x1 + x2) / 2, 0, (z1 + z2) / 2], ry);
  bx(B, 'stoneDark', L, h, th, 0, h / 2, 0);
  bx(B, 'trimStone', L, 0.14, th + 0.14, 0, h + 0.05, 0);
  B.add('snow', boxGeo(L, 0.28, th + 0.05), [0, h + 0.2, 0]);
  B.add('snow', cylGeo(0.2, 0.2, L, 7), [0, h + 0.3, 0], [0, 0, PI / 2]);
  B.pop();
}

// ---------- скамья ----------
export function addBench(B, x, z, yaw) {
  B.push([x, 0, z], yaw);
  for (const zz of [-0.17, 0, 0.17]) bx(B, 'wood', 1.9, 0.05, 0.15, 0, 0.47, zz);
  for (const yy of [0.66, 0.82, 0.98]) bx(B, 'wood', 1.9, 0.12, 0.035, 0, yy, -0.3);
  for (const s of [-1, 1]) {
    const xx = s * 0.88;
    bx(B, 'iron', 0.05, 0.47, 0.05, xx, 0.235, 0.24);
    bx(B, 'iron', 0.05, 0.47, 0.05, xx, 0.235, -0.24);
    bx(B, 'iron', 0.05, 0.05, 0.56, xx, 0.69, 0.0);
    bx(B, 'iron', 0.05, 0.55, 0.05, xx, 0.74, -0.3);
    B.add('iron', new THREE.TorusGeometry(0.13, 0.014, 4, 10), [xx, 0.28, 0], [0, PI / 2, 0]);
    bx(B, 'iron', 0.05, 0.04, 0.55, xx, 0.46, 0);
  }
  B.add('snow', boxGeo(1.78, 0.1, 0.5), [0, 0.55, 0.0]);
  B.add('snow', boxGeo(1.9, 0.06, 0.09), [0, 1.06, -0.3]);
  B.add('snow', new THREE.SphereGeometry(0.2, 7, 5), [-0.55, 0.58, 0.05], [0, 0, 0], [1.6, 0.4, 1.0]);
  B.pop();
}

// ---------- сугробы ----------
const driftTemplates = [];
export function driftTemplate(i) {
  if (driftTemplates[i]) return driftTemplates[i];
  const g = new THREE.SphereGeometry(1, 14, 8);
  const p = g.attributes.position;
  for (let k = 0; k < p.count; k++) {
    const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
    const n = noise2(x * 1.7 + 8 + i * 3, z * 1.7 + 9 + y, 64, 64, i * 5);
    const n2 = noise2(x * 3.9 + 8 + i, z * 3.9 + 3, 64, 64, i * 2 + 1);
    const r = 1 + (n - 0.5) * 0.5 + (n2 - 0.5) * 0.18;
    p.setXYZ(k, x * r, Math.max(y, -0.2) * r, z * r);
  }
  g.computeVertexNormals();
  driftTemplates[i] = g;
  return g;
}
export function addDrift(B, x, y, z, sx, sy, sz, rot = 0, i = 0) {
  B.add('snow', driftTemplate(i % 4), [x, y, z], [0, rot, 0], [sx, sy, sz], { keep: true, uv: [2.2, 2.2] });
}

// ---------- деревья без листвы ----------
export function makeTreeVariant(seed) {
  const R = rng(seed);
  const TB = new Builder();
  const up = new THREE.Vector3(0, 1, 0);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1);
  const dirV = new THREE.Vector3();
  const place = (key, geo, pos, dir, sc) => {
    q.setFromUnitVectors(up, dir);
    m.compose(pos, q, sc || s);
    TB.addM(key, geo, m);
  };
  function branch(start, dir, len, r, depth) {
    const end = start.clone().addScaledVector(dir, len);
    const mid = start.clone().addScaledVector(dir, len / 2);
    const seg = depth < 2 ? 6 : 4;
    place('bark', new THREE.CylinderGeometry(r * 0.72, r, len, seg, 1), mid, dir);
    if (r > 0.02 && Math.abs(dir.y) < 0.9) {
      const sp = mid.clone();
      sp.y += r * 0.8;
      place('snow', boxGeo(r * 1.9, len * 0.85, r * 1.0), sp, dir);
    }
    if (depth >= 2 && R() < 0.4) {
      const ip = start.clone().addScaledVector(dir, len * (0.3 + R() * 0.6));
      const l = 0.25 + R() * 0.9;
      const ig = new THREE.ConeGeometry(0.03 + r * 0.4, l, 4, 1, true);
      ig.rotateX(PI);
      m.compose(new THREE.Vector3(ip.x, ip.y - r - l / 2, ip.z), new THREE.Quaternion(), s);
      TB.addM('ice', ig, m);
    }
    if (depth >= 6 || r < 0.008) return;
    const kids = depth === 0 ? 3 : R() < 0.45 ? 3 : 2;
    for (let k = 0; k < kids; k++) {
      const az = R() * PI * 2;
      const spread = 0.35 + R() * 0.5;
      dirV.set(Math.sin(spread) * Math.cos(az), Math.cos(spread), Math.sin(spread) * Math.sin(az));
      const qq = new THREE.Quaternion().setFromUnitVectors(up, dir);
      dirV.applyQuaternion(qq).normalize();
      dirV.y += 0.05;
      dirV.normalize();
      branch(end, dirV.clone(), len * (0.64 + R() * 0.14), r * 0.56, depth + 1);
    }
  }
  const trunkLen = 3.6 + R() * 0.6;
  const trunkDir = new THREE.Vector3((R() - 0.5) * 0.12, 1, (R() - 0.5) * 0.12).normalize();
  branch(new THREE.Vector3(0, 0, 0), trunkDir, trunkLen, 0.24, 0);
  // боковые ветви по стволу
  for (let k = 0; k < 4; k++) {
    const h = trunkLen * (0.45 + k * 0.14);
    const az = R() * PI * 2;
    dirV.set(Math.cos(az) * 0.9, 0.5, Math.sin(az) * 0.9).normalize();
    branch(new THREE.Vector3(0, h, 0), dirV.clone(), 2.0 + R() * 1.0, 0.07, 2);
  }
  // корневой нарост
  const rg = new THREE.CylinderGeometry(0.3, 0.55, 0.5, 7);
  m.compose(new THREE.Vector3(0, 0.2, 0), new THREE.Quaternion(), s);
  TB.addM('bark', rg, m);
  return { bark: TB.take('bark'), snow: TB.take('snow'), ice: TB.take('ice') };
}
export function addTree(B, variant, x, y, z, rot, sc) {
  for (const k of ['bark', 'snow', 'ice']) if (variant[k]) B.add(k, variant[k], [x, y, z], [0, rot, 0], [sc, sc, sc], { keep: true });
}

// ---------- ель (для инстансинга) ----------
export function makeSpruceGeometry() {
  const parts = [];
  const tiers = 6;
  const col = new THREE.Color();
  for (let i = 0; i < tiers; i++) {
    const f = i / (tiers - 1);
    const r = 2.1 * (1 - f * 0.78), h = 2.5 - f * 0.5;
    const y = 1.6 + f * 6.0;
    const g = new THREE.ConeGeometry(r, h, 9, 1, true);
    g.translate(0, y + h / 2, 0);
    const pos = g.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    for (let k = 0; k < pos.count; k++) {
      const t = (pos.getY(k) - y) / h; // 0 низ, 1 верх
      const snowy = 0.55 + 0.4 * t;
      col.setRGB(0.055, 0.11, 0.13).lerp(new THREE.Color(0.78, 0.86, 0.98), snowy * (0.35 + 0.65 * Math.min(1, t * 1.2 + 0.2)));
      colors[k * 3] = col.r;
      colors[k * 3 + 1] = col.g;
      colors[k * 3 + 2] = col.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(g.toNonIndexed());
  }
  const trunk = new THREE.CylinderGeometry(0.22, 0.32, 2.2, 6).toNonIndexed();
  trunk.translate(0, 1.1, 0);
  const tc = new Float32Array(trunk.attributes.position.count * 3);
  for (let i = 0; i < tc.length; i += 3) { tc[i] = 0.12; tc[i + 1] = 0.09; tc[i + 2] = 0.08; }
  trunk.setAttribute('color', new THREE.BufferAttribute(tc, 3));
  parts.push(trunk);
  for (const p of parts) { p.deleteAttribute('uv'); }
  return mergeGeos(parts);
}
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
function mergeGeos(list) {
  const g = mergeGeometries(list, false);
  list.forEach((x) => x.dispose());
  return g;
}

// ---------- ФОНТАН ----------
export function buildFountain(B, R) {
  const stepsR = [6.3, 5.65, 5.0];
  stepsR.forEach((r, i) => {
    B.add('stoneLight', cylGeo(r, r + 0.05, 0.3, 36), [0, 0.15 + i * 0.3, 0]);
    B.add('snow', cylGeo(r - 0.05, r - 0.02, 0.07, 36), [0, 0.3 + i * 0.3 + 0.02, 0]);
  });
  // чаша
  const basin = [[0.01, 0.9], [3.4, 0.9], [3.9, 1.25], [3.98, 1.9], [3.72, 2.02], [3.46, 2.02], [3.36, 1.92], [3.3, 1.45], [0.01, 1.45]];
  B.add('stoneLight', lathe(basin, 36, 1.5));
  B.add('iceSurface', cylGeo(3.35, 3.35, 0.1, 36), [0, 1.85, 0]);
  B.add('ice', new THREE.SphereGeometry(1.4, 14, 8), [0, 1.8, 0], [0, 0, 0], [1.3, 0.34, 1.3]);
  B.add('snow', new THREE.TorusGeometry(3.74, 0.2, 7, 44), [0, 2.07, 0], [PI / 2, 0, 0], [1, 1, 0.55]);
  // сосульки на кромке
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * PI * 2 + R() * 0.05;
    const len = 0.25 + Math.pow(R(), 1.6) * 1.0;
    B.add('ice', new THREE.ConeGeometry(0.06 + R() * 0.04, len, 5, 1, true).rotateX(PI), [Math.cos(a) * 4.0, 1.95 - len / 2, Math.sin(a) * 4.0], [0, 0, 0], [1, 1, 1]);
  }
  // пьедестал и верхняя чаша
  B.add('stoneLight', cylGeo(0.7, 1.05, 1.5, 16), [0, 1.9, 0]);
  const up = [[0.01, 2.55], [1.5, 2.55], [2.0, 2.8], [2.07, 3.25], [1.85, 3.34], [1.62, 3.34], [1.55, 3.25], [1.45, 2.95], [0.01, 2.95]];
  B.add('stoneLight', lathe(up, 28, 1.2));
  B.add('iceSurface', cylGeo(1.5, 1.5, 0.1, 28), [0, 3.15, 0]);
  B.add('snow', new THREE.TorusGeometry(1.96, 0.14, 6, 32), [0, 3.38, 0], [PI / 2, 0, 0], [1, 1, 0.55]);
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * PI * 2;
    const len = 0.2 + Math.pow(R(), 1.6) * 0.8;
    B.add('ice', new THREE.ConeGeometry(0.05, len, 5, 1, true).rotateX(PI), [Math.cos(a) * 2.08, 3.15 - len / 2, Math.sin(a) * 2.08]);
  }
  B.add('stoneLight', cylGeo(0.36, 0.52, 1.35, 12), [0, 3.45, 0]);
  B.add('stoneLight', cylGeo(0.62, 0.72, 0.3, 14), [0, 4.2, 0]);
  B.add('snow', cylGeo(0.58, 0.6, 0.05, 14), [0, 4.37, 0]);
  // статуя: женская фигура в плаще с капюшоном
  const y0 = 4.37;
  const robe = [[0.01, 0], [0.55, 0], [0.6, 0.12], [0.52, 0.55], [0.4, 0.95], [0.32, 1.3], [0.27, 1.6], [0.2, 1.8], [0.01, 1.82]];
  B.add('iceSurface', lathe(robe, 18, 0.8), [0, y0, 0]);
  B.add('iceSurface', new THREE.SphereGeometry(0.3, 12, 8), [0, y0 + 1.55, 0], [0, 0, 0], [1.2, 0.5, 0.9]);
  B.add('iceSurface', new THREE.SphereGeometry(0.2, 12, 10), [0, y0 + 1.92, 0.02]);
  B.add('iceSurface', new THREE.SphereGeometry(0.27, 12, 10, 0, PI * 2, 0, PI * 0.62), [0, y0 + 1.92, -0.04], [0.25, 0, 0]);
  B.add('iceSurface', new THREE.CapsuleGeometry(0.06, 0.65, 4, 8), [0.2, y0 + 1.42, 0.38], [1.1, 0, -0.25]);
  B.add('iceSurface', new THREE.SphereGeometry(0.07, 8, 6), [0.28, y0 + 1.2, 0.78]);
  B.add('snow', new THREE.SphereGeometry(0.22, 8, 5), [-0.12, y0 + 1.7, -0.12], [0, 0, 0], [1.3, 0.35, 1]);
  B.add('snow', new THREE.SphereGeometry(0.22, 8, 5), [0.17, y0 + 1.68, 0], [0, 0, 0], [1.1, 0.35, 1]);
  icicles(B, R, -0.35, 0.35, y0 + 1.52, 0.38, 0.35, 0.12);
  // балясины вокруг
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2 + PI / 8;
    const x = Math.cos(a) * 7.3, z = Math.sin(a) * 7.3;
    B.add('stoneLight', cylGeo(0.3, 0.34, 0.22, 8), [x, 0.11, z]);
    B.add('stoneLight', cylGeo(0.17, 0.22, 1.25, 8), [x, 0.8, z]);
    B.add('stoneLight', cylGeo(0.27, 0.2, 0.2, 8), [x, 1.5, z]);
    B.add('stoneLight', boxGeo(0.46, 0.1, 0.46), [x, 1.65, z], [0, a, 0]);
    B.add('snow', new THREE.SphereGeometry(0.28, 8, 5), [x, 1.72, z], [0, 0, 0], [1, 0.4, 1]);
  }
}

// ---------- ЛОШАДКА КАРУСЕЛИ ----------
function addHorse(B, x, y, z, yaw) {
  B.push([x, y, z], yaw);
  const cap = (r, l, p, rot, sc) => B.add('horse', new THREE.CapsuleGeometry(r, l, 4, 8), p, rot, sc);
  cap(0.24, 0.72, [0, 0, 0], [PI / 2, 0, 0]);
  B.add('horse', new THREE.SphereGeometry(0.27, 10, 8), [0, 0.04, 0.5]);
  B.add('horse', new THREE.SphereGeometry(0.28, 10, 8), [0, 0, -0.42]);
  cap(0.13, 0.5, [0, 0.45, 0.78], [0.62, 0, 0]);
  cap(0.1, 0.33, [0, 0.9, 1.17], [1.95, 0, 0]);
  B.add('horse', new THREE.SphereGeometry(0.1, 8, 6), [0, 0.8, 1.42], [0, 0, 0], [0.95, 0.9, 1.1]);
  for (const s of [-1, 1]) {
    B.add('horse', coneGeo(0.045, 0.16, 4), [s * 0.07, 1.08, 1.05]);
    // передние ноги согнуты вперёд
    cap(0.07, 0.34, [s * 0.14, -0.26, 0.62], [-0.9, 0, 0]);
    cap(0.055, 0.3, [s * 0.14, -0.55, 0.9], [0.55, 0, 0]);
    B.add('gold', new THREE.CylinderGeometry(0.065, 0.07, 0.07, 6), [s * 0.14, -0.7, 0.86]);
    // задние ноги
    cap(0.09, 0.36, [s * 0.15, -0.3, -0.62], [0.75, 0, 0]);
    cap(0.06, 0.3, [s * 0.15, -0.6, -0.8], [-0.35, 0, 0]);
    B.add('gold', new THREE.CylinderGeometry(0.065, 0.07, 0.07, 6), [s * 0.15, -0.77, -0.75]);
  }
  // грива и хвост
  for (let i = 0; i < 5; i++) B.add('gold', boxGeo(0.05, 0.14, 0.12), [0, 0.35 + i * 0.12, 0.54 + i * 0.11], [0.62, 0, 0]);
  cap(0.075, 0.5, [0, -0.2, -0.82], [0.45, 0, 0]);
  B.add('gold', coneGeo(0.1, 0.5, 5), [0, -0.5, -0.95], [PI - 0.3, 0, 0]);
  // седло
  B.add('paintRed', boxGeo(0.5, 0.09, 0.48), [0, 0.27, 0.0]);
  B.add('gold', boxGeo(0.52, 0.03, 0.5), [0, 0.32, 0.0]);
  B.add('paintRed', boxGeo(0.36, 0.14, 0.1), [0, 0.36, -0.22]);
  B.add('gold', new THREE.TorusGeometry(0.1, 0.012, 4, 8), [0, 0.78, 1.28], [0.2, PI / 2, 0]);
  B.add('gold', new THREE.SphereGeometry(0.06, 6, 5), [0, 0.5, 0.74]);
  B.pop();
}

// ---------- КАРУСЕЛЬ ----------
export function buildCarousel(M, R) {
  const bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x3a3228) });
  bulbMat.userData.noShadow = true;
  const glowMat = M.glow.clone();
  glowMat.opacity = 0;
  glowMat.userData.noShadow = true;
  const innerMat = new THREE.MeshStandardMaterial({ color: 0x4a2c28, roughness: 0.6, emissive: new THREE.Color(0xff9a40), emissiveIntensity: 0 });
  const mats = { ...M, carouselBulb: bulbMat, carouselGlow: glowMat, carouselInner: innerMat };

  // статическая часть
  const S = new Builder();
  S.add('stoneLight', cylGeo(5.35, 5.45, 0.22, 36), [0, 0.11, 0]);
  S.add('stoneDark', cylGeo(5.0, 5.2, 0.34, 36), [0, 0.39, 0]);
  S.add('snow', cylGeo(5.1, 5.3, 0.1, 36), [0, 0.27, 0]);
  const stat = S.build(mats);
  stat.name = 'carouselStatic';

  // вращающаяся часть
  const B = new Builder();
  B.add('woodDark', cylGeo(4.8, 4.8, 0.22, 36), [0, 0.6, 0]);
  B.add('paintRed', cylGeo(4.4, 4.4, 0.04, 36), [0, 0.73, 0]);
  B.add('paintBlue', cylGeo(3.2, 3.2, 0.045, 36), [0, 0.74, 0]);
  B.add('gold', new THREE.TorusGeometry(4.8, 0.07, 5, 48), [0, 0.7, 0], [PI / 2, 0, 0]);
  B.add('gold', new THREE.TorusGeometry(3.2, 0.04, 5, 40), [0, 0.76, 0], [PI / 2, 0, 0]);
  // центральная колонна
  B.add('paintBlue', cylGeo(1.15, 1.2, 3.4, 16), [0, 2.3, 0]);
  B.add('carouselInner', cylGeo(1.1, 1.1, 3.3, 16), [0, 2.3, 0]);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2;
    B.add('mirror', boxGeo(0.62, 2.2, 0.05), [Math.cos(a) * 1.16, 2.2, Math.sin(a) * 1.16], [0, -a + PI / 2, 0]);
    B.add('gold', boxGeo(0.08, 2.5, 0.08), [Math.cos(a + 0.26) * 1.19, 2.2, Math.sin(a + 0.26) * 1.19], [0, -a, 0]);
  }
  B.add('gold', new THREE.TorusGeometry(1.2, 0.07, 5, 24), [0, 1.0, 0], [PI / 2, 0, 0]);
  B.add('gold', new THREE.TorusGeometry(1.2, 0.07, 5, 24), [0, 3.5, 0], [PI / 2, 0, 0]);
  // лошадки и шесты
  const rings = [{ r: 3.85, n: 10, ph: 0 }, { r: 2.55, n: 6, ph: 0.5 }];
  rings.forEach((ring, ri) => {
    for (let i = 0; i < ring.n; i++) {
      const a = ((i + ring.ph) / ring.n) * PI * 2;
      const x = Math.cos(a) * ring.r, z = Math.sin(a) * ring.r;
      B.add('gold', cylGeo(0.035, 0.035, 3.4, 6), [x, 2.45, z]);
      B.add('gold', new THREE.SphereGeometry(0.07, 6, 5), [x, 4.1, z]);
      const hy = 1.75 + (i % 2 ? 0.55 : 0.0) + ri * 0.15;
      addHorse(B, x, hy, z, -a);
    }
  });
  // карниз
  B.add('paintRed', cylGeo(4.95, 4.95, 0.55, 40), [0, 4.3, 0]);
  B.add('gold', cylGeo(5.0, 5.0, 0.09, 40), [0, 4.62, 0]);
  B.add('gold', cylGeo(5.0, 5.0, 0.09, 40), [0, 3.98, 0]);
  for (let i = 0; i < 20; i++) {
    const a = ((i + 0.5) / 20) * PI * 2;
    B.add('gold', boxGeo(0.7, 0.32, 0.05), [Math.cos(a) * 4.97, 4.3, Math.sin(a) * 4.97], [0, -a + PI / 2, 0]);
    B.add('gold', new THREE.SphereGeometry(0.09, 6, 5), [Math.cos(a) * 5.0, 4.3, Math.sin(a) * 5.0], [0, 0, 0], [1, 1, 0.5]);
  }
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * PI * 2;
    B.add(i % 2 ? 'paintBlue' : 'gold', coneGeo(0.3, 0.48, 5).rotateX(PI), [Math.cos(a) * 4.82, 3.7, Math.sin(a) * 4.82]);
    B.add('carouselBulb', new THREE.SphereGeometry(0.085, 6, 5), [Math.cos(a) * 5.03, 4.0, Math.sin(a) * 5.03]);
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * PI * 2;
    B.add('carouselBulb', new THREE.SphereGeometry(0.08, 6, 5), [Math.cos(a) * 3.3, 3.95, Math.sin(a) * 3.3]);
  }
  // ледяные сосульки на карнизе
  for (let i = 0; i < 70; i++) {
    const a = (i / 70) * PI * 2 + R() * 0.03;
    const len = 0.3 + Math.pow(R(), 1.5) * 1.1;
    B.add('ice', new THREE.ConeGeometry(0.05 + R() * 0.03, len, 5, 1, true).rotateX(PI), [Math.cos(a) * 5.0, 3.95 - len / 2 + 0.1, Math.sin(a) * 5.0]);
  }
  // крыша
  B.add('canopy', new THREE.ConeGeometry(5.25, 2.7, 24, 1, true), [0, 4.9 + 1.35, 0]);
  B.add('snow', coneGeo(4.55, 2.35, 24), [0, 4.9 + 0.35 + 1.175 + 0.05, 0]);
  B.add('gold', new THREE.TorusGeometry(5.25, 0.08, 5, 48), [0, 4.92, 0], [PI / 2, 0, 0]);
  B.add('gold', cylGeo(0.06, 0.1, 0.9, 6), [0, 7.9, 0]);
  B.add('gold', new THREE.SphereGeometry(0.2, 8, 6), [0, 8.4, 0]);
  B.add('snow', new THREE.SphereGeometry(0.16, 6, 5), [0, 8.62, 0], [0, 0, 0], [1, 0.5, 1]);
  // свечение
  const rotor = B.build(mats);
  rotor.name = 'carouselRotor';
  const G = new Builder();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * PI * 2;
    G.add('carouselGlow', new THREE.PlaneGeometry(2.6, 2.6), [Math.cos(a) * 5.4, 4.0, Math.sin(a) * 5.4], [0, -a + PI / 2, 0]);
  }
  G.add('carouselGlow', new THREE.PlaneGeometry(9, 9), [0, 0.95, 0], [-PI / 2, 0, 0]);
  const glows = G.build(mats);
  glows.name = 'carouselGlows';
  glows.traverse((o) => { o.renderOrder = 5; });
  const group = new THREE.Group();
  group.add(stat);
  const rot = new THREE.Group();
  rot.add(rotor);
  group.add(rot);
  group.add(glows);
  return { group, rotor: rot, bulbMat, glowMat, innerMat };
}
