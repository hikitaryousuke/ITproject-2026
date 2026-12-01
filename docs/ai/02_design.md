# AI質問アプリ V1 設計書

## 1. ファイル構成
- `src/apps/ai/aiRouter.ts`: `/api/ai/questions` のGET・POST定義
- `src/apps/ai/aiController.ts`: 入力検証・HTTPステータス制御
- `src/apps/ai/aiService.ts`: `@google/genai` によるGemini呼び出し共通処理（`GEMINI_API_KEY` / `GEMINI_MODEL`）
- `src/apps/ai/aiModel.ts`: `ai_questions` テーブルへの保存・最新20件取得
- `views/ai/index.ejs`, `public/ai/ai.js`: V1画面（`textContent` 描画・失敗時入力保持）
- `sql/ai/030_create_ai_questions.sql`: `ai_questions` テーブル作成SQL

## 2. API仕様
| メソッド | URL | 入力 | 成功応答 | 失敗応答 |
| :--- | :--- | :--- | :--- | :--- |
| GET | `/api/ai/questions` | なし | `200 { items }` | `503` |
| POST | `/api/ai/questions` | `{ prompt }` | `201 { item }` | `400` / `502` / `503` |
