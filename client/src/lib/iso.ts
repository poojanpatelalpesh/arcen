/* Procedural axonometric line drawings used as project plates until
   photography is supplied. Returns trusted, locally generated SVG markup. */
import type { ProjectPlate } from '@arcen/shared';

type Box = [number, number, number, number, number] & { base?: number };

export function isoSVG(kind: ProjectPlate, seed: number): string {
  let s = seed; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const boxes: Box[] = []; const trees: [number, number, number][] = []; let ground: [number, number, number, number] | null = null;
  const B = (...v: [number, number, number, number, number]) => v as Box;

  if (kind === 'residence') { ground = [0, 0, 22, 16]; boxes.push(B(3, 3, 7, 10, 3.2), B(3, 3, 16, 4, 3.2), B(12, 3, 7, 10, 3.2), B(3, 3, 16, 5, 6.4), B(9, 11, 4, 2, 2.6)); trees.push([10.5, 9, 1.6], [19, 14, 1.4], [1.5, 14, 1.2]); }
  if (kind === 'interior') { ground = [0, 0, 16, 12]; boxes.push(B(0, 0, 16, 0.3, 4.5), B(0, 0, 0.3, 12, 4.5), B(2, 2, 5, 2, 0.9), B(2, 2, 0.8, 2, 1.6), B(9, 5, 4, 3, 0.75), B(9.6, 4.2, 0.7, 0.7, 0.9), B(11.6, 4.2, 0.7, 0.7, 0.9), B(13.8, 0.3, 1.6, 6, 2.6)); }
  if (kind === 'township') { ground = [0, 0, 40, 30]; for (let x = 2; x < 38; x += 7) for (let z = 2; z < 28; z += 7) { if (rnd() < 0.15) { trees.push([x + 2.5, z + 2.5, 2]); continue; } boxes.push(B(x, z, 5, 5, 2 + Math.floor(rnd() * 4) * 3)); } }
  if (kind === 'tower') { ground = [0, 0, 20, 16]; boxes.push(B(2, 2, 16, 12, 4), B(5, 4, 9, 8, 22), B(14, 4, 2, 8, 12)); trees.push([1, 15, 1.2], [19, 15, 1.2]); }
  if (kind === 'landscape') { ground = [0, 0, 24, 18]; boxes.push(B(2, 2, 20, 14, 0.4), B(4, 4, 8, 10, 0.9), B(14, 6, 6, 8, 0.6), B(6, 15, 12, 1, 1.2)); for (let i = 0; i < 9; i++) trees.push([3 + rnd() * 18, 3 + rnd() * 12, 0.9 + rnd() * 1.2]); }
  if (kind === 'chair') {
    ground = [0, 0, 8, 8];
    boxes.push(B(2, 2, 0.3, 0.3, 2.2), B(5.4, 2, 0.3, 0.3, 2.2), B(2, 5.4, 0.3, 0.3, 2.2), B(5.4, 5.4, 0.3, 0.3, 2.2));
    const seat = B(2, 2, 3.7, 3.7, 2.55); seat.base = 2.2; const back = B(2, 2, 3.7, 0.3, 5.0); back.base = 2.55;
    boxes.push(back, seat);
  }

  const C = Math.cos(Math.PI / 6), S = 0.5;
  const P = (x: number, y: number, z: number): [number, number] => [(x - z) * C, (x + z) * S - y];
  const pts: [number, number][] = [];
  const f = (n: number) => n.toFixed(2);
  const poly = (arr: [number, number][], cls: string) => { pts.push(...arr); return `<path class="${cls}" pathLength="1" d="M${arr.map((p) => f(p[0]) + ' ' + f(p[1])).join('L')}Z"/>`; };
  let out = '';
  if (ground) {
    const [x0, z0, w, d] = ground;
    out += poly([P(x0, 0, z0), P(x0 + w, 0, z0), P(x0 + w, 0, z0 + d), P(x0, 0, z0 + d)], 'draw gnd');
    for (let k = 1; k < 8; k++) { const a = P(x0 + (w * k) / 8, 0, z0), b = P(x0 + (w * k) / 8, 0, z0 + d); pts.push(a, b); out += `<path class="draw hatch" pathLength="1" d="M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}"/>`; }
  }
  trees.forEach(([x, z, r]) => {
    const c = P(x, 0, z);
    out += `<ellipse class="draw tree" pathLength="1" cx="${f(c[0])}" cy="${f(c[1])}" rx="${f(r * 1.1)}" ry="${f(r * 0.62)}"/><path class="draw tree" pathLength="1" d="M${f(c[0])} ${f(c[1])}L${f(c[0])} ${f(c[1] - r * 1.3)}"/><circle class="draw tree" pathLength="1" cx="${f(c[0])}" cy="${f(c[1] - r * 1.8)}" r="${f(r * 0.9)}"/>`;
    pts.push([c[0] - r, c[1] - r * 2.8], [c[0] + r, c[1] + r]);
  });
  boxes.slice().sort((a, b) => a[0] + a[2] / 2 + a[1] + a[3] / 2 - (b[0] + b[2] / 2 + b[1] + b[3] / 2)).forEach((b) => {
    const [x0, z0, w, d, h] = b; const y0 = b.base || 0; const x1 = x0 + w, z1 = z0 + d, y1 = h;
    out += poly([P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)], 'draw face top');
    out += poly([P(x1, y0, z0), P(x1, y0, z1), P(x1, y1, z1), P(x1, y1, z0)], 'draw face fx');
    out += poly([P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], 'draw face fz');
    for (let y = y0 + 3.2; y < y1 - 0.5; y += 3.2) { const a = P(x0, y, z1), c = P(x1, y, z1), e = P(x1, y, z0); out += `<path class="draw floor" pathLength="1" d="M${f(a[0])} ${f(a[1])}L${f(c[0])} ${f(c[1])}L${f(e[0])} ${f(e[1])}"/>`; }
  });
  let mnx = 1e9, mny = 1e9, mxx = -1e9, mxy = -1e9;
  pts.forEach(([x, y]) => { mnx = Math.min(mnx, x); mny = Math.min(mny, y); mxx = Math.max(mxx, x); mxy = Math.max(mxy, y); });
  const pw = (mxx - mnx) * 0.18, ph = (mxy - mny) * 0.18; const vbw = mxx - mnx + pw * 2;
  return `<svg viewBox="${f(mnx - pw)} ${f(mny - ph)} ${f(vbw)} ${f(mxy - mny + ph * 2)}" preserveAspectRatio="xMidYMid meet" style="--sw:${(vbw / 620).toFixed(4)}" aria-hidden="true">${out}</svg>`;
}
