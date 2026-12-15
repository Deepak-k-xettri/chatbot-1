import React from 'react';
import { BookOpen, Code2, FileText, Lightbulb } from 'lucide-react';
import { DEFAULT_SUGGESTIONS } from '../lib/chatUtils';
import type { SuggestionItem } from '../types/chat';
import { NovaMark } from './NovaMark';

interface WelcomeScreenProps {
  onSelectSuggestion: (prompt: string) => void;
}

const ICON_MAP: Record<string, React.ReactNode> = {
  explain: <BookOpen size={16} />,
  code: <Code2 size={16} />,
  brainstorm: <Lightbulb size={16} />,
  summarize: <FileText size={16} />,
};

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ onSelectSuggestion }) => {
  return (
    <section className="welcome-screen" aria-label="Welcome to NOVA AI">
      <div className="welcome-hero">
        <div className="welcome-mark-frame" aria-hidden="true">
          <NovaMark size={26} />
        </div>
        <h2 className="welcome-heading">What would you like to explore?</h2>
        <p className="welcome-subtext">
          Ask a question, draft code, or pick a starting prompt below.
        </p>
      </div>

      <div className="suggestion-grid" role="list">
        {DEFAULT_SUGGESTIONS.map((item: SuggestionItem) => (
          <button
            key={item.id}
            type="button"
            className="suggestion-card"
            onClick={() => onSelectSuggestion(item.prompt)}
          >
            <div className="suggestion-card-top">
              <span className="suggestion-icon" aria-hidden="true">
                {ICON_MAP[item.id] ?? <Lightbulb size={16} />}
              </span>
              <span className="suggestion-title">{item.title}</span>
            </div>
            <span className="suggestion-desc">{item.description}</span>
          </button>
        ))}
      </div>
    </section>
  );
};
