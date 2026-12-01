import type { Quadrant } from "@/types/task";

export interface QuadrantConfig {
  id: Quadrant;
  title: string;
  hint: string;
  accent: string; // CSS-переменная цвета акцента
}

// Порядок важен: так квадранты лягут в сетку 2×2
export const QUADRANTS: QuadrantConfig[] = [
  { id: "do", title: "Срочно и важно", hint: "Сделать сейчас", accent: "var(--q-do)" },
  { id: "plan", title: "Не срочно, но важно", hint: "Запланировать", accent: "var(--q-plan)" },
  { id: "delegate", title: "Срочно, но не важно", hint: "Делегировать", accent: "var(--q-delegate)" },
  { id: "delete", title: "Не срочно и не важно", hint: "Отложить или убрать", accent: "var(--q-delete)" },
];

// Квадрант определяется двумя флагами, которые вернёт ИИ
export function toQuadrant(isUrgent: boolean, isImportant: boolean): Quadrant {
  if (isUrgent && isImportant) return "do";
  if (!isUrgent && isImportant) return "plan";
  if (isUrgent && !isImportant) return "delegate";
  return "delete";
}
