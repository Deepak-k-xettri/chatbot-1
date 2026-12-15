import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { streamChatCompletion } from '../lib/chatApi';
import {
  buildHistoryPayload,
  createId,
  deriveConversationTitle,
  formatFriendlyError,
  loadGuestConversations,
  saveGuestConversations,
  sortConversationsByRecent,
} from '../lib/chatUtils';
import {
  dbClearConversationMessages,
  dbCreateConversation,
  dbDeleteConversation,
  dbFetchConversations,
  dbFetchMessages,
  dbInsertMessage,
  dbUpdateConversationTitle,
  supabase,
} from '../lib/supabase';
import type { ChatMessage, Conversation, UserProfile } from '../types/chat';

export function useChat(user: UserProfile) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messagesByConv, setMessagesByConv] = useState<Record<string, ChatMessage[]>>({});
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false);
  const [loadingMessages, setLoadingMessages] = useState<boolean>(false);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [streamingContent, setStreamingContent] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);

  // Sync guest conversations to localStorage whenever they change
  const persistGuestState = useCallback(
    (nextConvs: Conversation[], nextMessagesMap: Record<string, ChatMessage[]>) => {
      if (!user.isGuest) return;
      const serialized = nextConvs.map((conv) => ({
        ...conv,
        messages: nextMessagesMap[conv.id] ?? [],
      }));
      saveGuestConversations(serialized);
    },
    [user.isGuest]
  );

  // Load conversations when user switches between Guest and Authenticated
  useEffect(() => {
    let cancelled = false;
    setErrorMessage(null);
    setActiveConversationId(null);

    if (user.isGuest || !supabase) {
      const guestConvs = loadGuestConversations();
      const map: Record<string, ChatMessage[]> = {};
      const list: Conversation[] = guestConvs.map((c) => {
        map[c.id] = c.messages ?? [];
        return {
          id: c.id,
          title: c.title,
          created_at: c.created_at,
          updated_at: c.updated_at,
        };
      });
      setConversations(list);
      setMessagesByConv(map);
      setLoadingHistory(false);
      return;
    }

    setLoadingHistory(true);
    dbFetchConversations(user.id)
      .then((rows) => {
        if (cancelled) return;
        setConversations(rows);
        setMessagesByConv({});
      })
      .catch((err) => {
        if (cancelled) return;
        setErrorMessage(formatFriendlyError(err));
      })
      .finally(() => {
        if (!cancelled) setLoadingHistory(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user.id, user.isGuest]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId]
  );

  const activeMessages = useMemo(
    () => (activeConversationId ? messagesByConv[activeConversationId] ?? [] : []),
    [activeConversationId, messagesByConv]
  );

  const selectConversation = useCallback(
    async (conversationId: string) => {
      setErrorMessage(null);
      setActiveConversationId(conversationId);

      if (user.isGuest || !supabase) {
        return;
      }

      if (messagesByConv[conversationId]) {
        return;
      }

      setLoadingMessages(true);
      try {
        const msgs = await dbFetchMessages(conversationId);
        setMessagesByConv((prev) => ({ ...prev, [conversationId]: msgs }));
      } catch (err) {
        setErrorMessage(formatFriendlyError(err));
      } finally {
        setLoadingMessages(false);
      }
    },
    [messagesByConv, user.isGuest]
  );

  const startNewChat = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsGenerating(false);
    setStreamingContent('');
    setErrorMessage(null);
    setActiveConversationId(null);
  }, []);

  const stopGeneration = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  const runAssistantTurn = useCallback(
    async (convId: string, historyMessages: ChatMessage[]) => {
      setIsGenerating(true);
      setStreamingContent('');
      setErrorMessage(null);

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const reply = await streamChatCompletion({
          messages: buildHistoryPayload(historyMessages),
          signal: controller.signal,
          onDelta: (accumulated) => {
            setStreamingContent(accumulated);
          },
        });

        const nowIso = new Date().toISOString();
        let savedAssistant: ChatMessage;

        if (!user.isGuest && supabase) {
          savedAssistant = await dbInsertMessage(convId, user.id, 'assistant', reply);
        } else {
          savedAssistant = {
            id: createId(),
            conversation_id: convId,
            role: 'assistant',
            content: reply,
            created_at: nowIso,
          };
        }

        setMessagesByConv((prev) => {
          const nextList = [...(prev[convId] ?? []), savedAssistant];
          const nextMap = { ...prev, [convId]: nextList };
          setConversations((prevConvs) => {
            const updated = sortConversationsByRecent(
              prevConvs.map((c) => (c.id === convId ? { ...c, updated_at: nowIso } : c))
            );
            persistGuestState(updated, nextMap);
            return updated;
          });
          return nextMap;
        });
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          // If aborted mid-stream with partial content, keep partial response if non-empty
          return;
        }
        setErrorMessage(formatFriendlyError(err));
      } finally {
        abortControllerRef.current = null;
        setIsGenerating(false);
        setStreamingContent('');
      }
    },
    [persistGuestState, user.id, user.isGuest]
  );

  const sendMessage = useCallback(
    async (rawContent: string) => {
      const content = rawContent.trim();
      if (!content || isGenerating) return;

      setErrorMessage(null);
      const nowIso = new Date().toISOString();
      let targetConvId = activeConversationId;
      let nextConvs = conversations;
      let existingMessages: ChatMessage[] = targetConvId ? messagesByConv[targetConvId] ?? [] : [];

      try {
        if (!targetConvId) {
          const title = deriveConversationTitle(content);
          let created: Conversation;
          if (!user.isGuest && supabase) {
            created = await dbCreateConversation(user.id, title);
          } else {
            created = {
              id: createId(),
              title,
              created_at: nowIso,
              updated_at: nowIso,
            };
          }
          targetConvId = created.id;
          nextConvs = sortConversationsByRecent([created, ...conversations]);
          setConversations(nextConvs);
          setActiveConversationId(targetConvId);
          existingMessages = [];
        } else if (
          existingMessages.length === 0 &&
          activeConversation?.title === 'New Chat'
        ) {
          const updatedTitle = deriveConversationTitle(content);
          if (!user.isGuest && supabase) {
            await dbUpdateConversationTitle(targetConvId, updatedTitle);
          }
          nextConvs = conversations.map((c) =>
            c.id === targetConvId ? { ...c, title: updatedTitle, updated_at: nowIso } : c
          );
          setConversations(nextConvs);
        }

        let userMsg: ChatMessage;
        if (!user.isGuest && supabase) {
          userMsg = await dbInsertMessage(targetConvId, user.id, 'user', content);
        } else {
          userMsg = {
            id: createId(),
            conversation_id: targetConvId,
            role: 'user',
            content,
            created_at: nowIso,
          };
        }

        const updatedMessages = [...existingMessages, userMsg];
        const nextMap = { ...messagesByConv, [targetConvId]: updatedMessages };
        setMessagesByConv(nextMap);
        persistGuestState(nextConvs, nextMap);

        await runAssistantTurn(targetConvId, updatedMessages);
      } catch (err) {
        setErrorMessage(formatFriendlyError(err));
      }
    },
    [
      activeConversation?.title,
      activeConversationId,
      conversations,
      isGenerating,
      messagesByConv,
      persistGuestState,
      runAssistantTurn,
      user.id,
      user.isGuest,
    ]
  );

  const regenerateLastResponse = useCallback(async () => {
    if (!activeConversationId || isGenerating) return;
    const current = messagesByConv[activeConversationId] ?? [];
    if (current.length === 0) return;

    let lastUserIndex = -1;
    for (let i = current.length - 1; i >= 0; i--) {
      if (current[i].role === 'user') {
        lastUserIndex = i;
        break;
      }
    }
    if (lastUserIndex === -1) return;

    const baseMessages = current.slice(0, lastUserIndex + 1);
    const removedMessages = current.slice(lastUserIndex + 1);

    try {
      if (!user.isGuest && supabase && removedMessages.length > 0) {
        await supabase
          .from('messages')
          .delete()
          .in(
            'id',
            removedMessages.map((m) => m.id)
          );
      }

      const nextMap = { ...messagesByConv, [activeConversationId]: baseMessages };
      setMessagesByConv(nextMap);
      persistGuestState(conversations, nextMap);

      await runAssistantTurn(activeConversationId, baseMessages);
    } catch (err) {
      setErrorMessage(formatFriendlyError(err));
    }
  }, [
    activeConversationId,
    conversations,
    isGenerating,
    messagesByConv,
    persistGuestState,
    runAssistantTurn,
    user.isGuest,
  ]);

  const clearActiveConversation = useCallback(async () => {
    if (!activeConversationId) return;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsGenerating(false);
    setStreamingContent('');
    setErrorMessage(null);

    try {
      if (!user.isGuest && supabase) {
        await dbClearConversationMessages(activeConversationId);
        await dbUpdateConversationTitle(activeConversationId, 'New Chat');
      }

      const nextConvs = conversations.map((c) =>
        c.id === activeConversationId
          ? { ...c, title: 'New Chat', updated_at: new Date().toISOString() }
          : c
      );
      const nextMap = { ...messagesByConv, [activeConversationId]: [] };
      setConversations(nextConvs);
      setMessagesByConv(nextMap);
      persistGuestState(nextConvs, nextMap);
    } catch (err) {
      setErrorMessage(formatFriendlyError(err));
    }
  }, [activeConversationId, conversations, messagesByConv, persistGuestState, user.isGuest]);

  const deleteConversation = useCallback(
    async (conversationId: string) => {
      if (conversationId === activeConversationId && abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
        setIsGenerating(false);
        setStreamingContent('');
      }

      try {
        if (!user.isGuest && supabase) {
          await dbDeleteConversation(conversationId);
        }

        const nextConvs = conversations.filter((c) => c.id !== conversationId);
        const nextMap = { ...messagesByConv };
        delete nextMap[conversationId];

        setConversations(nextConvs);
        setMessagesByConv(nextMap);
        persistGuestState(nextConvs, nextMap);

        if (activeConversationId === conversationId) {
          setActiveConversationId(null);
        }
      } catch (err) {
        setErrorMessage(formatFriendlyError(err));
      }
    },
    [activeConversationId, conversations, messagesByConv, persistGuestState, user.isGuest]
  );

  return {
    conversations,
    activeConversation,
    activeConversationId,
    activeMessages,
    loadingHistory,
    loadingMessages,
    isGenerating,
    streamingContent,
    errorMessage,
    setErrorMessage,
    selectConversation,
    startNewChat,
    sendMessage,
    stopGeneration,
    regenerateLastResponse,
    clearActiveConversation,
    deleteConversation,
  };
}
