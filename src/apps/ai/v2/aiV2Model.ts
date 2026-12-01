import { pool } from '../../../../db';

export interface AiConversation {
  id: number;
  title: string;
  createdAt: string;
}

export interface AiConversationTurn {
  id: number;
  conversationId: number;
  prompt: string;
  responseText: string;
  createdAt: string;
}

interface ConversationRow {
  id: number;
  title: string;
  created_at: Date | string;
}

interface TurnRow {
  id: number;
  conversation_id: number;
  prompt: string;
  response_text: string;
  created_at: Date | string;
}

function mapConversationRow(row: ConversationRow): AiConversation {
  return {
    id: row.id,
    title: row.title,
    createdAt:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
  };
}

function mapTurnRow(row: TurnRow): AiConversationTurn {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    prompt: row.prompt,
    responseText: row.response_text,
    createdAt:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
  };
}

let beforeSaveTurnHookForTest: (() => Promise<void> | void) | null = null;

export function setBeforeSaveTurnHookForTest(
  hook: (() => Promise<void> | void) | null
): void {
  beforeSaveTurnHookForTest = hook;
}

export async function listConversations(): Promise<AiConversation[]> {
  const result = await pool.query<ConversationRow>(
    `SELECT id, title, created_at
     FROM ai_conversations
     ORDER BY id DESC`
  );
  return result.rows.map(mapConversationRow);
}

export async function getConversationById(
  id: number
): Promise<AiConversation | null> {
  const result = await pool.query<ConversationRow>(
    `SELECT id, title, created_at
     FROM ai_conversations
     WHERE id = $1`,
    [id]
  );
  if (result.rows.length === 0) {
    return null;
  }
  return mapConversationRow(result.rows[0]);
}

export async function createConversation(
  title: string
): Promise<AiConversation> {
  const result = await pool.query<ConversationRow>(
    `INSERT INTO ai_conversations (title)
     VALUES ($1)
     RETURNING id, title, created_at`,
    [title]
  );
  return mapConversationRow(result.rows[0]);
}

export async function listConversationTurns(
  conversationId: number,
  limit: number
): Promise<AiConversationTurn[]> {
  const result = await pool.query<TurnRow>(
    `SELECT id, conversation_id, prompt, response_text, created_at
     FROM ai_conversation_turns
     WHERE conversation_id = $1
     ORDER BY id DESC
     LIMIT $2`,
    [conversationId, limit]
  );
  return result.rows.reverse().map(mapTurnRow);
}

export async function createConversationTurn(
  conversationId: number,
  prompt: string,
  responseText: string
): Promise<AiConversationTurn> {
  if (beforeSaveTurnHookForTest) {
    await beforeSaveTurnHookForTest();
  }
  const result = await pool.query<TurnRow>(
    `INSERT INTO ai_conversation_turns (conversation_id, prompt, response_text)
     VALUES ($1, $2, $3)
     RETURNING id, conversation_id, prompt, response_text, created_at`,
    [conversationId, prompt, responseText]
  );
  return mapTurnRow(result.rows[0]);
}
