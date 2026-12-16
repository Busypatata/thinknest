import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { io, type Socket } from 'socket.io-client';
import { toast } from 'sonner';
import { API_ORIGIN, getToken, refreshSession } from '../api/client';
import { useAuth } from '../contexts/AuthContext';
import type { Notice } from '../types';

let socket: Socket | null = null;
const rooms = new Set<string>();
const EVENTS = ['comment:created', 'comment:updated', 'suggestion:created', 'suggestion:updated', 'feature:created', 'feature:vote-updated', 'member:joined', 'version:published', 'idea:updated'];

/** One authenticated connection for the signed-in user. Events only trigger refetches; the database is the truth. */
export function useLiveConnection() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    const s = io(API_ORIGIN, { auth: (cb) => cb({ token: getToken() }) });
    socket = s;
    let connectedBefore = false;
    let retriedAuth = false;
    s.on('connect', () => {
      retriedAuth = false;
      rooms.forEach((id) => s.emit('idea:join', id));
      if (connectedBefore) void queryClient.invalidateQueries();
      connectedBefore = true;
    });
    s.on('connect_error', (err) => {
      if (err.message !== 'unauthorized' || retriedAuth) return;
      retriedAuth = true;
      refreshSession().then(() => s.connect()).catch(() => {});
    });
    for (const event of EVENTS) s.on(event, ({ ideaId }: { ideaId: string }) => {
      void queryClient.invalidateQueries({ queryKey: ['idea', ideaId] });
    });
    s.on('notification:created', (n: Notice) => {
      toast(`${n.actor?.fullName ?? 'Someone'} ${n.message}`);
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    });
    return () => { s.disconnect(); socket = null; };
  }, [userId, queryClient]);
}

export function useIdeaRoom(ideaId: string) {
  const { user } = useAuth();
  useEffect(() => {
    if (!user) return;
    rooms.add(ideaId);
    socket?.emit('idea:join', ideaId);
    return () => { rooms.delete(ideaId); socket?.emit('idea:leave', ideaId); };
  }, [ideaId, user]);
}
