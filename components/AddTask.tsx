"use client";

import { useState } from "react";
import type { Quadrant } from "@/types/task";
import type { NewTask } from "@/lib/api";
import { CATEGORIES, DEFAULT_CATEGORY } from "@/lib/categories";
import { QUADRANTS } from "@/lib/quadrants";
import { ColorPicker } from "./ColorPicker";

interface Props {
  onCreate: (input: Omit<NewTask, "projectId">) => Promise<void>; // проект подставит родитель
}

/** Быстрое добавление задачи вручную, без ИИ */
export function AddTask({ onCreate }: Props) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<string>(DEFAULT_CATEGORY);
  const [deadline, setDeadline] = useState("");
  const [quadrant, setQuadrant] = useState<Quadrant>("plan");
  const [assignee, setAssignee] = useState("");
  const [color, setColor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = title.trim().length > 0 && !busy;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      await onCreate({ title: title.trim(), category, deadline: deadline || null, quadrant, assignee: assignee.trim() || null, color });
      setTitle("");
      setAssignee("");
      setColor(null);
      setDeadline("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось добавить задачу");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="glass add-task" onSubmit={submit}>
      <div className="eyebrow">Добавить вручную</div>
      <div className="add-task-row">
        <input
          className="input input-line add-task-title"
          value={title}
          maxLength={200}
          disabled={busy}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Новая задача…"
          aria-label="Название задачи"
        />
        <select className="input input-line" value={quadrant} disabled={busy}
          onChange={(e) => setQuadrant(e.target.value as Quadrant)} aria-label="Квадрант">
          {QUADRANTS.map((q) => (
            <option key={q.id} value={q.id}>{q.title}</option>
          ))}
        </select>
        <select className="input input-line" value={category} disabled={busy}
          onChange={(e) => setCategory(e.target.value)} aria-label="Категория">
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <input className="input input-line" value={assignee} maxLength={60} disabled={busy}
          onChange={(e) => setAssignee(e.target.value)} placeholder="Ответственный" aria-label="Ответственное лицо" />
        <input className="input input-line" type="date" value={deadline} disabled={busy}
          onChange={(e) => setDeadline(e.target.value)} aria-label="Срок" />
        <ColorPicker value={color} onChange={setColor} disabled={busy} />
        <button className="btn btn-primary" type="submit" disabled={!canSubmit}>
          Добавить
        </button>
      </div>
      {error && <div className="field-error">{error}</div>}
    </form>
  );
}
