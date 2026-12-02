import "server-only";

import type { Subtask, Task } from "@/types/task";
import { toQuadrant } from "@/lib/quadrants";
import { CATEGORIES, DEFAULT_CATEGORY } from "@/lib/categories";
import { AIError, generateJSON } from "./gemini";

export const MAX_INPUT = 5000;
const MAX_TASKS = 30;

export { CATEGORIES };

// ---------------------------------------------------------------
// 1. Разбор Brain Dump
// ---------------------------------------------------------------

/** Схема, по которой Gemini обязан ответить (structured output) */
const PARSE_SCHEMA = {
  type: "object",
  properties: {
    tasks: {
      type: "array",
      maxItems: MAX_TASKS,
      items: {
        type: "object",
        properties: {
          title: { type: "string", description: "Короткая формулировка задачи, начинается с глагола" },
          category: { type: "string", enum: CATEGORIES },
          deadline: {
            type: ["string", "null"],
            description: "Дата в формате YYYY-MM-DD или null, если срок не указан",
          },
          isUrgent: { type: "boolean", description: "Срочно ли" },
          isImportant: { type: "boolean", description: "Важно ли" },
          priorityReason: { type: "string", description: "Почему такой приоритет, не больше 7 слов" },
        },
        required: ["title", "category", "deadline", "isUrgent", "isImportant", "priorityReason"],
      },
    },
  },
  required: ["tasks"],
};

const PARSE_SYSTEM = `Ты — ассистент по планированию. Пользователь пишет поток мыслей (часто надиктованный голосом, без знаков препинания).
Извлеки из текста все отдельные действия, которые нужно сделать.

Правила:
- title: короткая понятная задача на русском, с глагола и с заглавной буквы («Позвонить маме»). Не добавляй дату в название.
- Не выдумывай задач, которых нет в тексте. Объединяй дубли. Мысли без действия («устал», «вот бы отпуск») пропускай.
- category: одна из списка.
- deadline: если в тексте есть срок («завтра», «в пятницу», «до 5 декабря», «на выходных»), переведи его в точную дату YYYY-MM-DD относительно сегодняшней даты. «На выходных» — ближайшая суббота. «На следующей неделе» — понедельник следующей недели. Если срока нет — null.
- isUrgent: true, если срок сегодня, завтра или уже прошёл, либо в тексте явно сказано «срочно», «горит», «немедленно».
- isImportant: true, если задача влияет на работу, деньги, здоровье, обязательства перед людьми или долгосрочные цели. Мелкие бытовые и развлекательные дела — false.
- priorityReason: объяснение на русском, максимум 7 слов, без точки в конце («Дедлайн завтра, влияет на премию»).`;

interface RawTask {
  title?: unknown;
  category?: unknown;
  deadline?: unknown;
  isUrgent?: unknown;
  isImportant?: unknown;
  priorityReason?: unknown;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function limitWords(s: string, n: number) {
  const words = s.trim().replace(/[.!]+$/, "").split(/\s+/).filter(Boolean);
  return words.slice(0, n).join(" ");
}

function capitalize(s: string) {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

const WEEKDAYS = ["воскресенье", "понедельник", "вторник", "среда", "четверг", "пятница", "суббота"];

export function weekdayOf(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

/**
 * Не доверяем ответу ИИ вслепую: проверяем каждое поле, чиним что можно,
 * выбрасываем мусор.
 */
export function normalizeTasks(raw: unknown, nowISO: string): Task[] {
  const list = (raw as { tasks?: unknown })?.tasks;
  if (!Array.isArray(list)) throw new AIError("Gemini вернул ответ в неожиданном формате");

  const seen = new Set<string>();
  const result: Task[] = [];

  for (const r of list.slice(0, MAX_TASKS) as RawTask[]) {
    const title = typeof r.title === "string" ? capitalize(r.title.trim()).slice(0, 200) : "";
    if (title.length < 2 || seen.has(title.toLowerCase())) continue;
    seen.add(title.toLowerCase());

    const category =
      typeof r.category === "string" && (CATEGORIES as readonly string[]).includes(r.category)
        ? r.category
        : DEFAULT_CATEGORY;
    const deadline = typeof r.deadline === "string" && ISO_DATE.test(r.deadline) ? r.deadline : null;
    const isUrgent = r.isUrgent === true;
    const isImportant = r.isImportant === true;
    const reason = typeof r.priorityReason === "string" ? limitWords(r.priorityReason, 7) : "";

    result.push({
      id: crypto.randomUUID(),
      projectId: null, // проект назначает маршрут /api/ai/parse
      assignee: null,
      color: null,
      title,
      category,
      deadline,
      isUrgent,
      isImportant,
      quadrant: toQuadrant(isUrgent, isImportant),
      priorityReason: capitalize(reason),
      completed: false,
      completedAt: null,
      createdAt: nowISO,
      position: Date.now() * 100 + result.length, // в конец квадранта, в порядке из текста
      subtasks: [],
    });
  }
  return result;
}

export async function parseBrainDump(text: string, today: string, timezone: string) {
  const prompt = `Сегодня: ${today} (${weekdayOf(today)}), часовой пояс: ${timezone}.

Текст пользователя:
"""
${text}
"""`;
  const { data, model } = await generateJSON<unknown>({
    system: PARSE_SYSTEM,
    prompt,
    schema: PARSE_SCHEMA,
  });
  return { tasks: normalizeTasks(data, new Date().toISOString()), model };
}

// ---------------------------------------------------------------
// 2. Разбивка задачи на подзадачи
// ---------------------------------------------------------------

const SUBTASKS_SCHEMA = {
  type: "object",
  properties: {
    subtasks: {
      type: "array",
      minItems: 2,
      maxItems: 7,
      items: { type: "string", description: "Один конкретный шаг, начинается с глагола" },
    },
  },
  required: ["subtasks"],
};

const SUBTASKS_SYSTEM = `Ты помогаешь разбить задачу на конкретные выполнимые шаги.
Правила:
- 3–6 шагов (для совсем простой задачи можно 2), в логическом порядке.
- Каждый шаг — одно действие на русском, с глагола, до 10 слов, без нумерации и точки в конце.
- Шаги должны быть про ЭТУ задачу, а не общие советы вроде «составить план» или «проверить результат».`;

export interface TaskBrief {
  title: string;
  category?: string;
  deadline?: string | null;
}

export async function splitTask(taskId: string, task: TaskBrief, today: string) {
  const prompt = `Сегодня: ${today}.
Задача: «${task.title}»
Категория: ${task.category ?? "не указана"}
Срок: ${task.deadline ?? "не указан"}`;

  const { data, model } = await generateJSON<{ subtasks?: unknown }>({
    system: SUBTASKS_SYSTEM,
    prompt,
    schema: SUBTASKS_SCHEMA,
    temperature: 0.4,
  });

  if (!Array.isArray(data?.subtasks)) throw new AIError("Gemini вернул ответ в неожиданном формате");
  const titles = data.subtasks
    .filter((s): s is string => typeof s === "string")
    .map((s) => capitalize(s.trim().replace(/^\d+[.)]\s*/, "").replace(/\.$/, "")).slice(0, 200))
    .filter((s) => s.length > 1)
    .slice(0, 7);
  if (titles.length === 0) throw new AIError("Gemini не предложил ни одного шага");

  const subtasks: Subtask[] = titles.map((title, i) => ({
    id: crypto.randomUUID(),
    taskId,
    title,
    completed: false,
    position: i,
  }));
  return { subtasks, model };
}
