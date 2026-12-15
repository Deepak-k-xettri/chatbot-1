import React from 'react';
import { MessageSquare, PanelLeftClose, Plus, Trash2 } from 'lucide-react';
import type { Conversation, ThemeMode, UserProfile } from '../types/chat';
import { NovaMark } from './NovaMark';
import { UserMenu } from './UserMenu';

interface SidebarProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  loadingHistory: boolean;
  isOpenDesktop: boolean;
  isOpenMobile: boolean;
  user: UserProfile;
  theme: ThemeMode;
  onCloseMobile: () => void;
  onToggleDesktop: () => void;
  onNewChat: () => void;
  onSelectConversation: (id: string) => void;
  onRequestDeleteConversation: (conversation: Conversation) => void;
  onToggleTheme: () => void;
  onOpenAuth: () => void;
  onSignOut: () => Promise<void>;
}

export const Sidebar: React.FC<SidebarProps> = ({
  conversations,
  activeConversationId,
  loadingHistory,
  isOpenDesktop,
  isOpenMobile,
  user,
  theme,
  onCloseMobile,
  onToggleDesktop,
  onNewChat,
  onSelectConversation,
  onRequestDeleteConversation,
  onToggleTheme,
  onOpenAuth,
  onSignOut,
}) => {
  return (
    <>
      {isOpenMobile && (
        <div
          className="sidebar-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sidebar ${isOpenDesktop ? 'is-desktop-open' : 'is-desktop-collapsed'} ${
          isOpenMobile ? 'is-mobile-open' : ''
        }`}
        aria-label="Conversation history sidebar"
      >
        <div className="sidebar-inner">
          <div className="sidebar-top">
            <div className="brand-lockup">
              <NovaMark size={18} className="brand-icon" />
              <span className="brand-title">NOVA AI</span>
            </div>

            <button
              type="button"
              className="icon-button desktop-only"
              onClick={onToggleDesktop}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
            >
              <PanelLeftClose size={17} />
            </button>

            <button
              type="button"
              className="icon-button mobile-only"
              onClick={onCloseMobile}
              aria-label="Close sidebar"
            >
              <PanelLeftClose size={17} />
            </button>
          </div>

          <div className="sidebar-new-wrap">
            <button
              type="button"
              className="new-chat-btn"
              onClick={() => {
                onNewChat();
                onCloseMobile();
              }}
            >
              <Plus size={16} />
              <span>New Chat</span>
            </button>
          </div>

          <nav className="sidebar-history" aria-label="Previous conversations">
            <div className="sidebar-section-label">Conversations</div>

            {loadingHistory ? (
              <div className="sidebar-skeletons" aria-label="Loading conversations">
                <div className="skeleton-line" />
                <div className="skeleton-line" />
                <div className="skeleton-line" />
              </div>
            ) : conversations.length === 0 ? (
              <p className="sidebar-empty">
                No conversations yet. Ask anything to begin.
              </p>
            ) : (
              <ul className="conversation-list">
                {conversations.map((conv) => {
                  const isActive = conv.id === activeConversationId;
                  return (
                    <li
                      key={conv.id}
                      className={`conversation-item ${isActive ? 'is-active' : ''}`}
                    >
                      <button
                        type="button"
                        className="conversation-select"
                        onClick={() => {
                          onSelectConversation(conv.id);
                          onCloseMobile();
                        }}
                        aria-current={isActive ? 'page' : undefined}
                        title={conv.title}
                      >
                        <MessageSquare size={14} className="conversation-icon" aria-hidden="true" />
                        <span className="conversation-title">{conv.title}</span>
                      </button>

                      <button
                        type="button"
                        className="conversation-delete"
                        onClick={() => onRequestDeleteConversation(conv)}
                        aria-label={`Delete conversation "${conv.title}"`}
                        title="Delete conversation"
                      >
                        <Trash2 size={14} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </nav>

          <div className="sidebar-footer">
            <UserMenu
              user={user}
              theme={theme}
              onToggleTheme={onToggleTheme}
              onOpenAuth={onOpenAuth}
              onSignOut={onSignOut}
            />
          </div>
        </div>
      </aside>
    </>
  );
};
