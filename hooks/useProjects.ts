"use client";

import { useCallback, useEffect, useState } from "react";
import type { Project } from "@/types/task";
import type { TasksApi } from "@/lib/api";

/** Цвета проектов (подходят к коже и металлу интерфейса) */
export const PROJECT_COLORS = ["#c99a2a", "#4f8a5b", "#4a7fb5", "#b5533c", "#8a5fa8", "#2f8f8f"];

const STORAGE_KEY = "projectId";
const errText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

/**
 * Проекты и выбранная вкладка. selected === null — «Без проекта».
 * Выбор запоминается в браузере.
 */
export function useProjects(api: TasksApi, onError: (message: string) => void) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    api.listProjects().then(
      (list) => {
        if (!alive) return;
        setProjects(list);
        const saved = localStorage.getItem(STORAGE_KEY);
        setSelected(saved && list.some((p) => p.id === saved) ? saved : null);
        setReady(true);
      },
      (e) => {
        if (!alive) return;
        onError(errText(e, "Не удалось загрузить проекты"));
        setReady(true);
      },
    );
    return () => {
      alive = false;
    };
  }, [api, onError]);

  const select = useCallback((id: string | null) => {
    setSelected(id);
    localStorage.setItem(STORAGE_KEY, id ?? "");
  }, []);

  // Ошибку пробрасываем — форма проекта покажет её у себя
  const create = useCallback(
    async (name: string, color: string) => {
      const project = await api.createProject({ name, color });
      setProjects((prev) => [...prev, project]);
      select(project.id);
    },
    [api, select],
  );

  const update = useCallback(
    async (id: string, patch: { name?: string; color?: string }) => {
      const before = projects.find((p) => p.id === id);
      if (!before) return;
      setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
      try {
        await api.updateProject(id, patch);
      } catch (e) {
        setProjects((prev) => prev.map((p) => (p.id === id ? before : p)));
        onError(errText(e, "Не удалось сохранить проект"));
      }
    },
    [api, projects, onError],
  );

  /** Возвращает true, если удалилось (тогда задачи надо перечитать: они ушли в «Без проекта») */
  const remove = useCallback(
    async (id: string) => {
      try {
        await api.removeProject(id);
      } catch (e) {
        onError(errText(e, "Не удалось удалить проект"));
        return false;
      }
      setProjects((prev) => prev.filter((p) => p.id !== id));
      setSelected((cur) => (cur === id ? null : cur));
      localStorage.setItem(STORAGE_KEY, "");
      return true;
    },
    [api, onError],
  );

  return { projects, selected, select, ready, create, update, remove };
}
