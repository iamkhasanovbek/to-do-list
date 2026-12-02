// Цветные метки задач (общий список для сервера и браузера)
export const TASK_COLORS = [
  { hex: "#c0392e", name: "Красный" },
  { hex: "#d98b1f", name: "Оранжевый" },
  { hex: "#c9b01f", name: "Жёлтый" },
  { hex: "#4f8a5b", name: "Зелёный" },
  { hex: "#4a7fb5", name: "Синий" },
  { hex: "#8a5fa8", name: "Фиолетовый" },
] as const;

export const isTaskColor = (v: unknown): v is string => TASK_COLORS.some((c) => c.hex === v);
