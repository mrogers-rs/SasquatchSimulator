import * as THREE from 'three';
import { clamp, lerp, damp, smooth, angDiff, Model, SHINY, VMAT, mr, pick } from './util.js';
import { sasquatchBody, Rig, beastEyes, furMesh } from './creature.js';
import { world, RAPIER, G, GRAV, raycast, Ragdoll } from './physics.js';
import { height, normalAt, maskData, SKI } from './terrain.js';
import { audio, drawFart } from './audio.js';

const V = THREE.Vector3, UP = new V(0, 1, 0), HALF = 0.72, RAD = 0.52, CY = HALF + RAD; // capsule centre height above the soles
export const HATS = {
  none: ['Au Naturel', 0], party: ['Party Hat', 'snack'], top: ['Top Hat', 'hug'], ranger: ['Ranger Hat', 'cams'], sweat: ['Sweatband', 'dunk'], hard: ['Hard Hat', 'trees'], disco: ['Rainbow Afro', 'dance'], crown: ['Royal Flush Crown', 'bowl'], goggles: ['Ski Goggles', 'ski'], bear: ['Bear Ears', 'cubs'], antenna: ['Space Bobbles', 'ufo'], goat: ['Goat Horns', 'rings'], stache: ['Human Disguise', 'yeet'],
};
export const FURS = { classic: ['Classic Bigfoot', ['#2b1509', '#83502a'], 0], ginger: ['Ginger Menace', ['#5e1c06', '#e0702a'], 5], midnight: ['Midnight', ['#0a0a12', '#3d4360'], 8], yeti: ['Off-Season Yeti', ['#8f9db0', '#f4f8ff'], 12], bubble: ['Bubblegum', ['#8a1f58', '#ff8ac8'], 16], gold: ['Solid Gold-ish', ['#7a4505', '#ffd052'], 20] };
export const hatMesh = id => {
  const m = new Model(); const P = Math.PI;
  switch (id) {
    case 'party': m.cone(0.2, 0.52, '#ff4f9a', [0, 0.26, 0]).tor(0.15, 0.02, '#ffe14a', [0, 0.14, 0], [P / 2, 0, 0]).tor(0.09, 0.02, '#4ad8ff', [0, 0.3, 0], [P / 2, 0, 0]).sph(0.07, '#ffe14a', [0, 0.54, 0]); break;
    case 'top': m.cyl(0.42, 0.42, 0.035, '#17171c', [0, 0.03, 0], [0, 0, 0], 32).cyl(0.27, 0.24, 0.5, '#17171c', [0, 0.28, 0], [0, 0, 0], 32).cyl(0.252, 0.25, 0.09, '#a8232c', [0, 0.1, 0], [0, 0, 0], 32); break;
    case 'ranger': m.cyl(0.48, 0.48, 0.03, '#8a6a42', [0, 0.02, 0], [0, 0, 0], 32).cyl(0.17, 0.26, 0.28, '#94734a', [0, 0.16, 0], [0, 0, 0], 24).cyl(0.262, 0.265, 0.06, '#3a2415', [0, 0.06, 0]).sph(0.05, '#ffd23a', [0, 0.08, 0.26]); break;
    case 'sweat': m.tor(0.265, 0.06, '#f4f4f4', [0, -0.08, 0.02], [P / 2, 0, 0], 30).tor(0.268, 0.045, '#e8413a', [0, -0.08, 0.02], [P / 2, 0, 0], 30); break;
    case 'hard': m.add(new THREE.SphereGeometry(0.32, 24, 12, 0, 7, 0, P / 2), '#ffc21a', [0, -0.06, 0]).cyl(0.4, 0.4, 0.03, '#ffc21a', [0, -0.05, 0.05], [0, 0, 0], 28).box(0.06, 0.06, 0.5, '#e0a30f', [0, 0.24, 0]); break;
    case 'disco': for (let i = 0; i < 60; i++) { const y = 1 - i / 59 * 1.5, r = Math.sqrt(1 - Math.min(1, y * y)), a = i * 2.4; if (Math.sin(a) * r > 0.55 && y < 0.35) continue; m.sph(0.15, new THREE.Color().setHSL(i / 60, 0.9, 0.55), [Math.cos(a) * r * 0.36, y * 0.32 + 0.02, Math.sin(a) * r * 0.36 - 0.05], 1, 8); } break;
    case 'crown': m.cyl(0.27, 0.24, 0.16, '#ffca3a', [0, 0.06, 0], [0, 0, 0], 28); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; m.cone(0.07, 0.18, '#ffca3a', [Math.cos(a) * 0.25, 0.22, Math.sin(a) * 0.25], [0, 0, 0], 8).sph(0.035, i % 2 ? '#ff3a5a' : '#3aa0ff', [Math.cos(a) * 0.265, 0.07, Math.sin(a) * 0.265]); } break;
    case 'goggles': m.tor(0.275, 0.035, '#1b1b22', [0, -0.24, 0.0], [P / 2, 0, 0], 30).box(0.44, 0.17, 0.12, '#1b1b22', [0, -0.25, 0.3]).box(0.38, 0.12, 0.13, '#ff8a2a', [0, -0.25, 0.315]); break;
    case 'bear': for (const s of [1, -1]) m.sph(0.13, '#6b4428', [s * 0.2, 0.02, 0], [1, 1, 0.5]).sph(0.08, '#e0a890', [s * 0.2, 0.02, 0.045], [1, 1, 0.5]); break;
    case 'antenna': m.tor(0.25, 0.02, '#c8ccd8', [0, -0.05, 0], [0, 0, 0], 24); for (const s of [1, -1]) m.cyl(0.012, 0.012, 0.4, '#c8ccd8', [s * 0.17, 0.26, 0], [0, 0, -s * 0.3], 6).sph(0.08, '#5affb0', [s * 0.23, 0.48, 0]); break;
    case 'goat': for (const s of [1, -1]) for (let i = 0; i < 9; i++) { const a = i / 8 * 2.6; m.sph(0.07 - i * 0.005, i % 2 ? '#c9b48a' : '#b39c70', [s * (0.17 + i * 0.012), 0.02 + Math.sin(a) * 0.2, -Math.cos(a) * -0.12 - 0.12 + i * -0.01], 1, 9); } break;
    case 'stache': m.add(new THREE.SphereGeometry(1, 12, 8), '#2a1a10', [0.09, -0.36, 0.42], [0, 0, -0.35], [0.12, 0.045, 0.05]).add(new THREE.SphereGeometry(1, 12, 8), '#2a1a10', [-0.09, -0.36, 0.42], [0, 0, 0.35], [0.12, 0.045, 0.05]).tor(0.075, 0.014, '#111', [0.1, -0.215, 0.38], [0, 0, 0], 20).tor(0.075, 0.014, '#111', [-0.1, -0.215, 0.38], [0, 0, 0], 20).cyl(0.01, 0.01, 0.06, '#111', [0, -0.21, 0.39], [0, 0, P / 2], 6).cyl(0.38, 0.38, 0.03, '#6b5a4a', [0, 0, 0.02], [0, 0, 0], 28).cyl(0.22, 0.26, 0.22, '#7a6856', [0, 0.11, 0], [0, 0, 0], 24).cyl(0.262, 0.265, 0.05, '#2a211a', [0, 0.04, 0]); break;
    default: return null;
  }
  return m.mesh(['crown', 'hard', 'goggles', 'antenna'].includes(id) ? SHINY : VMAT);
};

export class Player {
  constructor(game, quality) {
    this.game = game; const shells = quality ? 26 : 13, body = sasquatchBody(quality ? 0.036 : 0.05); this.bodyDef = body;
    this.fu = { uLen: { value: 0.15 }, uBlow: { value: new V() }, uFur: { value: new THREE.Color() }, uTip: { value: new THREE.Color() }, uSkin: { value: new THREE.Color('#6e4a38') }, uTime: { value: 0 }, uDisco: { value: 0 } };
    this.rig = new Rig(body, body.geo, new THREE.MeshStandardMaterial({ color: '#24130a', roughness: 1 })); this.rig.mesh.material.colorWrite = false; this.rig.mesh.material.depthWrite = false;
    furMesh(this.rig, body, this.fu, shells); this.setFur('classic');
    // face
    const hb = this.rig.b.head, hp = body.bones.head, jp = body.bones.jaw;
    const EY = 2.598 - hp[2], EZ = 0.279 - hp[3], ER = 0.044; this.eyes = beastEyes(ER, 0.088, EY, EZ); hb.add(this.eyes);
    const lidM = new THREE.MeshStandardMaterial({ color: '#46291f', roughness: 0.7 }), lid = (s, low) => { const l = new THREE.Mesh(new THREE.SphereGeometry(ER * (low ? 1.09 : 1.13), 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), lidM); l.position.set(s * 0.088, EY, EZ); l.userData = { s, low }; hb.add(l); return l; };
    this.lids = [lid(1), lid(-1), lid(1, 1), lid(-1, 1)]; this.gaze = { x: 0, y: 0, tx: 0, ty: 0, t: 0 };
    const tm = new THREE.MeshStandardMaterial({ color: '#d9c79c', roughness: 0.32 }), fang = (x, y, z, h, up, r = 0.013) => { const f = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10), tm); f.position.set(x, y, z); f.rotation.set(up ? -0.12 : Math.PI + 0.1, 0, 0); return f; }, tooth = (x, y, z) => { const f = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), tm); f.scale.set(0.0105, 0.017, 0.007); f.position.set(x, y, z); return f; };
    for (const s of [1, -1]) { hb.add(fang(s * 0.052, 2.395 - hp[2], 0.342 - hp[3], 0.062)); this.rig.b.jaw.add(fang(s * 0.069, 2.417 - jp[2], 0.338 - jp[3], 0.062, true, 0.012)); for (const x of [0.012, 0.033]) { hb.add(tooth(s * x, 2.41 - hp[2], 0.345 - x * 0.3 - hp[3])); this.rig.b.jaw.add(tooth(s * x, 2.398 - jp[2], 0.33 - x * 0.3 - jp[3])); } }
    const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 10), new THREE.MeshStandardMaterial({ color: '#3c0a0c', roughness: 0.45 })); mouth.scale.set(1.0, 0.5, 0.85); mouth.position.set(0, 2.4 - hp[2], 0.262 - hp[3]); hb.add(mouth);
    const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), new THREE.MeshStandardMaterial({ color: '#a8404a', roughness: 0.3 })); tongue.scale.set(0.85, 0.28, 1.4); tongue.position.set(0, -0.032, 0.06); this.rig.b.jaw.add(tongue);
    this.hatPos = new THREE.Group(); this.hatPos.position.set(0, 2.88 - hp[2], 0.03 - hp[3]); hb.add(this.hatPos);
    game.scene.add(this.rig.root); this.pivot = new THREE.Group();

    const b = this.body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().lockRotations().setCcdEnabled(true).setCanSleep(false)); this.col = world.createCollider(RAPIER.ColliderDesc.capsule(HALF, RAD).setMass(320).setFriction(0).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min).setRestitution(0).setCollisionGroups(G.PLAYER), b);
    this.pos = new V(); this.vel = new V(); this.yaw = Math.PI; this.state = 'normal'; this.grounded = false; this.air = 0; this.lock = 0; this.charge = 0; this.flip = 0; this.flips = 0; this.flipLeft = 0; this.held = null; this.phase = 0; this.attackT = 0; this.roarT = 0; this.emote = null; this.jumps = 0; this.scale = 1; this.giant = 0; this.blink = 0; this.land = 0; this.takeoff = new V(); this.pend = null; this.bull = new Map(); this.stuck = 0; this.climbT = 0; this.dizzy = 0; this.n = new V(0, 1, 0);
  }
  teleport(x, z, y) { if (this.rag) this.getUp(); this.body.setTranslation({ x, y: (y ?? height(x, z)) + CY * this.scale + 0.1, z }, true); this.body.setLinvel({ x: 0, y: 0, z: 0 }, true); this.vel.set(0, 0, 0); this.sync(); this.air = 0; this.takeoff.copy(this.pos); }
  setHat(id) { this.hat = id; this.hatPos.clear(); const m = hatMesh(id); if (m) this.hatPos.add(m); }
  setFur(id) { this.fur = id; const c = FURS[id][1]; this.fu.uFur.value.set(c[0]); this.fu.uTip.value.set(c[1]); }
  get disguised() { return this.hat === 'stache'; }
  sync() { const t = this.body.translation(); this.pos.set(t.x, t.y - CY * this.scale, t.z); }
  get center() { return this.rag ? this.rag.hips.translation() : this.body.translation(); }
  headPos(o = new V()) { return this.rig.b.head.getWorldPosition(o); }
  fwd(o = new V()) { return o.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  setScale(s) { if (Math.abs(s - this.scale) < 0.004) return; const t = this.body.translation(); this.body.setTranslation({ x: t.x, y: t.y + CY * (s - this.scale), z: t.z }, true); this.scale = s; this.col.setShape(new RAPIER.Capsule(HALF * s, RAD * s)); this.col.setMass(320 * s * s); }

  // ---------- actions ----------
  jump() { this.leap(); if (!this.rag) this.body.setLinvel(this.vel, true); }
  leap() {
    if (this.rag) { this.getUp(); return; } if (this.state === 'climb') { this.state = 'normal'; this.vel.addScaledVector(this.fwd(), -9); this.vel.y = 15; this.yaw += Math.PI; this.lock = 0.15; this.climbCd = 0.35; audio.play('jump', this.pos); return; }
    this.emote = null; const g = this.game;
    if (this.charge > 0.12 && this.grounded) { // mega leap
      const c = this.charge; this.vel.y = 17 + c * 23; const f = this.input.mag > 0.1 ? this.moveDir : this.fwd(); this.vel.x += f.x * (6 + c * 15); this.vel.z += f.z * (6 + c * 15); this.off(); this.charge = 0; this.jumps = 1; audio.play('mega', this.pos); g.shake(0.5 * c); g.world.puff(this.pos.x, this.pos.y + 0.2, this.pos.z, 24, { sp: 9, up: 2, s: 1.6, r: 1 }); this.shock(6, 0.6 * c); g.emit('mega', { c }); return;
    }
    if (this.grounded || this.coyote > 0 || this.swim) { this.vel.y = this.sliding ? Math.max(this.vel.y, 0) + 9 : this.swim ? 13 : 15.5; this.off(); this.jumps = 1; audio.play('jump', this.pos); g.world.puff(this.pos.x, this.pos.y, this.pos.z, 5, { sp: 3, up: 1, s: 0.8 }); }
    else if (this.jumps < 2) { this.vel.y = Math.max(this.vel.y, 0) * 0.3 + 15; if (this.input.mag > 0.1) { const s = Math.max(9, Math.hypot(this.vel.x, this.vel.z)); this.vel.x = lerp(this.vel.x, this.moveDir.x * s, 0.7); this.vel.z = lerp(this.vel.z, this.moveDir.z * s, 0.7); } this.jumps = 2; audio.play('jump', this.pos, 0.8); audio.play('whoosh', this.pos); g.world.puff(this.pos.x, this.pos.y, this.pos.z, 8, { c: '#fff', sp: 3, up: -1, s: 0.8, g: 0 }); this.flipLeft = Math.max(this.flipLeft, 1); }
  }
  off() { this.lock = 0.14; this.grounded = false; this.takeoff.copy(this.pos); this.air = 0; }
  doFlip() { if (this.flipLeft < 3) this.flipLeft++; audio.play('whoosh', this.pos); }
  smash() {
    if (this.attackT > 0.08 || this.rag) return; if (this.held) { this.throwHeld(); return; } this.emote = null; this.attackT = 0.42; this.side = !this.side; audio.play('whoosh', this.pos); audio.play('grunt', this.pos); this.hitPending = 0.13;
  }
  smashHit() {
    const g = this.game, f = this.fwd(), c = new V().copy(this.pos).addScaledVector(f, 1.5 * this.scale); c.y += 1.3 * this.scale; const R = 2.5 * this.scale; let hit = false; const sp = Math.hypot(this.vel.x, this.vel.z);
    for (const p of [...g.world.props]) { const t = p.body.translation(), d = Math.hypot(t.x - c.x, (t.y - c.y) * 0.7, t.z - c.z); if (d > R + p.r * 0.7) continue; const pow = clamp(900 / p.def.m, 8, 26) + sp * 0.5, dir = new V(t.x - this.pos.x, 0, t.z - this.pos.z).normalize().lerp(f, 0.6).normalize(); this.hitProp(p, dir, pow, 0.5); hit = true; }
    for (const n of g.npcs.list) if (n.canHit && n.pos.distanceTo(this.pos) < R + 1.2 && new V().subVectors(n.pos, this.pos).setY(0).normalize().dot(f) > 0.1) { n.knock(new V(f.x * 17, 11, f.z * 17), 'smash'); hit = true; }
    for (const t of g.world.trees.around(c.x, c.z, 1.1 * this.scale)) if (t.y < this.pos.y + 3) { g.fellTree(t, f, 5); hit = true; }
    for (const k of g.world.cams) if (k.on && Math.hypot(k.pos.x - c.x, k.pos.z - c.z) < R) { g.breakCam(k); hit = true; }
    if (hit) { g.shake(0.25); g.hitstop(0.025); audio.play('thud', this.pos); g.world.puff(c.x, c.y, c.z, 7, { c: '#fff3c0', sp: 6, up: 4, s: 0.35, g: 0.2, life: 0.35, a: 1 }); }
  }
  hitProp(p, dir, pow, lift = 0.4) { const m = p.body.mass(); p.body.wakeUp(); p.body.applyImpulse({ x: dir.x * m * pow, y: m * pow * lift, z: dir.z * m * pow }, true); const k = m * p.r * p.r * 0.5; p.body.applyTorqueImpulse({ x: dir.z * k * mr(1, 5), y: k * mr(-3, 3), z: -dir.x * k * mr(1, 5) }, true); this.game.touched(p); if (p.def.boom) this.game.explode(p); if (p.def.quack) audio.play('quack', p.body.translation()); }
  shock(R, k) {
    const g = this.game, c = this.pos; for (const p of [...g.world.props]) { const t = p.body.translation(), dx = t.x - c.x, dz = t.z - c.z, d = Math.hypot(dx, t.y - c.y, dz); if (d < R && !p.held) { const q = (1 - d / R) * k; this.hitProp(p, new V(dx, 0, dz).normalize(), 16 * q * clamp(220 / p.def.m, 0.35, 1.2), 0.9); } }
    for (const n of g.npcs.list) { const d = n.pos.distanceTo(c); if (n.canHit && d < R * 0.9) { const u = new V().subVectors(n.pos, c).setY(0).normalize().multiplyScalar(13 * k); u.y = 12 * k; n.knock(u, 'shock'); } }
  }
  fart() {
    if (this.fartT > 0 && this.fartL - this.fartT < 0.35) return; const g = this.game, s = this.scale, big = this.grounded && this.charge > 0.12 ? this.charge : 0, sbd = !big && Math.random() < 0.1, k = (1 + big * 1.2) * (s > 1.5 ? 1.35 : 1); if (big) { this.charge = 0; }
    audio.gas = sbd ? { t: 0.14, f: 330, to: 1.6, flap: [0.012, 0.014], name: 'sbd' } : drawFart(big > 0, k); const L = audio.gas.t; audio.play('fart', this.pos, sbd ? 0.35 : k); this.emote = null; this.fartT = this.fartL = Math.max(0.4, L); this.fartK = k * (sbd ? 1.7 : 1); this.fartSmell = 0.4;
    g.stat('fartN', 1); g.score(sbd ? 'SILENT BUT DEADLY' : big > 0.6 ? 'THUNDER DOWN UNDER' : this.grounded || this.rag ? 'BREAKING WIND' : 'GAS POWERED', sbd ? 150 : 40 + big * 160 | 0); if (big > 0.4) g.shake(0.5 * big);
    if (!this.grounded && !this.rag && !this.swim && this.state === 'normal' && (this.fartAir || 0) < 2) { this.fartAir = (this.fartAir || 0) + 1; const f = this.fwd(); this.vel.x += f.x * 7; this.vel.z += f.z * 7; this.vel.y = Math.max(this.vel.y, 0) * 0.6 + 11; this.body.setLinvel(this.vel, true); }
    const f = this.fwd(); for (const p of [...g.world.props]) { if (p.def.boom || p.def.m > 60 * k || p.held) continue; const t = p.body.translation(), dx = t.x - this.pos.x, dz = t.z - this.pos.z, d = Math.hypot(dx, dz); if (d < 3.6 * k && Math.abs(t.y - this.pos.y) < 3 && (dx * f.x + dz * f.z) / (d || 1) < -0.35) this.hitProp(p, new V(dx, 0, dz).normalize(), 7 * k, 0.45); }
  }
  /** runs while the gas is escaping */
  fartTick(dt) {
    if (!(this.fartT > 0)) return; const g = this.game, W = g.world, s = this.scale, k = this.fartK, f = this.fwd(), c = this.rag ? this.rag.hips.translation() : { x: this.pos.x - f.x * 0.5 * s, y: this.pos.y + 1.1 * s, z: this.pos.z - f.z * 0.5 * s }; this.fartT -= dt;
    this.fartP = (this.fartP || 0) + dt * 34; while (this.fartP > 1) { this.fartP--; const o = mr(0.2, 1.5) * k; W.puff(c.x - f.x * o, c.y + mr(-0.2, 0.2), c.z - f.z * o, 1, { c: pick(['#9dbb3c', '#b9cc58', '#7f9c30']), sp: 1.1, up: 0.9, s: 1.15 * Math.sqrt(k), r: 0.25, life: 2.3, g: -0.03, a: 0.42 }); }
    if (this.fartSmell > 0 && (this.fartSmell -= dt) <= 0) {
      const R = 7.5 * k; let said = 0; for (const n of g.npcs.list) { const d = n.pos.distanceTo(this.pos); if (d > R || n.rag && n.state !== 'held') continue; if (!n.quad && said < 2) { said++; n.say('fart'); } if (n.state !== 'held') n.scared?.(this.pos, !n.quad && d < R * 0.6 && Math.random() < 0.45); }
      if (W.fire.distanceTo(this.pos) < 5.5) { const F = W.fire; W.puff(F.x, F.y + 0.6, F.z, 44, { c: '#ff8a1e', b: 3, sp: 9, up: 13, s: 2.6, a: 0.9, life: 0.8, g: 0.1, r: 1 }); W.puff(F.x, F.y + 1, F.z, 20, { c: '#a8d83a', b: 2.5, sp: 7, up: 10, s: 1.6, a: 0.9, life: 0.9, g: 0.1 }); g.boomL.position.set(F.x, F.y + 2, F.z); g.boomL.intensity = 740; audio.play('boom', F, 0.9); g.shake(0.9); g.score('OPEN FLAME INCIDENT', 400); if (!this.rag) { const u = new V().subVectors(this.pos, F).setY(0).normalize().multiplyScalar(15); this.flop({ x: u.x, y: 17, z: u.z }); this.autoUp = 2; } }
    }
  }
  roar() {
    if (this.roarT > 0.5 || this.rag) return; this.roarT = 1.7; this.emote = null; audio.play('roar', null, 0.95); const g = this.game; g.shake(0.55); const h = this.headPos(); const f = this.fwd(); for (let i = 0; i < 5; i++) setTimeout(() => g.ring(h.clone().addScaledVector(f, 0.8), f), i * 110); g.npcs.scare(this.pos, 34); g.emit('roar', {}); for (const t of g.world.trees.around(this.pos.x, this.pos.z, 9)) g.world.puff(t.x, t.y + t.h * 0.6, t.z, 3, { c: t.kind === 2 ? '#f0a81e' : '#4a6a2c', r: 1.6, sp: 1.5, up: 0.5, s: 0.25, g: 0.12, life: 3, a: 1 });
  }
  grab() {
    if (this.rag) return; if (this.held) { this.charge > 0.05 || this.input.crouch ? this.drop() : this.throwHeld(); return; } this.emote = null; const g = this.game, f = this.fwd(), c = new V().copy(this.pos).addScaledVector(f, 1.1 * this.scale); c.y += 1 * this.scale; let best = null, bd = 1e9;
    const chk = (o, x, y, z, r, bias) => { const d = Math.hypot(x - c.x, (y - c.y) * 0.6, z - c.z) - r * 0.75; if (d < 2.3 * this.scale && d + bias < bd) { bd = d + bias; best = o; } };
    for (const p of g.world.props) { const t = p.body.translation(); chk(p, t.x, t.y, t.z, p.r, p.def.m > 300 ? 1.5 : 0); } for (const n of g.npcs.list) if (n.canGrab) chk(n, n.pos.x, n.pos.y + 0.9, n.pos.z, 0.5, n.cub ? -1.5 : -0.4);
    this.reach = 0.3; if (!best) { audio.play('whoosh', this.pos, 0.5); return; } audio.play('grunt', this.pos); this.held = best; this.holdT = 0;
    if (best.body && !best.isNPC) { best.held = true; best.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true); best.col.setCollisionGroups(0); this.holdOff = Math.min(best.hy, 2.2) + (best.def.m > 300 ? 0.5 : 0.1); if (best.type === 'tree' || best.type === 'log') this.holdOff = 0.35; if (best.def.quack) audio.play('quack', this.pos); g.touched(best); g.toastHeld(best.def.n); if (best.def.m > 400) g.score('DID YOU EVEN LIFT', 250); }
    else { best.grabbed(); g.toastHeld(best.name); }
  }
  holdPoint(o = new V()) { const s = this.scale; return o.copy(this.pos).addScaledVector(this.fwd(), (this.held?.isNPC && !this.held.quad ? 0.15 : 0.12) * s).setY(this.pos.y + (this.sliding ? 1.3 : 2.95) * s); }
  release() { const h = this.held; this.held = null; if (h && !h.isNPC) { h.held = false; h.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true); h.col.setCollisionGroups(G.PROP); h.pv.set(0, 0, 0); h.fresh = 0; } return h; }
  throwVel() { const d = this.game.cam.dir, k = 31 * (this.giant > 0 ? 1.35 : 1), v = new V(d.x, 0, d.z).normalize(); const up = clamp(d.y + 0.42, 0.12, 1.1); v.multiplyScalar(k * Math.cos(up)); v.y = k * Math.sin(up); return v.addScaledVector(this.vel, 0.6); }
  throwHeld() {
    const v = this.throwVel(), g = this.game, h = this.release(); this.yaw = Math.atan2(v.x, v.z); this.attackT = 0.4; this.throwing = true; audio.play('grunt', this.pos); audio.play('whoosh', this.pos, 1.4); if (h.isNPC) { h.thrown(v, this.pos); return; }
    const heavy = h.def.m > 300 ? 0.72 : 1; v.multiplyScalar(heavy); const f = v.clone().setY(0).normalize(), t = h.body.translation(); h.body.setTranslation({ x: t.x + f.x * 0.9, y: t.y, z: t.z + f.z * 0.9 }, true); h.body.setLinvel(v, true); const w = h.def.court ? 4 : 5; h.body.setAngvel({ x: f.z * mr(2, w), y: mr(-1, 1), z: -f.x * mr(2, w) }, true); h.thrown = 4; h.from = this.pos.clone(); g.emit('throw', { p: h }); if (h.def.boom) h.armed = true;
  }
  drop() { const h = this.release(), f = this.fwd(); if (h.isNPC) { h.thrown(new V(f.x * 2, 1, f.z * 2), this.pos, true); return; } const r = Math.min(h.r, 2) + 0.7, p = { x: this.pos.x + f.x * r, y: this.pos.y + h.hy + 0.3, z: this.pos.z + f.z * r }; h.body.setTranslation(p, true); h.body.setRotation({ x: 0, y: Math.sin(this.yaw / 2), z: 0, w: Math.cos(this.yaw / 2) }, true); h.body.setLinvel({ x: 0, y: 0, z: 0 }, true); this.reach = 0.3; }
  hug() { const h = this.held; if (h?.isNPC) { h.hugged(); this.hugT = 1.3; } }
  flop(vel) { if (this.rag) { this.getUp(); return; } if (this.held) this.drop(); this.emote = null; this.state = 'normal'; this.sliding = false; this.rig.root.updateMatrixWorld(true); this.rag = new Ragdoll(this.rig, this.scale, vel || { x: this.vel.x, y: this.vel.y + 2, z: this.vel.z }, 9); this.col.setCollisionGroups(0); this.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true); this.ragT = 0; audio.play('grunt', this.pos); this.game.emit('flop', {}); }
  getUp() { const t = this.rag.hips.translation(), v = this.rag.hips.linvel(); this.rag.dispose(); this.rag = null; this.col.setCollisionGroups(G.PLAYER); this.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true); const y = Math.max(height(t.x, t.z), t.y - 0.5); this.body.setTranslation({ x: t.x, y: y + CY * this.scale + 0.05, z: t.z }, true); this.vel.set(v.x, Math.max(v.y, 0) + 5, v.z); this.body.setLinvel(this.vel, true); this.sync(); this.lock = 0.1; this.autoUp = 0; this.takeoff.copy(this.pos); this.air = 0; this.flipLeft = 0; this.flip = 0; }

  // ---------- per frame, before the physics step ----------
  update(dt, input, camYaw) {
    this.fartTick(dt);
    this.input = input; const g = this.game, s = this.scale; this.lock -= dt; this.attackT = Math.max(0, this.attackT - dt); if (this.attackT === 0) this.throwing = false; this.roarT = Math.max(0, this.roarT - dt); this.reach = Math.max(0, (this.reach || 0) - dt); this.climbCd = (this.climbCd || 0) - dt; this.hugT = Math.max(0, (this.hugT || 0) - dt); if (this.hitPending > 0) { this.hitPending -= dt; if (this.hitPending <= 0) this.smashHit(); }
    if (this.giant > 0) { this.giant -= dt; if (this.giant <= 0) audio.play('power', this.pos, 0.5); } const ts = this.giant > 0 || g.mut.giant ? 2.3 : 1; if (this.scale !== ts && !this.rag) this.setScale(Math.abs(this.scale - ts) < 0.01 ? ts : damp(this.scale, ts, 5, dt));
    const sy = Math.sin(camYaw), cy = Math.cos(camYaw), mx = input.x, mz = input.y; this.moveDir = new V(sy * mz - cy * mx, 0, cy * mz + sy * mx); input.mag = Math.min(1, this.moveDir.length()); if (input.mag > 0.01) this.moveDir.normalize();
    if (this.rag) { this.ragT += dt; this.rag.float(dt); if (input.mag > 0.1) this.rag.impulse(this.moveDir, 9 * dt); if (this.autoUp && this.ragT > this.autoUp) this.getUp(); return; }
    this.sync(); const lv = this.body.linvel(), before = this.vel.clone(); this.vel.set(lv.x, lv.y, lv.z);
    const spB = Math.hypot(before.x, before.z), spA = Math.hypot(lv.x, lv.z); if (spB > 27 && spA < spB * 0.35 && this.state === 'normal') { this.flop({ x: -before.x * 0.25, y: 7, z: -before.z * 0.25 }); this.autoUp = 1.6; g.score('FACE FIRST', 200); g.shake(0.9); audio.play('slam', this.pos); g.emit('bonk', {}); return; }
    // ground
    const o = { x: this.pos.x, y: this.pos.y + CY * s, z: this.pos.z }, hit = world.castShape(o, { x: 0, y: 0, z: 0, w: 1 }, { x: 0, y: -1, z: 0 }, this.ballShape(s), 0, (HALF + 0.35) * s + (this.grounded ? 0.5 : 0.12), true, undefined, 0x00040003, undefined, this.body);
    const was = this.grounded, hd = hit ? hit.time_of_impact ?? hit.toi : 99, gn = this.n; if (hit) { const nn = hit.normal1; gn.set(nn.x, nn.y, nn.z); if (gn.y < 0) gn.negate(); if (gn.y < 0.4 && this.pos.y - height(this.pos.x, this.pos.z) < 0.6) normalAt(this.pos.x, this.pos.z, gn); }
    const wat = -this.pos.y, wdeep = height(this.pos.x, this.pos.z) < -1.2; this.swim = wat > 1.35 * s && wdeep;
    this.grounded = !!hit && this.lock <= 0 && gn.y > 0.42 && hd < (HALF + 0.16) * s + (was ? 0.35 : 0) && this.vel.y < 6 + spA * 0.6 && !this.swim; const relN = this.vel.dot(gn); if (this.grounded && was && relN > 5 && spA > 14) this.grounded = false; // launch off crests
    if (this.grounded) { if (!was && this.air > 0.12) this.landed(before); this.coyote = 0.12; this.jumps = 0; this.fartAir = 0; this.air = 0; } else { if (was) { this.takeoff.copy(this.pos); this.apex = this.pos.y; } this.coyote -= dt; this.air += dt; this.apex = Math.max(this.apex ?? this.pos.y, this.pos.y); }
    if (this.swim && !this.wasSwim) { if (before.y < -7) { g.splash(this.pos, 2.5 * s); if (this.air > 0.5) this.landed(before, true); } this.air = 0; this.jumps = 0; } this.wasSwim = this.swim;
    const speedF = g.mut.speed ? 1.5 : 1, sprint = input.sprint && !this.swim, dv = this.moveDir, ski = this.onSnow();
    // slide / crouch / slam
    if (input.crouch && this.grounded && !this.sliding && spA > 9.5) { this.sliding = true; audio.play('whoosh', this.pos); }
    if (this.sliding && (!input.crouch || (this.grounded && spA < 2.5) || this.swim)) { this.sliding = false; }
    if (input.crouch && this.grounded && !this.sliding && input.mag < 0.95 + 1) { this.charge = Math.min(1, this.charge + dt * 1.25); } else if (this.grounded || !input.crouch) this.charge = 0;
    if (input.crouchHit && !this.grounded && !this.swim && !this.sliding && this.air > 0.18 && this.state !== 'climb' && this.pos.y - height(this.pos.x, this.pos.z) > 3) { this.slam = true; this.vel.set(this.vel.x * 0.25, 9, this.vel.z * 0.25); audio.play('whoosh', this.pos, 1.5); this.flipLeft = 0; this.flip = 0; }
    if (this.state === 'climb') { this.climb(dt); return; }
    if (this.emote && (input.mag > 0.2 || !this.grounded)) this.emote = null;
    const v = this.vel;
    if (this.sliding) {
      if (this.grounded) { const gt = new V(0, -GRAV, 0).addScaledVector(gn, GRAV * gn.y); v.addScaledVector(gt, dt * (ski ? 1.05 : 0.95)); v.multiplyScalar(Math.exp(-(ski ? 0.05 : 0.28) * dt)); const sp = v.length(); if (input.mag > 0.1 && sp > 1) { const d = v.clone().divideScalar(sp), st = dv.clone().addScaledVector(gn, -dv.dot(gn)); d.addScaledVector(st, dt * 1.5).normalize(); v.copy(d.multiplyScalar(sp)); } const mxs = 50; if (sp > mxs) v.multiplyScalar(mxs / sp); v.addScaledVector(gn, -v.dot(gn)); if (Math.random() < dt * 40) g.world.puff(this.pos.x, this.pos.y + 0.1, this.pos.z, 1, { c: ski ? '#fff' : '#8a7a58', sp: 3, up: 3, s: 1.2, a: 0.5 }); g.emit('sliding', { d: sp * dt }); }
      else v.addScaledVector(dv, dt * 9);
    } else if (this.swim) { const t = sprint ? 13 : 8; v.x = damp(v.x, dv.x * t * input.mag * speedF, 3, dt); v.z = damp(v.z, dv.z * t * input.mag * speedF, 3, dt); v.y = damp(v.y, 0, 3, dt) + (wat - 1.75 * s) * 26 * dt + GRAV * dt; if (input.mag > 0.3 && Math.random() < dt * 14) g.world.puff(this.pos.x, 0.1, this.pos.z, 1, { c: '#dff2ff', sp: 2, up: 3, s: 0.7, a: 0.6 }); }
    else if (this.grounded) { let t = (input.crouch ? 3 : sprint ? 18.5 : 8.5 * Math.max(0.35, input.mag)) * speedF * (input.mag > 0.05 ? 1 : 0) * Math.sqrt(s); if (this.emote) t = 0; const w = clamp(wat / 1.4, 0, 0.5); t *= 1 - w; if (w > 0.1 && spA > 4 && Math.random() < dt * 20) g.world.puff(this.pos.x, 0.1, this.pos.z, 2, { c: '#dff2ff', sp: 3, up: 5, s: 0.6, a: 0.6 }); const d = dv.clone().addScaledVector(gn, -dv.dot(gn)).normalize(), k = 1 - Math.exp(-(input.mag > 0.05 ? 9 : 13) * dt); v.x = lerp(v.x, d.x * t, k); v.z = lerp(v.z, d.z * t, k); v.y = gn.y > 0.01 ? -(gn.x * v.x + gn.z * v.z) / gn.y - (hd - (HALF + 0.02) * s) * 9 : v.y; }
    else { const t = (sprint ? 19 : 10) * speedF, sp = Math.hypot(v.x, v.z), ct = Math.max(t, sp); if (input.mag > 0.05) { const k = 1 - Math.exp(-(sp > t + 2 ? 1.1 : 3) * dt); v.x = lerp(v.x, dv.x * ct, k); v.z = lerp(v.z, dv.z * ct, k); } if (this.slam) v.y -= 95 * dt; if (g.mut.moon) v.y += GRAV * 0.68 * dt; else if (v.y > 0 && !input.jump && this.jumps === 1 && this.takeoffV !== 0 && v.y < 15) v.y -= 14 * dt; if (g.levitate) v.y = damp(v.y, 6, 3, dt) + GRAV * dt; }
    if (this.grounded && !this.sliding) v.y += GRAV * dt; // rapier applies gravity again during the step
    if (v.y < -75) v.y = -75; const r = Math.hypot(this.pos.x, this.pos.z); if (r > 236) { const k = (r - 236) * 5 * dt; v.x -= this.pos.x / r * k * 6; v.z -= this.pos.z / r * k * 6; if (r > 244) g.edge(); }
    // face travel direction
    if (this.sliding ? spA > 3 : input.mag > 0.1) { const ty = this.sliding ? Math.atan2(v.x, v.z) : Math.atan2(dv.x, dv.z); this.yaw += angDiff(this.yaw, ty) * (1 - Math.exp(-(this.grounded ? 12 : 6) * dt)); }
    if (this.held && input.mag < 0.1 && this.attackT <= 0) this.yaw += angDiff(this.yaw, camYaw) * (1 - Math.exp(-4 * dt));
    this.plough(dt, spA); this.tryClimb(); for (const t of g.world.tramps) if (v.y < 2 && Math.hypot(this.pos.x - t.x, this.pos.z - t.z) < t.r && this.pos.y < t.y + 0.35 && this.pos.y > t.y - 0.8) { const b = this.slam ? 40 : clamp(Math.abs(before.y) * 0.75 + 15, 22, 34); this.slam = false; v.y = b; this.off(); this.jumps = 1; t.t = 0.5; audio.play('boing', this.pos); g.emit('tramp', {}); g.score('BOING', 50); }
    this.body.setLinvel(v, true);
  }
  ballShape(s) { if (this._bs !== s) { this._bs = s; this._b = new RAPIER.Ball(0.36 * s); } return this._b; }
  onSnow() { const i = clamp((this.pos.x / 512 + 0.5) * 512 | 0, 0, 511), j = clamp((this.pos.z / 512 + 0.5) * 512 | 0, 0, 511); return maskData[(i + j * 512) * 4 + 2] > 128 && this.pos.y - height(this.pos.x, this.pos.z) < 1; }
  plough(dt, sp) {
    const g = this.game, now = g.time; if (sp < 11 && this.scale < 1.5) return; const f = new V(this.vel.x, 0, this.vel.z).normalize(), R = 1.5 * this.scale;
    for (const t of g.world.trees.around(this.pos.x + f.x * 0.8, this.pos.z + f.z * 0.8, 1.0 * this.scale)) if (sp > 14 && t.y > this.pos.y - t.h && t.y < this.pos.y + 2) { g.fellTree(t, f, 3 + sp * 0.16); this.vel.multiplyScalar(0.94); }
    for (const p of g.world.props) { if (p.held || p.body.linvel().x ** 2 + p.body.linvel().z ** 2 > sp * sp) continue; const t = p.body.translation(), dx = t.x - this.pos.x, dz = t.z - this.pos.z, d = Math.hypot(dx, dz); if (d < R + p.r * 0.8 && Math.abs(t.y - this.pos.y - 1) < 1.6 + p.hy && (this.bull.get(p) || 0) < now) { this.bull.set(p, now + 0.5); this.hitProp(p, new V(dx, 0, dz).normalize().lerp(f, 0.65).normalize(), sp * clamp(260 / p.def.m, 0.22, 1.15), 0.38); audio.play(p.def.m > 300 ? 'metal' : 'thud', t); g.shake(0.18); break; } }
    for (const n of g.npcs.list) if (n.canHit && n.pos.distanceTo(this.pos) < R + 0.4) n.knock(new V(f.x * sp * 0.9, 8 + sp * 0.2, f.z * sp * 0.9), 'trample');
    for (const k of g.world.cams) if (k.on && k.pos.distanceTo(this.pos) < R + 1.6) g.breakCam(k);
  }
  tryClimb() { if (this.climbCd > 0 || this.held || this.slam || this.sliding || this.input.mag < 0.3 || (this.grounded && !this.input.jump)) return; const s = this.scale, o = new V(this.pos.x, this.pos.y + 1.5 * s, this.pos.z), h = raycast(o, this.moveDir, RAD * s + 0.45); if (h && Math.abs(h.normal.y) < 0.45 && Math.hypot(this.vel.x, this.vel.z) < 15) { this.state = 'climb'; this.climbN = new V(h.normal.x, 0, h.normal.z).normalize(); this.climbT = 0; this.climbY = this.pos.y; this.jumps = 0; audio.play('thud', this.pos, 0.6); this.flipLeft = 0; this.flip = 0; } }
  climb(dt) {
    const s = this.scale, inn = this.climbN.clone().negate(), o = new V(this.pos.x, this.pos.y + 1.1 * s, this.pos.z), h = raycast(o, inn, RAD * s + 1.1), g = this.game; this.climbT += dt; const up = this.input.mag > 0.1 ? this.moveDir.dot(inn) : 0;
    if (h) { const n = new V(h.normal.x, 0, h.normal.z); if (n.lengthSq() > 0.2) this.climbN.lerp(n.normalize(), 1 - Math.exp(-12 * dt)).normalize(); this.yaw += angDiff(this.yaw, Math.atan2(-this.climbN.x, -this.climbN.z)) * (1 - Math.exp(-14 * dt)); const side = new V(this.climbN.z, 0, -this.climbN.x), sd = this.input.mag > 0.1 ? this.moveDir.dot(side) : 0; const pull = ((h.timeOfImpact ?? h.toi) - RAD * s - 0.05) * 10; this.climbV = up * (this.input.sprint ? 15 : 9); this.vel.set(inn.x * pull + side.x * sd * 6, this.climbV + GRAV * dt, inn.z * pull + side.z * sd * 6); if (up < -0.3 && this.pos.y - height(this.pos.x, this.pos.z) < 0.4) this.state = 'normal'; if (this.pos.y - this.climbY > 8 && !this.climbDone) { this.climbDone = true; g.emit('climb', {}); g.score('FREE SOLO', 150); } if (up !== 0 && this.climbT % 0.36 < dt) audio.play('wood', this.pos, 0.35); }
    else { this.state = 'normal'; this.vel.copy(inn).multiplyScalar(6.5); this.vel.y = 11.5; this.climbCd = 0.3; this.climbDone = false; this.off(); this.jumps = 1; }
    this.body.setLinvel(this.vel, true); this.grounded = false; this.air = 0; this.takeoff.copy(this.pos); this.apex = this.pos.y;
  }
  landed(v, water) {
    const g = this.game, dist = Math.hypot(this.pos.x - this.takeoff.x, this.pos.z - this.takeoff.z), drop = -v.y, dy = (this.apex ?? this.pos.y) - this.pos.y; this.land = clamp(drop / 30, 0.15, 1);
    if (!water) { audio.play('thud', this.pos, clamp(drop / 18, 0.2, 1.3)); if (drop > 14) { g.world.puff(this.pos.x, this.pos.y + 0.1, this.pos.z, clamp(drop, 5, 30) | 0, { sp: 7, up: 1.6, s: 1.4, r: 0.8, c: this.onSnow() ? '#fff' : '#b09a78' }); g.shake(clamp(drop / 60, 0, 0.7)); } }
    if (this.slam) { this.slam = false; audio.play('slam', this.pos); g.shake(1); const R = clamp(6 + drop * 0.13, 7, 15) * this.scale; this.shock(R, clamp(drop / 38, 0.6, 1.5)); g.shockRing(this.pos, R); for (const t of g.world.trees.around(this.pos.x, this.pos.z, R * 0.55)) g.fellTree(t, new V(t.x - this.pos.x, 0, t.z - this.pos.z).normalize(), 4); g.score('SQUATCH SLAM', 100); g.emit('slam', {}); this.vel.set(0, 0, 0); }
    const fl = this.flips; if (fl) { g.score(fl === 1 ? 'FLIP' : `${fl}x FLIP`, 75 * fl * fl); g.emit('flips', { n: fl }); } if (this.flip > 1.2 && this.flip < 5 && !water) { this.flips = 0; this.flop({ x: this.vel.x, y: 5, z: this.vel.z }); this.autoUp = 1.4; g.score('STUCK THE LANDING (WITH FACE)', 150); } this.flips = 0; this.flipLeft = 0; this.flip = 0;
    if (dist > 28) g.score(`${dist | 0}m LEAP`, dist * 5 | 0); g.emit('land', { dist, dy, water, from: this.takeoff.clone(), v }); if (water && dy > 12) { g.score('CANNONBALL', dy * 12 | 0); g.emit('cannonball', { dy }); }
  }

  // ---------- per frame, after the physics step ----------
  animate(dt, t) {
    const R = this.rig, g = this.game, s = this.scale; this.fu.uTime.value = t; this.fu.uDisco.value = g.mut.disco ? 1 : 0; R.root.scale.setScalar(s); const hb = R.b.head; const bh = g.mut.head ? 2.1 : 1; hb.scale.setScalar(damp(hb.scale.x, bh, 6, dt)); this.blink -= dt; if (this.blink < -0.13) this.blink = mr(1.5, 5); { const cute = this.emote || this.hugT > 0 || this.giant > 0 || (this.held && this.held.cub), shut = this.blink < 0 ? 1 : this.rag ? 0.75 : this.roarT > 0 ? 0.12 : cute ? 0.24 : 0.4; this.lidA = damp(this.lidA ?? shut, shut, 30, dt); const L = this.lidA, G = this.gaze; for (const l of this.lids) l.userData.low ? l.rotation.set(Math.PI + 0.42 - L * 0.24 - (cute ? 0.18 : 0), 0, 0) : l.rotation.set(-0.72 + L * 1.02 + G.y * 0.5, 0, l.userData.s * (cute ? -0.1 : 0.2) * (1 - L * 0.6)); if ((G.t -= dt) < 0) { G.t = mr(0.4, 2.4); const c = Math.random() < 0.35; G.tx = c ? 0 : mr(-0.32, 0.32); G.ty = c ? 0 : mr(-0.12, 0.16); } G.x = damp(G.x, G.tx, 32, dt); G.y = damp(G.y, G.ty, 32, dt); for (const e of this.eyes.userData.balls) e.rotation.set(G.y, G.x - e.userData.s * 0.03, 0); } this.eyes.userData.white.emissiveIntensity = lerp(0.16, 2.2, Math.max(g.night, this.roarT > 0 ? 1 : 0)); this.land = Math.max(0, this.land - dt * 3.2);
    if (this.rag) { this.rag.sync(); const h = this.rag.hips.translation(); this.pos.set(h.x, h.y - 0.4, h.z); this.vel.copy(this.rag.hips.linvel()); this.body.setNextKinematicTranslation({ x: h.x, y: h.y, z: h.z }); R.set('jaw', 0.5); R.b.jaw.quaternion.slerp(R.target.jaw, 0.2); return; }
    this.sync(); const v = this.vel, sp = Math.hypot(v.x, v.z), A = this.bodyDef.armDown, lt = this.held, ex = Math.sin, k0 = 14; let k = k0;
    let P = { hx: 0, hy: 0, hz: 0, cx: 0.05, cy: 0, cz: 0, nx: 0, ny: 0, uL: [0, 0, -A], uR: [0, 0, A], eL: 0.35, eR: 0.35, tL: [0, 0, 0], tR: [0, 0, 0], sL: 0.06, sR: 0.06, aL: -0.03, aR: -0.03, jaw: 0, bob: 0, pitch: 0, roll: 0 };
    const run = clamp((sp - 6) / 11); if (this.flipLeft > 0 && !this.grounded) { this.flip += dt * 11.5; if (this.flip >= 6.283) { this.flip -= 6.283; this.flipLeft--; this.flips++; if (this.flipLeft === 0) this.flip = 0; } }
    if (this.state === 'climb') { this.phase += dt * (Math.abs(this.climbV || 0) * 0.85 + 0.01); const c = ex(this.phase); Object.assign(P, { cx: -0.05, hx: 0.05, nx: -0.45, uL: [-2.55 + c * 0.45, 0, -A * 0.7], uR: [-2.55 - c * 0.45, 0, A * 0.7], eL: 0.7 + c * 0.4, eR: 0.7 - c * 0.4, tL: [-0.95 - c * 0.5, 0, 0.45], tR: [-0.95 + c * 0.5, 0, -0.45], sL: 1.35 + c * 0.3, sR: 1.35 - c * 0.3 }); }
    else if (this.sliding) { P.pitch = 1.45; P.bob = -0.72; Object.assign(P, { cx: -0.25, nx: -1.0, uL: [-2.9, 0, -0.1], uR: [-2.9, 0, 0.1], eL: 0.15, eR: 0.15, tL: [0.25 + ex(t * 9) * 0.1, 0, 0.12], tR: [0.25 - ex(t * 9) * 0.1, 0, -0.12], sL: 0.4, sR: 0.4, jaw: 0.35 }); if (!this.grounded) { P.pitch = 1.2; P.uL = [-2.6, 0, 0.35]; P.uR = [-2.6, 0, -0.35]; } }
    else if (this.swim) { const m = clamp(sp / 5); this.phase += dt * (3 + sp * 0.5); const c = this.phase; P.pitch = m * 1.15; P.bob = -0.3 * m; Object.assign(P, { nx: -0.8 * m, uL: [-1.6 + 1.6 * ex(c) * m, 0, -A * 0.4], uR: [-1.6 - 1.6 * ex(c) * m, 0, A * 0.4], tL: [ex(c * 2) * 0.45, 0, 0.1], tR: [-ex(c * 2) * 0.45, 0, -0.1], sL: 0.35, sR: 0.35 }); }
    else if (!this.grounded && this.air > 0.09) {
      const up = clamp(v.y / 18, -1, 1); if (this.slam) Object.assign(P, { cx: 0.25, uL: [-0.3, 0, 0.9], uR: [-0.3, 0, -0.9], eL: 1.6, eR: 1.6, tL: [-1.5, 0, 0.5], tR: [-1.5, 0, -0.5], sL: 1.7, sR: 1.7, jaw: 0.5 });
      else if (this.flip > 0) Object.assign(P, { cx: 0.6, uL: [-1.2, 0, -A], uR: [-1.2, 0, A], eL: 1.6, eR: 1.6, tL: [-2, 0, 0.1], tR: [-2, 0, -0.1], sL: 2, sR: 2 });
      else { const w = ex(t * 9) * 0.35 * clamp(-up); Object.assign(P, { cx: 0.12 * up, nx: -up * 0.2, uL: [up > 0 ? -2.6 * up : 0.1, 0, lerp(-A, 0.75, clamp(-up * 1.6)) + w], uR: [up > 0 ? -1.2 * up : 0.1, 0, lerp(A, -0.75, clamp(-up * 1.6)) - w], tL: [-0.95 * Math.max(0, up) - 0.35, 0, 0.12], tR: [0.45 * up - 0.15, 0, -0.12], sL: 1.1 * Math.max(0.35, up), sR: 0.75, aL: 0.4, aR: 0.4, jaw: 0.25 * clamp(-up) }); P.pitch = clamp(sp / 60, 0, 0.35) * up; }
    } else if (sp > 0.8 && !this.emote) {
      const L = lerp(1.35, 1.0, run); this.phase += dt * sp * 0.62 / s * L * (run > 0.4 ? 0.86 : 1); const p = this.phase, c = ex(p), am = lerp(0.52, 1.05, run), c2 = ex(p * 2); const gait = (q) => { const th = -ex(q) * am - 0.12 * run, kn = Math.max(0, ex(q + 1.9)) * lerp(0.75, 1.75, run) + 0.16; return [th, kn]; }; const [a, b] = gait(p), [d, e] = gait(p + Math.PI);
      Object.assign(P, { hy: c * 0.16, cy: -c * 0.3, cx: lerp(0.16, 0.42, run), nx: lerp(-0.06, -0.3, run), cz: c * 0.05, uL: [c * lerp(0.6, 1.15, run), 0, -A + 0.05], uR: [-c * lerp(0.6, 1.15, run), 0, A - 0.05], eL: lerp(0.3, 1.15, run), eR: lerp(0.3, 1.15, run), tL: [a, 0, 0.02], tR: [d, 0, -0.02], sL: b, sR: e, aL: -a * 0.3 - 0.1, aR: -d * 0.3 - 0.1, bob: Math.abs(ex(p + 0.5)) * lerp(0.05, 0.2, run) - lerp(0.09, 0.14, run), roll: c * 0.045 }); k = 20;
      if (this.input.crouch) { P.bob -= 0.42; P.cx += 0.5; P.nx -= 0.4; P.tL[0] -= 0.75; P.tR[0] -= 0.75; P.sL += 1.05; P.sR += 1.05; }
      const f = Math.floor(p / Math.PI + 0.35); if (f !== this.foot) { this.foot = f; audio.play('step', this.pos, lerp(0.5, 1.1, run) * s); if (run > 0.5) g.world.puff(this.pos.x, this.pos.y + 0.1, this.pos.z, 2, { sp: 2, up: 1.6, s: 0.9, a: 0.35, c: this.onSnow() ? '#fff' : '#b09a78' }); }
    } else if (this.emote) this.doEmote(P, t);
    else { const b = ex(t * 1.9); P.cx = 0.1 + b * 0.025; P.uL[0] = b * 0.04; P.uR[0] = -b * 0.04; P.uL[2] -= b * 0.03 - 0.12; P.uR[2] += b * 0.03 - 0.12; P.ny = ex(t * 0.6) * 0.35 * clamp(ex(t * 0.23) * 3); P.bob = -0.03 + b * 0.012; P.tL[2] = 0.1; P.tR[2] = -0.1; P.tL[0] = P.tR[0] = -0.1; P.sL = P.sR = 0.2; P.aL = P.aR = -0.1; }
    if (this.charge > 0 && this.grounded && sp < 5) { const c = this.charge, j = c > 0.95 ? ex(t * 60) * 0.03 : 0; P.bob = -0.55 * c - 0.1 + j; P.cx = 0.35 + 0.45 * c; P.nx = -0.4 * c; P.tL = [-1.35 * c - 0.1, 0, 0.3 * c]; P.tR = [-1.35 * c - 0.1, 0, -0.3 * c]; P.sL = P.sR = 1.9 * c + 0.1; P.aL = P.aR = -0.55 * c; P.uL = [0.95 * c, 0, -A * 0.8]; P.uR = [0.95 * c, 0, A * 0.8]; }
    if (this.land > 0 && this.grounded && !this.sliding && sp < 9) { const l = this.land; P.bob -= 0.5 * l; P.cx += 0.5 * l; P.tL[0] -= 1.1 * l; P.tR[0] -= 1.1 * l; P.sL += 1.8 * l; P.sR += 1.8 * l; P.aL -= 0.6 * l; P.aR -= 0.6 * l; }
    if (lt && !this.sliding) { if (this.hugT > 0) { P.uL = [-1.35, 0.5, -0.1]; P.uR = [-1.35, -0.5, 0.1]; P.eL = P.eR = 1.3; P.nx = 0.25; } else { P.uL = [-2.95, 0, 0.12]; P.uR = [-2.95, 0, -0.12]; P.eL = P.eR = 0.35; P.cx *= 0.4; P.nx = -0.1; } }
    if (this.attackT > 0) { const q = 1 - this.attackT / 0.42, w = q < 0.25 ? q / 0.25 : 1 - (q - 0.25) / 0.75, sw = q < 0.25 ? -2.7 : lerp(-2.7, 0.35, smooth(0.25, 0.6, q)); k = 30; if (this.throwing) { P.uL = [sw, 0, 0.1]; P.uR = [sw, 0, -0.1]; P.cx = lerp(0.65, 0.1, w); } else { const a = this.side ? 'uL' : 'uR', z = this.side ? 1 : -1; P[a] = [sw, 0, z * 0.35 * w]; P[this.side ? 'eL' : 'eR'] = 0.4; P.cy += z * lerp(-0.7, 0.5, 1 - w); P.cx += 0.3; } P.jaw = 0.4; }
    if (this.reach > 0) { P.uL = [-1.1, 0, -0.1]; P.uR = [-1.1, 0, 0.1]; P.cx += 0.45; }
    if (this.fartT > 0 && !this.sliding) { const e = smooth(0, 0.12, this.fartT) * smooth(0, 0.1, this.fartL - this.fartT + 0.03), w = ex(t * 55) * 0.04 * e; P.cx += 0.5 * e; P.hx += 0.12 * e + w; P.hz += w; P.nx -= 0.35 * e; P.ny += 0.75 * e; P.jaw = Math.max(P.jaw, 0.22 * e); if (this.grounded && sp < 4) { P.bob -= 0.16 * e; P.tL[0] -= 0.45 * e; P.sL += 0.7 * e; P.aL -= 0.25 * e; P.tR[0] -= 0.15 * e; P.tR[2] -= 0.35 * e; P.sR += 0.3 * e; if (!lt) { P.uL = [-0.55 * e, 0, -A * 0.75]; P.eL = 0.9; P.uR = [0.3 * e, 0, A * 0.7]; P.eR = 0.9; } } }
    if (this.roarT > 0) { const q = this.roarT / 1.7, e = smooth(0, 0.15, q) * smooth(1, 0.9, q), w = ex(t * 45) * 0.035; P.jaw = 0.85 * e + w; P.nx = -0.5 * e; P.cx = lerp(P.cx, -0.25, e); if (!lt && sp < 12) { P.uL = [-0.5 * e, 0.3, lerp(-A, 0.55, e) + w]; P.uR = [-0.5 * e, -0.3, lerp(A, -0.55, e) - w]; P.eL = P.eR = 0.9; } }
    R.set('hips', P.hx, P.hy, P.hz); R.set('chest', P.cx, P.cy, P.cz); R.set('head', P.nx - P.cx * 0.5, P.ny - P.cy * 0.7, 0); R.set('jaw', P.jaw); R.set('uL', ...P.uL); R.set('uR', ...P.uR); R.elbow('fL', P.eL); R.elbow('fR', P.eR); R.set('hL'); R.set('hR'); R.set('tL', ...P.tL); R.set('tR', ...P.tR); R.set('sL', P.sL); R.set('sR', P.sR); R.set('aL', P.aL); R.set('aR', P.aR); R.apply(k, dt);
    // whole body: yaw, lean, flips; rotate about the belly
    this.pitch = damp(this.pitch || 0, P.pitch, 11, dt); this.bob = damp(this.bob || 0, P.bob, 16, dt); this.rollv = damp(this.rollv || 0, P.roll + (this.grounded && !this.sliding ? clamp(angDiff(this.lastYaw ?? this.yaw, this.yaw) / Math.max(dt, 0.001) * -0.03 * run, -0.3, 0.3) : 0), 9, dt); this.lastYaw = this.yaw;
    let slope = 0; if (this.sliding && this.grounded) { const f = this.fwd(); slope = Math.atan2(-(this.n.x * f.x + this.n.z * f.z), this.n.y) * -1; } else if (this.sliding) slope = -clamp(Math.atan2(v.y, sp), -0.9, 0.9); this.slope = damp(this.slope || 0, slope, 10, dt);
    const q = new THREE.Quaternion().setFromAxisAngle(UP, this.yaw).multiply(_q.setFromEuler(_e.set(this.pitch + this.slope + this.flip + (this.spinX || 0), this.emoteSpin || 0, this.rollv))), piv = new V(0, 1.25 * s, 0), off = piv.clone().sub(piv.clone().applyQuaternion(q)); R.root.quaternion.copy(q); R.root.position.copy(this.pos).add(off); R.root.position.y += this.bob * s - 0.02;
    const w = this.fu.uBlow.value, inv = _q.copy(q).invert(); const tg = new V(-v.x * 0.035 + ex(t * 1.7) * 0.12, clamp(-v.y * 0.035, -0.6, 0.9), -v.z * 0.035 + ex(t * 1.3) * 0.08).applyQuaternion(inv); w.lerp(tg, 1 - Math.exp(-7 * dt)); this.fu.uLen.value = 0.15;
    if (lt) this.carry(dt, t);
  }
  carry(dt, t) { const h = this.held; this.holdT += dt; const p = this.holdPoint(); p.y += (this.bob || 0) * this.scale; if (h.isNPC) { if (this.hugT > 0) p.copy(this.pos).addScaledVector(this.fwd(), 0.85 * this.scale).y += 1.35 * this.scale; h.carried(p, this.yaw, dt, t); return; } p.y += this.holdOff; const e = clamp(this.holdT * 6), q = new THREE.Quaternion().setFromAxisAngle(UP, this.yaw + (h.type === 'tree' || h.type === 'log' || h.type === 'canoe' || h.def.m > 300 ? Math.PI / 2 : 0)); if (h.type === 'tree' || h.type === 'log') q.multiply(_q.setFromEuler(_e.set(Math.PI / 2, 0, 0))); h.mesh.position.lerp(p, e); h.mesh.quaternion.slerp(q, e); h.body.setNextKinematicTranslation(h.mesh.position); h.body.setNextKinematicRotation(h.mesh.quaternion); h.wob = ex2(t); }
  doEmote(P, t) {
    const A = this.bodyDef.armDown, b = audio.mode === 'disco' ? audio.beat() * Math.PI : t * 6.2, c = Math.sin(b), c2 = Math.sin(b * 2), step = Math.floor(b / (Math.PI * 8)) % 4;
    if (this.emote === 'dance') { P.bob = -0.12 - Math.abs(c) * 0.13; P.tL = [-0.35 - Math.max(0, c) * 0.4, 0, 0.16]; P.tR = [-0.35 - Math.max(0, -c) * 0.4, 0, -0.16]; P.sL = 0.55 + Math.max(0, c) * 0.6; P.sR = 0.55 + Math.max(0, -c) * 0.6; P.hz = c * 0.2; P.hy = c * 0.25; P.cz = -c * 0.22; P.nx = Math.abs(c) * 0.2; P.jaw = 0.25;
      if (step === 0) { P.uL = [-2.4 + c * 0.5, 0, 0.3]; P.uR = [-0.4, 0, A * 0.4]; P.eL = 0.3; P.eR = 1.2; } else if (step === 1) { P.uL = [-2.9, 0, 0.25 + c * 0.3]; P.uR = [-2.9, 0, -0.25 + c * 0.3]; P.eL = P.eR = 0.4; } else if (step === 2) { P.uL = [-1.4, 0.4 * c, -0.1]; P.uR = [-1.4, 0.4 * c, 0.1]; P.eL = 1 + c; P.eR = 1 - c; } else { P.uL = [0, 0, 0.5 + c2 * 0.25]; P.uR = [0, 0, -0.5 + c2 * 0.25]; P.eL = P.eR = 0.9; } }
    else if (this.emote === 'flex') { const w = Math.sin(t * 5) * 0.08; P.uL = [0.05, 0, 0.72 + w]; P.uR = [0.05, 0, -0.72 - w]; P.eL = P.eR = 0; P.cx = -0.15; P.jaw = 0.2; P.uL = [-2.2, 0.5, 0.1 + w]; P.uR = [-2.2, -0.5, -0.1 - w]; P.eL = P.eR = 1.9; P.nx = -0.15; P.ny = Math.sin(t * 1.5) * 0.6; }
    else if (this.emote === 'wave') { P.uR = [-2.8, 0, -0.1 + Math.sin(t * 9) * 0.3]; P.eR = 0.3; P.jaw = 0.25; P.nz = 0.2; }
    else if (this.emote === 'sit') { P.bob = -0.98; P.tL = [-1.55, 0.35, 0.35]; P.tR = [-1.55, -0.35, -0.35]; P.sL = P.sR = 0.35; P.uL = [-0.5, 0, -A * 0.8]; P.uR = [-0.5, 0, A * 0.8]; P.eL = P.eR = 0.9; P.cx = 0.1 + Math.sin(t * 1.5) * 0.03; }
  }
}
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), ex2 = t => Math.sin(t * 3);
