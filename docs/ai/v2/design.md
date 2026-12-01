# AI質問アプリ V2 設計書（`design.md`）

本書は採用済みの `docs/ai/v2/requirements.md`（`REQ-V2-01`〜`REQ-V2-06`）および現在のリポジトリ構成（`index.ts`、`db.ts`、`src/apps/ai/`、`src/apps/todo/`）に基づき、AI質問アプリ V2 の設計を定義する。

---

## 1. 設計項目一覧（DES ID と REQ ID の対応）

| 設計ID | 対応REQ ID | 設計対象 | 要約 |
| :--- | :--- | :--- | :--- |
| **DES-V2-01** | REQ-V2-01, REQ-V2-02, REQ-V2-05 | 画面・フロントエンド設計 | `/ai/v2/` に会話一覧・新規作成欄・履歴表示（最新20往復・古い順）・質問送信欄を配置。再読み込み時の再取得、通信中の重複操作防止、失敗時の入力保持、`textContent` 描画を行う。 |
| **DES-V2-02** | REQ-V2-01, REQ-V2-02, REQ-V2-05 | REST API 仕様・入力検証 | `/api/ai/v2/conversations`（GET/POST）と `/api/ai/v2/conversations/:id/turns`（GET/POST）を提供。Unicodeコードポイント長・16KiB上限・ID形式・会話存在確認を行い、不正時400・未存在時404を返しGeminiを呼ばない。 |
| **DES-V2-03** | REQ-V2-02, REQ-V2-03, REQ-V2-04, REQ-V2-05 | DBスキーマ・取得順序設計 | V2専用テーブル `ai_conversations` と `ai_conversation_turns`（外部キー `conversation_id`）を定義。パラメーター化SQLで対象会話のみを `id DESC` で20件/5件取得し、古い順（`id ASC`）に整列する。 |
| **DES-V2-04** | REQ-V2-03, REQ-V2-04, REQ-V2-05 | AI文脈組み立て・保存・失敗時制御 | 保存済み最新5往復を `user`/`model` 交互に展開し末尾に今回の `user` を追加して Gemini を呼び出す。空でない回答取得と1往復DB保存の両方が成功した場合のみ `201` を返す。 |
| **DES-V2-05** | REQ-V2-06 | ファイル配置・既存共用・公開停止制御 | V1・TODO・TOPを無変更で維持し、`db.ts` と `src/apps/ai/aiService.ts` を共用。V2全APIにデモ停止制御ミドルウェアを適用し、停止時は `503` を返す。 |

---

## 2. 画面設計（DES-V2-01 / 対応: REQ-V2-01, REQ-V2-02, REQ-V2-05）

- **画面URL**: `GET /ai/v2/`（`/ai/v2` でも同一画面を表示）
- **画面構成要素**（`views/ai/v2/index.ejs` + `public/ai/v2/aiV2.js`）:
  1. **ナビゲーションバー**: TOP（`/`）、TODO（`/todo`）、AI V1（`/ai`）へのリンク
  2. **新規会話作成フォーム**: 会話名入力欄（1〜50文字）＋「会話を作成」ボタン
  3. **会話一覧サイドパネル**: 保存済み会話の一覧（選択中の会話を強調表示、クリックで切替）
  4. **対話履歴エリア**:
     - 会話未選択時：「左の一覧から会話を選択するか、新しい会話を作成してください」と案内
     - 会話選択済み・0往復時：「まだやり取りがありません。最初の質問を送信してください」と表示
     - 履歴あり時：取得した最新20往復を古い順（上から下へ時系列順）で「質問（User）→ 回答（AI）」のペアとして表示
  5. **質問送信フォーム**: 質問テキストエリア（1〜2,000文字）＋文字数目安・状態表示＋「送信」ボタン
  6. **エラーメッセージ表示欄**: APIエラー・通信失敗時の案内表示
- **フロントエンド動作規約**:
  - **再読み込み後の再開**: 初回読込時に `GET /api/ai/v2/conversations` を呼び出して一覧を描画する。選択していた会話IDを `sessionStorage`（または一覧クリック操作）で保持・選択可能とし、選択時に必ずサーバーの `GET /api/ai/v2/conversations/:id/turns` から最新20往復を再取得する。
  - **二重送信抑止と失敗時復帰**: 会話作成中・質問送信中はボタンを `disabled` にし、自動再送は一切行わない。失敗時は質問入力欄の文字列を消去せずそのまま残し、`finally` でボタンの `disabled` を解除して再操作可能に戻す。
  - **XSS防止**: 会話名・質問文・AI回答文・エラー文のDOM挿入にはすべて `element.textContent` を使用し、`innerHTML` にユーザー文字列やAI出力を渡さない。

---

## 3. API設計（DES-V2-02 / 対応: REQ-V2-01, REQ-V2-02, REQ-V2-05）

### 3.1 エンドポイント一覧

| メソッド | URL | リクエスト本文 | 正常応答 | 主なエラー応答 |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/ai/v2/conversations` | なし | `200 OK`<br>`{ "items": [ { "id": 12, "title": "...", "createdAt": "..." } ] }`<br>（0件時は `"items": []`） | `503`（V2停止中 / DB利用不可） |
| `POST` | `/api/ai/v2/conversations` | `{ "title": "旅行の相談" }` | `201 Created`<br>`{ "item": { "id": 12, "title": "旅行の相談", "createdAt": "..." } }` | `400`（JSON不正・16KiB超・`title` 型不正・前後空白除去後 0文字または51コードポイント以上）<br>`503`（V2停止中 / DB利用不可） |
| `GET` | `/api/ai/v2/conversations/:id/turns` | なし | `200 OK`<br>`{ "items": [ { "id": 1, "conversationId": 12, "prompt": "...", "responseText": "...", "createdAt": "..." } ] }`<br>（最新20往復を古い順。0件時は `"items": []`） | `400`（`:id` が1以上の整数でない）<br>`404`（会話IDが存在しない）<br>`503`（V2停止中 / DB利用不可） |
| `POST` | `/api/ai/v2/conversations/:id/turns` | `{ "prompt": "さっきの合言葉は何ですか？" }` | `201 Created`<br>`{ "item": { "id": 2, "conversationId": 12, "prompt": "...", "responseText": "...", "createdAt": "..." } }` | `400`（`:id` 不正・JSON不正・16KiB超・`prompt` 型不正・前後空白除去後 0文字または2,001コードポイント以上）<br>`404`（会話IDが存在しない）<br>`502`（Gemini呼び出し失敗・空回答）<br>`503`（V2停止中 / DB保存失敗） |

### 3.2 入力検証ルール
1. **JSON本文サイズ**: `index.ts` の `express.json({ limit: 16 * 1024 })` により **16 KiB（16,384 bytes）** を超えるリクエスト本文、および構文不正なJSONはコントローラー到達前に `400` JSONで拒否する。
2. **会話ID（`:id`）**: 正規表現 `/^[1-9]\d*$/` かつ安全な正整数（`Number.isSafeInteger`）のみ許可。`0`、負数、小数、英字などは `400` を返し、DBやGeminiを呼ばない。
3. **Unicodeコードポイント数計測**: JavaScriptの UTF-16 `.length`（サロゲートペアで2になる）ではなく、`[...trimmed].length` により **Unicodeコードポイント単位**で計測する（PostgreSQL の `char_length()` と一致させる）。
   - `title`: `trimmed = rawTitle.trim()` に対し `1 <= [...trimmed].length <= 50`
   - `prompt`: `trimmed = rawPrompt.trim()` に対し `1 <= [...trimmed].length <= 2000`
4. **エラー応答フォーマット**:
   ```json
   {
     "status": "error",
     "code": "BAD_REQUEST | VALIDATION_ERROR | NOT_FOUND | AI_UPSTREAM_ERROR | DB_UNAVAILABLE | SERVICE_UNAVAILABLE",
     "message": "利用者向けの固定案内メッセージ",
     "details": []
   }
   ```
   ※ SQL文・スタックトレース・接続文字列・APIキーは一切レスポンスに含めない。

---

## 4. DB設計（DES-V2-03 / 対応: REQ-V2-02〜05）

V1の `ai_questions` や TODOの `todo_tasks` には一切変更を加えず、`sql/ai/040_create_ai_conversations.sql` で以下の2テーブルを新設する。

### 4.1 テーブル定義

#### ① `ai_conversations`（会話親テーブル）
| 列名 | 型・制約 | 説明 |
| :--- | :--- | :--- |
| `id` | `INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY` | 会話ID（自動採番・主キー） |
| `title` | `TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 50 AND char_length(btrim(title)) > 0)` | 会話名（前後空白除去済み1〜50コードポイント） |
| `created_at` | `TIMESTAMPTZ NOT NULL DEFAULT NOW()` | 作成日時 |

#### ② `ai_conversation_turns`（会話往復テーブル）
| 列名 | 型・制約 | 説明 |
| :--- | :--- | :--- |
| `id` | `INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY` | 往復ID（DB自動採番・主キー） |
| `conversation_id` | `INTEGER NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE` | 親会話ID（外部キー） |
| `prompt` | `TEXT NOT NULL CHECK (char_length(prompt) BETWEEN 1 AND 2000 AND char_length(btrim(prompt)) > 0)` | ユーザーの質問文 |
| `response_text` | `TEXT NOT NULL CHECK (char_length(btrim(response_text)) > 0)` | Geminiの回答文（空文字不可） |
| `created_at` | `TIMESTAMPTZ NOT NULL DEFAULT NOW()` | 保存日時 |

- **インデックス**: `CREATE INDEX IF NOT EXISTS idx_ai_conversation_turns_conversation_id_id ON ai_conversation_turns (conversation_id, id DESC);`

### 4.2 クエリと並び順の規則
- **会話一覧取得**: `SELECT id, title, created_at FROM ai_conversations ORDER BY id DESC`（新しい会話を先頭に表示）
- **会話存在確認**: `SELECT id, title, created_at FROM ai_conversations WHERE id = $1`
- **往復取得（画面表示20件 / Gemini文脈5件）**:
  - 必ずパラメーター化クエリ（`$1 = conversationId`, `$2 = limit`）で対象の `conversation_id` のみに絞り込む。
  - SQLで `WHERE conversation_id = $1 ORDER BY id DESC LIMIT $2` により最新の `N` 件（画面表示 `N = 20`、Gemini送信文脈 `N = 5`）を取得した後、古い順（`id` 昇順）に並べ直して返却する。

---

## 5. AI文脈組み立て・保存・失敗時設計（DES-V2-04 / 対応: REQ-V2-03〜05）

### 5.1 `POST /api/ai/v2/conversations/:id/turns` の処理シーケンス

1. **公開停止チェック**: V2停止条件に該当する場合は即座に `503` を返す。
2. **入力検証**: `:id`（正整数）と `{ prompt }`（1〜2,000 Unicodeコードポイント）を検証。不正なら `400` を返し終了（Gemini未呼び出し）。
3. **会話の存在確認**: `ai_conversations` を `id = $1` で検索。存在しなければ `404` を返し終了（Gemini未呼び出し）。
4. **同じ会話の履歴取得**: `ai_conversation_turns` から `conversation_id = $1` の保存済み最新 **5往復** を取得し、古い順に並べる。
5. **`contents` の組み立て**:
   - 過去の各往復を `{ role: 'user', parts: [{ text: turn.prompt }] }` → `{ role: 'model', parts: [{ text: turn.responseText }] }` の順に展開し、最後に今回の質問 `{ role: 'user', parts: [{ text: trimmedPrompt }] }` を追加する。
   - 履歴0件（新規会話の初回）の場合は `[{ role: 'user', parts: [{ text: trimmedPrompt }] }]` の1要素のみとなる。
   - 履歴1往復がある場合の例:
     ```json
     [
       { "role": "user", "parts": [{ "text": "合言葉は『しろくま47』です。" }] },
       { "role": "model", "parts": [{ "text": "合言葉は『しろくま47』ですね。" }] },
       { "role": "user", "parts": [{ "text": "さっきの合言葉は何ですか？" }] }
     ]
     ```
6. **Gemini API呼び出し**: `src/apps/ai/aiService.ts` の `generateContentWithHistory(contents)` を呼び出す。通信失敗または回答テキストが空（空白のみ含む）の場合は `AiServiceError` を送出し、DB保存を行わず `502` を返す。
7. **1往復の保存**: `ai_conversation_turns` に `(conversation_id, prompt, response_text)` を1行として `INSERT ... RETURNING` する。DBエラー時は `201` を返さず `503` を返す。
8. **成功応答**: 保存された行を `{ item: { id, conversationId, prompt, responseText, createdAt } }` として **`HTTP 201`** で返す。

---

## 6. ファイル構成・既存資産共用・公開停止制御（DES-V2-05 / 対応: REQ-V2-06）

### 6.1 ファイルの役割分担（リポジトリ確認済み）

| ファイルパス | 区分 | 役割 |
| :--- | :--- | :--- |
| `db.ts` | 既存共用 | Neon PostgreSQL `pool` 接続管理（変更なし） |
| `src/apps/ai/aiService.ts` | 既存共用 | `@google/genai` 呼び出し（`generateContentWithHistory`）およびテスト用モック差し替え・送信 `contents` 検証関数（変更なし） |
| `index.ts` | 既存追記 | 既存の `/`・`/todo`・`/ai`・`/api/db-check`・`/api/v1/todos`・`/api/ai` を維持したまま、`/ai/v2` 画面ルートと `/api/ai/v2` ルーターを追加 |
| `sql/ai/040_create_ai_conversations.sql` | 新規作成 | `ai_conversations`・`ai_conversation_turns` テーブルとインデックスの定義 |
| `src/apps/ai/v2/aiV2Model.ts` | 新規作成 | 会話作成・会話一覧取得・会話単体取得・往復保存・最新N往復（20件/5件）取得 |
| `src/apps/ai/v2/aiV2Controller.ts` | 新規作成 | V2停止制御、ID/本文バリデーション、文脈組み立て、Gemini呼び出し、エラー変換 |
| `src/apps/ai/v2/aiV2Router.ts` | 新規作成 | `/conversations` および `/conversations/:id/turns` のルーティング定義 |
| `views/ai/v2/index.ejs` | 新規作成 | V2 対話画面テンプレート |
| `public/ai/v2/aiV2.js` | 新規作成 | V2 ブラウザ側API通信クラス・画面状態管理（`textContent` 描画・入力保持） |

### 6.2 公開環境における V2 API 停止制御
- 判定条件 `isAiV2ApiDisabled()`:
  1. `process.env.AI_V2_ENABLED === 'false'` または `process.env.AI_DEMO_DISABLED === 'true'` の場合は **停止（`true`）**
  2. Vercel 公開環境（`process.env.VERCEL === '1'`）では、`process.env.AI_V2_ENABLED === 'true'` が明示されない限り既定で **停止（`true`）**
  3. ローカル環境では既定で **有効（`false`）**
- `/api/ai/v2` ルーターの先頭ミドルウェアで判定し、停止時はすべてのメソッド・パスに対して `HTTP 503`（`code: "SERVICE_UNAVAILABLE"`）を返す。これにより公開環境での意図しないAPI利用・課金を防ぎつつ、ローカルでも `AI_V2_ENABLED=false` で503動作を確実に検証できる。
