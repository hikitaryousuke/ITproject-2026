import 'dotenv/config';
import { Pool, QueryResult, QueryResultRow } from 'pg';

let activePool: Pool | null = null;
let activeConnectionString: string | undefined;

function normalizeDatabaseUrl(raw: string | undefined): string {
  if (!raw) return '';
  let trimmed = raw.trim();
  // psql 'postgresql://...' 形式でコピーされた場合も接続URLを抽出
  const psqlMatch = trimmed.match(/^psql\s+['"]?(postgres(?:ql)?:\/\/[^'"]+)['"]?$/i);
  if (psqlMatch) {
    trimmed = psqlMatch[1].trim();
  }
  // 前後の引用符を除去
  if (
    (trimmed.startsWith("'") && trimmed.endsWith("'")) ||
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
  ) {
    trimmed = trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function getPool(): Pool {
  const connectionString = normalizeDatabaseUrl(process.env.DATABASE_URL);
  if (!connectionString) {
    throw new Error('DATABASE_URLが設定されていません');
  }
  if (!/^postgres(ql)?:\/\//i.test(connectionString)) {
    throw new Error(
      'DATABASE_URLは postgresql:// で始まるNeonの接続文字列を設定してください（ブラウザのURLではありません）'
    );
  }
  if (!activePool || activeConnectionString !== connectionString) {
    if (activePool) {
      void activePool.end().catch(() => {});
    }
    activePool = new Pool({
      connectionString,
      max: 2,
    });
    activeConnectionString = connectionString;
  }
  return activePool;
}

export const pool = {
  async query<R extends QueryResultRow = QueryResultRow>(
    text: string,
    values?: unknown[]
  ): Promise<QueryResult<R>> {
    return getPool().query<R>(text, values);
  },
  async end(): Promise<void> {
    if (activePool) {
      await activePool.end();
      activePool = null;
      activeConnectionString = undefined;
    }
  },
};
