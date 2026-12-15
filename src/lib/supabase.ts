import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { ChatMessage, Conversation, MessageRole } from '../types/chat';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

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
