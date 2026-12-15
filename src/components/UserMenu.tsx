import React, { useEffect, useRef, useState } from 'react';
import { ChevronUp, LogIn, LogOut, Moon, Sun, User } from 'lucide-react';
import type { ThemeMode, UserProfile } from '../types/chat';

interface UserMenuProps {
  user: UserProfile;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenAuth: () => void;
  onSignOut: () => Promise<void>;
}

export const UserMenu: React.FC<UserMenuProps> = ({
  user,
  theme,
  onToggleTheme,
  onOpenAuth,
  onSignOut,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const initial = user.displayName.charAt(0).toUpperCase() || 'N';

  return (
    <div className="user-menu" ref={containerRef}>
      {open && (
        <div className="user-menu-popover" role="menu" aria-label="Account and preferences">
          <div className="user-menu-meta">
            <span className="user-menu-meta-name">{user.displayName}</span>
            <span className="user-menu-meta-sub">
              {user.isGuest ? 'Guest session · Local storage' : user.email || 'Signed in'}
            </span>
          </div>

          <div className="user-menu-divider" />

          <button
            type="button"
            role="menuitem"
            className="user-menu-item"
            onClick={() => {
              onToggleTheme();
            }}
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            <span>{theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}</span>
          </button>

          {user.isGuest ? (
            <button
              type="button"
              role="menuitem"
              className="user-menu-item"
              onClick={() => {
                setOpen(false);
                onOpenAuth();
              }}
            >
              <LogIn size={15} />
              <span>Sign in or create account</span>
            </button>
          ) : (
            <button
              type="button"
              role="menuitem"
              className="user-menu-item user-menu-item-danger"
              onClick={() => {
                setOpen(false);
                void onSignOut();
              }}
            >
              <LogOut size={15} />
              <span>Sign out</span>
            </button>
          )}
        </div>
      )}

      <button
        type="button"
        className="user-menu-trigger"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Open user profile menu"
      >
        <span className="user-avatar" aria-hidden="true">
          {user.isGuest ? <User size={15} /> : initial}
        </span>
        <span className="user-info">
          <span className="user-name">{user.displayName}</span>
          <span className="user-role">{user.isGuest ? 'Guest mode' : 'Synced account'}</span>
        </span>
        <ChevronUp
          size={15}
          className={`user-chevron ${open ? 'is-open' : ''}`}
          aria-hidden="true"
        />
      </button>
    </div>
  );
};
