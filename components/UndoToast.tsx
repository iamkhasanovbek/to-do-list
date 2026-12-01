"use client";

interface Props {
  title: string | null; // название удалённой задачи; null — плашки нет
  seconds: number;
  onUndo: () => void;
}

// Плашка «Задача удалена · Отменить» с полоской-таймером
export function UndoToast({ title, seconds, onUndo }: Props) {
  if (!title) return null;
  return (
    <div className="glass glass-strong toast undo" role="status">
      <span className="undo-text">
        Удалено: <b>{title}</b>
      </span>
      <button type="button" className="undo-btn" onClick={onUndo}>
        Отменить
      </button>
      <span className="undo-timer" style={{ animationDuration: `${seconds}s` }} />
    </div>
  );
}
