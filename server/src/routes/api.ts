import { Router, type Request, type Response, type NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { createHash, timingSafeEqual } from 'node:crypto';
import { enquirySchema, fieldErrors } from '@arcen/shared';
import type { Repo } from '../db/repo.js';
import { config } from '../config.js';

const hashIp = (ip: string | undefined) => (ip ? createHash('sha256').update('arcen:' + ip).digest('hex').slice(0, 24) : null);

export function apiRouter(repo: Repo) {
  const r = Router();

  r.get('/health', (_req, res) => { res.json({ ok: true, uptime: Math.round(process.uptime()) }); });

  /* Public site content (services, projects, team, studios, sectors) */
  r.get('/content', (_req, res) => {
    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=600');
    res.json(repo.getContent());
  });

  /* Enquiry form */
  const enquiryLimiter = rateLimit({
    windowMs: 10 * 60 * 1000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false,
    message: { error: 'Too many enquiries from this connection. Please call or WhatsApp +91 91571 70007.' },
  });
  r.post('/enquiries', enquiryLimiter, (req, res) => {
    const parsed = enquirySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      const fields = fieldErrors(parsed.error);
      // a filled honeypot looks like success to the bot, but nothing is stored
      if (fields.company) return res.status(201).json({ id: 0, receivedAt: new Date().toISOString() });
      return res.status(422).json({ error: 'Please check the highlighted fields.', fields });
    }
    const { company: _hp, ...data } = parsed.data;
    const created = repo.createEnquiry(data as typeof parsed.data, {
      ipHash: hashIp(req.ip),
      userAgent: (req.get('user-agent') || '').slice(0, 300) || null,
    });
    console.log(`[enquiry] #${created.id} ${data.projectType} from ${data.city || 'unknown city'}`);
    res.status(201).json(created);
  });

  /* Admin: list enquiries — enabled only when ADMIN_TOKEN is set */
  const requireAdmin = (req: Request, res: Response, next: NextFunction) => {
    if (!config.adminToken) return res.status(404).json({ error: 'Not found' });
    const given = Buffer.from((req.get('authorization') || '').replace(/^Bearer\s+/i, ''));
    const expected = Buffer.from(config.adminToken);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return res.status(401).json({ error: 'Unauthorized' });
    next();
  };
  r.get('/admin/enquiries', requireAdmin, (req, res) => {
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
    const offset = Math.max(0, Number(req.query.offset) || 0);
    res.set('Cache-Control', 'no-store');
    res.json(repo.listEnquiries(limit, offset));
  });

  r.use((_req, res) => { res.status(404).json({ error: 'Not found' }); });
  return r;
}
