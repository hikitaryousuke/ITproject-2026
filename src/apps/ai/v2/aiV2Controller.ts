import { NextFunction, Request, Response } from 'express';
import {
  AiServiceError,
  GeminiContent,
  generateContentWithHistory,
} from '../aiService';
import {
  createConversation,
  createConversationTurn,
  getConversationById,
  listConversations,
  listConversationTurns,
} from './aiV2Model';

const MAX_TITLE_CODE_POINTS = 50;
const MAX_PROMPT_CODE_POINTS = 2000;
const DISPLAY_TURN_LIMIT = 20;
const CONTEXT_TURN_LIMIT = 5;

export function isAiV2ApiDisabled(): boolean {
  if (
    process.env.AI_V2_ENABLED === 'false' ||
    process.env.AI_DEMO_DISABLED === 'true'
  ) {
    return true;
  }
  if (process.env.VERCEL === '1' && process.env.AI_V2_ENABLED !== 'true') {
    return true;
  }
  return false;
}

function sendV2Error(
  res: Response,
  status: number,
  code: string,
  message: string
): void {
  res.status(status).json({
    status: 'error',
    code,
    message,
    details: [],
  });
}

export function aiV2AvailabilityMiddleware(
  _req: Request,
  res: Response,
  next: NextFunction
): void {
  if (isAiV2ApiDisabled()) {
    sendV2Error(
      res,
      503,
      'SERVICE_UNAVAILABLE',
      '公開環境ではAI質問アプリV2のAPIを停止しています。'
    );
    return;
  }
  next();
}

function parsePositiveIntId(raw: string | undefined): number | null {
  if (!raw || !/^[1-9]\d*$/.test(raw)) {
    return null;
  }
  const id = Number(raw);
  if (!Number.isSafeInteger(id) || id < 1) {
    return null;
  }
  return id;
}

export async function getConversationsHandler(
  _req: Request,
  res: Response
): Promise<void> {
  try {
    const items = await listConversations();
    res.status(200).json({ items });
  } catch (error) {
    console.error('V2 会話一覧取得エラー:', error);
    sendV2Error(
      res,
      503,
      'DB_UNAVAILABLE',
      '会話一覧の取得に失敗しました。しばらく待ってから再度お試しください。'
    );
  }
}

export async function postConversationHandler(
  req: Request,
  res: Response
): Promise<void> {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    sendV2Error(res, 400, 'BAD_REQUEST', 'リクエスト本文が不正です。');
    return;
  }

  const rawTitle = (req.body as Record<string, unknown>).title;
  if (typeof rawTitle !== 'string') {
    sendV2Error(res, 400, 'BAD_REQUEST', '会話名（title）は文字列で指定してください。');
    return;
  }

  const trimmedTitle = rawTitle.trim();
  const codePointLength = [...trimmedTitle].length;
  if (codePointLength < 1 || codePointLength > MAX_TITLE_CODE_POINTS) {
    sendV2Error(
      res,
      400,
      'VALIDATION_ERROR',
      '会話名は前後の空白を除いて1〜50文字で入力してください。'
    );
    return;
  }

  try {
    const item = await createConversation(trimmedTitle);
    res.status(201).json({ item });
  } catch (error) {
    console.error('V2 会話作成エラー:', error);
    sendV2Error(
      res,
      503,
      'DB_UNAVAILABLE',
      '会話の作成に失敗しました。入力内容を確認して再度お試しください。'
    );
  }
}

export async function getConversationTurnsHandler(
  req: Request,
  res: Response
): Promise<void> {
  const conversationId = parsePositiveIntId(String(req.params.id ?? ''));
  if (conversationId === null) {
    sendV2Error(res, 400, 'BAD_REQUEST', '会話IDは1以上の整数で指定してください。');
    return;
  }

  try {
    const conversation = await getConversationById(conversationId);
    if (!conversation) {
      sendV2Error(res, 404, 'NOT_FOUND', '指定された会話が見つかりません。');
      return;
    }

    const items = await listConversationTurns(conversationId, DISPLAY_TURN_LIMIT);
    res.status(200).json({ items });
  } catch (error) {
    console.error('V2 会話履歴取得エラー:', error);
    sendV2Error(
      res,
      503,
      'DB_UNAVAILABLE',
      '会話履歴の取得に失敗しました。しばらく待ってから再度お試しください。'
    );
  }
}

export function buildGeminiContents(
  recentTurns: Array<{ prompt: string; responseText: string }>,
  currentPrompt: string
): GeminiContent[] {
  const contents: GeminiContent[] = [];
  for (const turn of recentTurns) {
    contents.push({
      role: 'user',
      parts: [{ text: turn.prompt }],
    });
    contents.push({
      role: 'model',
      parts: [{ text: turn.responseText }],
    });
  }
  contents.push({
    role: 'user',
    parts: [{ text: currentPrompt }],
  });
  return contents;
}

export async function postConversationTurnHandler(
  req: Request,
  res: Response
): Promise<void> {
  const conversationId = parsePositiveIntId(String(req.params.id ?? ''));
  if (conversationId === null) {
    sendV2Error(res, 400, 'BAD_REQUEST', '会話IDは1以上の整数で指定してください。');
    return;
  }

  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    sendV2Error(res, 400, 'BAD_REQUEST', 'リクエスト本文が不正です。');
    return;
  }

  const rawPrompt = (req.body as Record<string, unknown>).prompt;
  if (typeof rawPrompt !== 'string') {
    sendV2Error(res, 400, 'BAD_REQUEST', '質問（prompt）は文字列で指定してください。');
    return;
  }

  const trimmedPrompt = rawPrompt.trim();
  const codePointLength = [...trimmedPrompt].length;
  if (codePointLength < 1 || codePointLength > MAX_PROMPT_CODE_POINTS) {
    sendV2Error(
      res,
      400,
      'VALIDATION_ERROR',
      '質問は前後の空白を除いて1〜2,000文字で入力してください。'
    );
    return;
  }

  try {
    const conversation = await getConversationById(conversationId);
    if (!conversation) {
      sendV2Error(res, 404, 'NOT_FOUND', '指定された会話が見つかりません。');
      return;
    }

    const recentTurns = await listConversationTurns(
      conversationId,
      CONTEXT_TURN_LIMIT
    );
    const contents = buildGeminiContents(recentTurns, trimmedPrompt);
    const responseText = await generateContentWithHistory(contents);
    const saved = await createConversationTurn(
      conversationId,
      trimmedPrompt,
      responseText
    );
    res.status(201).json({ item: saved });
  } catch (error) {
    if (error instanceof AiServiceError) {
      sendV2Error(res, 502, error.code, error.message);
      return;
    }
    console.error('V2 往復保存・処理エラー:', error);
    sendV2Error(
      res,
      503,
      'DB_UNAVAILABLE',
      '回答の保存に失敗しました。入力内容は保持されているため、再度お試しください。'
    );
  }
}
