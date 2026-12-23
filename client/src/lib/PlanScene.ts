/* =========================================================
   ARCEN — Hero scene
   A pencil site plan on paper that "develops" into a 3D model
   as the visitor scrolls: DREAM → DESIGN → DEVELOP.
   Units are metres. Plot 18 × 30 m, road on the +Z side.

   Performance notes
   - Driven by the shared gsap ticker (tick(dt)); no own RAF loop.
   - Render-on-demand: when nothing moves, nothing is drawn.
   - Shadow map re-renders only when the model changes.
   - Exponential (frame-rate independent) smoothing for scroll + pointer.
   - Adaptive pixel ratio: steps resolution down on slow GPUs.
   ========================================================= */
import * as THREE from 'three';
import { damp } from './motion';

const PAPER = '#F7F7F7';
const INK = 0x1a1a1a;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));

function mulberry(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
type Rand = () => number;

interface LineOpts { passes?: number; jit?: number; over?: number; bow?: number; div?: number; y?: number }
interface CircleOpts { y?: number; segs?: number; passes?: number; bumps?: number; bumpAmp?: number; start?: number; sweep?: number; overA?: number }
type P2 = [number, number];
type P3 = [number, number, number];

/* ---------- Pencil stroke accumulator ---------- */
class Pencil {
  pos: number[] = [];
  constructor(private r: Rand, public opacity: number, private color = INK) {}
  private push(a: THREE.Vector3, b: THREE.Vector3) { this.pos.push(a.x, a.y, a.z, b.x, b.y, b.z); }
  line(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, o: LineOpts = {}) {
    const { passes = 2, jit = 0.035, over = 0.18, bow = 0.03, div = 5 } = o; const r = this.r;
    for (let p = 0; p < passes; p++) {
      const A = new THREE.Vector3(x1, y1, z1), B = new THREE.Vector3(x2, y2, z2);
      const d = B.clone().sub(A); const L = d.length(); if (L < 1e-5) return; d.divideScalar(L);
      A.addScaledVector(d, -over * (0.3 + r() * 0.9)); B.addScaledVector(d, over * (0.3 + r() * 0.9));
      const vertical = Math.abs(d.y) > 0.9;
      const up = vertical ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
      const n = new THREE.Vector3().crossVectors(d, up).normalize();
      const m = new THREE.Vector3().crossVectors(d, n).normalize();
      A.addScaledVector(n, (r() - 0.5) * 2 * jit).addScaledVector(m, (r() - 0.5) * jit * (vertical ? 1 : 0));
      B.addScaledVector(n, (r() - 0.5) * 2 * jit).addScaledVector(m, (r() - 0.5) * jit * (vertical ? 1 : 0));
      const bw = (r() - 0.5) * 2 * bow * Math.min(1, L / 4);
      const steps = Math.max(1, Math.min(div, Math.ceil(L / 0.8)));
      let prev = A.clone();
      for (let i = 1; i <= steps; i++) { const t = i / steps; const P = A.clone().lerp(B, t).addScaledVector(n, Math.sin(Math.PI * t) * bw); this.push(prev, P); prev = P; }
    }
  }
  l(x1: number, z1: number, x2: number, z2: number, o: LineOpts = {}) { const y = o.y ?? 0.02; this.line(x1, y, z1, x2, y, z2, o); }
  poly(pts: P2[], closed: boolean, o?: LineOpts) { const n = pts.length; for (let i = 0; i < (closed ? n : n - 1); i++) { const a = pts[i], b = pts[(i + 1) % n]; this.l(a[0], a[1], b[0], b[1], o); } }
  rect(x0: number, z0: number, x1: number, z1: number, o?: LineOpts) { this.poly([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], true, o); }
  dashed(x1: number, z1: number, x2: number, z2: number, dash = 0.7, gap = 0.4, o: LineOpts = {}) {
    const L = Math.hypot(x2 - x1, z2 - z1); const dx = (x2 - x1) / L, dz = (z2 - z1) / L;
    for (let s = 0; s < L; s += dash + gap) { const e = Math.min(L, s + dash); this.l(x1 + dx * s, z1 + dz * s, x1 + dx * e, z1 + dz * e, { passes: 1, over: 0, jit: 0.02, ...o }); }
  }
  curve(pts: (P2 | P3)[], o: { y?: number; passes?: number; jit?: number } = {}) {
    const { y = 0.02, passes = 1, jit = 0.03 } = o; const r = this.r;
    for (let p = 0; p < passes; p++) {
      let prev: THREE.Vector3 | null = null; const ox = (r() - 0.5) * jit, oz = (r() - 0.5) * jit;
      for (const q of pts) {
        const P = new THREE.Vector3(q[0] + ox + (r() - 0.5) * jit * 0.4, q.length > 2 ? q[1] : y, (q.length > 2 ? (q as P3)[2] : q[1]) + oz);
        if (prev) this.push(prev, P); prev = P;
      }
    }
  }
  circle(cx: number, cz: number, R: number, o: CircleOpts = {}) {
    const { y = 0.02, segs = 42, passes = 2, bumps = 0, bumpAmp = 0, start = 0, sweep = Math.PI * 2, overA = 0.35 } = o; const r = this.r;
    for (let p = 0; p < passes; p++) {
      const a0 = start + (r() - 0.5) * 0.6, ph = r() * 6.28, Rr = R * (1 + (r() - 0.5) * 0.06);
      const sw = sweep + (sweep >= 6.28 ? overA * (0.5 + r()) : 0); const pts: P3[] = [];
      for (let i = 0; i <= segs; i++) {
        const a = a0 + (i / segs) * sw;
        const rr = Rr * (1 + (bumps ? bumpAmp * Math.abs(Math.sin(a * bumps * 0.5 + ph)) : 0) + (r() - 0.5) * 0.015);
        pts.push([cx + Math.cos(a) * rr, y, cz + Math.sin(a) * rr]);
      }
      this.curve(pts, { passes: 1, jit: 0 });
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    const m = new THREE.LineBasicMaterial({ color: this.color, transparent: true, opacity: this.opacity, depthWrite: false, fog: true });
    const ls = new THREE.LineSegments(g, m);
    ls.userData.count = this.pos.length / 3; ls.frustumCulled = false;
    return ls;
  }
}

function setDraw(ls: THREE.LineSegments, t: number) {
  const c = ls.userData.count as number; const n = Math.floor((clamp01(t) * c) / 2) * 2;
  ls.geometry.setDrawRange(0, n); ls.visible = n > 0;
}

/* ---------- canvas text label lying on the ground ---------- */
function label(text: string, { size = 0.55, weight = 400, spacing = 0.16, color = 'rgba(26,26,26,0.92)' } = {}) {
  const px = 110; const c = document.createElement('canvas'); const ctx = c.getContext('2d')!;
  const font = `${weight} ${px}px Sansation, sans-serif`; ctx.font = font;
  const chars = [...text]; const sp = spacing * px; const widths = chars.map((ch) => ctx.measureText(ch).width);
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

function paperTexture() {
  const s = 512; const c = document.createElement('canvas'); c.width = c.height = s;
  const ctx = c.getContext('2d')!; const img = ctx.createImageData(s, s); const r = mulberry(7);
  for (let i = 0; i < s * s; i++) { const v = 247 + (r() - 0.5) * 7; img.data[i * 4] = v; img.data[i * 4 + 1] = v; img.data[i * 4 + 2] = v - 0.6; img.data[i * 4 + 3] = 255; }
  ctx.putImageData(img, 0, 0); ctx.globalAlpha = 0.035; ctx.strokeStyle = '#000';
  for (let i = 0; i < 160; i++) { ctx.beginPath(); const x = r() * s, y = r() * s, a = r() * 6.28, l = 6 + r() * 22; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

const LAYERS = ['grid', 'construct', 'context', 'site', 'setback', 'dims', 'walls', 'hatch', 'detail', 'trees'] as const;
type LayerKey = (typeof LAYERS)[number];
// drawing sequence timing [start, duration] (s)
const DRAW_PLAN: Record<LayerKey, [number, number]> = {
  grid: [0, 1.2], construct: [0.1, 1.4], context: [0.5, 2.0], site: [0.4, 1.4], setback: [1.2, 1.0],
  dims: [1.5, 1.2], walls: [1.3, 1.8], hatch: [2.2, 1.4], detail: [2.4, 1.6], trees: [2.6, 1.4],
};
const DRAW_END = 4.4;

export class PlanScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(32, 1, 0.5, 600);
  private sun = new THREE.DirectionalLight(0xfff4e8, 2.4);
  private layers = {} as Record<LayerKey, THREE.LineSegments>;
  private labels: THREE.Mesh[] = [];
  private spLine!: THREE.LineSegments;
  private G1 = new THREE.Group(); private G2 = new THREE.Group(); private GS = new THREE.Group();
  private edgeS!: THREE.LineSegments;
  private trees: THREE.Group[] = [];
  private slabMat!: THREE.MeshLambertMaterial; private bronzeMat!: THREE.MeshStandardMaterial;
  private built = false;
  private disposed = false;

  private aspect = 1; private dpr: number;
  private started = false; private drawT = 0;
  private target = 0; private prog = 0;
  private mx = 0; private my = 0; private smx = 0; private smy = 0;
  private active = true; private dirty = true;
  private lastShadowProg = -1;
  private perf = { frames: 0, time: 0 };
  private tgt = new THREE.Vector3();
  private ray = new THREE.Raycaster(); private ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); private hit = new THREE.Vector3();
  private ro: ResizeObserver;

  static readonly H1 = 3.2;
  static readonly SLAB = 0.26;

  constructor(private canvas: HTMLCanvasElement) {
    const small = Math.min(window.innerWidth, window.innerHeight) < 700;
    this.dpr = Math.min(window.devicePixelRatio || 1, small ? 1.75 : 2);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.setClearColor(PAPER);
    this.scene.background = new THREE.Color(PAPER);
    this.scene.fog = new THREE.Fog(PAPER, 80, 190);
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(canvas);
    this.resize();
  }

  async init() {
    try {
      await Promise.race([Promise.all(['300', '400', '700'].map((w) => document.fonts.load(`${w} 64px Sansation`))), new Promise((r) => setTimeout(r, 2500))]);
    } catch { /* fallback font */ }
    if (this.disposed) return;
    this.build();
    this.built = true; this.dirty = true;
    // warm-up: compile shaders + first shadow pass now, not on first scroll
    this.renderer.compile(this.scene, this.camera);
  }

  /* ======================= scene construction ======================= */
  private build() {
    const { scene, sun } = this;
    const small = Math.min(window.innerWidth, window.innerHeight) < 700;
    scene.add(new THREE.HemisphereLight(0xffffff, 0xd6d6d6, 2.2));
    sun.position.set(-26, 38, 18); sun.castShadow = true;
    sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 120 });
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; sun.shadow.radius = 6;
    scene.add(sun);

    const ptex = paperTexture(); ptex.repeat.set(36, 36);
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), new THREE.MeshBasicMaterial({ map: ptex, fog: true }));
    paper.rotation.x = -Math.PI / 2; scene.add(paper);
    const catcher = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.ShadowMaterial({ opacity: 0.13, depthWrite: false }));
    catcher.rotation.x = -Math.PI / 2; catcher.position.y = 0.004; catcher.receiveShadow = true; scene.add(catcher);

    const R = mulberry(2026);
    const L: Record<LayerKey, Pencil> = {
      grid: new Pencil(R, 0.05), construct: new Pencil(R, 0.16), context: new Pencil(R, 0.32), site: new Pencil(R, 0.78),
      setback: new Pencil(R, 0.45), dims: new Pencil(R, 0.5), walls: new Pencil(R, 0.9), hatch: new Pencil(R, 0.28),
      detail: new Pencil(R, 0.55), trees: new Pencil(R, 0.5),
    };

    /* drafting grid (5 m) */
    for (let v = -60; v <= 60; v += 5) {
      L.grid.l(v, -60, v, 60, { passes: 1, over: 0, jit: 0, bow: 0, y: 0.01 });
      L.grid.l(-60, v, 60, v, { passes: 1, over: 0, jit: 0, bow: 0, y: 0.01 });
    }
    /* construction lines */
    const PX = 9, PZ = 15;
    [-PX, PX].forEach((x) => L.construct.l(x, -70, x, 70, { passes: 1, over: 0, jit: 0.02 }));
    [-PZ, PZ].forEach((z) => L.construct.l(-70, z, 70, z, { passes: 1, over: 0, jit: 0.02 }));
    L.construct.l(-7.5, -40, -7.5, 40, { passes: 1, over: 0 }); L.construct.l(7.5, -40, 7.5, 40, { passes: 1, over: 0 });
    L.construct.l(-40, 9, 40, 9, { passes: 1, over: 0 }); L.construct.l(-40, -12, 40, -12, { passes: 1, over: 0 });
    L.construct.l(-30, -30, 30, 30, { passes: 1, over: 0 });

    /* context */
    L.context.l(-80, 15.4, 80, 15.4, { passes: 2, over: 0.6 }); L.context.l(-80, 27, 80, 27, { passes: 2, over: 0.6 });
    for (let x = -78; x < 78; x += 4) L.context.l(x, 21.2, x + 2.2, 21.2, { passes: 1, over: 0, jit: 0.02 });
    [[-27, -9], [9, 27]].forEach(([a, b]) => { L.context.dashed(a, -15, b, -15, 1.2, 0.5); L.context.dashed(a, 15, b, 15, 1.2, 0.5); const e = a === -27 ? a : b; L.context.dashed(e, -15, e, 15, 1.2, 0.5); });
    [[-27, -9], [-9, 9], [9, 27]].forEach(([a, b]) => { L.context.dashed(a, -45, a, -15, 1.2, 0.5); L.context.dashed(a, 27, a, 57, 1.2, 0.5); L.context.dashed(b, 27, b, 57, 1.2, 0.5); });
    L.context.dashed(-45, -15, 45, -15, 1.2, 0.5);
    L.context.rect(-25.5, -12, -11, 10, { passes: 1, over: 0.3 });
    L.context.rect(-24, 31, -12, 48, { passes: 1, over: 0.3 }); L.context.rect(-6, 32, 6, 50, { passes: 1, over: 0.3 }); L.context.rect(12, 31, 24, 47, { passes: 1, over: 0.3 });
    for (let k = 0; k < 7; k++) {
      const pts: P2[] = []; const base = -58 + k * 5.5;
      for (let x = -90; x <= 90; x += 2) pts.push([x, base + Math.sin(x * 0.045 + k * 0.7) * 4 + Math.sin(x * 0.11 + k) * 1.4]);
      L.context.curve(pts, { passes: 1, jit: 0.05 });
    }

    /* plot, setbacks, gate, parking */
    L.site.rect(-PX, -PZ, PX, PZ, { passes: 3, over: 0.7, jit: 0.05 });
    L.site.rect(-PX - 0.25, -PZ - 0.25, PX + 0.25, PZ + 0.25, { passes: 1, over: 0.4, jit: 0.03 });
    L.setback.dashed(-7.5, -12, 7.5, -12, 0.9, 0.35); L.setback.dashed(-7.5, 9, 7.5, 9, 0.9, 0.35);
    L.setback.dashed(-7.5, -12, -7.5, 9, 0.9, 0.35); L.setback.dashed(7.5, -12, 7.5, 9, 0.9, 0.35);
    L.detail.l(-1.6, 15, -1.6, 9.6); L.detail.l(1.6, 15, 1.6, 9.6);
    for (let z = 10; z < 15; z += 0.6) L.detail.l(-1.5, z, 1.5, z, { passes: 1, over: 0, jit: 0.02 });
    L.detail.l(3.5, 15, 3.5, 11, { passes: 1 }); L.detail.l(7.5, 15, 7.5, 11, { passes: 1 }); L.detail.l(3.5, 11, 7.5, 11, { passes: 1 });

    /* dimension strings */
    const dimV = (x: number, z1: number, z2: number, ext: number) => {
      L.dims.l(x, z1, x, z2, { passes: 1, over: 0.5 });
      [z1, z2].forEach((z) => { L.dims.l(x - 0.35, z + 0.35, x + 0.35, z - 0.35, { passes: 1, over: 0 }); L.dims.l(ext, z, x - 0.6, z, { passes: 1, over: 0.2 }); });
    };
    const dimH = (z: number, x1: number, x2: number, ext: number) => {
      L.dims.l(x1, z, x2, z, { passes: 1, over: 0.5 });
      [x1, x2].forEach((x) => { L.dims.l(x - 0.35, z + 0.35, x + 0.35, z - 0.35, { passes: 1, over: 0 }); L.dims.l(x, ext, x, z - 0.6, { passes: 1, over: 0.2 }); });
    };
    dimV(-12, -PZ, PZ, -PX - 0.6); dimH(-18, -PX, PX, -PZ - 0.6);
    dimV(12, 9, PZ, PX + 0.6); dimV(12, -PZ, -12, PX + 0.6);

    /* north arrow + scale bar */
    const NX = 18.5, NZ = -8;
    L.detail.circle(NX, NZ, 2.2, { passes: 2 });
    L.detail.poly([[NX, NZ - 3.2], [NX + 0.9, NZ + 2.2], [NX, NZ + 1.4], [NX - 0.9, NZ + 2.2]], true, { passes: 1, over: 0.05 });
    L.detail.l(NX, NZ - 3.6, NX, NZ + 3.4, { passes: 1, over: 0 });
    const sb = [13.5, 18.5, 23.5], SBZ = 8.4;
    L.dims.l(sb[0], SBZ, sb[2], SBZ, { passes: 2, over: 0.1 });
    sb.forEach((x) => L.dims.l(x, SBZ - 0.4, x, SBZ + 0.4, { passes: 1, over: 0 }));
    for (let x = sb[0]; x < sb[1]; x += 1) L.dims.l(x, SBZ - 0.2, x, SBZ, { passes: 1, over: 0 });

    /* ============ building: wall data drives plan + 3D ============ */
    const H1 = PlanScene.H1, SLAB = PlanScene.SLAB, H2 = 3.0, Y2 = H1 + SLAB;
    const po = { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 };
    const wallMat = new THREE.MeshLambertMaterial({ color: 0xf4f4f2, ...po });
    this.slabMat = new THREE.MeshLambertMaterial({ color: 0xf4f2ee, transparent: true, opacity: 1, ...po });
    this.bronzeMat = new THREE.MeshStandardMaterial({ color: 0x3b2f2b, roughness: 0.45, metalness: 0.35, ...po });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x8f9a9a, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false });
    const { G1, G2, GS } = this; const GT = new THREE.Group();
    G2.position.y = Y2; scene.add(G1, G2, GS, GT);
    const E1 = new Pencil(R, 0.8), E2 = new Pencil(R, 0.8), ES = new Pencil(R, 0.8);

    const boxEdges = (P: Pencil, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, passes = 1) => {
      const o = { passes, over: 0.12, jit: 0.02, bow: 0.015, div: 3 };
      for (const y of [y0, y1]) for (const z of [z0, z1]) P.line(x0, y, z, x1, y, z, o);
      for (const x of [x0, x1]) for (const z of [z0, z1]) P.line(x, y0, z, x, y1, z, o);
      for (const x of [x0, x1]) for (const y of [y0, y1]) P.line(x, y, z0, x, y, z1, o);
    };
    const addBox = (group: THREE.Group, P: Pencil | null, mat: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, opt: { cast?: boolean; passes?: number } = {}) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      m.castShadow = opt.cast !== false; m.receiveShadow = true; group.add(m);
      if (P) boxEdges(P, x0, y0, z0, x1, y1, z1, opt.passes || 1);
      return m;
    };
    const hatchRect = (x0: number, z0: number, x1: number, z1: number, step = 0.16) => {
      for (let c = z0 - x1; c <= z1 - x0; c += step) {
        const xa = Math.max(x0, z0 - c), xb = Math.min(x1, z1 - c);
        if (xb - xa > 0.02) L.hatch.l(xa, xa + c, xb, xb + c, { passes: 1, over: 0, jit: 0.006, bow: 0 });
      }
    };
    type Gap = [number, number, 'w' | 'g' | 'd' | 'o', number?];
    /* W(): axis-aligned wall; gaps: w window, g full glazing, d door, o open */
    const W = (level: 0 | 1, x1: number, z1: number, x2: number, z2: number, t: number, gaps: Gap[] = [], H = level ? H2 : H1) => {
      const horiz = z1 === z2; const len = horiz ? Math.abs(x2 - x1) : Math.abs(z2 - z1);
      const sx = horiz ? Math.sign(x2 - x1) : 0, sz = horiz ? 0 : Math.sign(z2 - z1);
      const at = (s: number): P2 => [x1 + sx * s, z1 + sz * s];
      const rectOf = (a: number, b: number, eA: number, eB: number) => {
        const [ax, az] = at(a - eA), [bx, bz] = at(b + eB);
        return horiz ? [Math.min(ax, bx), z1 - t / 2, Math.max(ax, bx), z1 + t / 2] : [x1 - t / 2, Math.min(az, bz), x1 + t / 2, Math.max(az, bz)];
      };
      const G = level ? G2 : G1, P = level ? E2 : E1;
      const sorted = [...gaps].sort((a, b) => a[0] - b[0]);
      let cur = 0; const solids: P2[] = [];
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
        if (type === 'w') addBox(G, P, wallMat, rx0, 0, rz0, rx1, 0.9, rz1);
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
            const w = b - a; const [hx, hz] = at(a); const nx = horiz ? 0 : side, nz = horiz ? side : 0;
            L.detail.l(hx, hz, hx + nx * w, hz + nz * w, { passes: 2, over: 0.02 });
            const a0 = Math.atan2(nz, nx), a1 = Math.atan2(sz, sx);
            let da = a1 - a0; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
            const pts: P2[] = []; for (let i = 0; i <= 14; i++) { const an = a0 + (da * i) / 14; pts.push([hx + Math.cos(an) * w, hz + Math.sin(an) * w]); }
            L.detail.curve(pts, { passes: 1, jit: 0.01 });
          }
        }
      }
    };

    const T = 0.23, t = 0.15;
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

    for (let i = 0; i <= 9; i++) { const x = -2.1 + i * 0.28; L.detail.l(x, -11.7, x, -9.95, { passes: 1, over: 0.02 }); L.detail.l(x, -9.75, x, -8.0, { passes: 1, over: 0.02 }); }
    L.detail.l(-2.1, -9.85, 0.42, -9.85, { passes: 2 }); L.detail.l(-1.6, -10.8, 0.2, -10.8, { passes: 1 });
    L.detail.l(0.2, -10.8, -0.1, -10.6, { passes: 1, over: 0 }); L.detail.l(0.2, -10.8, -0.1, -11.0, { passes: 1, over: 0 });
    L.detail.l(-7.2, -11.3, -3, -11.3); L.detail.l(-3, -11.7, -3, -7.6); L.detail.l(-3.6, -11.3, -3.6, -7.6);
    L.detail.rect(4, -10.8, 6.8, -7.8, { passes: 1 }); L.detail.rect(4, -10.8, 6.8, -10.2, { passes: 1 });
    L.detail.rect(4.2, 0.6, 7, 3.6, { passes: 1 }); L.detail.rect(4.2, 0.6, 4.8, 3.6, { passes: 1 });
    L.detail.rect(-7, 3.4, -6.2, 7.6, { passes: 1 }); L.detail.rect(-5.4, 4.2, -3.6, 6.8, { passes: 1 });
    L.detail.circle(-5, -1, 1.0, { passes: 1, segs: 28 });
    for (let i = 0; i < 6; i++) { const an = (i / 6) * Math.PI * 2; L.detail.circle(-5 + Math.cos(an) * 1.45, -1 + Math.sin(an) * 1.45, 0.22, { passes: 1, segs: 10 }); }
    for (let x = -2; x <= 2; x += 1) L.detail.l(x, -5.5, x, 8.6, { passes: 1, over: 0, jit: 0.015 });
    L.detail.rect(-0.6, 4.6, 0.6, 8.2, { passes: 1 });
    L.setback.dashed(-7.8, -12.3, 7.8, -12.3, 0.4, 0.3); L.setback.dashed(-7.8, -1.2, 7.8, -1.2, 0.4, 0.3);
    L.setback.dashed(-7.8, -12.3, -7.8, -1.2, 0.4, 0.3); L.setback.dashed(7.8, -12.3, 7.8, -1.2, 0.4, 0.3);

    /* upper floor */
    W(1, -7.5, -12, 7.5, -12, T, [[1.5, 5.5, 'w'], [9.5, 13.5, 'w']]);
    W(1, -7.5, -12, -7.5, -1.5, T, [[3, 7, 'w']]);
    W(1, 7.5, -12, 7.5, -1.5, T, [[3, 7, 'w']]);
    W(1, -7.5, -1.5, 7.5, -1.5, T, [[0.8, 6.2, 'g'], [8.8, 14.2, 'g']]);
    W(1, 0, -12, 0, -1.5, t, [[6, 7, 'd']]);

    /* slabs, canopy, boundary wall */
    const slab = (x0: number, z0: number, x1: number, z1: number, y: number, th: number, mat: THREE.Material = this.slabMat) => addBox(GS, ES, mat, x0, y, z0, x1, y + th, z1, { passes: 1 });
    slab(-7.9, -12.4, -2.4, 9.4, H1, SLAB); slab(2.4, -12.4, 7.9, 9.4, H1, SLAB); slab(-2.4, -12.4, 2.4, -5.9, H1, SLAB);
    slab(-8.0, -12.5, 8.0, -1.2, Y2 + H2, 0.32); slab(-8.0, -12.5, 8.0, -12.2, Y2 + H2 + 0.32, 0.6);
    slab(-2.4, 8.6, 2.4, 11.2, 2.9, 0.18, this.bronzeMat);
    addBox(GS, ES, this.bronzeMat, -2.3, 0, 11.0, -2.15, 2.9, 11.15); addBox(GS, ES, this.bronzeMat, 2.15, 0, 11.0, 2.3, 2.9, 11.15);
    const bw = (x0: number, z0: number, x1: number, z1: number) => addBox(G1, E1, wallMat, x0, 0, z0, x1, 1.2, z1, { passes: 1 });
    bw(-9, 14.88, -1.6, 15.12); bw(1.6, 14.88, 9, 15.12); bw(-9.12, -15, -8.88, 15); bw(8.88, -15, 9.12, 15); bw(-9, -15.12, 9, -14.88);

    /* trees */
    const TREES: [number, number, number, number][] = [[0, 2, 2.6, 6.2], [-6, 12.3, 2.1, 5.2], [6.2, 13.2, 1.6, 4.6], [-7.4, -13.6, 1.3, 4.2], [6.6, -13.6, 1.3, 4.0],
      [-14, 24.5, 2.0, 5.5], [-3, 24.8, 2.0, 5.5], [8, 24.6, 2.0, 5.5], [19, 24.5, 2.0, 5.5], [-20, -20, 2.6, 6], [16, -22, 2.2, 5.5], [-13, 4, 1.8, 5]];
    TREES.forEach(([x, z, r, h]) => {
      L.trees.circle(x, z, r, { passes: 2, bumps: 9, bumpAmp: 0.09, segs: 56 });
      L.trees.circle(x, z, r * 0.12, { passes: 1, segs: 10 });
      L.trees.l(x - r * 0.35, z, x + r * 0.35, z, { passes: 1, over: 0 }); L.trees.l(x, z - r * 0.35, x, z + r * 0.35, { passes: 1, over: 0 });
      const P = new Pencil(R, 0.55); const cy = h - r * 0.9;
      P.line(0, 0, 0, 0, cy - r * 0.5, 0, { passes: 2, over: 0, jit: 0.03 });
      P.line(0, cy - r * 0.9, 0, r * 0.35, cy - r * 0.2, 0.1, { passes: 1, over: 0 });
      P.line(0, cy - r * 1.0, 0, -r * 0.3, cy - r * 0.3, -0.1, { passes: 1, over: 0 });
      for (let k = 0; k < 5; k++) {
        const pts: P3[] = []; const ax = new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize();
        const u = new THREE.Vector3().crossVectors(ax, new THREE.Vector3(0, 1, 0.3)).normalize(); const v = new THREE.Vector3().crossVectors(ax, u);
        for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2.2; const rr = r * (1 + 0.08 * Math.sin(a * 5 + k)); const p = u.clone().multiplyScalar(Math.cos(a) * rr).addScaledVector(v, Math.sin(a) * rr); pts.push([p.x, cy + p.y * 0.85, p.z]); }
        P.curve(pts, { passes: 1, jit: 0 });
      }
      const tg = new THREE.Group(); tg.position.set(x, 0, z); tg.add(P.build());
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(r * 0.8, 1), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
      crown.position.y = cy; crown.castShadow = true; tg.add(crown);
      tg.scale.setScalar(0.001); tg.visible = false; GT.add(tg); this.trees.push(tg);
    });

    /* plan layers */
    LAYERS.forEach((k) => { this.layers[k] = L[k].build(); setDraw(this.layers[k], 0); scene.add(this.layers[k]); });
    G1.add(E1.build()); G2.add(E2.build()); this.edgeS = ES.build(); GS.add(this.edgeS);
    [G1, G2].forEach((g) => { g.scale.y = 0.001; g.visible = false; }); GS.visible = false;

    /* labels */
    const add = (text: string, x: number, z: number, o: Parameters<typeof label>[1] & { rot?: number; room?: boolean } = {}) => {
      const m = label(text, o); m.position.set(x, 0.03, z); m.rotation.z = o.rot || 0; m.userData.room = !!o.room; m.userData.fade = 0; scene.add(m); this.labels.push(m);
    };
    add('R. ROAD  —  12.00 M WIDE', -16, 18.6, { size: 0.75 });
    add('PLOT NO. 211', 0, 13.0, { size: 0.65, weight: 700 }); add('SITE AREA 540.00 SQ.M', 0, 14.0, { size: 0.42 });
    add('30000', -12.8, 0, { size: 0.55, rot: Math.PI / 2 }); add('18000', 0, -18.8, { size: 0.55 });
    add('6000', 12.8, 12, { size: 0.42, rot: Math.PI / 2 }); add('3000', 12.8, -13.5, { size: 0.42, rot: Math.PI / 2 });
    add('LIVING', -5, 5.6, { size: 0.48, room: true }); add('DINING', -5, -2.6, { size: 0.42, room: true });
    add('KITCHEN', -5.2, -8.4, { size: 0.42, room: true }); add('FOYER', 5, 7, { size: 0.42, room: true });
    add('BED 01', 3.9, 1.4, { size: 0.4, room: true, rot: Math.PI / 2 }); add('BED 02', 5, -5.4, { size: 0.42, room: true });
    add('COURT', 0, -1.6, { size: 0.5, weight: 700, room: true }); add('STAIR', -0.8, -7.2, { size: 0.36, room: true });
    add('N', NX, NZ - 4.4, { size: 0.8, weight: 700 });
    add('0', sb[0], SBZ + 1.1, { size: 0.4 }); add('5', sb[1], SBZ + 1.1, { size: 0.4 }); add('10 M', sb[2] + 0.4, SBZ + 1.1, { size: 0.4 });
    add('PLOT NO. 210', -18, 13, { size: 0.5, color: 'rgba(26,26,26,0.45)' }); add('PLOT NO. 212', 18, 13, { size: 0.5, color: 'rgba(26,26,26,0.45)' });
    add('SITE PLAN', 18.5, 1.6, { size: 1.3, weight: 700, spacing: 0.24 }); add('SCALE 1 : 200', 18.5, 3.9, { size: 0.5 });
    const sp = new Pencil(R, 0.7); sp.l(12.3, 2.8, 24.7, 2.8, { passes: 2, over: 0.4 }); this.spLine = sp.build(); setDraw(this.spLine, 0); scene.add(this.spLine);
  }

  /* ======================= animation ======================= */
  private frameDims() {
    const tanH = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    return { D0: Math.max(50 / (2 * tanH), 28 / (2 * tanH * this.aspect)), D1: Math.max(64, (42 / (2 * tanH * this.aspect)) * 0.9), tanH };
  }

  private updateCamera(p: number) {
    const { D0, D1, tanH } = this.frameDims(); const { camera, tgt } = this;
    const tilt = ease(seg(p, 0.06, 0.5));
    const polar = lerp(0.0006, 0.96, tilt) + this.smy * 0.035 * tilt;
    const az = lerp(-0.09, -0.6, ease(seg(p, 0.04, 0.62))) - 0.32 * ease(seg(p, 0.7, 1)) + this.smx * 0.06;
    const dist = lerp(D0, D1, tilt) - 6 * ease(seg(p, 0.72, 1));
    const visW = 2 * tanH * D0 * this.aspect, visH = visW / this.aspect;
    const shift = this.aspect > 1.15 ? visW * 0.16 : 0;      // desktop: plot right of the headline
    const drop = this.aspect < 0.9 ? visH * 0.13 : 0;        // portrait: plot below the headline
    tgt.set(lerp(-shift, 0, tilt), lerp(0, 2.2, tilt), lerp(-drop, -0.5, tilt));
    camera.position.set(
      tgt.x + dist * Math.sin(polar) * Math.sin(az) + this.smx * 0.4 * (1 - tilt),
      tgt.y + dist * Math.cos(polar),
      tgt.z + dist * Math.sin(polar) * Math.cos(az) + this.smy * 0.4 * (1 - tilt),
    );
    camera.up.set(-Math.sin(az), 0, -Math.cos(az)).lerp(new THREE.Vector3(0, 1, 0), tilt).normalize();
    camera.lookAt(tgt);
  }

  private updateScene(p: number, dt: number) {
    if (this.started && this.drawT <= DRAW_END + 0.1) {
      this.drawT += dt;
      for (const k of LAYERS) { const [s, d] = DRAW_PLAN[k]; setDraw(this.layers[k], easeOut(clamp01((this.drawT - s) / d))); }
      setDraw(this.spLine, easeOut(clamp01((this.drawT - 2.6) / 0.8)));
      const lt = clamp01((this.drawT - 2.0) / 1.2);
      this.labels.forEach((m, i) => { m.userData.fade = clamp01(lt * 2 - (i % 6) * 0.12); });
    }
    const rise = ease(seg(p, 0.36, 0.66)), rise2 = ease(seg(p, 0.56, 0.8)), slabs = ease(seg(p, 0.7, 0.9)), grow = easeOut(seg(p, 0.46, 0.85));
    const { G1, G2, GS } = this;
    G1.visible = rise > 0.002; G1.scale.y = Math.max(0.001, rise);
    G2.visible = rise2 > 0.002; G2.scale.y = Math.max(0.001, rise2); G2.position.y = PlanScene.H1 + PlanScene.SLAB * rise2;
    GS.visible = slabs > 0.002; GS.position.y = (1 - slabs) * 5;
    (this.edgeS.material as THREE.LineBasicMaterial).opacity = 0.8 * slabs;
    for (const m of [this.slabMat, this.bronzeMat]) { m.opacity = slabs; m.transparent = slabs < 0.999; }
    this.trees.forEach((tg, i) => { const g = easeOut(clamp01(grow * 1.4 - (i % 5) * 0.08)); tg.visible = g > 0.01; tg.scale.setScalar(Math.max(0.001, g)); });
    this.labels.forEach((m) => { const f = m.userData.fade as number; (m.material as THREE.MeshBasicMaterial).opacity = m.userData.room ? f * (1 - rise) : f * (1 - 0.35 * rise); });
    (this.layers.grid.material as THREE.LineBasicMaterial).opacity = 0.05 * (1 - 0.6 * seg(p, 0.1, 0.5));
    (this.layers.construct.material as THREE.LineBasicMaterial).opacity = 0.16 * (1 - 0.5 * seg(p, 0.2, 0.6));
    this.sun.position.set(-26 + 10 * p, 38, 18 - 8 * p);
  }

  /** Called every frame by the shared ticker. */
  tick(dt: number) {
    if (!this.active || !this.built) return;
    const prevProg = this.prog;
    this.prog = damp(this.prog, this.target, 7, dt);
    if (Math.abs(this.target - this.prog) < 0.00005) this.prog = this.target;
    this.smx = damp(this.smx, this.mx, 4, dt); this.smy = damp(this.smy, this.my, 4, dt);

    const drawing = this.started && this.drawT <= DRAW_END + 0.1;
    const moving = this.prog !== prevProg || Math.abs(this.mx - this.smx) > 0.0004 || Math.abs(this.my - this.smy) > 0.0004;
    if (!drawing && !moving && !this.dirty) { this.perf.frames = 0; this.perf.time = 0; return; }

    this.updateScene(this.prog, dt);
    this.updateCamera(this.prog);
    if (Math.abs(this.prog - this.lastShadowProg) > 0.0003 && (this.prog > 0.3 || this.lastShadowProg > 0.3)) { this.renderer.shadowMap.needsUpdate = true; this.lastShadowProg = this.prog; }
    if (this.dirty) this.renderer.shadowMap.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
    this.dirty = false;
    this.adaptResolution(dt);
  }

  /* drop pixel ratio in 0.25 steps if we sustain < ~45 fps while animating */
  private adaptResolution(dt: number) {
    const pf = this.perf; pf.frames++; pf.time += dt;
    if (pf.frames < 45) return;
    const avg = pf.time / pf.frames; pf.frames = 0; pf.time = 0;
    if (avg > 1 / 45 && this.dpr > 1) {
      this.dpr = Math.max(1, this.dpr - 0.25);
      this.renderer.setPixelRatio(this.dpr); this.resize();
    }
  }

  start() { if (!this.started) { this.started = true; this.drawT = 0; } }
  setProgress(p: number) { this.target = p; }
  setActive(v: boolean) { this.active = v; if (v) this.dirty = true; }
  pointer(nx: number, ny: number) {
    this.mx = nx; this.my = ny;
    this.ray.setFromCamera(new THREE.Vector2(nx, -ny), this.camera);
    return this.ray.ray.intersectPlane(this.ground, this.hit) ? { x: this.hit.x, z: this.hit.z } : null;
  }

  resize() {
    const r = this.canvas.getBoundingClientRect(); const w = Math.max(1, r.width), h = Math.max(1, r.height);
    this.aspect = w / h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = this.aspect; this.camera.updateProjectionMatrix();
    const { D0 } = this.frameDims(); const fog = this.scene.fog as THREE.Fog; fog.near = D0 * 1.05; fog.far = D0 * 2.3;
    this.dirty = true;
  }

  dispose() {
    this.disposed = true; this.built = false;
    this.ro.disconnect();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      mats.forEach((mat) => { (mat as THREE.MeshBasicMaterial).map?.dispose(); mat.dispose(); });
    });
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
