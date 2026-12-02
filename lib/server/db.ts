import "server-only";
import { createClient } from "@libsql/client";

/**
 * Подключение к Turso. Только на сервере: адрес и токен берутся из .env.local.
 *
 * Для локальной разработки без интернета можно указать файл:
 *   TURSO_DATABASE_URL=file:local.db
 */

// Минимум, который нам нужен от клиента БД (совпадает с @libsql/client)
export interface Stmt {
  sql: string;
  args?: (string | number | null)[];
}
export interface DbResult {
  rows: Record<string, unknown>[];
  rowsAffected: number;
}
export interface DbClient {
  execute(stmt: Stmt): Promise<DbResult>;
  batch(stmts: Stmt[], mode: "write" | "read"): Promise<DbResult[]>;
}

export class DbConfigError extends Error {}

let client: DbClient | null = null;
let schemaReady: Promise<void> | null = null;

/** Таблицы создаются сами при первом запросе — отдельные миграции не нужны */
const SCHEMA: Stmt[] = [
  {
    sql: `CREATE TABLE IF NOT EXISTS tasks (
      id              TEXT PRIMARY KEY,
      title           TEXT NOT NULL,
      category        TEXT NOT NULL,
      deadline        TEXT,
      is_urgent       INTEGER NOT NULL DEFAULT 0,
      is_important    INTEGER NOT NULL DEFAULT 0,
      quadrant        TEXT NOT NULL CHECK (quadrant IN ('do','plan','delegate','delete')),
      priority_reason TEXT NOT NULL DEFAULT '',
      completed       INTEGER NOT NULL DEFAULT 0,
      completed_at    TEXT,
      created_at      TEXT NOT NULL,
      position        INTEGER NOT NULL DEFAULT 0
    )`,
  },
  {
    sql: `CREATE TABLE IF NOT EXISTS subtasks (
      id        TEXT PRIMARY KEY,
      task_id   TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      title     TEXT NOT NULL,
      completed INTEGER NOT NULL DEFAULT 0,
      position  INTEGER NOT NULL DEFAULT 0
    )`,
  },
  {
    sql: `CREATE TABLE IF NOT EXISTS projects (
      id         TEXT PRIMARY KEY,
      name       TEXT NOT NULL,
      color      TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`,
  },
  { sql: "CREATE INDEX IF NOT EXISTS idx_tasks_quadrant ON tasks (quadrant, position)" },
  { sql: "CREATE INDEX IF NOT EXISTS idx_subtasks_task ON subtasks (task_id, position)" },
];

function connect(): DbClient {
  const url = process.env.TURSO_DATABASE_URL?.trim();
  if (!url) throw new DbConfigError("На сервере не задан TURSO_DATABASE_URL (файл .env.local)");
  const authToken = process.env.TURSO_AUTH_TOKEN?.trim() || undefined;
  if (url.startsWith("libsql://") && !authToken) {
    throw new DbConfigError("На сервере не задан TURSO_AUTH_TOKEN (файл .env.local)");
  }
  return createClient({ url, authToken }) as unknown as DbClient;
}

/** Готовый к работе клиент: подключение + таблицы (один раз на запуск сервера) */
export async function getDb(): Promise<DbClient> {
  client ??= connect();
  const c = client;
  schemaReady ??= c.batch(SCHEMA, "write").then(
    // Новые колонки добавляются к уже существующей таблице; если колонка есть — ошибку игнорируем
    async () => {
      for (const col of ["project_id", "assignee", "color"]) {
        await c.execute({ sql: `ALTER TABLE tasks ADD COLUMN ${col} TEXT` }).catch(() => undefined);
      }
      // Категории «Другое» больше нет: старые задачи переходят в «Работа»
      await c.execute({ sql: "UPDATE tasks SET category = 'Работа' WHERE category = 'Другое'" });
    },
    (e) => {
      schemaReady = null; // в следующий раз попробуем снова
      throw e;
    },
  );
  await schemaReady;
  return client;
}

/** Только для тестов: подставить свою базу */
export function __setDbForTests(c: DbClient | null) {
  client = c;
  schemaReady = null;
}
