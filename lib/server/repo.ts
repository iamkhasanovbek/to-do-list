import "server-only";

import type { Project, Quadrant, Subtask, Task } from "@/types/task";
import { getDb, type Stmt } from "./db";

/**
 * Все SQL-запросы приложения в одном файле.
 * Остальной код работает с обычными объектами Task и не знает про SQL.
 */

export class NotFoundError extends Error {
  constructor(what = "Задача") {
    super(`${what} не найдена`);
  }
}

// ---------- Превращение строк таблиц в объекты ----------
type Row = Record<string, unknown>;
const str = (v: unknown) => (v == null ? null : String(v));
const bool = (v: unknown) => Number(v) === 1;

function rowToTask(r: Row, subtasks: Subtask[]): Task {
  return {
    id: String(r.id),
    projectId: str(r.project_id),
    assignee: str(r.assignee),
    color: str(r.color),
    title: String(r.title),
    category: String(r.category),
    deadline: str(r.deadline),
    isUrgent: bool(r.is_urgent),
    isImportant: bool(r.is_important),
    quadrant: String(r.quadrant) as Quadrant,
    priorityReason: String(r.priority_reason ?? ""),
    completed: bool(r.completed),
    completedAt: str(r.completed_at),
    createdAt: String(r.created_at),
    position: Number(r.position),
    subtasks,
  };
}

function rowToSubtask(r: Row): Subtask {
  return {
    id: String(r.id),
    taskId: String(r.task_id),
    title: String(r.title),
    completed: bool(r.completed),
    position: Number(r.position),
  };
}

const TASK_COLS =
  "id, title, category, deadline, is_urgent, is_important, quadrant, priority_reason, completed, completed_at, created_at, position, project_id, assignee, color";

// ---------- Чтение ----------
export async function listTasks(): Promise<Task[]> {
  const db = await getDb();
  const [tasks, subs] = await db.batch(
    [
      { sql: `SELECT ${TASK_COLS} FROM tasks ORDER BY quadrant, position` },
      { sql: "SELECT * FROM subtasks ORDER BY task_id, position" },
    ],
    "read",
  );
  const byTask = new Map<string, Subtask[]>();
  for (const r of subs.rows) {
    const s = rowToSubtask(r);
    (byTask.get(s.taskId) ?? byTask.set(s.taskId, []).get(s.taskId)!).push(s);
  }
  return tasks.rows.map((r) => rowToTask(r, byTask.get(String(r.id)) ?? []));
}

export async function getTask(id: string): Promise<Task> {
  const db = await getDb();
  const [t, s] = await db.batch(
    [
      { sql: `SELECT ${TASK_COLS} FROM tasks WHERE id = ?`, args: [id] },
      { sql: "SELECT * FROM subtasks WHERE task_id = ? ORDER BY position", args: [id] },
    ],
    "read",
  );
  if (!t.rows[0]) throw new NotFoundError();
  return rowToTask(t.rows[0], s.rows.map(rowToSubtask));
}

// ---------- Создание (результат Gemini) ----------
/** Сохраняет задачи; каждая встаёт в конец своего квадранта. Возвращает сохранённые. */
export async function insertTasks(tasks: Task[]): Promise<Task[]> {
  if (tasks.length === 0) return [];
  const db = await getDb();

  const { rows } = await db.execute({
    sql: "SELECT quadrant, MAX(position) AS max FROM tasks GROUP BY quadrant",
  });
  const next: Record<string, number> = {};
  for (const r of rows) next[String(r.quadrant)] = Number(r.max) + 1;

  const saved = tasks.map((t) => ({ ...t, position: (next[t.quadrant] = (next[t.quadrant] ?? 0) + 1) - 1 }));

  await db.batch(
    saved.map<Stmt>((t) => ({
      sql: `INSERT INTO tasks (${TASK_COLS}) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      args: [
        t.id, t.title, t.category, t.deadline, t.isUrgent ? 1 : 0, t.isImportant ? 1 : 0, t.quadrant,
        t.priorityReason, t.completed ? 1 : 0, t.completedAt, t.createdAt, t.position, t.projectId, t.assignee, t.color,
      ],
    })),
    "write",
  );
  return saved;
}

// ---------- Изменение ----------
export async function setCompleted(id: string, completed: boolean, completedAt: string | null) {
  const db = await getDb();
  const r = await db.execute({
    sql: "UPDATE tasks SET completed = ?, completed_at = ? WHERE id = ?",
    args: [completed ? 1 : 0, completed ? completedAt : null, id],
  });
  if (r.rowsAffected === 0) throw new NotFoundError();
}

export interface TaskFields {
  title?: string;
  category?: string;
  deadline?: string | null;
  projectId?: string | null;
  assignee?: string | null;
  color?: string | null;
}

/** Правка названия, категории и срока (только переданные поля) */
export async function updateFields(id: string, f: TaskFields) {
  const sets: string[] = [];
  const args: (string | null)[] = [];
  if (f.title !== undefined) { sets.push("title = ?"); args.push(f.title); }
  if (f.category !== undefined) { sets.push("category = ?"); args.push(f.category); }
  if (f.deadline !== undefined) { sets.push("deadline = ?"); args.push(f.deadline); }
  if (f.projectId !== undefined) { sets.push("project_id = ?"); args.push(f.projectId); }
  if (f.assignee !== undefined) { sets.push("assignee = ?"); args.push(f.assignee); }
  if (f.color !== undefined) { sets.push("color = ?"); args.push(f.color); }
  if (sets.length === 0) return;
  const db = await getDb();
  const r = await db.execute({ sql: `UPDATE tasks SET ${sets.join(", ")} WHERE id = ?`, args: [...args, id] });
  if (r.rowsAffected === 0) throw new NotFoundError();
}

export interface Placement {
  id: string;
  quadrant: Quadrant;
  position: number;
  isUrgent: boolean;
  isImportant: boolean;
}

/** Новые места после перетаскивания — одной транзакцией */
export async function reorder(items: Placement[]) {
  if (items.length === 0) return;
  const db = await getDb();
  await db.batch(
    items.map((it) => ({
      sql: "UPDATE tasks SET quadrant = ?, position = ?, is_urgent = ?, is_important = ? WHERE id = ?",
      args: [it.quadrant, it.position, it.isUrgent ? 1 : 0, it.isImportant ? 1 : 0, it.id],
    })),
    "write",
  );
}

export async function deleteTask(id: string) {
  const db = await getDb();
  // Подзадачи удаляем явно: не полагаемся на то, что в базе включены внешние ключи
  const [, r] = await db.batch(
    [
      { sql: "DELETE FROM subtasks WHERE task_id = ?", args: [id] },
      { sql: "DELETE FROM tasks WHERE id = ?", args: [id] },
    ],
    "write",
  );
  if (r.rowsAffected === 0) throw new NotFoundError();
}

/**
 * Удалить выполненные задачи одного проекта (null — «Без проекта») вместе с подзадачами.
 * Возвращает их число.
 */
export async function deleteCompleted(projectId: string | null): Promise<number> {
  const db = await getDb();
  const scope = projectId === null ? "project_id IS NULL" : "project_id = ?";
  const args = projectId === null ? [] : [projectId];
  const [, r] = await db.batch(
    [
      { sql: `DELETE FROM subtasks WHERE task_id IN (SELECT id FROM tasks WHERE completed = 1 AND ${scope})`, args },
      { sql: `DELETE FROM tasks WHERE completed = 1 AND ${scope}`, args },
    ],
    "write",
  );
  return r.rowsAffected;
}

// ---------- Проекты ----------
function rowToProject(r: Row): Project {
  return { id: String(r.id), name: String(r.name), color: String(r.color), createdAt: String(r.created_at) };
}

export async function listProjects(): Promise<Project[]> {
  const db = await getDb();
  const { rows } = await db.execute({ sql: "SELECT id, name, color, created_at FROM projects ORDER BY created_at" });
  return rows.map(rowToProject);
}

export async function insertProject(p: Project): Promise<Project> {
  const db = await getDb();
  await db.execute({
    sql: "INSERT INTO projects (id, name, color, created_at) VALUES (?,?,?,?)",
    args: [p.id, p.name, p.color, p.createdAt],
  });
  return p;
}

export async function updateProject(id: string, f: { name?: string; color?: string }) {
  const sets: string[] = [];
  const args: string[] = [];
  if (f.name !== undefined) { sets.push("name = ?"); args.push(f.name); }
  if (f.color !== undefined) { sets.push("color = ?"); args.push(f.color); }
  if (sets.length === 0) return;
  const db = await getDb();
  const r = await db.execute({ sql: `UPDATE projects SET ${sets.join(", ")} WHERE id = ?`, args: [...args, id] });
  if (r.rowsAffected === 0) throw new NotFoundError("Проект");
}

/** Удалить проект; его задачи переходят в «Без проекта» */
export async function deleteProject(id: string) {
  const db = await getDb();
  const [, r] = await db.batch(
    [
      { sql: "UPDATE tasks SET project_id = NULL WHERE project_id = ?", args: [id] },
      { sql: "DELETE FROM projects WHERE id = ?", args: [id] },
    ],
    "write",
  );
  if (r.rowsAffected === 0) throw new NotFoundError("Проект");
}

// ---------- Подзадачи ----------
/** Заменить подзадачи задачи новым списком (после разбивки ИИ) */
export async function replaceSubtasks(taskId: string, subtasks: Subtask[]) {
  const db = await getDb();
  await db.batch(
    [
      { sql: "DELETE FROM subtasks WHERE task_id = ?", args: [taskId] },
      ...subtasks.map<Stmt>((s) => ({
        sql: "INSERT INTO subtasks (id, task_id, title, completed, position) VALUES (?,?,?,?,?)",
        args: [s.id, taskId, s.title, s.completed ? 1 : 0, s.position],
      })),
    ],
    "write",
  );
}

export async function setSubtaskCompleted(taskId: string, subId: string, completed: boolean) {
  const db = await getDb();
  const r = await db.execute({
    sql: "UPDATE subtasks SET completed = ? WHERE id = ? AND task_id = ?",
    args: [completed ? 1 : 0, subId, taskId],
  });
  if (r.rowsAffected === 0) throw new NotFoundError("Подзадача");
}
