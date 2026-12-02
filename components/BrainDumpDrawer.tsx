"use client";

import { useEffect } from "react";

interface Props {
  open: boolean;
  onToggle: (open: boolean) => void;
  children: React.ReactNode;
}

/**
 * Боковая панель справа: на краю экрана кнопка, по клику выезжает Brain Dump.
 * Содержимое всегда на месте (только скрыто), поэтому набранный текст не пропадает.
 */
export function BrainDumpDrawer({ open, onToggle, children }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onToggle(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onToggle]);

  return (
    <>
      <button type="button" className={`drawer-tab ${open ? "is-hidden" : ""}`} onClick={() => onToggle(true)}
        aria-expanded={open} aria-controls="braindump-drawer">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
          strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M4 5h16v11H9l-5 4V5z" />
        </svg>
        <span>Brain Dump</span>
      </button>

      <div className={`drawer-backdrop ${open ? "is-open" : ""}`} onClick={() => onToggle(false)} aria-hidden />

      <aside id="braindump-drawer" className={`drawer ${open ? "is-open" : ""}`} aria-label="Brain Dump"
        aria-hidden={!open} inert={!open}>
        <button type="button" className="drawer-close" onClick={() => onToggle(false)} aria-label="Закрыть">
          ×
        </button>
        {children}
      </aside>
    </>
  );
}
