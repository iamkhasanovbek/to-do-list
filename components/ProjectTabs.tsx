"use client";

import { useState } from "react";
import type { Project } from "@/types/task";
import { PROJECT_COLORS } from "@/hooks/useProjects";

interface Props {
  projects: Project[];
  selected: string | null; // null — «Без проекта»
  counts: Record<string, number>; // невыполненные задачи; ключ "" — «Без проекта»
  onSelect: (id: string | null) => void;
  onCreate: (name: string, color: string) => Promise<void>;
  onUpdate: (id: string, patch: { name?: string; color?: string }) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
}

/** Вкладки проектов: у каждого проекта своя матрица */
export function ProjectTabs({ projects, selected, counts, onSelect, onCreate, onUpdate, onRemove }: Props) {
  const current = projects.find((p) => p.id === selected) ?? null;

  const [mode, setMode] = useState<"new" | "edit" | null>(null);
  const [name, setName] = useState("");
  const [color, setColor] = useState(PROJECT_COLORS[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function openNew() {
    setName("");
    setColor(PROJECT_COLORS[projects.length % PROJECT_COLORS.length]);
    setError(null);
    setMode("new");
  }

  function openEdit() {
    if (!current) return;
    setName(current.name);
    setColor(current.color);
    setError(null);
    setMode("edit");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setError(null);
    try {
      if (mode === "new") await onCreate(trimmed, color);
      else if (current) await onUpdate(current.id, { name: trimmed, color });
      setMode(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось сохранить проект");
    } finally {
      setBusy(false);
    }
  }

  function remove() {
    if (!current) return;
    const n = counts[current.id] ?? 0;
    const tail = n > 0 ? ` Его задачи (${n}) перейдут в «Без проекта».` : "";
    if (window.confirm(`Удалить проект «${current.name}»?${tail}`)) void onRemove(current.id);
  }

  return (
    <section className="projects" aria-label="Проекты">
      <div className="project-tabs" role="tablist">
        <Tab label="Без проекта" count={counts[""] ?? 0} active={selected === null} onClick={() => onSelect(null)} />
        {projects.map((p) => (
          <Tab key={p.id} label={p.name} color={p.color} count={counts[p.id] ?? 0}
            active={selected === p.id} onClick={() => onSelect(p.id)} />
        ))}
        <button type="button" className="btn btn-ghost btn-sm" onClick={openNew}>+ Проект</button>
      </div>

      {current && mode === null && (
        <div className="project-actions">
          <button type="button" className="link-btn" onClick={openEdit}>Переименовать</button>
          <button type="button" className="link-btn danger" onClick={remove}>Удалить проект</button>
        </div>
      )}

      {mode && (
        <form className="project-form" onSubmit={submit}>
          <input
            className="input input-line"
            value={name}
            maxLength={40}
            autoFocus
            disabled={busy}
            placeholder="Название проекта…"
            aria-label="Название проекта"
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setMode(null)}
          />
          <div className="swatches" role="radiogroup" aria-label="Цвет проекта">
            {PROJECT_COLORS.map((c) => (
              <button key={c} type="button" role="radio" aria-checked={c === color} aria-label={c}
                className={`swatch ${c === color ? "is-on" : ""}`} style={{ background: c }}
                onClick={() => setColor(c)} />
            ))}
          </div>
          <button className="btn btn-primary btn-sm" type="submit" disabled={busy || !name.trim()}>
            {mode === "new" ? "Создать" : "Сохранить"}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMode(null)}>Отмена</button>
          {error && <div className="field-error">{error}</div>}
        </form>
      )}
    </section>
  );
}

function Tab({ label, color, count, active, onClick }: {
  label: string; color?: string; count: number; active: boolean; onClick: () => void;
}) {
  return (
    <button type="button" role="tab" aria-selected={active} className={`project-tab ${active ? "is-active" : ""}`}
      onClick={onClick}>
      <span className="project-dot" style={color ? { background: color } : undefined} />
      <span className="project-name">{label}</span>
      {count > 0 && <span className="project-count">{count}</span>}
    </button>
  );
}
