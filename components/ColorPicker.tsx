"use client";

import { TASK_COLORS } from "@/lib/colors";

interface Props {
  value: string | null;
  onChange: (color: string | null) => void;
  disabled?: boolean;
}

/** Ряд цветных кружков; повторный клик по выбранному снимает метку */
export function ColorPicker({ value, onChange, disabled }: Props) {
  return (
    <div className="swatches" role="radiogroup" aria-label="Цветная метка">
      {TASK_COLORS.map((c) => (
        <button key={c.hex} type="button" role="radio" aria-checked={value === c.hex} aria-label={c.name}
          title={c.name} disabled={disabled} className={`swatch ${value === c.hex ? "is-on" : ""}`}
          style={{ background: c.hex }} onClick={() => onChange(value === c.hex ? null : c.hex)} />
      ))}
    </div>
  );
}
