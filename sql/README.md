# SQL 実行管理メモ

Neon（`DATABASE_URL` と同じブランチ・DB `neondb`）に対して以下の順に実行します。
※ 接続文字列やパスワードはこのファイルに記載しません。

| 順序 | ファイル | 用途 | 実行対象ブランチ・DB | 実行日 | 結果 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `sql/000_check_connection.sql` | DB疎通確認 (`SELECT 1`) | Neon `main` / `neondb` | 2026-12-01 | 成功 (`connection_test = 1`) |
| 2 | `sql/todo/020_create_todo_tasks.sql` | TODOアプリ V1 テーブル (`todo_tasks`) | Neon `main` / `neondb` | 2026-12-01 | 成功 |
| 3 | `sql/ai/030_create_ai_questions.sql` | AI質問アプリ V1 履歴テーブル (`ai_questions`) | Neon `main` / `neondb` | 2026-12-01 | 成功 |
| 4 | `sql/ai/040_create_ai_conversations.sql` | AI質問アプリ V2 会話・往復テーブル (`ai_conversations`, `ai_conversation_turns`) | Neon `main` / `neondb` | 2026-12-01 | 成功 |
