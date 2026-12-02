// Четыре квадранта матрицы Эйзенхауэра
export type Quadrant = "do" | "plan" | "delegate" | "delete";

export interface Subtask {
  id: string;
  taskId: string;
  title: string;
  completed: boolean;
  position: number;
}

// Проект — отдельная матрица со своими задачами
export interface Project {
  id: string;
  name: string;
  color: string; // например "#c99a2a"
  createdAt: string;
}

export interface Task {
  id: string;
  projectId: string | null; // null — «Без проекта»
  assignee: string | null; // ответственное лицо
  color: string | null; // цветная метка (hex из lib/colors.ts)
  title: string;
  category: string;
  deadline: string | null; // дата в формате ISO, например "2026-11-28"
  isUrgent: boolean;
  isImportant: boolean;
  quadrant: Quadrant;
  priorityReason: string; // обоснование ИИ, до 7 слов
  completed: boolean;
  completedAt: string | null;
  createdAt: string;
  position: number;
  subtasks: Subtask[];
}
