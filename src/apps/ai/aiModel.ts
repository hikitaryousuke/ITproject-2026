import { pool } from '../../../db';

export interface AiQuestionItem {
  id: number;
  prompt: string;
  responseText: string;
  createdAt: string;
}

interface AiQuestionRow {
  id: number;
  prompt: string;
  response_text: string;
  created_at: Date | string;
}

function mapQuestionRow(row: AiQuestionRow): AiQuestionItem {
  return {
    id: row.id,
    prompt: row.prompt,
    responseText: row.response_text,
    createdAt:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
  };
}

export async function listAiQuestions(limit = 20): Promise<AiQuestionItem[]> {
  const result = await pool.query<AiQuestionRow>(
    `SELECT id, prompt, response_text, created_at
     FROM ai_questions
     ORDER BY id DESC
     LIMIT $1`,
    [limit]
  );
  return result.rows.reverse().map(mapQuestionRow);
}

export async function createAiQuestion(
  prompt: string,
  responseText: string
): Promise<AiQuestionItem> {
  const result = await pool.query<AiQuestionRow>(
    `INSERT INTO ai_questions (prompt, response_text)
     VALUES ($1, $2)
     RETURNING id, prompt, response_text, created_at`,
    [prompt, responseText]
  );
  return mapQuestionRow(result.rows[0]);
}
