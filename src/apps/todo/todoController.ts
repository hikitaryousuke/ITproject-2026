import { Request, Response } from 'express';
import {
  createTodo,
  deleteTodo,
  listTodos,
  updateTodoCompleted,
} from './todoModel';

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

function sendTodoError(
  res: Response,
  status: number,
  code: string,
  message: string,
  details: string[] = []
): void {
  res.status(status).json({
    status: 'error',
    code,
    message,
    details,
  });
}

export async function getTodosHandler(_req: Request, res: Response): Promise<void> {
  try {
    const items = await listTodos();
    res.status(200).json({ status: 'success', data: items });
  } catch (error) {
    console.error('TODO一覧取得エラー:', error);
    sendTodoError(res, 503, 'DB_UNAVAILABLE', 'データベースを利用できません。');
  }
}

export async function postTodoHandler(req: Request, res: Response): Promise<void> {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    sendTodoError(res, 400, 'BAD_REQUEST', 'リクエスト本文が不正です。');
    return;
  }

  const rawTitle = (req.body as Record<string, unknown>).title;
  if (typeof rawTitle !== 'string') {
    sendTodoError(res, 400, 'BAD_REQUEST', 'titleは文字列で指定してください。');
    return;
  }

  const trimmedTitle = rawTitle.trim();
  const codePointLength = [...trimmedTitle].length;
  if (codePointLength < 1 || codePointLength > 100) {
    sendTodoError(
      res,
      422,
      'VALIDATION_ERROR',
      'titleは前後の空白を除いて1〜100文字で入力してください。'
    );
    return;
  }

  try {
    const created = await createTodo(trimmedTitle);
    res.status(201).json({ status: 'success', data: created });
  } catch (error) {
    console.error('TODO登録エラー:', error);
    sendTodoError(res, 503, 'DB_UNAVAILABLE', 'データベースを利用できません。');
  }
}

export async function patchTodoHandler(req: Request, res: Response): Promise<void> {
  const id = parsePositiveIntId(String(req.params.id ?? ''));
  if (id === null) {
    sendTodoError(res, 400, 'BAD_REQUEST', 'IDは1以上の整数で指定してください。');
    return;
  }

  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    sendTodoError(res, 400, 'BAD_REQUEST', 'リクエスト本文が不正です。');
    return;
  }

  const isCompleted = (req.body as Record<string, unknown>).isCompleted;
  if (typeof isCompleted !== 'boolean') {
    sendTodoError(res, 400, 'BAD_REQUEST', 'isCompletedは真偽値で指定してください。');
    return;
  }

  try {
    const updated = await updateTodoCompleted(id, isCompleted);
    if (!updated) {
      sendTodoError(res, 404, 'NOT_FOUND', '指定されたTODOが見つかりません。');
      return;
    }
    res.status(200).json({ status: 'success', data: updated });
  } catch (error) {
    console.error('TODO更新エラー:', error);
    sendTodoError(res, 503, 'DB_UNAVAILABLE', 'データベースを利用できません。');
  }
}

export async function deleteTodoHandler(req: Request, res: Response): Promise<void> {
  const id = parsePositiveIntId(String(req.params.id ?? ''));
  if (id === null) {
    sendTodoError(res, 400, 'BAD_REQUEST', 'IDは1以上の整数で指定してください。');
    return;
  }

  try {
    const deleted = await deleteTodo(id);
    if (!deleted) {
      sendTodoError(res, 404, 'NOT_FOUND', '指定されたTODOが見つかりません。');
      return;
    }
    res.status(204).end();
  } catch (error) {
    console.error('TODO削除エラー:', error);
    sendTodoError(res, 503, 'DB_UNAVAILABLE', 'データベースを利用できません。');
  }
}
