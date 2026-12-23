/* Line icons for the 10 service verticals (index = sort order − 1). */
const ICONS: JSX.Element[] = [
  <><polyline points="8,48 8,22 37,6 66,22 66,48" /><line x1="2" y1="48" x2="72" y2="48" /><rect x="30" y="30" width="14" height="18" /></>,
  <><polyline points="10,6 22,16 52,16 64,6" /><polyline points="22,16 22,40 52,40 52,16" /><line x1="10" y1="50" x2="22" y2="40" /><line x1="64" y1="50" x2="52" y2="40" /><rect x="30" y="31" width="14" height="9" /></>,
  <><rect x="6" y="6" width="62" height="42" /><line x1="27" y1="6" x2="27" y2="48" /><line x1="47" y1="6" x2="47" y2="48" /><line x1="6" y1="27" x2="68" y2="27" /><circle cx="57" cy="37" r="5" /></>,
  <><circle cx="24" cy="22" r="12" /><line x1="24" y1="34" x2="24" y2="48" /><circle cx="52" cy="29" r="8" /><line x1="52" y1="37" x2="52" y2="48" /><line x1="2" y1="48" x2="72" y2="48" /></>,
  <><polyline points="22,4 22,30 52,30" /><line x1="22" y1="30" x2="22" y2="50" /><line x1="52" y1="30" x2="52" y2="50" /><line x1="22" y1="14" x2="30" y2="14" /></>,
  <><polygon points="37,4 64,18 64,40 37,52 10,40 10,18" /><polyline points="10,18 37,30 64,18" /><line x1="37" y1="30" x2="37" y2="52" /></>,
  <><rect x="14" y="4" width="46" height="46" /><line x1="14" y1="4" x2="60" y2="50" /><line x1="60" y1="4" x2="14" y2="50" /><circle cx="37" cy="27" r="9" /></>,
  <><polyline points="16,4 48,4 58,14 58,50 16,50 16,4" /><polyline points="48,4 48,14 58,14" /><polyline points="26,32 34,40 48,24" /></>,
  <><line x1="6" y1="6" x2="6" y2="50" /><line x1="6" y1="50" x2="70" y2="50" /><rect x="12" y="10" width="22" height="7" /><rect x="26" y="22" width="26" height="7" /><rect x="40" y="34" width="26" height="7" /></>,
  <><circle cx="22" cy="27" r="11" /><circle cx="22" cy="27" r="4" /><polyline points="33,27 68,27 68,35" /><line x1="58" y1="27" x2="58" y2="34" /></>,
];

export function ServiceIcon({ index }: { index: number }) {
  return <svg className="svc__icon" viewBox="0 0 74 54" aria-hidden="true">{ICONS[index % ICONS.length]}</svg>;
}
