export type MessageRole = 'user' | 'assistant';

export type ThemeMode = 'dark' | 'light';

export interface ChatMessage {
  id: string;
  conversation_id: string;
  role: MessageRole;
  content: string;
  created_at: string;
}

export interface Conversation {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  messages?: ChatMessage[];
}

export interface HistoryTurn {
  role: MessageRole;
  content: string;
}

export interface ChatRequestPayload {
  messages: HistoryTurn[];
  stream?: boolean;
}

export interface ApiErrorInfo {
  code: string;
  message: string;
  status: number;
  retryable: boolean;
}

export interface UserProfile {
  id: string;
  email: string | null;
  displayName: string;
  isGuest: boolean;
}

export interface SuggestionItem {
  id: string;
  title: string;
  description: string;
  prompt: string;
}
