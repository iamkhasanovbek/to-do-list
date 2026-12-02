"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Quadrant, Task } from "@/types/task";
import type { NewTask, TasksApi, TaskPatch, TaskPlacement } from "@/lib/api";
import { moveTask } from "@/lib/board";
import { todayISO } from "@/lib/dates";

export const UNDO_SECONDS = 5;

interface PendingDelete {
  task: Task;
  timer: ReturnType<typeof setTimeout>;
}

const errText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

/**
 * Вся работа с задачами в одном месте.
 * Принцип «оптимистичных обновлений»: сначала меняем экран, потом сохраняем;
 * если сохранить не удалось — откатываем и показываем ошибку.
 */
export function useTasks(api: TasksApi) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleted, setDeleted] = useState<Task | null>(null);

  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;
  const pendingRef = useRef<PendingDelete | null>(null);

  const fail = useCallback((e: unknown, fallback: string) => setError(errText(e, fallback)), []);
  const clearError = useCallback(() => setError(null), []);

  // ---------- Загрузка ----------
  const reload = useCallback(async () => {
    try {
      setTasks(await api.list());
    } catch (e) {
      fail(e, "Не удалось загрузить задачи");
    } finally {
      setLoading(false);
    }
  }, [api, fail]);

  useEffect(() => {
    reload();
  }, [reload]);

  // Заменить одну задачу по id (используется и для изменения, и для отката)
  const putTask = useCallback((id: string, fn: (t: Task) => Task) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? fn(t) : t)));
  }, []);

  // ---------- Чекбокс задачи ----------
  const toggle = useCallback(
    async (id: string) => {
      const before = tasksRef.current.find((t) => t.id === id);
      if (!before) return;
      const completed = !before.completed;
      const completedAt = completed ? new Date().toISOString() : null;
      putTask(id, (t) => ({ ...t, completed, completedAt }));
      try {
        await api.update(id, { completed, completedAt });
      } catch (e) {
        putTask(id, (t) => ({ ...t, completed: before.completed, completedAt: before.completedAt }));
        fail(e, "Не удалось сохранить отметку");
      }
    },
    [api, putTask, fail],
  );

  // ---------- Чекбокс подзадачи ----------
  const toggleSubtask = useCallback(
    async (taskId: string, subId: string) => {
      const sub = tasksRef.current.find((t) => t.id === taskId)?.subtasks.find((s) => s.id === subId);
      if (!sub) return;
      const set = (completed: boolean) =>
        putTask(taskId, (t) => ({
          ...t,
          subtasks: t.subtasks.map((s) => (s.id === subId ? { ...s, completed } : s)),
        }));
      set(!sub.completed);
      try {
        await api.updateSubtask(taskId, subId, !sub.completed);
      } catch (e) {
        set(sub.completed);
        fail(e, "Не удалось сохранить подзадачу");
      }
    },
    [api, putTask, fail],
  );

  // ---------- Перетаскивание ----------
  const move = useCallback(
    async (id: string, to: Quadrant, index: number) => {
      const before = tasksRef.current;
      const after = moveTask(before, id, to, index);
      // На сервер отправляем только задачи, у которых что-то поменялось
      const prevById = new Map(before.map((t) => [t.id, t]));
      const changed: TaskPlacement[] = after
        .filter((t) => {
          const p = prevById.get(t.id)!;
          return p.quadrant !== t.quadrant || p.position !== t.position;
        })
        .map(({ id, quadrant, position, isUrgent, isImportant }) => ({
          id, quadrant, position, isUrgent, isImportant,
        }));
      if (changed.length === 0) return;

      setTasks(after);
      try {
        await api.reorder(changed);
      } catch (e) {
        fail(e, "Не удалось сохранить перенос");
        await reload(); // при ошибке берём актуальный порядок с сервера
      }
    },
    [api, fail, reload],
  );

  // ---------- Удаление с отменой ----------
  const commitDelete = useCallback(
    async (p: PendingDelete) => {
      clearTimeout(p.timer);
      if (pendingRef.current === p) {
        pendingRef.current = null;
        setDeleted(null);
      }
      try {
        await api.remove(p.task.id);
      } catch (e) {
        setTasks((prev) => [...prev, p.task]); // не удалилось на сервере — возвращаем
        fail(e, "Не удалось удалить задачу");
      }
    },
    [api, fail],
  );

  const remove = useCallback(
    (id: string) => {
      const task = tasksRef.current.find((t) => t.id === id);
      if (!task) return;
      // Предыдущее удаление, если ещё ждёт, — подтверждаем сразу
      if (pendingRef.current) commitDelete(pendingRef.current);

      setTasks((prev) => prev.filter((t) => t.id !== id));
      const p: PendingDelete = {
        task,
        timer: setTimeout(() => commitDelete(p), UNDO_SECONDS * 1000),
      };
      pendingRef.current = p;
      setDeleted(task);
    },
    [commitDelete],
  );

  const undoDelete = useCallback(() => {
    const p = pendingRef.current;
    if (!p) return;
    clearTimeout(p.timer);
    pendingRef.current = null;
    setDeleted(null);
    setTasks((prev) => [...prev, p.task]); // position сохранился — встанет на своё место
  }, []);

  // Если вкладку закрывают во время 5-секундного окна — удаляем сразу
  useEffect(() => {
    const flush = () => {
      if (pendingRef.current) api.remove(pendingRef.current.task.id).catch(() => {});
    };
    window.addEventListener("pagehide", flush);
    return () => window.removeEventListener("pagehide", flush);
  }, [api]);

  // ---------- ИИ ----------
  const split = useCallback(
    async (id: string) => {
      // Ошибку пробрасываем дальше — карточка покажет её у себя
      const subtasks = await api.split(id);
      putTask(id, (t) => ({ ...t, subtasks }));
    },
    [api, putTask],
  );

  const parse = useCallback(
    async (text: string, projectId: string | null) => {
      const created = await api.parse(text, {
        today: todayISO(),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        projectId,
      });
      setTasks((prev) => [...prev, ...created]);
      return created.length;
    },
    [api],
  );

  // ---------- Очистка выполненных ----------
  const clearCompleted = useCallback(async (projectId: string | null) => {
    setTasks((prev) => prev.filter((t) => !(t.completed && t.projectId === projectId)));
    try {
      await api.clearCompleted(projectId);
    } catch (e) {
      fail(e, "Не удалось очистить выполненные");
      await reload();
    }
  }, [api, fail, reload]);

  // ---------- Ручное добавление ----------
  const create = useCallback(
    async (input: NewTask) => {
      // Ошибку пробрасываем — форма покажет её у себя
      const task = await api.create(input);
      setTasks((prev) => [...prev, task]);
    },
    [api],
  );

  // ---------- Правка названия, категории, срока ----------
  const edit = useCallback(
    async (id: string, patch: Pick<TaskPatch, "title" | "category" | "deadline" | "projectId" | "assignee" | "color">) => {
      const before = tasksRef.current.find((t) => t.id === id);
      if (!before) return;
      putTask(id, (t) => ({ ...t, ...patch }));
      try {
        await api.update(id, patch);
      } catch (e) {
        putTask(id, () => before);
        fail(e, "Не удалось сохранить изменения");
      }
    },
    [api, putTask, fail],
  );

  const actions = useMemo(
    () => ({ onToggle: toggle, onToggleSubtask: toggleSubtask, onDelete: remove, onSplit: split, onEdit: edit }),
    [toggle, toggleSubtask, remove, split, edit],
  );

  return { tasks, loading, error, setError, clearError, reload, deleted, undoDelete, move, parse, create, clearCompleted, actions };
}
