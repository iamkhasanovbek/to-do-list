import type { Quadrant, Task } from "@/types/task";
import { CATEGORIES } from "@/lib/categories";
import { quadrantFlags, QUADRANT_IDS } from "@/lib/board";
import { deleteCompleted, insertTasks, listTasks } from "@/lib/server/repo";
import { badRequest, errorResponse, isIsoDate, readJSON } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/tasks — все задачи вместе с подзадачами */
export async function GET() {
  try {
    return Response.json({ tasks: await listTasks() });
  } catch (e) {
    return errorResponse(e);
  }
}

/** DELETE /api/tasks?completed=1 — очистить все выполненные задачи */
export async function DELETE(req: Request) {
  if (new URL(req.url).searchParams.get("completed") !== "1") {
    return badRequest("Укажите ?completed=1");
  }
  try {
    return Response.json({ deleted: await deleteCompleted() });
  } catch (e) {
    return errorResponse(e);
  }
}

/**
 * POST /api/tasks — задача, добавленная вручную (без ИИ)
 * { title, category?, deadline?, quadrant? } → { task }
 */
export async function POST(req: Request) {
  const body = await readJSON(req);
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  if (title.length < 1 || title.length > 200) return badRequest("Название: от 1 до 200 символов");

  const category = body?.category ?? "Другое";
  if (typeof category !== "string" || !(CATEGORIES as readonly string[]).includes(category)) {
    return badRequest("Неизвестная категория");
  }
  const deadline = body?.deadline ?? null;
  if (deadline !== null && !isIsoDate(deadline)) return badRequest("Срок должен быть датой YYYY-MM-DD");
  const quadrant = body?.quadrant ?? "plan";
  if (!QUADRANT_IDS.includes(quadrant as Quadrant)) return badRequest("Неизвестный квадрант");

  const task: Task = {
    id: crypto.randomUUID(),
    title: title[0].toUpperCase() + title.slice(1),
    category,
    deadline: deadline as string | null,
    ...quadrantFlags(quadrant as Quadrant),
    quadrant: quadrant as Quadrant,
    priorityReason: "Добавлено вручную",
    completed: false,
    completedAt: null,
    createdAt: new Date().toISOString(),
    position: 0, // настоящее место назначит insertTasks (в конец квадранта)
    subtasks: [],
  };

  try {
    const [saved] = await insertTasks([task]);
    return Response.json({ task: saved }, { status: 201 });
  } catch (e) {
    return errorResponse(e);
  }
}
