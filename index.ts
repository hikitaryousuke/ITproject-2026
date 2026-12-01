import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { pool } from './db';
import { todoRouter } from './src/apps/todo/todoRouter';
import { aiApiRouter } from './src/apps/ai/aiRouter';
import { aiV2ApiRouter } from './src/apps/ai/v2/aiV2Router';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const ejs = require('ejs') as {
  renderFile: Parameters<ReturnType<typeof express>['engine']>[1];
};

export const app = express();
const port: number = Number(process.env.PORT) || 3000;

// Vercel Serverless ビルド時に EJS テンプレートを同梱対象として認識させる
const bundledViewFiles = [
  path.join(__dirname, 'views', 'index.ejs'),
  path.join(__dirname, 'views', 'todo', 'index.ejs'),
  path.join(__dirname, 'views', 'ai', 'index.ejs'),
  path.join(__dirname, 'views', 'ai', 'v2', 'index.ejs'),
];
void bundledViewFiles.map((file) => fs.existsSync(file));

const viewsDir = fs.existsSync(path.join(__dirname, 'views'))
  ? path.join(__dirname, 'views')
  : path.join(process.cwd(), 'views');

// ------------------------------
// Expressの基本設定
// ------------------------------
app.use(express.json({ limit: 16 * 1024 })); // JSON本文は16 KiB以内
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(process.cwd(), 'public')));
app.engine('ejs', ejs.renderFile);
app.set('view engine', 'ejs');
app.set('views', viewsDir);

// ------------------------------
// 画面ルーティング
// ------------------------------
app.get('/', (_req: Request, res: Response): void => {
  res.render('index');
});

app.get('/todo', (_req: Request, res: Response): void => {
  res.render('todo/index');
});

app.get('/ai', (_req: Request, res: Response): void => {
  res.render('ai/index');
});

app.get(['/ai/v2', '/ai/v2/'], (_req: Request, res: Response): void => {
  res.render('ai/v2/index');
});

// ------------------------------
// APIルーティング
// ------------------------------
app.get('/api/db-check', async (_req: Request, res: Response): Promise<void> => {
  try {
    const result = await pool.query<{ connection_test: number }>(
      'SELECT 1 AS connection_test'
    );
    res.json({
      status: 'ok',
      database: result.rows[0]?.connection_test === 1 ? 'connected' : 'error',
    });
  } catch (error) {
    console.error('DB接続確認に失敗しました', error);
    res.status(503).json({ status: 'error', database: 'unavailable' });
  }
});

app.use('/api/v1/todos', todoRouter);
app.use('/api/ai/v2', aiV2ApiRouter);
app.use('/api/ai', aiApiRouter);

// ------------------------------
// JSON解析・サイズ超過エラーハンドラ
// ------------------------------
app.use(
  (err: Error & { status?: number; type?: string }, _req: Request, res: Response, next: NextFunction): void => {
    if (err?.type === 'entity.too.large') {
      res.status(400).json({
        status: 'error',
        code: 'PAYLOAD_TOO_LARGE',
        message: 'JSON本文は16KiB以内で送信してください。',
        details: [],
      });
      return;
    }
    if (err instanceof SyntaxError || err?.type === 'entity.parse.failed') {
      res.status(400).json({
        status: 'error',
        code: 'BAD_REQUEST',
        message: 'JSONの形式が不正です。',
        details: [],
      });
      return;
    }
    next(err);
  }
);

// ------------------------------
// サーバー起動
// ------------------------------
if (require.main === module) {
  app.listen(port, (): void => {
    console.log(`Server started: http://localhost:${port}`);
  });
}

export default app;
