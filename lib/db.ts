import { orderedDeck } from "./names.ts";

type Row = Record<string, any>;
type Runner = {
  query: (text: string, params?: unknown[]) => Promise<Row[]>;
  withLock: (fn: (q: (text: string, params?: unknown[]) => Promise<Row[]>) => Promise<void>) => Promise<void>;
};

const SCHEMA = `
create table if not exists users (
  id int primary key,
  name text not null
);
create table if not exists names (
  id serial primary key,
  name text not null,
  origin text not null,
  syllables int not null default 2,
  position int not null,
  added_by int,
  pushed_by int,
  created_at timestamptz not null default now()
);
create unique index if not exists names_lower_name on names (lower(name));
create table if not exists swipes (
  user_id int not null,
  name_id int not null references names(id) on delete cascade,
  liked boolean not null,
  created_at timestamptz not null default now(),
  primary key (user_id, name_id)
);
create index if not exists swipes_name on swipes (name_id);
create table if not exists rankings (
  user_id int not null,
  name_id int not null references names(id) on delete cascade,
  rank int not null,
  primary key (user_id, name_id)
);
create table if not exists seen_matches (
  user_id int not null,
  name_id int not null,
  primary key (user_id, name_id)
);
create table if not exists meta (
  key text primary key,
  value text not null
);
`;

function connectionString() {
  return process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
}

async function createRunner(): Promise<Runner> {
  const url = connectionString();
  if (url) {
    const { Pool } = await import("pg");
    const local = /localhost|127\.0\.0\.1/.test(url);
    const pool = new Pool({
      connectionString: url,
      ssl: local ? undefined : { rejectUnauthorized: false },
      max: 3,
    });
    return {
      query: async (text, params) => (await pool.query(text, params as any[])).rows,
      withLock: async (fn) => {
        const client = await pool.connect();
        try {
          await client.query("select pg_advisory_lock(424242)");
          await fn(async (t, p) => (await client.query(t, p as any[])).rows);
        } finally {
          await client.query("select pg_advisory_unlock(424242)").catch(() => {});
          client.release();
        }
      },
    };
  }
  // Geen database ingesteld: lokale ingebouwde Postgres (enkel voor ontwikkeling)
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite(process.cwd() + "/.pglite");
  const query = async (text: string, params?: unknown[]) => (await db.query<Row>(text, params as any[])).rows;
  return { query, withLock: async (fn) => fn(query) };
}

async function migrate(r: Runner) {
  await r.withLock(async (q) => {
    for (const stmt of SCHEMA.split(";").map((s) => s.trim()).filter(Boolean)) await q(stmt);
    await q(`insert into users (id, name) values (1, 'Papa'), (2, 'Mama') on conflict (id) do nothing`);

    const deck = orderedDeck();
    const version = `deck-v1-${deck.length}`;
    const cur = await q(`select value from meta where key = 'deck_version'`);
    if (cur[0]?.value === version) return;

    const chunk = 1000;
    for (let i = 0; i < deck.length; i += chunk) {
      const part = deck.slice(i, i + chunk);
      await q(
        `insert into names (name, origin, syllables, position)
         select * from unnest($1::text[], $2::text[], $3::int[], $4::int[])
         on conflict (lower(name)) do update
           set position = excluded.position, origin = excluded.origin, syllables = excluded.syllables
           where names.added_by is null`,
        [part.map((n) => n.name), part.map((n) => n.origin), part.map((n) => n.syllables), part.map((_, k) => i + k)]
      );
    }
    await q(
      `insert into meta (key, value) values ('deck_version', $1)
       on conflict (key) do update set value = excluded.value`,
      [version]
    );
  });
}

const g = globalThis as unknown as { __bnDb?: Promise<Runner> };

function getDb(): Promise<Runner> {
  if (!g.__bnDb) {
    g.__bnDb = (async () => {
      const r = await createRunner();
      await migrate(r);
      return r;
    })().catch((e) => {
      g.__bnDb = undefined;
      throw e;
    });
  }
  return g.__bnDb;
}

export async function sql<T extends Row = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  const db = await getDb();
  return (await db.query(text, params)) as T[];
}
