# AI質問アプリ V1 テスト結果

- **実施日時**: 2026-12-01 14:14 JST
- **対象DB**: Neon PostgreSQL (`neondb`)
- **使用モデル**: `gemini-3.5-flash-lite`（混雑時フォールバック対応済み）
- **`GET /api/db-check`**: `200 OK` `{ "status": "ok", "database": "connected" }`（合格）
- **`POST /api/ai/questions`**: `201 Created` 実Gemini回答 `"V1接続OK、正常に通信できています。"` 取得・DB保存成功（合格）
- **`GET /api/ai/questions`**: `200 OK` 保存済み履歴1件取得確認（合格）
