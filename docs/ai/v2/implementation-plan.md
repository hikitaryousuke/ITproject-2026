# AI質問アプリ V2 実装手順書（`implementation-plan.md`）

本書は採用済みの `docs/ai/v2/requirements.md`（`REQ-V2-01`〜`REQ-V2-06`）および `docs/ai/v2/design.md`（`DES-V2-01`〜`DES-V2-05`）、ならびに現在のリポジトリ構成（`npm run dev` / `npm run build` / `npm start`）に基づき、順に実行・確認できる実装手順とテスト計画を定める。

---

## 1. 実装タスク一覧（TASK-V2-01 〜 TASK-V2-05）

### TASK-V2-01：V1の疎通確認と作業ブランチの作成
- **対応要件・設計**: `REQ-V2-06` ／ `DES-V2-05`
- **確認・変更対象**:
  - `.env`（Git管理外：`DATABASE_URL`, `GEMINI_API_KEY`）
  - `sql/todo/020_create_todo_tasks.sql`、`sql/ai/030_create_ai_questions.sql`
  - `index.ts`、`src/apps/ai/`（既存V1 API `/api/ai/questions`）
- **具体的な操作**:
  1. `.env` に Neon の `DATABASE_URL` と Google AI Studio の `GEMINI_API_KEY` を設定する。
  2. Neon SQL Editor（またはDBセットアップ実行）で `020`・`030` のテーブルが存在することを確認する。
  3. `npm run build` で型エラーがないことを確認し、`npm run dev` でローカルサーバーを起動する。
  4. `GET http://localhost:3000/api/db-check` で `200`（`database: "connected"`）を確認する。
  5. V1 の `POST http://localhost:3000/api/ai/questions` に架空の質問を1回送信し、実際の Gemini の回答取得・`HTTP 201`・`GET /api/ai/questions` での履歴取得を確認する。
  6. V1 土台をコミットした上で、作業ブランチ `git switch -c feature/ai-app-v2` を作成する。
- **期待する結果**:
  - `npm run build` が終了コード `0` で成功する。
  - V1 API で実 Gemini 回答を伴う `201` と DB 履歴保存が確認でき、`feature/ai-app-v2` ブランチに切り替わっている。
- **次へ進む条件**:
  - V1 の実 Gemini 疎通・`201`・履歴保存の結果を記録できたこと（模擬回答のみの状態では進まない）。

---

### TASK-V2-02：V2テーブル作成と会話作成・一覧・履歴取得APIの実装
- **対応要件・設計**: `REQ-V2-01`, `REQ-V2-02`, `REQ-V2-05`, `REQ-V2-06` ／ `DES-V2-02`, `DES-V2-03`, `DES-V2-05`
- **追加・変更ファイル**:
  - `sql/ai/040_create_ai_conversations.sql`（新規）
  - `sql/README.md`（実行記録の追記）
  - `src/apps/ai/v2/aiV2Model.ts`（新規）
  - `src/apps/ai/v2/aiV2Controller.ts`（新規：停止制御・会話一覧GET・会話作成POST・往復一覧GET）
  - `src/apps/ai/v2/aiV2Router.ts`（新規）
  - `index.ts`（`/api/ai/v2` ルーターのマウント追記）
- **具体的な操作**:
  1. `sql/ai/040_create_ai_conversations.sql` を作成し、Neon の授業用DBで実行して `ai_conversations` と `ai_conversation_turns` を作成する。
  2. `aiV2Model.ts`・`aiV2Controller.ts`・`aiV2Router.ts` を実装し、`index.ts` に `/api/ai/v2` を登録する。
  3. `npm run build` を実行して型検査を通過させる。
  4. `POST /api/ai/v2/conversations` で会話A・会話Bの2件（架空タイトル）を作成し、`GET /api/ai/v2/conversations` で一覧取得、各会話の `GET /api/ai/v2/conversations/:id/turns` で空配列 `items: []` が返ることを確認する。また不正ID（`400`）・未存在ID（`404`）を確認する。
- **期待する結果**:
  - 会話作成が `201` で成功し、一覧取得 `200` に会話A・Bの両方が含まれ、各会話の初期履歴が `200` かつ `items: []` となる。
- **次へ進む条件**:
  - 会話A・会話Bの両方の会話IDを記録し、空履歴・400・404の応答が確認できたこと。

---

### TASK-V2-03：文脈付き質問送信と1往復保存APIの実装
- **対応要件・設計**: `REQ-V2-03`, `REQ-V2-04`, `REQ-V2-05` ／ `DES-V2-02`, `DES-V2-03`, `DES-V2-04`
- **変更ファイル**:
  - `src/apps/ai/v2/aiV2Controller.ts`（`postConversationTurnHandler` の実装）
  - `src/apps/ai/v2/aiV2Router.ts`（`POST /conversations/:id/turns` の有効化）
- **具体的な操作**:
  1. `:id` と `{ prompt }`（前後空白除去後 1〜2,000 Unicodeコードポイント）および会話存在（未存在は `404`）を検証する処理を実装する。
  2. 同じ `conversation_id` の保存済み最新5往復を古い順で取得し、`user` → `model` ＋今回の `user` の `contents` 配列を組み立てて `generateContentWithHistory(contents)` に渡す処理を実装する。
  3. 空でない回答を受け取った後、`ai_conversation_turns` に1往復を保存してから `201` を返す（Gemini失敗・空回答時は未保存で `502`、DB保存失敗時は `503`）。
  4. 会話Aの1回目で架空の合言葉を送信し、2回目で合言葉を尋ねる質問を送信して `201` と文脈継続を確認する。またテスト用模擬ジェネレーター（`getLastSentContentsForTest`）を用いて、会話Aの2回目が `[user, model, user]`、会話Bの初回が `[user]` 1件のみであることを検証する。
- **期待する結果**:
  - 会話Aで文脈を踏まえた回答と `201`・DB保存が成功し、会話BにはAの履歴が一切混入しない。6往復目以降は直近5往復＋今回の質問のみが送信される。
- **次へ進む条件**:
  - 回答文だけでなく送信 `contents` の構造（Aの2回目＝`[user, model, user]`、Bの初回＝`[user]`）と失敗時非保存が確認できたこと。

---

### TASK-V2-04：V2 画面（会話一覧・切替・再取得・質問送信）の実装
- **対応要件・設計**: `REQ-V2-01`, `REQ-V2-02`, `REQ-V2-05` ／ `DES-V2-01`, `DES-V2-05`
- **追加・変更ファイル**:
  - `views/ai/v2/index.ejs`（新規）
  - `public/ai/v2/aiV2.js`（新規：`textContent` 描画、重複送信防止、失敗時の入力保持）
  - `index.ts`（`GET /ai/v2` および `GET /ai/v2/` の画面ルート追加）
- **具体的な操作**:
  1. `/ai/v2/` 画面テンプレートとフロントエンドJSを実装し、`npm run build` でビルド確認する。
  2. ブラウザで `/ai/v2/` を開き、会話作成、会話A → 会話B → 会話A の切り替え、追加質問送信、ブラウザ再読み込み後の会話一覧再取得と再開を確認する。
  3. エラー発生時（空入力やAPI停止時など）に入力欄のテキストが消えず保持され、再操作できる状態に戻ることを確認する。
- **期待する結果**:
  - A → B → A の切替で各会話の履歴だけが古い順（最大20往復）で表示され、リロード後も再開でき、失敗時も入力保持・操作復帰する。
- **次へ進む条件**:
  - 画面上での会話作成・切替・再読み込み再開・失敗時入力保持がすべて確認できたこと。

---

### TASK-V2-05：総合テストの実施・記録と提出準備
- **対応要件・設計**: `REQ-V2-01`〜`REQ-V2-06` ／ `DES-V2-01`〜`DES-V2-05`
- **追加・変更ファイル**:
  - `docs/ai/v2/test-results.md`（新規：実測結果の記録）
  - `sql/README.md`（SQL実行日・結果の更新）
- **具体的な操作**:
  1. 下表 `T-V2-01`〜`T-V2-08` の全項目（文脈継続、別会話混入防止、再読み込み再開、20往復表示／5往復送信上限、400/404異常系、AI失敗・DB保存失敗、V2停止時の503、V1・TOP・TODO回帰確認）を実行し、実測と判定を `docs/ai/v2/test-results.md` に記録する。
  2. `git status` と `git diff` で `.env` や接続文字列・APIキーが含まれていないことを確認する。
  3. コミットを作成し、PRまたはコミットURLにテスト結果を添えて提出できる状態にする。
- **期待する結果**:
  - 全テスト項目が期待結果と一致し、`npm run build`・`npm start` を含む回帰テストに問題がない。
- **完了条件**:
  - `docs/ai/v2/test-results.md` に全テストの実測・判定が記録され、秘密情報の混入がないことを確認できたこと。

---

## 2. テスト計画・記録欄（実行後に実測・判定を記録）

| テストID | 対象環境 | 操作 | 期待結果 | 実測 | 判定 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T-V2-01** | Local | 会話Aを作成し、1回目で架空の合言葉を送信後、2回目で合言葉を尋ねる質問を送信する（実Gemini＋模擬サービス確認） | 1回目・2回目とも `201` で保存され、2回目の送信 `contents` が `[user, model, user]` となり、合言葉を踏まえた回答が返る | （実行後に記録） | 未実施 |
| **T-V2-02** | Local | 新規会話Bを作成して選択し、初回質問を送信する（模擬サービス等で送信データも確認） | Bの初期履歴は `items: []` でAの履歴が表示されず、B初回送信の `contents` に今回の質問（`[user]` 1件）だけが含まれる | （実行後に記録） | 未実施 |
| **T-V2-03** | Local | 会話A・Bの切替（A→B→A）およびページ再読み込み後に一覧からAを選択する。また21往復以上ある場合の表示件数と6往復目送信時の文脈件数を確認する | 再読み込み後も一覧とAの履歴を再取得でき、画面表示は最新20往復（古い順）、Gemini送信は最新5往復＋今回質問（古い順）となる | （実行後に記録） | 未実施 |
| **T-V2-04** | Local | 不正な会話名（空・51文字）、不正な質問（空・2,001文字）、16KiB超本文、不正ID（`abc`, `0`）、存在しない会話ID（`999999`）を送信する | 不正入力・サイズ超過・不正IDは `400`、未存在IDは `404` が返り、いずれも Gemini は呼ばれない | （実行後に記録） | 未実施 |
| **T-V2-05** | Local | Gemini失敗・空回答、およびDB保存失敗を発生させて質問を送信する | いずれも `201` を返さず（`502`/`503`）、不完全な往復は保存されず、画面では入力文字列が保持されたまま再操作可能に戻り自動再送しない | （実行後に記録） | 未実施 |
| **T-V2-06** | Local | TOP（`/`）、DB確認（`/api/db-check`）、TODO（`/todo`, `/api/v1/todos`）、AI V1（`/ai`, `/api/ai/questions`）を操作する | 既存の画面・API・履歴がすべて従来通り正常動作する | （実行後に記録） | 未実施 |
| **T-V2-07** | Local（公開停止相当） | `AI_V2_ENABLED=false`（または `VERCEL=1` 相当）を設定して V2 の全APIエンドポイントを呼び出す | すべての V2 API が `503` を返し、Gemini呼び出しやDB更新が行われない（V1・TODO・TOPは影響なし） | （実行後に記録） | 未実施 |
| **T-V2-08** | Local | `npm run build` および `npm start` を実行し、秘密情報（`.env` 等）のGit混入有無を確認する | 型検査・ビルド・本番相当起動が成功し、`git status` に `.env` や秘密情報が含まれない | （実行後に記録） | 未実施 |
