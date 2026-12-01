"use client";

import { useCallback, useState } from "react";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { VoiceButton } from "./VoiceButton";
import { Toast, type ToastData } from "./Toast";

export const MAX_LENGTH = 5000;

interface Props {
  /** Отправка текста на разбор. Возвращает число найденных задач. */
  onParse: (text: string) => Promise<number>;
}

export function BrainDump({ onParse }: Props) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<ToastData | null>(null);

  const notify = (kind: ToastData["kind"], msg: string) =>
    setToast({ id: Date.now(), kind, text: msg });
  const closeToast = useCallback(() => setToast(null), []);

  // Окончательно распознанная фраза дописывается в конец поля через пробел
  const appendSpeech = useCallback((chunk: string) => {
    if (!chunk) return;
    setText((prev) => {
      const sep = prev && !/\s$/.test(prev) ? " " : "";
      return (prev + sep + chunk).slice(0, MAX_LENGTH);
    });
  }, []);

  const speech = useSpeechRecognition(appendSpeech);

  const trimmed = text.trim();
  const canSubmit = trimmed.length > 0 && !loading;

  async function submit() {
    if (!canSubmit) return;
    if (speech.listening) speech.stop();
    setLoading(true);
    try {
      const count = await onParse(trimmed);
      if (count === 0) {
        notify("info", "ИИ не нашёл задач в тексте. Попробуйте сформулировать конкретнее.");
      } else {
        notify("success", `Добавлено задач: ${count}`);
        setText("");
      }
    } catch (e) {
      notify("error", e instanceof Error ? e.message : "Не удалось разобрать текст.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className={`glass braindump ${speech.listening ? "is-listening" : ""}`}>
      <div className="braindump-head">
        <div className="eyebrow">Brain Dump</div>
        {speech.listening && (
          <div className="rec-badge">
            <span className="rec-dot" /> Идёт запись
          </div>
        )}
      </div>

      <div className="input-wrap">
        <textarea
          className="input"
          value={text}
          maxLength={MAX_LENGTH}
          disabled={loading}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // Ctrl/Cmd + Enter — быстрая отправка
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder="Выгрузите всё из головы: «завтра сдать отчёт, позвонить маме, купить продукты на выходные…»"
        />
        {/* Промежуточный текст, который ещё распознаётся */}
        {speech.interim && <div className="interim">{speech.interim}…</div>}
      </div>

      {speech.error && <div className="field-error">{speech.error}</div>}

      <div className="braindump-foot">
        <span className="hint">
          {speech.supported ? "Ctrl + Enter — отправить" : "Голосовой ввод доступен в Chrome, Edge и Safari"}
          <span className="counter">
            {text.length} / {MAX_LENGTH}
          </span>
        </span>
        <div className="actions">
          <VoiceButton
            supported={speech.supported}
            listening={speech.listening}
            disabled={loading}
            onClick={speech.toggle}
          />
          <button className="btn btn-primary" type="button" disabled={!canSubmit} onClick={submit}>
            {loading ? (
              <>
                <span className="spinner" /> ИИ разбирает…
              </>
            ) : (
              "Разобрать с помощью ИИ"
            )}
          </button>
        </div>
      </div>

      <Toast toast={toast} onClose={closeToast} />
    </section>
  );
}
