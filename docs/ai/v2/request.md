# AI質問アプリ V2 変更要望書・現状調査（`request.md`）

## 1. 変更要望一覧

既存の Express / TypeScript / Neon / Gemini API プロジェクト（V1）に対し、以下の3つの要望を満たす「AIに質問するアプリ V2」を追加する。

- **WISH-V2-01**: 前のやり取りを踏まえ、同じ会話で追加質問したい。
- **WISH-V2-02**: 話題ごとに新しい会話を作成し、一覧から切り替えたい。
- **WISH-V2-03**: 再読み込み後も、保存した会話を選んで再開したい。

---

## 2. 現状調査（確認済み事項と未確認事項の区別）

### 2.1 現在の起動方法と構成（リポジトリで実地確認済み）
- **実行スクリプト**（`package.json` で確認）:
  - 開発起動: `npm run dev`（`tsx watch ./index.ts`、ポート既定 `3000`）
  - 型検査・ビルド: `npm run build`（`tsc` → `dist/` 出力）
  - 本番相当起動: `npm start`（`node ./dist/index.js`）
- **共通基盤**:
  - `index.ts`: Expressアプリ本体（`express.json({ limit: 16 * 1024 })` 設定済み、EJS・`public/` 静的配信・JSON構文/サイズ超過400エラーハンドラ実装済み）
  - `db.ts`: `dotenv/config` と `pg`（`Pool`, `max: 2`）による Neon PostgreSQL 接続処理
- **既存アプリ構成**:
  - TOP・疎通確認: `GET /`（`views/index.ejs`）、`GET /api/db-check`
  - TODOアプリ V1: `GET /todo`（`views/todo/index.ejs`, `public/todo/todo.js`）、`/api/v1/todos`（`src/apps/todo/{todoRouter,todoController,todoModel}.ts`, `sql/todo/020_create_todo_tasks.sql`）
  - AI質問アプリ V1: `GET /ai`（`views/ai/index.ejs`, `public/ai/ai.js`）、`/api/ai/questions`（`src/apps/ai/{aiRouter,aiController,aiModel,aiService}.ts`, `sql/ai/030_create_ai_questions.sql`）

### 2.2 AI機能（V2）の追加先（確認済み構成に基づく配置）
- サーバールーティング・制御・DB処理: `src/apps/ai/v2/`（`aiV2Router.ts`, `aiV2Controller.ts`, `aiV2Model.ts`）
- Gemini API呼び出し: 既存の `src/apps/ai/aiService.ts`（`generateContentWithHistory`）を共用
- 画面テンプレート・フロントJS: `views/ai/v2/index.ejs`、`public/ai/v2/aiV2.js`
- テーブル定義SQL: `sql/ai/040_create_ai_conversations.sql`
- 設計・検証ドキュメント: `docs/ai/v2/`

### 2.3 壊してはいけない既存機能（確認済み）
- `GET /`（TOPポータル画面）および `GET /api/db-check`（Neon接続確認API）
- TODOアプリ V1 の画面（`/todo`）、REST API（`/api/v1/todos` の GET/POST/PATCH/DELETE）、テーブル（`todo_tasks`）
- AI質問アプリ V1 の画面（`/ai`）、API（`GET /api/ai/questions`, `POST /api/ai/questions`）、履歴テーブル（`ai_questions`）

### 2.4 資料内の配置案と異なる点・統一ルール
- 授業資料の構成図では `docs/ai/v2/01_requirements.md` 等の番号付き表記、各工程のプロンプト本文では `docs/ai/v2/requirements.md` / `design.md` / `implementation-plan.md` / `test-results.md` の表記がある。本プロジェクトではプロンプト指定のファイル名（番号なし）に統一する。
- V1のAI画面は `views/ai/index.ejs`・`public/ai/ai.js` にあるため、V2の画面・静的ファイルは衝突しないよう `views/ai/v2/index.ejs`・`public/ai/v2/aiV2.js` に分離して配置する。

### 2.5 不足情報と確認方法（実装・疎通前に確認する事項）
- **`.env` の実認証情報（未設定・要確認）**:
  - `DATABASE_URL`（Neon接続文字列）と `GEMINI_API_KEY`（Google AI Studio APIキー）はセキュリティ上Git管理外であり、現在 `.env` は空欄テンプレートである。
  - **確認方法**: `.env` に値を設定後、Neonで `020`・`030` SQLを実行し、`GET /api/db-check` が `200`（`connected`）、V1の `POST /api/ai/questions` が実Geminiの回答と `201` を返すことで確認する。
