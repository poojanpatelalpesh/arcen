import { useEffect, useRef } from 'react';
import { autoSizeCanvas, drawFrame, FRAME_COUNT, firstFrameReady, loadFrames } from '../lib/frames';
import { gsap, heroReady, lockScroll, reducedMotion } from '../lib/motion';
import { asset } from '../lib/env';

const timeout = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 3.0 s — one 360° revolve of the Möbius "A", then the sheet wipes up. */
export function Intro({ onReveal, onDone }: { onReveal: () => void; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const deg = useRef<HTMLSpanElement>(null);
  const fallback = useRef<HTMLImageElement>(null);

  useEffect(() => {
    let cancelled = false; let tl: gsap.core.Timeline | null = null;
    const cv = canvas.current!; let frame = 0;
    const stopSizing = autoSizeCanvas(cv, () => drawFrame(cv, frame));
    lockScroll();
    const q = gsap.utils.selector(root);
    gsap.set(q('.intro__word span'), { yPercent: 110, y: 0 });
    gsap.set(root.current, { clipPath: 'inset(0% 0% 0% 0%)' });

    (async () => {
      await Promise.race([Promise.all([loadFrames(), heroReady.promise]), timeout(7000)]);
      if (cancelled) return;
      if (!firstFrameReady() && fallback.current) fallback.current.style.opacity = '1';
      drawFrame(cv, 0);
      const rot = { v: 0 }; let last = -1;
      const spin = reducedMotion ? 0.6 : 3;
      tl = gsap.timeline({ defaults: { ease: 'expo.out' } })
        .to(rot, {
          v: 1, duration: spin, ease: 'sine.inOut',
          onUpdate() {
            frame = Math.round(rot.v * FRAME_COUNT) % FRAME_COUNT;
            if (frame !== last) { drawFrame(cv, frame); last = frame; }
            if (deg.current) deg.current.textContent = String(Math.round(rot.v * 360)).padStart(3, '0') + '°';
          },
        }, 0)
        .to(q('.intro__word span'), { yPercent: 0, duration: 1.1, stagger: 0.07 }, 0.3)
        .to(q('.intro__sub'), { opacity: 1, duration: 1.0, ease: 'power2.out' }, 0.95)
        .to(q('.intro__bar i'), { scaleX: 1, duration: 1.3, ease: 'power3.inOut' }, 1.05)
        .to(q('.intro__tag'), { opacity: 1, duration: 0.8, ease: 'power2.out' }, 1.85)
        .to(root.current, { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.15, ease: 'expo.inOut' }, reducedMotion ? 0.7 : spin + 0.2)
        .add(onReveal, reducedMotion ? 0.9 : spin + 0.5)
        .add(onDone);
    })();

    return () => { cancelled = true; tl?.kill(); stopSizing(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="intro" ref={root} aria-hidden="true">
      <div className="intro__grid" />
      <div className="intro__stage">
        <canvas ref={canvas} />
        <img className="intro__fallback" ref={fallback} src={asset('img/arcen-a-512.png')} alt="" />
      </div>
      <div className="intro__mark">
        <div className="intro__word">{'ARCEN'.split('').map((c) => <span key={c}>{c}</span>)}</div>
        <div className="intro__sub">ARCHITECTS</div>
        <div className="intro__bar"><i /></div>
        <div className="intro__tag">DREAM <b>|</b> DESIGN <b>|</b> DEVELOP</div>
      </div>
      <div className="intro__meta"><span>ROTATION</span><span className="intro__deg" ref={deg}>000°</span></div>
    </div>
  );
}
