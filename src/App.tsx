import { useState } from 'react';
import { useAuth } from './hooks/useAuth';
import { useTheme } from './hooks/useTheme';
import { AuthPage } from './pages/AuthPage';
import { ChatPage } from './pages/ChatPage';

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const { user, authLoading, isSupabaseConfigured, signIn, signUp, signOut } = useAuth();
  const [showAuth, setShowAuth] = useState(false);

  if (authLoading) {
    return (
      <div className="app-boot" aria-busy="true" aria-label="Loading NOVA AI">
        <div className="app-boot-spinner" />
      </div>
    );
  }

  if (showAuth) {
    return (
      <AuthPage
        isSupabaseConfigured={isSupabaseConfigured}
        onSignIn={signIn}
        onSignUp={signUp}
        onContinueAsGuest={() => setShowAuth(false)}
      />
    );
  }

  return (
    <ChatPage
      user={user}
      theme={theme}
      onToggleTheme={toggleTheme}
      onOpenAuth={() => setShowAuth(true)}
      onSignOut={signOut}
    />
  );
}
