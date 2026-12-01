"use client";

import type { DayProgress } from "@/lib/progress";

const R = 20; // радиус кольца
const C = 2 * Math.PI * R; // длина окружности

function plural(n: number, one: string, few: string, many: string) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

export function DailyProgress({ progress }: { progress: DayProgress }) {
  const { done, total, percent } = progress;
  const complete = total > 0 && done === total;

  const caption =
    total === 0
      ? "На сегодня задач нет"
      : complete
        ? "Всё на сегодня сделано"
        : `${done} из ${total} ${plural(total, "задачи", "задач", "задач")}`;

  return (
    <div
      className={`progress ${complete ? "progress-complete" : ""}`}
      role="progressbar"
      aria-label="Прогресс дня"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
    >
      <svg className="ring" width="52" height="52" viewBox="0 0 52 52" aria-hidden>
        <circle className="ring-track" cx="26" cy="26" r={R} />
        <circle
          className="ring-fill"
          cx="26"
          cy="26"
          r={R}
          strokeDasharray={C}
          strokeDashoffset={C * (1 - percent / 100)}
        />
        {complete && (
          <path className="ring-check" d="M19 26.5l4.5 4.5 9-9.5" />
        )}
      </svg>
      <div>
        <div className="eyebrow">Прогресс дня</div>
        <div className="progress-line">
          <span className="progress-value">{total ? `${percent}%` : "—"}</span>
          <span className="progress-caption">{caption}</span>
        </div>
      </div>
    </div>
  );
}
