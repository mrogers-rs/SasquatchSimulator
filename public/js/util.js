import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

let seed = 1337;
export const srand = s => { seed = s; };
export const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const rr = (a, b) => a + (b - a) * rnd();
export const mr = (a, b) => a + (b - a) * Math.random();
export const pick = a => a[Math.floor(Math.random() * a.length)];

const hash2 = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v) * 2 - 1;
}
export function fbm(x, y, o = 4) { let a = 0.5, s = 0; for (let i = 0; i < o; i++) { s += a * noise2(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= 0.5; } return s; }

// ---- small modelling kit: merge coloured primitives into one geometry ----
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
export class Model {
  constructor() { this.parts = []; }
  add(geo, color, p = [0, 0, 0], r = [0, 0, 0], s = 1) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    const sc = Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s);
    _m.compose(new THREE.Vector3(...p), _q.setFromEuler(_e.set(...r)), sc);
    g.applyMatrix4(_m);
    const c = new THREE.Color(color), n = g.attributes.position.count, arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
    this.parts.push(g); return this;
  }
  box(w, h, d, c, p, r) { return this.add(roundBox(w, h, d), c, p, r); }
  cyl(r1, r2, h, c, p, r, seg = 16) { return this.add(new THREE.CylinderGeometry(r1, r2, h, seg), c, p, r); }
  sph(rad, c, p, s = 1, seg = 16) { return this.add(new THREE.SphereGeometry(rad, seg, Math.max(6, seg * 0.7 | 0)), c, p, [0, 0, 0], s); }
  cone(rad, h, c, p, r, seg = 16) { return this.add(new THREE.ConeGeometry(rad, h, seg), c, p, r); }
  tor(R, r, c, p, rot, seg = 24) { return this.add(new THREE.TorusGeometry(R, r, 8, seg), c, p, rot); }
  geo() { const g = mergeGeometries(this.parts); g.computeBoundingBox(); g.computeBoundingSphere(); return g; }
  mesh(mat = VMAT) { const m = new THREE.Mesh(this.geo(), mat); m.castShadow = m.receiveShadow = true; return m; }
}
// box with a small bevel: catches highlights so props do not look like raw cubes
const boxCache = new Map();
export function roundBox(w, h, d) {
  const key = [w, h, d].map(v => v.toFixed(3)).join();
  if (boxCache.has(key)) return boxCache.get(key);
  const b = Math.min(w, h, d) * 0.12, g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal;
  const H = [w / 2, h / 2, d / 2], v = [0, 0, 0];
  for (let i = 0; i < p.count; i++) {
    v[0] = p.getX(i); v[1] = p.getY(i); v[2] = p.getZ(i);
    const inn = v.map((a, k) => Math.abs(a) > H[k] - 1e-4 ? Math.sign(a) * (H[k] - b) : Math.sign(a) * (H[k] - b));
    const dl = v.map((a, k) => Math.abs(a) > H[k] - 1e-4 ? Math.sign(a) : 0), L = Math.hypot(...dl);
    p.setXYZ(i, ...inn.map((a, k) => a + dl[k] / L * b)); n.setXYZ(i, ...dl.map(a => a / L));
  }
  // restore flat face centres
  boxCache.set(key, g); return g;
}
export const VMAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.02 });
export const SHINY = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.25 });

export function weld(g) { g.deleteAttribute('uv'); g.deleteAttribute('normal'); return mergeVertices(g, 1e-3); }
export function canvasTex(w, h, draw, opts = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = opts.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = 4;
  if (opts.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
export function sign(text, w, h, { bg = '#5b3a1e', fg = '#ffe9b8', font = 90, sub } = {}) {
  const t = canvasTex(512, Math.round(512 * h / w), (g, W, H) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(12, 12, W - 24, H - 24);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let f = font; do { g.font = `${f}px "Alfa Slab One"`; f -= 4; } while (g.measureText(text).width > W - 60);
    g.fillText(text, W / 2, sub ? H * 0.4 : H / 2);
    if (sub) { g.font = `700 ${Math.max(24, f * 0.5) | 0}px "Barlow Condensed"`; g.fillText(sub, W / 2, H * 0.75); }
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }));
  return m;
}
