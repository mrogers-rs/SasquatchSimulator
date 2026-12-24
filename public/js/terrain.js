import * as THREE from 'three';
import { clamp, lerp, smooth, fbm, noise2, canvasTex, rnd, rr, srand } from './util.js';

export const SIZE = 512, N = 256, CELL = SIZE / N, WATER = 0;
export const LAKE = { x: 118, z: 52, r: 58 };
export const SKI = { x: 0, z0: -162, z1: -92, zl: -80 };
export const SITES = {
  camp: { x: 0, z: 10, r: 34, h: 6 }, court: { x: -44, z: 36, r: 15, h: 6.2 }, stage: { x: 30, z: -26, r: 17, h: 6.4 },
  town: { x: -118, z: 70, r: 40, h: 8 }, bowl: { x: -52, z: 138, r: 30, h: 7 }, crop: { x: 62, z: 168, r: 27, h: 9 },
  den: { x: 98, z: -70, r: 13, h: 10 }, tower: { x: -100, z: -78, r: 9, h: 27 }, peak: { x: 0, z: -170, r: 9, h: 86 }, beach: { x: 62, z: 40, r: 13, h: 1.6 },
};
const PATHS = [
  [[0, 10], [20, 22], [44, 34], [62, 40]], [[0, 10], [-22, 24], [-44, 34], [-80, 52], [-118, 70]], [[0, 10], [14, -10], [30, -26], [62, -52], [98, -70]],
  [[-44, 36], [-52, 80], [-52, 138]], [[-52, 138], [0, 156], [62, 168]], [[62, 40], [60, 96], [62, 168]], [[0, 10], [-40, -30], [-76, -50], [-100, -78]], [[-118, 70], [-176, 92], [-256, 100]],
];
const segDist = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
export function pathDist(x, z) { let d = 1e9; const wx = x + noise2(x * 0.05, z * 0.05) * 4, wz = z + noise2(z * 0.05 + 9, x * 0.05) * 4; for (const p of PATHS) for (let i = 0; i < p.length - 1; i++) d = Math.min(d, segDist(wx, wz, p[i], p[i + 1])); return d; }

function rawH(x, z) {
  let h = 6 + fbm(x * 0.011 + 3, z * 0.011) * 13 + fbm(x * 0.06, z * 0.06, 3) * 1.6;
  const r = Math.hypot(x, z);
  h += smooth(188, 262, r) * (62 + 26 * noise2(x * 0.02, z * 0.02));
  const pd = Math.hypot(x, z + 166), rid = 1 - Math.abs(noise2(x * 0.035, z * 0.035));
  h += 82 * Math.exp(-((pd / 50) ** 2)) * (0.86 + 0.2 * rid) + fbm(x * 0.09, z * 0.09, 3) * 6 * Math.exp(-((pd / 60) ** 2));
  h += 21 * Math.exp(-((Math.hypot(x + 100, z + 78) / 27) ** 2));
  h += 13 * Math.exp(-((Math.hypot(x - 112, z + 88) / 18) ** 2));
  h = Math.max(h, 2.2 + noise2(x * 0.03, z * 0.03) * 0.5);
  const ld = Math.hypot(x - LAKE.x, (z - LAKE.z) * 1.12) + noise2(x * 0.04, z * 0.04) * 9;
  h = lerp(h, 1.4, smooth(LAKE.r + 26, LAKE.r + 4, ld)); h = lerp(h, -9, smooth(LAKE.r + 5, LAKE.r - 26, ld));
  for (const k in SITES) { const s = SITES[k], d = Math.hypot(x - s.x, z - s.z); h = lerp(h, s.h + noise2(x * 0.09, z * 0.09) * 0.12, smooth(s.r * 1.7 + 3, s.r, d)); }
  // ski run: groomed chute ending in a kicker
  if (z > SKI.z0 - 6 && z < -70) {
    const t = clamp((z - SKI.z0) / (SKI.z1 - SKI.z0)); let p = lerp(85, 25, t * (1.28 - 0.28 * t));
    if (z > SKI.z1) p = 25 + ((z - SKI.z1) / (SKI.zl - SKI.z1)) ** 1.7 * 5.5;
    const side = Math.abs(x - SKI.x), w = smooth(17, 9, side) * smooth(SKI.zl + 1.4, SKI.zl, z) * smooth(SKI.z0 - 6, SKI.z0, z);
    h = lerp(h, p + smooth(7, 11, side) * 2, w);
  }
  return h;
}

export const H = new Float32Array((N + 1) * (N + 1));
for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) H[i + j * (N + 1)] = rawH(i * CELL - SIZE / 2, j * CELL - SIZE / 2);

export function height(x, z) {
  const fx = clamp((x + SIZE / 2) / CELL, 0, N - 1e-4), fz = clamp((z + SIZE / 2) / CELL, 0, N - 1e-4), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j;
  const a = H[i + j * (N + 1)], b = H[i + 1 + j * (N + 1)], c = H[i + (j + 1) * (N + 1)], d = H[i + 1 + (j + 1) * (N + 1)];
  // same diagonal as the render mesh and the physics heightfield (b-c)
  return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
export function normalAt(x, z, o = new THREE.Vector3()) { const e = 1.2; return o.set(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize(); }

const M = 512;
export const maskData = new Uint8Array(M * M * 4); // r path, g grass, b snow, a crop circle / sand
const inSki = (x, z) => Math.abs(x) < 10 && z > SKI.z0 - 8 && z < SKI.zl + 2;
export function mask(x, z) {
  const h = height(x, z), n = normalAt(x, z), pd = pathDist(x, z), nz = fbm(x * 0.08, z * 0.08, 3);
  let path = smooth(2.6, 1.3, pd + nz), snow = smooth(40, 52, h + nz * 14) * smooth(0.45, 0.7, n.y), sand = smooth(2.6, 1.5, h + nz * 0.8);
  const c = SITES.camp, t = SITES.town; path = Math.max(path, smooth(13, 8, Math.hypot(x - c.x, z - c.z) + nz * 4), smooth(27, 23, Math.max(Math.abs(x - t.x), Math.abs(z - t.z) * 1.1) + nz * 2) * 0.9, smooth(10, 7, Math.hypot(x - 98, z + 70) + nz * 3));
  const cr = SITES.crop, rd = Math.hypot(x - cr.x, z - cr.z), an = Math.atan2(z - cr.z, x - cr.x);
  let crop = 0; if (rd < 21) { crop = (rd > 16 && rd < 18.5) || (rd > 7 && rd < 9.5) || (Math.abs(Math.sin(an * 3)) < 0.1 * 9 / Math.max(rd, 3) && rd < 17) || Math.hypot(rd - 13, 0) < 0 || rd < 3.2 ? 1 : 0; }
  if (inSki(x, z)) { snow = 1; path = 0; }
  if ((Math.abs(x - 30) < 5.8 && z > -29 && z < -17) || (Math.abs(x + 44) < 11 && Math.abs(z - 36) < 8.4) || (Math.abs(x - 30) < 6.6 && Math.abs(z + 32) < 3.6)) path = 1;
  const grass = smooth(0.72, 0.84, n.y) * (1 - path) * (1 - snow) * (1 - sand) * (1 - crop);
  return [path, grass, snow, Math.max(sand, 0), crop];
}

export function buildTerrain(scene, uTime) {
  const g = new THREE.BufferGeometry(), V = (N + 1) ** 2, p = new Float32Array(V * 3), nn = new Float32Array(V * 3), v = new THREE.Vector3(), idx = [];
  for (let j = 0, k = 0; j <= N; j++) for (let i = 0; i <= N; i++, k++) { const x = i * CELL - SIZE / 2, z = j * CELL - SIZE / 2; p.set([x, H[k], z], k * 3); normalAt(x, z, v).toArray(nn, k * 3); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = i + j * (N + 1), b = a + 1, c = a + N + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setIndex(idx);
  for (let j = 0, k = 0; j < M; j++) for (let i = 0; i < M; i++, k += 4) {
    const m = mask((i + 0.5) / M * SIZE - SIZE / 2, (j + 0.5) / M * SIZE - SIZE / 2);
    maskData[k] = m[0] * 255; maskData[k + 1] = m[1] * 255; maskData[k + 2] = m[2] * 255; maskData[k + 3] = m[4] ? 255 : m[3] * 120;
  }
  const mt = new THREE.DataTexture(maskData, M, M); mt.magFilter = mt.minFilter = THREE.LinearFilter; mt.needsUpdate = true;
  const hd = new Uint16Array(V); for (let i = 0; i < V; i++) hd[i] = THREE.DataUtils.toHalfFloat(H[i]);
  const ht = new THREE.DataTexture(hd, N + 1, N + 1, THREE.RedFormat, THREE.HalfFloatType); ht.magFilter = ht.minFilter = THREE.LinearFilter; ht.needsUpdate = true;
  const nt = noiseTex();
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tMask: { value: mt }, tNoise: { value: nt }, uTime });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vN2;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position; vN2=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; varying vec3 vN2; uniform sampler2D tMask,tNoise; uniform float uTime; float gBump; float gSnow;`)
      .replace('#include <color_fragment>', `
        vec4 mk = texture2D(tMask, vW.xz/${SIZE}.+.5);
        vec4 n1 = texture2D(tNoise, vW.xz*.021), n2 = texture2D(tNoise, vW.xz*.13), n3 = texture2D(tNoise, vW.xz*.47);
        vec3 tri = abs(normalize(vN2)); float slope = 1.-normalize(vN2).y;
        vec4 rkA = texture2D(tNoise, vW.zy*vec2(.06,.11)), rkB = texture2D(tNoise, vW.xy*vec2(.06,.11)); vec4 rk = mix(rkA,rkB,tri.z/(tri.x+tri.z+.001));
        rk = rk*.55 + .45*mix(texture2D(tNoise, vW.zy*vec2(.27,.43)), texture2D(tNoise, vW.xy*vec2(.27,.43)), tri.z/(tri.x+tri.z+.001)); rk = clamp((rk-.5)*1.5+.5,0.,1.);
        vec3 grass = mix(vec3(.065,.115,.022), vec3(.19,.22,.045), n1.r*.75+n2.g*.35);
        grass = mix(grass, vec3(.24,.15,.05), smoothstep(.55,.85,n1.g)*.55); grass *= .6+.75*n3.r;
        vec3 dirt = mix(vec3(.19,.115,.062), vec3(.36,.245,.145), n2.r*.6+n3.g*.5); dirt *= .75+.5*n3.b;
        vec3 rock = mix(vec3(.13,.125,.125), vec3(.36,.33,.3), rk.r*.65+rk.g*.5)*(.6+.7*n3.g);
        vec3 sand = mix(vec3(.45,.36,.23), vec3(.62,.51,.34), n2.r)*(.85+.25*n3.r);
        float rw = smoothstep(.2,.36, slope+(n2.r-.5)*.16);
        float crop = step(.75,mk.a), sd = smoothstep(.08,.4,mk.a)*(1.-crop);
        vec3 c = mix(grass, dirt, smoothstep(.3,.62, mk.r+(n2.g-.5)*.35));
        c = mix(c, vec3(.42,.34,.13)*(.7+.6*n3.r), crop);
        c = mix(c, sand, sd); c = mix(c, rock, rw);
        gSnow = smoothstep(.35,.6, mk.b+(n2.r-.5)*.4+(n1.r-.5)*.2)*(1.-smoothstep(.45,.62,slope));
        c = mix(c, vec3(.82,.87,.95)*(.9+.14*n2.r), gSnow);
        c *= mix(1., .38+.4*smoothstep(-7.,0.,vW.y), smoothstep(.35,-.1,vW.y)); // wet and under water
        gBump = mix(n3.r+n2.r*.6, rk.r*2.2, rw)*(1.-gSnow*.7);
        diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(mix(.96,.5,gSnow), .35, smoothstep(.45,.05,vW.y));`)
      .replace('#include <normal_fragment_maps>', `
        vec3 dpx=dFdx(vViewPosition), dpy=dFdy(vViewPosition); float bx=dFdx(gBump), by=dFdy(gBump);
        vec3 R1=cross(dpy,normal), R2=cross(normal,dpx); float dt=dot(dpx,R1);
        normal = normalize(abs(dt)*normal - sign(dt)*(bx*R1+by*R2)*.16);`);
  };
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = true; scene.add(m);
  return { mesh: m, maskTex: mt, heightTex: ht, noiseTex: nt };
}
function noiseTex() {
  const S = 256, d = new Uint8Array(S * S * 4);
  const tn = (x, y, f, o) => { // tileable value noise
    let a = 0.5, s = 0, w = 0; for (let k = 0; k < o; k++) { const xi = Math.floor(x * f), yi = Math.floor(y * f), xf = x * f - xi, yf = y * f - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), h = (i, j) => (noise2((i % f) + 0.0 + f * 31, (j % f) + f * 17) + 1) / 2; s += a * lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v); w += a; a *= 0.55; f *= 2; } return s / w;
  };
  for (let j = 0, k = 0; j < S; j++) for (let i = 0; i < S; i++, k += 4) { const x = i / S, y = j / S; d[k] = tn(x, y, 8, 5) * 255; d[k + 1] = tn(y, x, 6, 5) * 255; d[k + 2] = tn(x, y, 32, 3) * 255; d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

export function buildWater(scene, T, U) {
  const g = new THREE.PlaneGeometry(230, 230, 90, 90); g.rotateX(-Math.PI / 2);
  const m = new THREE.ShaderMaterial({
    transparent: true, uniforms: { ...U, tH: { value: T.heightTex }, tNoise: { value: T.noiseTex } },
    vertexShader: `uniform float uTime; varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); w.y+=sin(w.x*.35+uTime*1.1)*.05+sin(w.z*.5-uTime*1.4)*.04; vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float uTime; uniform vec3 uSun,uSunCol,uZen,uHor,fogColor; uniform float fogDensity; uniform sampler2D tH,tNoise; varying vec3 vW;
      vec2 nz(vec2 p){ return texture2D(tNoise,p).rg-.5; }
      void main(){
        float bed=texture2D(tH,((vW.xz/${SIZE}.+.5)*${N}.+.5)/${N + 1}.).r, dep=max(0.,-bed);
        if(bed>.35) discard;
        vec2 n=nz(vW.xz*.018+uTime*.006)+nz(vW.zx*.041-uTime*.011)*.8+nz(vW.xz*.12+vec2(uTime*.02,0.))*.5;
        vec3 N=normalize(vec3(n.x*.42,1.,n.y*.42)), V=normalize(cameraPosition-vW);
        float F=.03+.97*pow(1.-max(dot(N,V),0.),5.); vec3 R=reflect(-V,N); R.y=abs(R.y);
        vec3 sky=mix(uHor,uZen,pow(clamp(R.y,0.,1.),.55));
        float sp=pow(max(dot(R,uSun),0.),420.)*9.+pow(max(dot(R,uSun),0.),40.)*.25;
        float lum=clamp(uSunCol.g*.5+.12,0.,1.);
        vec3 deep=mix(vec3(.05,.23,.22),vec3(.008,.055,.085),smoothstep(0.,6.,dep))*lum;
        vec3 c=mix(deep,sky,clamp(F,0.,.92))+uSunCol*sp;
        float fo=smoothstep(.75,.0,dep+(texture2D(tNoise,vW.xz*.09+uTime*.012).r-.5)*1.1+sin(uTime*.8+dep*5.)*.12);
        c=mix(c,vec3(.9)*lum,fo*.6);
        float a=mix(.55,.96,smoothstep(0.,3.,dep)); a=max(a,F);
        float d=length(cameraPosition-vW); c=mix(c,fogColor,1.-exp(-fogDensity*fogDensity*d*d));
        gl_FragColor=vec4(c,max(a,fo*.6)); }`,
  });
  const w = new THREE.Mesh(g, m); w.position.set(LAKE.x, WATER, LAKE.z); w.renderOrder = 2; scene.add(w); return w;
}

export function buildGrass(scene, T, U, count) {
  const bl = new THREE.BufferGeometry();
  bl.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, -.36, .5, 0, .36, .5, 0, 0, 1, 0], 3)); bl.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
  const g = new THREE.InstancedBufferGeometry(); g.index = bl.index; g.setAttribute('position', bl.attributes.position); g.instanceCount = count;
  const o = new Float32Array(count * 4); for (let i = 0; i < count; i++) o.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
  g.setAttribute('aO', new THREE.InstancedBufferAttribute(o, 4));
  const R = count > 40000 ? 76 : 50;
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...U, tH: { value: T.heightTex }, tMask: { value: T.maskTex }, tNoise: { value: T.noiseTex }, uP: { value: new THREE.Vector3() }, uC: { value: new THREE.Vector3() } },
    vertexShader: `attribute vec4 aO; uniform vec3 uP,uC; uniform float uTime; uniform sampler2D tH,tMask,tNoise; varying float vY; varying vec3 vC; varying float vD;
      void main(){ vec2 p=mod(aO.xy*${R}.-uC.xz+${R / 2}.,${R}.)-${R / 2}.+uC.xz;
        vec4 mk=texture2D(tMask,p/${SIZE}.+.5); float h=texture2D(tH,((p/${SIZE}.+.5)*${N}.+.5)/${N + 1}.).r;
        float cd=length(vec3(p.x,h,p.y)-cameraPosition); float dist=length(p-uC.xz), f=smoothstep(.8,2.6,cd)*smoothstep(${R / 2}.,${R / 2 - 14}.,dist)*smoothstep(.25,.7,mk.g+aO.z*.25-.12);
        vec4 n=texture2D(tNoise,p*.021); float hg=(.16+.3*aO.w+.34*n.r)*f; float a=aO.z*6.283; vec2 dir=vec2(cos(a),sin(a));
        float w=.026+.0032*dist; vec3 q=vec3(p.x,h-.04,p.y); q.xz+=dir*position.x*w*step(.01,f); q.y+=position.y*hg;
        float wind=(texture2D(tNoise,p*.012+uTime*.035).r-.35)*1.1; vec2 bend=vec2(.8,.5)*wind+vec2(dir.y,-dir.x)*(.25+.3*aO.w);
        vec2 aw=p-uP.xz; float pd=length(aw); bend+=normalize(aw+.001)*smoothstep(1.5,.2,pd)*1.6*step(abs(h-uP.y),1.8); q.y-=position.y*hg*.55*smoothstep(1.5,.2,pd)*step(abs(h-uP.y),1.8);
        q.xz+=bend*position.y*position.y*hg; vY=position.y; vD=dist;
        vC=mix(vec3(.11,.17,.03),vec3(.33,.36,.09),n.r*.8+aO.w*.35); vC=mix(vC,vec3(.42,.27,.09),smoothstep(.55,.85,n.g)*.6);
        if(aO.w>.985&&f>.5){ vC=aO.z<.4?vec3(.95,.75,.15):aO.z<.7?vec3(.85,.85,.95):vec3(.75,.25,.65); if(position.y<.9) vC=vec3(.14,.2,.04); }
        gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`,
    fragmentShader: `uniform vec3 uSunCol,uZen,fogColor; uniform float fogDensity; varying float vY,vD; varying vec3 vC;
      void main(){ vec3 c=vC*(.28+.95*vY)*(uSunCol*.42+uZen*.5+.05); c=mix(c,fogColor,1.-exp(-fogDensity*fogDensity*vD*vD)); gl_FragColor=vec4(c,1.); }`,
  });
  const me = new THREE.Mesh(g, m); me.frustumCulled = false; scene.add(me); return me;
}

// ---------- trees ----------
function atlas() {
  return canvasTex(1024, 1024, (g, W) => {
    g.clearRect(0, 0, W, W); srand(5);
    // pine frond: base at bottom centre (256, 1010), tip at top
    g.lineCap = 'round';
    g.strokeStyle = '#4a3420'; g.lineWidth = 12; g.beginPath(); g.moveTo(256, 1018); g.lineTo(256, 60); g.stroke();
    const needle = (x, y, a, l, dark) => { const v = rr(0, 1); g.strokeStyle = `hsl(${lerp(92, 128, rnd())},${lerp(30, 48, rnd())}%,${lerp(13, 30, v) * dark}%)`; g.lineWidth = rr(3, 6.5); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5 + 4, x + Math.cos(a) * l, y + Math.sin(a) * l + 12); g.stroke(); };
    for (let t = 0; t < 1; t += 0.05) for (const s of [-1, 1]) {
      const y = lerp(1000, 80, t), L = lerp(225, 45, t ** 1.2), a = s > 0 ? -0.55 : Math.PI + 0.55;
      for (let q = 0; q < 1; q += 0.045) { const x = 256 + Math.cos(a) * L * q, yy = y + Math.sin(a) * L * q; needle(x, yy, a - s * 0.75, 52 * (1 - q * 0.4), 0.8 + q * 0.6); needle(x, yy, a + s * 0.6, 48 * (1 - q * 0.4), 0.8 + q * 0.6); }
    }
    for (let i = 0; i < 90; i++) { const y = rr(20, 1000); needle(256, y, -Math.PI / 2 + rr(-0.9, 0.9), 52, 1); }
    // broadleaf cluster, top right
    for (let i = 0; i < 230; i++) { const a = rr(0, 6.28), r = 190 * Math.sqrt(rnd()), x = 768 + Math.cos(a) * r, y = 256 + Math.sin(a) * r * 0.95; g.save(); g.translate(x, y); g.rotate(rr(0, 6.28)); const l = lerp(38, 62, rnd()); g.fillStyle = `hsl(0,0%,${l + 22 - r * 0.03}%)`; g.beginPath(); g.ellipse(0, 0, rr(20, 30), rr(12, 17), 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-22, 0); g.lineTo(22, 0); g.stroke(); g.restore(); }
    // bark: brown (512..768) and birch (768..1024), bottom right
    g.fillStyle = '#4b3424'; g.fillRect(512, 512, 256, 512); g.fillStyle = '#cfc8b8'; g.fillRect(768, 512, 256, 512);
    for (let i = 0; i < 520; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(24,14,8,.45)' : 'rgba(130,98,70,.35)'; g.fillRect(512 + rr(0, 246), 512 + rr(0, 480), rr(3, 9), rr(20, 90)); }
    for (let i = 0; i < 70; i++) { g.fillStyle = 'rgba(35,30,28,.8)'; g.fillRect(768 + rr(0, 220), 512 + rr(0, 500), rr(15, 70), rr(3, 9)); }
  });
}
class Buf {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  v(p, n, u, c) { this.p.push(...p); this.n.push(...n); this.u.push(...u); this.c.push(...c); return this.p.length / 3 - 1; }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g; }
  trunk(h, r0, r1, u0) { const S = 7, L = 4; for (let j = 0; j <= L; j++) for (let i = 0; i <= S; i++) { const t = j / L, a = i / S * 6.283, r = lerp(r0, r1, t) * (j ? 1 : 1.35), k = this.v([Math.cos(a) * r, t * h, Math.sin(a) * r], [Math.cos(a), 0.1, Math.sin(a)], [u0 + i / S * 0.24, 0.02 + (t * 0.46)], [1, 1, 1]); if (j < L && i < S) this.i.push(k, k + S + 1, k + 1, k + 1, k + S + 1, k + S + 2); } }
}
function pineGeo(s) {
  srand(s); const b = new Buf(), h = 9; b.trunk(h * 0.97, 0.3, 0.03, 0.505);
  const tiers = 11;
  for (let t = 0; t < tiers; t++) {
    const f = t / (tiers - 1), y = lerp(1.9, h * 0.94, f), L = lerp(2.75, 0.5, f ** 0.85), n = Math.round(lerp(8, 4, f)), dr = lerp(-0.34, 0.5, f);
    for (let q = 0; q < n; q++) {
      const a = (q + (t % 2) * 0.5 + rr(-0.2, 0.2)) / n * 6.283, l = L * rr(0.82, 1.15), w = l * 0.36, ca = Math.cos(a), sa = Math.sin(a), yy = y + rr(-0.15, 0.15);
      const pts = [0, 0.55, 1].map(k => { const o = l * k; return [ca * o, yy + dr * o - 0.12 * o * o * (1 - f), sa * o]; });
      const base = [];
      pts.forEach((p, k) => { for (const s of [-1, 0, 1]) { const px = p[0] - sa * w * s, pz = p[2] + ca * w * s, py = p[1] - Math.abs(s) * w * 0.4; const nn = new THREE.Vector3(ca * 0.65 - sa * s * 0.35, 0.75, sa * 0.65 + ca * s * 0.35).normalize(); const sh = lerp(0.42, 1.15, k / 2) * lerp(0.75, 1.12, f); base.push(b.v([px, py, pz], nn.toArray(), [0.25 + s * 0.245, [0.01, 0.5, 0.97][k]], [sh, sh, sh])); } });
      for (let k = 0; k < 2; k++) for (let c = 0; c < 2; c++) { const o = k * 3 + c; b.i.push(base[o], base[o + 1], base[o + 3], base[o + 1], base[o + 4], base[o + 3]); }
    }
  }
  return b.geo();
}
function aspenGeo(s) {
  srand(s); const b = new Buf(), h = 8; b.trunk(h * 0.85, 0.2, 0.06, 0.755);
  for (let q = 0; q < 46; q++) {
    const a = rr(0, 6.28), v = rr(-1, 1), rad = Math.sqrt(1 - v * v) * rr(0.45, 1), cx = Math.cos(a) * rad * 1.75, cy = h * 0.72 + v * 2.4, cz = Math.sin(a) * rad * 1.75, s = rr(0.8, 1.25);
    const nn = new THREE.Vector3(cx, (cy - h * 0.62) * 0.8, cz).normalize(), rx = new THREE.Vector3(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(), ry = new THREE.Vector3().crossVectors(rx, new THREE.Vector3(rr(-1, 1), rr(-1, 1), rr(-1, 1))).normalize();
    const t = rr(0, 1), sh = lerp(0.6, 1.1, (v + 1) / 2) * (0.55 + rad * 0.5), col = [lerp(1.0, 1.0, t) * sh, lerp(0.42, 0.78, t) * sh, lerp(0.06, 0.12, t) * sh], ids = [];
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) ids.push(b.v([cx + (rx.x * x + ry.x * y) * s, cy + (rx.y * x + ry.y * y) * s, cz + (rx.z * x + ry.z * y) * s], nn.toArray(), [0.75 + x * 0.2, 0.75 + y * 0.2], col));
    b.i.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
  }
  return b.geo();
}
export function buildTrees(scene, U, density) {
  const map = atlas(); map.generateMipmaps = true;
  const mat = new THREE.MeshStandardMaterial({ map, alphaTest: 0.32, side: THREE.DoubleSide, vertexColors: true, roughness: 0.9 });
  mat.onBeforeCompile = s => {
    s.uniforms.uTime = U.uTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      float ph=instanceMatrix[3].x*.31+instanceMatrix[3].z*.17; float sw=position.y*position.y*.0011; transformed.x+=sin(uTime*1.1+ph)*sw*1.6+sin(uTime*3.1+position.x*2.+ph)*.02*step(.35,length(position.xz)); transformed.z+=cos(uTime*.9+ph)*sw;
      #endif`);
    // keep outward normals on both faces so foliage shades as one soft volume
    s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n float cdd=length(vViewPosition); if(cdd<6.5 && fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>smoothstep(2.5,6.5,cdd)) discard;');
    s.fragmentShader = s.fragmentShader.replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection = 1.0;')
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection = 1.0;'));
  };
  const geos = [pineGeo(3), pineGeo(11), aspenGeo(7)], trees = [], C = 6, chunks = new Map();
  srand(99); let tries = 0; const grid = new Map(), want = 1050 * density;
  const near = (x, z, d) => { const i = Math.floor(x / 5), j = Math.floor(z / 5); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const t of grid.get((i + a) + ',' + (j + b)) || []) if (Math.hypot(t.x - x, t.z - z) < d) return true; return false; };
  while (trees.length < want && tries++ < 30000) {
    const x = rr(-238, 238), z = rr(-238, 238), h = height(x, z); if (h < 2.3 || h > 66 || Math.hypot(x, z) > 246) continue;
    if (noise2(x * 0.022 + 40, z * 0.022) < rr(-0.9, 0.25)) continue;
    if (normalAt(x, z).y < 0.72 || pathDist(x, z) < 4.2 || (Math.abs(x) < 19 && z < -28) || near(x, z, 3.6)) continue;
    let bad = false; for (const k in SITES) { const s = SITES[k]; if (Math.hypot(x - s.x, z - s.z) < s.r + 3) bad = true; } if (bad) continue;
    const kind = h < 26 && noise2(x * 0.018 - 7, z * 0.018 + 5) > 0.22 ? 2 : rnd() < 0.5 ? 0 : 1, s = kind === 2 ? rr(0.8, 1.35) : rr(0.75, 1.75);
    const t = { x, y: h - 0.15, z, s, kind, ry: rr(0, 6.28), up: true, r: 0.3 * s, h: (kind === 2 ? 8 : 9) * s }; trees.push(t);
    const key = Math.floor(x / 5) + ',' + Math.floor(z / 5); (grid.get(key) || grid.set(key, []).get(key)).push(t);
    const ck = kind + ',' + Math.floor((x + 256) / 512 * C) + ',' + Math.floor((z + 256) / 512 * C); (chunks.get(ck) || chunks.set(ck, []).get(ck)).push(t);
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (const [k, list] of chunks) {
    const im = new THREE.InstancedMesh(geos[+k[0]], mat, list.length); im.castShadow = im.receiveShadow = true;
    list.forEach((t, i) => { t.im = im; t.i = i; im.setMatrixAt(i, m.compose(new THREE.Vector3(t.x, t.y, t.z), q.setFromAxisAngle(up, t.ry), new THREE.Vector3(t.s, t.s, t.s))); });
    im.computeBoundingSphere(); scene.add(im);
  }
  const setScale = (t, s) => { t.im.setMatrixAt(t.i, m.compose(new THREE.Vector3(t.x, t.y, t.z), q.setFromAxisAngle(up, t.ry), new THREE.Vector3(1, 1, 1).multiplyScalar(Math.max(1e-4, t.s * s)))); t.im.instanceMatrix.needsUpdate = true; };
  const around = (x, z, d) => { const o = [], i = Math.floor(x / 5), j = Math.floor(z / 5), n = Math.ceil(d / 5); for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (const t of grid.get((i + a) + ',' + (j + b)) || []) if (t.up && Math.hypot(t.x - x, t.z - z) < d + t.r) o.push(t); return o; };
  return { trees, geos, mat, setScale, around };
}

export function buildSky(scene, U) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...U, tNoise: { value: U.tNoise } },
    vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`,
    fragmentShader: `varying vec3 vD; uniform vec3 uSun,uSunCol,uZen,uHor; uniform float uTime,uNight; uniform sampler2D tNoise;
      float cl(vec2 p){ return texture2D(tNoise,p).r*.55+texture2D(tNoise,p*2.7+.3).g*.3+texture2D(tNoise,p*7.1).r*.15; }
      void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); vec3 c=mix(uHor,uZen,pow(y,.5));
        float s=max(dot(d,uSun),0.); c+=uSunCol*(pow(s,900.)*14.+pow(s,60.)*.22+pow(s,7.)*.14*(1.-y));
        vec3 md=normalize(vec3(-uSun.x,abs(uSun.y)+.35,-uSun.z)); float mo=smoothstep(.9993,.9996,dot(d,md)); c+=vec3(.9,.92,1.)*mo*uNight*1.6+vec3(.3,.35,.5)*pow(max(dot(d,md),0.),80.)*uNight*.4;
        if(uNight>.01){ vec3 q=floor(d*170.); float r=fract(sin(dot(q,vec3(12.9,78.2,37.7)))*43758.5); float st=step(.9972,r)*smoothstep(.75,.1,length(fract(d*170.)-.5)); c+=st*uNight*(.5+.5*sin(uTime*3.+r*999.))*smoothstep(.0,.3,d.y); }
        if(d.y>.015){ vec2 p=d.xz/(d.y+.12)*.045+uTime*.0009; float n=cl(p), k=smoothstep(.46,.6,n)*smoothstep(.015,.2,d.y); float n2=cl(p+uSun.xz*.012); float li=clamp(.8+(n-n2)*3.6,0.,1.35);
          vec3 cc=mix(uZen*.55+uHor*.35, uSunCol*.62+uHor*.42, li); c=mix(c,cc,k*.88); }
        gl_FragColor=vec4(c,1.); }`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), m); s.frustumCulled = false; s.renderOrder = -10; scene.add(s); return s;
}
