"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Quadrant } from "@/types/task";

export interface DragState {
  id: string;
  x: number; // где сейчас указатель
  y: number;
  offsetX: number; // где внутри карточки за неё «взялись»
  offsetY: number;
  width: number;
  overQuadrant: Quadrant | null; // над каким квадрантом
  overIndex: number; // на какое место встанет карточка
}

interface Pending {
  id: string;
  startX: number;
  startY: number;
  rect: DOMRect;
  pointerId: number;
}

const THRESHOLD = 5; // сдвиг в пикселях, после которого клик превращается в перетаскивание

/** Что находится под указателем: квадрант и место вставки среди карточек */
function hitTest(x: number, y: number, dragId: string) {
  const el = document.elementFromPoint(x, y);
  const zone = el?.closest<HTMLElement>("[data-quadrant]");
  if (!zone) return { overQuadrant: null, overIndex: 0 };
  const cards = Array.from(zone.querySelectorAll<HTMLElement>("[data-task-id]")).filter(
    (c) => c.dataset.taskId !== dragId,
  );
  // Место = сколько карточек выше указателя
  const overIndex = cards.filter((c) => {
    const r = c.getBoundingClientRect();
    return r.top + r.height / 2 < y;
  }).length;
  return { overQuadrant: zone.dataset.quadrant as Quadrant, overIndex };
}

/**
 * Перетаскивание карточек между квадрантами на Pointer Events:
 * одинаково работает мышью, пальцем и пером.
 */
export function useDragBoard(onDrop: (id: string, to: Quadrant, index: number) => void) {
  const [drag, setDrag] = useState<DragState | null>(null);
  const pendingRef = useRef<Pending | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const onDropRef = useRef(onDrop);
  onDropRef.current = onDrop;

  const update = (d: DragState | null) => {
    dragRef.current = d;
    setDrag(d);
  };

  const cleanup = useCallback(() => {
    pendingRef.current = null;
    update(null);
    document.body.classList.remove("is-dragging");
  }, []);

  useEffect(() => {
    function onMove(e: PointerEvent) {
      const p = pendingRef.current;
      if (!p || e.pointerId !== p.pointerId) return;
      const cur = dragRef.current;

      if (!cur) {
        // Ещё не начали — ждём, пока указатель сдвинется на THRESHOLD
        if (Math.hypot(e.clientX - p.startX, e.clientY - p.startY) < THRESHOLD) return;
        document.body.classList.add("is-dragging");
      }
      e.preventDefault();

      // Автопрокрутка: у края окна страница сама едет, чтобы дотянуться до дальнего квадранта
      const EDGE = 70;
      if (e.clientY < EDGE) window.scrollBy(0, -Math.ceil((EDGE - e.clientY) / 4));
      else if (e.clientY > window.innerHeight - EDGE)
        window.scrollBy(0, Math.ceil((e.clientY - (window.innerHeight - EDGE)) / 4));

      update({
        id: p.id,
        x: e.clientX,
        y: e.clientY,
        offsetX: p.startX - p.rect.left,
        offsetY: p.startY - p.rect.top,
        width: p.rect.width,
        ...hitTest(e.clientX, e.clientY, p.id),
      });
    }

    function onUp(e: PointerEvent) {
      const p = pendingRef.current;
      if (!p || e.pointerId !== p.pointerId) return;
      const d = dragRef.current;
      if (d?.overQuadrant) onDropRef.current(d.id, d.overQuadrant, d.overIndex);
      cleanup();
    }

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && pendingRef.current) cleanup(); // Esc — отменить перенос
    }

    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", cleanup);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", cleanup);
      window.removeEventListener("keydown", onKey);
    };
  }, [cleanup]);

  /** Повесить на ручку карточки: onPointerDown={(e) => startDrag(e, task.id)} */
  const startDrag = useCallback((e: React.PointerEvent, id: string) => {
    if (e.button !== 0) return; // только левая кнопка / касание
    const card = (e.currentTarget as HTMLElement).closest<HTMLElement>("[data-task-id]");
    if (!card) return;
    e.preventDefault();
    pendingRef.current = {
      id,
      startX: e.clientX,
      startY: e.clientY,
      rect: card.getBoundingClientRect(),
      pointerId: e.pointerId,
    };
  }, []);

  return { drag, startDrag };
}
