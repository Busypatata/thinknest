import type { Server as HttpServer } from 'http';
import { Server } from 'socket.io';
import { env } from '../config/env';
import { prisma } from '../config/db';
import { verifyAccess } from '../modules/auth/tokens';

let io: Server | null = null;

export function initSocket(server: HttpServer) {
  io = new Server(server, { cors: { origin: env.clientUrl, credentials: true } });
  io.use(async (socket, next) => {
    const auth = await verifyAccess(String(socket.handshake.auth?.token ?? ''));
    if (!auth) return next(new Error('unauthorized'));
    socket.data = auth;
    next();
  });
  io.on('connection', (socket) => {
    const { userId, sessionId } = socket.data as { userId: string; sessionId: string };
    socket.join([`user:${userId}`, `session:${sessionId}`]);
    socket.on('idea:join', async (ideaId: unknown, ack?: (ok: boolean) => void) => {
      let allowed = false;
      try {
        const idea = await prisma.idea.findUnique({ where: { id: String(ideaId) }, select: { visibility: true, members: { where: { userId }, select: { id: true } } } });
        allowed = !!idea && (idea.visibility === 'PUBLIC' || idea.members.length > 0);
      } catch { allowed = false; }
      if (allowed) socket.join(`idea:${ideaId}`);
      ack?.(allowed);
    });
    socket.on('idea:leave', (ideaId: unknown) => { socket.leave(`idea:${String(ideaId)}`); });
  });
  return io;
}

/** Call only after the database transaction has committed. */
export const emitIdea = (ideaId: string, event: string, payload: object = {}) => { io?.to(`idea:${ideaId}`).emit(event, { ideaId, ...payload }); };
export const emitUser = (userId: string, event: string, payload: object) => { io?.to(`user:${userId}`).emit(event, payload); };
export const revokeIdeaAccess = (userId: string, ideaId: string) => { io?.in(`user:${userId}`).socketsLeave(`idea:${ideaId}`); };
export const disconnectSession = (sessionId: string) => { io?.in(`session:${sessionId}`).disconnectSockets(true); };
export const disconnectUser = (userId: string) => { io?.in(`user:${userId}`).disconnectSockets(true); };
/** Clears the live room when an idea turns private; members rejoin on their next refresh. */
export const resetIdeaRoom = (ideaId: string) => { io?.in(`idea:${ideaId}`).socketsLeave(`idea:${ideaId}`); };
