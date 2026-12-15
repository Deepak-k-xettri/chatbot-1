import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, Square } from 'lucide-react';

interface ChatInputProps {
  isGenerating: boolean;
  onSend: (content: string) => void;
  onStop: () => void;
}

export const ChatInput: React.FC<ChatInputProps> = ({
  isGenerating,
  onSend,
  onStop,
}) => {
  const [value, setValue] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [value]);

  const handleSubmit = () => {
    const trimmed = value.trim();
    if (!trimmed || isGenerating) return;
    onSend(trimmed);
    setValue('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="composer-dock">
      <div className="composer-container">
        <form
          className="composer-box"
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit();
          }}
        >
          <label htmlFor="chat-composer-input" className="sr-only">
            Message NOVA AI
          </label>
          <textarea
            id="chat-composer-input"
            ref={textareaRef}
            className="composer-textarea"
            rows={1}
            placeholder="Message NOVA AI..."
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isGenerating}
          />

          {isGenerating ? (
            <button
              type="button"
              className="composer-stop-btn"
              onClick={onStop}
              aria-label="Stop generating"
              title="Stop generating"
            >
              <Square size={14} fill="currentColor" />
            </button>
          ) : (
            <button
              type="submit"
              className="composer-send-btn"
              disabled={!value.trim()}
              aria-label="Send message"
              title="Send message"
            >
              <ArrowUp size={17} />
            </button>
          )}
        </form>

        <p className="composer-hint">
          Enter to send · Shift + Enter for new line
        </p>
      </div>
    </div>
  );
};
