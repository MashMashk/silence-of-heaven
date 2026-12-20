// Процедурные текстуры (canvas) — никаких внешних файлов.
import * as THREE from 'three';

export function rng(seed) {
  let a = seed | 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LAT = new Float32Array(256 * 256);
{
  const r = rng(1337);
  for (let i = 0; i < LAT.length; i++) LAT[i] = r();
}
const sm = (t) => t * t * (3 - 2 * t);
export const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// тайлящийся value-noise, периоды Px, Py — степени двойки (<=256)
export function noise2(x, y, Px, Py, off = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = sm(x - xi), fy = sm(y - yi);
  const mx = Px - 1, my = Py - 1;
  const x0 = (xi + off) & mx, x1 = (xi + 1 + off) & mx;
  const y0 = ((yi + off * 3) & my) * 256, y1 = ((yi + 1 + off * 3) & my) * 256;
  const a = LAT[y0 + x0], b = LAT[y0 + x1], c = LAT[y1 + x0], d = LAT[y1 + x1];
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
export function fbm(u, v, base, oct = 4, off = 0, baseY = base) {
  let amp = 0.5, sum = 0, norm = 0, px = base, py = baseY;
  for (let i = 0; i < oct; i++) {
    sum += amp * noise2(u * px, v * py, px, py, off + i * 7);
    norm += amp;
    amp *= 0.5;
    px *= 2;
    py *= 2;
  }
  return sum / norm;
}

function mk(S, S2 = S) {
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S2;
  return c;
}
function tex(c, { repeat = 1, srgb = true, aniso = 8, wrap = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  t.repeat.set(repeat, repeat);
  t.needsUpdate = true;
  return t;
}

// ---------- Земля: булыжник под снегом ----------
export function makeGroundTextures(S = 512) {
  const R = rng(11);
  const ROWS = 13;
  const rh = S / ROWS;
  const edge = [], tone = [];
  for (let r = 0; r < ROWS; r++) {
    const ws = [];
    let sum = 0;
    while (sum < S) {
      const w = 30 + R() * 28;
      ws.push(w);
      sum += w;
    }
    const k = S / sum;
    const e = new Float32Array(S), t = new Float32Array(S);
    let x = 0;
    for (const w0 of ws) {
      const w = w0 * k;
      const tn = 0.7 + R() * 0.5;
      for (let px = Math.floor(x); px < Math.min(S, Math.floor(x + w)); px++) {
        e[px] = Math.min(px - x, x + w - px);
        t[px] = tn;
      }
      x += w;
    }
    edge.push(e);
    tone.push(t);
  }
  const cc = mk(S), bc = mk(S);
  const cx = cc.getContext('2d'), bx = bc.getContext('2d');
  const ci = cx.createImageData(S, S), bi = bx.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    const r = Math.min(ROWS - 1, Math.floor(y / rh));
    const v = y - r * rh;
    for (let x = 0; x < S; x++) {
      const u = x / S, w = y / S;
      const d = Math.min(edge[r][x], v, rh - v);
      const n1 = fbm(u, w, 16, 3, 5);
      const hh = smoothstep(0, 5, d + (n1 - 0.5) * 5);
      const f = fbm(u, w, 4, 4, 2);
      const f2 = fbm(u, w, 32, 3, 9);
      const cover = smoothstep(0.25, 0.42, f + (1 - hh) * 0.3 + (f2 - 0.5) * 0.12);
      const tn = tone[r][x];
      const sh = 0.5 + 0.5 * hh;
      let sr = 0.27 * tn * sh + f2 * 0.05, sg = 0.3 * tn * sh + f2 * 0.05, sb = 0.37 * tn * sh + f2 * 0.06;
      const sn = 0.9 + 0.1 * f2 - 0.05 * (1 - hh);
      const spark = R() > 0.995 ? 0.08 : 0;
      const rr = sr + (0.87 * sn + spark - sr) * cover;
      const gg = sg + (0.915 * sn + spark - sg) * cover;
      const bb = sb + (1.0 * sn + spark - sb) * cover;
      const i = (y * S + x) * 4;
      ci.data[i] = Math.min(255, rr * 255);
      ci.data[i + 1] = Math.min(255, gg * 255);
      ci.data[i + 2] = Math.min(255, bb * 255);
      ci.data[i + 3] = 255;
      const bump = hh * 0.55 * (1 - cover) + cover * (0.45 + f2 * 0.3 + f * 0.25);
      const bv = Math.min(255, bump * 255);
      bi.data[i] = bi.data[i + 1] = bi.data[i + 2] = bv;
      bi.data[i + 3] = 255;
    }
  }
  cx.putImageData(ci, 0, 0);
  bx.putImageData(bi, 0, 0);
  return { map: tex(cc, { repeat: 1 / 6 }), bump: tex(bc, { repeat: 1 / 6, srgb: false }) };
}

// ---------- Чистый снег (для сугробов и шапок) ----------
export function makeSnowTextures(S = 256) {
  const cc = mk(S), bc = mk(S);
  const cx = cc.getContext('2d'), bx = bc.getContext('2d');
  const ci = cx.createImageData(S, S), bi = bx.createImageData(S, S);
  const R = rng(77);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S;
      const f = fbm(u, v, 4, 4, 3), g = fbm(u, v, 32, 3, 1);
      const k = 0.86 + 0.1 * f + 0.04 * g + (R() > 0.993 ? 0.1 : 0);
      const i = (y * S + x) * 4;
      ci.data[i] = Math.min(255, 0.9 * k * 255);
      ci.data[i + 1] = Math.min(255, 0.945 * k * 255);
      ci.data[i + 2] = Math.min(255, 1.0 * k * 255);
      ci.data[i + 3] = 255;
      const b = (f * 0.7 + g * 0.3) * 255;
      bi.data[i] = bi.data[i + 1] = bi.data[i + 2] = b;
      bi.data[i + 3] = 255;
    }
  cx.putImageData(ci, 0, 0);
  bx.putImageData(bi, 0, 0);
  return { map: tex(cc, { repeat: 1 / 3 }), bump: tex(bc, { repeat: 1 / 3, srgb: false }) };
}

// ---------- Каменная кладка (серая, тонируется цветом материала) ----------
export function makeStoneTextures(S = 512) {
  const R = rng(31);
  const ROWS = 11, rh = S / ROWS;
  const edge = [], tone = [];
  for (let r = 0; r < ROWS; r++) {
    const ws = [];
    let sum = 0;
    while (sum < S) {
      const w = 70 + R() * 70;
      ws.push(w);
      sum += w;
    }
    const k = S / sum;
    const e = new Float32Array(S), t = new Float32Array(S);
    let x = 0;
    for (const w0 of ws) {
      const w = w0 * k, tn = 0.75 + R() * 0.4;
      for (let px = Math.floor(x); px < Math.min(S, Math.floor(x + w)); px++) {
        e[px] = Math.min(px - x, x + w - px);
        t[px] = tn;
      }
      x += w;
    }
    edge.push(e);
    tone.push(t);
  }
  const cc = mk(S), bc = mk(S);
  const cx = cc.getContext('2d'), bx = bc.getContext('2d');
  const ci = cx.createImageData(S, S), bi = bx.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    const r = Math.min(ROWS - 1, Math.floor(y / rh));
    const v = y - r * rh;
    for (let x = 0; x < S; x++) {
      const u = x / S, w = y / S;
      const d = Math.min(edge[r][x], v, rh - v);
      const grain = fbm(u, w, 64, 3, 4);
      const stain = fbm(u, w, 8, 3, 7, 2);
      const blot = fbm(u, w, 4, 3, 1);
      const rel = smoothstep(0, 3.5, d + (grain - 0.5) * 3);
      let k = tone[r][x] * (0.62 + 0.45 * grain) * (0.75 + 0.35 * stain) * (0.8 + 0.3 * blot);
      k *= 0.55 + 0.45 * rel;
      const i = (y * S + x) * 4;
      const c = Math.min(255, k * 0.82 * 255);
      ci.data[i] = c * 1.02;
      ci.data[i + 1] = c;
      ci.data[i + 2] = c * 0.98;
      ci.data[i + 3] = 255;
      const b = (rel * 0.7 + grain * 0.3) * 255;
      bi.data[i] = bi.data[i + 1] = bi.data[i + 2] = b;
      bi.data[i + 3] = 255;
    }
  }
  cx.putImageData(ci, 0, 0);
  bx.putImageData(bi, 0, 0);
  return { map: tex(cc, { repeat: 1 / 4 }), bump: tex(bc, { repeat: 1 / 4, srgb: false }) };
}

// ---------- Выветренная штукатурка ----------
export function makePlasterTextures(S = 256) {
  const R = rng(5);
  const cc = mk(S), bc = mk(S);
  const cx = cc.getContext('2d'), bx = bc.getContext('2d');
  const ci = cx.createImageData(S, S), bi = bx.createImageData(S, S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S;
      const blot = fbm(u, v, 4, 4, 2);
      const streak = fbm(u, v, 16, 3, 5, 2);
      const grain = fbm(u, v, 64, 2, 8);
      let k = 0.82 + (blot - 0.5) * 0.38 - (streak - 0.5) * 0.3 + (grain - 0.5) * 0.14;
      k *= 0.9 + 0.1 * smoothstep(0.55, 0.9, v);
      const i = (y * S + x) * 4;
      const c = Math.max(0, Math.min(255, k * 255));
      ci.data[i] = c;
      ci.data[i + 1] = c * 0.99;
      ci.data[i + 2] = c * 0.97;
      ci.data[i + 3] = 255;
      const b = (grain * 0.6 + blot * 0.4) * 255;
      bi.data[i] = bi.data[i + 1] = bi.data[i + 2] = b;
      bi.data[i + 3] = 255;
    }
  cx.putImageData(ci, 0, 0);
  bx.putImageData(bi, 0, 0);
  // облупившиеся участки
  for (let n = 0; n < 7; n++) {
    const x = 30 + R() * (S - 60), y = 30 + R() * (S - 60), rx = 6 + R() * 16, ry = 4 + R() * 10;
    cx.fillStyle = `rgba(${96 + R() * 30},${78 + R() * 20},${70 + R() * 15},0.5)`;
    cx.beginPath();
    cx.ellipse(x, y, rx, ry, R() * 3, 0, 7);
    cx.fill();
  }
  cx.strokeStyle = 'rgba(40,36,36,0.28)';
  cx.lineWidth = 1;
  for (let n = 0; n < 5; n++) {
    let x = 20 + R() * (S - 40), y = 20 + R() * (S - 40);
    cx.beginPath();
    cx.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += (R() - 0.5) * 18;
      y += R() * 14;
      cx.lineTo(x, y);
    }
    cx.stroke();
  }
  return { map: tex(cc, { repeat: 1 / 4 }), bump: tex(bc, { repeat: 1 / 4, srgb: false }) };
}

// ---------- Кровля (сланец) ----------
export function makeRoofTextures(S = 256) {
  const R = rng(9);
  const cc = mk(S), bc = mk(S);
  const cx = cc.getContext('2d'), bx = bc.getContext('2d');
  const ROWS = 8, rh = S / ROWS, COLS = 8, cw = S / COLS;
  const ci = cx.createImageData(S, S), bi = bx.createImageData(S, S);
  const tn = [];
  for (let i = 0; i < 80; i++) tn.push(0.75 + R() * 0.5);
  for (let y = 0; y < S; y++) {
    const r = Math.floor(y / rh), v = y - r * rh;
    for (let x = 0; x < S; x++) {
      const xs = (x + (r % 2) * cw * 0.5) % S;
      const c = Math.floor(xs / cw), u = xs - c * cw;
      const d = Math.min(u, cw - u, v * 1.2);
      const u2 = x / S, w2 = y / S;
      const g = fbm(u2, w2, 32, 3, 3);
      const rel = smoothstep(0, 2.5, d);
      const k = tn[(r * 7 + c) % 80] * (0.65 + 0.5 * g) * (0.45 + 0.55 * rel) * (0.8 + 0.2 * (v / rh));
      const i = (y * S + x) * 4;
      ci.data[i] = Math.min(255, k * 80);
      ci.data[i + 1] = Math.min(255, k * 88);
      ci.data[i + 2] = Math.min(255, k * 104);
      ci.data[i + 3] = 255;
      const b = (rel * 0.75 + g * 0.25) * 255;
      bi.data[i] = bi.data[i + 1] = bi.data[i + 2] = b;
      bi.data[i + 3] = 255;
    }
  }
  cx.putImageData(ci, 0, 0);
  bx.putImageData(bi, 0, 0);
  return { map: tex(cc, { repeat: 1 / 2 }), bump: tex(bc, { repeat: 1 / 2, srgb: false }) };
}

// ---------- Дерево ----------
export function makeWoodTextures(S = 256) {
  const R = rng(21);
  const cc = mk(S), bc = mk(S);
  const cx = cc.getContext('2d'), bx = bc.getContext('2d');
  const ci = cx.createImageData(S, S), bi = bx.createImageData(S, S);
  const PL = 4, pw = S / PL;
  const tn = [];
  for (let i = 0; i < PL; i++) tn.push(0.8 + R() * 0.4);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const p = Math.floor(x / pw), u = x - p * pw;
      const u2 = x / S, v2 = y / S;
      const grain = fbm(u2, v2, 64, 3, 6, 4);
      const ring = 0.5 + 0.5 * Math.sin((grain * 14 + p * 3) * 3.14);
      const gap = smoothstep(0, 2.5, Math.min(u, pw - u));
      const k = tn[p] * (0.62 + 0.3 * ring + 0.2 * grain) * (0.35 + 0.65 * gap);
      const i = (y * S + x) * 4;
      ci.data[i] = Math.min(255, k * 118);
      ci.data[i + 1] = Math.min(255, k * 84);
      ci.data[i + 2] = Math.min(255, k * 56);
      ci.data[i + 3] = 255;
      const b = (gap * 0.6 + ring * 0.4) * 255;
      bi.data[i] = bi.data[i + 1] = bi.data[i + 2] = b;
      bi.data[i + 3] = 255;
    }
  cx.putImageData(ci, 0, 0);
  bx.putImageData(bi, 0, 0);
  return { map: tex(cc, { repeat: 1 }), bump: tex(bc, { repeat: 1, srgb: false }) };
}

// ---------- Окна ----------
function windowCanvas(kind) {
  const W = 128, H = 256;
  const c = mk(W, H);
  const g = c.getContext('2d');
  const R = rng(kind === 'amber' ? 3 : kind === 'pale' ? 4 : kind === 'warm' ? 8 : 6);
  if (kind === 'dark') {
    const gr = g.createLinearGradient(0, 0, W, H);
    gr.addColorStop(0, '#2a3a63');
    gr.addColorStop(0.5, '#141c36');
    gr.addColorStop(1, '#0d1328');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(140,170,230,0.14)';
    g.beginPath();
    g.moveTo(0, 0); g.lineTo(W * 0.6, 0); g.lineTo(0, H * 0.5); g.fill();
  } else {
    const top = kind === 'pale' ? '#ffe6b0' : kind === 'warm' ? '#ffb55a' : '#ffc36e';
    const bot = kind === 'pale' ? '#ffcb7a' : kind === 'warm' ? '#e5772a' : '#f08a30';
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, top);
    gr.addColorStop(1, bot);
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    // шторы / силуэты
    g.fillStyle = 'rgba(120,50,20,0.35)';
    g.fillRect(0, 0, 16 + R() * 14, H);
    g.fillRect(W - 14 - R() * 14, 0, 30, H);
    if (R() > 0.5) {
      g.fillStyle = 'rgba(60,25,10,0.35)';
      g.fillRect(0, 0, W, 30 + R() * 30);
    }
  }
  const lead = kind === 'dark' ? '#3a4a70' : '#2a160c';
  g.fillStyle = lead;
  g.fillRect(W / 2 - 3, 0, 6, H);
  g.fillRect(0, H * 0.36 - 3, W, 6);
  g.fillRect(0, H * 0.68 - 3, W, 6);
  g.fillRect(0, 0, W, 4);
  g.fillRect(0, H - 4, W, 4);
  g.fillRect(0, 0, 4, H);
  g.fillRect(W - 4, 0, 4, H);
  return c;
}
export function makeWindowTextures() {
  const o = {};
  for (const k of ['amber', 'pale', 'warm', 'dark']) o[k] = tex(windowCanvas(k), { wrap: false });
  return o;
}
export function makeStainedGlassTexture() {
  const W = 128, H = 256;
  const c = mk(W, H);
  const g = c.getContext('2d');
  const R = rng(55);
  const cols = ['#c0392b', '#e8a33a', '#2f5fb5', '#2f8f5a', '#8a3fa0', '#f2c14e'];
  g.fillStyle = '#1b1008';
  g.fillRect(0, 0, W, H);
  const cw = 32, ch = 32;
  for (let y = 0; y < H; y += ch)
    for (let x = 0; x < W; x += cw) {
      const col = y > H * 0.55 ? cols[(R() * 3) | 0 || 1] : cols[(R() * cols.length) | 0];
      g.fillStyle = col;
      g.beginPath();
      if (R() > 0.5) {
        g.moveTo(x + 3, y + 3); g.lineTo(x + cw - 3, y + 3); g.lineTo(x + cw / 2, y + ch - 3);
      } else {
        g.moveTo(x + 3, y + ch - 3); g.lineTo(x + cw - 3, y + ch - 3); g.lineTo(x + cw / 2, y + 3);
      }
      g.fill();
      g.fillStyle = cols[(R() * cols.length) | 0];
      g.beginPath();
      g.arc(x + cw / 2, y + ch / 2, 6, 0, 7);
      g.fill();
    }
  g.fillStyle = 'rgba(255,230,160,0.35)';
  g.beginPath();
  g.ellipse(W / 2, H * 0.4, 30, 60, 0, 0, 7);
  g.fill();
  return tex(c, { wrap: false });
}
export function makeClockTexture() {
  const S = 256;
  const c = mk(S);
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(S / 2, S / 2, 10, S / 2, S / 2, S / 2);
  gr.addColorStop(0, '#fff2cf');
  gr.addColorStop(1, '#e8c98a');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  g.strokeStyle = '#2a1a0c';
  g.lineWidth = 7;
  g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 6, 0, 7); g.stroke();
  g.lineWidth = 5;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.beginPath();
    g.moveTo(S / 2 + Math.cos(a) * (S / 2 - 38), S / 2 + Math.sin(a) * (S / 2 - 38));
    g.lineTo(S / 2 + Math.cos(a) * (S / 2 - 18), S / 2 + Math.sin(a) * (S / 2 - 18));
    g.stroke();
  }
  g.lineCap = 'round';
  g.lineWidth = 9;
  g.beginPath(); g.moveTo(S / 2, S / 2); g.lineTo(S / 2 - 40, S / 2 - 56); g.stroke();
  g.lineWidth = 6;
  g.beginPath(); g.moveTo(S / 2, S / 2); g.lineTo(S / 2 + 30, S / 2 - 88); g.stroke();
  return tex(c, { wrap: false });
}
export function makeStripeTexture() {
  const c = mk(256, 32);
  const g = c.getContext('2d');
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? '#e8dfcd' : '#8f2c3a';
    g.fillRect(i * 32, 0, 32, 32);
  }
  g.fillStyle = 'rgba(20,10,30,0.18)';
  g.fillRect(0, 0, 256, 32);
  const t = tex(c, { wrap: false });
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(2, 1);
  return t;
}
export function makeGlowTexture(inner = 'rgba(255,255,255,1)') {
  const S = 128;
  const c = mk(S);
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, inner);
  gr.addColorStop(0.25, 'rgba(255,255,255,0.45)');
  gr.addColorStop(0.6, 'rgba(255,255,255,0.1)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  return tex(c, { wrap: false, srgb: true });
}
