import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { authConfig, SESSION_COOKIE, verifySession } from "@/lib/auth";

/**
 * Закрывает всё приложение входом по общему логину и паролю.
 * Открыты только страница /login и /api/auth/login (и статические файлы Next).
 * Если APP_LOGIN / APP_PASSWORD не заданы — войти нельзя никому.
 */
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === "/login" || pathname === "/api/auth/login") return NextResponse.next();

  const cfg = authConfig();
  if (cfg && (await verifySession(cfg, req.cookies.get(SESSION_COOKIE)?.value))) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Нужно войти" }, { status: 401 });
  }
  return NextResponse.redirect(new URL("/login", req.url));
}

export const config = {
  // Всё, кроме служебных файлов Next и иконки сайта
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
