import type { ChatMessage, Conversation, HistoryTurn, SuggestionItem } from '../types/chat';

export const GUEST_STORAGE_KEY = 'nova_ai_guest_conversations_v1';
export const THEME_STORAGE_KEY = 'nova_ai_theme_v1';

export const DEFAULT_SUGGESTIONS: SuggestionItem[] = [
  {
    id: 'explain',
    title: 'Explain a difficult concept',
    description: 'Break down quantum entanglement or zero-knowledge proofs clearly.',
    prompt: 'Explain how zero-knowledge proofs work using an intuitive everyday analogy, then briefly summarize the real cryptography behind them.',
  },
  {
    id: 'code',
    title: 'Write some code',
    description: 'Draft a clean TypeScript debounce hook or SQL query with edge cases.',
    prompt: 'Write a production-ready TypeScript React hook `useDebouncedValue` with proper cleanup, generics, and a brief usage example.',
  },
  {
    id: 'brainstorm',
    title: 'Help me brainstorm an idea',
    description: 'Explore product angles, naming, or technical architecture.',
    prompt: 'Help me brainstorm 5 practical developer productivity micro-tools that solve an everyday annoyance without requiring heavy infrastructure.',
  },
  {
    id: 'summarize',
    title: 'Summarize a topic',
    description: 'Distill complex subjects into structured takeaways and action points.',
    prompt: 'Summarize the key architectural differences between REST, GraphQL, and tRPC, including when to choose each one.',
  },
];

export function deriveConversationTitle(firstPrompt: string): string {
  const cleaned = firstPrompt.replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return 'New Chat';
  }
  const maxLength = 44;
  if (cleaned.length <= maxLength) {
    return cleaned;
  }
  const sliced = cleaned.slice(0, maxLength);
  const lastSpace = sliced.lastIndexOf(' ');
  const base = lastSpace > 18 ? sliced.slice(0, lastSpace) : sliced;
  return `${base.trim()}…`;
}

export function createId(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `id_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function buildHistoryPayload(messages: ChatMessage[]): HistoryTurn[] {
  return messages
    .filter((msg) => msg.content.trim().length > 0)
    .map((msg) => ({
      role: msg.role,
      content: msg.content,
    }));
}

export type ParsedSseEvent =
  | { type: 'delta'; text: string }
  | { type: 'done' }
  | { type: 'error'; error: { code?: string; message?: string; retryable?: boolean } };

export function parseSseLine(line: string): ParsedSseEvent | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith('data:')) {
    return null;
  }
  const jsonText = trimmed.slice(5).trim();
  if (!jsonText) {
    return null;
  }
  try {
    const parsed = JSON.parse(jsonText) as ParsedSseEvent;
    if (parsed && (parsed.type === 'delta' || parsed.type === 'done' || parsed.type === 'error')) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function sortConversationsByRecent(conversations: Conversation[]): Conversation[] {
  return [...conversations].sort(
    (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
  );
}

export function loadGuestConversations(
  storage: Pick<Storage, 'getItem'> | undefined = typeof window !== 'undefined' ? window.localStorage : undefined
): Conversation[] {
  if (!storage) {
    return [];
  }
  try {
    const raw = storage.getItem(GUEST_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return sortConversationsByRecent(
      parsed.filter(
        (item): item is Conversation =>
          Boolean(item && typeof item.id === 'string' && typeof item.title === 'string')
      )
    );
  } catch {
    return [];
  }
}

export function saveGuestConversations(
  conversations: Conversation[],
  storage: Pick<Storage, 'setItem'> | undefined = typeof window !== 'undefined' ? window.localStorage : undefined
): void {
  if (!storage) {
    return;
  }
  try {
    storage.setItem(GUEST_STORAGE_KEY, JSON.stringify(conversations));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function formatFriendlyError(error: unknown): string {
  if (error instanceof Error) {
    if (error.name === 'AbortError') {
      return 'Generation stopped.';
    }
    return error.message;
  }
  if (typeof error === 'string' && error.trim()) {
    return error;
  }
  return 'Something went wrong while contacting NOVA AI. Please try again.';
}

export function formatTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function normalizeSupabaseUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    return '';
  }
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    return parsed.origin;
  } catch {
    return '';
  }
}
