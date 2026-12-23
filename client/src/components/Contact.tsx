import { useState, type ChangeEvent, type FormEvent } from 'react';
import { BRAND, enquirySchema, fieldErrors, PROJECT_TYPES, type EnquiryInput, type ProjectType } from '@arcen/shared';
import { ApiFailure, PreviewOnly, submitEnquiry } from '../lib/api';

type Status = 'idle' | 'sending' | 'sent' | 'error' | 'preview';
const EMPTY: EnquiryInput = { name: '', phone: '', email: '', city: '', projectType: 'RESIDENTIAL', message: '', company: '' };

export function Contact() {
  const [form, setForm] = useState<EnquiryInput>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<Status>('idle');
  const [message, setMessage] = useState('');

  const set = (k: keyof EnquiryInput) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    if (errors[k]) setErrors((x) => { const n = { ...x }; delete n[k]; return n; });
  };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = enquirySchema.safeParse(form);
    if (!parsed.success) { setErrors(fieldErrors(parsed.error)); setStatus('error'); setMessage('Please check the highlighted fields.'); return; }
    setStatus('sending'); setMessage('');
    try {
      await submitEnquiry(form);
      setStatus('sent'); setForm(EMPTY); setErrors({});
      setMessage('Thank you. Your enquiry has been received — the studio will be in touch shortly.');
    } catch (err) {
      if (err instanceof PreviewOnly) {
        setStatus('preview'); setErrors({});
        setMessage(`Preview site — the form is not connected yet. Please WhatsApp ${BRAND.phone} or email ${BRAND.email}.`);
        return;
      }
      const f = err instanceof ApiFailure ? err : new ApiFailure('Something went wrong. Please try again.');
      setErrors(f.fields); setStatus('error'); setMessage(f.message);
    }
  }

  const field = (k: 'name' | 'phone' | 'email' | 'city', label: string, type = 'text', auto?: string) => (
    <div className={`field${errors[k] ? ' has-error' : ''}`}>
      <input id={`f-${k}`} type={type} placeholder=" " value={form[k] ?? ''} onChange={set(k)} autoComplete={auto} aria-invalid={!!errors[k]} aria-describedby={errors[k] ? `e-${k}` : undefined} />
      <label htmlFor={`f-${k}`}>{label}</label>
      {errors[k] && <span className="field__err" id={`e-${k}`}>{errors[k]}</span>}
    </div>
  );

  return (
    <section className="contact" id="contact">
      <div className="wrap">
        <header className="sec-head sec-head--rev">
          <span className="sec-num">06</span>
          <h2>Begin a Project</h2>
          <span className="sec-meta">DREAM <b>|</b> DESIGN <b>|</b> DEVELOP</span>
        </header>

        <div className="contact__grid">
          <div className="contact__info">
            <p className="contact__lead reveal">Every project begins with a conversation about site, brief, and context.</p>
            <dl>
              <dt>PHONE / WHATSAPP</dt><dd><a href={BRAND.whatsapp} target="_blank" rel="noopener noreferrer">{BRAND.phone}</a></dd>
              <dt>EMAIL</dt><dd><a href={`mailto:${BRAND.email}`}>{BRAND.email}</a></dd>
              <dt>MEHSANA STUDIO</dt><dd>A-211, Trogon Two, R. Road,<br />Mehsana, Gujarat, IN 384002</dd>
              <dt>WEB</dt><dd>{BRAND.web}</dd>
            </dl>
          </div>

          <form className="form" onSubmit={onSubmit} noValidate>
            {field('name', 'NAME', 'text', 'name')}
            {field('phone', 'PHONE', 'tel', 'tel')}
            {field('email', 'EMAIL', 'email', 'email')}
            {field('city', 'SITE CITY', 'text', 'address-level2')}
            <div className="field field--full">
              <span className="field__lbl">PROJECT TYPE</span>
              <div className="chips" role="radiogroup" aria-label="Project type">
                {PROJECT_TYPES.map((t) => (
                  <label key={t}>
                    <input type="radio" name="type" checked={form.projectType === t} onChange={() => setForm((f) => ({ ...f, projectType: t as ProjectType }))} />
                    <span>{t}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className={`field field--full${errors.message ? ' has-error' : ''}`}>
              <textarea id="f-msg" rows={3} placeholder=" " value={form.message ?? ''} onChange={set('message')} />
              <label htmlFor="f-msg">BRIEF — SITE, AREA, TIMELINE</label>
              {errors.message && <span className="field__err">{errors.message}</span>}
            </div>
            {/* honeypot */}
            <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" name="company" value={form.company ?? ''} onChange={set('company')} />
            <button className="btn" type="submit" disabled={status === 'sending'}>
              <span>{status === 'sending' ? 'SENDING…' : status === 'sent' ? 'ENQUIRY RECEIVED' : 'SEND ENQUIRY'}</span><i>→</i>
            </button>
            <p className={`form__msg form__msg--${status}`} role="status" aria-live="polite">{message}</p>
          </form>
        </div>
      </div>
    </section>
  );
}
