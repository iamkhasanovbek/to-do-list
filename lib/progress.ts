import type { Task } from "@/types/task";
import { todayISO } from "./dates";

// Дата ISO-строки (с временем) по ЛОКАЛЬНОМУ времени
function localDay(iso: string | null): string | null {
  return iso ? todayISO(new Date(iso)) : null;
}

/**
 * Входит ли задача в «план на сегодня»:
 *  — дедлайн сегодня;
 *  — дедлайн уже прошёл, а задача не закрыта (или закрыта именно сегодня);
 *  — дедлайна нет, но задача создана сегодня;
 *  — задача закрыта сегодня (чтобы сделанное сегодня всегда шло в зачёт).
 */
export function isTodayTask(t: Task, today = todayISO()): boolean {
  const doneToday = t.completed && localDay(t.completedAt) === today;
  if (doneToday) return true;
  if (t.deadline) {
    const d = t.deadline.slice(0, 10);
    if (d === today) return true;
    if (d < today) return !t.completed;
    return false;
  }
  return localDay(t.createdAt) === today;
}

export interface DayProgress {
  done: number;
  total: number;
  percent: number; // 0–100, целое
}

export function dailyProgress(tasks: Task[], today = todayISO()): DayProgress {
  const list = tasks.filter((t) => isTodayTask(t, today));
  const done = list.filter((t) => t.completed).length;
  const total = list.length;
  return { done, total, percent: total ? Math.round((done / total) * 100) : 0 };
}
