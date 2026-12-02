import { deleteProject, updateProject } from "@/lib/server/repo";
import { badRequest, errorResponse, isColor, isId, projectName, readJSON } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/** PATCH /api/projects/:id — { name?, color? } */
export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!isId(id)) return badRequest("Некорректный id");
  const body = await readJSON(req);
  if (!body) return badRequest("Нужен JSON");

  const fields: { name?: string; color?: string } = {};
  if ("name" in body) {
    const name = projectName(body.name);
    if (!name) return badRequest("Название проекта: от 1 до 40 символов");
    fields.name = name;
  }
  if ("color" in body) {
    if (!isColor(body.color)) return badRequest("Цвет должен быть вида #rrggbb");
    fields.color = body.color;
  }
  if (Object.keys(fields).length === 0) return badRequest("Нечего менять");

  try {
    await updateProject(id, fields);
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}

/** DELETE /api/projects/:id — задачи проекта переходят в «Без проекта» */
export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!isId(id)) return badRequest("Некорректный id");
  try {
    await deleteProject(id);
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
