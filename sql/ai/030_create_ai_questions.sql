CREATE TABLE IF NOT EXISTS ai_questions (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  prompt TEXT NOT NULL CHECK (
    char_length(prompt) BETWEEN 1 AND 2000
    AND char_length(btrim(prompt)) > 0
  ),
  response_text TEXT NOT NULL CHECK (
    char_length(btrim(response_text)) > 0
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
