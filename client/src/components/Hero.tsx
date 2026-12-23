import { useEffect, useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';
import { PlanScene } from '../lib/PlanScene';
import { gsap, heroReady, isTouch, onFrame, ScrollTrigger } from '../lib/motion';

const STAGES = [
  { n: '01', t: 'DREAM', d: 'Every project begins with a dream.' },
  { n: '02', t: 'DESIGN', d: 'It takes shape through thoughtful design.' },
  { n: '03', t: 'DEVELOP', d: 'It comes to life through systematic development and precise execution.' },
];
const TITLE_BLOCK = [['SITE PLAN', '1 : 200', 'A-000'], ['AXONOMETRIC', '1 : 100', 'A-101'], ['MASSING MODEL', 'N.T.S.', 'A-301']];

export function Hero({ started }: { started: boolean }) {
  const section = useRef<HTMLElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<PlanScene | null>(null);
  const chx = useRef<HTMLElement>(null), chy = useRef<HTMLElement>(null);
  const cx = useRef<HTMLElement>(null), cy = useRef<HTMLElement>(null);
  const [stage, setStage] = useState(0);

  /* WebGL scene lifecycle */
  useEffect(() => {
    // Each scene owns a fresh <canvas>: a disposed renderer's lost context can never be reused
    // (matters for React StrictMode double-mounts and hot reload).
    const cv = document.createElement('canvas'); cv.className = 'hero__canvas';
    pin.current!.prepend(cv);
    let scene: PlanScene | null = null;
    try { scene = new PlanScene(cv); } catch (e) { console.warn('WebGL unavailable', e); cv.remove(); heroReady.resolve(); return; }
    sceneRef.current = scene;
    scene.init().then(() => heroReady.resolve(), () => heroReady.resolve());
    const off = onFrame((dt) => scene!.tick(dt));

    const st = ScrollTrigger.create({
      trigger: section.current, start: 'top top', end: 'bottom bottom',
      onUpdate(self) {
        scene!.setProgress(self.progress);
        const i = self.progress < 0.3 ? 0 : self.progress < 0.62 ? 1 : 2;
        setStage((s) => (s === i ? s : i));
      },
    });
    const io = new IntersectionObserver(([e]) => scene!.setActive(e.isIntersecting), { threshold: 0 });
    io.observe(section.current!);

    /* CAD crosshair + world coordinates (desktop) */
    const el = pin.current!;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect(); const x = e.clientX - r.left, y = e.clientY - r.top;
      if (chx.current) chx.current.style.transform = `translate3d(0,${y}px,0)`;
      if (chy.current) chy.current.style.transform = `translate3d(${x}px,0,0)`;
      const w = scene!.pointer((x / r.width) * 2 - 1, (y / r.height) * 2 - 1);
      if (w && cx.current && cy.current) { cx.current.textContent = w.x.toFixed(2).padStart(7, '0'); cy.current.textContent = (-w.z).toFixed(2).padStart(7, '0'); }
    };
    if (!isTouch) el.addEventListener('pointermove', move, { passive: true });

    return () => { off(); st.kill(); io.disconnect(); el.removeEventListener('pointermove', move); scene!.dispose(); cv.remove(); sceneRef.current = null; };
  }, []);

  /* initial state + scroll-linked copy fade */
  useGSAP(() => {
    gsap.set('.hero__title .line > span', { yPercent: 105, y: 0 });
    gsap.to('.hero__copy', { autoAlpha: 0, y: -40, ease: 'none', scrollTrigger: { trigger: section.current, start: 'top top', end: () => '+=' + window.innerHeight * 0.7, scrub: 0.4 } });
    gsap.to('.scrollcue', { autoAlpha: 0, ease: 'none', scrollTrigger: { trigger: section.current, start: 'top top', end: () => '+=' + window.innerHeight * 0.3, scrub: 0.4 } });
  }, { scope: section });

  /* entrance after the intro */
  useGSAP(() => {
    if (!started) return;
    sceneRef.current?.start();
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
    tl.to('.hero__title .line > span', { yPercent: 0, duration: 1.5, stagger: 0.11 }, 0)
      .to('.hero__rule', { scaleX: 1, duration: 1.3, ease: 'power3.inOut' }, 0.45)
      .to('.hero__tag', { opacity: 1, duration: 1.0, ease: 'power2.out' }, 0.8)
      .from('.stages li > *', { opacity: 0, x: 24, duration: 1.2, stagger: 0.05, clearProps: 'opacity,transform' }, 0.55)
      .from('.titleblock', { opacity: 0, y: 24, duration: 1.2 }, 0.9)
      .to('.scrollcue', { opacity: 1, duration: 1.0 }, 3.0);
  }, { scope: section, dependencies: [started] });

  const [drawing, scale, no] = TITLE_BLOCK[stage];
  return (
    <section className="hero" id="hero" ref={section}>
      <div className="hero__pin" ref={pin}>
        <div className="sheet" aria-hidden="true">
          <i className="sheet__tick t1" /><i className="sheet__tick t2" /><i className="sheet__tick t3" /><i className="sheet__tick t4" />
          <div className="sheet__ruler sheet__ruler--top" /><div className="sheet__ruler sheet__ruler--left" />
        </div>

        <div className="hero__copy">
          <p className="eyebrow">ARCHITECTURE <b>|</b> INTERIOR <b>|</b> PLANNING</p>
          <h1 className="hero__title">
            <span className="line"><span>Architectural Responses</span></span>
            <span className="line"><span>to Context, Environment,</span></span>
            <span className="line"><span>and Nature</span></span>
          </h1>
          <div className="hero__rule" />
          <p className="hero__tag">DREAM <b>|</b> DESIGN <b>|</b> DEVELOP</p>
        </div>

        <ol className="stages">
          {STAGES.map((s, i) => (
            <li key={s.t} className={i === stage ? 'is-active' : ''}><span>{s.n}</span><div><b>{s.t}</b><em>{s.d}</em></div></li>
          ))}
        </ol>

        <div className="titleblock" aria-hidden="true">
          <div className="tb__row tb__row--head"><b>ARCEN</b> ARCHITECTS</div>
          <div className="tb__row"><span>DRAWING</span><em>{drawing}</em></div>
          <div className="tb__row tb__split"><div><span>SCALE</span><em>{scale}</em></div><div><span>DRG. NO.</span><em>{no}</em></div></div>
          <div className="tb__row tb__split"><div><span>PLOT</span><em>18.00 × 30.00 M</em></div><div><span>NORTH</span><em>↑</em></div></div>
        </div>

        <div className="coords" aria-hidden="true">X <em ref={cx}>000.00</em> &nbsp; Y <em ref={cy}>000.00</em></div>
        <div className="crosshair" aria-hidden="true"><i className="ch-x" ref={chx} /><i className="ch-y" ref={chy} /></div>
        <div className="scrollcue" aria-hidden="true"><span>SCROLL TO BUILD</span><i /></div>
      </div>
    </section>
  );
}
