CREATE TABLE IF NOT EXISTS ai_conversations (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title TEXT NOT NULL CHECK (
    char_length(title) BETWEEN 1 AND 50
    AND char_length(btrim(title)) > 0
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_conversation_turns (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  conversation_id INTEGER NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
  prompt TEXT NOT NULL CHECK (
    char_length(prompt) BETWEEN 1 AND 2000
    AND char_length(btrim(prompt)) > 0
  ),
  response_text TEXT NOT NULL CHECK (
    char_length(btrim(response_text)) > 0
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_conversation_turns_conversation_id_id
  ON ai_conversation_turns (conversation_id, id DESC);
