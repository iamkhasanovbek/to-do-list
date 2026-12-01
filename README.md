# AI Tasks — умный список задач

Brain Dump (текст или голос) → Gemini разбирает задачи → матрица Эйзенхауэра 2×2.
Next.js (App Router) · Turso · Gemini API · без авторизации.

## Запуск на своём компьютере

Нужен Node.js 20 или новее.

```bash
npm install
cp .env.example .env.local   # и заполнить, см. ниже
npm run dev
```

Откройте http://localhost:3000.

## Переменные окружения (`.env.local`)

| Переменная | Где взять |
|---|---|
| `GEMINI_API_KEY` | aistudio.google.com → Get API key |
| `GEMINI_MODEL` | необязательно; по умолчанию перебор `gemini-3.8-flash` → `3.6` → `3.5` |
| `TURSO_DATABASE_URL` | `turso db show <имя> --url` (вида `libsql://…turso.io`) |
| `TURSO_AUTH_TOKEN` | `turso db tokens create <имя>` |

Без интернета и Turso можно работать с локальным файлом: `TURSO_DATABASE_URL=file:local.db` (токен не нужен).

Таблицы создаются автоматически при первом запросе — миграции запускать не нужно.

Все ключи читаются только на сервере (route handlers). В браузер они не попадают:
серверные модули помечены `import "server-only"`, а переменных с префиксом `NEXT_PUBLIC_` нет.

## Выкладка на Vercel

1. Загрузите проект на GitHub (`.env.local` в репозиторий не попадёт — он в `.gitignore`).
2. На vercel.com → Add New → Project → выберите репозиторий.
3. В Settings → Environment Variables добавьте `GEMINI_API_KEY`, `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`.
4. Deploy. После изменения переменных нужен Redeploy.

## Устройство

```
app/api/tasks/…            CRUD задач и подзадач (Turso)
app/api/ai/parse           текст → Gemini → задачи → база
app/api/ai/subtasks        задача → Gemini → подзадачи → база
lib/server/gemini.ts       вызов Gemini: structured output, перебор моделей, таймаут
lib/server/ai-tasks.ts     промпты, JSON-схемы, проверка ответа ИИ
lib/server/repo.ts         все SQL-запросы
lib/api/http.ts            браузерная сторона: запросы к /api
hooks/useTasks.ts          состояние и оптимистичные обновления
hooks/useDragBoard.ts      перетаскивание (мышь, палец, перо)
hooks/useSpeechRecognition голосовой ввод, ru-RU
```

## Если что-то не работает

- **«Ключ Gemini не подошёл»** — проверьте `GEMINI_API_KEY`, перезапустите `npm run dev`.
- **«Модель … недоступна»** — укажите доступную модель в `GEMINI_MODEL`.
- **«Ошибка базы данных или сервера»** — подробности в терминале, где запущен `npm run dev` (строки `[api]`).
- **Нет кнопки микрофона** — Web Speech API есть только в Chrome, Edge и Safari; нужен https или localhost.
