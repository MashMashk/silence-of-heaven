// Архитектурные компоненты: окна, двери, балконы, крыши, дома. Всё сливается через Builder.
import * as THREE from 'three';
import { boxGeo, cylGeo, coneGeo, extrude, pane, traceOpening, icicleGeo } from './builder.js';

const PI = Math.PI;

export const box = (B, key, w, h, d, x, y, z, ry = 0) => B.add(key, boxGeo(w, h, d), [x, y, z], [0, ry, 0]);

export function litKey(R) {
  const r = R();
  return r < 0.45 ? 'glassAmber' : r < 0.78 ? 'glassPale' : 'glassWarm';
}

export function icicles(B, R, x0, x1, y, z, maxLen = 0.9, density = 0.34) {
  for (let x = x0 + 0.1; x < x1; x += density * (0.6 + R() * 0.9)) {
    const len = 0.12 + Math.pow(R(), 2.2) * maxLen;
    B.add('ice', icicleGeo(), [x, y, z + (R() - 0.5) * 0.12], [0, 0, 0], [0.6 + R() * 1.0, len, 0.6 + R() * 1.0], { keep: true });
  }
}

// ---------- окно ----------
export function addWindow(B, R, ctx, op) {
  const { x, y, w, h, type = 'rect' } = op;
  const { zf, t } = ctx;
  const trimKey = ctx.trim || 'trim';
  const sh = new THREE.Shape();
  traceOpening(sh, type, 0, 0, w, h);
  const key = op.glass || (op.lit ? litKey(R) : 'glassDark');
  const zp = zf - t * 0.72;
  B.add(key, pane(sh), [x, y, zp]);
  // переплёт
  const sw = type === 'round' || type === 'pointed' ? h - w / 2 : h;
  box(B, trimKey, 0.07, sw, 0.07, x, y + sw / 2, zp + 0.04);
  box(B, trimKey, w, 0.06, 0.07, x, y + h * 0.4, zp + 0.04);
  if (h > 1.8) box(B, trimKey, w, 0.06, 0.07, x, y + h * 0.72, zp + 0.04);
  // наличник
  const outer = new THREE.Shape();
  const g = op.casing ?? 0.17;
  traceOpening(outer, type, 0, -0.08, w + g * 2, h + 0.08 + g);
  const hole = new THREE.Path();
  traceOpening(hole, type, 0, 0, w, h);
  outer.holes.push(hole);
  B.add(trimKey, extrude(outer, 0.12, 8), [x, y, zf - 0.02]);
  // подоконник
  if (op.sill !== false) {
    box(B, trimKey, w + 0.42, 0.13, 0.34, x, y - 0.12, zf + 0.12);
    box(B, 'snow', w + 0.3, 0.1, 0.28, x, y - 0.01, zf + 0.12);
  }
  // сандрик
  const topY = y + h + g;
  if (op.hood === 'tri') {
    const s = new THREE.Shape();
    s.moveTo(-w / 2 - 0.3, 0); s.lineTo(w / 2 + 0.3, 0); s.lineTo(0, 0.5); s.lineTo(-w / 2 - 0.3, 0);
    B.add(trimKey, extrude(s, 0.24), [x, topY + 0.1, zf - 0.02]);
    box(B, trimKey, w + 0.62, 0.12, 0.3, x, topY + 0.04, zf + 0.1);
    box(B, 'snow', w * 0.5, 0.06, 0.2, x - w * 0.18, topY + 0.38, zf + 0.12);
    B.add('snow', boxGeo(w * 0.5, 0.06, 0.2), [x + w * 0.18, topY + 0.38, zf + 0.12], [0, 0, 0.0]);
  } else if (op.hood === 'cornice') {
    box(B, trimKey, w + 0.7, 0.16, 0.36, x, topY + 0.05, zf + 0.14);
    box(B, trimKey, w + 0.5, 0.1, 0.3, x, topY + 0.18, zf + 0.12);
    box(B, 'snow', w + 0.45, 0.09, 0.28, x, topY + 0.27, zf + 0.12);
  } else if (type === 'round') {
    box(B, trimKey, 0.28, 0.4, 0.3, x, topY + 0.04, zf + 0.1);
  }
  if (key !== 'glassDark' && op.glow !== false) {
    B.add('glow', new THREE.PlaneGeometry(w * 2.3, h * 1.7), [x, y + h / 2, zf + 0.45]);
  }
}

// ---------- дверь ----------
export function addDoor(B, R, ctx, op) {
  const { x, w, h, type = 'round', pl } = op;
  const { zf, t } = ctx;
  const trimKey = 'trimStone';
  const zl = zf - t + 0.12;
  // полотно
  const sh = new THREE.Shape();
  traceOpening(sh, type, 0, 0, w, h);
  B.add(op.wood || 'wood', extrude(sh, 0.12, 8), [x, pl, zl]);
  // доски/железо
  for (let i = -1; i <= 1; i += 2) box(B, 'woodDark', 0.05, h * 0.78, 0.05, x + i * w * 0.22, pl + h * 0.4, zl + 0.14);
  box(B, 'iron', w * 0.92, 0.09, 0.05, x, pl + h * 0.22, zl + 0.15);
  box(B, 'iron', w * 0.92, 0.09, 0.05, x, pl + h * 0.58, zl + 0.15);
  box(B, 'woodDark', 0.06, h * 0.84, 0.06, x, pl + h * 0.42, zl + 0.15);
  B.add('iron', new THREE.TorusGeometry(0.09, 0.016, 5, 10), [x - 0.2, pl + h * 0.42, zl + 0.2]);
  B.add('iron', new THREE.TorusGeometry(0.09, 0.016, 5, 10), [x + 0.2, pl + h * 0.42, zl + 0.2]);
  if (op.light !== false) {
    const wsh = new THREE.Shape();
    traceOpening(wsh, 'round', 0, 0, w * 0.5, h * 0.2);
    B.add('glassAmber', pane(wsh), [x, pl + h * 0.66, zl + 0.14]);
    box(B, 'woodDark', w * 0.5 + 0.08, 0.05, 0.05, x, pl + h * 0.66 - 0.02, zl + 0.16);
    B.add('glow', new THREE.PlaneGeometry(w * 1.5, h * 0.5), [x, pl + h * 0.7, zf + 0.5]);
  }
  // портал
  const outer = new THREE.Shape();
  traceOpening(outer, type, 0, -0.0, w + 0.7, h + 0.35);
  const hole = new THREE.Path();
  traceOpening(hole, type, 0, 0, w, h);
  outer.holes.push(hole);
  B.add(trimKey, extrude(outer, 0.26, 8), [x, pl, zf - 0.04]);
  if (op.columns) {
    for (const s of [-1, 1]) {
      B.add(trimKey, cylGeo(0.17, 0.2, h * 0.72, 10), [x + s * (w / 2 + 0.5), pl + h * 0.36, zf + 0.3]);
      box(B, trimKey, 0.5, 0.18, 0.5, x + s * (w / 2 + 0.5), pl + h * 0.72 + 0.08, zf + 0.3);
      box(B, trimKey, 0.46, 0.16, 0.46, x + s * (w / 2 + 0.5), pl + 0.08, zf + 0.3);
    }
    box(B, trimKey, w + 1.8, 0.22, 0.7, x, pl + h * 0.72 + 0.28, zf + 0.3);
    box(B, 'snow', w + 1.7, 0.1, 0.65, x, pl + h * 0.72 + 0.44, zf + 0.3);
  } else {
    box(B, 'snow', w + 0.5, 0.08, 0.28, x, pl + h + 0.3 - (type === 'pointed' ? 0 : 0.0), zf + 0.1);
  }
  // ступени
  box(B, 'stoneLight', w + 1.6, pl * 0.5, 0.55, x, pl * 0.25, zf + 0.45);
  box(B, 'snow', w + 1.5, 0.1, 0.5, x, pl * 0.5 + 0.04, zf + 0.45);
  box(B, 'stoneLight', w + 1.0, pl, 0.4, x, pl / 2, zf + 0.25);
  box(B, 'snow', w + 0.9, 0.1, 0.35, x, pl + 0.03, zf + 0.25);
  // фонарь над дверью
  if (op.lamp) {
    B.add('iron', new THREE.CylinderGeometry(0.03, 0.03, 0.5, 5), [x + w / 2 + 0.2, pl + h + 0.1, zf + 0.5], [PI / 2, 0, 0]);
    B.add('lampGlass', new THREE.CylinderGeometry(0.09, 0.07, 0.24, 6), [x + w / 2 + 0.2, pl + h - 0.12, zf + 0.7]);
    B.add('glow', new THREE.PlaneGeometry(1.6, 1.6), [x + w / 2 + 0.2, pl + h - 0.1, zf + 0.9]);
  }
}

// ---------- балкон ----------
export function addBalcony(B, x, y, w, zf, depth = 0.95) {
  box(B, 'trimStone', w, 0.17, depth, x, y - 0.085, zf + depth / 2);
  box(B, 'snow', w - 0.1, 0.1, depth - 0.1, x, y + 0.03, zf + depth / 2);
  for (const s of [-1, 1]) box(B, 'trimStone', 0.3, 0.45, 0.5, x + s * (w / 2 - 0.4), y - 0.4, zf + 0.25);
  const rh = 0.95;
  box(B, 'iron', w, 0.07, 0.07, x, y + rh, zf + depth - 0.04);
  box(B, 'iron', w, 0.05, 0.05, x, y + 0.1, zf + depth - 0.04);
  box(B, 'snow', w - 0.05, 0.07, 0.1, x, y + rh + 0.06, zf + depth - 0.04);
  for (const s of [-1, 1]) {
    box(B, 'iron', 0.07, 0.07, depth, x + s * (w / 2 - 0.04), y + rh, zf + depth / 2);
    box(B, 'iron', 0.06, rh, 0.06, x + s * (w / 2 - 0.04), y + rh / 2, zf + depth - 0.04);
    for (let z = 0.2; z < depth - 0.1; z += 0.17) box(B, 'iron', 0.025, rh - 0.1, 0.025, x + s * (w / 2 - 0.04), y + rh / 2 + 0.03, zf + z);
  }
  for (let bx = -w / 2 + 0.12; bx < w / 2 - 0.05; bx += 0.14) {
    box(B, 'iron', 0.025, rh - 0.1, 0.025, x + bx, y + rh / 2 + 0.03, zf + depth - 0.04);
  }
  // завиток
  B.add('iron', new THREE.TorusGeometry(0.2, 0.014, 4, 10), [x, y + 0.5, zf + depth - 0.04]);
}

// ---------- контур фасада ----------
function outlineShape(shape, w, H, kind, gH) {
  const hw = w / 2;
  const treads = [];
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, H);
  if (!kind || kind === 'flat') {
    shape.lineTo(-hw, H);
  } else if (kind === 'pediment') {
    shape.lineTo(0, H + gH);
    shape.lineTo(-hw, H);
  } else if (kind === 'stepped') {
    const n = 4, sh = gH / (n + 0.6), sw = (hw * 0.86) / n;
    const pts = [];
    let cx = hw, cy = H;
    for (let i = 0; i < n; i++) {
      cy += sh;
      pts.push([cx, cy]);
      treads.push({ x0: cx - sw, x1: cx + (i === 0 ? 0 : 0.0), y: cy });
      cx -= sw;
      pts.push([cx, cy]);
    }
    cy += sh * 0.6;
    pts.push([cx, cy]);
    for (const p of pts) shape.lineTo(p[0], p[1]);
    for (let i = pts.length - 1; i >= 0; i--) shape.lineTo(-pts[i][0], pts[i][1]);
    shape.lineTo(-hw, H);
    treads.push({ x0: -cx, x1: cx, y: cy });
  } else if (kind === 'curved') {
    const g = gH;
    shape.bezierCurveTo(hw, H + g * 0.28, w * 0.2, H + g * 0.18, w * 0.2, H + g * 0.5);
    shape.bezierCurveTo(w * 0.2, H + g * 0.78, w * 0.07, H + g * 0.8, 0, H + g);
    shape.bezierCurveTo(-w * 0.07, H + g * 0.8, -w * 0.2, H + g * 0.78, -w * 0.2, H + g * 0.5);
    shape.bezierCurveTo(-w * 0.2, H + g * 0.18, -hw, H + g * 0.28, -hw, H);
  }
  shape.lineTo(-hw, 0);
  return { treads };
}

export function facadePanel(B, o) {
  const shape = new THREE.Shape();
  const info = outlineShape(shape, o.w, o.H, o.kind, o.gH);
  for (const op of o.openings) shape.holes.push(traceOpening(new THREE.Path(), op.type, op.x, op.y, op.w, op.h));
  B.add(o.wall, extrude(shape, o.t, 8), [0, 0, o.zf - o.t]);
  return info;
}

// ---------- крыша с коньком вдоль локальной оси X ----------
export function gableRoof(B, R, o) {
  const { span, y, pitch, key = 'roofSlate' } = o;
  const xa = o.xa, xb = o.xb;
  const ov = o.ov ?? 0.55, ovx0 = o.ovx0 ?? 0.35, ovx1 = o.ovx1 ?? 0.35;
  const thick = 0.17;
  const ca = Math.cos(pitch), sa = Math.sin(pitch), ta = Math.tan(pitch);
  const half = span / 2 + ov, L = half / ca, rise = (span / 2) * ta;
  const x0 = xa - ovx0, x1 = xb + ovx1, len = x1 - x0, cx = (x0 + x1) / 2;
  for (const s of [1, -1]) {
    B.push([cx, y - ov * ta, s * half], 0, s * pitch, 0);
    B.add(key, boxGeo(len, thick, L), [0, thick / 2, -s * L / 2]);
    B.add('snow', boxGeo(len - 0.05, 0.3, L - 0.3), [0, thick + 0.12, -s * (0.38 + (L - 0.3) / 2)]);
    B.add('snow', cylGeo(0.17, 0.17, len - 0.05, 7), [0, thick + 0.15, -s * 0.42], [0, 0, PI / 2]);
    B.pop();
    if (o.icicles !== false) icicles(B, R, x0 + 0.2, x1 - 0.2, y - ov * ta - 0.02, s * (half - 0.05), 1.1);
  }
  B.add('snow', cylGeo(0.3, 0.3, len, 7), [cx, y + rise + thick + 0.12, 0], [0, 0, PI / 2]);
  if (o.fill) {
    const tri = new THREE.Shape();
    tri.moveTo(-span / 2, 0); tri.lineTo(span / 2, 0); tri.lineTo(0, rise + 0.02); tri.lineTo(-span / 2, 0);
    const [f0, f1] = o.fill;
    const g = extrude(tri, f1 - f0, 2);
    g.rotateY(PI / 2);
    B.add(o.wall, g, [f0, y, 0]);
  }
  return { rise };
}

export function chimney(B, x, y, z, h = 2.6) {
  box(B, 'brick', 0.95, h, 0.95, x, y + h / 2, z);
  box(B, 'stoneDark', 1.2, 0.16, 1.2, x, y + h + 0.05, z);
  box(B, 'snow', 1.15, 0.2, 1.15, x, y + h + 0.22, z);
  box(B, 'brick', 0.7, 0.14, 0.7, x, y + h + 0.01, z);
}

function dormer(B, R, x, baseY, zFront, lit) {
  box(B, 'plasterCream', 1.7, 1.7, 1.5, x, baseY + 0.8, zFront - 0.7);
  const sh = new THREE.Shape();
  traceOpening(sh, 'round', 0, 0, 0.95, 1.2);
  const key = lit ? litKey(R) : 'glassDark';
  B.add(key, pane(sh), [x, baseY + 0.25, zFront + 0.02]);
  box(B, 'trim', 0.07, 0.9, 0.07, x, baseY + 0.7, zFront + 0.06);
  box(B, 'trim', 1.15, 0.12, 0.2, x, baseY + 0.18, zFront + 0.08);
  box(B, 'trim', 0.12, 1.3, 0.16, x - 0.55, baseY + 0.8, zFront + 0.06);
  box(B, 'trim', 0.12, 1.3, 0.16, x + 0.55, baseY + 0.8, zFront + 0.06);
  if (lit) B.add('glow', new THREE.PlaneGeometry(2.2, 2.2), [x, baseY + 0.85, zFront + 0.5]);
  const tri = new THREE.Shape();
  tri.moveTo(-1.0, 0); tri.lineTo(1.0, 0); tri.lineTo(0, 0.95); tri.lineTo(-1.0, 0);
  B.add('roofSlate', extrude(tri, 1.9, 1), [x, baseY + 1.65, zFront - 1.55 + 1.55]);
  const tri2 = new THREE.Shape();
  tri2.moveTo(-1.02, 0); tri2.lineTo(1.02, 0); tri2.lineTo(0, 0.98); tri2.lineTo(-1.02, 0);
  B.add('snow', extrude(tri2, 1.95, 1), [x, baseY + 1.72, zFront - 1.55 + 1.55 + 0.1]);
  icicles(B, R, x - 0.8, x + 0.8, baseY + 1.65, zFront + 0.45, 0.6, 0.3);
}

// ---------- обычный городской дом ----------
// o: w, d, floors, style, wall, cols, gable, roof ('gable'|'front'), sides:[-1,1], doorCol, lit, balcony
export function buildHouse(B, R, o) {
  const { w, d, floors } = o;
  const fh = o.fh || 3.4, pl = o.pl ?? 0.8, t = 0.5;
  const H = pl + floors * fh;
  const style = o.style || 'townhouse';
  const wall = o.wall || 'plasterCream';
  const zf = d / 2;
  const cols = o.cols || Math.max(2, Math.round(w / 3.3));
  const bay = w / cols;
  const ww = Math.min(1.45, bay * 0.52);
  const lit = o.lit ?? 0.4;
  const doorCol = o.doorCol ?? Math.floor((cols - 1) / 2);
  const doorX = -w / 2 + bay * (doorCol + 0.5);
  const front = o.roof === 'front';
  const gKind = front ? o.gable || 'stepped' : null;
  const gH = front ? o.gableH || w * 0.5 : 0;
  const sides = o.sides || [];
  const pointed = style === 'gothic';
  const typeFor = (f) => {
    if (pointed) return 'pointed';
    if (style === 'dutch') return f === 0 ? 'round' : f === floors - 1 ? 'round' : 'rect';
    if (style === 'townhouse') return f === 0 ? 'round' : 'rect';
    return 'rect';
  };
  const hoodFor = (f, c) => {
    if (pointed) return 'none';
    if (style === 'baroque') return (f + c) % 2 ? 'cornice' : 'tri';
    if (style === 'townhouse') return f === 0 ? 'none' : 'cornice';
    return 'cornice';
  };

  // --- основной объём
  const bx0 = -w / 2 + (sides.includes(-1) ? t : 0), bx1 = w / 2 - (sides.includes(1) ? t : 0);
  box(B, wall, bx1 - bx0, H, d - t, (bx0 + bx1) / 2, H / 2, -t / 2);
  box(B, 'stoneDark', w + 0.3, pl, d + 0.3, 0, pl / 2, 0);
  box(B, 'snow', w + 0.3, 0.06, 0.14, 0, pl + 0.01, zf + 0.12);

  // --- фасад
  const openings = [];
  const wins = [];
  for (let f = 0; f < floors; f++) {
    for (let c = 0; c < cols; c++) {
      const x = -w / 2 + bay * (c + 0.5);
      if (o.skipCols && o.skipCols.includes(c)) continue;
      const isDoor = f === 0 && c === doorCol && o.door !== false;
      const bal = o.balcony && f === 1 && c === doorCol;
      const wh = bal ? fh - 1.05 : f === 0 ? fh - 1.45 : fh - 1.75;
      const y = pl + f * fh + (bal ? 0.15 : f === 0 ? 0.8 : 0.8);
      if (isDoor) {
        openings.push({ type: o.doorType || (pointed ? 'pointed' : 'round'), x, y: pl, w: 1.7, h: 2.85 });
        continue;
      }
      const wdt = bal ? ww * 0.85 : ww;
      const type = typeFor(f);
      openings.push({ type, x, y, w: wdt, h: wh });
      wins.push({ type, x, y, w: wdt, h: wh, lit: R() < lit, hood: hoodFor(f, c), sill: !bal, f, bal });
    }
  }
  if (front) {
    // оконце-люк в фронтоне
    openings.push({ type: 'round', x: 0, y: H + gH * 0.18, w: 0.9, h: 1.3 });
  }
  const info = facadePanel(B, { w, H, t, wall, zf, kind: gKind, gH, openings });
  const ctx = { zf, t, trim: o.trimKey || 'trim' };
  for (const wd of wins) {
    addWindow(B, R, ctx, wd);
    if (wd.bal) addBalcony(B, wd.x, wd.y - 0.0, wd.w + 1.0, zf + 0.1);
  }
  if (front) addWindow(B, R, ctx, { type: 'round', x: 0, y: H + gH * 0.18, w: 0.9, h: 1.3, lit: R() < 0.6, hood: 'none' });
  if (o.door !== false)
    addDoor(B, R, ctx, {
      x: doorX, w: 1.7, h: 2.85, type: o.doorType || (pointed ? 'pointed' : 'round'), pl,
      columns: style === 'baroque' || o.columns, lamp: true, wood: o.doorWood,
    });

  // --- декор
  // междуэтажные тяги
  for (let f = 1; f < floors; f++) {
    box(B, 'trim', w + 0.25, 0.2, 0.3, 0, pl + f * fh - 0.1, zf + 0.1);
    box(B, 'snow', w + 0.2, 0.05, 0.24, 0, pl + f * fh + 0.02, zf + 0.1);
  }
  if (style === 'baroque') {
    for (let c = 0; c <= cols; c++) {
      const x = -w / 2 + bay * c + (c === 0 ? 0.25 : c === cols ? -0.25 : 0);
      box(B, 'trim', 0.5, H - pl, 0.2, x, pl + (H - pl) / 2, zf + 0.06);
      box(B, 'trim', 0.64, 0.2, 0.3, x, H - 0.1, zf + 0.1);
      box(B, 'trim', 0.64, 0.2, 0.3, x, pl + 0.1, zf + 0.1);
    }
  } else {
    for (const s of [-1, 1])
      for (let y = pl; y < H - 0.3; y += 0.75) {
        const k = ((y - pl) / 0.75) | 0;
        box(B, 'trimStone', k % 2 ? 0.55 : 0.85, 0.6, 0.2, s * (w / 2 - (k % 2 ? 0.275 : 0.425)), y + 0.3, zf + 0.04);
      }
  }
  // карниз
  const ch = H;
  box(B, 'trim', w + 1.0, 0.3, 0.85, 0, ch - 0.1, zf + 0.15);
  box(B, 'trim', w + 1.1, 0.14, 1.0, 0, ch + 0.07, zf + 0.2);
  box(B, 'snow', w + 1.0, 0.1, 0.9, 0, ch + 0.19, zf + 0.2);
  for (let x = -w / 2 + 0.2; x < w / 2; x += 0.42) box(B, 'trim', 0.2, 0.18, 0.22, x, ch - 0.34, zf + 0.34);
  box(B, 'trim', w + 1.0, 0.28, 0.8, 0, ch - 0.1, -zf - 0.15);
  for (const s of [-1, 1]) box(B, 'trim', 0.8, 0.28, d + 1.0, s * (w / 2 + 0.15), ch - 0.1, 0);
  if (!front) icicles(B, R, -w / 2 + 0.2, w / 2 - 0.2, ch - 0.3, zf + 0.5, 0.8);

  // --- боковые фасады (видны с улицы)
  for (const s of sides) {
    const sc = Math.max(2, Math.round((d - t) / 3.3));
    const sb = (d - t) / sc;
    const ops = [], sw = [];
    for (let f = 0; f < floors; f++)
      for (let c = 0; c < sc; c++) {
        const x = -(d - t) / 2 + sb * (c + 0.5);
        const type = typeFor(f);
        const y = pl + f * fh + 0.8, h = f === 0 ? fh - 1.45 : fh - 1.75;
        ops.push({ type, x, y, w: ww, h });
        sw.push({ type, x, y, w: ww, h, lit: R() < lit * 0.8, hood: 'cornice', sill: true });
      }
    B.push([s * w / 2, 0, -t / 2], s * PI / 2);
    facadePanel(B, { w: d - t, H, t, wall, zf: 0, kind: 'flat', openings: ops });
    for (const wd of sw) addWindow(B, R, { zf: 0, t, trim: ctx.trim }, wd);
    for (let f = 1; f < floors; f++) box(B, 'trim', d - t + 0.2, 0.18, 0.28, 0, pl + f * fh - 0.1, 0.1);
    B.pop();
  }

  // --- крыша
  if (o.noRoof) return { H, rise: 0, doorX, pl, zf, ridgeY: ch };
  const pitchFor = (span, maxRise) => Math.atan(Math.min((span / 2) * Math.tan(o.pitch || 0.72), maxRise) / (span / 2));
  let rise = 0;
  if (!front) {
    const pitch = pitchFor(d, o.maxRise || 4.4);
    const rr = gableRoof(B, R, { span: d, y: ch, pitch, xa: -w / 2, xb: w / 2, ov: 0.65, ovx0: 0.45, ovx1: 0.45, fill: [-w / 2, w / 2], wall, key: o.roofKey || 'roofSlate' });
    rise = rr.rise;
    if (style === 'baroque') {
      // балюстрада
      for (let x = -w / 2 - 0.3; x <= w / 2 + 0.3; x += 0.5) {
        B.add('trim', cylGeo(0.09, 0.12, 0.7, 6), [x, ch + 0.5, zf + 0.35]);
      }
      box(B, 'trim', w + 1.0, 0.14, 0.3, 0, ch + 0.92, zf + 0.35);
      box(B, 'snow', w + 0.95, 0.1, 0.26, 0, ch + 1.04, zf + 0.35);
      box(B, 'trim', w + 1.0, 0.1, 0.3, 0, ch + 0.2, zf + 0.35);
    }
    if (o.dormers) {
      const n = Math.max(1, Math.round(w / 4.5));
      const zr = d / 2 - 1.7;
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + (w / n) * (i + 0.5);
        const yb = ch + (d / 2 - zr) * Math.tan(pitch);
        dormer(B, R, x, yb, zr, R() < lit + 0.2);
      }
    }
    const cs = [-w * 0.3, w * 0.32];
    for (let i = 0; i < (o.chimneys ?? 2); i++) chimney(B, cs[i], ch + rise - 0.9, -d * 0.1, 2.8);
  } else {
    // коньковая линия вдоль Z
    const pitch = pitchFor(w, o.maxRise || 5.2);
    B.push([0, 0, 0], PI / 2);
    // локальная X → мировая -Z; фронт = локальный -X
    const rr = gableRoof(B, R, { span: w, y: ch, pitch, xa: -d / 2 + t, xb: d / 2, ov: 0.5, ovx0: 0.0, ovx1: 0.5, fill: [-d / 2 + t, d / 2], wall, icicles: true, key: o.roofKey || 'roofSlate' });
    B.pop();
    rise = rr.rise;
    // снег на ступенях фронтона
    if (gKind === 'stepped') {
      for (const tr of info.treads) {
        const x0 = Math.min(tr.x0, tr.x1), x1 = Math.max(tr.x0, tr.x1);
        box(B, 'snow', Math.max(0.3, x1 - x0 + 0.05), 0.16, 0.55, (x0 + x1) / 2, tr.y + 0.06, zf - 0.05);
        box(B, 'snow', Math.max(0.3, x1 - x0 + 0.05), 0.16, 0.55, -(x0 + x1) / 2, tr.y + 0.06, zf - 0.05);
      }
      // каменная обработка ступеней
      for (const tr of info.treads) {
        const x0 = Math.min(tr.x0, tr.x1), x1 = Math.max(tr.x0, tr.x1);
        box(B, 'trimStone', Math.max(0.3, x1 - x0), 0.12, 0.5, (x0 + x1) / 2, tr.y - 0.0, zf - 0.05);
        box(B, 'trimStone', Math.max(0.3, x1 - x0), 0.12, 0.5, -(x0 + x1) / 2, tr.y - 0.0, zf - 0.05);
      }
    } else {
      B.add('snow', new THREE.SphereGeometry(0.25, 8, 6), [0, H + gH + 0.15, zf - 0.2]);
    }
    if (gKind === 'pediment') {
      B.push([0, 0, 0]);
      const ang = Math.atan2(gH, w / 2);
      for (const s of [-1, 1]) B.add('trim', boxGeo(Math.hypot(w / 2, gH) + 0.2, 0.22, 0.45), [s * w / 4, H + gH / 2 + 0.12, zf + 0.1], [0, 0, -s * ang]);
      for (const s of [-1, 1]) B.add('snow', boxGeo(Math.hypot(w / 2, gH), 0.16, 0.4), [s * w / 4, H + gH / 2 + 0.28, zf + 0.1], [0, 0, -s * ang]);
      B.pop();
    }
    chimney(B, 0, ch + rise - 1.4, -d * 0.2, 3.2);
    if (o.chimneys !== 1) chimney(B, w * 0.18, ch + rise - 2.4, -d * 0.35, 3.2);
    // фонарики-фиалы на гребне фасада
    B.add('stoneLight', new THREE.SphereGeometry(0.2, 8, 6), [-w / 2 + 0.1, H + 0.3, zf - 0.25]);
    B.add('stoneLight', new THREE.SphereGeometry(0.2, 8, 6), [w / 2 - 0.1, H + 0.3, zf - 0.25]);
  }
  return { H, rise, doorX, pl, zf, ridgeY: ch + rise };
}

// ---------- квадратная башня с шатровой крышей ----------
// o: w, h, wall, levels:[{y0,h,type,w,count,glass,lit}], roofH, roofKey, sides ('pyramid'|'spire'), pinnacles
export function buildTower(B, R, o) {
  const { w, h } = o;
  const t = 0.5;
  const wall = o.wall || 'stoneDark';
  const ovr = 0.4;
  box(B, wall, w - 2 * t + 0.02, h, w - 2 * t + 0.02, 0, h / 2, 0);
  if (o.plinth !== false) box(B, 'stoneDark', w + 0.3, 1.0, w + 0.3, 0, 0.5, 0);
  for (let s = 0; s < 4; s++) {
    B.push([0, 0, 0], (s * PI) / 2);
    const ops = [];
    for (const lv of o.levels) {
      const n = lv.count || 1;
      for (let i = 0; i < n; i++) {
        const x = n === 1 ? 0 : -((n - 1) * (lv.gap || 1.6)) / 2 + i * (lv.gap || 1.6);
        ops.push({ type: lv.type, x, y: lv.y0, w: lv.w, h: lv.h });
      }
    }
    if (s === 0 && o.frontOpenings) ops.push(...o.frontOpenings);
    facadePanel(B, { w: s % 2 ? w - 2 * t : w, H: h, t, wall, zf: w / 2, kind: 'flat', openings: s === 0 && o.skipFront ? o.frontOpenings || [] : ops });
    if (!(s === 0 && o.skipFront)) {
      for (const lv of o.levels) {
        const n = lv.count || 1;
        for (let i = 0; i < n; i++) {
          const x = n === 1 ? 0 : -((n - 1) * (lv.gap || 1.6)) / 2 + i * (lv.gap || 1.6);
          const glass = lv.glass || (R() < (lv.lit ?? 0.6) ? litKey(R) : 'glassDark');
          addWindow(B, R, { zf: w / 2, t, trim: 'trimStone' }, { type: lv.type, x, y: lv.y0, w: lv.w, h: lv.h, glass, sill: lv.sill !== false, hood: 'none', casing: 0.14 });
        }
      }
    }
    for (const bc of o.bands || []) {
      box(B, 'trimStone', w + 0.3, 0.22, 0.34, 0, bc, w / 2 + 0.1);
      box(B, 'snow', w + 0.25, 0.07, 0.3, 0, bc + 0.14, w / 2 + 0.1);
    }
    B.pop();
  }
  // угловые контрфорсы
  if (o.buttress !== false) {
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const bh = o.buttressH || h * 0.8;
        box(B, wall, 0.7, bh, 0.7, sx * (w / 2 + 0.1), bh / 2, sz * (w / 2 + 0.1));
        B.add('stoneDark', coneGeo(0.55, 1.3, 4), [sx * (w / 2 + 0.1), bh + 0.65, sz * (w / 2 + 0.1)], [0, PI / 4, 0]);
        B.add('snow', coneGeo(0.5, 0.9, 4), [sx * (w / 2 + 0.1), bh + 0.62, sz * (w / 2 + 0.1)], [0, PI / 4, 0]);
      }
  }
  // карниз
  box(B, 'trimStone', w + 0.9, 0.35, w + 0.9, 0, h + 0.05, 0);
  box(B, 'snow', w + 0.85, 0.1, w + 0.85, 0, h + 0.28, 0);
  // крыша
  const a = (w / 2 + ovr) * Math.SQRT2;
  const rh = o.roofH;
  const seg = o.spire ? 8 : 4;
  const rot = o.spire ? PI / 8 : PI / 4;
  const rr = o.spire ? w / 2 + ovr : a;
  B.add(o.roofKey || 'roofSlate', coneGeo(rr, rh, seg), [0, h + 0.2 + rh / 2, 0], [0, rot, 0]);
  B.add('snow', coneGeo(rr * 0.95, rh * 0.93, seg), [0, h + 0.2 + rh * 0.07 + (rh * 0.93) / 2, 0], [0, rot, 0]);
  if (o.spire) {
    for (let i = 1; i <= 4; i++) {
      const f = i / 5;
      B.add('snow', cylGeo(rr * (1 - f) * 0.97, rr * (1 - f) * 1.0, 0.18, 8), [0, h + 0.2 + rh * f, 0]);
    }
  }
  icicles(B, R, -w / 2, w / 2, h - 0.15, w / 2 + 0.55, 1.0);
  icicles(B, R, -w / 2, w / 2, h - 0.15, -w / 2 - 0.55, 1.0);
  // шпиль/флюгер
  const top = h + 0.2 + rh;
  if (o.cross) {
    box(B, 'iron', 0.12, 2.2, 0.12, 0, top + 0.8, 0);
    box(B, 'iron', 1.0, 0.12, 0.12, 0, top + 1.35, 0);
    B.add('iron', new THREE.SphereGeometry(0.2, 8, 6), [0, top - 0.1, 0]);
    B.add('snow', new THREE.SphereGeometry(0.1, 6, 5), [0, top + 1.0, 0.0]);
  } else {
    box(B, 'iron', 0.08, 1.8, 0.08, 0, top + 0.7, 0);
    B.add('gold', new THREE.SphereGeometry(0.2, 8, 6), [0, top + 1.6, 0]);
  }
  // мелкие слуховые окна на шатре
  if (o.lucarnes) {
    for (let s = 0; s < 4; s++) {
      B.push([0, 0, 0], (s * PI) / 2);
      const ly = h + 0.2 + rh * 0.3;
      const rad = rr * 0.7 * 0.5 + 0.35;
      const zz = (w / 2) * 0.72;
      box(B, 'plasterCream', 0.9, 1.2, 0.9, 0, ly + 0.4, zz);
      const sh = new THREE.Shape();
      traceOpening(sh, 'pointed', 0, 0, 0.6, 1.0);
      B.add('glassAmber', pane(sh), [0, ly - 0.05, zz + 0.46]);
      B.add('roofSlate', coneGeo(0.8, 0.9, 4), [0, ly + 1.5, zz], [0, PI / 4, 0]);
      B.add('snow', coneGeo(0.78, 0.8, 4), [0, ly + 1.55, zz], [0, PI / 4, 0]);
      void rad;
      B.pop();
    }
  }
  return { top };
}
