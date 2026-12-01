"use client";

import { Fragment } from "react";
import type { Quadrant, Task } from "@/types/task";
import { QUADRANTS } from "@/lib/quadrants";
import { groupByQuadrant } from "@/lib/board";
import { useDragBoard } from "@/hooks/useDragBoard";
import { TaskCard, type TaskActions } from "./TaskCard";

interface Props {
  tasks: Task[];
  loading?: boolean;
  onMove: (id: string, to: Quadrant, index: number) => void;
  actions: TaskActions;
}

export function Matrix({ tasks, loading, onMove, actions }: Props) {
  const { drag, startDrag } = useDragBoard(onMove);
  const groups = groupByQuadrant(tasks);
  const dragged = drag ? tasks.find((t) => t.id === drag.id) : null;

  return (
    <>
      <section className="matrix">
        {QUADRANTS.map((q) => {
          const list = groups[q.id];
          const isOver = drag?.overQuadrant === q.id;
          // Без перетаскиваемой карточки — чтобы правильно поставить линию-подсказку
          const visible = list.filter((t) => t.id !== drag?.id);

          return (
            <div
              key={q.id}
              data-quadrant={q.id}
              className={`glass quadrant ${isOver ? "quadrant-over" : ""}`}
              style={{ ["--accent" as string]: q.accent }}
            >
              <div className="quadrant-head">
                <div>
                  <div className="eyebrow">{q.hint}</div>
                  <h2 className="quadrant-title">{q.title}</h2>
                </div>
                <span className="quadrant-count">{loading ? "·" : list.filter((t) => !t.completed).length}</span>
              </div>

              {loading ? (
                <div className="card-list" aria-busy="true">
                  <div className="skeleton" />
                  <div className="skeleton" />
                </div>
              ) : list.length === 0 && !isOver ? (
                <div className="quadrant-empty">
                  {drag ? "Перетащите задачу сюда" : "Задач пока нет"}
                </div>
              ) : (
                <div className="card-list">
                  {list.map((t) => {
                    const idx = visible.indexOf(t);
                    return (
                      <Fragment key={t.id}>
                        {isOver && idx === drag!.overIndex && <div className="drop-line" />}
                        <TaskCard
                          task={t}
                          actions={actions}
                          dragging={drag?.id === t.id}
                          onGripDown={(e) => startDrag(e, t.id)}
                        />
                      </Fragment>
                    );
                  })}
                  {isOver && drag!.overIndex >= visible.length && <div className="drop-line" />}
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* Копия карточки, которая следует за указателем */}
      {drag && dragged && (
        <div
          className="ghost-layer"
          style={{ left: drag.x - drag.offsetX, top: drag.y - drag.offsetY, width: drag.width }}
        >
          <TaskCard task={dragged} ghost />
        </div>
      )}
    </>
  );
}
