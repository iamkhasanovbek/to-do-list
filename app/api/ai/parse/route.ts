import { MAX_INPUT, parseBrainDump } from "@/lib/server/ai-tasks";
import { insertTasks } from "@/lib/server/repo";
import { badRequest, errorResponse, pickTimezone, pickToday, readJSON } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/ai/parse
 * Вход:  { text: string, today?: "YYYY-MM-DD", timezone?: "Asia/Tashkent" }
 * Выход: { tasks: Task[], model: string } — задачи уже сохранены в базе
 */
export async function POST(req: Request) {
  const body = await readJSON(req);
  const text = typeof body?.text === "string" ? body.text.trim() : "";

  if (!text) return badRequest("Текст пустой");
  if (text.length > MAX_INPUT) return badRequest(`Слишком длинный текст: максимум ${MAX_INPUT} символов`);

  try {
    const { tasks, model } = await parseBrainDump(text, pickToday(body?.today), pickTimezone(body?.timezone));
    const saved = await insertTasks(tasks);
    return Response.json({ tasks: saved, model });
  } catch (e) {
    return errorResponse(e);
  }
}
