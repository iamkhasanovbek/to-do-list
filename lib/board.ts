import type { Quadrant, Task } from "@/types/task";

export const QUADRANT_IDS: Quadrant[] = ["do", "plan", "delegate", "delete"];

// Обратное к toQuadrant: какие флаги соответствуют квадранту
export function quadrantFlags(q: Quadrant) {
  return { isUrgent: q === "do" || q === "delegate", isImportant: q === "do" || q === "plan" };
}

// Раскладываем задачи по квадрантам, внутри — по порядку position
export function groupByQuadrant(tasks: Task[]): Record<Quadrant, Task[]> {
  const groups: Record<Quadrant, Task[]> = { do: [], plan: [], delegate: [], delete: [] };
  for (const t of tasks) groups[t.quadrant].push(t);
  for (const q of QUADRANT_IDS) groups[q].sort((a, b) => a.position - b.position);
  return groups;
}

/**
 * Перенос задачи в квадрант `to` на место `index`.
 * Возвращает новый массив задач с пересчитанными position.
 */
export function moveTask(tasks: Task[], id: string, to: Quadrant, index: number): Task[] {
  const task = tasks.find((t) => t.id === id);
  if (!task) return tasks;

  const groups = groupByQuadrant(tasks.filter((t) => t.id !== id));
  const target = groups[to];
  const at = Math.max(0, Math.min(index, target.length));
  target.splice(at, 0, { ...task, quadrant: to, ...quadrantFlags(to) });

  return QUADRANT_IDS.flatMap((q) => groups[q].map((t, i) => ({ ...t, position: i })));
}
