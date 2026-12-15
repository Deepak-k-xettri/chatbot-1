import { useCallback, useEffect, useState } from 'react';
import {
  ensureSupabaseConfigured,
  isSupabaseConfigured as initialSupabaseConfigured,
  supabase,
} from '../lib/supabase';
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
  const [supabaseReady, setSupabaseReady] = useState<boolean>(initialSupabaseConfigured);
  const [authLoading, setAuthLoading] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    ensureSupabaseConfigured().then((client) => {
      if (!active) return;

      if (!client) {
        setSupabaseReady(false);
        setAuthLoading(false);
        return;
      }

      setSupabaseReady(true);

      client.auth
        .getSession()
        .then(({ data }) => {
          if (!active) return;
          if (data.session?.user) {
            setUser(mapSupabaseUser(data.session.user));
          } else {
            setUser(GUEST_USER);
          }
          setAuthLoading(false);
        })
        .catch(() => {
          if (!active) return;
          setUser(GUEST_USER);
          setAuthLoading(false);
        });

      const { data: subscription } = client.auth.onAuthStateChange((_event, session) => {
        if (!active) return;
        if (session?.user) {
          setUser(mapSupabaseUser(session.user));
        } else {
          setUser(GUEST_USER);
        }
      });

      unsubscribe = () => subscription.subscription.unsubscribe();
    });

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const client = supabase ?? (await ensureSupabaseConfigured());
    if (!client) {
      throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable accounts.');
    }
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
    if (data.user) {
      setUser(mapSupabaseUser(data.user));
    }
  }, []);

  const signUp = useCallback(async (email: string, password: string, fullName?: string) => {
    const client = supabase ?? (await ensureSupabaseConfigured());
    if (!client) {
      throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable accounts.');
    }
    const { data, error } = await client.auth.signUp({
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
    const client = supabase;
    if (!client) {
      setUser(GUEST_USER);
      return;
    }
    const { error } = await client.auth.signOut();
    if (error) throw new Error(error.message);
    setUser(GUEST_USER);
  }, []);

  return {
    user,
    authLoading,
    isSupabaseConfigured: supabaseReady,
    signIn,
    signUp,
    signOut,
  };
}
