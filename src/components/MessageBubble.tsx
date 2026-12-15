import React, { useState } from 'react';
import { Check, Copy, RotateCcw } from 'lucide-react';
import type { ChatMessage } from '../types/chat';
import { MarkdownRenderer } from './MarkdownRenderer';
import { NovaMark } from './NovaMark';

interface MessageBubbleProps {
  message: ChatMessage;
  isLatestAssistant: boolean;
  isGenerating: boolean;
  onRegenerate: () => void;
}

export const MessageBubble: React.FC<MessageBubbleProps> = React.memo(
  ({ message, isLatestAssistant, isGenerating, onRegenerate }) => {
    const [copied, setCopied] = useState(false);

    const handleCopyResponse = async () => {
      try {
        await navigator.clipboard.writeText(message.content);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      } catch {
        // ignore clipboard unavailability
      }
    };

    if (message.role === 'user') {
      return (
        <article className="message-row message-row-user" aria-label="Your message">
          <div className="user-bubble">
            <p className="user-bubble-text">{message.content}</p>
          </div>
        </article>
      );
    }

    return (
      <article className="message-row message-row-assistant" aria-label="NOVA AI response">
        <div className="assistant-avatar" aria-hidden="true">
          <NovaMark size={15} />
        </div>

        <div className="assistant-body">
          <MarkdownRenderer content={message.content} />

          <div className="message-actions">
            <button
              type="button"
              className="message-action-btn"
              onClick={() => void handleCopyResponse()}
              aria-label="Copy response"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>

            {isLatestAssistant && (
              <button
                type="button"
                className="message-action-btn"
                onClick={onRegenerate}
                disabled={isGenerating}
                aria-label="Regenerate response"
              >
                <RotateCcw size={14} />
                <span>Regenerate</span>
              </button>
            )}
          </div>
        </div>
      </article>
    );
  }
);

MessageBubble.displayName = 'MessageBubble';
