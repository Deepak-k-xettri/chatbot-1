import { GoogleGenAI } from '@google/genai';
import type { ApiErrorInfo, HistoryTurn } from '../types/chat.js';

const SYSTEM_INSTRUCTION =
  'You are NOVA AI, a clear, accurate, and thoughtful AI assistant. Format responses with clean Markdown when helpful, use fenced code blocks with language identifiers for code, and be concise yet thorough.';

const DEFAULT_MODEL = 'gemini-3.1-flash-lite';

export function buildInteractionInput(messages: HistoryTurn[]) {
  if (messages.length === 1 && messages[0].role === 'user') {
    return messages[0].content;
  }

  return messages.map((msg) => ({
    type: msg.role === 'user' ? ('user_input' as const) : ('model_output' as const),
    content: [{ type: 'text' as const, text: msg.content }],
  }));
}

export function validateChatMessages(body: unknown): { valid: true; messages: HistoryTurn[]; stream: boolean } | { valid: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { valid: false, error: 'Invalid request body.' };
  }

  const candidate = body as { messages?: unknown; stream?: unknown };
  if (!Array.isArray(candidate.messages) || candidate.messages.length === 0) {
    return { valid: false, error: 'At least one message is required.' };
  }

  const normalized: HistoryTurn[] = [];
  for (const item of candidate.messages) {
    if (!item || typeof item !== 'object') {
      return { valid: false, error: 'Each message must be an object.' };
    }
    const turn = item as { role?: unknown; content?: unknown };
    if (turn.role !== 'user' && turn.role !== 'assistant') {
      return { valid: false, error: 'Message role must be "user" or "assistant".' };
    }
    if (typeof turn.content !== 'string' || turn.content.trim().length === 0) {
      return { valid: false, error: 'Message content must be a non-empty string.' };
    }
    if (turn.content.length > 50000) {
      return { valid: false, error: 'Message content exceeds maximum length (50,000 characters).' };
    }
    normalized.push({ role: turn.role, content: turn.content });
  }

  if (normalized[normalized.length - 1].role !== 'user') {
    return { valid: false, error: 'The latest message must be from the user.' };
  }

  return {
    valid: true,
    messages: normalized.slice(-30),
    stream: candidate.stream !== false,
  };
}

export function mapGeminiError(error: unknown): ApiErrorInfo {
  const errObj = error as {
    status?: number;
    code?: number | string;
    message?: string;
    error?: { status?: string; code?: number; message?: string };
  };

  const rawMessage = errObj?.error?.message || errObj?.message || 'Unexpected error communicating with Gemini.';
  const lower = rawMessage.toLowerCase();
  const status = typeof errObj?.status === 'number'
    ? errObj.status
    : typeof errObj?.error?.code === 'number'
      ? errObj.error.code
      : 500;

  if (status === 429 || lower.includes('resource_exhausted') || lower.includes('quota') || lower.includes('rate limit')) {
    return {
      code: 'QUOTA_EXCEEDED',
      message: 'API quota or rate limit exceeded. Please wait a moment and try again, or verify your Gemini billing/quota settings.',
      status: 429,
      retryable: true,
    };
  }

  if (
    status === 401 ||
    status === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied')
  ) {
    return {
      code: 'INVALID_API_KEY',
      message: 'Gemini API authentication failed. Please check the server GEMINI_API_KEY configuration.',
      status: 403,
      retryable: false,
    };
  }

  if (status === 404 || lower.includes('not_found')) {
    return {
      code: 'MODEL_NOT_FOUND',
      message: 'The configured Gemini model could not be found. Please check the server model configuration.',
      status: 404,
      retryable: false,
    };
  }

  if (
    lower.includes('fetch failed') ||
    lower.includes('econnreset') ||
    lower.includes('etimedout') ||
    lower.includes('enotfound') ||
    lower.includes('network')
  ) {
    return {
      code: 'NETWORK_ERROR',
      message: 'Unable to reach Gemini API due to a network error. Please check your connection and try again.',
      status: 503,
      retryable: true,
    };
  }

  return {
    code: 'GEMINI_ERROR',
    message: rawMessage,
    status: status >= 400 && status < 600 ? status : 500,
    retryable: status >= 500,
  };
}

function getClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function generateGeminiReply(messages: HistoryTurn[]): Promise<string> {
  const ai = getClient();
  if (!ai) {
    throw Object.assign(new Error('GEMINI_API_KEY is not configured on the server.'), { status: 500, code: 'MISSING_API_KEY' });
  }

  const input = buildInteractionInput(messages);
  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: DEFAULT_MODEL,
        input,
        system_instruction: SYSTEM_INSTRUCTION,
        store: false,
      });

      const text = interaction.output_text?.trim();
      if (!text) {
        throw new Error('Gemini returned an empty response.');
      }
      return text;
    } catch (err) {
      lastError = err;
      const mapped = mapGeminiError(err);
      if (!mapped.retryable || attempt === 1) {
        throw err;
      }
      await sleep(500 * (attempt + 1));
    }
  }

  throw lastError;
}

export async function streamGeminiReply(
  messages: HistoryTurn[],
  onDelta: (chunk: string) => void
): Promise<string> {
  const ai = getClient();
  if (!ai) {
    throw Object.assign(new Error('GEMINI_API_KEY is not configured on the server.'), { status: 500, code: 'MISSING_API_KEY' });
  }

  const input = buildInteractionInput(messages);
  const stream = await ai.interactions.create({
    model: DEFAULT_MODEL,
    input,
    system_instruction: SYSTEM_INSTRUCTION,
    stream: true,
    store: false,
  });

  let fullText = '';
  for await (const event of stream) {
    if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
      fullText += event.delta.text;
      onDelta(event.delta.text);
    }
  }

  if (!fullText.trim()) {
    throw new Error('Gemini returned an empty response.');
  }

  return fullText;
}
