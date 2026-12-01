import { setSubtaskCompleted } from "@/lib/server/repo";
import { badRequest, errorResponse, isId, readJSON } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string; subId: string }> };

/** PATCH /api/tasks/:id/subtasks/:subId  { completed: boolean } */
export async function PATCH(req: Request, { params }: Ctx) {
  const { id, subId } = await params;
  if (!isId(id) || !isId(subId)) return badRequest("Некорректный id");
  const body = await readJSON(req);
  if (typeof body?.completed !== "boolean") return badRequest("Нужно поле completed: true/false");
  try {
    await setSubtaskCompleted(id, subId, body.completed);
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
