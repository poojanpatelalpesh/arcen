/* =========================================================
   ARCEN — Hero scene
   A pencil site plan on paper that "develops" into a 3D
   model as the visitor scrolls: DREAM → DESIGN → DEVELOP.
   Units are metres. Plot 18 × 30 m, road on the +Z side.
   ========================================================= */
import * as THREE from 'three';

const PAPER = '#F7F7F7';
const INK = 0x1a1a1a;

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const seg = (p, a, b) => clamp01((p - a) / (b - a));

function mulberry(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- Pencil stroke accumulator ---------- */
class Pencil {
  constructor(rand, opacity, color = INK) {
    this.r = rand; this.pos = []; this.opacity = opacity; this.color = color;
  }
  push(a, b) { this.pos.push(a.x, a.y, a.z, b.x, b.y, b.z); }
  line(x1, y1, z1, x2, y2, z2, o = {}) {
    const { passes = 2, jit = 0.035, over = 0.18, bow = 0.03, div = 5 } = o;
    const r = this.r;
    for (let p = 0; p < passes; p++) {
      const A = new THREE.Vector3(x1, y1, z1), B = new THREE.Vector3(x2, y2, z2);
      const d = B.clone().sub(A); const L = d.length(); if (L < 1e-5) return; d.divideScalar(L);
      A.addScaledVector(d, -over * (0.3 + r() * 0.9));
      B.addScaledVector(d, over * (0.3 + r() * 0.9));
      const up = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
      const n = new THREE.Vector3().crossVectors(d, up).normalize();
      const m = new THREE.Vector3().crossVectors(d, n).normalize();
      A.addScaledVector(n, (r() - 0.5) * 2 * jit).addScaledVector(m, (r() - 0.5) * jit * (Math.abs(d.y) > 0.9 ? 1 : 0));
      B.addScaledVector(n, (r() - 0.5) * 2 * jit).addScaledVector(m, (r() - 0.5) * jit * (Math.abs(d.y) > 0.9 ? 1 : 0));
      const bw = (r() - 0.5) * 2 * bow * Math.min(1, L / 4);
      const steps = Math.max(1, Math.min(div, Math.ceil(L / 0.8)));
      let prev = A.clone();
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const P = A.clone().lerp(B, t).addScaledVector(n, Math.sin(Math.PI * t) * bw);
        this.push(prev, P); prev = P;
      }
    }
  }
  l(x1, z1, x2, z2, o = {}) { const y = o.y ?? 0.02; this.line(x1, y, z1, x2, y, z2, o); }
  poly(pts, closed, o) { const n = pts.length; for (let i = 0; i < (closed ? n : n - 1); i++) { const a = pts[i], b = pts[(i + 1) % n]; this.l(a[0], a[1], b[0], b[1], o); } }
  rect(x0, z0, x1, z1, o) { this.poly([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], true, o); }
  dashed(x1, z1, x2, z2, dash = 0.7, gap = 0.4, o = {}) {
    const L = Math.hypot(x2 - x1, z2 - z1); const dx = (x2 - x1) / L, dz = (z2 - z1) / L;
    for (let s = 0; s < L; s += dash + gap) {
      const e = Math.min(L, s + dash);
      this.l(x1 + dx * s, z1 + dz * s, x1 + dx * e, z1 + dz * e, { passes: 1, over: 0, jit: 0.02, ...o });
    }
  }
  curve(pts, o = {}) {
    const { y = 0.02, passes = 1, jit = 0.03 } = o; const r = this.r;
    for (let p = 0; p < passes; p++) {
      let prev = null; const ox = (r() - 0.5) * jit, oz = (r() - 0.5) * jit;
      for (const q of pts) {
        const P = new THREE.Vector3(q[0] + ox + (r() - 0.5) * jit * 0.4, q.length > 2 ? q[1] : y, (q.length > 2 ? q[2] : q[1]) + oz);
        if (prev) this.push(prev, P); prev = P;
      }
    }
  }
  circle(cx, cz, R, o = {}) {
    const { y = 0.02, segs = 42, passes = 2, bumps = 0, bumpAmp = 0, start = 0, sweep = Math.PI * 2, overA = 0.35 } = o;
    const r = this.r;
    for (let p = 0; p < passes; p++) {
      const a0 = start + (r() - 0.5) * 0.6, ph = r() * 6.28, Rr = R * (1 + (r() - 0.5) * 0.06);
      const sw = sweep + (sweep >= 6.28 ? overA * (0.5 + r()) : 0);
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const a = a0 + (i / segs) * sw;
        const rr = Rr * (1 + (bumps ? bumpAmp * Math.abs(Math.sin(a * bumps * 0.5 + ph)) : 0) + (r() - 0.5) * 0.015);
        pts.push([cx + Math.cos(a) * rr, y, cz + Math.sin(a) * rr]);
      }
      this.curve(pts, { passes: 1, jit: 0 });
    }
  }
  build(extra = {}) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    const m = new THREE.LineBasicMaterial({ color: this.color, transparent: true, opacity: this.opacity, depthWrite: false, fog: true, ...extra });
    const ls = new THREE.LineSegments(g, m);
    ls.userData.count = this.pos.length / 3;
    ls.userData.baseOpacity = this.opacity;
    ls.frustumCulled = false;
    return ls;
  }
}

function setDraw(ls, t) {
  const c = ls.userData.count; const n = Math.floor(clamp01(t) * c / 2) * 2;
  ls.geometry.setDrawRange(0, n);
  ls.visible = n > 0;
}

/* ---------- canvas text label lying on the ground ---------- */
function label(text, { size = 0.55, weight = 400, spacing = 0.16, color = 'rgba(26,26,26,0.92)' } = {}) {
  const px = 110;
  const c = document.createElement('canvas'); const ctx = c.getContext('2d');
  const font = `${weight} ${px}px Sansation, sans-serif`;
  ctx.font = font;
  const chars = [...text]; const sp = spacing * px;
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const w = widths.reduce((a, b) => a + b, 0) + sp * (chars.length - 1);
  c.width = Math.ceil(w + 24); c.height = Math.ceil(px * 1.35);
  ctx.font = font; ctx.fillStyle = color; ctx.textBaseline = 'middle';
  let x = 12; chars.forEach((ch, i) => { ctx.fillText(ch, x, c.height / 2); x += widths[i] + sp; });
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const h = size * (c.height / px); const pw = h * (c.width / c.height);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(pw, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }));
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

/* ---------- paper texture ---------- */
function paperTexture() {
  const s = 512; const c = document.createElement('canvas'); c.width = c.height = s;
  const ctx = c.getContext('2d'); const img = ctx.createImageData(s, s); const r = mulberry(7);
  for (let i = 0; i < s * s; i++) {
    const v = 247 + (r() - 0.5) * 7;
    img.data[i * 4] = v; img.data[i * 4 + 1] = v; img.data[i * 4 + 2] = v - 0.6; img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.globalAlpha = 0.035; ctx.strokeStyle = '#000';
  for (let i = 0; i < 160; i++) { ctx.beginPath(); const x = r() * s, y = r() * s, a = r() * 6.28, l = 6 + r() * 22; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/* =========================================================
   Scene
   ========================================================= */
export async function createPlan(canvas) {
  try { await Promise.race([Promise.all(['300', '400', '700'].map((w) => document.fonts.load(`${w} 64px Sansation`))), new Promise((r) => setTimeout(r, 2500))]); } catch (e) { /* fallback font */ }

  const isSmall = Math.min(window.innerWidth, window.innerHeight) < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isSmall ? 1.75 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(PAPER);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PAPER);
  scene.fog = new THREE.Fog(PAPER, 80, 190);

  const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 600);

  /* lights */
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd6d6d6, 2.2));
  const sun = new THREE.DirectionalLight(0xfff4e8, 2.4);
  sun.position.set(-26, 38, 18);
  sun.castShadow = true;
  sun.shadow.mapSize.set(isSmall ? 1024 : 2048, isSmall ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 120 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; sun.shadow.radius = 6;
  scene.add(sun);

  /* paper */
  const ptex = paperTexture(); ptex.repeat.set(36, 36);
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), new THREE.MeshBasicMaterial({ map: ptex, fog: true }));
  paper.rotation.x = -Math.PI / 2; scene.add(paper);
  const shadowCatcher = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.ShadowMaterial({ opacity: 0.13, depthWrite: false }));
  shadowCatcher.rotation.x = -Math.PI / 2; shadowCatcher.position.y = 0.004; shadowCatcher.receiveShadow = true; scene.add(shadowCatcher);

  const R = mulberry(2026);
  const L = {
    grid: new Pencil(R, 0.05),
    construct: new Pencil(R, 0.16),
    context: new Pencil(R, 0.32),
    site: new Pencil(R, 0.78),
    setback: new Pencil(R, 0.45),
    dims: new Pencil(R, 0.5),
    walls: new Pencil(R, 0.9),
    hatch: new Pencil(R, 0.28),
    detail: new Pencil(R, 0.55),
    trees: new Pencil(R, 0.5),
  };

  /* ---------- drafting grid (5 m) ---------- */
  for (let v = -60; v <= 60; v += 5) {
    L.grid.l(v, -60, v, 60, { passes: 1, over: 0, jit: 0, bow: 0, y: 0.01 });
    L.grid.l(-60, v, 60, v, { passes: 1, over: 0, jit: 0, bow: 0, y: 0.01 });
  }

  /* ---------- construction lines through plot corners ---------- */
  const PX = 9, PZ = 15;
  [[-PX], [PX]].forEach(([x]) => L.construct.l(x, -70, x, 70, { passes: 1, over: 0, jit: 0.02 }));
  [[-PZ], [PZ]].forEach(([z]) => L.construct.l(-70, z, 70, z, { passes: 1, over: 0, jit: 0.02 }));
  L.construct.l(-7.5, -40, -7.5, 40, { passes: 1, over: 0 }); L.construct.l(7.5, -40, 7.5, 40, { passes: 1, over: 0 });
  L.construct.l(-40, 9, 40, 9, { passes: 1, over: 0 }); L.construct.l(-40, -12, 40, -12, { passes: 1, over: 0 });
  L.construct.l(-30, -30, 30, 30, { passes: 1, over: 0 }); // regulating diagonal

  /* ---------- context: neighbours, road, contours ---------- */
  L.context.l(-80, 15.4, 80, 15.4, { passes: 2, over: 0.6 });
  L.context.l(-80, 27, 80, 27, { passes: 2, over: 0.6 });
  for (let x = -78; x < 78; x += 4) L.context.l(x, 21.2, x + 2.2, 21.2, { passes: 1, over: 0, jit: 0.02 });
  [[-27, -9], [9, 27]].forEach(([a, b]) => { L.context.dashed(a, -15, b, -15, 1.2, 0.5); L.context.dashed(a, 15, b, 15, 1.2, 0.5); L.context.dashed(a === -27 ? a : b, -15, a === -27 ? a : b, 15, 1.2, 0.5); });
  [[-27, -9], [-9, 9], [9, 27]].forEach(([a, b]) => { L.context.dashed(a, -45, a, -15, 1.2, 0.5); L.context.dashed(a, 27, a, 57, 1.2, 0.5); L.context.dashed(b, 27, b, 57, 1.2, 0.5); });
  L.context.dashed(-45, -45 + 30, 45, -15, 1.2, 0.5);
  // neighbour massing (light)
  L.context.rect(-25.5, -12, -11, 10, { passes: 1, over: 0.3 });
  L.context.rect(-24, 31, -12, 48, { passes: 1, over: 0.3 }); L.context.rect(-6, 32, 6, 50, { passes: 1, over: 0.3 }); L.context.rect(12, 31, 24, 47, { passes: 1, over: 0.3 });
  // contours — terrain / nature
  for (let k = 0; k < 7; k++) {
    const pts = []; const base = -58 + k * 5.5;
    for (let x = -90; x <= 90; x += 2) pts.push([x, base + Math.sin(x * 0.045 + k * 0.7) * 4 + Math.sin(x * 0.11 + k) * 1.4]);
    L.context.curve(pts, { passes: 1, jit: 0.05 });
  }

  /* ---------- the plot ---------- */
  L.site.rect(-PX, -PZ, PX, PZ, { passes: 3, over: 0.7, jit: 0.05 });
  L.site.rect(-PX - 0.25, -PZ - 0.25, PX + 0.25, PZ + 0.25, { passes: 1, over: 0.4, jit: 0.03 });
  // setbacks: front 6.0, rear 3.0, sides 1.5
  L.setback.dashed(-7.5, -12, 7.5, -12, 0.9, 0.35); L.setback.dashed(-7.5, 9, 7.5, 9, 0.9, 0.35);
  L.setback.dashed(-7.5, -12, -7.5, 9, 0.9, 0.35); L.setback.dashed(7.5, -12, 7.5, 9, 0.9, 0.35);
  // gate + driveway
  L.detail.l(-1.6, 15, -1.6, 9.6); L.detail.l(1.6, 15, 1.6, 9.6);
  for (let z = 10; z < 15; z += 0.6) L.detail.l(-1.5, z, 1.5, z, { passes: 1, over: 0, jit: 0.02 });
  L.detail.l(3.5, 15, 3.5, 11, { passes: 1 }); L.detail.l(7.5, 15, 7.5, 11, { passes: 1 }); L.detail.l(3.5, 11, 7.5, 11, { passes: 1 }); // parking

  /* dimension strings */
  const dimV = (x, z1, z2, ext) => {
    L.dims.l(x, z1, x, z2, { passes: 1, over: 0.5 });
    [z1, z2].forEach((z) => { L.dims.l(x - 0.35, z + 0.35, x + 0.35, z - 0.35, { passes: 1, over: 0 }); L.dims.l(ext, z, x - 0.6, z, { passes: 1, over: 0.2 }); });
  };
  const dimH = (z, x1, x2, ext) => {
    L.dims.l(x1, z, x2, z, { passes: 1, over: 0.5 });
    [x1, x2].forEach((x) => { L.dims.l(x - 0.35, z + 0.35, x + 0.35, z - 0.35, { passes: 1, over: 0 }); L.dims.l(x, ext, x, z - 0.6, { passes: 1, over: 0.2 }); });
  };
  dimV(-12, -PZ, PZ, -PX - 0.6);
  dimH(-18, -PX, PX, -PZ - 0.6);
  dimV(12, 9, PZ, PX + 0.6); dimV(12, -PZ, -12, PX + 0.6);

  /* north arrow + scale bar */
  const NX = 18.5, NZ = -8;
  L.detail.circle(NX, NZ, 2.2, { passes: 2 });
  L.detail.poly([[NX, NZ - 3.2], [NX + 0.9, NZ + 2.2], [NX, NZ + 1.4], [NX - 0.9, NZ + 2.2]], true, { passes: 1, over: 0.05 });
  L.detail.l(NX, NZ - 3.6, NX, NZ + 3.4, { passes: 1, over: 0 });
  const sb = [13.5, 18.5, 23.5], SBZ = 8.4; L.dims.l(sb[0], SBZ, sb[2], SBZ, { passes: 2, over: 0.1 });
  sb.forEach((x) => L.dims.l(x, SBZ - 0.4, x, SBZ + 0.4, { passes: 1, over: 0 }));
  for (let x = sb[0]; x < sb[1]; x += 1) L.dims.l(x, SBZ - 0.2, x, SBZ, { passes: 1, over: 0 });

  /* =========================================================
     Building — wall data drives both the 2D plan and 3D model
     ========================================================= */
  const H1 = 3.2, SLAB = 0.26, H2 = 3.0, Y2 = H1 + SLAB;
  const wallMat = new THREE.MeshLambertMaterial({ color: 0xf4f4f2, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const slabMat = new THREE.MeshLambertMaterial({ color: 0xf4f2ee, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, transparent: true, opacity: 1 });
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x3b2f2b, roughness: 0.45, metalness: 0.35, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x8f9a9a, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false });

  const G1 = new THREE.Group(); const G2 = new THREE.Group(); const GS = new THREE.Group(); const GT = new THREE.Group();
  G2.position.y = Y2;
  scene.add(G1, G2, GS, GT);
  const E1 = new Pencil(R, 0.8), E2 = new Pencil(R, 0.8), ES = new Pencil(R, 0.8);

  function boxEdges(P, x0, y0, z0, x1, y1, z1, passes = 1) {
    const o = { passes, over: 0.12, jit: 0.02, bow: 0.015, div: 3 };
    const xs = [x0, x1], ys = [y0, y1], zs = [z0, z1];
    for (const y of ys) for (const z of zs) P.line(x0, y, z, x1, y, z, o);
    for (const x of xs) for (const z of zs) P.line(x, y0, z, x, y1, z, o);
    for (const x of xs) for (const y of ys) P.line(x, y, z0, x, y, z1, o);
  }
  function addBox(group, P, mat, x0, y0, z0, x1, y1, z1, opt = {}) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    m.castShadow = opt.cast !== false; m.receiveShadow = true; group.add(m);
    if (P) boxEdges(P, x0, y0, z0, x1, y1, z1, opt.passes || 1);
    return m;
  }
  function hatchRect(x0, z0, x1, z1, step = 0.16) {
    for (let c = z0 - x1; c <= z1 - x0; c += step) {
      const xa = Math.max(x0, z0 - c), xb = Math.min(x1, z1 - c);
      if (xb - xa > 0.02) L.hatch.l(xa, xa + c, xb, xb + c, { passes: 1, over: 0, jit: 0.006, bow: 0 });
    }
  }

  /* W(): axis-aligned wall with typed openings [from, to, type, side]
       w = window (sill + lintel + glass)   g = full-height glazing
       d = door (lintel + leaf/arc in plan) o = open                       */
  function W(level, x1, z1, x2, z2, t, gaps = [], H = level ? H2 : H1) {
    const horiz = z1 === z2; const len = horiz ? Math.abs(x2 - x1) : Math.abs(z2 - z1);
    const sx = horiz ? Math.sign(x2 - x1) : 0, sz = horiz ? 0 : Math.sign(z2 - z1);
    const at = (s) => [x1 + sx * s, z1 + sz * s];
    const rectOf = (a, b, extA, extB) => {
      const [ax, az] = at(a - extA), [bx, bz] = at(b + extB);
      return horiz ? [Math.min(ax, bx), z1 - t / 2, Math.max(ax, bx), z1 + t / 2] : [x1 - t / 2, Math.min(az, bz), x1 + t / 2, Math.max(az, bz)];
    };
    const G = level ? G2 : G1, P = level ? E2 : E1;
    const sorted = [...gaps].sort((a, b) => a[0] - b[0]);
    let cur = 0; const solids = [];
    for (const gp of sorted) { if (gp[0] > cur) solids.push([cur, gp[0]]); cur = gp[1]; }
    if (cur < len) solids.push([cur, len]);
    for (const [a, b] of solids) {
      const [rx0, rz0, rx1, rz1] = rectOf(a, b, a === 0 ? t / 2 : 0, b === len ? t / 2 : 0);
      addBox(G, P, wallMat, rx0, 0, rz0, rx1, H, rz1);
      if (!level) { L.walls.rect(rx0, rz0, rx1, rz1, { passes: 2, over: 0.12, jit: 0.02 }); hatchRect(rx0, rz0, rx1, rz1); }
    }
    for (const [a, b, type, side = 1] of sorted) {
      const [rx0, rz0, rx1, rz1] = rectOf(a, b, 0, 0);
      if (type !== 'o') addBox(G, P, wallMat, rx0, 2.4, rz0, rx1, H, rz1, { passes: 1 });
      if (type === 'w') { addBox(G, P, wallMat, rx0, 0, rz0, rx1, 0.9, rz1); }
      if (type === 'w' || type === 'g') {
        const gt = 0.04; const [gx0, gz0, gx1, gz1] = horiz ? [rx0, z1 - gt, rx1, z1 + gt] : [x1 - gt, rz0, x1 + gt, rz1];
        const gm = addBox(G, null, glassMat, gx0, type === 'w' ? 0.9 : 0, gz0, gx1, 2.4, gz1, { cast: false }); gm.receiveShadow = false;
      }
      if (!level) {
        if (type === 'w' || type === 'g') {
          [-t / 2, 0, t / 2].forEach((off) => {
            const [ax, az] = at(a), [bx, bz] = at(b);
            if (horiz) L.detail.l(ax, z1 + off, bx, z1 + off, { passes: 1, over: 0.02 }); else L.detail.l(x1 + off, az, x1 + off, bz, { passes: 1, over: 0.02 });
          });
        } else if (type === 'd') {
          const w = b - a; const [hx, hz] = at(a);
          const nx = horiz ? 0 : side, nz = horiz ? side : 0;
          L.detail.l(hx, hz, hx + nx * w, hz + nz * w, { passes: 2, over: 0.02 });
          const a0 = Math.atan2(nz, nx), a1 = Math.atan2(sz, sx);
          let da = a1 - a0; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
          const pts = []; for (let i = 0; i <= 14; i++) { const an = a0 + (da * i) / 14; pts.push([hx + Math.cos(an) * w, hz + Math.sin(an) * w]); }
          L.detail.curve(pts, { passes: 1, jit: 0.01 });
        }
      }
    }
  }

  const T = 0.23, t = 0.15;
  /* ground floor — courtyard house: left wing, right wing, rear bridge, open court */
  W(0, -7.5, -12, 7.5, -12, T, [[2.5, 4, 'w'], [6.2, 8.8, 'w'], [11, 12.5, 'w']]);
  W(0, -7.5, -12, -7.5, 9, T, [[4, 6, 'w'], [11, 13.5, 'w'], [16.5, 19.5, 'w']]);
  W(0, 7.5, -12, 7.5, 9, T, [[3.5, 6, 'w'], [11.5, 14, 'w']]);
  W(0, -7.5, 9, -2.5, 9, T, [[0.8, 4.2, 'g']]);
  W(0, 2.5, 9, 7.5, 9, T, [[0.9, 2.1, 'd', -1], [2.8, 4.4, 'w']]);
  W(0, -2.5, 9, -1.3, 9, T); W(0, 1.3, 9, 2.5, 9, T);
  W(0, -2.5, -6, -2.5, 9, t, [[1.2, 6.2, 'g'], [8, 12.5, 'g']]);
  W(0, 2.5, -6, 2.5, 9, t, [[1, 2, 'd', 1], [3.5, 8.5, 'g'], [10, 11, 'd', 1]]);
  W(0, -2.5, -6, 2.5, -6, t, [[0.6, 1.6, 'd', 1], [2.2, 4.4, 'g']]);
  W(0, -7.5, 2, -2.5, 2, t, [[3.2, 4.2, 'd', -1]]);
  W(0, -7.5, -4, -2.5, -4, t, [[0.5, 3.5, 'o']]);
  W(0, 2.5, 5, 7.5, 5, t, [[0.5, 1.5, 'd', -1]]);
  W(0, 2.5, -3, 7.5, -3, t, [[0.6, 1.6, 'd', 1]]);
  W(0, 5.4, -3, 5.4, 0.4, t, [[2.2, 3.1, 'd', 1]]);

  /* stair (rear bridge) */
  for (let i = 0; i <= 9; i++) { const x = -2.1 + i * 0.28; L.detail.l(x, -11.7, x, -9.95, { passes: 1, over: 0.02 }); L.detail.l(x, -9.75, x, -8.0, { passes: 1, over: 0.02 }); }
  L.detail.l(-2.1, -9.85, 0.42, -9.85, { passes: 2 }); L.detail.l(-1.6, -10.8, 0.2, -10.8, { passes: 1 }); L.detail.l(0.2, -10.8, -0.1, -10.6, { passes: 1, over: 0 }); L.detail.l(0.2, -10.8, -0.1, -11.0, { passes: 1, over: 0 });
  /* kitchen counter, beds, sofa — light furniture strokes */
  L.detail.l(-7.2, -11.3, -3, -11.3); L.detail.l(-3, -11.7, -3, -7.6); L.detail.l(-3.6, -11.3, -3.6, -7.6);
  L.detail.rect(4, -10.8, 6.8, -7.8, { passes: 1 }); L.detail.rect(4, -10.8, 6.8, -10.2, { passes: 1 });
  L.detail.rect(4.2, 0.6, 7, 3.6, { passes: 1 }); L.detail.rect(4.2, 0.6, 4.8, 3.6, { passes: 1 });
  L.detail.rect(-7, 3.4, -6.2, 7.6, { passes: 1 }); L.detail.rect(-5.4, 4.2, -3.6, 6.8, { passes: 1 });
  L.detail.circle(-5, -1, 1.0, { passes: 1, segs: 28 }); // dining
  for (let i = 0; i < 6; i++) { const an = (i / 6) * Math.PI * 2; L.detail.circle(-5 + Math.cos(an) * 1.45, -1 + Math.sin(an) * 1.45, 0.22, { passes: 1, segs: 10 }); }
  /* court: paving grid + water channel */
  for (let x = -2; x <= 2; x += 1) L.detail.l(x, -5.5, x, 8.6, { passes: 1, over: 0, jit: 0.015 });
  L.detail.rect(-0.6, 4.6, 0.6, 8.2, { passes: 1 });
  /* upper floor outline (dashed) */
  L.setback.dashed(-7.8, -12.3, 7.8, -12.3, 0.4, 0.3); L.setback.dashed(-7.8, -1.2, 7.8, -1.2, 0.4, 0.3);
  L.setback.dashed(-7.8, -12.3, -7.8, -1.2, 0.4, 0.3); L.setback.dashed(7.8, -12.3, 7.8, -1.2, 0.4, 0.3);

  /* upper floor (bedrooms) — cantilevers over the court */
  W(1, -7.5, -12, 7.5, -12, T, [[1.5, 5.5, 'w'], [9.5, 13.5, 'w']]);
  W(1, -7.5, -12, -7.5, -1.5, T, [[3, 7, 'w']]);
  W(1, 7.5, -12, 7.5, -1.5, T, [[3, 7, 'w']]);
  W(1, -7.5, -1.5, 7.5, -1.5, T, [[0.8, 6.2, 'g'], [8.8, 14.2, 'g']]);
  W(1, 0, -12, 0, -1.5, t, [[6, 7, 'd']]);

  /* slabs — drop in last */
  const slab = (x0, z0, x1, z1, y, th, mat = slabMat) => addBox(GS, ES, mat, x0, y, z0, x1, y + th, z1, { passes: 1 });
  slab(-7.9, -12.4, -2.4, 9.4, H1, SLAB);
  slab(2.4, -12.4, 7.9, 9.4, H1, SLAB);
  slab(-2.4, -12.4, 2.4, -5.9, H1, SLAB);
  slab(-8.0, -12.5, 8.0, -1.2, Y2 + H2, 0.32);
  slab(-8.0, -12.5, 8.0, -12.2, Y2 + H2 + 0.32, 0.6); // parapet
  slab(-2.4, 8.6, 2.4, 11.2, 2.9, 0.18, bronzeMat); // bronze entrance canopy
  addBox(GS, ES, bronzeMat, -2.3, 0, 11.0, -2.15, 2.9, 11.15); addBox(GS, ES, bronzeMat, 2.15, 0, 11.0, 2.3, 2.9, 11.15);
  // boundary wall
  const bw = (x0, z0, x1, z1) => addBox(G1, E1, wallMat, x0, 0, z0, x1, 1.2, z1, { passes: 1 });
  bw(-9, 14.88, -1.6, 15.12); bw(1.6, 14.88, 9, 15.12); bw(-9.12, -15, -8.88, 15); bw(8.88, -15, 9.12, 15); bw(-9, -15.12, 9, -14.88);

  /* ---------- trees ---------- */
  const trees = [[0, 2, 2.6, 6.2], [-6, 12.3, 2.1, 5.2], [6.2, 13.2, 1.6, 4.6], [-7.4, -13.6, 1.3, 4.2], [6.6, -13.6, 1.3, 4.0],
    [-14, 24.5, 2.0, 5.5], [-3, 24.8, 2.0, 5.5], [8, 24.6, 2.0, 5.5], [19, 24.5, 2.0, 5.5], [-20, -20, 2.6, 6], [16, -22, 2.2, 5.5], [-13, 4, 1.8, 5]];
  const treeObjs = [];
  trees.forEach(([x, z, r, h]) => {
    L.trees.circle(x, z, r, { passes: 2, bumps: 9, bumpAmp: 0.09, segs: 56 });
    L.trees.circle(x, z, r * 0.12, { passes: 1, segs: 10 });
    L.trees.l(x - r * 0.35, z, x + r * 0.35, z, { passes: 1, over: 0 }); L.trees.l(x, z - r * 0.35, x, z + r * 0.35, { passes: 1, over: 0 });
    // 3D sketch tree
    const P = new Pencil(R, 0.55); const cy = h - r * 0.9;
    P.line(0, 0, 0, 0, cy - r * 0.5, 0, { passes: 2, over: 0, jit: 0.03 });
    P.line(0, cy - r * 0.9, 0, r * 0.35, cy - r * 0.2, 0.1, { passes: 1, over: 0 });
    P.line(0, cy - r * 1.0, 0, -r * 0.3, cy - r * 0.3, -0.1, { passes: 1, over: 0 });
    for (let k = 0; k < 5; k++) {
      const pts = []; const ax = new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize();
      const u = new THREE.Vector3().crossVectors(ax, new THREE.Vector3(0, 1, 0.3)).normalize(); const v = new THREE.Vector3().crossVectors(ax, u);
      for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2.2; const rr = r * (1 + 0.08 * Math.sin(a * 5 + k)); const p = u.clone().multiplyScalar(Math.cos(a) * rr).addScaledVector(v, Math.sin(a) * rr); pts.push([p.x, cy + p.y * 0.85, p.z]); }
      P.curve(pts, { passes: 1, jit: 0 });
    }
    const tg = new THREE.Group(); tg.position.set(x, 0, z);
    const lines = P.build(); tg.add(lines);
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(r * 0.8, 1), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    crown.position.y = cy; crown.castShadow = true; tg.add(crown);
    tg.scale.setScalar(0.001); tg.visible = false; GT.add(tg); treeObjs.push(tg);
  });

  /* ---------- build plan layers ---------- */
  const layerOrder = ['grid', 'construct', 'context', 'site', 'setback', 'dims', 'walls', 'hatch', 'detail', 'trees'];
  const layers = {};
  layerOrder.forEach((k) => { layers[k] = L[k].build(); setDraw(layers[k], 0); scene.add(layers[k]); });
  // layer timing [start, duration] in seconds for the drawing sequence
  const drawPlan = { grid: [0, 1.2], construct: [0.1, 1.4], context: [0.5, 2.0], site: [0.4, 1.4], setback: [1.2, 1.0], dims: [1.5, 1.2], walls: [1.3, 1.8], hatch: [2.2, 1.4], detail: [2.4, 1.6], trees: [2.6, 1.4] };

  const edge1 = E1.build(); G1.add(edge1); const edge2 = E2.build(); G2.add(edge2); const edgeS = ES.build(); GS.add(edgeS);
  [G1, G2].forEach((g) => { g.scale.y = 0.001; g.visible = false; });
  GS.visible = false;

  /* ---------- labels ---------- */
  const labels = [];
  const addLabel = (text, x, z, o = {}) => { const m = label(text, o); m.position.set(x, 0.03, z); m.rotation.z = o.rot || 0; m.userData.room = !!o.room; scene.add(m); labels.push(m); return m; };
  addLabel('R. ROAD  —  12.00 M WIDE', -16, 18.6, { size: 0.75 });
  addLabel('PLOT NO. 211', 0, 13.0, { size: 0.65, weight: 700 });
  addLabel('SITE AREA 540.00 SQ.M', 0, 14.0, { size: 0.42 });
  addLabel('30000', -12.8, 0, { size: 0.55, rot: Math.PI / 2 });
  addLabel('18000', 0, -18.8, { size: 0.55 });
  addLabel('6000', 12.8, 12, { size: 0.42, rot: Math.PI / 2 });
  addLabel('3000', 12.8, -13.5, { size: 0.42, rot: Math.PI / 2 });
  addLabel('LIVING', -5, 5.6, { size: 0.48, room: true }); addLabel('DINING', -5, -2.6, { size: 0.42, room: true });
  addLabel('KITCHEN', -5.2, -8.4, { size: 0.42, room: true }); addLabel('FOYER', 5, 7, { size: 0.42, room: true });
  addLabel('BED 01', 3.9, 1.4, { size: 0.4, room: true, rot: Math.PI / 2 }); addLabel('BED 02', 5, -5.4, { size: 0.42, room: true });
  addLabel('COURT', 0, -1.6, { size: 0.5, weight: 700, room: true }); addLabel('STAIR', -0.8, -7.2, { size: 0.36, room: true });
  addLabel('N', NX, NZ - 4.4, { size: 0.8, weight: 700 });
  addLabel('0', sb[0], SBZ + 1.1, { size: 0.4 }); addLabel('5', sb[1], SBZ + 1.1, { size: 0.4 }); addLabel('10 M', sb[2] + 0.4, SBZ + 1.1, { size: 0.4 });
  addLabel('PLOT NO. 210', -18, 13, { size: 0.5, color: 'rgba(26,26,26,0.45)' }); addLabel('PLOT NO. 212', 18, 13, { size: 0.5, color: 'rgba(26,26,26,0.45)' });
  addLabel('SITE PLAN', 18.5, 1.6, { size: 1.3, weight: 700, spacing: 0.24 });
  addLabel('SCALE 1 : 200', 18.5, 3.9, { size: 0.5 });
  const sp = new Pencil(R, 0.7); sp.l(12.3, 2.8, 24.7, 2.8, { passes: 2, over: 0.4 }); const spLine = sp.build(); setDraw(spLine, 0); scene.add(spLine);

  /* =========================================================
     Animation state
     ========================================================= */
  let W_ = 1, H_ = 1, aspect = 1;
  let drawT = 0;        // seconds into drawing sequence (-1 = not started)
  let started = false;
  let target = 0, prog = 0;
  let mx = 0, my = 0, smx = 0, smy = 0;
  let active = true;
  const clock = new THREE.Clock();
  const tgt = new THREE.Vector3();

  function frame() {
    const vh0 = 50; // visible ground height in top-down (m)
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const fitH = vh0 / (2 * tanH);
    const fitW = 28 / (2 * tanH * aspect);
    return { D0: Math.max(fitH, fitW), D1: Math.max(64, 42 / (2 * tanH * aspect) * 0.9) };
  }

  function updateCamera(p) {
    const { D0, D1 } = frame();
    const tilt = ease(seg(p, 0.06, 0.5));
    const polar = lerp(0.0006, 0.96, tilt) + smy * 0.035 * tilt;
    const az = lerp(-0.09, -0.6, ease(seg(p, 0.04, 0.62))) - 0.32 * ease(seg(p, 0.7, 1)) + smx * 0.06;
    const dist = lerp(D0, D1, tilt) - 6 * ease(seg(p, 0.72, 1));
    const visW = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * D0 * aspect;
    const visH = visW / aspect;
    const shift = aspect > 1.15 ? visW * 0.16 : 0;            // desktop: plot sits right of the headline
    const drop = aspect < 0.9 ? visH * 0.13 : 0;              // portrait: plot sits below the headline
    tgt.set(lerp(-shift, 0, tilt), lerp(0, 2.2, tilt), lerp(-drop, -0.5, tilt));
    camera.position.set(
      tgt.x + dist * Math.sin(polar) * Math.sin(az) + smx * 0.4 * (1 - tilt),
      tgt.y + dist * Math.cos(polar),
      tgt.z + dist * Math.sin(polar) * Math.cos(az) + smy * 0.4 * (1 - tilt)
    );
    camera.up.set(Math.sin(az) * -1, 0, Math.cos(az) * -1).lerp(new THREE.Vector3(0, 1, 0), tilt).normalize();
    camera.lookAt(tgt);
  }

  function updateScene(p, dt) {
    // drawing sequence (time based, on load)
    if (started) {
      drawT += dt;
      for (const k of layerOrder) { const [s, d] = drawPlan[k]; setDraw(layers[k], easeOut(clamp01((drawT - s) / d))); }
      setDraw(spLine, easeOut(clamp01((drawT - 2.6) / 0.8)));
      const lt = clamp01((drawT - 2.0) / 1.2);
      labels.forEach((m, i) => { m.userData.fade = clamp01(lt * 2 - (i % 6) * 0.12); });
    }
    // DREAM→DESIGN: plan ink deepens; DEVELOP: volumes rise
    const rise = ease(seg(p, 0.36, 0.66));
    const rise2 = ease(seg(p, 0.56, 0.8));
    const slabs = ease(seg(p, 0.7, 0.9));
    const grow = easeOut(seg(p, 0.46, 0.85));
    G1.visible = rise > 0.002; G1.scale.y = Math.max(0.001, rise);
    G2.visible = rise2 > 0.002; G2.scale.y = Math.max(0.001, rise2); G2.position.y = H1 + SLAB * rise2;
    GS.visible = slabs > 0.002; GS.position.y = (1 - slabs) * 5;
    edgeS.material.opacity = 0.8 * slabs; slabMat.opacity = slabs; slabMat.transparent = slabs < 0.999; bronzeMat.opacity = slabs; bronzeMat.transparent = slabs < 0.999;
    treeObjs.forEach((tg, i) => { const g = easeOut(clamp01(grow * 1.4 - (i % 5) * 0.08)); tg.visible = g > 0.01; tg.scale.setScalar(Math.max(0.001, g)); });
    // fade room labels as the model develops; dim hatch under walls
    labels.forEach((m) => { const f = m.userData.fade || 0; m.material.opacity = m.userData.room ? f * (1 - rise) : f * (1 - 0.35 * rise); });
    layers.grid.material.opacity = 0.05 * (1 - 0.6 * seg(p, 0.1, 0.5));
    layers.construct.material.opacity = 0.16 * (1 - 0.5 * seg(p, 0.2, 0.6));
    sun.position.set(-26 + 10 * p, 38, 18 - 8 * p);
  }

  function render() {
    if (!active) return;
    const dt = Math.min(0.05, clock.getDelta());
    prog += (target - prog) * Math.min(1, dt * 5);
    smx += (mx - smx) * Math.min(1, dt * 3); smy += (my - smy) * Math.min(1, dt * 3);
    updateScene(prog, dt);
    updateCamera(prog);
    renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(render);

  function resize() {
    const r = canvas.getBoundingClientRect(); W_ = Math.max(1, r.width); H_ = Math.max(1, r.height); aspect = W_ / H_;
    renderer.setSize(W_, H_, false); camera.aspect = aspect; camera.updateProjectionMatrix();
    const { D0 } = frame(); scene.fog.near = D0 * 1.05; scene.fog.far = D0 * 2.3;
  }
  resize();
  window.addEventListener('resize', resize);

  const ray = new THREE.Raycaster(); const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); const hit = new THREE.Vector3();
  return {
    start() { started = true; drawT = 0; },
    setProgress(p) { target = p; },
    pointer(nx, ny) { mx = nx; my = ny; ray.setFromCamera({ x: nx, y: -ny }, camera); return ray.ray.intersectPlane(ground, hit) ? { x: hit.x, z: hit.z } : null; },
    setActive(v) { if (v === active) return; active = v; if (v) { clock.getDelta(); renderer.setAnimationLoop(render); } else renderer.setAnimationLoop(null); },
    resize,
  };
}
