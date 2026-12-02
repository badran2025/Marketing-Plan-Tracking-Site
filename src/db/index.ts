import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { Pool } from "pg";
import { PGlite } from "@electric-sql/pglite";
import * as schema from "./schema";
import fs from "node:fs";
import path from "node:path";

type DbInstance = ReturnType<typeof drizzlePg<typeof schema>>;
export type Db = DbInstance;

const g = globalThis as unknown as {
  __db?: DbInstance;
  __pool?: Pool;
  __pglite?: PGlite;
  __ready?: boolean;
};

const CREATE_TABLES_SQL = `
CREATE TABLE IF NOT EXISTS branches (
  id SERIAL PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name_ar TEXT NOT NULL, name_en TEXT NOT NULL,
  working_status TEXT NOT NULL DEFAULT 'operating', working_hours TEXT DEFAULT '',
  google_status TEXT NOT NULL DEFAULT 'unknown', google_case_status TEXT DEFAULT '', google_last_contact TEXT DEFAULT '',
  whatsapp_number TEXT DEFAULT '', description_ar TEXT DEFAULT '', social_links JSONB DEFAULT '{}'::jsonb,
  delivery_range TEXT DEFAULT '', salla_tracking_link TEXT DEFAULT '', google_review_link TEXT DEFAULT '',
  weekly_target INTEGER NOT NULL DEFAULT 10, daily_budget_sar INTEGER DEFAULT 0,
  is_archived BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(), updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY, username TEXT NOT NULL UNIQUE, name_ar TEXT NOT NULL, phone TEXT DEFAULT '',
  password_hash TEXT NOT NULL, role TEXT NOT NULL, branch_id INTEGER REFERENCES branches(id),
  delivery_code TEXT DEFAULT '', is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(), updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS task_templates (
  id SERIAL PRIMARY KEY, code TEXT NOT NULL UNIQUE, role TEXT NOT NULL, title_ar TEXT NOT NULL,
  requirement_ar TEXT NOT NULL DEFAULT '', deliverable_ar TEXT NOT NULL DEFAULT '',
  to_role TEXT, follower_role TEXT NOT NULL, recurrence TEXT NOT NULL DEFAULT 'once',
  is_weekly_report BOOLEAN NOT NULL DEFAULT false, due_date TEXT, start_date TEXT, end_date TEXT,
  per_branch BOOLEAN NOT NULL DEFAULT false, branch_slugs JSONB DEFAULT '[]'::jsonb,
  sla_text TEXT DEFAULT '', acceptance_ar TEXT DEFAULT '',
  links JSONB DEFAULT '[]'::jsonb, fields JSONB DEFAULT '[]'::jsonb, depends_on TEXT DEFAULT '',
  default_owner_user_id INTEGER REFERENCES users(id), default_approver_user_id INTEGER REFERENCES users(id),
  sort_order INTEGER NOT NULL DEFAULT 0, is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(), updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS task_instances (
  id SERIAL PRIMARY KEY, template_id INTEGER NOT NULL REFERENCES task_templates(id),
  branch_id INTEGER REFERENCES branches(id), due_date TEXT NOT NULL,
  owner_user_id INTEGER REFERENCES users(id), approver_user_id INTEGER REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'not_started',
  link_values JSONB DEFAULT '{}'::jsonb, form_data JSONB DEFAULT '{}'::jsonb,
  note TEXT DEFAULT '', blocked_reason TEXT DEFAULT '', return_comment TEXT DEFAULT '',
  submitted_by INTEGER REFERENCES users(id), submitted_at TIMESTAMP,
  approved_by INTEGER REFERENCES users(id), approved_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(), updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  CONSTRAINT task_instances_unique UNIQUE NULLS NOT DISTINCT (template_id, due_date, branch_id)
);
ALTER TABLE task_instances ADD COLUMN IF NOT EXISTS branch_data JSONB DEFAULT '{}'::jsonb;
CREATE INDEX IF NOT EXISTS idx_instances_due ON task_instances(due_date);
CREATE INDEX IF NOT EXISTS idx_instances_status ON task_instances(status);
CREATE TABLE IF NOT EXISTS task_history (
  id SERIAL PRIMARY KEY, instance_id INTEGER NOT NULL REFERENCES task_instances(id),
  actor_user_id INTEGER REFERENCES users(id), from_status TEXT NOT NULL, to_status TEXT NOT NULL,
  comment TEXT DEFAULT '', created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY, value JSONB, description_ar TEXT DEFAULT '', updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS audit_logs (
  id SERIAL PRIMARY KEY, actor_user_id INTEGER REFERENCES users(id), entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL, action TEXT NOT NULL, old_value JSONB, new_value JSONB,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY, user_id INTEGER REFERENCES users(id), title_ar TEXT NOT NULL,
  body_ar TEXT NOT NULL DEFAULT '', link TEXT DEFAULT '/', is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
`;

export async function getDb(): Promise<DbInstance> {
  if (g.__db && g.__ready) return g.__db;
  const url = process.env.DATABASE_URL?.trim();
  if (url) {
    g.__pool ??= new Pool({ connectionString: url, ssl: url.includes("localhost") ? false : { rejectUnauthorized: false } });
    if (!g.__ready) {
      await g.__pool.query(CREATE_TABLES_SQL);
      g.__ready = true;
    }
    g.__db = drizzlePg(g.__pool, { schema });
    return g.__db;
  }
  let dir = path.join(process.cwd(), "data", "pglite");
  try {
    fs.mkdirSync(dir, { recursive: true });
  } catch {
    dir = path.join("/tmp", "kleen-pglite");
    fs.mkdirSync(dir, { recursive: true });
  }
  g.__pglite ??= new PGlite(dir);
  if (!g.__ready) {
    await g.__pglite.exec(CREATE_TABLES_SQL);
    g.__ready = true;
  }
  g.__db = drizzlePglite(g.__pglite, { schema }) as unknown as DbInstance;
  return g.__db;
}
