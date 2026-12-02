"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Quadrant, Task } from "@/types/task";
import { CATEGORIES } from "@/lib/categories";
import { TASK_COLORS } from "@/lib/colors";
import { api } from "@/lib/api";
import { groupByQuadrant } from "@/lib/board";
import { dailyProgress } from "@/lib/progress";
import { useTasks, UNDO_SECONDS } from "@/hooks/useTasks";
import { useToday } from "@/hooks/useToday";
import { useProjects } from "@/hooks/useProjects";
import { AddTask } from "./AddTask";
import { ProjectTabs } from "./ProjectTabs";
import { BrainDump } from "./BrainDump";
import { BrainDumpDrawer } from "./BrainDumpDrawer";
import { DailyProgress } from "./DailyProgress";
import { Matrix } from "./Matrix";
import { Toast } from "./Toast";
import { UndoToast } from "./UndoToast";

export function HomeClient() {
  const { tasks, loading, error, setError, clearError, reload, deleted, undoDelete, move, parse, create,
    clearCompleted, actions: baseActions } = useTasks(api);
  const { projects, selected, select, ready, create: createProject, update: updateProject, remove: removeProject } =
    useProjects(api, setError);
  const today = useToday();
  const [chatOpen, setChatOpen] = useState(false); // боковая панель Brain Dump

  // Карточкам нужен список проектов, чтобы переносить задачу между ними
  const actions = useMemo(() => ({ ...baseActions, projects }), [baseActions, projects]);

  // У каждого проекта своя матрица: показываем только задачи выбранного
  const projectTasks = useMemo(() => tasks.filter((t) => t.projectId === selected), [tasks, selected]);
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const t of tasks) if (!t.completed) c[t.projectId ?? ""] = (c[t.projectId ?? ""] ?? 0) + 1;
    return c;
  }, [tasks]);

  // «Скрыть выполненные» запоминаем в браузере
  const [hideDone, setHideDone] = useState(false);
  useEffect(() => {
    setHideDone(localStorage.getItem("hideDone") === "1");
  }, []);
  const toggleHideDone = () => {
    setHideDone((v) => {
      localStorage.setItem("hideDone", v ? "0" : "1");
      return !v;
    });
  };

  const doneCount = useMemo(() => projectTasks.filter((t) => t.completed).length, [projectTasks]);

  // Поиск и фильтр по категории
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(""); // "" — все категории
  const [colorFilter, setColorFilter] = useState<string | null>(null); // null — любые цвета

  const isShown = useCallback(
    (t: Task) => {
      if (t.projectId !== selected) return false;
      if (hideDone && t.completed) return false;
      if (category && t.category !== category) return false;
      if (colorFilter && t.color !== colorFilter) return false;
      const q = query.trim().toLowerCase();
      if (q && !t.title.toLowerCase().includes(q) && !(t.assignee ?? "").toLowerCase().includes(q) && !t.subtasks.some((s) => s.title.toLowerCase().includes(q))) {
        return false;
      }
      return true;
    },
    [selected, hideDone, category, colorFilter, query],
  );
  const shown = useMemo(() => tasks.filter(isShown), [tasks, isShown]);

  // Матрица знает только видимые задачи, а порядок хранится по всем (всех проектов):
  // переводим индекс «среди видимых» в индекс «среди всех» в целевом квадранте
  const moveVisible = useCallback(
    (id: string, to: Quadrant, index: number) => {
      const full = groupByQuadrant(tasks.filter((t) => t.id !== id))[to];
      const visible = full.filter(isShown);
      const fullIndex = index >= visible.length ? full.length : full.indexOf(visible[index]);
      return move(id, to, fullIndex);
    },
    [tasks, move, isShown],
  );

  const onClear = () => {
    if (doneCount > 0 && window.confirm(`Удалить выполненные задачи (${doneCount}) без возможности отмены?`)) {
      clearCompleted(selected);
    }
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    window.location.assign("/login");
  };

  const onRemoveProject =async (id: string) => {
    if (await removeProject(id)) await reload(); // задачи проекта ушли в «Без проекта»
  };

  const progress = useMemo(() => dailyProgress(projectTasks, today), [projectTasks, today]);
  const errorToast = useMemo(
    () => (error ? { id: Date.now(), kind: "error" as const, text: error } : null),
    [error],
  );

  return (
    <main className="shell">
      <header className="glass topbar">
        <div className="brand">
          <div className="brand-mark" />
          <div>
            <div className="eyebrow">Менеджер задач</div>
            <h1 className="brand-title">
              <b>AI</b> Tasks
            </h1>
            <div className="credit">
              <span className="credit-logo" aria-hidden>OK</span>
              <span>
                created by <b>Otabek Khasanov</b>
              </span>
            </div>
          </div>
        </div>
        <DailyProgress progress={progress} />
      </header>

      {ready && (
        <ProjectTabs
          projects={projects}
          selected={selected}
          counts={counts}
          onSelect={select}
          onCreate={createProject}
          onUpdate={updateProject}
          onRemove={onRemoveProject}
        />
      )}


      <AddTask onCreate={(input) => create({ ...input, projectId: selected })} />

      <div className="toolbar">
        <div className="toolbar-filters">
          <input
            className="input input-line"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск по задачам…"
            aria-label="Поиск по задачам"
          />
          <select className="input input-line" value={category} onChange={(e) => setCategory(e.target.value)}
            aria-label="Категория">
            <option value="">Все категории</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <div className="color-filter" role="group" aria-label="Фильтр по цвету">
            {TASK_COLORS.map((c) => (
              <button key={c.hex} type="button" aria-pressed={colorFilter === c.hex} aria-label={`Цвет: ${c.name}`}
                title={c.name} className={`swatch swatch-sm ${colorFilter === c.hex ? "is-on" : ""}`}
                style={{ background: c.hex }} onClick={() => setColorFilter(colorFilter === c.hex ? null : c.hex)} />
            ))}
          </div>
          {(query || category || colorFilter) && (
            <button type="button" className="btn btn-ghost btn-sm"
              onClick={() => { setQuery(""); setCategory(""); setColorFilter(null); }}>
              Сбросить
            </button>
          )}
        </div>
        <label className="toggle">
          <input type="checkbox" checked={hideDone} onChange={toggleHideDone} />
          Скрыть выполненные{doneCount > 0 ? ` (${doneCount})` : ""}
        </label>
        <button type="button" className="btn btn-ghost btn-sm" disabled={doneCount === 0} onClick={onClear}>
          Очистить выполненные
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={logout}>Выйти</button>
      </div>

      <Matrix tasks={shown} loading={loading} onMove={moveVisible} actions={actions} />

      <BrainDumpDrawer open={chatOpen} onToggle={setChatOpen}>
        <BrainDump onParse={(text) => parse(text, selected)} />
      </BrainDumpDrawer>

      <UndoToast key={deleted?.id} title={deleted?.title ?? null} seconds={UNDO_SECONDS} onUndo={undoDelete} />

      {/* Общие ошибки сохранения */}
      <Toast toast={errorToast} onClose={clearError} />
    </main>
  );
}
