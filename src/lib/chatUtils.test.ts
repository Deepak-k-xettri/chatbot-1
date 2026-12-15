import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildHistoryPayload,
  deriveConversationTitle,
  loadGuestConversations,
  normalizeSupabaseUrl,
  parseSseLine,
  saveGuestConversations,
  sortConversationsByRecent,
} from './chatUtils';
import type { ChatMessage, Conversation } from '../types/chat';

test('deriveConversationTitle normalizes whitespace and truncates cleanly at word boundary', () => {
  assert.equal(deriveConversationTitle('   '), 'New Chat');
  assert.equal(deriveConversationTitle('Hello   world'), 'Hello world');
  const longPrompt =
    'Explain how distributed consensus algorithms like Raft guarantee safety during network partitions';
  const title = deriveConversationTitle(longPrompt);
  assert.ok(title.length <= 45);
  assert.ok(title.endsWith('…'));
  assert.ok(!title.includes('  '));
});

test('buildHistoryPayload strips empty messages and preserves turn order', () => {
  const messages: ChatMessage[] = [
    { id: '1', conversation_id: 'c1', role: 'user', content: 'Hi', created_at: '2026-01-01T00:00:00Z' },
    { id: '2', conversation_id: 'c1', role: 'assistant', content: '   ', created_at: '2026-01-01T00:00:01Z' },
    { id: '3', conversation_id: 'c1', role: 'assistant', content: 'Hello!', created_at: '2026-01-01T00:00:02Z' },
  ];
  assert.deepEqual(buildHistoryPayload(messages), [
    { role: 'user', content: 'Hi' },
    { role: 'assistant', content: 'Hello!' },
  ]);
});

test('parseSseLine parses delta, done, and error events safely', () => {
  assert.deepEqual(parseSseLine('data: {"type":"delta","text":"Hello"}'), {
    type: 'delta',
    text: 'Hello',
  });
  assert.deepEqual(parseSseLine('data: {"type":"done"}'), { type: 'done' });
  assert.deepEqual(
    parseSseLine('data: {"type":"error","error":{"code":"QUOTA_EXCEEDED","message":"Limit"}}'),
    { type: 'error', error: { code: 'QUOTA_EXCEEDED', message: 'Limit' } }
  );
  assert.equal(parseSseLine(': heartbeat'), null);
  assert.equal(parseSseLine('data: {invalid json'), null);
});

test('guest storage roundtrip and sorting by updated_at', () => {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, val: string) => {
      store.set(key, val);
    },
  };

  const convOlder: Conversation = {
    id: 'a',
    title: 'Older chat',
    created_at: '2026-01-01T10:00:00Z',
    updated_at: '2026-01-01T10:00:00Z',
    messages: [],
  };
  const convNewer: Conversation = {
    id: 'b',
    title: 'Newer chat',
    created_at: '2026-01-01T09:00:00Z',
    updated_at: '2026-01-02T12:00:00Z',
    messages: [],
  };

  saveGuestConversations([convOlder, convNewer], mockStorage);
  const loaded = loadGuestConversations(mockStorage);
  assert.equal(loaded.length, 2);
  assert.equal(loaded[0].id, 'b');
  assert.equal(loaded[1].id, 'a');

  const sorted = sortConversationsByRecent([convOlder, convNewer]);
  assert.equal(sorted[0].id, 'b');
});

test('normalizeSupabaseUrl extracts clean origin from duplicated or path-suffixed URLs', () => {
  assert.equal(
    normalizeSupabaseUrl('https://czixseylyjevcsivcxwc.supabase.co/rest/v1/https://czixseylyjevcsivcxwc.supabase.co'),
    'https://czixseylyjevcsivcxwc.supabase.co'
  );
  assert.equal(
    normalizeSupabaseUrl('  czixseylyjevcsivcxwc.supabase.co/auth/v1  '),
    'https://czixseylyjevcsivcxwc.supabase.co'
  );
  assert.equal(normalizeSupabaseUrl(''), '');
});
