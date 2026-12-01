import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';

export interface GeminiContent {
  role: 'user' | 'model';
  parts: Array<{ text: string }>;
}

export interface AiGenerator {
  generateFromContents(contents: GeminiContent[]): Promise<string>;
}

export class AiServiceError extends Error {
  public readonly code: string;

  constructor(message: string, code = 'AI_UNAVAILABLE') {
    super(message);
    this.name = 'AiServiceError';
    this.code = code;
  }
}

const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
const FALLBACK_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-2.0-flash'];
const PER_MODEL_TIMEOUT_MS = 10000;

function isTransientOverloadError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const status = (error as { status?: number }).status;
  const name = String((error as { name?: string }).name ?? '');
  const msg = String((error as { message?: string }).message ?? '');
  return (
    status === 503 ||
    status === 504 ||
    status === 429 ||
    status === 404 ||
    name === 'AbortError' ||
    name === 'TimeoutError' ||
    msg.includes('"code":503') ||
    msg.includes('"code":504') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('DEADLINE_EXCEEDED') ||
    msg.includes('NOT_FOUND') ||
    msg.includes('timed out') ||
    msg.includes('aborted')
  );
}

class RealGeminiGenerator implements AiGenerator {
  async generateFromContents(contents: GeminiContent[]): Promise<string> {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      throw new AiServiceError(
        'GEMINI_API_KEYが設定されていません。',
        'AI_CONFIG_ERROR'
      );
    }

    const primaryModel = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
    const candidateModels = [
      primaryModel,
      ...FALLBACK_MODELS.filter((m) => m !== primaryModel),
    ];
    const ai = new GoogleGenAI({ apiKey });

    let response;
    let lastError: unknown;
    for (const model of candidateModels) {
      try {
        response = await ai.models.generateContent({
          model,
          contents,
          config: {
            httpOptions: { timeout: PER_MODEL_TIMEOUT_MS },
            abortSignal: AbortSignal.timeout(PER_MODEL_TIMEOUT_MS),
          },
        });
        lastError = null;
        break;
      } catch (error) {
        lastError = error;
        if (isTransientOverloadError(error) && model !== candidateModels[candidateModels.length - 1]) {
          console.warn(`モデル ${model} が応答不可のため代替モデルへ切り替えます...`);
          continue;
        }
        break;
      }
    }

    if (lastError || !response) {
      console.error('Gemini API呼び出し失敗:', lastError);
      throw new AiServiceError(
        'AIからの回答取得に失敗しました。しばらく待ってから再度お試しください。',
        'AI_UPSTREAM_ERROR'
      );
    }

    const text = typeof response.text === 'string' ? response.text.trim() : '';
    if (!text) {
      throw new AiServiceError(
        'AIから空の回答が返されました。再度お試しください。',
        'AI_EMPTY_RESPONSE'
      );
    }

    return text;
  }
}

let customGenerator: AiGenerator | null = null;
let lastSentContents: GeminiContent[] | null = null;

export function setAiGeneratorForTest(generator: AiGenerator | null): void {
  customGenerator = generator;
}

export function getLastSentContentsForTest(): GeminiContent[] | null {
  return lastSentContents ? JSON.parse(JSON.stringify(lastSentContents)) : null;
}

export async function generateContentWithHistory(
  contents: GeminiContent[]
): Promise<string> {
  lastSentContents = JSON.parse(JSON.stringify(contents));
  const generator = customGenerator ?? new RealGeminiGenerator();
  const reply = await generator.generateFromContents(contents);
  const trimmed = typeof reply === 'string' ? reply.trim() : '';
  if (!trimmed) {
    throw new AiServiceError(
      'AIから空の回答が返されました。再度お試しください。',
      'AI_EMPTY_RESPONSE'
    );
  }
  return trimmed;
}

export async function generateSingleAnswer(prompt: string): Promise<string> {
  return generateContentWithHistory([
    {
      role: 'user',
      parts: [{ text: prompt }],
    },
  ]);
}
