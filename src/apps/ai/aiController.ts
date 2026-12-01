import { Request, Response } from 'express';
import { createAiQuestion, listAiQuestions } from './aiModel';
import { AiServiceError, generateSingleAnswer } from './aiService';

const MAX_PROMPT_CODE_POINTS = 2000;

export async function getAiQuestionsHandler(
  _req: Request,
  res: Response
): Promise<void> {
  try {
    const items = await listAiQuestions(20);
    res.status(200).json({ items });
  } catch (error) {
    console.error('V1 AI履歴取得エラー:', error);
    res.status(503).json({
      status: 'error',
      code: 'DB_UNAVAILABLE',
      message: '履歴の取得に失敗しました。データベース設定を確認してください。',
      details: [],
    });
  }
}

export async function postAiQuestionHandler(
  req: Request,
  res: Response
): Promise<void> {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    res.status(400).json({
      status: 'error',
      code: 'BAD_REQUEST',
      message: 'リクエスト本文が不正です。',
      details: [],
    });
    return;
  }

  const rawPrompt = (req.body as Record<string, unknown>).prompt;
  if (typeof rawPrompt !== 'string') {
    res.status(400).json({
      status: 'error',
      code: 'BAD_REQUEST',
      message: 'promptは文字列で指定してください。',
      details: [],
    });
    return;
  }

  const trimmedPrompt = rawPrompt.trim();
  const codePointLength = [...trimmedPrompt].length;
  if (codePointLength < 1 || codePointLength > MAX_PROMPT_CODE_POINTS) {
    res.status(400).json({
      status: 'error',
      code: 'VALIDATION_ERROR',
      message: '質問は前後の空白を除いて1〜2,000文字で入力してください。',
      details: [],
    });
    return;
  }

  try {
    const responseText = await generateSingleAnswer(trimmedPrompt);
    const saved = await createAiQuestion(trimmedPrompt, responseText);
    res.status(201).json({ item: saved });
  } catch (error) {
    if (error instanceof AiServiceError) {
      res.status(502).json({
        status: 'error',
        code: error.code,
        message: error.message,
        details: [],
      });
      return;
    }
    console.error('V1 AI質問保存エラー:', error);
    res.status(503).json({
      status: 'error',
      code: 'DB_UNAVAILABLE',
      message: '回答の保存に失敗しました。入力内容を確認して再度お試しください。',
      details: [],
    });
  }
}
