import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, ApiError, messageOf, SIGNED_OUT_EVENT, type User } from './api';

interface Auth {
  user: User | null;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
}

const AuthContext = createContext<Auth | null>(null);

export function useAuth(): Auth {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside AuthProvider');
  return auth;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  // undefined means "still asking the server"; null means "not signed in".
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [error, setError] = useState('');

  useEffect(() => {
    api<{ user: User }>('GET', '/auth/me')
      .then((data) => setUser(data.user))
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) setUser(null);
        else setError(messageOf(err));
      });
  }, []);

  // Shows the sign-in page when a session ends. The address stays, so signing in returns there.
  useEffect(() => {
    const forget = () => setUser(null);
    window.addEventListener(SIGNED_OUT_EVENT, forget);
    return () => window.removeEventListener(SIGNED_OUT_EVENT, forget);
  }, []);

  async function signIn(email: string, password: string) {
    const data = await api<{ user: User }>('POST', '/auth/login', { email, password });
    setUser(data.user);
  }

  async function signOut() {
    await api('POST', '/auth/logout');
    setUser(null);
  }

  if (error) return <p className="error page">{error}</p>;
  if (user === undefined) return <p className="page">Loading…</p>;
  return <AuthContext value={{ user, signIn, signOut }}>{children}</AuthContext>;
}
