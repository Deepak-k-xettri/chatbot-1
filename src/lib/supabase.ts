import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { normalizeSupabaseUrl } from './chatUtils';
import type { ChatMessage, Conversation, MessageRole } from '../types/chat';

const envSupabaseUrl = normalizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL || '');
const envSupabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || '';

function buildSupabaseClient(url: string, anonKey: string): SupabaseClient {
  return createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
}

export let isSupabaseConfigured = Boolean(envSupabaseUrl && envSupabaseAnonKey);

export let supabase: SupabaseClient | null = isSupabaseConfigured
  ? buildSupabaseClient(envSupabaseUrl, envSupabaseAnonKey)
  : null;

let pendingConfigPromise: Promise<SupabaseClient | null> | null = null;

export async function ensureSupabaseConfigured(): Promise<SupabaseClient | null> {
  if (supabase) {
    return supabase;
  }

  if (!pendingConfigPromise) {
    pendingConfigPromise = (async () => {
      try {
        const res = await fetch('/api/config', { cache: 'no-store' });
        if (!res.ok) return null;
        const data = (await res.json()) as {
          supabaseUrl?: string;
          supabaseAnonKey?: string;
          configured?: boolean;
        };
        const url = normalizeSupabaseUrl(data.supabaseUrl || '');
        const anonKey = data.supabaseAnonKey?.trim() || '';
        if (url && anonKey) {
          supabase = buildSupabaseClient(url, anonKey);
          isSupabaseConfigured = true;
          return supabase;
        }
      } catch {
        // Fallback to Guest mode if /api/config is unreachable
      }
      return null;
    })();
  }

  return pendingConfigPromise;
}

export async function dbFetchConversations(userId: string): Promise<Conversation[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('conversations')
    .select('id, title, created_at, updated_at')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as Conversation[];
}

export async function dbFetchMessages(conversationId: string): Promise<ChatMessage[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('messages')
    .select('id, conversation_id, role, content, created_at')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []) as ChatMessage[];
}

export async function dbCreateConversation(userId: string, title: string): Promise<Conversation> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase
    .from('conversations')
    .insert({ user_id: userId, title })
    .select('id, title, created_at, updated_at')
    .single();

  if (error) throw new Error(error.message);
  return data as Conversation;
}

export async function dbUpdateConversationTitle(conversationId: string, title: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('conversations')
    .update({ title })
    .eq('id', conversationId);

  if (error) throw new Error(error.message);
}

export async function dbInsertMessage(
  conversationId: string,
  userId: string,
  role: MessageRole,
  content: string
): Promise<ChatMessage> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase
    .from('messages')
    .insert({
      conversation_id: conversationId,
      user_id: userId,
      role,
      content,
    })
    .select('id, conversation_id, role, content, created_at')
    .single();

  if (error) throw new Error(error.message);
  return data as ChatMessage;
}

export async function dbDeleteConversation(conversationId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('conversations')
    .delete()
    .eq('id', conversationId);

  if (error) throw new Error(error.message);
}

export async function dbClearConversationMessages(conversationId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('messages')
    .delete()
    .eq('conversation_id', conversationId);

  if (error) throw new Error(error.message);
}
