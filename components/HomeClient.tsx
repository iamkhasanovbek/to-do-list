"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Quadrant, Task } from "@/types/task";
import { CATEGORIES } from "@/lib/categories";
import { api } from "@/lib/api";
import { groupByQuadrant } from "@/lib/board";
import { dailyProgress } from "@/lib/progress";
import { useTasks, UNDO_SECONDS } from "@/hooks/useTasks";
import { useToday } from "@/hooks/useToday";
import { AddTask } from "./AddTask";
import { BrainDump } from "./BrainDump";
import { DailyProgress } from "./DailyProgress";
import { Matrix } from "./Matrix";
import { Toast } from "./Toast";
import { UndoToast } from "./UndoToast";

export function HomeClient() {
  const { tasks, loading, error, clearError, deleted, undoDelete, move, parse, create, clearCompleted, actions } =
    useTasks(api);
  const today = useToday();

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

  const doneCount = useMemo(() => tasks.filter((t) => t.completed).length, [tasks]);

  // Поиск и фильтр по категории
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(""); // "" — все категории
  const filtering = hideDone || query.trim() !== "" || category !== "";

  const isShown = useCallback(
    (t: Task) => {
      if (hideDone && t.completed) return false;
      if (category && t.category !== category) return false;
      const q = query.trim().toLowerCase();
      if (q && !t.title.toLowerCase().includes(q) && !t.subtasks.some((s) => s.title.toLowerCase().includes(q))) {
        return false;
      }
      return true;
    },
    [hideDone, category, query],
  );
  const shown = useMemo(() => tasks.filter(isShown), [tasks, isShown]);

  // Матрица знает только видимые задачи, а порядок хранится по всем:
  // переводим индекс «среди видимых» в индекс «среди всех» в целевом квадранте
  const moveVisible = useCallback(
    (id: string, to: Quadrant, index: number) => {
      if (!filtering) return move(id, to, index);
      const full = groupByQuadrant(tasks.filter((t) => t.id !== id))[to];
      const visible = full.filter(isShown);
      const fullIndex = index >= visible.length ? full.length : full.indexOf(visible[index]);
      return move(id, to, fullIndex);
    },
    [filtering, tasks, move, isShown],
  );

  const onClear = () => {
    if (doneCount > 0 && window.confirm(`Удалить выполненные задачи (${doneCount}) без возможности отмены?`)) {
      clearCompleted();
    }
  };

  const progress = useMemo(() => dailyProgress(tasks, today), [tasks, today]);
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
          </div>
        </div>
        <DailyProgress progress={progress} />
      </header>

      <BrainDump onParse={parse} />

      <AddTask onCreate={create} />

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
          {(query || category) && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setQuery(""); setCategory(""); }}>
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
      </div>

      <Matrix tasks={shown} loading={loading} onMove={moveVisible} actions={actions} />

      <UndoToast key={deleted?.id} title={deleted?.title ?? null} seconds={UNDO_SECONDS} onUndo={undoDelete} />

      {/* Общие ошибки сохранения */}
      <Toast toast={errorToast} onClose={clearError} />
    </main>
  );
}
