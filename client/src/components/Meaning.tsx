import { useEffect, useRef } from 'react';
import { useGSAP } from '@gsap/react';
import { autoSizeCanvas, drawFrame, FRAME_COUNT, loadFrames } from '../lib/frames';
import { damp, gsap, onFrame, ScrollTrigger } from '../lib/motion';

const ACRO = [['A', 'Architectural'], ['R', 'Responses to'], ['C', 'Context'], ['E', 'Environment, and'], ['N', 'Nature']];

export function Meaning() {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const deg = useRef<HTMLSpanElement>(null);

  /* Emblem: scroll sets a target; the drawn frame eases toward it every tick */
  useEffect(() => {
    const cv = canvas.current!; let target = 0, current = 0, drawn = -1, visible = false;
    const paint = () => { drawFrame(cv, current, 0.1); drawn = Math.round(current); };
    const stopSizing = autoSizeCanvas(cv, paint);
    loadFrames().then(paint);
    const st = ScrollTrigger.create({
      trigger: section.current, start: 'top bottom', end: 'bottom top',
      onUpdate: (s) => { target = s.progress * 2 * FRAME_COUNT; },     // two revolutions through the section
      onToggle: (s) => { visible = s.isActive; },
    });
    const off = onFrame((dt) => {
      if (!visible) return;
      current = damp(current, target, 6, dt);
      if (Math.round(current) !== drawn) {
        paint();
        if (deg.current) deg.current.textContent = String(Math.round(((current / FRAME_COUNT) * 360) % 360)).padStart(3, '0') + '°';
      }
    });
    return () => { off(); st.kill(); stopSizing(); };
  }, []);

  useGSAP(() => {
    gsap.from('.acro li', { yPercent: 60, opacity: 0, duration: 1.4, ease: 'expo.out', stagger: 0.09, scrollTrigger: { trigger: '.acro', start: 'top 82%' } });
  }, { scope: section });

  return (
    <section className="meaning band" id="meaning" ref={section}>
      <div className="wrap">
        <header className="sec-head">
          <span className="sec-num">01</span>
          <h2>The Meaning Behind ARCEN</h2>
          <span className="sec-meta">STUDIO <b>|</b> PHILOSOPHY</span>
        </header>

        <div className="meaning__grid">
          <div className="meaning__model">
            <div className="model-sticky">
              <canvas ref={canvas} />
              <div className="model-cap"><span>MÖBIUS "A"</span><span ref={deg}>000°</span></div>
            </div>
          </div>
          <div className="meaning__acro">
            <ul className="acro">{ACRO.map(([l, w]) => <li key={l}><b>{l}</b><span>{w}</span></li>)}</ul>
            <p className="lead reveal">The name ARCEN reflects our belief that meaningful architecture emerges from a thoughtful understanding of its surroundings.</p>
          </div>
        </div>

        <div className="artsci">
          <div className="artsci__col reveal">
            <span className="kicker">ART</span>
            <h3>Imagination, expression, emotion.</h3>
            <p>Rooted in the intersection of Art and Science, ARCEN represents the balance between creativity and technical precision. Art brings imagination, expression, and emotion.</p>
          </div>
          <div className="artsci__bar"><span>×</span></div>
          <div className="artsci__col reveal">
            <span className="kicker">SCIENCE</span>
            <h3>Logic, rationality, structural discipline.</h3>
            <p>Science introduces logic, rationality, and structural discipline. Architecture finds its true meaning where these two dimensions converge — creative vision meeting contextual understanding and scientific reasoning.</p>
          </div>
        </div>

        <p className="statement reveal">Spaces that are <em>purposeful</em>, <em>timeless</em>, and <em>enduring</em>.</p>
      </div>
    </section>
  );
}
