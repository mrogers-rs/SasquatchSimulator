import * as THREE from 'three';
import { Model, VMAT, SHINY, sign, canvasTex, rr, srand, rnd, clamp, mr, smooth, weld } from './util.js';
import { world, RAPIER, G, GRAV, sbox, scyl, sball, staticCol, shapeDesc } from './physics.js';
import { SITES, SKI, LAKE, height, buildTerrain, buildWater, buildGrass, buildTrees, buildSky, normalAt, pathDist } from './terrain.js';

const PI = Math.PI;
const wheels = (m, xs, z, r = 0.38) => { for (const x of xs) for (const s of [1, -1]) { m.cyl(r, r, 0.28, '#1b1b1d', [s * z, -0, x], [0, 0, PI / 2]); m.cyl(r * 0.55, r * 0.55, 0.3, '#b9bcc2', [s * z, 0, x], [0, 0, PI / 2]); } };
const car = c => { const m = new Model(); m.box(1.9, 0.62, 4.3, c, [0, -0.12, 0]); m.box(1.66, 0.62, 2.2, '#1c2733', [0, 0.44, -0.2]); m.box(1.6, 0.12, 2.0, c, [0, 0.78, -0.2]); for (const x of [-0.8, 0.8]) for (const z of [-1.15, 0.8]) m.box(0.1, 0.66, 0.12, c, [x, 0.45, z]); m.box(1.7, 0.16, 0.12, '#c8ccd2', [0, -0.28, 2.16]); m.box(1.7, 0.16, 0.12, '#c8ccd2', [0, -0.28, -2.16]); for (const s of [-1, 1]) { m.sph(0.15, '#fff6cf', [s * 0.65, 0, 2.1], [1, 1, 0.5]); m.box(0.3, 0.14, 0.08, '#c8201a', [s * 0.68, 0.02, -2.14]); } const w = new Model(); wheels(w, [-1.35, 1.35], 0.9); w.parts.forEach(g => { g.translate(0, -0.42, 0); m.parts.push(g); }); return m; };
export const CAT = {
  cooler: { n: 'Cooler', s: ['box', 0.9, 0.55, 0.55], m: 12, p: 50, f: () => new Model().box(0.9, 0.42, 0.55, '#d5352c', [0, -0.06, 0]).box(0.94, 0.14, 0.59, '#f4f1ea', [0, 0.2, 0]).tor(0.2, 0.025, '#f4f1ea', [0, 0.26, 0]) },
  table: { n: 'Picnic Table', s: ['box', 2.1, 0.85, 1.7], m: 45, p: 100, f: () => { const m = new Model(); for (let i = -2; i <= 2; i++) m.box(2.1, 0.07, 0.16, '#a86a38', [0, 0.38, i * 0.18]); for (const s of [-1, 1]) { m.box(2.1, 0.07, 0.3, '#a86a38', [0, 0.02, s * 0.7]); m.box(0.1, 0.09, 1.6, '#7c4a26', [s * 0.75, 0, 0]); for (const t of [-1, 1]) m.box(0.1, 0.95, 0.1, '#7c4a26', [s * 0.75, -0.02, t * 0.42], [t * 0.42, 0, 0]); } return m; } },
  chair: { n: 'Camp Chair', s: ['box', 0.7, 0.95, 0.65], m: 5, p: 40, f: () => { const m = new Model(); m.box(0.62, 0.06, 0.55, '#2f7fae', [0, -0.05, 0]).box(0.62, 0.6, 0.06, '#2f7fae', [0, 0.25, -0.28], [-0.15, 0, 0]); for (const x of [-0.3, 0.3]) for (const z of [-0.25, 0.25]) m.cyl(0.02, 0.02, 0.9, '#c9ccd0', [x, -0.05, z], [z * 0.5, 0, 0], 8); m.cyl(0.07, 0.055, 0.12, '#e8413a', [0.33, 0.12, 0.15], [0, 0, 0], 10); return m; } },
  tent: { n: 'Tent', s: ['box', 3, 1.7, 3.2], m: 14, p: 200, f: (c = '#e8782a') => { const m = new Model(); const g = new THREE.CylinderGeometry(0.06, 1.95, 1.75, 4, 6); g.rotateY(PI / 4); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 1.75 + 0.5, b = Math.sin(y * PI) * 0.16; p.setX(i, p.getX(i) * (1 + b * 1.6)); p.setZ(i, p.getZ(i) * (1 + b * 1.6)); } g.computeVertexNormals(); m.add(g, c); m.add(new THREE.CircleGeometry(0.62, 3), '#2a2320', [0, -0.42, 1.24], [-0.5, 0, PI / 2]); m.box(0.05, 1.3, 0.04, '#fff3d6', [0, -0.25, 1.17], [-0.52, 0, 0]); m.sph(0.09, '#fff3d6', [0, 0.88, 0]); return m; } },
  rv: { n: 'Recreational Vehicle', s: ['box', 2.7, 3, 7.4], m: 900, p: 1000, f: () => { const m = new Model(); m.box(2.6, 2.3, 5.8, '#f2ead8', [0, 0.15, -0.7]).box(2.6, 1.25, 1.8, '#f2ead8', [0, -0.45, 2.7]).box(2.45, 0.7, 1.2, '#1d2a38', [0, 0.35, 2.75], [-0.35, 0, 0]).box(2.66, 0.28, 5.84, '#d9772b', [0, -0.1, -0.7]).box(2.67, 0.12, 5.86, '#7a4a2a', [0, -0.36, -0.7]).box(2.5, 0.75, 1.7, '#f2ead8', [0, 0.95, 2.3]); for (const z of [-2.4, 0.5]) for (const s of [-1, 1]) m.box(0.06, 0.65, 1.1, '#1d2a38', [s * 1.31, 0.6, z]); m.box(0.06, 1.75, 0.8, '#e4d9bf', [1.32, -0.05, -1]); m.box(1, 0.25, 1, '#dcd6c8', [0, 1.4, -1.6]); for (const s of [-1, 1]) m.sph(0.17, '#fff6cf', [s * 0.95, -0.6, 3.6], [1, 1, 0.4]); const w = new Model(); wheels(w, [-2.2, 2.5], 1.18, 0.48); w.parts.forEach(g => { g.translate(0, -1.02, 0); m.parts.push(g); }); return m; }, mat: 1 },
  car: { n: 'Family Sedan', s: ['box', 1.95, 1.55, 4.4], m: 500, p: 600, f: (c = '#c23b2e') => car(c), mat: 1 },
  jeep: { n: 'Ranger Truck', s: ['box', 2, 1.6, 4.4], m: 550, p: 800, f: () => { const m = car('#2f5a35'); m.box(1.2, 0.16, 0.3, '#d8322a', [0, 0.92, -0.1]).box(0.55, 0.17, 0.31, '#2a62d8', [0.32, 0.93, -0.1]); return m; }, mat: 1 },
  canoe: { n: 'Canoe', s: ['box', 1, 0.6, 4.2], m: 30, p: 150, f: () => { const m = new Model(), g = new THREE.SphereGeometry(1, 20, 10, 0, PI * 2, PI / 2, PI / 2); g.scale(0.5, 0.6, 2.1); m.add(g, '#b8432b', [0, 0.28, 0]); const i = new THREE.SphereGeometry(1, 20, 10, 0, PI * 2, PI / 2, PI / 2); i.scale(0.45, 0.5, 2.0); const x = i.index.array; for (let k = 0; k < x.length; k += 3) { const t = x[k]; x[k] = x[k + 1]; x[k + 1] = t; } i.computeVertexNormals(); m.add(i, '#d9a566', [0, 0.28, 0]); for (const z of [-0.9, 0.9]) m.box(0.85, 0.05, 0.25, '#8a5a30', [0, 0.18, z]); return m; } },
  potty: { n: 'Porta-Potty', s: ['box', 1.15, 2.3, 1.15], m: 35, p: 250, f: () => new Model().box(1.1, 2.1, 1.1, '#2f86c4', [0, -0.05, 0]).box(0.85, 1.75, 0.08, '#dfe9ee', [0, -0.12, 0.56]).box(1.2, 0.16, 1.2, '#f1f4f5', [0, 1.06, 0]).cyl(0.05, 0.05, 0.4, '#7d8a90', [0.4, 1.2, -0.4]).add(new THREE.TorusGeometry(0.13, 0.05, 8, 14, PI), '#e8b33a', [0, 0.45, 0.61], [0, 0, PI / 2]).sph(0.05, '#c43', [0.32, -0.1, 0.62]) },
  boulder: { n: 'Boulder', s: ['ball', 1.05], m: 160, p: 100, f: () => { const g = weld(new THREE.IcosahedronGeometry(1.08, 4)), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + 0.05 * Math.sin(x * 5 + y * 3) * Math.cos(z * 4 - y * 2); p.setXYZ(i, x * n, y * n, z * n); } g.computeVertexNormals(); return new Model().add(g, '#7d7a76'); } },
  basketball: { n: 'Basketball', s: ['ball', 0.32], m: 3, p: 25, rest: 0.82, f: () => { const m = new Model().sph(0.32, '#e2702a', [0, 0, 0], 1, 24); for (const r of [[0, 0, 0], [PI / 2, 0, 0], [0, PI / 2, 0]]) m.tor(0.318, 0.008, '#2a1a12', [0, 0, 0], r, 30); return m; } },
  beachball: { n: 'Beach Ball', s: ['ball', 0.7], m: 2, p: 25, rest: 0.9, f: () => { const m = new Model(); ['#e8413a', '#fdf6e8', '#f2b632', '#fdf6e8', '#2f86c4', '#fdf6e8'].forEach((c, i) => m.add(new THREE.SphereGeometry(0.7, 8, 16, i * PI / 3, PI / 3), c)); return m; } },
  trash: { n: 'Trash Can', s: ['cyl', 0.38, 1], m: 9, p: 60, f: () => new Model().cyl(0.36, 0.32, 0.9, '#6f7c78', [0, -0.05, 0]).cyl(0.39, 0.39, 0.1, '#4c5754', [0, 0.42, 0]).tor(0.35, 0.02, '#59645f', [0, 0.1, 0], [PI / 2, 0, 0]).tor(0.34, 0.02, '#59645f', [0, -0.2, 0], [PI / 2, 0, 0]) },
  propane: { n: 'Propane Tank', s: ['cyl', 0.34, 0.95], m: 14, p: 300, boom: true, f: () => new Model().cyl(0.33, 0.33, 0.6, '#eef0ee', [0, -0.05, 0]).sph(0.33, '#eef0ee', [0, 0.25, 0], [1, 0.55, 1]).sph(0.33, '#eef0ee', [0, -0.35, 0], [1, 0.4, 1]).cyl(0.18, 0.18, 0.16, '#c23b2e', [0, 0.46, 0]).cyl(0.335, 0.335, 0.14, '#d8322a', [0, 0, 0]), mat: 1 },
  gnome: { n: 'Garden Gnome', s: ['cyl', 0.27, 0.95], m: 7, p: 120, f: () => new Model().cyl(0.17, 0.26, 0.42, '#2f62a8', [0, -0.25, 0]).cyl(0.265, 0.27, 0.06, '#3a2a1c', [0, -0.44, 0]).sph(0.16, '#f0b890', [0, 0.04, 0]).cone(0.18, 0.46, '#d32f2a', [0, 0.32, 0]).sph(0.15, '#f6f3ec', [0, -0.05, 0.07], [1, 1.1, 0.8]).sph(0.04, '#e08a72', [0, 0.05, 0.16]).sph(0.02, '#111', [0.06, 0.09, 0.14]).sph(0.02, '#111', [-0.06, 0.09, 0.14]) },
  crate: { n: 'Crate', s: ['box', 1, 1, 1], m: 16, p: 60, f: () => { const m = new Model().box(0.92, 0.92, 0.92, '#a9743f'); for (const a of [-0.45, 0.45]) for (const b of [-0.45, 0.45]) { m.box(0.12, 1, 0.12, '#80522a', [a, 0, b]); m.box(1, 0.12, 0.12, '#80522a', [0, a, b]); m.box(0.12, 0.12, 1, '#80522a', [a, b, 0]); } return m; } },
  grill: { n: 'BBQ Grill', s: ['box', 0.9, 1.1, 0.6], m: 18, p: 120, f: () => { const m = new Model().sph(0.42, '#1f2124', [0, 0.1, 0], [1, 0.75, 0.75]).box(1.1, 0.05, 0.4, '#8b5a30', [0, 0.12, 0]).cyl(0.03, 0.03, 0.3, '#ccc', [0, 0.32, 0.3], [0, 0, PI / 2]); for (const x of [-0.3, 0.3]) for (const z of [-0.18, 0.18]) m.cyl(0.025, 0.025, 0.65, '#999', [x, -0.25, z], [0, 0, 0], 8); return m; } },
  flamingo: { n: 'Lawn Flamingo', s: ['box', 0.35, 1.2, 0.6], m: 3, p: 80, f: () => new Model().sph(0.2, '#ff6f9f', [0, 0.1, -0.05], [0.8, 0.85, 1.4]).cyl(0.04, 0.05, 0.4, '#ff6f9f', [0, 0.32, 0.18], [0.25, 0, 0], 8).sph(0.075, '#ff7fab', [0, 0.52, 0.25]).cone(0.035, 0.14, '#2a1a12', [0, 0.49, 0.35], [PI / 2 + 0.4, 0, 0], 8).cyl(0.012, 0.012, 0.6, '#b8bcc0', [0.05, -0.32, 0], [0, 0, 0], 6).cyl(0.012, 0.012, 0.6, '#b8bcc0', [-0.05, -0.32, 0], [0, 0, 0], 6) },
  duck: { n: 'Duck', s: ['box', 0.4, 0.45, 0.6], m: 3, p: 90, quack: true, f: () => new Model().sph(0.24, '#7a5a3c', [0, -0.05, -0.03], [0.85, 0.75, 1.35]).cone(0.12, 0.25, '#5e4530', [0, 0.03, -0.36], [-PI / 2 - 0.5, 0, 0], 8).cyl(0.065, 0.085, 0.16, '#f2efe6', [0, 0.12, 0.17]).sph(0.12, '#1f6b45', [0, 0.25, 0.2]).box(0.09, 0.035, 0.15, '#e8a32a', [0, 0.23, 0.33]).sph(0.02, '#000', [0.08, 0.28, 0.27]).sph(0.02, '#000', [-0.08, 0.28, 0.27]) },
  log: { n: 'Log', s: ['cyl', 0.32, 3], m: 60, p: 40, f: () => new Model().cyl(0.32, 0.34, 3, '#59402b').cyl(0.27, 0.27, 3.02, '#c59a63') },
  tree: { n: 'Entire Tree', s: ['cyl', 0.42, 8], m: 200, p: 150 },
  bench: { n: 'Park Bench', s: ['box', 1.8, 0.9, 0.7], m: 25, p: 80, f: () => { const m = new Model(); for (const z of [-0.15, 0.03, 0.21]) m.box(1.8, 0.06, 0.15, '#3f6b46', [0, 0, z]); for (const y of [0.2, 0.38]) m.box(1.8, 0.14, 0.05, '#3f6b46', [0, y, -0.28]); for (const x of [-0.75, 0.75]) { m.box(0.08, 0.45, 0.5, '#2b2f30', [x, -0.22, 0]); m.box(0.08, 0.6, 0.07, '#2b2f30', [x, 0.2, -0.31]); } return m; } },
  pumpkin: { n: 'Pumpkin', s: ['ball', 0.38], m: 8, p: 45, f: () => { const m = new Model(); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; m.sph(0.24, '#e2761b', [Math.cos(a) * 0.16, 0, Math.sin(a) * 0.16], [1, 1.35, 1], 10); } return m.cyl(0.035, 0.05, 0.16, '#5b6b2a', [0, 0.36, 0], [0.2, 0, 0.1], 6); } },
};
const geoCache = {};
const V = new THREE.Vector3(), Q = new THREE.Quaternion();

export class World {
  constructor(scene, U, quality) {
    this.scene = scene; this.U = U; this.props = []; this.pickups = []; this.obst = []; this.tramps = []; this.cams = []; this.gnomes = []; this.felled = []; this.lights = [];
    this.T = buildTerrain(scene, U.uTime); U.tNoise = { value: this.T.noiseTex };
    this.sky = buildSky(scene, U); this.water = buildWater(scene, this.T, U);
    this.grass = buildGrass(scene, this.T, U, quality ? 115000 : 30000);
    this.trees = buildTrees(scene, U, quality ? 1 : 0.7);
    for (const t of this.trees.trees) t.col = scyl(t.x, t.y + t.h * 0.42, t.z, t.r, t.h * 0.84);
    this.rocks(); this.camp(); this.stage(); this.court(); this.town(); this.bowling(); this.denSite(); this.tower(); this.ski(); this.dock(); this.crop(); this.food(); this.scatter(); this.effects(quality);
  }
  static(model, x, z, ry = 0, y = height(x, z), mat) { const m = model.mesh ? model.mesh(mat) : model; m.position.set(x, y, z); m.rotation.y = ry; this.scene.add(m); return m; }
  addSign(text, x, z, ry, o = {}) {
    const w = o.w || 2.6, h = o.h || 1.1, y = height(x, z), g = new THREE.Group(), m = new Model(); for (const s of [-1, 1]) m.cyl(0.07, 0.08, 2.1, '#6b4a2c', [s * w * 0.4, 1, -0.08]); m.box(w + 0.12, h + 0.12, 0.1, '#4a3018', [0, 1.65, -0.03]);
    const s = sign(text, w, h, o); s.position.set(0, 1.65, 0.03); g.add(m.mesh(), s); g.position.set(x, y, z); g.rotation.y = ry; this.scene.add(g); sbox(x, y + 1.2, z, w, 2.3, 0.2, ry); return g;
  }
  prop(type, x, z, o = {}) {
    const c = CAT[type], key = type + (o.c || ''), geo = o.geo || (geoCache[key] ??= c.f(o.c).geo()), mat = o.mat || (c.mat ? SHINY : VMAT);
    const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = mesh.receiveShadow = true; this.scene.add(mesh);
    const hy = c.s[0] === 'ball' ? c.s[1] : c.s[2] / 2, y = o.y ?? height(x, z) + hy + 0.03;
    Q.setFromAxisAngle(V.set(0, 1, 0), o.ry ?? 0); if (o.q) Q.copy(o.q);
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setRotation(Q).setAngularDamping(c.s[0] === 'ball' ? 0.35 : 0.5).setLinearDamping(0.06).setCcdEnabled(c.s[0] === 'ball'));
    const col = world.createCollider(shapeDesc(o.s || c.s).setMass(c.m).setFriction(0.75).setRestitution(c.rest ?? 0.18).setCollisionGroups(G.PROP), body);
    if (!o.awake) body.sleep();
    const p = { type, def: c, mesh, body, col, home: { x, y, z, ry: o.ry ?? 0 }, r: c.s[0] === 'box' ? Math.hypot(...c.s.slice(1)) / 2 : c.s[0] === 'ball' ? c.s[1] : Math.max(c.s[1], c.s[2] / 2), hy, pv: new THREE.Vector3(), thrown: 0, fresh: 0, seed: Math.random() * 6, ...o.data };
    if (o.s) p.hy = o.s[2] / 2;
    mesh.position.set(x, y, z); mesh.quaternion.copy(Q); this.props.push(p); return p;
  }
  removeProp(p) { if (p.dead) return; p.dead = true; world.removeRigidBody(p.body); this.scene.remove(p.mesh); this.props.splice(this.props.indexOf(p), 1); }
  resetProp(p) { p.body.setTranslation(p.home, true); Q.setFromAxisAngle(V.set(0, 1, 0), p.home.ry); p.body.setRotation(Q, true); p.body.setLinvel({ x: 0, y: 0, z: 0 }, true); p.body.setAngvel({ x: 0, y: 0, z: 0 }, true); p.scored = false; p.down = false; }

  rocks() {
    const g = weld(new THREE.IcosahedronGeometry(1, 6)), p = g.attributes.position; for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); const n = 0.82 + 0.17 * Math.sin(V.x * 3.1 + V.y * 2) * Math.cos(V.z * 2.7) + 0.09 * Math.sin(V.y * 7 + V.x * 5) + 0.04 * Math.sin(V.z * 13 + V.y * 9); V.multiplyScalar(n); if (V.y < -0.4) V.y = -0.4; p.setXYZ(i, V.x, V.y, V.z); } g.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color: '#77716b', roughness: 0.95 }); mat.onBeforeCompile = s => { s.uniforms.tN = { value: this.T.noiseTex }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ; varying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz; vO=normalize(normal);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ; varying vec3 vO; uniform sampler2D tN;').replace('#include <color_fragment>', 'vec3 k=texture2D(tN,vQ.xy*.16).rgb*.5+texture2D(tN,vQ.zy*.35).rgb*.5; diffuseColor.rgb*=.45+k.r*.9; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.12,.17,.05),smoothstep(.6,.85,vO.y+(k.g-.5)*.8)*.8);'); };
    const list = []; srand(41);
    for (let i = 0, t = 0; i < 190 && t < 5000; t++) { const x = rr(-235, 235), z = rr(-235, 235), h = height(x, z); if (h < 0.5 || pathDist(x, z) < 5 || (Math.abs(x) < 22 && z < -60) || Object.values(SITES).some(s => Math.hypot(x - s.x, z - s.z) < s.r + 4)) continue; list.push([x, h, z, rr(0.4, 1) ** 2 * 3.4 + 0.3]); i++; }
    const im = new THREE.InstancedMesh(g, mat, list.length + 16), m = new THREE.Matrix4(), dn = SITES.den;
    for (let i = 0; i < 9; i++) { const a = i / 9 * 4.6 - 0.9; list.push([dn.x + Math.cos(a) * 9, dn.h - 0.5, dn.z + Math.sin(a) * 9 * -1, 4.2]); } list.push([dn.x + 1, dn.h + 4.6, dn.z - 7, 5.4]);
    list.forEach(([x, y, z, s], i) => { const ry = i * 2.4; im.setMatrixAt(i, m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(s, s * (0.75 + (i % 5) * 0.09), s * 0.9))); if (s > 0.7) { sball(x, y, z, s * 0.82); this.obst.push([x, z, s]); } });
    im.count = list.length; im.castShadow = im.receiveShadow = true; im.frustumCulled = false; this.scene.add(im);
  }
  camp() {
    const { x, z } = SITES.camp, y = height(x, z), m = new Model();
    for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283; m.sph(0.3, i % 2 ? '#7b766f' : '#676260', [Math.cos(a) * 1.15, 0.08, Math.sin(a) * 1.15], [1.1, 0.8, 0.9], 9); }
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; m.cyl(0.11, 0.13, 1.3, '#3a2619', [Math.cos(a) * 0.3, 0.42, Math.sin(a) * 0.3], [-Math.sin(a) * 0.75, 0, Math.cos(a) * 0.75], 8); }
    this.static(m, x, z); this.fire = new THREE.Vector3(x, y + 0.4, z); scyl(x, y + 0.1, z, 1.3, 0.4); this.obst.push([x, z, 2]);
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + 0.3; if (i % 2) this.prop('chair', x + Math.cos(a) * 4, z + Math.sin(a) * 4, { ry: -a - PI / 2 }); else { Q.setFromEuler(new THREE.Euler(0, -a, 0)); this.prop('bench', x + Math.cos(a) * 4.2, z + Math.sin(a) * 4.2, { ry: -a - PI / 2 }); } }
    [['#e8782a', -15, 2, 0.8], ['#2f9e8f', -11, 14, 2.2], ['#c33c54', 4, 24, 3.1], ['#e9b23a', 17, 12, 4.4], ['#5a62b8', 15, -5, 5.2]].forEach(([c, a, b, r]) => this.prop('tent', x + a, z + b, { c, ry: r }));
    for (const [a, b, r] of [[-7, 9, 0.4], [9, 7, 1.2], [-6, -9, 2]]) { this.prop('table', x + a, z + b, { ry: r }); this.prop('cooler', x + a + 1.8, z + b + 0.8, { ry: r + 0.6 }); }
    this.prop('grill', x - 9, z + 6, { ry: 1 }); this.prop('grill', x + 11, z + 5, { ry: 3 }); this.prop('propane', x - 10, z + 7.5); this.prop('propane', x + 12.4, z + 5.6);
    this.prop('rv', x - 24, z + 14, { ry: 2.0 }); this.prop('rv', x + 24, z + 20, { ry: -0.8 }); this.prop('propane', x - 20, z + 13); this.prop('car', x - 25, z - 1, { c: '#3b7ca8', ry: 1.4 }); this.prop('car', x + 26, z + 8, { c: '#d8a02a', ry: 0.4 });
    this.prop('trash', x + 6, z - 8); this.prop('trash', x - 3, z + 17);
    [[-18, -8], [-19, -10], [-17, -11]].forEach(([a, b]) => this.prop('crate', x + a, z + b, { ry: a })); this.prop('crate', x - 18, z - 9.4, { y: y + 1.6 });
    for (let i = 0; i < 5; i++) this.prop('flamingo', x - 20 + i * 1.3, z + 21 + (i % 2), { ry: i });
    this.tramp(x + 20, z + 27); this.tramp(x - 18, z + 26);
    this.addSign('CAMP WHISPERING PANTS', x - 2, z + 31, PI, { w: 4.4, h: 1.2, sub: 'Please do not feed the hairy man' });
    this.addSign('NO SASQUATCHES', x + 13, z - 14, PI * 0.9, { w: 2.6, h: 1.1, sub: 'You know who you are' });
  }
  tramp(x, z) {
    const y = height(x, z), m = new Model().tor(2.1, 0.12, '#2f62c8', [0, 0.95, 0], [PI / 2, 0, 0], 36).cyl(2.02, 2.02, 0.04, '#17181c', [0, 0.94, 0], [0, 0, 0], 32); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; m.cyl(0.06, 0.06, 1, '#b9bdc4', [Math.cos(a) * 2, 0.45, Math.sin(a) * 2], [0, 0, 0], 8); }
    const mesh = this.static(m, x, z); scyl(x, y + 0.5, z, 2.1, 0.92); this.tramps.push({ x, y: y + 0.96, z, r: 2.1, mesh, t: 0 }); this.obst.push([x, z, 2.6]);
  }
  stage() {
    const { x, z } = SITES.stage, y = height(x, z), m = new Model(), ry = 0; this.stagePos = new THREE.Vector3(x, y, z + 4);
    m.box(11, 1, 5, '#6b4526', [0, 0.5, -6]).box(11.2, 0.12, 5.2, '#94633a', [0, 1.03, -6]); for (const s of [-1, 1]) { m.box(0.3, 5, 0.3, '#4a3018', [s * 5.3, 3.4, -8.2]).box(0.3, 5, 0.3, '#4a3018', [s * 5.3, 3.4, -3.8]); m.box(1.2, 2.2, 1, '#191a1e', [s * 4.3, 2.2, -5]); for (const h of [1.6, 2.6]) m.cyl(0.38, 0.38, 0.1, '#3a3d45', [s * 4.3, h, -4.48], [PI / 2, 0, 0]); } m.box(12, 0.2, 5.6, '#7c2d2a', [0, 5.95, -6], [0.08, 0, 0]).box(10.6, 4.6, 0.15, '#33241a', [0, 3.3, -8.3]);
    this.static(m, x, z, ry); sbox(x, y + 0.55, z - 6, 11.2, 1.1, 5.2); sbox(x, y + 3.3, z - 8.3, 10.6, 5, 0.3); sbox(x, y + 5.95, z - 6, 12, 0.25, 5.6, 0, 0.08); for (const s of [-1, 1]) { sbox(x + s * 4.3, y + 2.2, z - 5, 1.2, 2.2, 1); sbox(x + s * 5.3, y + 3.4, z - 3.8, 0.3, 5, 0.3); }
    const b = sign('SQUATCH STOCK', 8, 1.3, { bg: '#1d1330', fg: '#ff9f43', font: 56 }); b.position.set(x, y + 5.15, z - 3.35); this.scene.add(b);
    const S = 8, fl = new THREE.InstancedMesh(new THREE.BoxGeometry(1.18, 0.12, 1.18), new THREE.MeshStandardMaterial({ roughness: 0.3, emissive: '#fff', emissiveIntensity: 0 }), S * S);
    fl.material.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=vColor.rgb;'); };
    const mt = new THREE.Matrix4(); for (let i = 0; i < S * S; i++) { fl.setMatrixAt(i, mt.setPosition(x + (i % S - 3.5) * 1.2, y + 0.08, z + 3 + ((i / S | 0) - 3.5) * 1.2)); fl.setColorAt(i, new THREE.Color('#888')); } fl.receiveShadow = true; fl.frustumCulled = false; this.scene.add(fl); this.floor = fl; sbox(x, y + 0.08, z + 3, 9.6, 0.12, 9.6);
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 3), new THREE.MeshStandardMaterial({ color: '#dfe6f2', metalness: 0.9, roughness: 0.15, flatShading: true, emissive: '#8890a8', emissiveIntensity: 0.3 })); ball.position.set(x, y + 7.2, z + 3); this.scene.add(ball); this.ball = ball;
    const pole = new Model(); for (const s of [-1, 1]) pole.cyl(0.09, 0.12, 8.4, '#4a3018', [s * 5.6, 4.2, 3]); pole.cyl(0.03, 0.03, 11.2, '#777', [0, 8.2, 3], [0, 0, PI / 2]); this.static(pole, x, z); for (const s of [-1, 1]) scyl(x + s * 5.6, y + 4.2, z + 3, 0.14, 8.4); this.obst.push([x, z - 6, 6.5]);
    this.danceLight = new THREE.PointLight('#ff40a0', 0, 26, 1.6); this.danceLight.position.set(x, y + 5, z + 3); this.scene.add(this.danceLight);
  }
  court() {
    const { x, z } = SITES.court, y = height(x, z); this.hoop = new THREE.Vector3(x - 8.4, y + 5.4, z);
    const t = canvasTex(512, 384, (g, W, H) => { g.fillStyle = '#4c5f6d'; g.fillRect(0, 0, W, H); for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '0,0,0'},.05)`; g.fillRect(Math.random() * W, Math.random() * H, 3, 3); } g.strokeStyle = '#f2ead8'; g.lineWidth = 5; g.strokeRect(14, 14, W - 28, H - 28); g.fillStyle = '#b8542e'; g.fillRect(14, H / 2 - 55, 150, 110); g.strokeRect(14, H / 2 - 55, 150, 110); g.beginPath(); g.arc(164, H / 2, 55, 0, 7); g.stroke(); g.beginPath(); g.arc(60, H / 2, 160, -1.35, 1.35); g.stroke(); });
    const c = new THREE.Mesh(new THREE.BoxGeometry(20, 0.24, 15), [0, 0, 1, 0, 0, 0].map(k => k ? 0 : 0).map((_, i) => new THREE.MeshStandardMaterial(i === 2 ? { map: t, roughness: 0.9 } : { color: '#46525a' }))); c.position.set(x, y + 0.02, z); c.receiveShadow = true; this.scene.add(c); sbox(x, y + 0.02, z, 20, 0.24, 15);
    const m = new Model().cyl(0.14, 0.18, 6.2, '#3a4148', [-1.3, 3.1, 0]).box(1.3, 0.14, 0.14, '#3a4148', [-0.8, 5.9, 0]).box(0.1, 1.9, 2.9, '#f6f4ee', [-0.62, 6.1, 0]).box(0.12, 0.7, 0.06, '#d8322a', [-0.6, 5.9, 0.45]).box(0.12, 0.7, 0.06, '#d8322a', [-0.6, 5.9, -0.45]).box(0.12, 0.06, 0.95, '#d8322a', [-0.6, 6.25, 0]).tor(0.55, 0.045, '#ff5a1e', [0, 5.4, 0], [PI / 2, 0, 0], 28); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; m.cyl(0.012, 0.012, 0.75, '#f4f4f4', [Math.cos(a) * 0.44, 5.03, Math.sin(a) * 0.44], [Math.sin(a + 0.6) * 0.32, 0, -Math.cos(a + 0.6) * 0.32], 4); }
    this.static(m, x - 8.4, z); scyl(x - 9.7, y + 3.1, z, 0.2, 6.2); sbox(x - 9.02, y + 6.1, z, 0.12, 1.9, 2.9);
    for (let i = 0; i < 5; i++) this.prop('basketball', x + 5, z - 3 + i * 1.5, { data: { court: true } }); this.prop('bench', x + 2, z + 9, { ry: PI }); this.prop('bench', x + 6, z + 9, { ry: PI });
    this.addSign('BIG FOOT, BIG DUNKS', x + 8, z - 9.5, 0, { w: 3, h: 1 });
  }
  house(x, z, ry, w, d, h, o) {
    const y = height(x, z), m = new Model(), wall = o.wall || '#8a5a34', dk = o.trim || '#e9dcc0', roof = o.roof || '#5a3b34';
    m.box(w + 0.6, 0.5, d + 0.6, '#7a756e', [0, 0.1, 0]); const L = Math.round(h / 0.36); for (let i = 0; i < L; i++) m.box(w, 0.35, d, i % 2 ? wall : new THREE.Color(wall).multiplyScalar(0.88).getStyle(), [0, 0.5 + i * 0.36, 0]);
    const rh = w * 0.3, sl = Math.hypot(w / 2 + 0.7, rh), an = Math.atan2(rh, w / 2 + 0.7), top = 0.4 + h; for (const s of [-1, 1]) { m.box(sl, 0.22, d + 1.4, roof, [s * (w / 4 + 0.35), top + rh / 2, 0], [0, 0, -s * an]); for (let i = 1; i < 6; i++) m.box(0.1, 0.27, d + 1.45, new THREE.Color(roof).multiplyScalar(0.78).getStyle(), [s * (w / 2 + 0.7) * i / 6, top + rh * (1 - i / 6) + 0.02, 0], [0, 0, -s * an]); }
    const tri = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, rh)]); m.add(new THREE.ExtrudeGeometry(tri, { depth: d - 0.02, bevelEnabled: false }), wall, [0, top - 0.05, -d / 2]);
    m.box(1.4, 2.4, 0.16, dk, [0, 1.55, d / 2 + 0.02]).box(1.15, 2.2, 0.18, '#3d2415', [0, 1.5, d / 2 + 0.04]).sph(0.06, '#e8c33a', [0.4, 1.5, d / 2 + 0.16]);
    for (const s of [-1, 1]) for (const q of w > 9 ? [0.24, 0.39] : [0.3]) { m.box(1.4, 1.3, 0.14, dk, [s * w * q, 1.9, d / 2 + 0.02]).box(1.15, 1.05, 0.17, '#ffd98a', [s * w * q, 1.9, d / 2 + 0.03]).box(0.06, 1.05, 0.2, dk, [s * w * q, 1.9, d / 2 + 0.03]); }
    m.box(0.9, 2.2, 0.9, '#8c4a3a', [w * 0.28, top + rh * 0.8, -d * 0.25]); this.static(m, x, z, ry);
    sbox(x, y + top / 2, z, w, top + 0.4, d, ry); const c = Math.cos(ry), sn = Math.sin(ry); for (const s of [-1, 1]) { const ox = s * (w / 4 + 0.35); Q.setFromEuler(new THREE.Euler(0, ry, 0)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -s * an)); world.createCollider(RAPIER.ColliderDesc.cuboid(sl / 2, 0.11, d / 2 + 0.7).setTranslation(x + ox * c, y + top + rh / 2, z - ox * sn).setRotation(Q).setCollisionGroups(G.STATIC)); }
    const s = sign(o.name, Math.min(w * 0.8, 6), 1, { bg: o.sbg || '#2c4a35', fg: '#ffe9b8', font: 100 }), off = d / 2 + 0.75; s.position.set(x + sn * off, y + h + 0.15, z + c * off); s.rotation.y = ry; this.scene.add(s); this.obst.push([x, z, Math.max(w, d) * 0.62]);
  }
  town() {
    const { x, z } = SITES.town, y = height(x, z);
    this.house(x - 4, z - 25, 0, 13, 9, 4.4, { name: 'BIGFOOT MUSEUM', wall: '#7d5335', roof: '#3f5a44' }); this.house(x + 21, z - 14, -0.7, 9, 8, 3.8, { name: 'RANGER STATION', wall: '#5f7050', roof: '#4a3a30' }); this.house(x - 26, z - 6, PI / 2, 10, 8, 3.8, { name: 'SQUATCH & SCONE', wall: '#b35a3c', roof: '#6d3530', sbg: '#7a2a22' });
    // roadside statue
    const s = new Model(), f = '#7b4d2c'; s.box(4.4, 1, 4.4, '#8b857c', [0, 0.5, 0]).box(3.8, 0.3, 3.8, '#a39d92', [0, 1.1, 0]); s.sph(1.15, f, [0, 4.6, 0], [1, 1.35, 0.8]).sph(1.0, f, [0, 5.7, -0.05], [1.25, 0.8, 0.85]).sph(0.68, f, [0, 7, 0.1], [0.95, 1.15, 0.95]).sph(0.45, '#caa27c', [0, 6.8, 0.5], [1, 0.9, 0.6]).sph(0.12, '#fff', [0.2, 7.1, 0.64]).sph(0.12, '#fff', [-0.2, 7.1, 0.64]).sph(0.06, '#111', [0.2, 7.1, 0.75]).sph(0.06, '#111', [-0.2, 7.1, 0.75]).box(0.5, 0.08, 0.1, '#5a1f1a', [0, 6.62, 0.78]);
    for (const q of [-1, 1]) { s.cyl(0.42, 0.34, 2.6, f, [q * 0.6, 2.5, 0]).sph(0.5, '#caa27c', [q * 0.65, 1.4, 0.35], [0.8, 0.5, 1.4]); } s.cyl(0.33, 0.27, 1.7, f, [1.6, 5.1, 0], [0, 0, 0.5]).cyl(0.27, 0.24, 1.6, f, [2, 3.8, 0.1], [-0.15, 0, 0]).sph(0.32, '#caa27c', [2, 3, 0.2]).cyl(0.33, 0.27, 1.7, f, [-1.7, 6.2, 0], [0, 0, 0.95]).cyl(0.27, 0.24, 1.6, f, [-2.4, 7.4, 0], [0, 0, 0.1]).sph(0.34, '#caa27c', [-2.5, 8.3, 0]);
    this.static(s, x + 2, z + 4); sbox(x + 2, y + 0.6, z + 4, 4.4, 1.3, 4.4); staticCol(RAPIER.ColliderDesc.capsule(2.1, 1.1), x + 2, y + 4.6, z + 4); this.obst.push([x + 2, z + 4, 3.6]);
    this.addSign('MR. FUZZLES', x + 2, z + 8, 0, { w: 2.4, h: 0.9, sub: 'Definitely not real (1987)' });
    ['#c23b2e', '#e8e2d2', '#3f8a5a', '#8a4fae'].forEach((c, i) => this.prop('car', x - 14 + i * 5.2, z + 20, { c, ry: 0.06 })); this.prop('jeep', x + 15, z - 3, { ry: 2.4 }); this.prop('rv', x + 22, z + 13, { ry: 0.2 });
    for (const [a, b] of [[-12, -17], [6, -17], [18, 2], [-18, 6]]) this.prop('trash', x + a, z + b); for (const [a, b, r] of [[-8, -3, 0], [12, 8, PI]]) this.prop('bench', x + a, z + b, { ry: r });
    for (const [a, b] of [[-18, -11], [-19, 1], [-17, 1.3]]) this.prop('table', x + a, z + b, { ry: a }); for (let i = 0; i < 7; i++) this.prop('pumpkin', x - 6 + i * 1.1, z - 18.6 + (i % 2) * 0.8); this.prop('propane', x - 20, z - 13); this.prop('propane', x + 14, z - 12); this.tramp(x - 22, z + 17);
    this.addSign('WELCOME TO PINE HOLLOW', x + 30, z + 2, PI / 2, { w: 4, h: 1.3, sub: 'Pop. 412 · Bigfoot sightings: 0' });
  }
  bowling() {
    const { x, z } = SITES.bowl, y = height(x, z); this.pins = []; let k = 0; for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) this.pins.push(this.prop('potty', x + (i - r / 2) * 2.3, z + 12 + r * 2.1, { ry: PI, data: { pin: ++k } }));
    this.bowlBalls = [-3, 0, 3].map(a => this.prop('boulder', x + a, z - 17, { data: { bowl: true } })); const m = new Model(); for (const s of [-1, 1]) m.cyl(0.25, 0.25, 34, '#7a5230', [s * 6.4, 0.12, 0], [PI / 2, 0, 0]); this.static(m, x, z); for (const s of [-1, 1]) sbox(x + s * 6.4, y + 0.15, z, 0.45, 0.5, 34);
    this.addSign('THE THRONE ROOM', x + 9, z - 13, PI, { w: 3, h: 1.1, sub: 'Porta-potty storage. No bowling.' });
  }
  denSite() { const { x, z } = SITES.den; this.den = new THREE.Vector3(x, height(x, z), z); const c = new THREE.Mesh(new THREE.CircleGeometry(2.7, 24), new THREE.MeshBasicMaterial({ color: '#0a0706' })); c.position.set(x + 1, SITES.den.h + 1.7, z - 5.3); this.scene.add(c); const m = new Model().tor(3, 0.12, '#c9b04a', [0, 0.12, 0], [PI / 2, 0, 0], 40); m.sph(0.4, '#8a6a42', [1.9, 0.15, 1.2], [1.6, 0.4, 1.2]).sph(0.4, '#8a6a42', [-1.5, 0.15, 1.8], [1.3, 0.4, 1.6]); this.static(m, x, z + 1); this.addSign('BEARS (NICE)', x - 9, z + 8, 0.4, { w: 2.2, h: 0.9 }); }
  tower() {
    const { x, z } = SITES.tower, y = height(x, z), m = new Model(), H = 15; for (const a of [-1, 1]) for (const b of [-1, 1]) { m.cyl(0.16, 0.2, H + 0.6, '#6b4a2c', [a * 2.35, H / 2, b * 2.35], [b * -0.035, 0, a * 0.035]); sbox(x + a * 2.35, y + H / 2, z + b * 2.35, 0.35, H, 0.35); }
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { m.box(5, 0.14, 0.1, '#7c5836', [0, 1.8 + i * 3.6, s * 2.4], [0, 0, i % 2 ? 0.55 : -0.55]); m.box(0.1, 0.14, 5, '#7c5836', [s * 2.4, 1.8 + i * 3.6, 0], [i % 2 ? 0.55 : -0.55, 0, 0]); }
    m.box(6.6, 0.3, 6.6, '#94633a', [0, H, 0]).box(4, 2.6, 4, '#5f7050', [0, H + 1.5, 0]).box(4.08, 1, 4.08, '#ffd98a', [0, H + 1.8, 0]).cone(4, 1.8, '#4a3a30', [0, H + 3.7, 0], [0, PI / 4, 0], 4); for (const s of [-1, 1]) m.box(s > 0 ? 6.6 : 0.1, 0.1, 0.1, '#6b4a2c', [0, H + 1.1, s * 3.2]).box(0.1, 0.1, 6.6, '#6b4a2c', [s * 3.2, H + 1.1, 0]);
    for (const s of [-1, 1]) m.box(0.1, H + 1.2, 0.1, '#c9a04a', [s * 0.6, H / 2, -3.45]); for (let i = 0; i < 30; i++) m.box(1.2, 0.08, 0.08, '#c9a04a', [0, 0.4 + i * 0.5, -3.45]); sbox(x, y + H / 2, z - 3.45, 1.7, H + 0.4, 0.14);
    this.static(m, x, z); sbox(x, y + H, z, 6.6, 0.3, 6.6); sbox(x, y + H + 1.5, z, 4, 2.8, 4); staticCol(RAPIER.ColliderDesc.cone(0.9, 2.1), x, y + H + 3.7, z); this.towerTop = new THREE.Vector3(x, y + H + 4.6, z); this.obst.push([x, z, 4]);
  }
  ski() {
    const m = new Model(), y0 = 0; for (let i = 0; i <= 8; i++) for (const s of [-1, 1]) { const z = SKI.z0 + (SKI.zl - SKI.z0) * i / 8, x = s * 9.6, y = height(x, z); m.cyl(0.06, 0.06, 2.6, '#e9e4d8', [x, y + 1.2, z], [0, 0, 0], 8); m.box(0.06, 0.7, 1.1, i % 2 ? '#d8322a' : '#2f62c8', [x, y + 2.1, z + 0.55]); }
    this.static(m, 0, 0, 0, y0); const yt = height(0, SKI.z0 - 2), a = new Model().box(0.4, 5, 0.4, '#d8322a', [-6, 2.5, 0]).box(0.4, 5, 0.4, '#d8322a', [6, 2.5, 0]).box(12.4, 1.4, 0.3, '#d8322a', [0, 5, 0]); this.static(a, 0, SKI.z0 - 2, 0, yt); sbox(-6, yt + 2.5, SKI.z0 - 2, 0.4, 5, 0.4); sbox(6, yt + 2.5, SKI.z0 - 2, 0.4, 5, 0.4);
    for (const r of [0, PI]) { const s = sign('MT. REGRET SKI JUMP', 11, 1.2, { bg: '#d8322a', fg: '#fff', font: 60 }); s.position.set(0, yt + 5, SKI.z0 - 2 + (r ? -0.17 : 0.17)); s.rotation.y = r; this.scene.add(s); }
    this.addSign('BELLY SLIDE ONLY', -13, SKI.z0 + 2, 0.5, { w: 2.4, h: 1 });
  }
  dock() {
    const m = new Model(), z0 = 40, x0 = 73, L = 24, y = 1.75; for (let i = 0; i < 40; i++) m.box(0.54, 0.12, 3, i % 3 ? '#9a6f43' : '#8a6038', [x0 + i * 0.6, y, z0]); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) m.cyl(0.15, 0.17, 7, '#5b4028', [x0 + 1 + i * 4.4, -1.3, z0 + s * 1.5], [0, 0, 0], 9); this.static(m, 0, 0, 0, 0); sbox(x0 + L / 2 - 0.3, y, z0, L, 0.14, 3);
    for (const [x, z, r] of [[70, 47, 0.3], [71, 32, 1.2], [92, 44, 1.6]]) this.prop('canoe', x, z, { ry: r, y: Math.max(height(x, z), -0.1) + 0.32 }); this.prop('beachball', 60, 36); this.prop('beachball', 62, 47); for (let i = 0; i < 3; i++) this.prop('chair', 58, 34 + i * 3, { ry: PI / 2 }); this.prop('cooler', 57, 44);
    for (let i = 0; i < 8; i++) { const a = i * 0.8; this.prop('duck', LAKE.x - 14 + Math.cos(a) * 9, LAKE.z + Math.sin(a) * 9, { y: 0.1, ry: a }); } this.addSign('LAKE MILDRED', 55, 50, -PI * 0.7, { w: 3, h: 1.1, sub: 'No lifeguard. She retired.' });
  }
  crop() {
    const { x, z } = SITES.crop, y = height(x, z); this.cropPos = new THREE.Vector3(x, y, z); const g = new THREE.Group(), m = new Model(), pts = [[0.01, 1.4], [1.4, 1.25], [2.4, 0.6], [5.6, 0.1], [5.8, -0.1], [3.4, -0.7], [0.01, -0.95]].reverse().map(p => new THREE.Vector2(...p)); m.add(new THREE.LatheGeometry(pts, 40), '#aab4c4'); const b = m.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.75, roughness: 0.25 })); g.add(b);
    const d = new THREE.Mesh(new THREE.SphereGeometry(1.9, 24, 12, 0, 7, 0, 1.6), new THREE.MeshStandardMaterial({ color: '#7dffd8', emissive: '#2affb0', emissiveIntensity: 0.7, transparent: true, opacity: 0.65, roughness: 0.1 })); d.position.y = 0.9; g.add(d); this.ufoL = []; for (let i = 0; i < 12; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffd23a' })); const a = i / 12 * 6.283; l.position.set(Math.cos(a) * 4.6, -0.42, Math.sin(a) * 4.6); g.add(l); this.ufoL.push(l); }
    const bm = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 6, 24, 32, 1, true), new THREE.MeshBasicMaterial({ color: '#6affc8', transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); bm.position.y = -12.6; g.add(bm); this.ufoBeam = bm; g.position.set(x, y + 200, z); g.visible = false; this.scene.add(g); this.ufo = g;
    this.addSign('WHEAT DID THIS', x - 25, z - 10, -0.6, { w: 2.6, h: 1, sub: 'Nothing to see. Move along.' });
  }
  food() {
    const mk = {
      hotdog: () => new Model().cyl(0.13, 0.13, 0.55, '#e0a556', [0.07, 0, 0], [PI / 2, 0, 0]).cyl(0.13, 0.13, 0.55, '#e0a556', [-0.07, 0, 0], [PI / 2, 0, 0]).cyl(0.075, 0.075, 0.68, '#b8402a', [0, 0.1, 0], [PI / 2, 0, 0]).box(0.03, 0.03, 0.55, '#f2c22a', [0, 0.18, 0]),
      donut: () => new Model().tor(0.2, 0.11, '#d99a55', [0, 0, 0]).tor(0.2, 0.1, '#ff8fc0', [0, 0, 0.035]).box(0.02, 0.06, 0.02, '#fff', [0.2, 0.05, 0.14]).box(0.02, 0.06, 0.02, '#7af', [-0.15, 0.14, 0.14]).box(0.06, 0.02, 0.02, '#fe5', [-0.1, -0.18, 0.14]),
      pie: () => new Model().cyl(0.36, 0.28, 0.14, '#cfa05a').cyl(0.31, 0.31, 0.16, '#8c2440', [0, 0.01, 0]).box(0.64, 0.04, 0.07, '#dba85c', [0, 0.1, 0]).box(0.07, 0.04, 0.64, '#dba85c', [0, 0.1, 0]),
      basket: () => new Model().box(0.6, 0.34, 0.42, '#b98546').box(0.62, 0.05, 0.44, '#d23b33', [0, 0.18, 0]).add(new THREE.TorusGeometry(0.24, 0.025, 6, 16, PI), '#8a5f2e', [0, 0.18, 0]),
      berry: () => { const m = new Model(); for (let i = 0; i < 9; i++) m.sph(0.09, i % 3 ? '#5a3fb8' : '#c22a58', [Math.cos(i * 2.4) * 0.12, (i % 4) * 0.07 - 0.1, Math.sin(i * 2.4) * 0.12], 1, 9); return m.cone(0.1, 0.1, '#4f8a3a', [0, 0.2, 0]); },
      shroom: () => new Model().cyl(0.14, 0.18, 0.4, '#f4ead2', [0, -0.1, 0]).add(new THREE.SphereGeometry(0.4, 18, 10, 0, 7, 0, 1.6), '#7a3ff0', [0, 0.06, 0]).sph(0.08, '#fff', [0.2, 0.34, 0.12]).sph(0.07, '#fff', [-0.14, 0.4, 0.05]).sph(0.06, '#fff', [0, 0.32, 0.27]).sph(0.07, '#fff', [0.02, 0.35, -0.24]),
      cone: () => { const m = new Model(); for (let r = 0; r < 6; r++) for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + r * 0.45, R = Math.sin((r + 0.8) / 6.6 * PI) * 0.2; m.sph(0.09, '#ffc53a', [Math.cos(a) * R, 0.26 - r * 0.1, Math.sin(a) * R], [1, 0.6, 1], 7); } return m; },
    };
    this.foodGeo = {}; for (const k in mk) this.foodGeo[k] = mk[k]().geo(); this.goldMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.5, roughness: 0.25, emissive: '#ffae00', emissiveIntensity: 0.45 }); this.shMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, emissive: '#6a2fe0', emissiveIntensity: 0.4 });
    const c = SITES.camp, t = SITES.town; [['hotdog', -7, 8], ['basket', 9, 8.6], ['pie', -5, -9], ['donut', 6, 13], ['hotdog', -13, 9], ['basket', 13, -1], ['donut', -9, -5], ['pie', 0, 19], ['hotdog', 18, 7], ['basket', -16, 17], ['donut', 21, 14], ['pie', 6, -5]].forEach(([k, a, b]) => this.pickup(k, c.x + a, c.z + b));
    [['donut', -18, -8], ['donut', -19, -4], ['pie', -18, 1], ['hotdog', 8, 10], ['basket', -8, -1]].forEach(([k, a, b]) => this.pickup(k, t.x + a, t.z + b)); srand(77); for (let i = 0; i < 28;) { const x = rr(-190, 190), z = rr(-170, 190), h = height(x, z); if (h > 2.5 && h < 45) { this.pickup('berry', x, z); i++; } }
    for (const [x, z] of [[-70, 10], [40, 80], [100, -30], [-30, 110], [-140, -20], [10, -60]]) this.pickup('shroom', x, z);
  }
  pickup(kind, x, z, o = {}) { const m = new THREE.Mesh(this.foodGeo[kind], kind === 'cone' ? this.goldMat : kind === 'shroom' ? this.shMat : VMAT), y = o.y ?? height(x, z) + 0.75; m.position.set(x, y, z); m.scale.setScalar(kind === 'shroom' ? 1.6 : 1.35); m.castShadow = true; this.scene.add(m); const p = { kind, mesh: m, y, t: 0, on: true, id: o.id }; this.pickups.push(p); return p; }
  scatter() {
    // trail cameras
    for (const [x, z] of [[-30, -20], [-62, -44], [40, -44], [-60, 78], [58, 72], [-88, 44], [10, 150], [74, -56]]) { const y = height(x, z), g = new THREE.Group(), m = new Model().cyl(0.09, 0.11, 2.2, '#5b4028', [0, 1.1, 0]).box(0.42, 0.55, 0.32, '#4d5a3a', [0, 2.1, 0]).cyl(0.11, 0.11, 0.1, '#111', [0, 2.2, 0.18], [PI / 2, 0, 0]).box(0.3, 0.08, 0.05, '#c9cdd2', [0, 1.98, 0.17]); g.add(m.mesh()); const l = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff2a1a' })); l.position.set(0.13, 2.33, 0.17); g.add(l); g.position.set(x, y, z); g.rotation.y = x; this.scene.add(g); this.cams.push({ g, led: l, on: true, pos: new THREE.Vector3(x, y + 2, z), t: 0 }); }
    for (const [x, z] of [[-112, 40], [22, 30], [70, 52], [-60, 40], [30, 140], [110, -60], [-30, -40]]) this.gnomes.push(this.prop('gnome', x, z, { ry: x }));
    for (const [x, z] of [[40, 10], [-40, -10], [-70, 60], [20, 100], [80, 100]]) { this.prop('log', x, z, { q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, x, PI / 2)), y: height(x, z) + 0.5 }); this.prop('boulder', x + 5, z + 4); }
    this.addSign('UP →', 9, -22, 0, { w: 1.6, h: 0.8, sub: 'Mt. Regret' });
  }
  effects(q) {
    // pooled soft particles
    const n = this.PN = q ? 900 : 450; this.pt = { i: 0, p: new Float32Array(n * 3), v: new Float32Array(n * 3), c: new Float32Array(n * 4), s: new Float32Array(n), l: new Float32Array(n), L: new Float32Array(n), g: new Float32Array(n), s0: new Float32Array(n), a0: new Float32Array(n) };
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pt.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aC', new THREE.BufferAttribute(this.pt.c, 4)); g.setAttribute('aS', new THREE.BufferAttribute(this.pt.s, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uH: { value: innerHeight } }, vertexShader: 'attribute vec4 aC; attribute float aS; uniform float uH; varying vec4 vC; void main(){ vC=aC; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=aS*uH/max(.1,-p.z); }', fragmentShader: 'varying vec4 vC; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.12,d)*vC.a; if(a<.01) discard; gl_FragColor=vec4(vC.rgb,a); }' });
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false; this.points.renderOrder = 5; this.scene.add(this.points); this.fireLight = new THREE.PointLight('#ff8a2a', 30, 30, 1.7); this.fireLight.position.copy(this.fire).y += 1.2; this.scene.add(this.fireLight);
  }
  puff(x, y, z, n, o = {}) { const P = this.pt, c = new THREE.Color(o.c || '#b8a588'), sp = o.sp ?? 3, up = o.up ?? 2; for (let k = 0; k < n; k++) { const i = P.i = (P.i + 1) % this.PN; P.p.set([x + mr(-1, 1) * (o.r ?? 0.5), y + mr(-0.3, 0.6) * (o.r ?? 0.5), z + mr(-1, 1) * (o.r ?? 0.5)], i * 3); P.v.set([mr(-1, 1) * sp, mr(0.2, 1) * up, mr(-1, 1) * sp], i * 3); if (o.rainbow) c.setHSL(Math.random(), 0.9, 0.55); const j = mr(0.8, 1.2) * (o.b ?? 1); P.c.set([c.r * j, c.g * j, c.b * j, o.a ?? 0.6], i * 4); P.s0[i] = (o.s ?? 0.7) * mr(0.6, 1.3); P.l[i] = P.L[i] = (o.life ?? 1) * mr(0.6, 1.3); P.g[i] = o.g ?? 1; P.a0[i] = o.a ?? 0.6; } }

  fell(t, dir, power) {
    if (!t.up) return null; t.up = false; this.trees.setScale(t, 0); t.col.setCollisionGroups(0);
    const g = this.trees.geos[t.kind], key = 'tree' + t.kind; if (!geoCache[key]) { geoCache[key] = g.clone(); geoCache[key].translate(0, -4, 0); }
    const s = t.s, p = this.prop('tree', t.x, t.z, { geo: geoCache[key], mat: this.trees.mat, s: ['cyl', 0.42 * s, 8 * s], y: t.y + 4 * s + 0.1, ry: t.ry, awake: true, data: { tree: t, born: performance.now() } }); p.mesh.scale.setScalar(s); p.r = 1.5; p.col.setMass(200 * s);
    const m = p.body.mass(); p.body.applyImpulseAtPoint({ x: dir.x * m * power, y: m * power * 0.25, z: dir.z * m * power }, { x: t.x, y: t.y + 5.5 * s, z: t.z }, true); this.felled.push(p); t.back = 45;
    this.puff(t.x, t.y + 1, t.z, 16, { c: '#6b4a2c', sp: 5, up: 5, s: 0.5 }); this.puff(t.x, t.y + 6 * s, t.z, 18, { c: t.kind === 2 ? '#f0a81e' : '#3d5a26', sp: 4, up: 2, r: 2, s: 0.35, g: 0.25, life: 2.2, a: 0.9 });
    while (this.felled.length > 16) { const o = this.felled.find(q => !q.held); this.felled.splice(this.felled.indexOf(o), 1); this.removeProp(o); } return p;
  }
  update(dt, t, center, game) {
    for (const p of this.props) {
      if (p.held) continue; const b = p.body; if (b.isSleeping()) { p.fresh = 0; continue; }
      const tr = b.translation(), v = b.linvel(), r = b.rotation(); p.mesh.position.set(tr.x, tr.y, tr.z); p.mesh.quaternion.set(r.x, r.y, r.z, r.w);
      const dv = Math.hypot(v.x - p.pv.x, v.y - p.pv.y, v.z - p.pv.z);
      if (tr.y < 0.1 && height(tr.x, tr.z) < 0) { const sub = clamp((0.15 - tr.y) / (p.hy * 2), 0, 1), k = Math.exp(-2.2 * dt); if (p.def.m < 150) b.setLinvel({ x: v.x * k, y: v.y * k + sub * GRAV * (p.def.quack ? 3 : 1.9) * dt, z: v.z * k }, true); else b.setLinvel({ x: v.x * k, y: v.y * k + 14 * dt, z: v.z * k }, true); b.setAngvel({ x: b.angvel().x * k, y: b.angvel().y * k, z: b.angvel().z * k }, true); if (p.pv.y < -6 && !p.wet) { game.splash(tr, p.r); } p.wet = true; }
      else p.wet = false;
      if (p.def.quack && p.wet) { const a = t * 0.25 + p.seed; b.applyImpulse({ x: Math.cos(a) * 0.05, y: 0, z: Math.sin(a) * 0.05 }, true); }
      if (dv > 5 && p.fresh > 0.05) game.propHit(p, dv, tr);
      p.pv.set(v.x, v.y, v.z); p.fresh += dt;
      if (tr.y < -40 || Math.hypot(tr.x, tr.z) > 262) p.tree ? (this.felled.splice(this.felled.indexOf(p), 1), this.removeProp(p)) : this.resetProp(p);
    }
    for (const k of this.trees.trees) if (!k.up) { k.back -= dt; if (k.back < 1 && Math.hypot(k.x - center.x, k.z - center.z) < 12) k.back = 1; if (k.back <= 1) { k.back <= 0 ? (k.up = true, k.col.setCollisionGroups(G.STATIC), this.trees.setScale(k, 1)) : this.trees.setScale(k, 1 - k.back); } }
    for (const p of this.pickups) { if (!p.on) { p.t -= dt; if (p.t <= 0 && p.kind !== 'cone') { p.on = true; p.mesh.visible = true; } continue; } p.mesh.rotation.y = t * 1.6 + p.y; p.mesh.position.y = p.y + Math.sin(t * 2.4 + p.mesh.position.x) * 0.13; }
    for (const r of this.tramps) { r.t = Math.max(0, r.t - dt); r.mesh.scale.y = 1 - Math.sin(r.t * 22) * r.t * 0.5; }
    for (const c of this.cams) if (c.on) c.led.visible = Math.sin(t * 6 + c.pos.x) > 0;
    // fire
    const f = this.fire; if (f.distanceTo(center) < 90) { if (Math.random() < dt * 45) this.puff(f.x, f.y, f.z, 1, { c: Math.random() < 0.6 ? '#ff5a10' : '#ffa826', b: 1.5, sp: 0.5, up: 3.2, s: 0.8, r: 0.3, life: 0.6, g: -0.1, a: 0.5 }); if (Math.random() < dt * 5) this.puff(f.x, f.y + 1.6, f.z, 1, { c: '#8a8580', sp: 0.4, up: 2.6, s: 2, life: 3.5, g: -0.05, a: 0.13 }); if (Math.random() < dt * 5) this.puff(f.x, f.y + 0.6, f.z, 1, { c: '#ffb040', b: 4, sp: 1.6, up: 5, s: 0.1, life: 1.8, g: 0.02, a: 1 }); }
    this.fireLight.intensity = 26 + Math.sin(t * 17) * 4 + Math.sin(t * 31) * 3;
    const P = this.pt; for (let i = 0; i < this.PN; i++) { if (P.l[i] <= 0) { P.s[i] = 0; continue; } P.l[i] -= dt; const k = clamp(P.l[i] / P.L[i]); P.v[i * 3 + 1] -= 9 * P.g[i] * dt; const d = Math.exp(-1.4 * dt); for (let a = 0; a < 3; a++) { P.v[i * 3 + a] *= d; P.p[i * 3 + a] += P.v[i * 3 + a] * dt; } P.s[i] = P.s0[i] * (1.5 - k * 0.6); P.c[i * 4 + 3] = P.a0[i] * Math.min(1, k * 2); }
    for (const a of ['position', 'aC', 'aS']) this.points.geometry.attributes[a].needsUpdate = true;
    this.water.material.uniforms.uTime.value = t; this.grass.material.uniforms.uP.value.copy(center);
  }
  disco(t, on) { this.ball.rotation.y = t; const near = on ? 1 : 0.12; this.floor.material.emissiveIntensity = on ? 0.75 : 0.08; const k = Math.floor(t * (on ? 3.6 : 0.7)); if (k !== this._k) { this._k = k; const c = new THREE.Color(); for (let i = 0; i < 64; i++) this.floor.setColorAt(i, c.setHSL(((i % 8) * 0.11 + (i / 8 | 0) * 0.17 + k * 0.13 + ((i * 7 + k * 3) % 5) * 0.2) % 1, 0.85, 0.5)); this.floor.instanceColor.needsUpdate = true; } this.danceLight.intensity = on ? 13 : 0; this.danceLight.color.setHSL((t * 0.4) % 1, 1, 0.55); }
}
