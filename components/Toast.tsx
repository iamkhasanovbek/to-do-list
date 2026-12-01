"use client";

import { useEffect } from "react";

export interface ToastData {
  id: number;
  kind: "success" | "error" | "info";
  text: string;
}

// Всплывающее уведомление в правом нижнем углу, само исчезает через 4 секунды
export function Toast({ toast, onClose }: { toast: ToastData | null; onClose: () => void }) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onClose, 4000);
    return () => clearTimeout(t);
  }, [toast, onClose]);

  if (!toast) return null;
  return (
    <div key={toast.id} className={`glass glass-strong toast toast-${toast.kind}`} role="status">
      <span className="toast-dot" />
      <span>{toast.text}</span>
      <button className="toast-close" onClick={onClose} aria-label="Закрыть">
        ×
      </button>
    </div>
  );
}
