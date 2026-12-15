import React from 'react';
import { Eraser, Menu, Moon, PanelLeftOpen, Sun } from 'lucide-react';
import type { ThemeMode } from '../types/chat';

interface ChatHeaderProps {
  title: string;
  hasMessages: boolean;
  isSidebarOpenDesktop: boolean;
  theme: ThemeMode;
  isGenerating: boolean;
  onOpenMobileSidebar: () => void;
  onExpandDesktopSidebar: () => void;
  onToggleTheme: () => void;
  onRequestClearConversation: () => void;
}

export const ChatHeader: React.FC<ChatHeaderProps> = ({
  title,
  hasMessages,
  isSidebarOpenDesktop,
  theme,
  isGenerating,
  onOpenMobileSidebar,
  onExpandDesktopSidebar,
  onToggleTheme,
  onRequestClearConversation,
}) => {
  return (
    <header className="chat-header">
      <div className="chat-header-left">
        <button
          type="button"
          className="icon-button mobile-only"
          onClick={onOpenMobileSidebar}
          aria-label="Open navigation sidebar"
        >
          <Menu size={18} />
        </button>

        {!isSidebarOpenDesktop && (
          <button
            type="button"
            className="icon-button desktop-only"
            onClick={onExpandDesktopSidebar}
            aria-label="Expand sidebar"
            title="Expand sidebar"
          >
            <PanelLeftOpen size={18} />
          </button>
        )}

        <h1 className="chat-header-title" title={title}>
          {title}
        </h1>
      </div>

      <div className="chat-header-actions">
        {hasMessages && (
          <button
            type="button"
            className="header-action-btn"
            onClick={onRequestClearConversation}
            disabled={isGenerating}
            aria-label="Clear conversation"
            title="Clear conversation"
          >
            <Eraser size={15} />
            <span className="header-action-label">Clear</span>
          </button>
        )}

        <button
          type="button"
          className="icon-button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
        >
          {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
        </button>
      </div>
    </header>
  );
};
