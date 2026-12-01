# AI質問アプリ V1 要件定義書

- **目的**: 単発の質問をExpress経由でGemini APIへ送り、回答の表示とNeon PostgreSQLへの履歴保存を行う。
- **対象範囲**:
  - 画面: `GET /ai`
  - API: `GET /api/ai/questions`（最新20件取得）、`POST /api/ai/questions`（質問送信・回答保存・HTTP 201返却）
  - DBテーブル: `ai_questions` (`sql/ai/030_create_ai_questions.sql`)
- **入力・応答条件**:
  - 質問 (`prompt`) は前後空白を除き 1〜2,000 Unicodeコードポイント、JSON本文は 16 KiB 以内。
  - Geminiの空でない回答取得とDB保存の両方が完了した場合のみ `201` を返す。失敗時は入力を保持する。
