import React, { useState } from 'react';
import { ChatHeader } from '../components/ChatHeader';
import { ChatInput } from '../components/ChatInput';
import { ConfirmModal } from '../components/ConfirmModal';
import { MessageList } from '../components/MessageList';
import { Sidebar } from '../components/Sidebar';
import { WelcomeScreen } from '../components/WelcomeScreen';
import { useChat } from '../hooks/useChat';
import type { Conversation, ThemeMode, UserProfile } from '../types/chat';

interface ChatPageProps {
  user: UserProfile;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenAuth: () => void;
  onSignOut: () => Promise<void>;
}

export const ChatPage: React.FC<ChatPageProps> = ({
  user,
  theme,
  onToggleTheme,
  onOpenAuth,
  onSignOut,
}) => {
  const [isSidebarOpenDesktop, setIsSidebarOpenDesktop] = useState(true);
  const [isSidebarOpenMobile, setIsSidebarOpenMobile] = useState(false);
  const [convToDelete, setConvToDelete] = useState<Conversation | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const {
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
  } = useChat(user);

  const hasMessages = activeMessages.length > 0 || isGenerating;
  const headerTitle = activeConversation?.title || 'NOVA AI';

  return (
    <div className="app-shell">
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        loadingHistory={loadingHistory}
        isOpenDesktop={isSidebarOpenDesktop}
        isOpenMobile={isSidebarOpenMobile}
        user={user}
        theme={theme}
        onCloseMobile={() => setIsSidebarOpenMobile(false)}
        onToggleDesktop={() => setIsSidebarOpenDesktop((prev) => !prev)}
        onNewChat={startNewChat}
        onSelectConversation={(id) => void selectConversation(id)}
        onRequestDeleteConversation={(conv) => setConvToDelete(conv)}
        onToggleTheme={onToggleTheme}
        onOpenAuth={onOpenAuth}
        onSignOut={onSignOut}
      />

      <div className="workspace-main">
        <ChatHeader
          title={headerTitle}
          hasMessages={activeMessages.length > 0}
          isSidebarOpenDesktop={isSidebarOpenDesktop}
          theme={theme}
          isGenerating={isGenerating}
          onOpenMobileSidebar={() => setIsSidebarOpenMobile(true)}
          onExpandDesktopSidebar={() => setIsSidebarOpenDesktop(true)}
          onToggleTheme={onToggleTheme}
          onRequestClearConversation={() => setConfirmClearOpen(true)}
        />

        <main className="workspace-body">
          {!hasMessages && !loadingMessages ? (
            <WelcomeScreen onSelectSuggestion={(prompt) => void sendMessage(prompt)} />
          ) : (
            <MessageList
              messages={activeMessages}
              loadingMessages={loadingMessages}
              isGenerating={isGenerating}
              streamingContent={streamingContent}
              errorMessage={errorMessage}
              onRegenerate={() => void regenerateLastResponse()}
              onDismissError={() => setErrorMessage(null)}
            />
          )}

          <ChatInput
            isGenerating={isGenerating}
            onSend={(text) => void sendMessage(text)}
            onStop={stopGeneration}
          />
        </main>
      </div>

      <ConfirmModal
        open={Boolean(convToDelete)}
        title="Delete conversation"
        description={
          convToDelete
            ? `Are you sure you want to delete "${convToDelete.title}"? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
        onCancel={() => setConvToDelete(null)}
        onConfirm={() => {
          if (convToDelete) {
            void deleteConversation(convToDelete.id);
          }
          setConvToDelete(null);
        }}
      />

      <ConfirmModal
        open={confirmClearOpen}
        title="Clear conversation"
        description="Remove all messages in this conversation? The empty conversation will remain in your sidebar."
        confirmLabel="Clear messages"
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          void clearActiveConversation();
          setConfirmClearOpen(false);
        }}
      />
    </div>
  );
};
