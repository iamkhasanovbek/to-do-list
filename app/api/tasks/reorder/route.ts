import type { Quadrant } from "@/types/task";
import { reorder, type Placement } from "@/lib/server/repo";
import { badRequest, errorResponse, isId, readJSON } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const QUADRANTS: Quadrant[] = ["do", "plan", "delegate", "delete"];

/**
 * PATCH /api/tasks/reorder
 * { items: [{ id, quadrant, position, isUrgent, isImportant }] } — новые места после drag-and-drop
 */
export async function PATCH(req: Request) {
  const body = await readJSON(req);
  const raw = body?.items;
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 500) return badRequest("Нужен список items");

  const items: Placement[] = [];
  for (const it of raw as Record<string, unknown>[]) {
    if (
      !isId(it?.id) ||
      !QUADRANTS.includes(it.quadrant as Quadrant) ||
      !Number.isInteger(it.position) ||
      (it.position as number) < 0 ||
      typeof it.isUrgent !== "boolean" ||
      typeof it.isImportant !== "boolean"
    ) {
      return badRequest("Некорректный элемент в items");
    }
    items.push(it as unknown as Placement);
  }

  try {
    await reorder(items);
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
