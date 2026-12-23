import { useEffect, useMemo, useRef, useState } from 'react';
import type { Discipline, Project } from '@arcen/shared';
import { isoSVG } from '../lib/iso';
import { isTouch, ScrollTrigger } from '../lib/motion';

const FILTERS: ('all' | Discipline)[] = ['all', 'architecture', 'interior', 'planning'];

function ProjectCard({ p, index }: { p: Project; index: number }) {
  const card = useRef<HTMLElement>(null);
  const plate = useRef<HTMLDivElement>(null);
  const svg = useMemo(() => (p.imageUrl ? '' : isoSVG(p.plate, 11 + index * 7)), [p.imageUrl, p.plate, index]);

  useEffect(() => {
    const el = card.current!;
    const st = ScrollTrigger.create({ trigger: el, start: 'top 86%', once: true, onEnter: () => el.classList.add('is-in') });
    if (isTouch) return () => st.kill();
    let raf = 0, rx = 0, ry = 0;
    const move = (e: PointerEvent) => {
      const r = plate.current!.getBoundingClientRect();
      ry = ((e.clientX - r.left) / r.width - 0.5) * 8; rx = -((e.clientY - r.top) / r.height - 0.5) * 8;
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; plate.current!.style.transform = `rotateY(${ry}deg) rotateX(${rx}deg)`; });
    };
    const leave = () => { cancelAnimationFrame(raf); raf = 0; plate.current!.style.transform = ''; };
    el.addEventListener('pointermove', move, { passive: true }); el.addEventListener('pointerleave', leave);
    return () => { st.kill(); el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); cancelAnimationFrame(raf); };
  }, []);

  return (
    <article className="proj" ref={card}>
      <div className="proj__plate" ref={plate}>
        {p.imageUrl
          ? <img src={p.imageUrl} alt={p.title} loading="lazy" decoding="async" className="proj__img" />
          : <div className="proj__svg" dangerouslySetInnerHTML={{ __html: svg }} />}
        {p.isPlaceholder && <span className="ph">IMAGE PLACEHOLDER</span>}
        <span className="proj__id">{p.code}</span>
      </div>
      <div className="proj__meta">
        <h3>{p.title}</h3>
        <p>{p.typology} <b>|</b> {p.city}{p.year ? <> <b>|</b> {p.year}</> : null}</p>
      </div>
    </article>
  );
}

export function Work({ projects }: { projects: Project[] }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('all');
  const shown = projects.filter((p) => filter === 'all' || p.discipline === filter);
  useEffect(() => { const id = requestAnimationFrame(() => ScrollTrigger.refresh()); return () => cancelAnimationFrame(id); }, [filter]);

  return (
    <section className="work band" id="work">
      <div className="wrap">
        <header className="sec-head">
          <span className="sec-num">03</span>
          <h2>Selected Work</h2>
          <div className="filters">
            {FILTERS.map((f) => <button key={f} className={f === filter ? 'is-on' : ''} onClick={() => setFilter(f)}>{f.toUpperCase()}</button>)}
          </div>
        </header>
        {projects.some((p) => p.isPlaceholder) && <p className="note">Drawings below are placeholders until project photography is supplied.</p>}
        <div className="projects">
          {shown.map((p, i) => <ProjectCard key={p.id} p={p} index={projects.indexOf(p) >= 0 ? projects.indexOf(p) : i} />)}
        </div>
      </div>
    </section>
  );
}
