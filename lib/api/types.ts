import type { Quadrant, Subtask, Task } from "@/types/task";

/** Что можно поменять в задаче одним запросом */
export interface TaskPatch {
  completed?: boolean;
  completedAt?: string | null;
  title?: string;
  category?: string;
  deadline?: string | null;
}

/** Задача, добавленная вручную */
export interface NewTask {
  title: string;
  category: string;
  deadline: string | null;
  quadrant: Quadrant;
}

/** Новое место задачи после перетаскивания */
export interface TaskPlacement {
  id: string;
  quadrant: Quadrant;
  position: number;
  isUrgent: boolean;
  isImportant: boolean;
}

/**
 * «Контракт» источника данных. Интерфейс знает только про эти методы
 * и не знает, откуда берутся задачи: из заглушки или с сервера.
 */
export interface TasksApi {
  list(): Promise<Task[]>;
  /** Отдать текст ИИ, получить созданные задачи */
  parse(text: string, ctx: { today: string; timezone: string }): Promise<Task[]>;
  create(input: NewTask): Promise<Task>;
  update(id: string, patch: TaskPatch): Promise<void>;
  /** Сохранить новые места сразу нескольких задач (после drag-and-drop) */
  reorder(items: TaskPlacement[]): Promise<void>;
  remove(id: string): Promise<void>;
  /** Удалить все выполненные задачи */
  clearCompleted(): Promise<void>;
  /** Попросить ИИ разбить задачу на подзадачи */
  split(id: string): Promise<Subtask[]>;
  updateSubtask(taskId: string, subtaskId: string, completed: boolean): Promise<void>;
}
