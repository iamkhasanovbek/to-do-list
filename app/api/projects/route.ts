import type { Project } from "@/types/task";
import { insertProject, listProjects } from "@/lib/server/repo";
import { badRequest, errorResponse, isColor, projectName, readJSON } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/projects — список проектов */
export async function GET() {
  try {
    return Response.json({ projects: await listProjects() });
  } catch (e) {
    return errorResponse(e);
  }
}

/** POST /api/projects { name, color } → { project } */
export async function POST(req: Request) {
  const body = await readJSON(req);
  const name = projectName(body?.name);
  if (!name) return badRequest("Название проекта: от 1 до 40 символов");
  if (!isColor(body?.color)) return badRequest("Цвет должен быть вида #rrggbb");

  const project: Project = {
    id: crypto.randomUUID(),
    name,
    color: body.color,
    createdAt: new Date().toISOString(),
  };
  try {
    return Response.json({ project: await insertProject(project) }, { status: 201 });
  } catch (e) {
    return errorResponse(e);
  }
}
