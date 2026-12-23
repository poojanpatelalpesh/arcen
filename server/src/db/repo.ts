/* Repository layer — the only place that speaks SQL.
   Swapping SQLite for PostgreSQL later only touches this file + db/index.ts. */
import type { DB } from './index.js';
import type { Enquiry, Project, Service, SiteContent, Studio, TeamMember } from '@arcen/shared';

type Row = Record<string, unknown>;

export function createRepo(db: DB) {
  const q = {
    services: db.prepare('SELECT id, title, subtitle, scope, sort_order FROM services WHERE is_active = 1 ORDER BY sort_order, id'),
    projects: db.prepare('SELECT * FROM projects WHERE is_published = 1 ORDER BY sort_order, id'),
    team: db.prepare('SELECT * FROM team_members WHERE is_visible = 1 ORDER BY sort_order, id'),
    studios: db.prepare('SELECT * FROM studios ORDER BY sort_order, id'),
    setting: db.prepare('SELECT value FROM settings WHERE key = ?'),
    insertEnquiry: db.prepare(`INSERT INTO enquiries (name, phone, email, city, project_type, message, ip_hash, user_agent)
                               VALUES (@name, @phone, @email, @city, @projectType, @message, @ipHash, @userAgent)
                               RETURNING id, created_at`),
    listEnquiries: db.prepare('SELECT * FROM enquiries ORDER BY created_at DESC LIMIT ? OFFSET ?'),
    countEnquiries: db.prepare('SELECT COUNT(*) AS n FROM enquiries'),
  };

  const service = (r: Row): Service => ({ id: r.id as number, title: r.title as string, subtitle: r.subtitle as string, scope: r.scope as string, sortOrder: r.sort_order as number });
  const project = (r: Row): Project => ({
    id: r.id as number, code: r.code as string, title: r.title as string, typology: r.typology as string, city: r.city as string,
    year: (r.year as string) ?? null, discipline: r.discipline as Project['discipline'], plate: r.plate as Project['plate'],
    imageUrl: (r.image_url as string) ?? null, isPlaceholder: !!r.is_placeholder, sortOrder: r.sort_order as number,
  });
  const member = (r: Row): TeamMember => ({
    id: r.id as number, name: r.name as string, role: r.role as string, qualifications: r.qualifications as string,
    bio: JSON.parse(r.bio_json as string) as string[], portraitUrl: (r.portrait_url as string) ?? null, city: (r.city as string) ?? null, sortOrder: r.sort_order as number,
  });
  const studio = (r: Row): Studio => ({
    id: r.id as number, city: r.city as string, lat: r.lat as number, lon: r.lon as number,
    address: (r.address as string) ?? null, mapsUrl: (r.maps_url as string) ?? null, sortOrder: r.sort_order as number,
  });

  return {
    getContent(): SiteContent {
      const sectors = q.setting.get('sectors') as { value: string } | undefined;
      return {
        services: (q.services.all() as Row[]).map(service),
        projects: (q.projects.all() as Row[]).map(project),
        team: (q.team.all() as Row[]).map(member),
        studios: (q.studios.all() as Row[]).map(studio),
        sectors: sectors ? (JSON.parse(sectors.value) as string[]) : [],
      };
    },
    createEnquiry(e: Enquiry, meta: { ipHash: string | null; userAgent: string | null }) {
      const r = q.insertEnquiry.get({ ...e, ...meta }) as { id: number; created_at: string };
      return { id: r.id, receivedAt: r.created_at };
    },
    listEnquiries(limit: number, offset: number) {
      return { total: (q.countEnquiries.get() as { n: number }).n, items: q.listEnquiries.all(limit, offset) };
    },
  };
}

export type Repo = ReturnType<typeof createRepo>;
