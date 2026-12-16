import jwt from 'jsonwebtoken';
import { randomUUID } from 'crypto';
import { env } from '../../config/env';
import { prisma } from '../../config/db';
import { sha256 } from '../../utils/crypto';

export const REFRESH_DAYS = { remember: 30, short: 1 };
export const signAccess = (userId: string, sessionId: string) =>
  jwt.sign({ sid: sessionId }, env.accessSecret, { subject: userId, expiresIn: '15m' });

export async function verifyAccess(token: string) {
  try {
    const p = jwt.verify(token, env.accessSecret, { algorithms: ['HS256'] }) as jwt.JwtPayload;
    const live = await prisma.refreshSession.findFirst({ where: { familyId: p.sid, userId: p.sub, revokedAt: null, expiresAt: { gt: new Date() } }, select: { id: true } });
    return live ? { userId: p.sub as string, sessionId: p.sid as string } : null;
  } catch { return null; }
}

export async function createSession(userId: string, remember: boolean, familyId: string = randomUUID()) {
  const days = remember ? REFRESH_DAYS.remember : REFRESH_DAYS.short;
  const refreshToken = jwt.sign({ fid: familyId }, env.refreshSecret, { subject: userId, jwtid: randomUUID(), expiresIn: `${days}d` });
  await prisma.refreshSession.create({ data: { userId, familyId, remember, tokenHash: sha256(refreshToken), expiresAt: new Date(Date.now() + days * 864e5) } });
  return { refreshToken, accessToken: signAccess(userId, familyId), remember };
}
