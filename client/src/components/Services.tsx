import { useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';
import type { Service } from '@arcen/shared';
import { gsap, isTouch } from '../lib/motion';
import { ServiceIcon } from './ServiceIcon';

export function Services({ services, sectors }: { services: Service[]; sectors: string[] }) {
  const section = useRef<HTMLElement>(null);
  const [open, setOpen] = useState<number | null>(null);

  useGSAP(() => {
    gsap.from('.svc__row', { opacity: 0, y: 28, duration: 1.2, ease: 'expo.out', stagger: 0.05, scrollTrigger: { trigger: '.svc', start: 'top 82%' } });
  }, { scope: section });

  const strip = [...sectors, ...sectors];
  return (
    <section className="services" id="services" ref={section}>
      <div className="wrap">
        <header className="sec-head">
          <span className="sec-num">02</span>
          <h2>Services</h2>
          <span className="sec-meta">{services.length} VERTICALS <b>|</b> ONE STUDIO</span>
        </header>
        <div className="svc">
          {services.map((s, i) => (
            <div key={s.id} className={`svc__row${open === s.id ? ' is-open' : ''}`} tabIndex={0}
              onClick={() => isTouch && setOpen((o) => (o === s.id ? null : s.id))}>
              <span className="svc__num">{String(i + 1).padStart(2, '0')}</span>
              <span className="svc__title">{s.title}</span>
              <span className="svc__sub">{s.subtitle}</span>
              <ServiceIcon index={s.sortOrder - 1} />
              <p className="svc__scope">{s.scope}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="sectors" aria-label="Sectors served">
        <div className="sectors__track">
          {strip.map((s, i) => <span key={i} className="sectors__item"><span>{s}</span><b>|</b></span>)}
        </div>
      </div>
    </section>
  );
}
