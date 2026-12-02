import { CATEGORIES } from "@/lib/categories";
import { isTaskColor } from "@/lib/colors";
import { deleteTask, setCompleted, updateFields, type TaskFields } from "@/lib/server/repo";
import { assigneeValue, badRequest, errorResponse, isId, isIsoDate, isIsoDateTime, readJSON } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/**
 * PATCH /api/tasks/:id — любые из полей:
 *   completed (+ completedAt) — отметка «выполнено»
 *   title, category, deadline, projectId — правка задачи
 */
export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!isId(id)) return badRequest("Некорректный id");
  const body = await readJSON(req);
  if (!body) return badRequest("Нужен JSON");

  const fields: TaskFields = {};
  if ("title" in body) {
    const t = typeof body.title === "string" ? body.title.trim() : "";
    if (t.length < 1 || t.length > 200) return badRequest("Название: от 1 до 200 символов");
    fields.title = t;
  }
  if ("category" in body) {
    if (typeof body.category !== "string" || !(CATEGORIES as readonly string[]).includes(body.category)) {
      return badRequest("Неизвестная категория");
    }
    fields.category = body.category;
  }
  if ("deadline" in body) {
    if (body.deadline !== null && !isIsoDate(body.deadline)) return badRequest("Срок должен быть датой YYYY-MM-DD");
    fields.deadline = body.deadline as string | null;
  }
  if ("projectId" in body) {
    if (body.projectId !== null && !isId(body.projectId)) return badRequest("Некорректный проект");
    fields.projectId = body.projectId as string | null;
  }
  if ("assignee" in body) {
    const a = assigneeValue(body.assignee);
    if (a === undefined) return badRequest("Ответственный: не больше 60 символов");
    fields.assignee = a;
  }
  if ("color" in body) {
    if (body.color !== null && !isTaskColor(body.color)) return badRequest("Неизвестный цвет");
    fields.color = body.color as string | null;
  }
  const hasCompleted = "completed" in body;
  if (hasCompleted && typeof body.completed !== "boolean") return badRequest("completed: true/false");
  if (!hasCompleted && Object.keys(fields).length === 0) return badRequest("Нечего менять");

  // Время выполнения присылает браузер (его часовой пояс важен для «прогресса дня»)
  const completedAt = isIsoDateTime(body.completedAt) ? body.completedAt : new Date().toISOString();
  try {
    if (hasCompleted) await setCompleted(id, body.completed as boolean, completedAt);
    await updateFields(id, fields);
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}

/** DELETE /api/tasks/:id — вместе с подзадачами */
export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!isId(id)) return badRequest("Некорректный id");
  try {
    await deleteTask(id);
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
