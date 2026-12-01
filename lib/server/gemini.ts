import "server-only"; // если этот файл случайно импортируют в браузерный код — сборка упадёт, а ключ не утечёт

/**
 * Клиент Gemini. Работает ТОЛЬКО на сервере: ключ берётся из process.env.GEMINI_API_KEY
 * и никогда не уходит в браузер.
 *
 * Обращаемся к REST API напрямую (без SDK) и используем structured output:
 * Gemini обязан вернуть JSON строго по переданной схеме.
 */

// Модели по порядку предпочтения. Берём первую доступную для вашего ключа.
// Можно задать свою в .env.local:  GEMINI_MODEL=gemini-3.6-flash
const DEFAULT_MODELS = ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash"];

const API_BASE = process.env.GEMINI_API_BASE ?? "https://generativelanguage.googleapis.com/v1beta";
const TIMEOUT_MS = 30_000;

/** Ошибка, текст которой можно показать пользователю */
export class AIError extends Error {
  constructor(message: string, public status = 502) {
    super(message);
  }
}

// Модель, которая уже ответила успешно, — запоминаем, чтобы не перебирать каждый раз
let workingModel: string | null = null;

function modelChain(): string[] {
  const custom = process.env.GEMINI_MODEL?.trim();
  const list = custom ? [custom, ...DEFAULT_MODELS.filter((m) => m !== custom)] : DEFAULT_MODELS;
  return workingModel ? [workingModel, ...list.filter((m) => m !== workingModel)] : list;
}

interface GenerateOptions {
  system: string;
  prompt: string;
  schema: object; // JSON Schema ответа
  temperature?: number;
}

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  error?: { message?: string };
}

/** Один запрос к конкретной модели */
async function callModel(model: string, key: string, opts: GenerateOptions) {
  return fetch(`${API_BASE}/models/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: opts.system }] },
      contents: [{ role: "user", parts: [{ text: opts.prompt }] }],
      generationConfig: {
        temperature: opts.temperature ?? 0.2,
        responseMimeType: "application/json",
        responseJsonSchema: opts.schema,
      },
    }),
  });
}

/**
 * Попросить Gemini ответить JSON-объектом по схеме.
 * Перебирает модели: если модель недоступна (404) или перегружена (429/503) — пробует следующую.
 */
export async function generateJSON<T>(opts: GenerateOptions): Promise<{ data: T; model: string }> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new AIError("На сервере не задан GEMINI_API_KEY (файл .env.local)", 500);

  let lastProblem = "Gemini недоступен";

  for (const model of modelChain()) {
    let res: Response;
    try {
      res = await callModel(model, key, opts);
    } catch (e) {
      const timeout = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
      lastProblem = timeout ? "Gemini не ответил за 30 секунд" : "Нет связи с Gemini";
      continue;
    }

    if (res.ok) {
      const body = (await res.json()) as GeminiResponse;
      const cand = body.candidates?.[0];
      if (body.promptFeedback?.blockReason || cand?.finishReason === "SAFETY") {
        throw new AIError("Gemini отказался обрабатывать этот текст", 422);
      }
      const text = cand?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
      try {
        const data = JSON.parse(text) as T;
        workingModel = model;
        return { data, model };
      } catch {
        lastProblem = "Gemini вернул некорректный JSON";
        continue; // попробуем другую модель
      }
    }

    const detail = await res.text().catch(() => "");
    if (res.status === 401 || res.status === 403) {
      throw new AIError("Ключ Gemini не подошёл — проверьте GEMINI_API_KEY", 500);
    }
    if (res.status === 404) {
      lastProblem = `Модель ${model} недоступна для вашего ключа`;
      if (workingModel === model) workingModel = null;
      continue;
    }
    if (res.status === 429 || res.status >= 500) {
      lastProblem = res.status === 429 ? "Превышен лимит запросов Gemini, попробуйте через минуту" : "Gemini временно недоступен";
      continue;
    }
    // 400 и прочее — ошибка в самом запросе, другие модели не помогут
    console.error(`[gemini] ${model} → ${res.status}: ${detail.slice(0, 500)}`);
    throw new AIError("Gemini не принял запрос", 502);
  }

  throw new AIError(lastProblem, 503);
}
