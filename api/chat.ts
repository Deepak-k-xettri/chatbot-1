import {
  generateGeminiReply,
  mapGeminiError,
  streamGeminiReply,
  validateChatMessages,
} from '../src/lib/geminiServer.js';

interface VercelRequest {
  method?: string;
  body?: unknown;
}

interface VercelResponse {
  status: (code: number) => VercelResponse;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
  write: (chunk: string) => boolean;
  end: () => void;
  flushHeaders?: () => void;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({
      error: {
        code: 'METHOD_NOT_ALLOWED',
        message: 'Only POST requests are allowed.',
        status: 405,
        retryable: false,
      },
    });
  }

  const parsed = validateChatMessages(req.body);
  if (!parsed.valid) {
    return res.status(400).json({
      error: {
        code: 'INVALID_REQUEST',
        message: parsed.error,
        status: 400,
        retryable: false,
      },
    });
  }

  if (!process.env.GEMINI_API_KEY?.trim() || process.env.GEMINI_API_KEY.trim() === 'MY_GEMINI_API_KEY') {
    return res.status(503).json({
      error: {
        code: 'MISSING_API_KEY',
        message: 'GEMINI_API_KEY is not configured on the server. Add it to your environment variables and restart.',
        status: 503,
        retryable: false,
      },
    });
  }

  if (!parsed.stream) {
    try {
      const reply = await generateGeminiReply(parsed.messages);
      return res.status(200).json({ reply });
    } catch (error) {
      const mapped = mapGeminiError(error);
      return res.status(mapped.status).json({ error: mapped });
    }
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  try {
    await streamGeminiReply(parsed.messages, (chunk) => {
      res.write(`data: ${JSON.stringify({ type: 'delta', text: chunk })}\n\n`);
    });
    res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
    res.end();
  } catch (error) {
    const mapped = mapGeminiError(error);
    res.write(`data: ${JSON.stringify({ type: 'error', error: mapped })}\n\n`);
    res.end();
  }
}
