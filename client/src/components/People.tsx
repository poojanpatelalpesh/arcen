import { useState } from 'react';
import type { TeamMember } from '@arcen/shared';
import { ScrollTrigger } from '../lib/motion';

function Person({ m, alt }: { m: TeamMember; alt: boolean }) {
  const [open, setOpen] = useState(false);
  const [first, ...rest] = m.bio;
  const toggle = () => { setOpen((o) => !o); setTimeout(() => ScrollTrigger.refresh(), 700); };
  const quals = m.qualifications.split('|').map((q) => q.trim());
  return (
    <article className={`person reveal${alt ? ' person--alt' : ''}${open ? ' is-open' : ''}`}>
      <figure className="portrait">
        {m.portraitUrl
          ? <img src={m.portraitUrl} alt={m.name} loading="lazy" decoding="async" />
          : <div className="portrait__ph"><span>PORTRAIT 4:5</span><span>MONOCHROME</span></div>}
      </figure>
      <div className="person__body">
        <h3>{m.name}</h3>
        <div className="h-rule" />
        <p className="role">{m.role}</p>
        <p className="meta">{quals.map((q, i) => <span key={q}>{i > 0 && <b> | </b>}{q}</span>)}</p>
        <p>{first}</p>
        {rest.length > 0 && (
          <>
            <div className="more">{rest.map((t) => <p key={t.slice(0, 24)}>{t}</p>)}</div>
            <button className="link-more" aria-expanded={open} onClick={toggle}>{open ? 'READ LESS' : 'READ MORE'} <i>+</i></button>
          </>
        )}
      </div>
    </article>
  );
}

export function People({ team }: { team: TeamMember[] }) {
  const lead = team.length <= 2;
  return (
    <section className="people" id="people">
      <div className="wrap">
        <header className="sec-head">
          <span className="sec-num">04</span>
          <h2>{lead ? 'Principal & Partner' : 'The Studio'}</h2>
          <span className="sec-meta">THE STUDIO</span>
        </header>
        {team.map((m, i) => <Person key={m.id} m={m} alt={i % 2 === 1} />)}
      </div>
    </section>
  );
}
