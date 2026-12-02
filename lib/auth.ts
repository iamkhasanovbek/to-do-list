// Общий вход: один логин и пароль на всех, без регистрации.
// Сессия — подписанная кука (HMAC-SHA256). Работает и в proxy.ts, и в маршрутах, поэтому только Web Crypto.

export const SESSION_COOKIE = "session";
export const SESSION_DAYS = 30;

const enc = new TextEncoder();

export interface AuthConfig {
  login: string;
  password: string;
  secret: string;
}

/** Данные для входа из переменных окружения; null, если не заданы (тогда вход закрыт для всех) */
export function authConfig(): AuthConfig | null {
  const login = process.env.APP_LOGIN?.trim();
  const password = process.env.APP_PASSWORD;
  if (!login || !password) return null;
  // Смена пароля или AUTH_SECRET сразу «выкидывает» все старые сессии
  return { login, password, secret: `${process.env.AUTH_SECRET ?? ""}|${login}|${password}` };
}

async function sign(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(message)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Сравнение без утечки по времени */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Проверка логина и пароля (сравниваем подписи, чтобы длина не выдавала подсказку) */
export async function checkCredentials(cfg: AuthConfig, login: unknown, password: unknown): Promise<boolean> {
  if (typeof login !== "string" || typeof password !== "string") return false;
  const [a, b, c, d] = await Promise.all([
    sign("cmp", login), sign("cmp", cfg.login), sign("cmp", password), sign("cmp", cfg.password),
  ]);
  return safeEqual(a, b) && safeEqual(c, d);
}

export async function createSession(cfg: AuthConfig): Promise<string> {
  const exp = String(Date.now() + SESSION_DAYS * 24 * 3600 * 1000);
  return `${exp}.${await sign(cfg.secret, exp)}`;
}

export async function verifySession(cfg: AuthConfig, token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const [exp, sig] = token.split(".");
  if (!exp || !sig || !/^\d+$/.test(exp) || Number(exp) < Date.now()) return false;
  return safeEqual(sig, await sign(cfg.secret, exp));
}
