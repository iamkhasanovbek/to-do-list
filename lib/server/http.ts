import "server-only";
import { AIError } from "./gemini";
import { DbConfigError } from "./db";
import { NotFoundError } from "./repo";

/** Ответ с ошибкой в едином формате: { error: "текст для пользователя" } */
export function errorResponse(e: unknown) {
  if (e instanceof AIError) return Response.json({ error: e.message }, { status: e.status });
  if (e instanceof NotFoundError) return Response.json({ error: e.message }, { status: 404 });
  if (e instanceof DbConfigError) return Response.json({ error: e.message }, { status: 500 });
  // Подробности (в т.ч. ошибки Turso) — только в лог сервера, пользователю — общий текст
  console.error("[api]", e);
  return Response.json({ error: "Ошибка базы данных или сервера" }, { status: 500 });
}

const ISO_DATETIME = /^\d{4}-\d{2}-\d{2}T[\d:.]+(Z|[+-]\d{2}:\d{2})$/;
export function isIsoDateTime(v: unknown): v is string {
  return typeof v === "string" && v.length < 40 && ISO_DATETIME.test(v);
}

/** id задач — uuid или наши тестовые id; длинное и странное не пускаем */
export function isId(v: unknown): v is string {
  return typeof v === "string" && /^[\w-]{1,100}$/.test(v);
}

/** Цвет проекта: #rrggbb */
export function isColor(v: unknown): v is string {
  return typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v);
}

/** Ответственное лицо: до 60 символов; пустое значение — «не назначено» (null). undefined — неверный ввод. */
export function assigneeValue(v: unknown): string | null | undefined {
  if (v === null || v === undefined) return null;
  if (typeof v !== "string") return undefined;
  const s = v.trim();
  return s.length > 60 ? undefined : s || null;
}

/** Название проекта: 1–40 символов */
export function projectName(v: unknown): string | null {
  const s = typeof v === "string" ? v.trim() : "";
  return s.length >= 1 && s.length <= 40 ? s : null;
}

export function badRequest(message: string) {
  return Response.json({ error: message }, { status: 400 });
}

/** Безопасно прочитать JSON из запроса */
export async function readJSON(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await req.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Настоящая календарная дата YYYY-MM-DD (отсекает «2026-02-31») */
export function isIsoDate(v: unknown): v is string {
  if (typeof v !== "string" || !ISO_DATE.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

/** Дата «сегодня» от клиента (его часовой пояс) или серверная, если прислали мусор */
export function pickToday(v: unknown): string {
  return typeof v === "string" && ISO_DATE.test(v) ? v : new Date().toISOString().slice(0, 10);
}

export function pickTimezone(v: unknown): string {
  return typeof v === "string" && /^[A-Za-z_]+(\/[A-Za-z0-9_+-]+)*$/.test(v) && v.length < 60 ? v : "UTC";
}
