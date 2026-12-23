/* =========================================================
   ARCEN — page orchestration (design preview)
   ========================================================= */
import { createPlan } from './plan.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = window.matchMedia('(hover: none)').matches;

gsap.registerPlugin(ScrollTrigger);

/* ---------- smooth scroll ---------- */
const lenis = reduced ? null : new Lenis({ lerp: 0.085, smoothWheel: true });
if (lenis) {
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();
}
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const id = a.getAttribute('href'); if (id.length < 2) return;
  const el = $(id); if (!el) return; e.preventDefault();
  closeMenu();
  if (lenis) lenis.scrollTo(el, { offset: id === '#top' ? 0 : -76, duration: 1.4 }); else el.scrollIntoView();
}));

/* =========================================================
   Logo frame sequence (rendered Möbius "A", brand-mapped)
   ========================================================= */
const FRAMES = 149;
const frames = new Array(FRAMES);
function loadFrames() {
  return Promise.all(Array.from({ length: FRAMES }, (_, i) => new Promise((res) => {
    const im = new Image(); im.decoding = 'async';
    im.onload = () => res(im); im.onerror = () => res(null);
    im.src = `assets/seq/a_${String(i).padStart(3, '0')}.webp`; frames[i] = im;
  })));
}
function fitCanvas(cv) {
  const r = cv.getBoundingClientRect(); const d = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d);
}
function drawFrame(cv, i, pad = 0) {
  const ctx = cv.getContext('2d'); const im = frames[((i % FRAMES) + FRAMES) % FRAMES];
  ctx.clearRect(0, 0, cv.width, cv.height);
  if (!im || !im.complete || !im.naturalWidth) return;
  const s = Math.min(cv.width, cv.height) * (1 - pad * 2);
  ctx.drawImage(im, (cv.width - s) / 2, (cv.height - s) / 2, s, s);
}

/* =========================================================
   Intro — exactly 3.0 s, one 360° revolve
   ========================================================= */
let plan = null;
const planReady = createPlan($('#planCanvas')).then((p) => { plan = p; return p; }).catch((e) => { console.warn('WebGL unavailable', e); });

async function runIntro() {
  const cv = $('#introCanvas'); fitCanvas(cv);
  await Promise.race([loadFrames(), new Promise((r) => setTimeout(r, 7000))]);
  await Promise.race([planReady, new Promise((r) => setTimeout(r, 3000))]);
  if (!frames[0] || !frames[0].naturalWidth) $('.intro__fallback').style.opacity = 1;
  drawFrame(cv, 0);
  gsap.set('#intro', { clipPath: 'inset(0% 0% 0% 0%)' });

  const deg = $('#introDeg'); const rot = { v: 0 };
  const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
  tl.to(rot, {
    v: 1, duration: reduced ? 0.6 : 3, ease: 'sine.inOut',
    onUpdate() {
      drawFrame(cv, Math.round(rot.v * FRAMES) % FRAMES);
      deg.textContent = String(Math.round(rot.v * 360)).padStart(3, '0') + '°';
    },
  }, 0)
    .to('.intro__word span', { yPercent: 0, duration: 0.9, stagger: 0.07 }, 0.35)
    .to('.intro__sub', { opacity: 1, duration: 0.8 }, 1.0)
    .to('.intro__bar i', { scaleX: 1, duration: 1.2, ease: 'power2.inOut' }, 1.1)
    .to('.intro__tag', { opacity: 1, duration: 0.6 }, 1.9)
    .to('#intro', { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.05, ease: 'power4.inOut' }, reduced ? 0.7 : 3.2)
    .add(heroIn, reduced ? 0.9 : 3.45)
    .add(() => { $('#intro').remove(); }, '+=0.1');
}

function heroIn() {
  document.body.classList.remove('is-loading');
  if (lenis) lenis.start();
  plan && plan.start();
  gsap.to('.hero__title .line > span', { yPercent: 0, duration: 1.2, ease: 'power4.out', stagger: 0.1 });
  gsap.to('.hero__rule', { scaleX: 1, duration: 1.0, ease: 'power3.inOut', delay: 0.5 });
  gsap.to('.hero__tag', { opacity: 1, duration: 0.8, delay: 0.8 });
  gsap.to('.scrollcue', { opacity: 1, duration: 0.8, delay: 3.2 });
  gsap.from('.stages li', { opacity: 0, x: 20, duration: 0.8, stagger: 0.1, delay: 0.6, clearProps: 'opacity,transform' });
  gsap.from('.titleblock', { opacity: 0, y: 20, duration: 0.8, delay: 1.0 });
}

/* CSS pre-hides masked text with translateY(%); hand it to GSAP as yPercent */
gsap.set('.hero__title .line > span', { y: 0, yPercent: 105 });
gsap.set('.intro__word span', { y: 0, yPercent: 110 });

/* =========================================================
   Hero scroll: DREAM → DESIGN → DEVELOP
   ========================================================= */
const stageEls = $$('#stages li');
const tbInfo = [['SITE PLAN', '1 : 200', 'A-000'], ['AXONOMETRIC', '1 : 100', 'A-101'], ['MASSING MODEL', 'N.T.S.', 'A-301']];
let stageIdx = 0;
ScrollTrigger.create({
  trigger: '#hero', start: 'top top', end: 'bottom bottom', scrub: true,
  onUpdate(self) {
    const p = self.progress; plan && plan.setProgress(p);
    const i = p < 0.3 ? 0 : p < 0.62 ? 1 : 2;
    if (i !== stageIdx) {
      stageIdx = i; stageEls.forEach((li, k) => li.classList.toggle('is-active', k === i));
      $('#tbDrawing').textContent = tbInfo[i][0]; $('#tbScale').textContent = tbInfo[i][1]; $('#tbNo').textContent = tbInfo[i][2];
    }
  },
});
gsap.to('.hero__copy', { opacity: 0, y: -40, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top top', end: () => '+=' + window.innerHeight * 0.7, scrub: true } });
gsap.to('.scrollcue', { autoAlpha: 0, ease: 'none', scrollTrigger: { trigger: '#hero', start: 'top top', end: () => '+=' + window.innerHeight * 0.3, scrub: true } });

const heroPin = $('.hero__pin');
new IntersectionObserver(([e]) => { plan && plan.setActive(e.isIntersecting); }, { threshold: 0 }).observe($('#hero'));

if (!touch) {
  const chx = $('.ch-x'), chy = $('.ch-y'), coords = $('#coords');
  heroPin.addEventListener('pointermove', (e) => {
    const r = heroPin.getBoundingClientRect(); const x = e.clientX - r.left, y = e.clientY - r.top;
    chx.style.transform = `translateY(${y}px)`; chy.style.transform = `translateX(${x}px)`;
    const nx = (x / r.width) * 2 - 1, ny = (y / r.height) * 2 - 1;
    const w = plan && plan.pointer(nx, ny);
    if (w) coords.innerHTML = `X <em>${(w.x).toFixed(2).padStart(7, '0')}</em> &nbsp; Y <em>${(-w.z).toFixed(2).padStart(7, '0')}</em>`;
  });
}

/* =========================================================
   Nav
   ========================================================= */
const nav = $('#nav'); let lastY = 0;
const onScroll = (y) => {
  nav.classList.toggle('is-solid', y > window.innerHeight * 2.6);
  nav.classList.toggle('is-hidden', y > window.innerHeight * 3.2 && y > lastY + 2);
  if (y < lastY - 2) nav.classList.remove('is-hidden');
  lastY = y;
};
if (lenis) lenis.on('scroll', ({ scroll }) => onScroll(scroll)); else window.addEventListener('scroll', () => onScroll(scrollY));
const burger = $('#burger'), mnav = $('#mnav');
function closeMenu() { burger.setAttribute('aria-expanded', 'false'); mnav.classList.remove('is-open'); }
burger.addEventListener('click', () => { const o = burger.getAttribute('aria-expanded') !== 'true'; burger.setAttribute('aria-expanded', String(o)); mnav.classList.toggle('is-open', o); });

/* =========================================================
   01 Meaning — emblem revolves with scroll
   ========================================================= */
const emblem = $('#emblemCanvas');
const emblemDeg = $('#emblemDeg');
let emblemFrame = 0;
function paintEmblem() { fitCanvas(emblem); drawFrame(emblem, emblemFrame, 0.1); }
ScrollTrigger.create({
  trigger: '#meaning', start: 'top bottom', end: 'bottom top',
  onUpdate(self) {
    const v = self.progress * 2; // two revolutions through the section
    emblemFrame = Math.floor(v * FRAMES) % FRAMES; drawFrame(emblem, emblemFrame, 0.1);
    emblemDeg.textContent = String(Math.round((v * 360) % 360)).padStart(3, '0') + '°';
  },
});
window.addEventListener('resize', () => { paintEmblem(); });
setTimeout(paintEmblem, 400);

gsap.from('#acro li', { yPercent: 60, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.08, scrollTrigger: { trigger: '#acro', start: 'top 80%' } });
ScrollTrigger.batch('.reveal', { start: 'top 88%', onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 1, ease: 'power3.out', stagger: 0.1 }) });

/* =========================================================
   02 Services
   ========================================================= */
const ICONS = [
  '<polyline points="8,48 8,22 37,6 66,22 66,48"/><line x1="2" y1="48" x2="72" y2="48"/><rect x="30" y="30" width="14" height="18"/>',
  '<polyline points="10,6 22,16 52,16 64,6"/><polyline points="22,16 22,40 52,40 52,16"/><line x1="10" y1="50" x2="22" y2="40"/><line x1="64" y1="50" x2="52" y2="40"/><rect x="30" y="31" width="14" height="9"/>',
  '<rect x="6" y="6" width="62" height="42"/><line x1="27" y1="6" x2="27" y2="48"/><line x1="47" y1="6" x2="47" y2="48"/><line x1="6" y1="27" x2="68" y2="27"/><circle cx="57" cy="37" r="5"/>',
  '<circle cx="24" cy="22" r="12"/><line x1="24" y1="34" x2="24" y2="48"/><circle cx="52" cy="29" r="8"/><line x1="52" y1="37" x2="52" y2="48"/><line x1="2" y1="48" x2="72" y2="48"/>',
  '<polyline points="22,4 22,30 52,30"/><line x1="22" y1="30" x2="22" y2="50"/><line x1="52" y1="30" x2="52" y2="50"/><line x1="22" y1="14" x2="30" y2="14"/>',
  '<polygon points="37,4 64,18 64,40 37,52 10,40 10,18"/><polyline points="10,18 37,30 64,18"/><line x1="37" y1="30" x2="37" y2="52"/>',
  '<rect x="14" y="4" width="46" height="46"/><line x1="14" y1="4" x2="60" y2="50"/><line x1="60" y1="4" x2="14" y2="50"/><circle cx="37" cy="27" r="9"/>',
  '<polyline points="16,4 48,4 58,14 58,50 16,50 16,4"/><polyline points="48,4 48,14 58,14"/><polyline points="26,32 34,40 48,24"/>',
  '<line x1="6" y1="6" x2="6" y2="50"/><line x1="6" y1="50" x2="70" y2="50"/><rect x="12" y="10" width="22" height="7"/><rect x="26" y="22" width="26" height="7"/><rect x="40" y="34" width="26" height="7"/>',
  '<circle cx="22" cy="27" r="11"/><circle cx="22" cy="27" r="4"/><polyline points="33,27 68,27 68,35"/><line x1="58" y1="27" x2="58" y2="34"/>',
];
const SERVICES = [
  ['Architectural Design', 'Full spatial transformation and design development.', 'Site analysis, concept planning, elevation geometry, and detailed working drawings responsive to climate and context.'],
  ['Interior Design', 'Crafting functional, refined, and timeless interior spaces.', 'Spatial planning, lighting layouts, custom joinery detailing, and physical material and finish curation.'],
  ['Urban & Regional Planning', 'Context-driven master planning and public infrastructure strategy.', 'Master planning, technical feasibility reports, transit and site redevelopment, and structured zoning frameworks.'],
  ['Landscape Planning', 'Designing sustainable outdoor environments that connect people with nature.', 'Hardscape and softscape planning integrating architectural geometry, native planting, and regional micro-climate comfort.'],
  ['Product & Furniture Design', 'Bespoke architectural elements and minimalist custom furniture.', 'Detailed design of custom furniture, lighting pieces, and built-in fixtures calibrated to the materiality of each space.'],
  ['3D Visualisation', 'Transforming design into realistic and immersive visual experiences.', 'High-resolution architectural and interior renders that clarify spatial proportions, daylight, and finishes before site execution.'],
  ['Vastu Consultancy', 'Creating harmonious spaces through the principles of Vastu Shastra.', 'Practical directional zoning and spatial alignment integrated seamlessly into contemporary architectural layouts.'],
  ['Consultation & Approvals', 'Structured approval processes from concept to execution.', 'Statutory drawing preparation, regulatory feasibility checks, and local authority submission coordination.'],
  ['Project Management', 'Coordinated site supervision, quality control, and timely project delivery.', 'Chronological civil and interior site oversight, vendor coordination, BOQ review, and milestone tracking.'],
  ['Turnkey Projects', 'Complete design-to-execution solutions under one roof.', 'End-to-end delivery combining architectural design, material procurement, site execution, and final project handover.'],
];
$('#svcList').innerHTML = SERVICES.map(([t, s, n], i) => `
  <div class="svc__row" tabindex="0">
    <span class="svc__num">${String(i + 1).padStart(2, '0')}</span>
    <span class="svc__title">${t.replace('&', '&amp;')}</span>
    <span class="svc__sub">${s}</span>
    <svg class="svc__icon" viewBox="0 0 74 54" aria-hidden="true">${ICONS[i]}</svg>
    <p class="svc__scope">${n}</p>
  </div>`).join('');
$$('.svc__row').forEach((row) => row.addEventListener('click', () => { if (touch) row.classList.toggle('is-open'); }));
gsap.from('.svc__row', { opacity: 0, y: 24, duration: 0.8, ease: 'power3.out', stagger: 0.05, scrollTrigger: { trigger: '#svcList', start: 'top 80%' } });

/* =========================================================
   03 Work — procedural axonometric plates (placeholders)
   ========================================================= */
const PROJECTS = [
  { id: 'P—01', title: 'Courtyard Residence', tags: 'RESIDENTIAL | MEHSANA', f: 'architecture', kind: 'residence' },
  { id: 'P—02', title: 'Studio Interior', tags: 'INTERIOR | AHMEDABAD', f: 'interior', kind: 'interior' },
  { id: 'P—03', title: 'Township Layout', tags: 'PLANNING | GANDHINAGAR', f: 'planning', kind: 'township' },
  { id: 'P—04', title: 'Commercial Block', tags: 'COMMERCIAL | MEHSANA', f: 'architecture', kind: 'tower' },
  { id: 'P—05', title: 'Landscape Court', tags: 'LANDSCAPE | JAMNAGAR', f: 'planning', kind: 'landscape' },
  { id: 'P—06', title: 'Furniture Series', tags: 'PRODUCT | AHMEDABAD', f: 'interior', kind: 'chair' },
];
function isoSVG(kind, seed) {
  let s = seed; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const boxes = []; const trees = []; let ground = null;
  if (kind === 'residence') { ground = [0, 0, 22, 16]; boxes.push([3, 3, 7, 10, 3.2], [3, 3, 16, 4, 3.2], [12, 3, 7, 10, 3.2], [3, 3, 16, 5, 6.4], [9, 11, 4, 2, 2.6]); trees.push([10.5, 9, 1.6], [19, 14, 1.4], [1.5, 14, 1.2]); }
  if (kind === 'interior') { ground = [0, 0, 16, 12]; boxes.push([0, 0, 16, 0.3, 4.5], [0, 0, 0.3, 12, 4.5], [2, 2, 5, 2, 0.9], [2, 2, 0.8, 2, 1.6], [9, 5, 4, 3, 0.75], [9.6, 4.2, 0.7, 0.7, 0.9], [11.6, 4.2, 0.7, 0.7, 0.9], [13.8, 0.3, 1.6, 6, 2.6]); }
  if (kind === 'township') { ground = [0, 0, 40, 30]; for (let x = 2; x < 38; x += 7) for (let z = 2; z < 28; z += 7) { if (rnd() < 0.15) { trees.push([x + 2.5, z + 2.5, 2]); continue; } boxes.push([x, z, 5, 5, 2 + Math.floor(rnd() * 4) * 3]); } }
  if (kind === 'tower') { ground = [0, 0, 20, 16]; boxes.push([2, 2, 16, 12, 4], [5, 4, 9, 8, 22], [14, 4, 2, 8, 12]); trees.push([1, 15, 1.2], [19, 15, 1.2]); }
  if (kind === 'landscape') { ground = [0, 0, 24, 18]; boxes.push([2, 2, 20, 14, 0.4], [4, 4, 8, 10, 0.9], [14, 6, 6, 8, 0.6], [6, 15, 12, 1, 1.2]); for (let i = 0; i < 9; i++) trees.push([3 + rnd() * 18, 3 + rnd() * 12, 0.9 + rnd() * 1.2]); }
  if (kind === 'chair') {
    ground = [0, 0, 8, 8];
    boxes.push([2, 2, 0.3, 0.3, 2.2], [5.4, 2, 0.3, 0.3, 2.2], [2, 5.4, 0.3, 0.3, 2.2], [5.4, 5.4, 0.3, 0.3, 2.2]);
    const seat = [2, 2, 3.7, 3.7, 2.55]; seat.base = 2.2;
    const back = [2, 2, 3.7, 0.3, 5.0]; back.base = 2.55;
    boxes.push(back, seat);
  }
  const C = Math.cos(Math.PI / 6), S = 0.5;
  const P = (x, y, z) => [(x - z) * C, (x + z) * S - y];
  const pts = [];
  const poly = (arr, cls) => { arr.forEach((p) => pts.push(p)); return `<path class="${cls}" pathLength="1" d="M${arr.map((p) => p[0].toFixed(2) + ' ' + p[1].toFixed(2)).join('L')}Z"/>`; };
  let out = '';
  if (ground) { const [x0, z0, w, d] = ground; out += poly([P(x0, 0, z0), P(x0 + w, 0, z0), P(x0 + w, 0, z0 + d), P(x0, 0, z0 + d)], 'draw gnd');
    for (let k = 1; k < 8; k++) { const a = P(x0 + (w * k) / 8, 0, z0), b = P(x0 + (w * k) / 8, 0, z0 + d); pts.push(a, b); out += `<path class="draw hatch" pathLength="1" d="M${a[0]} ${a[1]}L${b[0]} ${b[1]}"/>`; } }
  trees.forEach(([x, z, r]) => { const c = P(x, 0, z); out += `<ellipse class="draw tree" pathLength="1" cx="${c[0]}" cy="${c[1]}" rx="${r * 1.1}" ry="${r * 0.62}"/><path class="draw tree" pathLength="1" d="M${c[0]} ${c[1]}L${c[0]} ${c[1] - r * 1.3}"/><circle class="draw tree" pathLength="1" cx="${c[0]}" cy="${c[1] - r * 1.8}" r="${r * 0.9}"/>`; pts.push([c[0] - r, c[1] - r * 2.8], [c[0] + r, c[1] + r]); });
  boxes.slice().sort((a, b) => (a[0] + a[2] / 2 + a[1] + a[3] / 2) - (b[0] + b[2] / 2 + b[1] + b[3] / 2)).forEach((b) => {
    const [x0, z0, w, d, h] = b; const y0 = b.base || 0; const x1 = x0 + w, z1 = z0 + d, y1 = h;
    out += poly([P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)], 'draw face top');
    out += poly([P(x1, y0, z0), P(x1, y0, z1), P(x1, y1, z1), P(x1, y1, z0)], 'draw face fx');
    out += poly([P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], 'draw face fz');
    for (let y = y0 + 3.2; y < y1 - 0.5; y += 3.2) { const a = P(x0, y, z1), c = P(x1, y, z1), e = P(x1, y, z0); out += `<path class="draw floor" pathLength="1" d="M${a[0]} ${a[1]}L${c[0]} ${c[1]}L${e[0]} ${e[1]}"/>`; }
  });
  let mnx = 1e9, mny = 1e9, mxx = -1e9, mxy = -1e9; pts.forEach(([x, y]) => { mnx = Math.min(mnx, x); mny = Math.min(mny, y); mxx = Math.max(mxx, x); mxy = Math.max(mxy, y); });
  const pw = (mxx - mnx) * 0.18, ph = (mxy - mny) * 0.18;
  const vbw = mxx - mnx + pw * 2;
  return `<svg viewBox="${mnx - pw} ${mny - ph} ${vbw} ${mxy - mny + ph * 2}" preserveAspectRatio="xMidYMid meet" style="--sw:${(vbw / 620).toFixed(4)}" aria-hidden="true">${out}</svg>`;
}
$('#projects').innerHTML = PROJECTS.map((p, i) => `
  <article class="proj" data-f="${p.f}">
    <div class="proj__plate">${isoSVG(p.kind, 11 + i * 7)}<span class="ph">IMAGE PLACEHOLDER</span><span class="proj__id">${p.id}</span></div>
    <div class="proj__meta"><h3>${p.title}</h3><p>${p.tags.replace(' | ', ' <b>|</b> ')}</p></div>
  </article>`).join('');
$$('.proj').forEach((el) => {
  ScrollTrigger.create({ trigger: el, start: 'top 85%', once: true, onEnter: () => el.classList.add('is-in') });
  if (touch) return;
  const plate = $('.proj__plate', el);
  el.addEventListener('pointermove', (e) => { const r = plate.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5; plate.style.transform = `rotateY(${x * 8}deg) rotateX(${-y * 8}deg)`; });
  el.addEventListener('pointerleave', () => { plate.style.transform = ''; });
});
$$('#filters button').forEach((b) => b.addEventListener('click', () => {
  $$('#filters button').forEach((x) => x.classList.toggle('is-on', x === b));
  const f = b.dataset.f; $$('.proj').forEach((p) => p.classList.toggle('is-hidden', f !== 'all' && p.dataset.f !== f));
  ScrollTrigger.refresh();
}));

/* =========================================================
   04 People — read more
   ========================================================= */
$$('.person').forEach((p) => $('.link-more', p).addEventListener('click', () => {
  const o = p.classList.toggle('is-open'); $('.link-more', p).firstChild.textContent = o ? 'READ LESS ' : 'READ MORE ';
  setTimeout(() => ScrollTrigger.refresh(), 650);
}));

/* =========================================================
   05 Presence — survey plane with real coordinates
   ========================================================= */
const CITIES = [
  { n: 'MEHSANA', h: 84, ax: '-100%', lat: 23.588, lon: 72.369, note: 'A-211, Trogon Two, R. Road, Mehsana, Gujarat 384002' },
  { n: 'GANDHINAGAR', h: 74, ax: '0%', lat: 23.216, lon: 72.637, note: 'Studio address — to be added' },
  { n: 'AHMEDABAD', h: 30, ax: '0%', lat: 23.023, lon: 72.571, note: 'Studio address — to be added' },
  { n: 'JAMNAGAR', h: 70, ax: '-50%', lat: 22.47, lon: 70.058, note: 'Studio address — to be added' },
];
const LON0 = 69.5, LON1 = 73.3, LAT0 = 21.9, LAT1 = 24.1;
const toXY = (c) => [((c.lon - LON0) / (LON1 - LON0)) * 100, ((LAT1 - c.lat) / (LAT1 - LAT0)) * 100];
const plane = $('#surveyPlane');
let svg = '<svg viewBox="0 0 100 100" preserveAspectRatio="none">';
const [m, g, a, j] = CITIES.map(toXY);
svg += `<polyline points="${m[0]},${m[1]} ${g[0]},${g[1]} ${a[0]},${a[1]}" fill="none" stroke="#141414" stroke-width=".35" />`;
svg += `<line x1="${a[0]}" y1="${a[1]}" x2="${j[0]}" y2="${j[1]}" stroke="#141414" stroke-width=".3" stroke-dasharray="1.2 1" />`;
svg += `<line x1="${m[0]}" y1="${m[1]}" x2="${j[0]}" y2="${j[1]}" stroke="#595959" stroke-width=".2" stroke-dasharray=".6 1" />`;
[70, 71, 72, 73].forEach((lon) => { const x = ((lon - LON0) / (LON1 - LON0)) * 100; svg += `<text x="${x + .6}" y="98" font-size="2.4" fill="#595959" font-family="Sansation">${lon}°E</text><line x1="${x}" y1="0" x2="${x}" y2="100" stroke="#595959" stroke-width=".15"/>`; });
[22, 23, 24].forEach((lat) => { const y = ((LAT1 - lat) / (LAT1 - LAT0)) * 100; svg += `<text x="1" y="${y - .8}" font-size="2.4" fill="#595959" font-family="Sansation">${lat}°N</text><line x1="0" y1="${y}" x2="100" y2="${y}" stroke="#595959" stroke-width=".15"/>`; });
svg += '</svg>';
plane.innerHTML = svg + CITIES.map((c, i) => { const [x, y] = toXY(c); return `<div class="pin" data-i="${i}" style="left:${x}%;top:${y}%;--h:${c.h}px;--ax:${c.ax}"><i class="pin__ring" style="animation-delay:${i * 0.5}s"></i><i class="pin__dot"></i><div class="pin__bb"><i class="pin__stem"></i><span class="pin__label">${c.n}</span></div></div>`; }).join('');
$('#cities').innerHTML = CITIES.map((c, i) => `<li data-i="${i}"><span>${String(i + 1).padStart(2, '0')}</span><b>${c.n}</b><em>${c.lat.toFixed(2)}° N <b>|</b> ${c.lon.toFixed(2)}° E</em><small>${c.note}</small></li>`).join('');
const survey = $('#survey');
if (!touch) {
  survey.addEventListener('pointermove', (e) => { const r = survey.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5; plane.style.transform = `rotateX(${56 - y * 10}deg) rotateZ(${-28 + x * 12}deg)`; });
  survey.addEventListener('pointerleave', () => { plane.style.transform = ''; });
}
$$('#cities li').forEach((li) => {
  li.addEventListener('pointerenter', () => { $$('.pin').forEach((p) => p.classList.toggle('is-on', p.dataset.i === li.dataset.i)); });
  li.addEventListener('pointerleave', () => { $$('.pin').forEach((p) => p.classList.remove('is-on')); });
});
gsap.from(plane, { rotateX: 0, rotateZ: 0, scale: 0.9, opacity: 0, duration: 1.6, ease: 'power3.out', scrollTrigger: { trigger: '#survey', start: 'top 75%' }, clearProps: 'transform,opacity' });

/* =========================================================
   06 Contact form (preview only)
   ========================================================= */
$('#form').addEventListener('submit', (e) => {
  e.preventDefault(); const b = $('.btn span', e.target);
  b.textContent = 'ENQUIRY NOTED — PREVIEW ONLY'; setTimeout(() => { b.textContent = 'SEND ENQUIRY'; }, 2600);
});

/* go */
runIntro();
window.addEventListener('load', () => ScrollTrigger.refresh());
