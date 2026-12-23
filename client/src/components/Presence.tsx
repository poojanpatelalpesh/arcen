import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useGSAP } from '@gsap/react';
import type { Studio } from '@arcen/shared';
import { gsap, isTouch } from '../lib/motion';

const LON0 = 69.5, LON1 = 73.3, LAT0 = 21.9, LAT1 = 24.1;
const toXY = (s: Pick<Studio, 'lat' | 'lon'>) => [((s.lon - LON0) / (LON1 - LON0)) * 100, ((LAT1 - s.lat) / (LAT1 - LAT0)) * 100] as const;
/* label stem heights / anchors so neighbouring cities never collide */
const PIN_STYLE: Record<string, { h: number; ax: string }> = {
  MEHSANA: { h: 84, ax: '-100%' }, GANDHINAGAR: { h: 74, ax: '0%' }, AHMEDABAD: { h: 30, ax: '0%' }, JAMNAGAR: { h: 70, ax: '-50%' },
};

export function Presence({ studios }: { studios: Studio[] }) {
  const section = useRef<HTMLElement>(null);
  const survey = useRef<HTMLDivElement>(null);
  const plane = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const pts = studios.map(toXY);
  const byCity = (c: string) => studios.findIndex((s) => s.city === c);
  const [m, g, a, j] = ['MEHSANA', 'GANDHINAGAR', 'AHMEDABAD', 'JAMNAGAR'].map((c) => pts[byCity(c)]);

  /* The plane must compose as rotateX → rotateZ (pin labels counter-rotate in that
     order), so we tween plain numbers and write the transform ourselves. */
  const tf = useRef({ rx: 56, rz: -28, s: 1 });
  const render = () => { const t = tf.current; if (plane.current) plane.current.style.transform = `rotateX(${t.rx}deg) rotateZ(${t.rz}deg) scale(${t.s})`; };

  /* pointer tilt — weighted, eased follow */
  useEffect(() => {
    if (isTouch) return;
    const el = survey.current!;
    const to = (rx: number, rz: number) => gsap.to(tf.current, { rx, rz, duration: 1.2, ease: 'power3.out', overwrite: 'auto', onUpdate: render });
    const move = (e: PointerEvent) => { const r = el.getBoundingClientRect(); to(56 - ((e.clientY - r.top) / r.height - 0.5) * 10, -28 + ((e.clientX - r.left) / r.width - 0.5) * 12); };
    const leave = () => to(56, -28);
    el.addEventListener('pointermove', move, { passive: true }); el.addEventListener('pointerleave', leave);
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
  }, []);

  /* entrance: the survey sheet lifts from flat into its tilted pose */
  useGSAP(() => {
    Object.assign(tf.current, { rx: 0, rz: 0, s: 0.9 }); render();
    gsap.set(plane.current, { opacity: 0 });
    gsap.timeline({ scrollTrigger: { trigger: survey.current, start: 'top 78%' } })
      .to(tf.current, { rx: 56, rz: -28, s: 1, duration: 2, ease: 'expo.out', onUpdate: render }, 0)
      .to(plane.current, { opacity: 1, duration: 1.2, ease: 'power2.out' }, 0);
  }, { scope: section });

  return (
    <section className="presence band" id="presence" ref={section}>
      <div className="wrap">
        <header className="sec-head">
          <span className="sec-num">05</span>
          <h2>Studio Presence</h2>
          <span className="sec-meta">GUJARAT <b>|</b> INDIA</span>
        </header>
        <div className="presence__grid">
          <div className="survey" ref={survey}>
            <div className="survey__plane" ref={plane}>
              <svg viewBox="0 0 100 100" preserveAspectRatio="none">
                {m && g && a && <polyline points={`${m[0]},${m[1]} ${g[0]},${g[1]} ${a[0]},${a[1]}`} fill="none" stroke="#141414" strokeWidth=".35" />}
                {a && j && <line x1={a[0]} y1={a[1]} x2={j[0]} y2={j[1]} stroke="#141414" strokeWidth=".3" strokeDasharray="1.2 1" />}
                {m && j && <line x1={m[0]} y1={m[1]} x2={j[0]} y2={j[1]} stroke="#595959" strokeWidth=".2" strokeDasharray=".6 1" />}
                {[70, 71, 72, 73].map((lon) => { const x = ((lon - LON0) / (LON1 - LON0)) * 100; return <g key={lon}><text x={x + 0.6} y="98" fontSize="2.4" fill="#595959" fontFamily="Sansation">{lon}°E</text><line x1={x} y1="0" x2={x} y2="100" stroke="#595959" strokeWidth=".15" /></g>; })}
                {[22, 23, 24].map((lat) => { const y = ((LAT1 - lat) / (LAT1 - LAT0)) * 100; return <g key={lat}><text x="1" y={y - 0.8} fontSize="2.4" fill="#595959" fontFamily="Sansation">{lat}°N</text><line x1="0" y1={y} x2="100" y2={y} stroke="#595959" strokeWidth=".15" /></g>; })}
              </svg>
              {studios.map((s, i) => {
                const [x, y] = pts[i]; const ps = PIN_STYLE[s.city] ?? { h: 60, ax: '-50%' };
                return (
                  <div key={s.id} className={`pin${hover === i ? ' is-on' : ''}`} style={{ left: `${x}%`, top: `${y}%`, '--h': `${ps.h}px`, '--ax': ps.ax } as CSSProperties}>
                    <i className="pin__ring" style={{ animationDelay: `${i * 0.5}s` }} /><i className="pin__dot" />
                    <div className="pin__bb"><i className="pin__stem" /><span className="pin__label">{s.city}</span></div>
                  </div>
                );
              })}
            </div>
          </div>
          <ul className="cities">
            {studios.map((s, i) => (
              <li key={s.id} className={hover === i ? 'is-on' : ''} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}>
                <span>{String(i + 1).padStart(2, '0')}</span>
                <b>{s.city}</b>
                <em>{s.lat.toFixed(2)}° N <b>|</b> {s.lon.toFixed(2)}° E</em>
                <small>{s.address ? (s.mapsUrl ? <a href={s.mapsUrl} target="_blank" rel="noopener noreferrer">{s.address}</a> : s.address) : 'By appointment'}</small>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
