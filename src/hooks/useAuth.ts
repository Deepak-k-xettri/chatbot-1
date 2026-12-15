import { useCallback, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { UserProfile } from '../types/chat';

const GUEST_USER: UserProfile = {
  id: 'guest',
  email: null,
  displayName: 'Guest',
  isGuest: true,
};

function mapSupabaseUser(user: { id: string; email?: string | null; user_metadata?: { full_name?: string } }): UserProfile {
  const fullName = user.user_metadata?.full_name?.trim();
  const emailPrefix = user.email ? user.email.split('@')[0] : 'Member';
  return {
    id: user.id,
    email: user.email ?? null,
    displayName: fullName || emailPrefix,
    isGuest: false,
  };
}

export function useAuth() {
  const [user, setUser] = useState<UserProfile>(GUEST_USER);
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);

  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      if (data.session?.user) {
        setUser(mapSupabaseUser(data.session.user));
      } else {
        setUser(GUEST_USER);
      }
      setAuthLoading(false);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (session?.user) {
        setUser(mapSupabaseUser(session.user));
      } else {
        setUser(GUEST_USER);
      }
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) {
      throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable accounts.');
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
    if (data.user) {
      setUser(mapSupabaseUser(data.user));
    }
  }, []);

  const signUp = useCallback(async (email: string, password: string, fullName?: string) => {
    if (!supabase) {
      throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable accounts.');
    }
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: fullName?.trim() ? { data: { full_name: fullName.trim() } } : undefined,
    });
    if (error) throw new Error(error.message);
    return {
      needsEmailConfirmation: !data.session,
    };
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) {
      setUser(GUEST_USER);
      return;
    }
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error(error.message);
    setUser(GUEST_USER);
  }, []);

  return {
    user,
    authLoading,
    isSupabaseConfigured,
    signIn,
    signUp,
    signOut,
  };
}
