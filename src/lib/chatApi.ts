import { parseSseLine } from './chatUtils';
import type { HistoryTurn } from '../types/chat';

export interface StreamChatOptions {
  messages: HistoryTurn[];
  signal?: AbortSignal;
  onDelta: (accumulatedText: string) => void;
}

export async function streamChatCompletion({
  messages,
  signal,
  onDelta,
}: StreamChatOptions): Promise<string> {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, stream: true }),
    signal,
  });

  const contentType = response.headers.get('content-type') || '';

  if (!response.ok && !contentType.includes('text/event-stream')) {
    let errorMessage = `Request failed with status ${response.status}.`;
    try {
      const payload = (await response.json()) as { error?: { message?: string } };
      if (payload?.error?.message) {
        errorMessage = payload.error.message;
      }
    } catch {
      // keep fallback message
    }
    throw new Error(errorMessage);
  }

  if (contentType.includes('application/json')) {
    const data = (await response.json()) as { reply?: string; error?: { message?: string } };
    if (data.error?.message) {
      throw new Error(data.error.message);
    }
    const text = data.reply ?? '';
    onDelta(text);
    return text;
  }

  if (!response.body) {
    throw new Error('Streaming response body is unavailable.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let accumulated = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const event = parseSseLine(line);
      if (!event) continue;

      if (event.type === 'delta') {
        accumulated += event.text;
        onDelta(accumulated);
      } else if (event.type === 'error') {
        throw new Error(event.error?.message || 'Gemini failed to generate a response.');
      }
    }
  }

  if (buffer.trim()) {
    const trailing = parseSseLine(buffer);
    if (trailing?.type === 'delta') {
      accumulated += trailing.text;
      onDelta(accumulated);
    } else if (trailing?.type === 'error') {
      throw new Error(trailing.error?.message || 'Gemini failed to generate a response.');
    }
  }

  if (!accumulated.trim()) {
    throw new Error('No response was received from NOVA AI.');
  }

  return accumulated;
}
