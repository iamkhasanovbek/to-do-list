// Работа с датами по ЛОКАЛЬНОМУ времени пользователя (не UTC),
// чтобы в Ташкенте «сегодня» не сдвигалось на 5 часов.

export function todayISO(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseISODate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Разница в днях между датой и сегодня: 0 — сегодня, 1 — завтра, -1 — вчера */
export function daysFromToday(iso: string): number {
  const ms = parseISODate(iso).getTime() - parseISODate(todayISO()).getTime();
  return Math.round(ms / 86_400_000);
}

export type DeadlineState = "overdue" | "today" | "soon" | "later";

export function deadlineInfo(iso: string): { label: string; state: DeadlineState } {
  const diff = daysFromToday(iso);
  const short = parseISODate(iso).toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
  if (diff < 0) return { label: `Просрочено · ${short}`, state: "overdue" };
  if (diff === 0) return { label: "Сегодня", state: "today" };
  if (diff === 1) return { label: "Завтра", state: "soon" };
  return { label: short, state: "later" };
}
