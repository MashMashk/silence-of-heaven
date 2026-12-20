// Builder: накапливает геометрию по материалам и сливает в минимум мешей (мало draw calls).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _v = new THREE.Vector3(), _s = new THREE.Vector3();
const KEEP = ['position', 'normal', 'uv'];

export class Builder {
  constructor() {
    this.buckets = new Map();
    this.base = new THREE.Matrix4();
    this.stack = [];
    this.tris = 0;
  }
  // локальная система координат (вложенная)
  push(p = [0, 0, 0], ry = 0, rx = 0, rz = 0) {
    this.stack.push(this.base.clone());
    _e.set(rx, ry, rz, 'YXZ');
    _q.setFromEuler(_e);
    _m.compose(_v.set(p[0], p[1], p[2]), _q, _s.set(1, 1, 1));
    this.base.multiply(_m);
    return this;
  }
  pop() {
    this.base = this.stack.pop();
    return this;
  }
  add(key, geo, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], opt = null) {
    let g = opt && opt.keep ? geo.clone() : geo;
    if (g.index) {
      const ng = g.toNonIndexed();
      if (!(opt && opt.keep)) g.dispose();
      g = ng;
    }
    for (const n of Object.keys(g.attributes)) if (!KEEP.includes(n)) g.deleteAttribute(n);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (opt && opt.uv) {
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * opt.uv[0], uv.getY(i) * opt.uv[1]);
    }
    _e.set(r[0], r[1], r[2], 'YXZ');
    _q.setFromEuler(_e);
    _m.compose(_v.set(p[0], p[1], p[2]), _q, _s.set(s[0], s[1], s[2]));
    _m.premultiply(this.base);
    g.applyMatrix4(_m);
    let list = this.buckets.get(key);
    if (!list) this.buckets.set(key, (list = []));
    list.push(g);
    this.tris += g.attributes.position.count / 3;
    return this;
  }
  // добавить геометрию с готовой матрицей
  addM(key, geo, m) {
    let g = geo;
    if (g.index) {
      const ng = g.toNonIndexed();
      g.dispose();
      g = ng;
    }
    for (const n of Object.keys(g.attributes)) if (!KEEP.includes(n)) g.deleteAttribute(n);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.applyMatrix4(m);
    let list = this.buckets.get(key);
    if (!list) this.buckets.set(key, (list = []));
    list.push(g);
    return this;
  }
  // забрать слитую геометрию одного ведра (для шаблонов)
  take(key) {
    const list = this.buckets.get(key);
    if (!list || !list.length) return null;
    const g = mergeGeometries(list, false);
    list.forEach((x) => x.dispose());
    this.buckets.delete(key);
    return g;
  }
  build(mats, { cast = true, receive = true } = {}) {
    const group = new THREE.Group();
    for (const [key, list] of this.buckets) {
      const mat = mats[key];
      if (!mat) {
        console.warn('Нет материала', key);
        continue;
      }
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (!merged) continue;
      merged.computeBoundingSphere();
      merged.computeBoundingBox();
      const mesh = new THREE.Mesh(merged, mat);
      const ns = mat.userData && mat.userData.noShadow;
      mesh.castShadow = cast && !ns;
      mesh.receiveShadow = receive && !ns;
      mesh.name = key;
      group.add(mesh);
    }
    this.buckets.clear();
    return group;
  }
}

// ----- Геометрические хелперы (UV в метрах) -----
export function boxGeo(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++)
    for (let i = 0; i < 4; i++) {
      const k = f * 4 + i;
      uv.setXY(k, uv.getX(k) * dims[f][0], uv.getY(k) * dims[f][1]);
    }
  return g;
}
export function cylGeo(rt, rb, h, seg = 10, open = false) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
  const su = Math.PI * (rt + rb), sv = h;
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  return g;
}
export function coneGeo(r, h, seg = 8) {
  const g = new THREE.ConeGeometry(r, h, seg, 1);
  const uv = g.attributes.uv;
  const su = Math.PI * 2 * r, sv = Math.hypot(r, h);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  return g;
}
export function extrude(shape, depth, curveSegments = 6) {
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments });
}
export function pane(shape, curveSegments = 8) {
  const g = new THREE.ShapeGeometry(shape, curveSegments);
  g.computeBoundingBox();
  const bb = g.boundingBox;
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++)
    uv.setXY(i, (pos.getX(i) - bb.min.x) / (bb.max.x - bb.min.x), (pos.getY(i) - bb.min.y) / (bb.max.y - bb.min.y));
  return g;
}
export function lathe(points, seg = 20, uvScale = 1) {
  const g = new THREE.LatheGeometry(points.map((p) => new THREE.Vector2(p[0], p[1])), seg);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6 * uvScale, uv.getY(i) * 3 * uvScale);
  return g;
}

// контур окна/проёма: y0 — низ, h — полная высота
export function traceOpening(path, type, cx, y0, w, h) {
  const hw = w / 2;
  if (type === 'circle') {
    path.absarc(cx, y0 + h / 2, w / 2, 0, Math.PI * 2, false);
    return path;
  }
  path.moveTo(cx - hw, y0);
  path.lineTo(cx + hw, y0);
  if (type === 'round') {
    const ys = y0 + h - hw;
    path.lineTo(cx + hw, ys);
    path.absarc(cx, ys, hw, 0, Math.PI, false);
  } else if (type === 'pointed') {
    const ys = y0 + h * 0.58, yt = y0 + h;
    path.lineTo(cx + hw, ys);
    path.bezierCurveTo(cx + hw, ys + (yt - ys) * 0.55, cx + w * 0.1, yt - (yt - ys) * 0.28, cx, yt);
    path.bezierCurveTo(cx - w * 0.1, yt - (yt - ys) * 0.28, cx - hw, ys + (yt - ys) * 0.55, cx - hw, ys);
  } else {
    path.lineTo(cx + hw, y0 + h);
    path.lineTo(cx - hw, y0 + h);
  }
  path.lineTo(cx - hw, y0);
  return path;
}

let _ic = null;
export function icicleGeo() {
  if (!_ic) {
    // основание в y=0, острие вниз в y=-1 (единичная длина, масштабируется по Y)
    _ic = new THREE.ConeGeometry(0.05, 1, 5, 1, true);
    _ic.rotateX(Math.PI);
    _ic.translate(0, -0.5, 0);
  }
  return _ic;
}
