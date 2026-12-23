import type Database from 'better-sqlite3';

/* Append-only list of migrations. Each runs once, in a transaction. */
const MIGRATIONS: { id: number; name: string; sql: string }[] = [
  {
    id: 1,
    name: 'initial schema',
    sql: `
      CREATE TABLE services (
        id          INTEGER PRIMARY KEY,
        title       TEXT NOT NULL,
        subtitle    TEXT NOT NULL,
        scope       TEXT NOT NULL,
        sort_order  INTEGER NOT NULL DEFAULT 0,
        is_active   INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE projects (
        id             INTEGER PRIMARY KEY,
        code           TEXT NOT NULL UNIQUE,
        title          TEXT NOT NULL,
        typology       TEXT NOT NULL,
        city           TEXT NOT NULL,
        year           TEXT,
        discipline     TEXT NOT NULL CHECK (discipline IN ('architecture','interior','planning')),
        plate          TEXT NOT NULL DEFAULT 'residence',
        image_url      TEXT,
        is_placeholder INTEGER NOT NULL DEFAULT 0,
        sort_order     INTEGER NOT NULL DEFAULT 0,
        is_published   INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE team_members (
        id              INTEGER PRIMARY KEY,
        name            TEXT NOT NULL,
        role            TEXT NOT NULL,
        qualifications  TEXT NOT NULL DEFAULT '',
        bio_json        TEXT NOT NULL DEFAULT '[]',
        portrait_url    TEXT,
        city            TEXT,
        sort_order      INTEGER NOT NULL DEFAULT 0,
        is_visible      INTEGER NOT NULL DEFAULT 1   -- future team: hidden at launch
      );

      CREATE TABLE studios (
        id          INTEGER PRIMARY KEY,
        city        TEXT NOT NULL UNIQUE,
        lat         REAL NOT NULL,
        lon         REAL NOT NULL,
        address     TEXT,
        maps_url    TEXT,
        sort_order  INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE settings (
        key    TEXT PRIMARY KEY,
        value  TEXT NOT NULL
      );

      CREATE TABLE enquiries (
        id            INTEGER PRIMARY KEY,
        name          TEXT NOT NULL,
        phone         TEXT NOT NULL,
        email         TEXT NOT NULL DEFAULT '',
        city          TEXT NOT NULL DEFAULT '',
        project_type  TEXT NOT NULL,
        message       TEXT NOT NULL DEFAULT '',
        ip_hash       TEXT,
        user_agent    TEXT,
        status        TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','contacted','closed','spam')),
        created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
      );
      CREATE INDEX idx_enquiries_created ON enquiries(created_at DESC);
    `,
  },
];

export function migrate(db: Database.Database) {
  db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL,
    applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')))`);
  const done = new Set(db.prepare('SELECT id FROM schema_migrations').all().map((r) => (r as { id: number }).id));
  for (const m of MIGRATIONS) {
    if (done.has(m.id)) continue;
    db.transaction(() => {
      db.exec(m.sql);
      db.prepare('INSERT INTO schema_migrations (id, name) VALUES (?, ?)').run(m.id, m.name);
    })();
    console.log(`[db] applied migration ${m.id}: ${m.name}`);
  }
}
