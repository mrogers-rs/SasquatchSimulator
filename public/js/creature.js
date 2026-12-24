// Creatures are signed-distance-field bodies, meshed with surface nets and auto-skinned to a small skeleton.
import * as THREE from 'three';
import { clamp, lerp } from './util.js';

const segD = (px, py, pz, p) => {
  const [ax, ay, az] = p.a, t0 = ((px - ax) * p.dx + (py - ay) * p.dy + (pz - az) * p.dz) * p.inv, t = t0 < 0 ? 0 : t0 > 1 ? 1 : t0;
  const x = px - ax - p.dx * t, y = py - ay - p.dy * t, z = pz - az - p.dz * t;
  return Math.sqrt(x * x + y * y + z * z) - (p.ra + (p.rb - p.ra) * t);
};
function sdf(prims, x, y, z) {
  let d = 1e3;
  for (const p of prims) {
    const e = segD(x, y, z, p), k = p.k;
    if (p.cut) { const h = k - Math.abs(d + e); d = Math.max(d, -e) + (h > 0 ? h * h / (4 * k) : 0); continue; } // carve (list cuts last)
    const h = k - Math.abs(d - e);
    d = Math.min(d, e) - (h > 0 ? h * h / (4 * k) : 0);
  }
  return d;
}

/** bones: {name:[parent,x,y,z]}, prims: [{bone,a,b,ra,rb,tag,k}] */
export function buildBody(bones, prims, res, soft = res) {
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (const p of prims) {
    p.b ??= p.a; p.rb ??= p.ra; p.k ??= 0.12;
    p.dx = p.b[0] - p.a[0]; p.dy = p.b[1] - p.a[1]; p.dz = p.b[2] - p.a[2];
    const l = p.dx ** 2 + p.dy ** 2 + p.dz ** 2; p.inv = l > 1e-9 ? 1 / l : 0;
    for (let i = 0; i < 3; i++) { const r = Math.max(p.ra, p.rb) + res * 2 + 0.05; mn[i] = Math.min(mn[i], p.a[i] - r, p.b[i] - r); mx[i] = Math.max(mx[i], p.a[i] + r, p.b[i] + r); }
  }
  const N = mn.map((m, i) => Math.ceil((mx[i] - m) / res) + 1), [nx, ny, nz] = N, F = new Float32Array(nx * ny * nz);
  for (let k = 0, i = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let l = 0; l < nx; l++, i++) F[i] = sdf(prims, mn[0] + l * res, mn[1] + j * res, mn[2] + k * res);
  const id = new Int32Array(F.length).fill(-1), P = [], idx = [], S = [1, nx, nx * ny];
  const corners = []; for (let c = 0; c < 8; c++) corners.push([(c & 1), (c >> 1) & 1, (c >> 2) & 1]);
  const edges = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) edges.push([a, a | b]);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let l = 0; l < nx - 1; l++) {
    const i = l + j * nx + k * nx * ny; let m = 0; const v = [];
    for (let c = 0; c < 8; c++) { const q = corners[c]; v[c] = F[i + q[0] + q[1] * nx + q[2] * nx * ny]; if (v[c] < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of edges) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]), A = corners[a], B = corners[b]; sx += lerp(A[0], B[0], t); sy += lerp(A[1], B[1], t); sz += lerp(A[2], B[2], t); n++; }
    id[i] = P.length / 3; P.push(mn[0] + (l + sx / n) * res, mn[1] + (j + sy / n) * res, mn[2] + (k + sz / n) * res);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let l = 1; l < nx - 1; l++) {
    const i = l + j * nx + k * nx * ny, f0 = F[i] < 0;
    for (let ax = 0; ax < 3; ax++) {
      const f1 = F[i + S[ax]] < 0; if (f0 === f1) continue;
      const u = S[(ax + 1) % 3], w = S[(ax + 2) % 3], a = id[i - u - w], b = id[i - w], c = id[i], d = id[i - u];
      if (f0) idx.push(a, b, c, a, c, d); else idx.push(a, c, b, a, d, c);
    }
  }
  const n = P.length / 3, nor = new Float32Array(n * 3), names = Object.keys(bones), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  const tagA = new Uint8Array(n), tagB = new Uint8Array(n), tagM = new Float32Array(n), solid = prims.filter(p => !p.cut), tags = [...new Set(solid.map(p => p.tag))];
  const e = 0.01;
  for (let i = 0; i < n; i++) {
    let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], gx, gy, gz;
    for (let it = 0; it < 2; it++) {
      const d = sdf(prims, x, y, z);
      gx = sdf(prims, x + e, y, z) - sdf(prims, x - e, y, z); gy = sdf(prims, x, y + e, z) - sdf(prims, x, y - e, z); gz = sdf(prims, x, y, z + e) - sdf(prims, x, y, z - e);
      const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
      if (!it) { x -= gx * d * 0.8; y -= gy * d * 0.8; z -= gz * d * 0.8; }
    }
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; nor.set([gx, gy, gz], i * 3);
    const wb = {}, wt = tags.map(() => 0);
    let best = 1e9; const ds = solid.map(p => { const d = segD(x, y, z, p); if (d < best) best = d; return d; });
    solid.forEach((p, q) => { const d = ds[q] - best; wb[p.bone] = (wb[p.bone] || 0) + Math.exp(-d / (soft * 0.9)); wt[tags.indexOf(p.tag)] += Math.exp(-d / (soft * 0.35)); });
    const top = Object.entries(wb).sort((a, b) => b[1] - a[1]).slice(0, 4), s = top.reduce((a, b) => a + b[1], 0);
    top.forEach(([b, w], q) => { si[i * 4 + q] = names.indexOf(b); sw[i * 4 + q] = w / s; });
    const o = wt.map((w, q) => [w, q]).sort((a, b) => b[0] - a[0]);
    tagA[i] = o[0][1]; tagB[i] = (o[1] || o[0])[1]; tagM[i] = o[1] ? o[1][0] / (o[0][0] + o[1][0]) : 0;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  g.setIndex(idx); g.computeBoundingSphere(); g.boundingSphere.radius *= 1.6;
  return { geo: g, bones, names, tags, tagA, tagB, tagM, n };
}

/** Glue separately meshed parts (same skeleton) into one body, so the head can be far finer than the legs */
function joinBodies(parts, L) {
  const g = new THREE.BufferGeometry(), idx = []; let off = 0; const fur = [];
  for (const p of parts) { for (const i of p.geo.index.array) idx.push(i + off); off += p.n; for (let i = 0; i < p.n; i++) fur.push(lerp(L[p.tags[p.tagA[i]]], L[p.tags[p.tagB[i]]], p.tagM[i])); }
  for (const [k, n, T] of [['position', 3, Float32Array], ['normal', 3, Float32Array], ['skinIndex', 4, Uint16Array], ['skinWeight', 4, Float32Array]]) { const a = new T(off * n); let o = 0; for (const p of parts) { a.set(p.geo.attributes[k].array, o); o += p.n * n; } g.setAttribute(k, new THREE.BufferAttribute(a, n)); }
  g.setIndex(idx); g.computeBoundingSphere(); g.boundingSphere.radius *= 1.6; return { geo: g, bones: parts[0].bones, names: parts[0].names, n: off, fur: new Float32Array(fur) };
}

export function paint(body, palette) {
  const g = new THREE.BufferGeometry(); g.setIndex(body.geo.index); g.boundingSphere = body.geo.boundingSphere;
  for (const k of ['position', 'normal', 'skinIndex', 'skinWeight']) g.setAttribute(k, body.geo.attributes[k]);
  const col = new Float32Array(body.n * 3), cs = body.tags.map(t => new THREE.Color(palette[t] ?? '#888')), c = new THREE.Color();
  for (let i = 0; i < body.n; i++) { c.copy(cs[body.tagA[i]]).lerp(cs[body.tagB[i]], body.tagM[i]); c.toArray(col, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

export class Rig {
  constructor(body, geo, mat) {
    this.body = body; this.root = new THREE.Group(); this.b = {}; this.target = {}; this.rest = {};
    const list = body.names.map(n => { const b = new THREE.Bone(); b.name = n; this.b[n] = b; return b; });
    for (const n of body.names) {
      const [par, x, y, z] = body.bones[n], b = this.b[n];
      if (par) { const q = body.bones[par]; b.position.set(x - q[1], y - q[2], z - q[3]); this.b[par].add(b); }
      else { b.position.set(x, y, z); this.root.add(b); }
      this.rest[n] = b.position.clone(); this.target[n] = new THREE.Quaternion();
    }
    this.root.updateMatrixWorld(true);
    this.skel = new THREE.Skeleton(list);
    this.mesh = this.skin(geo, mat); this.mesh.castShadow = true; this.mesh.receiveShadow = true;
  }
  skin(geo, mat) { const m = new THREE.SkinnedMesh(geo, mat); m.frustumCulled = false; this.root.add(m); m.bind(this.skel, new THREE.Matrix4()); return m; }
  /** Euler target for one bone */
  set(n, x = 0, y = 0, z = 0) { this.target[n]?.setFromEuler(_e.set(x, y, z)); }
  /** Hinge the elbow: bends the forearm forwards whatever the bind pose is */
  elbow(n, a) { const [, x, y] = this.body.bones[n], h = this.body.bones['h' + n.slice(1)] , dx = h[1] - x, dy = h[2] - y, l = Math.hypot(dx, dy); this.target[n].setFromAxisAngle(_v.set(dy / l, -dx / l, 0), a); }
  apply(k, dt) { const t = 1 - Math.exp(-k * dt); for (const n in this.target) this.b[n].quaternion.slerp(this.target[n], t); }
}
const _e = new THREE.Euler(), _v = new THREE.Vector3();

// ---------- humanoids ----------
const mir = p => p.map((v, i) => i ? v : -v);
function humanoid(o) {
  const { hip, chest, head, sh, el, ha, lh, kn, an } = o;
  const bones = {
    hips: [null, ...hip], chest: ['hips', ...chest], head: ['chest', ...head],
    uL: ['chest', ...sh], fL: ['uL', ...el], hL: ['fL', ...ha], uR: ['chest', ...mir(sh)], fR: ['uR', ...mir(el)], hR: ['fR', ...mir(ha)],
    tL: ['hips', ...lh], sL: ['tL', ...kn], aL: ['sL', ...an], tR: ['hips', ...mir(lh)], sR: ['tR', ...mir(kn)], aR: ['sR', ...mir(an)],
  };
  return bones;
}
export function sasquatchBody(res) {
  const sh = [0.5, 2.08, -0.02], el = [0.93, 1.6, -0.02], ha = [1.28, 1.13, 0.05], lh = [0.23, 1.17, 0], kn = [0.29, 0.66, 0.05], an = [0.3, 0.15, -0.02];
  const bones = humanoid({ hip: [0, 1.2, 0], chest: [0, 1.68, -0.02], head: [0, 2.32, 0.1], sh, el, ha, lh, kn, an });
  bones.jaw = ['head', 0, 2.42, 0.2];
  const P = [
    { bone: 'hips', a: [0, 1.18, -0.02], b: [0, 1.45, 0.02], ra: 0.36, rb: 0.38, tag: 'fur' },
    { bone: 'hips', a: [0.13, 1.1, -0.14], ra: 0.25, tag: 'fur' }, { bone: 'hips', a: [-0.13, 1.1, -0.14], ra: 0.25, tag: 'fur' },
    { bone: 'chest', a: [0, 1.6, 0.04], b: [0, 1.95, 0], ra: 0.4, rb: 0.42, tag: 'fur', k: 0.25 },
    { bone: 'chest', a: [-0.36, 2.06, -0.06], b: [0.36, 2.06, -0.06], ra: 0.29, tag: 'fur', k: 0.2 },
    { bone: 'chest', a: [0, 2.1, -0.14], b: [0, 2.28, -0.03], ra: 0.28, rb: 0.2, tag: 'fur', k: 0.2 },
    { bone: 'chest', a: [0.18, 1.93, 0.27], ra: 0.17, tag: 'chest', k: 0.12 }, { bone: 'chest', a: [-0.18, 1.93, 0.27], ra: 0.17, tag: 'chest', k: 0.12 },
  ];
  for (const s of [1, -1]) {
    const m = p => s > 0 ? p : mir(p), L = s > 0 ? 'L' : 'R';
    P.push(
      { bone: 'u' + L, a: m(sh), b: m(el), ra: 0.225, rb: 0.16, tag: 'fur', k: 0.1 },
      { bone: 'f' + L, a: m(el), b: m([1.2, 1.24, 0.03]), ra: 0.175, rb: 0.135, tag: 'fur', k: 0.05 },
      { bone: 'h' + L, a: m([1.28, 1.13, 0.05]), b: m([1.35, 1.02, 0.07]), ra: 0.115, rb: 0.11, tag: 'hand', k: 0.05 },
      ...[-0.09, -0.03, 0.03, 0.09].map(z => ({ bone: 'h' + L, a: m([1.37, 0.99, 0.07 + z]), b: m([1.42, 0.82 + Math.abs(z) * 0.3, 0.1 + z * 1.25]), ra: 0.042, rb: 0.036, tag: 'hand', k: 0.02 })),
      { bone: 'h' + L, a: m([1.27, 1.08, 0.14]), b: m([1.25, 0.95, 0.23]), ra: 0.045, rb: 0.036, tag: 'hand', k: 0.03 },
      { bone: 't' + L, a: m(lh), b: m(kn), ra: 0.265, rb: 0.185, tag: 'fur', k: 0.1 },
      { bone: 's' + L, a: m(kn), b: m([0.3, 0.2, -0.02]), ra: 0.185, rb: 0.14, tag: 'fur', k: 0.05 },
      { bone: 'a' + L, a: m([0.3, 0.13, -0.06]), b: m([0.33, 0.1, 0.33]), ra: 0.125, rb: 0.1, tag: 'foot', k: 0.06 },
      ...[-0.1, -0.04, 0.02, 0.075, 0.12].map((x, i) => ({ bone: 'a' + L, a: m([0.33 - x, 0.07, 0.43 - i * 0.0 - Math.abs(x) * 0.25]), ra: i == 4 ? 0.06 : 0.05, tag: 'hand', k: 0.02 })),
    );
  }
  // the head and the jaw are meshed on their own at a much finer resolution; the jaw is separate so the mouth can really open
  const both = p => [p, { ...p, a: mir(p.a), b: p.b && mir(p.b) }], neck = { bone: 'chest', a: [0, 2.12, -0.12], b: [0, 2.3, -0.02], ra: 0.25, rb: 0.19, tag: 'fur', k: 0.2 };
  const HD = [neck,
    { bone: 'head', a: [0, 2.56, 0.07], b: [0, 2.71, 0.03], ra: 0.23, rb: 0.19, tag: 'crest', k: 0.12 }, { bone: 'head', a: [0, 2.82, -0.02], ra: 0.12, tag: 'crest', k: 0.2 },
    { bone: 'head', a: [-0.07, 2.555, 0.215], b: [0.07, 2.555, 0.215], ra: 0.105, tag: 'face', k: 0.05 },
    ...both({ bone: 'head', a: [0.03, 2.654, 0.315], b: [0.15, 2.645, 0.25], ra: 0.041, rb: 0.038, tag: 'brow', k: 0.045 }),
    ...both({ bone: 'head', a: [0.128, 2.535, 0.245], b: [0.165, 2.57, 0.19], ra: 0.045, tag: 'face', k: 0.05 }),
    { bone: 'head', a: [0, 2.635, 0.29], b: [0, 2.545, 0.352], ra: 0.026, rb: 0.036, tag: 'face', k: 0.035 },
    { bone: 'head', a: [0, 2.522, 0.372], ra: 0.036, tag: 'nose', k: 0.025 }, ...both({ bone: 'head', a: [0.043, 2.508, 0.352], ra: 0.029, tag: 'nose', k: 0.02 }),
    { bone: 'head', a: [-0.05, 2.465, 0.29], b: [0.05, 2.465, 0.29], ra: 0.082, tag: 'face', k: 0.05 },
    ...both({ bone: 'head', a: [0, 2.428, 0.364], b: [0.092, 2.412, 0.298], ra: 0.021, rb: 0.015, tag: 'lip', k: 0.022 }),
    ...both({ bone: 'head', a: [0.232, 2.6, 0.045], b: [0.245, 2.565, 0.05], ra: 0.05, rb: 0.035, tag: 'face', k: 0.025 }),
    ...both({ bone: 'head', a: [0.088, 2.598, 0.345], ra: 0.05, k: 0.03, cut: true }), ...both({ bone: 'head', a: [0.027, 2.497, 0.398], ra: 0.0135, k: 0.012, cut: true }), ...both({ bone: 'head', a: [0.272, 2.59, 0.075], ra: 0.026, k: 0.015, cut: true }),
  ], JW = [
    ...both({ bone: 'jaw', a: [0, 2.386, 0.348], b: [0.086, 2.394, 0.288], ra: 0.021, rb: 0.015, tag: 'lip', k: 0.02 }),
    { bone: 'jaw', a: [-0.03, 2.338, 0.295], b: [0.03, 2.338, 0.295], ra: 0.05, tag: 'face', k: 0.035 },
    ...both({ bone: 'jaw', a: [0.05, 2.33, 0.24], b: [0.135, 2.4, 0.12], ra: 0.062, rb: 0.07, tag: 'beard', k: 0.05 }), { bone: 'jaw', a: [0, 2.285, 0.25], b: [0, 2.29, 0.16], ra: 0.05, rb: 0.07, tag: 'beard', k: 0.05 },
  ], fine = res * 0.45;
  const body = joinBodies([buildBody(bones, P, res), buildBody(bones, HD, fine, 0.03), buildBody(bones, JW, fine, 0.03)], { brow: 0.1, fur: 1, crest: 0.6, chest: 0.55, face: 0, nose: 0, lip: 0, beard: 0.42, hand: 0, foot: 0.45 });
  // short fur on the throat, so the chin and an open mouth are not buried
  const at = body.geo.attributes.position; for (let i = 0; i < body.n; i++) { const x = Math.abs(at.getX(i)), y = at.getY(i), z = at.getZ(i), k = clamp((z - 0.02) / 0.12) * clamp((0.36 - x) / 0.14) * clamp((y - 1.98) / 0.14); body.fur[i] *= 1 - 0.55 * k * (y < 2.45 ? 1 : 0); }
  body.armDown = 0.62;
  return body;
}
export function humanBody(res = 0.04, o = {}) {
  const fat = o.fat ?? 1;
  const sh = [0.2, 1.42, 0], el = [0.4, 1.2, 0], ha = [0.58, 1.0, 0.02], lh = [0.1, 0.88, 0], kn = [0.12, 0.48, 0.01], an = [0.12, 0.09, 0];
  const bones = humanoid({ hip: [0, 0.92, 0], chest: [0, 1.15, 0], head: [0, 1.52, 0.01], sh, el, ha, lh, kn, an });
  const P = [
    { bone: 'hips', a: [-0.05, 0.92, 0], b: [0.05, 0.92, 0], ra: 0.135 * fat, tag: 'pants', k: 0.06 },
    { bone: 'chest', a: [0, 1.08, 0.02 * fat], b: [0, 1.3, 0], ra: 0.145 * fat, rb: 0.15, tag: 'shirt', k: 0.08 },
    { bone: 'chest', a: [-0.12, 1.39, 0], b: [0.12, 1.39, 0], ra: 0.085, tag: 'shirt', k: 0.08 },
    { bone: 'head', a: [0, 1.46, 0], b: [0, 1.55, 0.01], ra: 0.055, tag: 'skin', k: 0.03 },
    { bone: 'head', a: [0, 1.66, 0.02], b: [0, 1.74, 0.01], ra: 0.125, rb: 0.135, tag: 'skin', k: 0.04 },
    { bone: 'head', a: [0, 1.67, 0.155], ra: 0.026, tag: 'skin', k: 0.03 },
    { bone: 'head', a: [0.135, 1.68, 0.01], ra: 0.03, tag: 'skin', k: 0.02 }, { bone: 'head', a: [-0.135, 1.68, 0.01], ra: 0.03, tag: 'skin', k: 0.02 },
    { bone: 'head', a: [0, 1.78, -0.015], ra: 0.142, tag: 'hair', k: 0.02 }, { bone: 'head', a: [0, 1.7, -0.06], ra: 0.12, tag: 'hair', k: 0.02 },
  ];
  if (o.long) P.push({ bone: 'head', a: [0, 1.66, -0.1], b: [0, 1.46, -0.12], ra: 0.09, rb: 0.05, tag: 'hair', k: 0.05 });
  if (o.beard) P.push({ bone: 'head', a: [0, 1.6, 0.1], b: [0, 1.5, 0.11], ra: 0.07, rb: 0.04, tag: 'hair', k: 0.03 });
  if (o.pack) P.push({ bone: 'chest', a: [0, 1.12, -0.24], b: [0, 1.38, -0.22], ra: 0.13, rb: 0.12, tag: 'pack', k: 0.02 });
  for (const s of [1, -1]) {
    const m = p => s > 0 ? p : mir(p), L = s > 0 ? 'L' : 'R';
    P.push(
      { bone: 'u' + L, a: m(sh), b: m([0.32, 1.29, 0]), ra: 0.068, rb: 0.062, tag: 'shirt', k: 0.05 }, { bone: 'u' + L, a: m([0.3, 1.31, 0]), b: m(el), ra: 0.05, rb: 0.045, tag: 'skin', k: 0.015 },
      { bone: 'f' + L, a: m(el), b: m(ha), ra: 0.046, rb: 0.036, tag: 'skin', k: 0.02 }, { bone: 'h' + L, a: m(ha), b: m([0.64, 0.92, 0.03]), ra: 0.05, rb: 0.045, tag: 'skin', k: 0.02 },
      { bone: 't' + L, a: m(lh), b: m(kn), ra: 0.09 * fat, rb: 0.068, tag: 'pants', k: 0.03 }, { bone: 's' + L, a: m(kn), b: m([0.12, 0.14, 0]), ra: 0.066, rb: 0.055, tag: 'pants', k: 0.02 },
      { bone: 'a' + L, a: m([0.12, 0.06, -0.02]), b: m([0.13, 0.055, 0.13]), ra: 0.06, rb: 0.058, tag: 'shoes', k: 0.02 },
    );
  }
  const b = buildBody(bones, P, res); b.armDown = 0.55; return b;
}
// ---------- quadrupeds ----------
export function quadBody(o) {
  const { h, len, r, leg = 0.07, neck = [0.25, 0.25], hr = 0.15, snout = 0.2, res = 0.05 } = o;
  const by = h, fz = len / 2, hz = fz + neck[1], hy = by + neck[0];
  const bones = { body: [null, 0, by, 0], head: ['body', 0, by + neck[0] * 0.3, fz * 0.9], tail: ['body', 0, by + r * 0.4, -fz - r * 0.6] };
  for (const [n, s, z] of [['fl', 1, 1], ['fr', -1, 1], ['bl', 1, -1], ['br', -1, -1]]) { bones[n] = ['body', s * r * 0.55, by - r * 0.2, z * fz * 0.85]; bones[n + 'k'] = [n, s * r * 0.55, by * 0.48, z * fz * 0.85]; }
  const P = [
    { bone: 'body', a: [0, by, -fz], b: [0, by + (o.hump || 0), fz * 0.7], ra: r * (o.butt || 1), rb: r, tag: 'body', k: 0.1 },
    { bone: 'body', a: [0, by - r * 0.35, -fz * 0.5], b: [0, by - r * 0.35, fz * 0.5], ra: r * 0.72, tag: 'belly', k: 0.08 },
    { bone: 'head', a: [0, by + 0.03, fz * 0.85], b: [0, hy - 0.02, hz - 0.03], ra: r * 0.72, rb: hr * (o.nk || 0.8), tag: 'body', k: 0.1 },
    { bone: 'head', a: [0, hy, hz], ra: hr, tag: 'body', k: 0.06 },
    { bone: 'head', a: [0, hy - hr * 0.3, hz + hr * 0.5], b: [0, hy - hr * 0.42, hz + snout], ra: hr * 0.62, rb: hr * 0.42, tag: 'snout', k: 0.04 },
    { bone: 'head', a: [0, hy - hr * 0.22, hz + snout + hr * 0.32], ra: hr * 0.2, tag: 'nose', k: 0.015 },
  ];
  for (const s of [1, -1]) {
    const ear = o.ear || [0.8, 0.9, 0.35];
    P.push({ bone: 'head', a: [s * hr * 0.6, hy + hr * 0.6, hz - 0.02], b: [s * hr * ear[0] * 1.15, hy + hr * (ear[1] + 0.25), hz - 0.03], ra: hr * ear[2], rb: hr * ear[2] * 0.7, tag: 'body', k: 0.03 });
    if (o.antlers) {
      P.push({ bone: 'head', a: [s * 0.05, hy + hr * 0.8, hz - 0.03], b: [s * 0.28, hy + 0.45, hz - 0.12], ra: 0.026, rb: 0.022, tag: 'horn', k: 0.02 }, { bone: 'head', a: [s * 0.28, hy + 0.45, hz - 0.12], b: [s * 0.22, hy + 0.72, hz], ra: 0.024, rb: 0.018, tag: 'horn', k: 0.02 }, { bone: 'head', a: [s * 0.2, hy + 0.34, hz - 0.08], b: [s * 0.2, hy + 0.55, hz + 0.1], ra: 0.022, rb: 0.018, tag: 'horn', k: 0.02 });
    }
    if (o.horns) P.push({ bone: 'head', a: [s * 0.05, hy + hr * 0.7, hz], b: [s * 0.1, hy + hr + 0.16, hz - 0.12], ra: 0.03, rb: 0.022, tag: 'horn', k: 0.015 }, { bone: 'head', a: [s * 0.1, hy + hr + 0.16, hz - 0.12], b: [s * 0.13, hy + hr + 0.12, hz - 0.26], ra: 0.024, rb: 0.018, tag: 'horn', k: 0.015 });
    if (o.mask) P.push({ bone: 'head', a: [s * hr * 0.45, hy + hr * 0.1, hz + hr * 0.62], ra: hr * 0.42, tag: 'mask', k: 0.02 });
  }
  if (o.beard) P.push({ bone: 'head', a: [0, hy - hr * 0.8, hz + 0.08], b: [0, hy - hr - 0.18, hz + 0.08], ra: 0.05, rb: 0.02, tag: 'belly', k: 0.03 });
  const T = o.tail || [[0, by + r * 0.4, -fz - r * 0.7], [0, by + r * 0.5, -fz - r * 1.1], r * 0.28, r * 0.2];
  P.push({ bone: 'tail', a: T[0], b: T[1], ra: T[2], rb: T[3], tag: 'tail', k: 0.05 });
  if (T[4]) P.push({ bone: 'tail', a: T[1], b: T[4], ra: T[3], rb: T[5], tag: 'tail', k: 0.05 });
  for (const n of ['fl', 'fr', 'bl', 'br']) {
    const [, x, y, z] = bones[n], ky = bones[n + 'k'][2];
    P.push({ bone: n, a: [x, y, z], b: [x, ky, z], ra: leg * 1.6, rb: leg, tag: 'body', k: 0.07 }, { bone: n + 'k', a: [x, ky, z], b: [x, leg, z + 0.01], ra: leg, rb: leg * 0.85, tag: 'legs', k: 0.03 }, { bone: n + 'k', a: [x, leg * 0.7, z + leg * 0.5], ra: leg * 0.95, tag: 'hoof', k: 0.02 });
  }
  const b = buildBody(bones, P, res); b.headPos = [0, hy, hz]; b.hr = hr; return b;
}
const HL = new THREE.MeshBasicMaterial({ color: '#ffffff' });
export function eyes(r, sep, y, z, { iris = '#1a1008', white = '#fff', glow = 0, pr = 0.62 } = {}) {
  const g = new THREE.Group();
  const w = new THREE.MeshStandardMaterial({ color: white, roughness: 0.15, emissive: white, emissiveIntensity: glow }), p = new THREE.MeshStandardMaterial({ color: iris, roughness: 0.08 });
  for (const s of [1, -1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), w); e.position.set(s * sep, y, z);
    const i = new THREE.Mesh(new THREE.SphereGeometry(r * pr, 12, 8), p); i.position.set(0, 0, r * (1.12 - pr)); e.add(i); const h = new THREE.Mesh(new THREE.SphereGeometry(r * 0.17, 8, 6), HL); h.position.set(r * 0.26, r * 0.3, r * 1.04); e.add(h); g.add(e);
  }
  g.userData.white = w; return g;
}

/** Wet, veined, amber eyes. Each eyeball is a child mesh so it can glance about on its own */
export function beastEyes(r, sep, y, z) {
  const W = 1024, H = 512, draw = glow => {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), cx = W / 4, cy = H / 2, R = 92; let g;
    if (glow) { x.fillStyle = '#000'; x.fillRect(0, 0, W, H); } else {
      g = x.createRadialGradient(cx, cy, R, cx, cy, 230); g.addColorStop(0, '#a88a68'); g.addColorStop(0.4, '#6e4a34'); g.addColorStop(1, '#2c1510'); x.fillStyle = g; x.fillRect(0, 0, W, H);
      for (let i = 0; i < 46; i++) { let a = i / 46 * 6.283 + Math.random() * 0.1, d = 215; x.strokeStyle = `rgba(150,28,18,${0.15 + Math.random() * 0.35})`; x.lineWidth = 0.8 + Math.random() * 1.6; x.beginPath(); x.moveTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d); while (d > 112 + (i * 37 % 50)) { d -= 13; a += (Math.random() - 0.5) * 0.12; x.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d); } x.stroke(); }
    }
    g = x.createRadialGradient(cx, cy, 20, cx, cy, R); g.addColorStop(0, '#f0b63a'); g.addColorStop(0.45, '#c06f12'); g.addColorStop(0.8, '#6e3006'); g.addColorStop(1, '#1c0a04'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill();
    for (let i = 0; i < 150; i++) { const a = i / 150 * 6.283, q = 34 + Math.random() * 14, e = 62 + Math.random() * 24; x.strokeStyle = Math.random() < 0.5 ? 'rgba(255,224,130,.38)' : 'rgba(70,24,4,.42)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); x.lineTo(cx + Math.cos(a + 0.03) * e, cy + Math.sin(a + 0.03) * e); x.stroke(); }
    x.fillStyle = glow ? '#000' : '#050302'; x.beginPath(); x.arc(cx, cy, 36, 0, 7); x.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  };
  const m = new THREE.MeshStandardMaterial({ map: draw(0), emissiveMap: draw(1), emissive: '#ffffff', emissiveIntensity: 0.2, roughness: 0.06 }), g = new THREE.Group();
  for (const s of [1, -1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), m); e.position.set(s * sep, y, z); e.userData.s = s; g.add(e); const h = new THREE.Mesh(new THREE.SphereGeometry(r * 0.1, 8, 6), HL); h.position.set(s * sep + r * 0.3, y + r * 0.3, z + r * 0.9); g.add(h); }
  g.userData.white = m; g.userData.balls = g.children.filter(o => o.userData.s); return g;
}

// ---------- fur: instanced shells over a skinned mesh ----------
export function furMaterial(u, shells) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 });
  m.defines = { SHELLS: shells.toFixed(1) };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute float aFur; uniform float uLen; uniform vec3 uBlow; varying float vH; varying float vFur; varying vec3 vP;`)
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>
        float h = float(gl_InstanceID) / (SHELLS - 1.0); vH = h; vFur = aFur; vP = position;
        vec3 fN = normalize(objectNormal); // objectNormal is already skinned here
        vec3 dirF = normalize(fN + (vec3(0.,-.85,0.) + uBlow) * h * h);
        transformed += dirF * h * uLen * aFur;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vH; varying float vFur; varying vec3 vP; uniform vec3 uFur; uniform vec3 uTip; uniform vec3 uSkin; uniform float uTime; uniform float uDisco;
      vec3 h33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
      float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float r=0.; for(int k=0;k<8;k++){ vec3 o=vec3(k&1,(k>>1)&1,(k>>2)&1); vec3 w=mix(1.-f,f,o); r+=w.x*w.y*w.z*h33(i+o).x; } return r; }
      float crease(float d, float w){ return -exp(-d*d/(w*w)); }
      // pores, forehead furrows, crow's feet, bags under the eyes and smile lines, in metres
      float skinH(vec3 p){ float h = .0011*vn(p*170.)+.0016*vn(p*60.); if(p.y<2.25||p.z<.1) return h; vec3 q=vec3(abs(p.x),p.y,p.z); float wob=.006*vn(p*30.);
        float e = length((q.xy-vec2(.088,2.598))*vec2(1.,1.2)); float low = smoothstep(2.6,2.57,q.y);
        h += .0035*low*(crease(e-.062-wob*.5,.004)+.7*crease(e-.077-wob,.004));
        h += .003*smoothstep(.125,.15,q.x)*crease(mod(q.y*1.+wob,.018)-.009,.0035)*smoothstep(.06,.02,abs(q.y-2.59));
        h += .005*crease(q.x-(.052+(2.52-q.y)*.55)-wob*.6,.006)*smoothstep(2.41,2.44,q.y)*smoothstep(2.54,2.51,q.y);
        h += .003*crease(mod(q.y+wob*.8,.017)-.0085,.003)*smoothstep(.034,.012,q.x)*smoothstep(2.56,2.58,q.y);
        h += .0016*crease(mod(q.x+wob*.4,.011)-.0055,.002)*smoothstep(.03,.015,abs(q.y-2.407)); return h; }`)
      .replace('#include <color_fragment>', `
        vec3 q = vP*(vP.y>2.33 && abs(vP.x)<.42 ? 118. : 62.); vec3 c = floor(q); vec3 r = h33(c); float clump = vn(vP*9.);
        float len = (0.5+0.5*r.x)*(0.62+0.5*clump)*smoothstep(.02,.35,vFur);
        float d = length(fract(q)-.5-(r-.5)*.35);
        if(vH>0.001 && (vH>len || d>mix(.78,.16,vH/max(len,.01)))) discard;
        vec3 fc = mix(uFur, uTip, clamp(vH*1.05+ (clump-.5)*.5,0.,1.));
        fc *= .82+.36*r.y; fc *= mix(.34,1.12,smoothstep(0.,.85,vH));
        if(uDisco>.5) fc *= .35+1.7*(.5+.5*cos(6.283*(vP.y*.7+uTime*.6+vec3(0.,.33,.67))));
        vec3 fp = vec3(abs(vP.x), vP.y, vP.z); float onF = step(2.25,vP.y)*step(.1,vP.z);
        vec3 sk = uSkin*(.8+.4*vn(vP*38.)); sk *= .88+.24*vn(vP*vec3(150.,150.,150.));
        float eyeD = length((fp-vec3(.088,2.598,.31))*vec3(1.,1.15,.8)), lipD = abs(fp.y-(2.407-fp.x*.03)), nos = length((fp-vec3(.027,2.499,.39)));
        sk = mix(sk, sk*vec3(.42,.36,.36), onF*smoothstep(.085,.045,eyeD));                     // dark, tired sockets
        sk = mix(sk, vec3(.2,.085,.07)*(.8+.4*vn(vP*90.)), onF*smoothstep(.034,.016,lipD)*smoothstep(.11,.085,fp.x)*step(.25,vP.z)); // lips
        sk = mix(sk, sk*vec3(.5,.45,.47), onF*smoothstep(.075,.035,length((fp-vec3(.02,2.515,.375))*vec3(.9,1.2,1.)))); sk = mix(sk, vec3(.012), onF*smoothstep(.021,.012,nos)); // leathery nose, nostrils
        sk = mix(sk, sk*vec3(1.28,1.02,.95), onF*smoothstep(.07,.0,length(fp-vec3(.125,2.535,.28))));     // warmer cheeks
        diffuseColor.rgb = mix(sk, fc, smoothstep(.03,.22,vFur));`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, mix(.62,.36,onF*smoothstep(.07,.03,min(lipD*2.,length(fp-vec3(0.,2.515,.38))))), 1.-smoothstep(.03,.2,vFur));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 px = dFdx(vP), py = dFdy(vP), vx = dFdx(-vViewPosition), vy = dFdy(-vViewPosition);
        if(vFur<.25 && vH<.001){ float h0 = skinH(vP); vec2 dh = vec2(skinH(vP+px)-h0, skinH(vP+py)-h0)*(1.-vFur*4.); vec3 r1 = cross(vy,normal), r2 = cross(normal,vx); float dt = dot(vx,r1);
          normal = normalize(abs(dt)*normal - sign(dt)*(dh.x*r1+dh.y*r2)); }`);
  };
  return m;
}
export function furMesh(rig, body, u, shells) {
  const g = new THREE.InstancedBufferGeometry(); g.index = body.geo.index; g.instanceCount = shells;
  for (const k of ['position', 'normal', 'skinIndex', 'skinWeight']) g.setAttribute(k, body.geo.attributes[k]);
  g.setAttribute('aFur', new THREE.BufferAttribute(body.fur, 1));
  const m = rig.skin(g, furMaterial(u, shells)); m.receiveShadow = true; m.castShadow = false;
  // three needs an instance count of its own only for InstancedMesh; InstancedBufferGeometry carries it here
  return m;
}
