import { useCallback, useEffect, useState } from 'react';
import { useGSAP } from '@gsap/react';
import { DEFAULT_CONTENT, type SiteContent } from '@arcen/shared';
import { fetchContent } from './lib/api';
import { gsap, ScrollTrigger, unlockScroll } from './lib/motion';
import { Intro } from './components/Intro';
import { Nav } from './components/Nav';
import { Hero } from './components/Hero';
import { Meaning } from './components/Meaning';
import { Services } from './components/Services';
import { Work } from './components/Work';
import { People } from './components/People';
import { Presence } from './components/Presence';
import { Contact } from './components/Contact';
import { Footer } from './components/Footer';

export default function App() {
  // Approved copy renders instantly; the API (database) version replaces it when it arrives.
  const [content, setContent] = useState<SiteContent>(DEFAULT_CONTENT);
  const [revealed, setRevealed] = useState(false);
  const [introGone, setIntroGone] = useState(false);

  useEffect(() => {
    const ac = new AbortController();
    fetchContent(ac.signal)
      .then((c) => { setContent(c); requestAnimationFrame(() => ScrollTrigger.refresh()); })
      .catch(() => { /* keep bundled content */ });
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
    const onLoad = () => ScrollTrigger.refresh();
    window.addEventListener('load', onLoad);
    return () => { ac.abort(); window.removeEventListener('load', onLoad); };
  }, []);

  useGSAP(() => {
    ScrollTrigger.batch('.reveal', {
      start: 'top 88%',
      onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 1.4, ease: 'expo.out', stagger: 0.1, overwrite: true }),
    });
  });

  const onReveal = useCallback(() => {
    document.body.classList.remove('is-loading');
    unlockScroll();
    setRevealed(true);
  }, []);
  const onIntroDone = useCallback(() => setIntroGone(true), []);

  return (
    <>
      {!introGone && <Intro onReveal={onReveal} onDone={onIntroDone} />}
      <div className="grain" aria-hidden="true" />
      <Nav />
      <main id="top">
        <Hero started={revealed} />
        <Meaning />
        <Services services={content.services} sectors={content.sectors} />
        <Work projects={content.projects} />
        <People team={content.team} />
        <Presence studios={content.studios} />
        <Contact />
      </main>
      <Footer cities={content.studios.map((s) => s.city)} />
    </>
  );
}
