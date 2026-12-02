import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { Pool } from "pg";
import { PGlite } from "@electric-sql/pglite";
import * as schema from "./schema";
import fs from "node:fs";
import path from "node:path";

type DbInstance = ReturnType<typeof drizzlePg<typeof schema>>;

const globalForDb = globalThis as unknown as {
  __kleenDb?: DbInstance;
  __kleenPool?: Pool;
  __kleenPglite?: PGlite;
  __kleenSchemaReady?: boolean;
};

const CREATE_TABLES_SQL = `
CREATE TABLE IF NOT EXISTS branches (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name_ar TEXT NOT NULL,
  name_en TEXT NOT NULL,
  working_status TEXT NOT NULL DEFAULT 'operating',
  working_hours TEXT DEFAULT '',
  google_status TEXT NOT NULL DEFAULT 'active',
  google_case_status TEXT DEFAULT '',
  google_last_contact TEXT DEFAULT '',
  whatsapp_number TEXT DEFAULT '',
  description_ar TEXT DEFAULT '',
  social_links JSONB DEFAULT '{}'::jsonb,
  delivery_range TEXT DEFAULT '',
  salla_tracking_link TEXT DEFAULT '',
  google_review_link TEXT DEFAULT '',
  weekly_target INTEGER NOT NULL DEFAULT 10,
  daily_budget_sar INTEGER DEFAULT 0,
  nfc_cards_delivered BOOLEAN NOT NULL DEFAULT false,
  nfc_cards_placed BOOLEAN NOT NULL DEFAULT false,
  nfc_photo_url TEXT DEFAULT '',
  is_archived BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  name_ar TEXT NOT NULL,
  email TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL,
  branch_id INTEGER REFERENCES branches(id),
  delivery_code TEXT DEFAULT '',
  can_approve BOOLEAN NOT NULL DEFAULT false,
  approval_level TEXT NOT NULL DEFAULT 'none',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tasks (
  id SERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL,
  title_ar TEXT NOT NULL,
  description_ar TEXT NOT NULL DEFAULT '',
  owner_user_id INTEGER REFERENCES users(id),
  branch_id INTEGER REFERENCES branches(id),
  follower_role TEXT NOT NULL,
  due_date TEXT NOT NULL,
  recurrence_rule TEXT NOT NULL DEFAULT 'once',
  sla_text TEXT NOT NULL DEFAULT '',
  delivery_format TEXT NOT NULL DEFAULT 'تأكيد في النظام + مرفق',
  evidence_url TEXT DEFAULT '',
  evidence_notes TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'not_started',
  blocked_reason TEXT DEFAULT '',
  submitted_by INTEGER REFERENCES users(id),
  submitted_at TIMESTAMP,
  initial_approved_by INTEGER REFERENCES users(id),
  initial_approved_at TIMESTAMP,
  approved_by INTEGER REFERENCES users(id),
  approved_at TIMESTAMP,
  return_comment TEXT DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_archived BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS task_history (
  id SERIAL PRIMARY KEY,
  task_id INTEGER NOT NULL REFERENCES tasks(id),
  actor_user_id INTEGER REFERENCES users(id),
  from_status TEXT NOT NULL,
  to_status TEXT NOT NULL,
  comment TEXT DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS task_attachments (
  id SERIAL PRIMARY KEY,
  task_id INTEGER NOT NULL REFERENCES tasks(id),
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  data_base64 TEXT NOT NULL,
  uploaded_by INTEGER REFERENCES users(id),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS weekly_deliverables (
  id SERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL,
  to_role TEXT NOT NULL DEFAULT 'admin_manager',
  title_ar TEXT NOT NULL,
  week_number INTEGER NOT NULL,
  due_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'not_started',
  payload JSONB DEFAULT '{}'::jsonb,
  attachment_url TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  submitted_by INTEGER REFERENCES users(id),
  submitted_at TIMESTAMP,
  initial_approved_by INTEGER REFERENCES users(id),
  initial_approved_at TIMESTAMP,
  approved_by INTEGER REFERENCES users(id),
  approved_at TIMESTAMP,
  return_comment TEXT DEFAULT '',
  is_archived BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  description_ar TEXT DEFAULT '',
  updated_by INTEGER REFERENCES users(id),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id SERIAL PRIMARY KEY,
  actor_user_id INTEGER REFERENCES users(id),
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL,
  old_value JSONB,
  new_value JSONB,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id),
  target_role TEXT,
  title_ar TEXT NOT NULL,
  body_ar TEXT NOT NULL,
  link TEXT DEFAULT '/',
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
`;

export async function getDb(): Promise<DbInstance> {
  if (globalForDb.__kleenDb && globalForDb.__kleenSchemaReady) {
    return globalForDb.__kleenDb;
  }

  const databaseUrl = process.env.DATABASE_URL?.trim();

  if (databaseUrl) {
    if (!globalForDb.__kleenPool) {
      globalForDb.__kleenPool = new Pool({
        connectionString: databaseUrl,
        ssl: databaseUrl.includes("localhost") ? false : { rejectUnauthorized: false },
      });
    }
    const db = drizzlePg(globalForDb.__kleenPool, { schema });
    if (!globalForDb.__kleenSchemaReady) {
      await globalForDb.__kleenPool.query(CREATE_TABLES_SQL);
      globalForDb.__kleenSchemaReady = true;
    }
    globalForDb.__kleenDb = db;
    return db;
  }

  // Local / ephemeral fallback when DATABASE_URL is not configured
  let dataDir = path.join(process.cwd(), "data", "pglite");
  try {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
  } catch {
    dataDir = path.join("/tmp", "kleen-pglite");
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
  }
  if (!globalForDb.__kleenPglite) {
    globalForDb.__kleenPglite = new PGlite(dataDir);
  }
  const client = globalForDb.__kleenPglite;
  if (!globalForDb.__kleenSchemaReady) {
    await client.exec(CREATE_TABLES_SQL);
    globalForDb.__kleenSchemaReady = true;
  }
  const db = drizzlePglite(client, { schema }) as unknown as DbInstance;
  globalForDb.__kleenDb = db;
  return db;
}
