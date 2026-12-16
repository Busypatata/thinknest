import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { AxiosError } from 'axios';
import { errorMessage, refreshSession, send, setSessionLostHandler, setToken } from '../api/client';
import type { Me } from '../types';

interface Auth {
  user: Me | null; ready: boolean; offline: boolean; retry: () => void;
  signIn: (path: 'login' | 'register', body: unknown) => Promise<void>;
  signOut: () => Promise<void>; clearSession: () => void; setUser: (u: Me) => void;
}
const Context = createContext<Auth | null>(null);
export const useAuth = () => useContext(Context)!;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);
  const [offline, setOffline] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const load = useCallback(() => {
    setReady(false); setOffline(false);
    refreshSession().then(setUser)
      .catch((e: AxiosError) => { if (!e.response || e.response.status >= 500) setOffline(true); })
      .finally(() => setReady(true));
  }, []);
  useEffect(load, [load]);

  const clearSession = useCallback(() => { setToken(''); setUser(null); queryClient.clear(); }, [queryClient]);
  useEffect(() => setSessionLostHandler(() => { clearSession(); toast.error('Your session ended. Please log in again.'); }), [clearSession]);

  const signIn = async (path: 'login' | 'register', body: unknown) => {
    const res = await send<{ user: Me; accessToken: string }>('post', `/auth/${path}`, body);
    queryClient.clear(); setToken(res.data.accessToken); setUser(res.data.user);
  };
  const signOut = async () => {
    try { await send('post', '/auth/logout'); }
    catch (e) { toast.error(errorMessage(e)); return; }
    navigate('/login'); clearSession();
  };
  return <Context.Provider value={{ user, ready, offline, retry: load, signIn, signOut, clearSession, setUser }}>{children}</Context.Provider>;
}
