"use client";

interface Props {
  supported: boolean;
  listening: boolean;
  disabled?: boolean;
  onClick: () => void;
}

export function VoiceButton({ supported, listening, disabled, onClick }: Props) {
  const title = !supported
    ? "Голосовой ввод работает в Chrome, Edge и Safari"
    : listening
      ? "Остановить запись"
      : "Голосовой ввод (русский)";

  return (
    <button
      type="button"
      className={`btn btn-ghost btn-icon mic ${listening ? "mic-on" : ""}`}
      onClick={onClick}
      disabled={!supported || disabled}
      aria-pressed={listening}
      aria-label={title}
      title={title}
    >
      {listening ? (
        // Квадрат «стоп»
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
          <rect width="14" height="14" rx="2" fill="currentColor" />
        </svg>
      ) : (
        // Микрофон
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5 11a7 7 0 0 0 14 0" />
          <path d="M12 18v3" />
        </svg>
      )}
    </button>
  );
}
