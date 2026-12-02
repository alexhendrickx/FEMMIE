import React, { createContext, useContext, useEffect, useState } from 'react';
import { signInWithApple, getSession } from '../services/authService';
import { supabase } from '../services/supabase';
import { initLocalDEK } from '../services/encryption';
import type { AuthState } from '../types/auth';

/**
 * Session state only. Backup sign-in, sign-out and key handling live in
 * services/backupAccount.ts.
 */
interface AuthContextValue extends AuthState {
  loginWithApple: (identityToken: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({
    session: null,
    isAuthenticated: false,
    isLoading: true,
  });

  useEffect(() => {
    (async () => {
      const session = await getSession();
      setState({ session, isAuthenticated: session !== null, isLoading: false });
    })();

    // supabase-js's client keeps the session fresh in the background (auto
    // refresh) and tells us whenever it changes.
    const { data: sub } = supabase.auth.onAuthStateChange((_event, authSession) => {
      setState((s) => ({
        ...s,
        session: authSession
          ? {
              userId: authSession.user.id,
              email: authSession.user.email,
              accessToken: authSession.access_token,
              refreshToken: authSession.refresh_token,
            }
          : null,
        isAuthenticated: authSession !== null,
        isLoading: false,
      }));
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const loginWithApple = async (identityToken: string) => {
    const session = await signInWithApple(identityToken);
    setState({ session, isAuthenticated: true, isLoading: false });
    await initLocalDEK();
  };

  return (
    <AuthContext.Provider value={{ ...state, loginWithApple }}>{children}</AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
