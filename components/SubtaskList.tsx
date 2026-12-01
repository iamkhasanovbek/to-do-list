"use client";

import type { Subtask } from "@/types/task";
import { Checkbox } from "./Checkbox";

interface Props {
  subtasks: Subtask[];
  onToggle?: (subtaskId: string) => void;
}

export function SubtaskList({ subtasks, onToggle }: Props) {
  const sorted = [...subtasks].sort((a, b) => a.position - b.position);
  return (
    <ul className="subtasks">
      {sorted.map((s) => (
        <li key={s.id} className={`subtask ${s.completed ? "is-done" : ""}`}>
          <Checkbox
            small
            checked={s.completed}
            label={s.title}
            onChange={onToggle ? () => onToggle(s.id) : undefined}
          />
          <span className="subtask-title">{s.title}</span>
        </li>
      ))}
    </ul>
  );
}
