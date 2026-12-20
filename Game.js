// Главный движок: рендер, свет, игрок, взаимодействие, меню-камера.
import * as THREE from 'three';
import { createWorld, WORLD, heightAt } from './world.js';
import { createSky, createMountains, createSnow, createPost, FOG_COLOR, MOON_DIR } from './environment.js';
import { GameAudio } from './audio.js';
import { Builder, boxGeo, cylGeo, coneGeo } from './builder.js';

const EYE = 1.65;
const PR = 0.36; // радиус игрока
export const DEFAULT_SETTINGS = {
  sensitivity: 1, fov: 72, volume: 0.7, muted: false, headBob: true, shadows: true, bloom: true, snow: 1,
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (t) => t * t * (3 - 2 * t);

export class Game {
  constructor(container, cb = {}) {
    this.container = container;
    this.cb = cb;
    this.state = 'menu';
    this.settings = { ...DEFAULT_SETTINGS };
    try {
      const s = JSON.parse(localStorage.getItem('bn_settings') || 'null');
      if (s) this.settings = { ...DEFAULT_SETTINGS, ...s };
    } catch (e) { /* нет доступа к storage */ }

    this.time = 0;
    this.keys = new Set();
    this.vel = new THREE.Vector3();
    this.pos = new THREE.Vector3(WORLD.spawn.x, 0, WORLD.spawn.z);
    this.yaw = WORLD.spawn.yaw;
    this.pitch = -0.04;
    this.eyeY = EYE;
    this.bobT = 0;
    this.stepAcc = 0;
    this.locked = false;
    this.wasLocked = false;
    this.dragging = false;
    this.uiHidden = false;
    this.lantern = false;
    this.lanternK = 0;
    this.carouselOn = false;
    this.carouselK = 0;
    this.sit = null;
    this.tween = null;
    this.trans = null;
    this.prompt = null;
    this.target = null;
    this.pausedAt = 0;
    this.disposed = false;
    this.raf = 0;
    this.perf = { acc: 0, n: 0, stage: 0 };
    this.audio = new GameAudio();
    this.audio.volume = this.settings.volume;
    this.audio.muted = this.settings.muted;

    this.initRenderer();
    this.initScene();
    this.initLights();
    this.initLantern();
    this.applySettings();
    this.bind();
    this.onResize();
    this.last = performance.now();
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  // ---------- инициализация ----------
  initRenderer() {
    const r = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', alpha: false });
    this.renderer = r;
    this.pr = Math.min(window.devicePixelRatio || 1, 1.5);
    r.setPixelRatio(this.pr);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.setClearColor(FOG_COLOR);
    this.canvas = r.domElement;
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;outline:none;';
    this.canvas.tabIndex = 0;
    this.container.appendChild(this.canvas);
  }

  initScene() {
    const scene = (this.scene = new THREE.Scene());
    scene.fog = new THREE.FogExp2(FOG_COLOR, 0.0105);
    this.camera = new THREE.PerspectiveCamera(this.settings.fov, 1, 0.1, 3000);
    this.camera.rotation.order = 'YXZ';
    scene.add(this.camera);
    this.sky = createSky();
    scene.add(this.sky);
    this.mountains = createMountains();
    scene.add(this.mountains);
    this.world = createWorld(scene);
    this.snow = createSnow();
    scene.add(this.snow.group);
    this.post = createPost(this.renderer, scene, this.camera, 800, 600, this.pr);
    this.menuCam = { p: new THREE.Vector3(), look: new THREE.Vector3() };
    this.updateMenuCamera(0);
    this.camera.position.copy(this.menuCam.p);
    this.camera.lookAt(this.menuCam.look);
  }

  initLights() {
    const scene = this.scene;
    this.moon = new THREE.DirectionalLight(0xa6baff, 2.9);
    this.moon.castShadow = true;
    const sh = this.moon.shadow;
    sh.mapSize.set(2048, 2048);
    sh.camera.left = -52; sh.camera.right = 52; sh.camera.top = 52; sh.camera.bottom = -52;
    sh.camera.near = 1; sh.camera.far = 300;
    sh.bias = -0.0004;
    sh.normalBias = 0.07;
    sh.radius = 3;
    scene.add(this.moon, this.moon.target);
    this.hemi = new THREE.HemisphereLight(0x93a7e8, 0x4b5580, 1.75);
    scene.add(this.hemi);
    // пул фонарных источников — привязывается к ближайшим фонарям
    this.slots = [];
    for (let i = 0; i < 4; i++) {
      const l = new THREE.PointLight(0xffa24a, 0, 26, 2);
      scene.add(l);
      this.slots.push({ light: l, idx: -1, k: 0 });
    }
    const ls = this.world.lightSpots;
    this.carLight = new THREE.PointLight(0xffa050, 0, 22, 2);
    this.carLight.position.set(ls.carousel.x, ls.carousel.y, ls.carousel.z);
    scene.add(this.carLight);
    this.churchLight = new THREE.PointLight(0xff9a48, 26, 18, 2);
    this.churchLight.position.set(ls.church.x, ls.church.y, ls.church.z);
    scene.add(this.churchLight);
  }

  initLantern() {
    const B = new Builder();
    B.add('iron', cylGeo(0.05, 0.06, 0.03, 6), [0, -0.085, 0]);
    B.add('lanternGlass', new THREE.CylinderGeometry(0.075, 0.052, 0.15, 6), [0, 0, 0]);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      B.add('iron', boxGeo(0.01, 0.15, 0.01), [Math.cos(a) * 0.066, 0, Math.sin(a) * 0.066], [0, -a, 0]);
    }
    B.add('iron', cylGeo(0.085, 0.085, 0.015, 6), [0, 0.082, 0]);
    B.add('iron', coneGeo(0.095, 0.07, 6), [0, 0.12, 0]);
    B.add('iron', new THREE.TorusGeometry(0.05, 0.006, 4, 12, Math.PI), [0, 0.15, 0], [0, 0, 0]);
    B.add('iron', new THREE.TorusGeometry(0.03, 0.005, 4, 10), [0, 0.19, 0], [0, 0, 0]);
    this.lanternMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x2a2622) });
    const grp = B.build({ iron: this.world.M.iron, lanternGlass: this.lanternMat });
    grp.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; } });
    this.lanternGroup = new THREE.Group();
    this.lanternGroup.add(grp);
    this.lanternGroup.position.set(0.32, -0.3, -0.6);
    this.lanternGroup.scale.setScalar(0.7);
    this.lanternLight = new THREE.PointLight(0xffbe70, 0, 17, 1.7);
    this.lanternLight.position.set(0, 0.05, 0.1);
    this.lanternGroup.add(this.lanternLight);
    this.camera.add(this.lanternGroup);
    this.lanternBase = this.lanternGroup.position.clone();
  }

  // ---------- настройки ----------
  setSettings(patch) {
    this.settings = { ...this.settings, ...patch };
    try { localStorage.setItem('bn_settings', JSON.stringify(this.settings)); } catch (e) { /* нет доступа */ }
    this.applySettings();
  }
  applySettings() {
    const s = this.settings;
    this.audio.setVolume(s.volume);
    this.audio.setMuted(s.muted);
    if (Math.abs(this.camera.fov - s.fov) > 0.01) {
      this.camera.fov = s.fov;
      this.camera.updateProjectionMatrix();
      this.updateSnowScale();
    }
    this.moon.castShadow = s.shadows && !this.perfNoShadow;
    this.post.bloom.enabled = s.bloom && !this.perfNoBloom;
    this.snow.setDensity(s.snow);
  }
  updateSnowScale() {
    const h = this.container.clientHeight || 600;
    this.snow.setScale((h * this.pr) / (2 * Math.tan((this.camera.fov * Math.PI) / 360)));
  }

  // ---------- события ----------
  bind() {
    this.h = {
      keydown: (e) => this.onKey(e, true),
      keyup: (e) => this.onKey(e, false),
      mousemove: (e) => this.onMouseMove(e),
      mousedown: (e) => this.onMouseDown(e),
      mouseup: () => { this.dragging = false; },
      plc: () => this.onLockChange(),
      plerr: () => { this.cb.onLockFail && this.cb.onLockFail(); },
      blur: () => { this.keys.clear(); this.dragging = false; },
      resize: () => this.onResize(),
      vis: () => { this.last = performance.now(); },
      ctx: (e) => { if (this.state === 'playing') e.preventDefault(); },
    };
    document.addEventListener('keydown', this.h.keydown);
    document.addEventListener('keyup', this.h.keyup);
    document.addEventListener('mousemove', this.h.mousemove);
    this.canvas.addEventListener('mousedown', this.h.mousedown);
    this.canvas.addEventListener('contextmenu', this.h.ctx);
    window.addEventListener('mouseup', this.h.mouseup);
    document.addEventListener('pointerlockchange', this.h.plc);
    document.addEventListener('pointerlockerror', this.h.plerr);
    window.addEventListener('blur', this.h.blur);
    window.addEventListener('resize', this.h.resize);
    document.addEventListener('visibilitychange', this.h.vis);
    if (window.ResizeObserver) {
      this.ro = new ResizeObserver(() => this.onResize());
      this.ro.observe(this.container);
    }
  }
  unbind() {
    document.removeEventListener('keydown', this.h.keydown);
    document.removeEventListener('keyup', this.h.keyup);
    document.removeEventListener('mousemove', this.h.mousemove);
    this.canvas.removeEventListener('mousedown', this.h.mousedown);
    this.canvas.removeEventListener('contextmenu', this.h.ctx);
    window.removeEventListener('mouseup', this.h.mouseup);
    document.removeEventListener('pointerlockchange', this.h.plc);
    document.removeEventListener('pointerlockerror', this.h.plerr);
    window.removeEventListener('blur', this.h.blur);
    window.removeEventListener('resize', this.h.resize);
    document.removeEventListener('visibilitychange', this.h.vis);
    if (this.ro) this.ro.disconnect();
  }
  onResize() {
    const w = Math.max(2, this.container.clientWidth), h = Math.max(2, this.container.clientHeight);
    this.renderer.setPixelRatio(this.pr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.post.setSize(w, h, this.pr);
    this.updateSnowScale();
  }
  requestLock() {
    try {
      const p = this.canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => { this.cb.onLockFail && this.cb.onLockFail(); });
    } catch (e) {
      this.cb.onLockFail && this.cb.onLockFail();
    }
  }
  onLockChange() {
    const locked = document.pointerLockElement === this.canvas;
    this.locked = locked;
    this.cb.onLock && this.cb.onLock(locked);
    if (locked) {
      this.wasLocked = true;
    } else if (this.wasLocked && (this.state === 'playing' || this.state === 'transition')) {
      this.wasLocked = false;
      this.pause();
    }
  }
  onMouseDown(e) {
    if (e.button !== 0 || this.state !== 'playing') return;
    this.audio.init();
    if (!this.locked) {
      this.dragging = true;
      this.requestLock();
    }
  }
  onMouseMove(e) {
    if (this.state !== 'playing' || this.tween) return;
    if (!this.locked && !this.dragging) return;
    const k = 0.0022 * this.settings.sensitivity;
    this.yaw -= e.movementX * k;
    this.pitch = clamp(this.pitch - e.movementY * k, -1.5, 1.5);
  }
  onKey(e, down) {
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(code) && this.state === 'playing') e.preventDefault();
    if (down) this.keys.add(code);
    else this.keys.delete(code);
    if (!down) return;
    if (this.state !== 'playing') return;
    if (e.repeat) return;
    if (code === 'Escape') this.pause();
    else if (code === 'KeyE') this.interact();
    else if (code === 'KeyF') this.toggleLantern();
    else if (code === 'KeyH') {
      this.uiHidden = !this.uiHidden;
      this.cb.onUiHidden && this.cb.onUiHidden(this.uiHidden);
    }
  }

  // ---------- состояния ----------
  unlockAudio() { this.audio.init(); }
  start(mode) {
    if (this.state !== 'menu') return;
    this.audio.init();
    this.mode = mode;
    this.pos.set(WORLD.spawn.x, heightAt(WORLD.spawn.x, WORLD.spawn.z), WORLD.spawn.z);
    this.yaw = WORLD.spawn.yaw;
    this.pitch = -0.04;
    this.vel.set(0, 0, 0);
    this.sit = null;
    this.eyeY = EYE;
    const q0 = this.camera.quaternion.clone();
    this.trans = { t: 0, dur: 3.4, p0: this.camera.position.clone(), q0 };
    this.state = 'transition';
    this.cb.onState && this.cb.onState('transition');
    this.requestLock();
  }
  pause() {
    if (this.state !== 'playing' && this.state !== 'transition') return;
    this.state = 'paused';
    this.pausedAt = performance.now();
    this.keys.clear();
    this.dragging = false;
    if (document.pointerLockElement === this.canvas) {
      this.wasLocked = false;
      document.exitPointerLock();
    }
    this.cb.onState && this.cb.onState('paused');
  }
  resume() {
    if (this.state !== 'paused') return;
    this.state = this.trans ? 'transition' : 'playing';
    this.keys.clear();
    this.last = performance.now();
    this.audio.init();
    this.requestLock();
    this.cb.onState && this.cb.onState(this.state);
  }
  toMenu() {
    if (document.pointerLockElement === this.canvas) {
      this.wasLocked = false;
      document.exitPointerLock();
    }
    this.state = 'menu';
    this.trans = null;
    this.sit = null;
    this.tween = null;
    this.keys.clear();
    this.dragging = false;
    this.prompt = null;
    this.uiHidden = false;
    this.cb.onUiHidden && this.cb.onUiHidden(false);
    this.cb.onPrompt && this.cb.onPrompt(null);
    this.cb.onState && this.cb.onState('menu');
  }
  msg(t) { this.cb.onMessage && this.cb.onMessage(t); }

  toggleLantern() {
    this.lantern = !this.lantern;
    this.audio.click();
    this.cb.onLantern && this.cb.onLantern(this.lantern);
  }

  // ---------- взаимодействие ----------
  findTarget() {
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    let best = null, bestScore = 1e9;
    for (const it of this.world.interactables) {
      const dx = it.x - this.pos.x, dz = it.z - this.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > it.radius) continue;
      const dot = d > 0.01 ? (dx * fx + dz * fz) / d : 1;
      let ok = true, text = '';
      if (it.type === 'bench') {
        if (this.sit) {
          ok = this.sit.bench === it.bench;
          text = '[E] Встать';
        } else {
          ok = !this.sit && dot > 0.35;
          text = '[E] Сесть';
        }
      } else if (it.type === 'fountain') {
        ok = !this.sit && d > 5.5 && dot > 0.2;
        text = '[E] Осмотреть';
      } else if (it.type === 'carousel') {
        ok = !this.sit && d > 4.5 && dot > 0.2;
        text = this.carouselOn ? '[E] Погасить огни' : '[E] Зажечь огни';
      } else if (it.type === 'church') {
        ok = !this.sit && dot > 0.3;
        text = '[E] Открыть дверь';
      }
      if (this.sit && it.type !== 'bench') ok = false;
      if (!ok) continue;
      const score = d / it.radius;
      if (score < bestScore) { bestScore = score; best = { it, text }; }
    }
    return best;
  }
  interact() {
    const t = this.target;
    if (!t || this.tween) return;
    const it = t.it;
    if (it.type === 'bench') {
      if (this.sit) {
        const b = this.sit.bench;
        const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
        this.pos.set(b.x + fx * 0.95, this.pos.y, b.z + fz * 0.95);
        this.sit = null;
        this.resolveCollisions();
      } else {
        const b = it.bench;
        this.sit = { bench: b, t: 0, from: this.pos.clone() };
        this.vel.set(0, 0, 0);
        this.audio.creak(0.9);
        this.lookAtYawPitch(b.yaw + Math.PI, -0.06, 0.9);
      }
    } else if (it.type === 'fountain') {
      const F = WORLD.fountain;
      this.lookAtPoint(F.x, 6.0, F.z, 1.3);
      this.msg('Чаша промёрзла до самого дна. Под матовым льдом что-то слабо мерцает — и тут же гаснет.');
    } else if (it.type === 'carousel') {
      this.carouselOn = !this.carouselOn;
      if (this.carouselOn) {
        this.audio.startMusicBox();
        this.msg('Лампочки вспыхивают одна за другой. Откуда-то издалека доносится музыкальная шкатулка.');
      } else {
        this.audio.stopMusicBox();
        this.msg('Огни гаснут. Тишина возвращается.');
      }
      this.audio.click();
    } else if (it.type === 'church') {
      this.audio.knock();
      this.msg('Тяжёлая дверь заперта. Изнутри — ни звука.');
    }
  }
  lookAtYawPitch(yaw, pitch, dur) {
    this.tween = { t: 0, dur, y0: this.yaw, p0: this.pitch, dy: wrapAngle(yaw - this.yaw), dp: pitch - this.pitch };
  }
  lookAtPoint(x, y, z, dur) {
    const dx = x - this.pos.x, dz = z - this.pos.z, dy = y - (this.pos.y + this.eyeY);
    this.lookAtYawPitch(Math.atan2(-dx, -dz), clamp(Math.atan2(dy, Math.hypot(dx, dz)), -1.2, 1.2), dur);
  }

  // ---------- физика игрока ----------
  resolveCollisions() {
    const p = this.pos;
    for (let pass = 0; pass < 3; pass++) {
      for (const c of this.world.colliders) {
        if (c.t === 'circle') {
          const dx = p.x - c.x, dz = p.z - c.z;
          const min = c.r + PR;
          const d2 = dx * dx + dz * dz;
          if (d2 < min * min) {
            const d = Math.sqrt(d2) || 0.0001;
            p.x = c.x + (dx / d) * min;
            p.z = c.z + (dz / d) * min;
          }
        } else {
          if (c.br === undefined) c.br = Math.hypot(c.hx, c.hz);
          const dx = p.x - c.x, dz = p.z - c.z;
          if (Math.abs(dx) > c.br + PR + 0.1 || Math.abs(dz) > c.br + PR + 0.1) continue;
          const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c;
          const qx = clamp(lx, -c.hx, c.hx), qz = clamp(lz, -c.hz, c.hz);
          const ex = lx - qx, ez = lz - qz;
          const d2 = ex * ex + ez * ez;
          let px = 0, pz = 0;
          if (d2 < PR * PR) {
            if (d2 > 1e-8) {
              const d = Math.sqrt(d2), k = (PR - d) / d;
              px = ex * k;
              pz = ez * k;
            } else {
              const ox = c.hx - Math.abs(lx), oz = c.hz - Math.abs(lz);
              if (ox < oz) px = (lx >= 0 ? 1 : -1) * (ox + PR);
              else pz = (lz >= 0 ? 1 : -1) * (oz + PR);
            }
            p.x += px * c.c + pz * c.s;
            p.z += -px * c.s + pz * c.c;
          }
        }
      }
    }
    const b = WORLD.bounds;
    p.x = clamp(p.x, b.minX, b.maxX);
    p.z = clamp(p.z, b.minZ, b.maxZ);
  }

  updatePlayer(dt) {
    const k = this.keys;
    // стрелки — запасной способ осмотра
    const look = 1.9 * dt * this.settings.sensitivity;
    if (!this.tween) {
      if (k.has('ArrowLeft')) this.yaw += look;
      if (k.has('ArrowRight')) this.yaw -= look;
      if (k.has('ArrowUp')) this.pitch = clamp(this.pitch + look, -1.5, 1.5);
      if (k.has('ArrowDown')) this.pitch = clamp(this.pitch - look, -1.5, 1.5);
    }
    if (this.tween) {
      const tw = this.tween;
      tw.t += dt;
      const e = ease(Math.min(1, tw.t / tw.dur));
      this.yaw = tw.y0 + tw.dy * e;
      this.pitch = tw.p0 + tw.dp * e;
      if (tw.t >= tw.dur) this.tween = null;
    }
    const fwd = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0);
    const str = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0);
    const run = k.has('ShiftLeft') || k.has('ShiftRight');
    let speed = 0;

    if (this.sit) {
      const s = this.sit;
      s.t = Math.min(1, s.t + dt / 0.9);
      const e = ease(s.t);
      const b = s.bench;
      const tx = b.x - Math.sin(b.yaw) * 0.05, tz = b.z - Math.cos(b.yaw) * 0.05;
      this.pos.x = s.from.x + (tx - s.from.x) * e;
      this.pos.z = s.from.z + (tz - s.from.z) * e;
      this.eyeY += (1.2 - this.eyeY) * (1 - Math.exp(-dt * 5));
      const cy = b.yaw + Math.PI;
      this.yaw = cy + clamp(wrapAngle(this.yaw - cy), -1.9, 1.9);
      this.pitch = clamp(this.pitch, -1.0, 1.0);
      this.vel.set(0, 0, 0);
    } else {
      this.eyeY += (EYE - this.eyeY) * (1 - Math.exp(-dt * 4));
      let tx = 0, tz = 0;
      if (fwd || str) {
        const l = Math.hypot(fwd, str);
        const sp = run ? 5.0 : 2.6;
        const sn = Math.sin(this.yaw), cs = Math.cos(this.yaw);
        const mx = str / l, mz = -fwd / l; // в системе камеры (x вправо, z назад)
        tx = (mx * cs + mz * sn) * sp;
        tz = (-mx * sn + mz * cs) * sp;
      }
      const acc = fwd || str ? 8 : 10;
      const a = 1 - Math.exp(-dt * acc);
      this.vel.x += (tx - this.vel.x) * a;
      this.vel.z += (tz - this.vel.z) * a;
      this.pos.x += this.vel.x * dt;
      this.pos.z += this.vel.z * dt;
      this.resolveCollisions();
      speed = Math.hypot(this.vel.x, this.vel.z);
    }
    const gy = heightAt(this.pos.x, this.pos.z);
    this.pos.y += (gy - this.pos.y) * Math.min(1, dt * 14);
    if (Math.abs(this.pos.y - gy) > 1) this.pos.y = gy;

    // шаги и покачивание
    const stepLen = speed > 3.6 ? 1.05 : 0.78;
    if (speed > 0.4) {
      this.stepAcc += speed * dt;
      this.bobT += (speed * dt / stepLen) * Math.PI;
      if (this.stepAcc >= stepLen) {
        this.stepAcc -= stepLen;
        this.audio.footstep(speed > 3.6);
      }
    } else {
      this.stepAcc = 0;
    }
    this.speed = speed;
  }

  // ---------- камера меню ----------
  updateMenuCamera(t) {
    const th = 0.5 * Math.sin(t * 0.045) - 0.05;
    const rad = 25 - 4 * (0.5 + 0.5 * Math.sin(t * 0.021 + 1));
    const cx = 1.5, cz = -6;
    const y = 3.3 + 0.9 * Math.sin(t * 0.07) + 0.5 * (0.5 + 0.5 * Math.sin(t * 0.021 + 1));
    this.menuCam.p.set(cx + Math.sin(th) * rad, y, cz + Math.cos(th) * rad);
    this.menuCam.look.set(cx - Math.sin(th) * 4 + 1.2 * Math.sin(t * 0.09), 4.3 + 0.5 * Math.sin(t * 0.05), cz - 4 + 0.8 * Math.cos(t * 0.06));
  }

  // ---------- освещение ----------
  updateLights(dt, camPos) {
    // ближайшие фонари
    const lamps = this.world.lamps;
    const ds = lamps.map((l, i) => ({ i, d: (l.x - camPos.x) ** 2 + (l.z - camPos.z) ** 2 })).sort((a, b) => a.d - b.d);
    const top = ds.slice(0, this.slots.length).map((o) => o.i);
    const held = new Set(this.slots.map((s) => s.idx));
    for (const s of this.slots) {
      if (s.idx >= 0 && !top.includes(s.idx)) {
        s.k -= dt * 2.5;
        if (s.k <= 0) { s.k = 0; s.idx = -1; }
      } else if (s.idx >= 0) {
        s.k = Math.min(1, s.k + dt * 2.5);
      }
      if (s.idx < 0) {
        const free = top.find((i) => !this.slots.some((o) => o.idx === i));
        if (free !== undefined) {
          s.idx = free;
          const l = lamps[free];
          s.light.position.set(l.x, l.y - 0.2, l.z);
          s.k = 0;
        }
      }
      s.light.intensity = s.k * 60 * (0.96 + 0.04 * Math.sin(this.time * 7 + s.idx));
    }
    void held;
    // карусель
    this.carouselK += ((this.carouselOn ? 1 : 0) - this.carouselK) * (1 - Math.exp(-dt * 2.2));
    const c = this.world.carousel, k = this.carouselK;
    c.bulbMat.color.setRGB(0.23 + k * 3.3, 0.2 + k * 2.2, 0.16 + k * 0.9);
    c.glowMat.opacity = 0.55 * k;
    c.innerMat.emissiveIntensity = 1.3 * k;
    this.carLight.intensity = 85 * k * (0.97 + 0.03 * Math.sin(this.time * 9));
    // фонарик
    this.lanternK += ((this.lantern ? 1 : 0) - this.lanternK) * (1 - Math.exp(-dt * 10));
    const lk = this.lanternK;
    this.lanternMat.color.setRGB(0.025 + lk * 3.2, 0.022 + lk * 2.3, 0.02 + lk * 1.1);
    const fl = 0.93 + 0.05 * Math.sin(this.time * 13.1) + 0.03 * Math.sin(this.time * 23.7 + 1);
    this.lanternLight.intensity = lk * 24 * fl;
  }

  updateShadowFocus() {
    const cam = this.camera;
    const fwd = new THREE.Vector3();
    cam.getWorldDirection(fwd);
    fwd.y = 0;
    fwd.normalize();
    const focus = new THREE.Vector3(cam.position.x + fwd.x * 22, 0, cam.position.z + fwd.z * 22);
    const L = MOON_DIR;
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), L).normalize();
    const up2 = new THREE.Vector3().crossVectors(L, right).normalize();
    const texel = 104 / 2048;
    const a = Math.floor(focus.dot(right) / texel) * texel;
    const b = Math.floor(focus.dot(up2) / texel) * texel;
    const c = focus.dot(L);
    const t = new THREE.Vector3().addScaledVector(right, a).addScaledVector(up2, b).addScaledVector(L, c);
    this.moon.target.position.copy(t);
    this.moon.position.copy(t).addScaledVector(L, 130);
    this.moon.target.updateMatrixWorld();
  }

  // ---------- главный цикл ----------
  loop(now) {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (!(dt > 0)) dt = 0.016;
    const rawDt = dt;
    dt = Math.min(dt, 0.05);
    this.time += dt;
    const cam = this.camera;

    if (this.state === 'menu') {
      this.updateMenuCamera(this.time);
      cam.position.lerp(this.menuCam.p, 1 - Math.exp(-dt * 3));
      this.menuTmp = this.menuTmp || new THREE.Vector3();
      this.menuTmp.lerp(this.menuCam.look, 1 - Math.exp(-dt * 3));
      if (this.menuInit !== true) { this.menuTmp.copy(this.menuCam.look); cam.position.copy(this.menuCam.p); this.menuInit = true; }
      cam.lookAt(this.menuTmp);
    } else if (this.state === 'transition') {
      this.updatePlayer(dt * 0.0 + 0.0001); // обновляем целевую позу без движения
      const tr = this.trans;
      tr.t += dt;
      const e = ease(Math.min(1, tr.t / tr.dur));
      const tp = new THREE.Vector3(this.pos.x, this.pos.y + this.eyeY, this.pos.z);
      const tq = new THREE.Quaternion().setFromEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ'));
      cam.position.lerpVectors(tr.p0, tp, e);
      cam.quaternion.copy(tr.q0).slerp(tq, e);
      if (tr.t >= tr.dur) {
        this.trans = null;
        this.state = 'playing';
        this.cb.onState && this.cb.onState('playing');
        if (this.mode === 'new') this.msg('Снег идёт уже третий день. Кажется, в городе давно никто не звонил в колокола.');
      }
      this.menuInit = false;
    } else if (this.state === 'playing') {
      this.updatePlayer(dt);
      const bobA = this.settings.headBob ? 1 : 0;
      const sp = this.speed || 0;
      const amp = bobA * Math.min(1, sp / 2.6) * (sp > 3.6 ? 1.5 : 1);
      const by = Math.sin(this.bobT * 2) * 0.026 * amp;
      const bx = Math.sin(this.bobT) * 0.018 * amp;
      cam.position.set(this.pos.x, this.pos.y + this.eyeY + by, this.pos.z);
      cam.rotation.set(this.pitch, this.yaw, Math.sin(this.bobT) * 0.004 * amp);
      cam.translateX(bx);
      // фонарь покачивается в руке
      const lg = this.lanternGroup;
      lg.position.set(this.lanternBase.x + Math.sin(this.bobT) * 0.012 * amp, this.lanternBase.y + Math.sin(this.bobT * 2) * 0.01 * amp + Math.sin(this.time * 1.3) * 0.002, this.lanternBase.z);
      lg.rotation.set(Math.sin(this.bobT) * 0.03 * amp, 0, Math.sin(this.time * 0.9) * 0.01);
      // подсказка
      const tgt = this.findTarget();
      this.target = tgt;
      const text = tgt ? tgt.text : null;
      if (text !== this.prompt) {
        this.prompt = text;
        this.cb.onPrompt && this.cb.onPrompt(text);
      }
      this.menuInit = false;
    }

    if (this.state === 'menu') this.lanternGroup.visible = false;
    else this.lanternGroup.visible = true;

    this.updateLights(dt, cam.position);
    this.updateShadowFocus();
    this.sky.position.copy(cam.position);
    this.sky.material.uniforms.uTime.value = this.time;
    this.snow.update(this.time, cam);
    this.post.grade.uniforms.uTime.value = this.time;
    this.audio.update(dt, true);
    this.post.composer.render();
    this.adaptQuality(rawDt);
  }

  // адаптивное снижение качества при низком FPS
  adaptQuality(dt) {
    const p = this.perf;
    if (this.state === 'paused' || dt > 0.25) return;
    p.acc += dt;
    p.n++;
    if (p.n >= 150) {
      const avg = p.acc / p.n;
      p.acc = 0;
      p.n = 0;
      if (avg > 0.045 && p.stage < 3) {
        p.stage++;
        if (p.stage === 1) {
          this.pr = 1;
          this.onResize();
        } else if (p.stage === 2) {
          this.perfNoBloom = true;
        } else if (p.stage === 3) {
          this.perfNoShadow = true;
        }
        this.applySettings();
      }
    }
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.unbind();
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    this.audio.dispose();
    this.snow.dispose();
    this.post.dispose();
    this.world.dispose();
    this.sky.geometry.dispose();
    this.sky.material.dispose();
    this.mountains.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    this.renderer.dispose();
    if (this.canvas.parentNode) this.canvas.parentNode.removeChild(this.canvas);
  }
}
