import { BRAND } from '@arcen/shared';
import { Lockup } from './Nav';

export function Footer({ cities }: { cities: string[] }) {
  return (
    <footer className="footer">
      <div className="wrap">
        <div className="footer__top">
          <Lockup foot />
          <p className="footer__tag">DREAM <b>|</b> DESIGN <b>|</b> DEVELOP</p>
        </div>
        <div className="footer__strip">{cities.map((c, i) => <span key={c}>{i > 0 && <b> | </b>}{c}</span>)}</div>
        <div className="footer__bottom">
          <a href={BRAND.whatsapp} target="_blank" rel="noopener noreferrer">WHATSAPP {BRAND.phone}</a>
          <a href={`mailto:${BRAND.email}`}>{BRAND.email.toUpperCase()}</a>
          {BRAND.instagram && <a href={BRAND.instagram} target="_blank" rel="noopener noreferrer">INSTAGRAM</a>}
          <span>© {new Date().getFullYear()} ARCEN ARCHITECTS</span>
        </div>
      </div>
    </footer>
  );
}
