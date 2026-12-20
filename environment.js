// Небо, горы, снегопад, постобработка.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { noise2 } from './textures.js';

export const FOG_COLOR = 0x4e5d8c;
export const MOON_DIR = new THREE.Vector3(-0.42, 0.6, -0.68).normalize();

// ---------- НЕБО ----------
export function createSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(0x060a2c) },
      uMid: { value: new THREE.Color(0x1a2760) },
      uHorizon: { value: new THREE.Color(FOG_COLOR) },
      uGlow: { value: new THREE.Color(0xa0508a) },
      uMoon: { value: MOON_DIR.clone() },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main(){
        vDir = position;
        vec4 p = modelViewMatrix * vec4(position,1.0);
        gl_Position = projectionMatrix * p;
        gl_Position.z = gl_Position.w * 0.9999;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform vec3 uTop, uMid, uHorizon, uGlow, uMoon;
      uniform float uTime;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float hash3(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
      float vnoise(vec2 p){
        vec2 i = floor(p), f = fract(p);
        f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y);
      }
      float fbm(vec2 p){
        float a = 0.5, s = 0.0;
        for(int i=0;i<5;i++){ s += a*vnoise(p); p = p*2.03 + 7.3; a *= 0.5; }
        return s;
      }
      void main(){
        vec3 d = normalize(vDir);
        float h = d.y;
        float t = clamp(h, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.32, t));
        col = mix(col, uTop, smoothstep(0.22, 0.85, t));
        // закатное лавандово-розовое свечение у горизонта
        float gl = exp(-max(h,0.0) * 7.5);
        float side = 0.45 + 0.55 * clamp(dot(normalize(vec2(d.x, d.z)), normalize(vec2(0.55, 0.83))) * 0.5 + 0.5, 0.0, 1.0);
        col += uGlow * gl * side * 0.5;
        // звёзды
        if (h > 0.03) {
          vec3 p = d * 260.0;
          vec3 id = floor(p);
          float r = hash3(id);
          float star = step(0.9962, r) * smoothstep(0.38, 0.0, length(fract(p) - 0.5));
          col += vec3(0.8, 0.88, 1.0) * star * (0.6 + 0.8 * hash3(id + 3.0)) * smoothstep(0.03, 0.3, h);
        }
        // облака
        if (h > 0.01) {
          vec2 uv = d.xz / (h + 0.16) * 1.2 + vec2(uTime * 0.006, uTime * 0.002);
          float c = fbm(uv * 1.3);
          float c2 = fbm(uv * 3.0 + 4.0);
          float cm = smoothstep(0.46, 0.78, c + c2 * 0.15);
          vec3 cc = mix(vec3(0.07, 0.09, 0.2), vec3(0.45, 0.32, 0.5), smoothstep(0.45, 0.9, c2) * exp(-h * 4.0));
          col = mix(col, cc + uGlow * gl * 0.35, cm * 0.6 * smoothstep(0.0, 0.2, h));
        }
        // луна
        float md = dot(d, normalize(uMoon));
        col += vec3(1.0, 0.96, 0.88) * smoothstep(0.99965, 0.99985, md) * 3.0;
        col += vec3(0.5, 0.58, 0.85) * pow(max(md, 0.0), 120.0) * 0.35;
        col += vec3(0.3, 0.38, 0.65) * pow(max(md, 0.0), 12.0) * 0.12;
        if (h < 0.0) col = uHorizon;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1000;
  mesh.name = 'sky';
  return mesh;
}

// ---------- ГОРЫ (слои силуэтов) ----------
export function createMountains() {
  const group = new THREE.Group();
  group.name = 'mountains';
  const layers = [
    { r: 470, base: 90, amp: 150, top: 0x2d3a6e, snow: 0xa3b0d8, seed: 3, per: 32 },
    { r: 640, base: 130, amp: 190, top: 0x44528a, snow: 0xb4bfe0, seed: 8, per: 64 },
    { r: 820, base: 170, amp: 230, top: 0x5f6c9f, snow: 0xc3cbe6, seed: 14, per: 16 },
  ];
  const fog = new THREE.Color(FOG_COLOR);
  layers.forEach((L, li) => {
    const N = 360;
    const pos = new Float32Array((N + 1) * 2 * 3);
    const col = new Float32Array((N + 1) * 2 * 3);
    const idx = [];
    const top = new THREE.Color(L.top), snow = new THREE.Color(L.snow), c = new THREE.Color();
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      const u = (i % N) / N;
      let h = 0, amp = 1, per = L.per, tot = 0;
      for (let o = 0; o < 4; o++) {
        h += amp * (1 - Math.abs(noise2(u * per, 0.5, per, 1, L.seed + o * 3) * 2 - 1));
        tot += amp;
        amp *= 0.5;
        per = Math.min(256, per * 2);
      }
      h = h / tot;
      const H = L.base + L.amp * Math.pow(h, 1.6);
      const x = Math.cos(a) * L.r, z = Math.sin(a) * L.r;
      pos.set([x, H, z, x * 1.0, -60, z], i * 6);
      // верх: цвет горы со снежной шапкой; низ — цвет тумана
      c.copy(top).lerp(snow, Math.min(1, Math.max(0, (H - L.base) / L.amp)) * 0.5);
      col.set([c.r, c.g, c.b], i * 6);
      c.copy(fog).lerp(top, 0.15);
      col.set([c.r, c.g, c.b], i * 6 + 3);
      if (i < N) {
        const k = i * 2;
        idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(idx);
    // «дымка» у подножия: градиент по высоте задаётся вершинными цветами; добавляем промежуточный слой
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false });
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false;
    m.renderOrder = -900 + li;
    group.add(m);
  });
  return group;
}

// ---------- СНЕГОПАД (всё в вершинном шейдере) ----------
export function createSnow() {
  const group = new THREE.Group();
  group.name = 'snow';
  const defs = [
    { n: 2200, box: 22, H: 14, size: 0.045, speed: 1.3, op: 0.95 }, // ближние, крупные
    { n: 6000, box: 56, H: 26, size: 0.055, speed: 1.1, op: 0.85 }, // средние
    { n: 9000, box: 130, H: 46, size: 0.05, speed: 0.95, op: 0.7 }, // дальние
  ];
  const layers = [];
  const shared = {
    uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector2(0.6, 0.2) },
    uScale: { value: 700 },
  };
  for (const d of defs) {
    const g = new THREE.BufferGeometry();
    const p = new Float32Array(d.n * 3), r = new Float32Array(d.n);
    for (let i = 0; i < d.n; i++) {
      p[i * 3] = Math.random();
      p[i * 3 + 1] = Math.random();
      p[i * 3 + 2] = Math.random();
      r[i] = Math.random();
    }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('aRand', new THREE.BufferAttribute(r, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: { ...shared, uBox: { value: d.box }, uH: { value: d.H }, uSize: { value: d.size }, uSpeed: { value: d.speed }, uOp: { value: d.op } },
      vertexShader: /* glsl */ `
        attribute float aRand;
        uniform float uTime, uBox, uH, uSize, uSpeed, uScale;
        uniform vec3 uCam; uniform vec2 uWind;
        varying float vA;
        void main(){
          vec3 s = position;
          float sp = (0.65 + 0.7 * fract(s.x * 7.31 + s.z * 3.7 + aRand)) * uSpeed;
          float y = mod(s.y * uH - uTime * sp, uH);
          float sw = sin(uTime * (0.5 + aRand * 1.1) + s.z * 40.0);
          float sw2 = cos(uTime * (0.4 + aRand * 0.9) + s.x * 31.0);
          float gust = 0.6 + 0.4 * sin(uTime * 0.13 + s.y * 3.0);
          float wx = s.x * uBox + uWind.x * gust * uTime * 0.7 + sw * 0.35;
          float wz = s.z * uBox + uWind.y * gust * uTime * 0.7 + sw2 * 0.3;
          vec3 rel;
          rel.x = mod(wx - uCam.x, uBox) - uBox * 0.5;
          rel.z = mod(wz - uCam.z, uBox) - uBox * 0.5;
          vec3 wp = vec3(uCam.x + rel.x, -1.0 + y, uCam.z + rel.z);
          vec4 mv = viewMatrix * vec4(wp, 1.0);
          gl_Position = projectionMatrix * mv;
          float dist = length(rel.xz);
          vA = (1.0 - smoothstep(uBox * 0.32, uBox * 0.5, dist)) * smoothstep(0.0, 2.0, y) * (1.0 - smoothstep(uH - 2.0, uH, y)) * smoothstep(0.8, 2.5, -mv.z);
          float sz = uSize * (0.55 + aRand * 0.9);
          gl_PointSize = max(1.6, uScale * sz / max(0.1, -mv.z));
        }`,
      fragmentShader: /* glsl */ `
        uniform float uOp;
        varying float vA;
        void main(){
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float a = smoothstep(1.0, 0.15, d);
          gl_FragColor = vec4(vec3(0.86, 0.91, 1.0), a * vA * uOp);
        }`,
    });
    const pts = new THREE.Points(g, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 10;
    layers.push({ pts, def: d, g, mat });
    group.add(pts);
  }
  return {
    group,
    update(t, cam) {
      shared.uTime.value = t;
      shared.uCam.value.copy(cam.position);
      shared.uWind.value.set(0.55 + 0.35 * Math.sin(t * 0.07), 0.2 + 0.2 * Math.sin(t * 0.05 + 1));
    },
    setScale(s) { shared.uScale.value = s; },
    setDensity(k) { layers.forEach((l) => l.g.setDrawRange(0, Math.floor(l.def.n * k))); },
    dispose() { layers.forEach((l) => { l.g.dispose(); l.mat.dispose(); }); },
  };
}

// ---------- ПОСТОБРАБОТКА ----------
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uAspect: { value: 1 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      vec2 q = vUv - 0.5;
      float v = 1.0 - dot(q, q) * 1.25;
      v = smoothstep(0.1, 1.0, v);
      c.rgb *= mix(0.6, 1.0, v);
      float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      c.rgb = mix(c.rgb * vec3(0.93, 0.98, 1.1), c.rgb * vec3(1.04, 1.0, 0.96), smoothstep(0.35, 0.9, l));
      float n = fract(sin(dot(vUv * vec2(1920.0, 1080.0) + fract(uTime) * 100.0, vec2(12.9898, 78.233))) * 43758.5453);
      c.rgb += (n - 0.5) * 0.02;
      gl_FragColor = c;
    }`,
};

export function createPost(renderer, scene, camera, w, h, pr) {
  const rt = new THREE.WebGLRenderTarget(w * pr, h * pr, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(pr);
  composer.setSize(w, h);
  const rp = new RenderPass(scene, camera);
  const bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.5, 0.7, 0.92);
  const out = new OutputPass();
  const grade = new ShaderPass(GradeShader);
  composer.addPass(rp);
  composer.addPass(bloom);
  composer.addPass(out);
  composer.addPass(grade);
  return {
    composer, bloom, grade,
    setSize(w2, h2, pr2) {
      composer.setPixelRatio(pr2);
      composer.setSize(w2, h2);
    },
    dispose() {
      composer.dispose();
      rt.dispose();
    },
  };
}
