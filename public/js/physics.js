import * as THREE from 'three';
import RAPIER from '../vendor/rapier.mjs';
import { H, N, SIZE } from './terrain.js';
export { RAPIER };
export const G = { STATIC: 0x0001ffff, PROP: 0x0002000f, PLAYER: 0x00040003, RAG: 0x00080003, NONE: 0 };
export const GRAV = 25;
export let world;
export async function initPhysics() {
  await RAPIER.init(); world = new RAPIER.World({ x: 0, y: -GRAV, z: 0 });
  const h = new Float32Array((N + 1) ** 2); // rapier wants column-major: rows along z, columns along x
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) h[j + i * (N + 1)] = H[i + j * (N + 1)];
  world.createCollider(RAPIER.ColliderDesc.heightfield(N, N, h, { x: SIZE, y: 1, z: SIZE }).setFriction(0.9).setCollisionGroups(G.STATIC));
  return world;
}
const q = new THREE.Quaternion(), e = new THREE.Euler();
export function staticCol(desc, x, y, z, rx = 0, ry = 0, rz = 0) { q.setFromEuler(e.set(rx, ry, rz)); return world.createCollider(desc.setTranslation(x, y, z).setRotation(q).setFriction(0.8).setCollisionGroups(G.STATIC)); }
export const sbox = (x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) => staticCol(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2), x, y, z, rx, ry, rz);
export const scyl = (x, y, z, r, h) => staticCol(RAPIER.ColliderDesc.cylinder(h / 2, r), x, y, z);
export const sball = (x, y, z, r) => staticCol(RAPIER.ColliderDesc.ball(r), x, y, z);
export function shapeDesc(s) {
  const C = RAPIER.ColliderDesc;
  return s[0] === 'box' ? C.cuboid(s[1] / 2, s[2] / 2, s[3] / 2) : s[0] === 'cyl' ? C.cylinder(s[2] / 2, s[1]) : s[0] === 'ball' ? C.ball(s[1]) : C.capsule(s[2] / 2, s[1]);
}
const ray = { o: { x: 0, y: 0, z: 0 }, d: { x: 0, y: 0, z: 0 } };
export function raycast(o, d, max, groups = 0xffff0001, exclude) {
  const r = new RAPIER.Ray(ray.o, ray.d); r.origin = { x: o.x, y: o.y, z: o.z }; r.dir = { x: d.x, y: d.y, z: d.z };
  return world.castRayAndGetNormal(r, max, true, undefined, groups, undefined, exclude);
}
/** Rigid-body ragdoll driven from, and driving, a humanoid Rig */
const PARTS = { hips: ['chest', 0.8], chest: ['head', 0.95], head: [null, 0.7], uL: ['fL', 0.4], fL: ['hL', 0.4], uR: ['fR', 0.4], fR: ['hR', 0.4], tL: ['sL', 0.5], sL: ['aL', 0.5], tR: ['sR', 0.5], sR: ['aR', 0.5] };
const PAR = { chest: 'hips', head: 'chest', uL: 'chest', fL: 'uL', uR: 'chest', fR: 'uR', tL: 'hips', sL: 'tL', tR: 'hips', sR: 'tR' };
export class Ragdoll {
  constructor(rig, scale, vel, spin = 4) {
    this.rig = rig; this.s = scale; this.bodies = {}; rig.root.updateMatrixWorld(true);
    const B = rig.body.bones, p = new THREE.Vector3(), qq = new THREE.Quaternion(), sc = new THREE.Vector3();
    const girth = rig.body.armDown > 0.6 ? 0.2 : 0.09;
    for (const n in PARTS) {
      rig.b[n].matrixWorld.decompose(p, qq, sc);
      const bd = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z).setRotation(qq).setLinearDamping(0.12).setAngularDamping(1.6).setCcdEnabled(n === 'hips' || n === 'chest'));
      const c = PARTS[n][0], off = c ? new THREE.Vector3(B[c][1] - B[n][1], B[c][2] - B[n][2], B[c][3] - B[n][3]) : new THREE.Vector3(0, girth * 1.6, 0);
      off.multiplyScalar(scale); const len = off.length(), core = n === 'hips' || n === 'chest', r = girth * scale * (core ? 1.55 : n === 'head' ? 1.4 : 0.72);
      const cq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), off.clone().normalize());
      const cd = RAPIER.ColliderDesc.capsule(Math.max(0.01, len / 2 - r * 0.4), r).setTranslation(off.x / 2, off.y / 2, off.z / 2).setRotation(cq).setFriction(0.7).setRestitution(0.25).setCollisionGroups(G.RAG).setMass(core ? 22 * scale : 6 * scale);
      world.createCollider(cd, bd); bd.setLinvel(vel, true); bd.setAngvel({ x: (Math.random() - 0.5) * spin, y: (Math.random() - 0.5) * spin, z: (Math.random() - 0.5) * spin }, true);
      this.bodies[n] = bd;
    }
    for (const n in PAR) { const a = B[n], b = B[PAR[n]]; world.createImpulseJoint(RAPIER.JointData.spherical({ x: (a[1] - b[1]) * scale, y: (a[2] - b[2]) * scale, z: (a[3] - b[3]) * scale }, { x: 0, y: 0, z: 0 }), this.bodies[PAR[n]], this.bodies[n], true); }
    this.hips = this.bodies.hips;
  }
  each(f) { for (const n in this.bodies) f(this.bodies[n], n); }
  setVel(v) { this.each(b => b.setLinvel({ x: v.x, y: v.y, z: v.z }, true)); }
  impulse(v, k = 1) { this.each(b => { const m = b.mass() * k; b.applyImpulse({ x: v.x * m, y: v.y * m, z: v.z * m }, true); }); }
  sync() {
    const root = this.rig.root, h = this.hips.translation(), W = {}; root.quaternion.identity(); root.position.set(h.x, h.y - this.rig.rest.hips.y * this.s, h.z); this.rig.b.hips.position.copy(this.rig.rest.hips);
    for (const n in this.bodies) { const r = this.bodies[n].rotation(); W[n] = new THREE.Quaternion(r.x, r.y, r.z, r.w); const pr = PAR[n]; this.rig.b[n].quaternion.copy(pr ? W[pr].clone().invert().multiply(W[n]) : W[n]); }
  }
  float(dt) { this.each(b => { const t = b.translation(); if (t.y < 0) { const v = b.linvel(), k = Math.exp(-2.5 * dt); b.setLinvel({ x: v.x * k, y: v.y * k + Math.min(1.2, -t.y + 0.35) * GRAV * 1.6 * dt, z: v.z * k }, true); } }); }
  dispose() { this.each(b => world.removeRigidBody(b)); this.bodies = {}; }
}
