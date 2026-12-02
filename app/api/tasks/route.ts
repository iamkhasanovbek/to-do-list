import type { Quadrant, Task } from "@/types/task";
import { CATEGORIES, DEFAULT_CATEGORY } from "@/lib/categories";
import { isTaskColor } from "@/lib/colors";
import { quadrantFlags, QUADRANT_IDS } from "@/lib/board";
import { deleteCompleted, insertTasks, listTasks } from "@/lib/server/repo";
import { assigneeValue, badRequest, errorResponse, isId, isIsoDate, readJSON } from "@/lib/server/http";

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

/**
 * DELETE /api/tasks?completed=1&project=<id|none> — очистить выполненные задачи одного проекта
 * («none» — задачи без проекта)
 */
export async function DELETE(req: Request) {
  const params = new URL(req.url).searchParams;
  if (params.get("completed") !== "1") return badRequest("Укажите ?completed=1");
  const project = params.get("project");
  if (project !== "none" && !isId(project)) return badRequest("Укажите &project=<id или none>");
  try {
    return Response.json({ deleted: await deleteCompleted(project === "none" ? null : project) });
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

  const category = body?.category ?? DEFAULT_CATEGORY;
  if (typeof category !== "string" || !(CATEGORIES as readonly string[]).includes(category)) {
    return badRequest("Неизвестная категория");
  }
  const deadline = body?.deadline ?? null;
  if (deadline !== null && !isIsoDate(deadline)) return badRequest("Срок должен быть датой YYYY-MM-DD");
  const quadrant = body?.quadrant ?? "plan";
  if (!QUADRANT_IDS.includes(quadrant as Quadrant)) return badRequest("Неизвестный квадрант");

  const projectId = body?.projectId ?? null;
  if (projectId !== null && !isId(projectId)) return badRequest("Некорректный проект");

  const assignee = assigneeValue(body?.assignee);
  if (assignee === undefined) return badRequest("Ответственный: не больше 60 символов");

  const color = body?.color ?? null;
  if (color !== null && !isTaskColor(color)) return badRequest("Неизвестный цвет");

  const task: Task = {
    id: crypto.randomUUID(),
    projectId,
    assignee,
    color,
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
