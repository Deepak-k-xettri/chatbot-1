import React, { useEffect, useRef } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import type { ChatMessage } from '../types/chat';
import { MarkdownRenderer } from './MarkdownRenderer';
import { MessageBubble } from './MessageBubble';
import { NovaMark } from './NovaMark';

interface MessageListProps {
  messages: ChatMessage[];
  loadingMessages: boolean;
  isGenerating: boolean;
  streamingContent: string;
  errorMessage: string | null;
  onRegenerate: () => void;
  onDismissError: () => void;
}

export const MessageList: React.FC<MessageListProps> = ({
  messages,
  loadingMessages,
  isGenerating,
  streamingContent,
  errorMessage,
  onRegenerate,
  onDismissError,
}) => {
  const bottomAnchorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, streamingContent, isGenerating, errorMessage]);

  let lastAssistantIndex = -1;
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === 'assistant') {
      lastAssistantIndex = i;
      break;
    }
  }

  if (loadingMessages) {
    return (
      <div className="message-feed" aria-busy="true" aria-label="Loading conversation">
        <div className="message-feed-inner">
          <div className="feed-loading-skeleton">
            <div className="skeleton-bubble skeleton-bubble-user" />
            <div className="skeleton-bubble skeleton-bubble-ai" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="message-feed" role="log" aria-live="polite" aria-label="Chat messages">
      <div className="message-feed-inner">
        {messages.map((msg, idx) => (
          <MessageBubble
            key={msg.id}
            message={msg}
            isLatestAssistant={idx === lastAssistantIndex}
            isGenerating={isGenerating}
            onRegenerate={onRegenerate}
          />
        ))}

        {isGenerating && (
          <article className="message-row message-row-assistant" aria-label="NOVA AI is responding">
            <div className="assistant-avatar" aria-hidden="true">
              <NovaMark size={15} />
            </div>
            <div className="assistant-body">
              {streamingContent ? (
                <MarkdownRenderer content={streamingContent} />
              ) : (
                <div className="typing-indicator" aria-label="Generating response">
                  <span className="typing-dot" />
                  <span className="typing-dot" />
                  <span className="typing-dot" />
                </div>
              )}
            </div>
          </article>
        )}

        {errorMessage && (
          <div className="chat-error-banner" role="alert">
            <div className="chat-error-content">
              <AlertCircle size={16} className="chat-error-icon" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
            <div className="chat-error-actions">
              {messages.some((m) => m.role === 'user') && (
                <button
                  type="button"
                  className="chat-error-retry"
                  onClick={() => {
                    onDismissError();
                    onRegenerate();
                  }}
                >
                  <RefreshCw size={13} />
                  <span>Retry</span>
                </button>
              )}
              <button
                type="button"
                className="chat-error-dismiss"
                onClick={onDismissError}
                aria-label="Dismiss error"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        <div ref={bottomAnchorRef} className="feed-bottom-anchor" />
      </div>
    </div>
  );
};
