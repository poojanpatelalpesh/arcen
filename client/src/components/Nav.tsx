import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { BRAND } from '@arcen/shared';
import { scrollToTarget } from '../lib/motion';
import { asset } from '../lib/env';

const LINKS = [['#meaning', 'Studio'], ['#services', 'Services'], ['#work', 'Work'], ['#people', 'People'], ['#contact', 'Contact']] as const;

export function useAnchor(after?: () => void) {
  return (e: MouseEvent<HTMLAnchorElement>) => {
    const href = e.currentTarget.getAttribute('href');
    if (!href || !href.startsWith('#') || href.length < 2) return;
    e.preventDefault(); after?.(); scrollToTarget(href);
  };
}

export function Lockup({ foot = false }: { foot?: boolean }) {
  return (
    <span className={`lockup${foot ? ' lockup--foot' : ''}`}>
      <img src={asset('img/arcen-a-256.png')} alt="" className="lockup__a" width={34} height={34} />
      <span className="lockup__rule" />
      <span className="lockup__word"><b>ARCEN</b><small>ARCHITECTS</small></span>
    </span>
  );
}

export function Nav() {
  const nav = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  const go = useAnchor(() => setOpen(false));

  useEffect(() => {
    let lastY = window.scrollY, raf = 0;
    const update = () => {
      raf = 0; const y = window.scrollY, vh = window.innerHeight, el = nav.current; if (!el) return;
      el.classList.toggle('is-solid', y > vh * 2.6);
      if (y > vh * 3.2 && y > lastY + 4) el.classList.add('is-hidden');
      else if (y < lastY - 4 || y <= vh * 3.2) el.classList.remove('is-hidden');
      lastY = y;
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); };
  }, []);

  useEffect(() => { document.documentElement.classList.toggle('menu-open', open); }, [open]);

  return (
    <>
      <header className="nav" ref={nav}>
        <a href="#top" onClick={go} aria-label="ARCEN Architects home"><Lockup /></a>
        <nav className="nav__links" aria-label="Primary">
          {LINKS.map(([h, l]) => <a key={h} href={h} onClick={go}>{l}</a>)}
        </nav>
        <a className="nav__cta" href={BRAND.whatsapp} target="_blank" rel="noopener noreferrer">{BRAND.phone}</a>
        <button className="nav__burger" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}><i /><i /></button>
      </header>
      <div className={`mnav${open ? ' is-open' : ''}`} aria-hidden={!open}>
        {LINKS.map(([h, l]) => <a key={h} href={h} onClick={go} tabIndex={open ? 0 : -1}>{l}</a>)}
        <p>MEHSANA | GANDHINAGAR | AHMEDABAD | JAMNAGAR</p>
      </div>
    </>
  );
}
