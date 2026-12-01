"use client";

interface Props {
  checked: boolean;
  label: string; // для экранных дикторов
  small?: boolean;
  onChange?: () => void;
}

// Свой чекбокс: стандартный в тёмном стекле выглядит чужеродно
export function Checkbox({ checked, label, small, onChange }: Props) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      className={`check ${checked ? "is-checked" : ""} ${small ? "check-sm" : ""}`}
      onClick={onChange}
      disabled={!onChange}
    >
      <svg viewBox="0 0 12 10" aria-hidden>
        <path d="M1 5.2 4.3 8.5 11 1.5" fill="none" stroke="currentColor" strokeWidth="2"
          strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
