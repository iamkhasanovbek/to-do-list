// Источник данных «сервер»: каждое действие — запрос к нашим route handlers,
// которые читают и пишут в Turso. Ключи базы и Gemini сюда не попадают.
import type { Project, Task } from "@/types/task";
import { todayISO } from "@/lib/dates";
import type { TasksApi } from "./types";

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      headers: init.body ? { "Content-Type": "application/json" } : undefined,
      cache: "no-store",
    });
  } catch {
    throw new Error("Нет связи с сервером");
  }
  const data = await res.json().catch(() => null);
  if (res.status === 401) {
    window.location.assign("/login"); // сессия кончилась — на страницу входа
    throw new Error("Нужно войти");
  }
  if (!res.ok) throw new Error(data?.error ?? `Ошибка сервера (${res.status})`);
  return data as T;
}

const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });
const enc = encodeURIComponent;

export const httpApi: TasksApi = {
  async list() {
    const { tasks } = await request<{ tasks: Task[] }>("/api/tasks");
    return tasks;
  },

  async parse(text, ctx) {
    const { tasks } = await request<{ tasks: Task[] }>("/api/ai/parse", json("POST", { text, ...ctx }));
    return tasks;
  },

  async create(input) {
    const { task } = await request<{ task: Task }>("/api/tasks", json("POST", input));
    return task;
  },

  async update(id, patch) {
    await request(`/api/tasks/${enc(id)}`, json("PATCH", patch));
  },

  async reorder(items) {
    await request("/api/tasks/reorder", json("PATCH", { items }));
  },

  async remove(id) {
    // keepalive — чтобы удаление дошло, даже если вкладку закрывают прямо сейчас
    await request(`/api/tasks/${enc(id)}`, { method: "DELETE", keepalive: true });
  },

  async clearCompleted(projectId) {
    await request(`/api/tasks?completed=1&project=${enc(projectId ?? "none")}`, { method: "DELETE" });
  },

  async listProjects() {
    const { projects } = await request<{ projects: Project[] }>("/api/projects");
    return projects;
  },

  async createProject(input) {
    const { project } = await request<{ project: Project }>("/api/projects", json("POST", input));
    return project;
  },

  async updateProject(id, patch) {
    await request(`/api/projects/${enc(id)}`, json("PATCH", patch));
  },

  async removeProject(id) {
    await request(`/api/projects/${enc(id)}`, { method: "DELETE" });
  },

  async split(id) {
    const { subtasks } = await request<{ subtasks: Task["subtasks"] }>(
      "/api/ai/subtasks",
      json("POST", { taskId: id, today: todayISO() }),
    );
    return subtasks;
  },

  async updateSubtask(taskId, subtaskId, completed) {
    await request(`/api/tasks/${enc(taskId)}/subtasks/${enc(subtaskId)}`, json("PATCH", { completed }));
  },
};
