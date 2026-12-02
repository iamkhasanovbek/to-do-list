"use client";

import { useState } from "react";

/** Вход по общему логину и паролю */
export default function LoginPage() {
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ login, password }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ?? `Ошибка сервера (${res.status})`);
      window.location.assign("/"); // полная загрузка: сервер увидит новую куку
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось войти");
      setBusy(false);
    }
  }

  return (
    <main className="shell login-shell">
      <form className="glass add-task login-card" onSubmit={submit}>
        <div className="brand">
          <div className="brand-mark" />
          <div>
            <div className="eyebrow">Менеджер задач</div>
            <h1 className="brand-title">
              <b>AI</b> Tasks
            </h1>
          </div>
        </div>
        <input className="input input-line" value={login} autoComplete="username" autoFocus disabled={busy}
          onChange={(e) => setLogin(e.target.value)} placeholder="Логин" aria-label="Логин" />
        <input className="input input-line" type="password" value={password} autoComplete="current-password"
          disabled={busy} onChange={(e) => setPassword(e.target.value)} placeholder="Пароль" aria-label="Пароль" />
        <button className="btn btn-primary" type="submit" disabled={busy || !login || !password}>
          {busy ? "Входим…" : "Войти"}
        </button>
        {error && <div className="field-error">{error}</div>}
      </form>
    </main>
  );
}
