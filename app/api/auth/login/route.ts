import { cookies } from "next/headers";
import { authConfig, checkCredentials, createSession, SESSION_COOKIE, SESSION_DAYS } from "@/lib/auth";
import { badRequest, readJSON } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/auth/login { login, password } → ставит куку сессии */
export async function POST(req: Request) {
  const cfg = authConfig();
  if (!cfg) {
    return Response.json({ error: "На сервере не заданы APP_LOGIN и APP_PASSWORD" }, { status: 500 });
  }
  const body = await readJSON(req);
  if (!body) return badRequest("Нужен JSON");

  if (!(await checkCredentials(cfg, body.login, body.password))) {
    await new Promise((r) => setTimeout(r, 800)); // замедляем подбор пароля
    return Response.json({ error: "Неверный логин или пароль" }, { status: 401 });
  }

  (await cookies()).set(SESSION_COOKIE, await createSession(cfg), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 3600,
  });
  return Response.json({ ok: true });
}
