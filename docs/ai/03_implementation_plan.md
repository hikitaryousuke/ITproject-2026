# AI質問アプリ V1 実装手順書

1. `.env` に `DATABASE_URL` と `GEMINI_API_KEY` を設定する。
2. Neon（またはDB初期化コマンド）で `sql/todo/020_create_todo_tasks.sql` および `sql/ai/030_create_ai_questions.sql` を実行する。
3. `npm run build` で型エラーがないことを確認する。
4. `npm run dev` で起動し、`/api/db-check` が `200`（`connected`）、`POST /api/ai/questions` が実Gemini回答とDB保存を伴う `201` を返すことを確認する。
