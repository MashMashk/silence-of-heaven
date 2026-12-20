// Общие материалы (shared) — переиспользуются всеми постройками и объектами.
import * as THREE from 'three';
import {
  makeGroundTextures, makeSnowTextures, makeStoneTextures, makePlasterTextures,
  makeRoofTextures, makeWoodTextures, makeWindowTextures, makeStainedGlassTexture,
  makeClockTexture, makeStripeTexture, makeGlowTexture,
} from './textures.js';

export function createMaterials() {
  const ground = makeGroundTextures(512);
  const snow = makeSnowTextures(256);
  const stone = makeStoneTextures(512);
  const plaster = makePlasterTextures(256);
  const roof = makeRoofTextures(256);
  const wood = makeWoodTextures(256);
  const win = makeWindowTextures();
  const stained = makeStainedGlassTexture();
  const clock = makeClockTexture();
  const stripes = makeStripeTexture();
  const glowTex = makeGlowTexture();

  const std = (o) => new THREE.MeshStandardMaterial(o);
  const hdr = (hex, k) => new THREE.Color(hex).multiplyScalar(k);
  const M = {};

  M.ground = std({ map: ground.map, bumpMap: ground.bump, bumpScale: 2.2, roughness: 0.92, vertexColors: true });
  M.snow = std({ map: snow.map, bumpMap: snow.bump, bumpScale: 1.5, roughness: 0.85, color: 0xffffff });
  M.ice = std({
    color: 0xbfe2f5, roughness: 0.1, metalness: 0.05, transparent: true, opacity: 0.8,
    emissive: new THREE.Color(0x3b6c9c), emissiveIntensity: 0.4,
  });
  M.iceSurface = std({
    color: 0x9cc7e4, roughness: 0.08, metalness: 0.2, emissive: new THREE.Color(0x27507a), emissiveIntensity: 0.5,
    bumpMap: snow.bump, bumpScale: 1.2,
  });

  const stoneM = (hex) => std({ map: stone.map, bumpMap: stone.bump, bumpScale: 3, roughness: 0.95, color: hex });
  M.stoneDark = stoneM(0x838a99);
  M.stoneLight = stoneM(0xb3b8c4);
  M.stoneWarm = stoneM(0xa59a8c);
  M.brick = stoneM(0x9b6a5a);
  const plasterM = (hex) => std({ map: plaster.map, bumpMap: plaster.bump, bumpScale: 1.2, roughness: 0.95, color: hex });
  M.plasterCream = plasterM(0xd2c5ac);
  M.plasterOchre = plasterM(0xbea57a);
  M.plasterGray = plasterM(0x98a1b4);
  M.plasterBlue = plasterM(0x8e9dbd);
  M.plasterMauve = plasterM(0xac8c9b);
  M.plasterRose = plasterM(0xc99aa4);
  M.plasterSand = plasterM(0xbdae98);
  M.trim = plasterM(0xe0dcd4);
  M.trimStone = stoneM(0xc2c6cf);

  M.roofSlate = std({ map: roof.map, bumpMap: roof.bump, bumpScale: 2, roughness: 0.8, color: 0xdfe6f5 });
  M.roofDark = std({ map: roof.map, bumpMap: roof.bump, bumpScale: 2, roughness: 0.8, color: 0x9aa2b8 });
  M.roofCopper = std({ map: roof.map, bumpMap: roof.bump, bumpScale: 2, roughness: 0.6, color: 0x7fc4b0 });
  M.roofRed = std({ map: roof.map, bumpMap: roof.bump, bumpScale: 2, roughness: 0.8, color: 0xffb0a0 });

  M.wood = std({ map: wood.map, bumpMap: wood.bump, bumpScale: 1.5, roughness: 0.85, color: 0xffffff });
  M.woodDark = std({ map: wood.map, bumpMap: wood.bump, bumpScale: 1.5, roughness: 0.85, color: 0x8a7468 });
  M.iron = std({ color: 0x1b1d24, metalness: 0.55, roughness: 0.5, emissive: 0x05060a });
  M.gold = std({ color: 0xd4aa55, metalness: 0.6, roughness: 0.35, emissive: new THREE.Color(0x4a3410), emissiveIntensity: 0.8 });
  M.bark = std({ color: 0x4d443d, roughness: 1 });
  M.horse = std({ color: 0xe6dccb, roughness: 0.4, emissive: 0x1a1612 });
  M.paintRed = std({ color: 0x973040, roughness: 0.45 });
  M.paintBlue = std({ color: 0x2c4a7c, roughness: 0.5 });
  M.mirror = std({ color: 0xcfd8e8, roughness: 0.12, metalness: 0.5, emissive: 0x1d2433 });

  // окна
  const litM = (t, k) => {
    const m = new THREE.MeshBasicMaterial({ map: win[t], color: hdr(0xffffff, k) });
    return m;
  };
  M.glassAmber = litM('amber', 1.55);
  M.glassPale = litM('pale', 1.5);
  M.glassWarm = litM('warm', 1.6);
  M.glassDark = std({ map: win.dark, roughness: 0.3, metalness: 0.2, emissive: new THREE.Color(0x0c1428), emissiveIntensity: 0.6 });
  M.glassStained = new THREE.MeshBasicMaterial({ map: stained, color: hdr(0xffffff, 1.35) });
  M.lampGlass = new THREE.MeshBasicMaterial({ color: hdr(0xffb866, 2.4) });
  M.clock = new THREE.MeshBasicMaterial({ map: clock, color: hdr(0xffffff, 1.2) });
  M.bulb = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x3a3228) });
  M.bulbOn = new THREE.MeshBasicMaterial({ color: hdr(0xffc070, 3.0) });

  M.canopy = std({ map: stripes, roughness: 0.75, side: THREE.DoubleSide });

  // свечение (аддитивные «гало»)
  const addM = (hex, op) =>
    new THREE.MeshBasicMaterial({
      map: glowTex, color: new THREE.Color(hex), transparent: true, opacity: op,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
  M.glow = addM(0xffa24a, 0.32);
  M.pool = addM(0xff9a40, 0.34);
  M.glow.userData.noShadow = true;
  M.pool.userData.noShadow = true;
  M.pool.polygonOffset = true;
  M.pool.polygonOffsetFactor = -2;
  M.glow.polygonOffset = true;
  M.glow.polygonOffsetFactor = -2;
  for (const k of ['glassAmber', 'glassPale', 'glassWarm', 'glassStained', 'lampGlass', 'clock', 'bulb', 'bulbOn'])
    M[k].userData.noShadow = true;
  M.glowTex = glowTex;
  return M;
}
