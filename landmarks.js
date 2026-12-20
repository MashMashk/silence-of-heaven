// Ориентиры: готический храм, ратуша с часовой башней, городские ворота, особняк, кованые ворота.
import * as THREE from 'three';
import { boxGeo, cylGeo, coneGeo, pane, traceOpening, extrude } from './builder.js';
import { box, addWindow, addDoor, facadePanel, gableRoof, buildTower, buildHouse, icicles, addBalcony } from './architecture.js';
import { addLanternHead } from './props.js';

const PI = Math.PI;

// ---------- ГОТИЧЕСКАЯ ЦЕРКОВЬ ----------
// локальная рамка: фасад смотрит в +Z, центр (0,0,0), ширина 17.5, глубина 30
export function buildChurch(B, R) {
  const wall = 'stoneDark';
  const t = 0.5;
  const W = 17.5, D = 30, zFront = D / 2;
  // ---- колокольня
  const tw = 8.4, tz = zFront - tw / 2;
  B.push([0, 0, tz]);
  const portal = { type: 'pointed', x: 0, y: 1.0, w: 3.0, h: 5.4 };
  const rose = { type: 'circle', x: 0, y: 9.0, w: 2.6, h: 2.6 };
  buildTower(B, R, {
    w: tw, h: 24, wall,
    levels: [
      { y0: 14.2, h: 3.6, w: 1.0, type: 'pointed', count: 2, gap: 2.6, glass: 'glassStained' },
      { y0: 19, h: 4.4, w: 1.9, type: 'pointed', count: 2, gap: 3.0, glass: 'glassDark' },
    ],
    bands: [12.8, 18.2], roofH: 17, spire: true, cross: true, buttressH: 14,
    frontOpenings: [portal, rose],
  });
  addDoor(B, R, { zf: tw / 2, t }, { x: 0, w: 3.0, h: 5.4, type: 'pointed', pl: 1.0, light: false, wood: 'woodDark' });
  // архивольты портала
  for (const g of [0.55, 0.95]) {
    const outer = new THREE.Shape();
    traceOpening(outer, 'pointed', 0, 0, 3.0 + 0.7 + g * 2 - 0.0, 5.4 + 0.35 + g);
    const hole = new THREE.Path();
    traceOpening(hole, 'pointed', 0, 0, 3.0 + 0.7 + (g - 0.3) * 2, 5.4 + 0.35 + g - 0.3);
    outer.holes.push(hole);
    B.add('trimStone', extrude(outer, 0.14 + g * 0.08, 8), [0, 1.0, tw / 2 - 0.02]);
  }
  addWindow(B, R, { zf: tw / 2, t, trim: 'trimStone' }, { type: 'circle', x: 0, y: 9.0, w: 2.6, h: 2.6, glass: 'glassStained', sill: false, hood: 'none', casing: 0.28 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI;
    B.add('trimStone', boxGeo(2.6, 0.07, 0.07), [0, 10.3, tw / 2 - 0.2], [0, 0, a]);
  }
  B.pop();

  // ---- неф
  const nw = 12.5, nz0 = 6.8, nz1 = -15;
  const nlen = nz0 - nz1, nzc = (nz0 + nz1) / 2;
  const NH = 12.5, AH = 6.5;
  box(B, wall, nw - 2 * t - 0.02, NH, nlen - 0.5, 0, NH / 2, nzc);
  // боковые фасады нефа (клерестори) и приделов
  const sideWindows = (len, zc, s, x, H, wins) => {
    B.push([x, 0, zc], s * PI / 2);
    const ops = wins.map((wd) => ({ ...wd, x: -s * (wd.z - zc) }));
    facadePanel(B, { w: len, H, t, wall, zf: 0, kind: 'flat', openings: ops });
    for (const o of ops) addWindow(B, R, { zf: 0, t, trim: 'trimStone' }, { ...o, glass: R() < 0.8 ? 'glassStained' : 'glassDark', sill: true, hood: 'none', casing: 0.15 });
    B.pop();
  };
  const naveWins = [];
  for (let z = 4; z > -14; z -= 4.3) naveWins.push({ type: 'pointed', y: 7.9, w: 1.3, h: 4.2, z });
  const aisleWins = [];
  for (let z = 12; z > -12; z -= 4.3) aisleWins.push({ type: 'pointed', y: 2.0, w: 1.1, h: 3.5, z });
  for (const s of [-1, 1]) {
    sideWindows(nlen - 0.5, nzc, s, s * (nw / 2), NH, naveWins);
    // приделы
    box(B, wall, 2.0, AH, 27.5, s * 7.25, AH / 2, 0.75);
    sideWindows(28, 1, s, s * 8.75, AH, aisleWins);
    // торцы приделов
    B.push([s * 6.475, 0, 0]);
    facadePanel(B, { w: 4.55, H: AH, t, wall, zf: zFront, kind: 'flat', openings: [{ type: 'pointed', x: 0, y: 1.6, w: 1.0, h: 3.4 }] });
    addWindow(B, R, { zf: zFront, t, trim: 'trimStone' }, { type: 'pointed', x: 0, y: 1.6, w: 1.0, h: 3.4, glass: 'glassStained', hood: 'none', casing: 0.14 });
    B.pop();
    box(B, 'stoneDark', 4.6, 0.9, 0.5, s * 6.5, 0.45, zFront - 0.1);
    // кровля придела (односкатная)
    const ang = Math.atan2(1.3, 2.65);
    const cx = s * 7.55;
    B.add('roofSlate', boxGeo(3.1, 0.2, 28), [cx, 6.95, 1], [0, 0, -s * ang]);
    B.add('snow', boxGeo(2.9, 0.34, 27.4), [cx, 7.2, 1], [0, 0, -s * ang]);
    icicles(B, R, -13, 14, 6.3, s * 9.0, 1.0);
    // контрфорсы и аркбутаны
    for (let z = 12; z > -13; z -= 4.3) {
      const zz = z - 2.15;
      if (zz < -13.5) continue;
      box(B, wall, 0.8, 7.4, 1.0, s * 9.1, 3.7, zz);
      B.add('stoneDark', coneGeo(0.62, 1.2, 4), [s * 9.1, 8.0, zz], [0, PI / 4, 0]);
      B.add('snow', coneGeo(0.55, 0.8, 4), [s * 9.1, 8.0, zz], [0, PI / 4, 0]);
      if (zz < 5) {
        const dx = 9.0 - 6.5, dy = 11.0 - 7.4;
        const L = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
        B.add('stoneDark', boxGeo(L, 0.5, 0.55), [s * 7.75, 9.2, zz], [0, 0, s > 0 ? PI - a : a]);
        B.add('snow', boxGeo(L, 0.14, 0.4), [s * 7.75, 9.55, zz], [0, 0, s > 0 ? PI - a : a]);
      }
    }
  }
  // кровля нефа
  B.push([0, 0, 0], PI / 2);
  gableRoof(B, R, { span: nw, y: NH, pitch: 0.92, xa: -nz0, xb: -nz1, ov: 0.6, ovx0: 0.2, ovx1: 0.6, fill: [-nz0 + 0.5, -nz1], wall });
  B.pop();
  // апсида
  B.add(wall, cylGeo(5.4, 5.5, 11, 14), [0, 5.5, nz1 - 0.5]);
  B.add('roofSlate', coneGeo(6.1, 6.5, 14), [0, 11 + 3.25, nz1 - 0.5]);
  B.add('snow', coneGeo(5.7, 6.0, 14), [0, 11.5 + 3.1, nz1 - 0.5]);
  for (const a of [-0.55, 0, 0.55]) {
    const ang = PI + a;
    const x = Math.cos(ang - PI / 2) * 5.45, z = nz1 - 0.5 - Math.sin(ang - PI / 2) * 5.45;
    void x; void z;
    const sh = new THREE.Shape();
    traceOpening(sh, 'pointed', 0, 0, 1.2, 4.2);
    const px = Math.sin(a) * 5.55, pz = nz1 - 0.5 - Math.cos(a) * 5.55;
    B.add('glassStained', pane(sh), [px, 4.0, pz], [0, PI + a, 0]);
  }
  // тёплый свет витражей (гало)
  for (const s of [-1, 1])
    for (const wd of aisleWins) B.add('glow', new THREE.PlaneGeometry(2.8, 5), [s * 9.45, 3.8, wd.z], [0, s * PI / 2, 0]);
  return { doorZ: zFront, doorX: 0, towerZ: tz };
}

// ---------- РАТУША с ЧАСОВОЙ БАШНЕЙ ----------
export function buildClockHall(B, R) {
  const w = 26, d = 14, floors = 3;
  const info = buildHouse(B, R, { w, d, floors, fh: 3.9, style: 'baroque', wall: 'plasterGray', cols: 5, doorCol: 2, lit: 0.55, roof: 'gable', maxRise: 3.6, chimneys: 2, sides: [-1, 1], columns: true, doorWood: 'woodDark' });
  const H = info.H;
  const tw = 8, th = 17;
  const tzc = d / 2 - 4 + 0.6;
  B.push([0, H - 0.3, tzc]);
  buildTower(B, R, {
    w: tw, h: th, wall: 'plasterGray', plinth: false, buttress: false,
    levels: [{ y0: 11.8, h: 3.4, w: 1.5, type: 'pointed', count: 2, gap: 2.6, glass: 'glassDark' }],
    bands: [1.6, 10.8], roofH: 13, roofKey: 'roofCopper', cross: false, lucarnes: true,
  });
  for (let s = 0; s < 4; s++) {
    B.push([0, 0, 0], (s * PI) / 2);
    B.add('clock', new THREE.CircleGeometry(1.85, 28), [0, 6.2, tw / 2 + 0.07]);
    B.add('gold', new THREE.TorusGeometry(1.9, 0.12, 6, 28), [0, 6.2, tw / 2 + 0.06]);
    B.add('glow', new THREE.PlaneGeometry(6.5, 6.5), [0, 6.2, tw / 2 + 0.5]);
    B.pop();
  }
  B.pop();
  return info;
}

// ---------- ГОРОДСКИЕ ВОРОТА ----------
export function buildTownGate(B, R) {
  const w = 40, d = 6, H = 9, t = 0.7;
  box(B, 'stoneDark', w - 2, H, d - t, 0, H / 2, -t / 2);
  facadePanel(B, { w, H, t, wall: 'stoneDark', zf: d / 2, kind: 'flat', openings: [{ type: 'round', x: 0, y: 0.35, w: 6.0, h: 6.6 }] });
  box(B, 'stoneDark', 6.8, 0.35, 0.8, 0, 0.17, d / 2 - 0.2);
  addDoor(B, R, { zf: d / 2, t }, { x: 0, w: 6.0, h: 6.6, type: 'round', pl: 0.35, light: false, wood: 'woodDark' });
  for (let x = -w / 2 + 0.6; x < w / 2; x += 1.7) {
    box(B, 'stoneDark', 1.0, 1.1, 0.8, x, H + 0.55, d / 2 - 0.4);
    box(B, 'snow', 1.0, 0.25, 0.8, x, H + 1.2, d / 2 - 0.4);
  }
  box(B, 'trimStone', w + 0.3, 0.3, 1.0, 0, H, d / 2 - 0.2);
  icicles(B, R, -w / 2 + 0.5, w / 2 - 0.5, H - 0.1, d / 2 + 0.4, 0.8);
  for (const s of [-1, 1]) {
    const x = s * 8.2;
    B.add('stoneDark', cylGeo(3.3, 3.5, 14, 14), [x, 7, d / 2 - 2.2]);
    B.add('roofDark', coneGeo(4.0, 8, 14), [x, 14 + 4, d / 2 - 2.2]);
    B.add('snow', coneGeo(3.7, 7.4, 14), [x, 14.6 + 3.7, d / 2 - 2.2]);
    box(B, 'trimStone', 0.9, 2.8, 0.4, x, 9.5, d / 2 - 2.2 + 3.3 - 0.1);
    const sh = new THREE.Shape();
    traceOpening(sh, 'pointed', 0, 0, 0.8, 2.4);
    B.add(R() < 0.6 ? 'glassAmber' : 'glassPale', pane(sh), [x, 8.3, d / 2 - 2.2 + 3.3 + 0.23]);
    B.add('glow', new THREE.PlaneGeometry(3, 4), [x, 9.5, d / 2 + 1.5]);
    B.add('iron', cylGeo(0.05, 0.05, 1.5, 4), [x, 22.6, d / 2 - 2.2]);
    B.add('gold', new THREE.SphereGeometry(0.18, 8, 6), [x, 23.4, d / 2 - 2.2]);
  }
}

// ---------- КОВАНЫЕ ВОРОТА (локальная рамка: проход вдоль X, фронт +Z) ----------
export function buildIronGate(B, R, width = 11.4) {
  const half = width / 2;
  const h = 3.5;
  // каменные столбы с фонарями
  for (const s of [-1, 1]) {
    const x = s * (half + 0.65);
    B.add('stoneDark', boxGeo(1.4, 0.8, 1.4), [x, 0.4, 0]);
    B.add('stoneDark', boxGeo(1.1, 3.6, 1.1), [x, 2.6, 0]);
    for (const f of [-1, 1]) {
      B.add('trimStone', boxGeo(0.6, 2.4, 0.05), [x, 2.6, f * 0.57]);
      B.add('trimStone', boxGeo(0.05, 2.4, 0.6), [x + f * 0.57, 2.6, 0]);
    }
    B.add('trimStone', boxGeo(1.5, 0.28, 1.5), [x, 4.5, 0]);
    B.add('trimStone', boxGeo(1.3, 0.2, 1.3), [x, 4.7, 0]);
    B.add('snow', new THREE.SphereGeometry(0.8, 10, 6), [x, 4.8, 0], [0, 0, 0], [1, 0.32, 1]);
    addLanternHead(B, x, 4.95, 0, 1.15);
    B.add('glow', new THREE.PlaneGeometry(3.2, 3.2), [x, 5.4, 0.9]);
  }
  // створки
  for (const s of [-1, 1]) {
    B.push([s * 0.0, 0, 0]);
    const x0 = 0.05, x1 = half - 0.1;
    const L = x1 - x0;
    for (const yy of [0.35, 1.9, 3.2]) B.add('iron', boxGeo(L, 0.07, 0.07), [s * (x0 + L / 2), yy, 0]);
    B.add('iron', boxGeo(0.1, h, 0.1), [s * x0, h / 2 + 0.1, 0]);
    B.add('iron', boxGeo(0.1, h, 0.1), [s * x1, h / 2 + 0.1, 0]);
    for (let x = x0 + 0.1; x < x1 - 0.05; x += 0.14) {
      B.add('iron', boxGeo(0.03, h - 0.2, 0.03), [s * x, h / 2 + 0.05, 0]);
      B.add('iron', coneGeo(0.04, 0.2, 4), [s * x, h + 0.02, 0]);
    }
    for (let x = x0 + 0.4; x < x1 - 0.3; x += 0.62) {
      B.add('iron', new THREE.TorusGeometry(0.26, 0.022, 5, 14), [s * x, 0.85, 0.0]);
      B.add('iron', new THREE.TorusGeometry(0.13, 0.02, 5, 10), [s * (x + 0.31), 0.85, 0.0]);
    }
    B.add('iron', new THREE.TorusGeometry(0.42, 0.025, 5, 16, PI), [s * (x0 + 0.5), 3.25, 0], [0, 0, 0]);
    B.add('snow', boxGeo(L, 0.07, 0.12), [s * (x0 + L / 2), 3.27, 0]);
    B.pop();
  }
  // центральный герб
  B.add('iron', new THREE.TorusGeometry(0.5, 0.04, 6, 20), [0, 2.9, 0]);
  B.add('gold', new THREE.SphereGeometry(0.14, 8, 6), [0, 2.9, 0]);
  B.add('iron', new THREE.TorusGeometry(0.32, 0.03, 5, 14), [0, 3.75, 0]);
  // боковые арочные панели
  for (const s of [-1, 1]) {
    const x = s * (half + 1.9);
    void x;
  }
}

// ---------- ОСОБНЯК (аристократический, розово-мавровый) ----------
export function buildMansion(B, R) {
  const w = 58, d = 18, floors = 3, fh = 4.8, pl = 1.5;
  const info = buildHouse(B, R, { w, d, floors, fh, pl, style: 'baroque', wall: 'plasterRose', cols: 13, door: false, lit: 0.5, roof: 'gable', maxRise: 4.0, chimneys: 2, sides: [-1, 1], roofKey: 'roofDark' });
  // выступающий ризалит с колоннами
  const rw = 16, rd = 4;
  B.push([0, 0, d / 2 + rd / 2 - 0.3]);
  const ri = buildHouse(B, R, { w: rw, d: rd, floors, fh, pl, style: 'baroque', wall: 'plasterRose', cols: 3, doorCol: 1, lit: 0.6, noRoof: true, columns: true, balcony: true, door: true, doorWood: 'woodDark', roofKey: 'roofDark' });
  void ri;
  const H = pl + floors * fh;
  const zf = rd / 2;
  for (const x of [-7.4, -2.6, 2.6, 7.4]) {
    B.add('trim', cylGeo(0.48, 0.55, H - pl - 0.9, 14), [x, pl + (H - pl - 0.9) / 2 + 0.2, zf + 0.7]);
    box(B, 'trim', 1.4, 0.3, 1.4, x, pl + 0.15, zf + 0.7);
    box(B, 'trim', 1.4, 0.5, 1.4, x, H - 0.4, zf + 0.7);
    B.add('gold', new THREE.SphereGeometry(0.4, 8, 6), [x, H - 0.55, zf + 0.7], [0, 0, 0], [1.2, 0.5, 1.2]);
  }
  box(B, 'trim', rw + 1.2, 0.8, 2.0, 0, H + 0.1, zf + 0.3);
  // фронтон
  const tri = new THREE.Shape();
  tri.moveTo(-rw / 2 - 0.8, 0); tri.lineTo(rw / 2 + 0.8, 0); tri.lineTo(0, 3.4); tri.lineTo(-rw / 2 - 0.8, 0);
  B.add('trim', extrude(tri, 1.6), [0, H + 0.5, zf - 0.8]);
  const tri2 = new THREE.Shape();
  tri2.moveTo(-rw / 2 + 0.6, 0.3); tri2.lineTo(rw / 2 - 0.6, 0.3); tri2.lineTo(0, 2.6); tri2.lineTo(-rw / 2 + 0.6, 0.3);
  B.add('plasterRose', extrude(tri2, 0.3), [0, H + 0.5, zf + 0.78]);
  B.add('gold', new THREE.SphereGeometry(0.6, 10, 8), [0, H + 2.3, zf + 1.1], [0, 0, 0], [1, 1, 0.3]);
  const pang = Math.atan2(3.4, rw / 2 + 0.8);
  B.add('snow', boxGeo(9.0, 0.2, 1.5), [4.4, H + 2.3, zf], [0, 0, -pang]);
  B.add('snow', boxGeo(9.0, 0.2, 1.5), [-4.4, H + 2.3, zf], [0, 0, pang]);
  // широкая лестница к особняку
  for (let i = 0; i < 4; i++) {
    box(B, 'stoneLight', 11 - i * 0.2, 0.3, 1.2, 0, i * 0.3 + 0.15, zf + 1.9 + (3 - i) * 0.9);
    box(B, 'snow', 10.8 - i * 0.2, 0.08, 1.15, 0, i * 0.3 + 0.32, zf + 1.9 + (3 - i) * 0.9);
  }
  B.pop();
  // балкон на втором этаже боковых крыльев
  for (const s of [-1, 1]) addBalcony(B, s * 21, pl + fh + 0.15, 7, d / 2 + 0.1, 1.0);
  return info;
}
