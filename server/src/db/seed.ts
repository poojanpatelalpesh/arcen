import type Database from 'better-sqlite3';
import { DEFAULT_CONTENT } from '@arcen/shared';

/* Seeds the approved studio copy on first boot only. Edits made in the DB afterwards are kept. */
export function seedIfEmpty(db: Database.Database) {
  const row = db.prepare('SELECT COUNT(*) AS n FROM services').get() as { n: number };
  if (row.n > 0) return;
  const c = DEFAULT_CONTENT;
  db.transaction(() => {
    const s = db.prepare('INSERT INTO services (id, title, subtitle, scope, sort_order) VALUES (?, ?, ?, ?, ?)');
    c.services.forEach((x) => s.run(x.id, x.title, x.subtitle, x.scope, x.sortOrder));

    const p = db.prepare(`INSERT INTO projects (id, code, title, typology, city, year, discipline, plate, image_url, is_placeholder, sort_order)
                          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    c.projects.forEach((x) => p.run(x.id, x.code, x.title, x.typology, x.city, x.year, x.discipline, x.plate, x.imageUrl, x.isPlaceholder ? 1 : 0, x.sortOrder));

    const t = db.prepare(`INSERT INTO team_members (id, name, role, qualifications, bio_json, portrait_url, city, sort_order)
                          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
    c.team.forEach((x) => t.run(x.id, x.name, x.role, x.qualifications, JSON.stringify(x.bio), x.portraitUrl, x.city, x.sortOrder));

    const st = db.prepare('INSERT INTO studios (id, city, lat, lon, address, maps_url, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)');
    c.studios.forEach((x) => st.run(x.id, x.city, x.lat, x.lon, x.address, x.mapsUrl, x.sortOrder));

    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run('sectors', JSON.stringify(c.sectors));
  })();
  console.log('[db] seeded approved studio content');
}
