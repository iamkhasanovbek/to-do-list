import { splitTask } from "@/lib/server/ai-tasks";
import { getTask, replaceSubtasks } from "@/lib/server/repo";
import { badRequest, errorResponse, isId, pickToday, readJSON } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/ai/subtasks
 * Вход:  { taskId, today? }
 * Выход: { subtasks: Subtask[], model: string } — подзадачи уже сохранены в базе
 *
 * Текст задачи сервер берёт из базы сам, а не верит тому, что прислал браузер.
 */
export async function POST(req: Request) {
  const body = await readJSON(req);
  if (!isId(body?.taskId)) return badRequest("Нужен taskId");

  try {
    const task = await getTask(body.taskId);
    const { subtasks, model } = await splitTask(task.id, task, pickToday(body.today));
    await replaceSubtasks(task.id, subtasks);
    return Response.json({ subtasks, model });
  } catch (e) {
    return errorResponse(e);
  }
}
