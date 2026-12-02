"use client";

import { useState } from "react";
import type { Project, Task } from "@/types/task";
import { deadlineInfo } from "@/lib/dates";
import { CATEGORIES } from "@/lib/categories";
import { Checkbox } from "./Checkbox";
import { SubtaskList } from "./SubtaskList";
import { ColorPicker } from "./ColorPicker";

export interface TaskActions {
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onSplit: (id: string) => Promise<void>; // попросить ИИ разбить на подзадачи
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  onEdit: (
    id: string,
    patch: { title: string; category: string; deadline: string | null; projectId: string | null; assignee: string | null; color: string | null },
  ) => Promise<void>;
  projects: Project[]; // для переноса задачи в другой проект
}

interface Props {
  task: Task;
  actions?: TaskActions; // у «летящей» копии действий нет
  dragging?: boolean;
  ghost?: boolean;
  onGripDown?: (e: React.PointerEvent) => void;
}

export function TaskCard({ task, actions, dragging, ghost, onGripDown }: Props) {
  const [open, setOpen] = useState(false); // раскрыт ли список подзадач
  const [splitting, setSplitting] = useState(false);
  const [splitError, setSplitError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ title: "", category: "", deadline: "", projectId: "", assignee: "", color: null as string | null }); // projectId "" — без проекта

  function startEdit() {
    setDraft({
      title: task.title,
      category: task.category,
      deadline: task.deadline ?? "",
      projectId: task.projectId ?? "",
      assignee: task.assignee ?? "",
      color: task.color,
    });
    setEditing(true);
  }

  function saveEdit() {
    const title = draft.title.trim();
    if (!actions || !title) return;
    // Список обновится сразу (оптимистично); при ошибке хук откатит и покажет тост
    void actions.onEdit(task.id, {
      title,
      category: draft.category,
      deadline: draft.deadline || null,
      projectId: draft.projectId || null,
      assignee: draft.assignee.trim() || null,
      color: draft.color,
    });
    setEditing(false);
  }

  const dl = task.deadline ? deadlineInfo(task.deadline) : null;
  const hasSubs = task.subtasks.length > 0;
  const subsDone = task.subtasks.filter((s) => s.completed).length;

  async function split() {
    if (!actions || splitting) return;
    setSplitting(true);
    setSplitError(null);
    try {
      await actions.onSplit(task.id);
      setOpen(true);
    } catch (e) {
      setSplitError(e instanceof Error ? e.message : "Не удалось разбить задачу");
    } finally {
      setSplitting(false);
    }
  }

  const classes = [
    "card",
    task.completed && "is-done",
    dragging && "card-dragging",
    ghost && "card-ghost",
  ].filter(Boolean).join(" ");

  return (
    <article className={classes} data-task-id={ghost ? undefined : task.id}>
      {task.color && <span className="task-flag" style={{ background: task.color }} aria-hidden />}
      <div className="card-row">
        <button type="button" className="grip" aria-label="Перетащить задачу" title="Перетащить"
          onPointerDown={onGripDown}>
          <svg width="10" height="16" viewBox="0 0 10 16" aria-hidden>
            {[3, 8, 13].map((cy) => (
              <g key={cy}>
                <circle cx="2.5" cy={cy} r="1.4" fill="currentColor" />
                <circle cx="7.5" cy={cy} r="1.4" fill="currentColor" />
              </g>
            ))}
          </svg>
        </button>

        <Checkbox
          checked={task.completed}
          label={task.completed ? "Вернуть в работу" : "Отметить выполненной"}
          onChange={actions ? () => actions.onToggle(task.id) : undefined}
        />

        {editing ? (
          <div className="card-body card-edit">
            <input
              className="input input-line"
              value={draft.title}
              maxLength={200}
              autoFocus
              aria-label="Название задачи"
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === "Enter") saveEdit();
                if (e.key === "Escape") setEditing(false);
              }}
            />
            <div className="card-edit-row">
              <select className="input input-line" value={draft.category} aria-label="Категория"
                onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
                {(CATEGORIES as readonly string[]).includes(draft.category) ? null : (
                  <option value={draft.category}>{draft.category}</option>
                )}
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <input className="input input-line" type="date" value={draft.deadline} aria-label="Срок"
                onChange={(e) => setDraft({ ...draft, deadline: e.target.value })} />
            </div>
            <div className="card-edit-row">
              <input className="input input-line" value={draft.assignee} maxLength={60}
                placeholder="Ответственный" aria-label="Ответственное лицо"
                onChange={(e) => setDraft({ ...draft, assignee: e.target.value })} />
            </div>
            <div className="card-edit-row">
              <ColorPicker value={draft.color} onChange={(color) => setDraft({ ...draft, color })} />
            </div>
            {actions && actions.projects.length > 0 && (
              <div className="card-edit-row">
                <select className="input input-line" value={draft.projectId} aria-label="Проект"
                  onChange={(e) => setDraft({ ...draft, projectId: e.target.value })}>
                  <option value="">Без проекта</option>
                  {actions.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
            )}
            <div className="card-edit-row">
              <button type="button" className="btn btn-primary btn-sm" disabled={!draft.title.trim()}
                onClick={saveEdit}>Сохранить</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>
                Отмена
              </button>
            </div>
          </div>
        ) : (
        <div className="card-body">
          <div className="card-title">{task.title}</div>

          {/* Обоснование приоритета от ИИ */}
          {task.priorityReason && (
            <div className="reason" title="Почему ИИ поставил такой приоритет">
              <SparkIcon />
              <span>{task.priorityReason}</span>
            </div>
          )}

          <div className="card-meta">
            <span className="tag">{task.category}</span>
            {task.assignee && <span className="tag tag-assignee" title="Ответственный">👤 {task.assignee}</span>}
            {dl && !task.completed && <span className={`deadline deadline-${dl.state}`}>{dl.label}</span>}

            <div className="card-actions">
              {hasSubs ? (
                <button type="button" className="link-btn" onClick={() => setOpen((o) => !o)}
                  aria-expanded={open}>
                  Подзадачи {subsDone}/{task.subtasks.length}
                  <span className={`chev ${open ? "chev-up" : ""}`}>▾</span>
                </button>
              ) : (
                <button type="button" className="link-btn" onClick={split}
                  disabled={!actions || splitting || task.completed}>
                  {splitting ? <><span className="spinner spinner-sm" /> Разбиваю…</> : <><SparkIcon /> Разбить на подзадачи</>}
                </button>
              )}

              <button type="button" className="icon-btn" aria-label="Редактировать задачу" title="Редактировать"
                onClick={actions ? startEdit : undefined}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />
                </svg>
              </button>

              <button type="button" className="icon-btn danger" aria-label="Удалить задачу" title="Удалить"
                onClick={actions ? () => actions.onDelete(task.id) : undefined}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
                </svg>
              </button>
            </div>
          </div>

          {splitError && <div className="field-error">{splitError}</div>}

          <div className="created-at" title="Когда создана задача">{formatCreated(task.createdAt)}</div>

          {/* Полоска прогресса по подзадачам */}
          {hasSubs && (
            <div className="sub-progress" aria-hidden>
              <span style={{ width: `${(subsDone / task.subtasks.length) * 100}%` }} />
            </div>
          )}

          {hasSubs && open && (
            <SubtaskList
              subtasks={task.subtasks}
              onToggle={actions ? (sid) => actions.onToggleSubtask(task.id, sid) : undefined}
            />
          )}
        </div>
        )}
      </div>
    </article>
  );
}

/** «02.12.2026, 14:05» в часовом поясе браузера */
function formatCreated(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `Создано ${d.toLocaleDateString("ru-RU")}, ${d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}`;
}

function SparkIcon() {
  return (
    <svg className="spark" width="12" height="12" viewBox="0 0 24 24" aria-hidden>
      <path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2z" fill="currentColor" />
    </svg>
  );
}
