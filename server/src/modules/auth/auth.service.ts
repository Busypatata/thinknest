import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import type { z } from 'zod';
import type { User } from '@prisma/client';
import type { loginSchema, registerSchema } from '@thinknest/shared';
import { prisma } from '../../config/db';
import { env } from '../../config/env';
import { AppError, conflict } from '../../utils/http';
import { randomToken, sha256 } from '../../utils/crypto';
import { sendMail } from '../../utils/mail';
import { createSession } from './tokens';
import { disconnectSession, disconnectUser } from '../../socket';

export const ROUNDS = 12;
const DUMMY_HASH = bcrypt.hashSync('timing-equaliser', ROUNDS);

export const selfView = (u: User) => ({
  id: u.id, fullName: u.fullName, username: u.username, email: u.email, bio: u.bio, avatarUrl: u.avatarUrl,
  skills: u.skills, interests: u.interests, emailVerified: u.emailVerified, emailNotifications: u.emailNotifications,
  mutedTypes: u.mutedTypes, publicProfile: u.publicProfile, showActivity: u.showActivity, createdAt: u.createdAt,
});

export async function register(input: z.output<typeof registerSchema>) {
  const clash = await prisma.user.findFirst({ where: { OR: [{ email: input.email }, { username: input.username }] } });
  if (clash) throw clash.email === input.email ? conflict('That email is already registered', 'email') : conflict('That username is taken', 'username');
  const user = await prisma.user.create({ data: { fullName: input.fullName, username: input.username, email: input.email, passwordHash: await bcrypt.hash(input.password, ROUNDS) } });
  return { user: selfView(user), ...(await createSession(user.id, false)) };
}

export async function login({ identifier, password, remember }: z.output<typeof loginSchema>) {
  const id = identifier.toLowerCase();
  const user = await prisma.user.findFirst({ where: { OR: [{ email: id }, { username: id }], deletedAt: null } });
  const valid = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid) throw new AppError(401, 'Incorrect email/username or password');
  return { user: selfView(user), ...(await createSession(user.id, remember)) };
}

const expired = () => new AppError(401, 'Your session has ended. Please log in again.');

export async function refresh(token: string) {
  try { jwt.verify(token, env.refreshSecret, { algorithms: ['HS256'] }); } catch { throw expired(); }
  const session = await prisma.refreshSession.findUnique({ where: { tokenHash: sha256(token) }, include: { user: true } });
  if (!session || session.revokedAt || session.expiresAt < new Date() || session.user.deletedAt) throw expired();
  // A rotated token presented again (outside a short multi-tab grace window) means it was stolen.
  if (session.rotatedAt && Date.now() - session.rotatedAt.getTime() > 10_000) {
    await revokeFamily(session.familyId);
    throw expired();
  }
  if (!session.rotatedAt) await prisma.refreshSession.update({ where: { id: session.id }, data: { rotatedAt: new Date() } });
  return { user: selfView(session.user), ...(await createSession(session.userId, session.remember, session.familyId)) };
}

export async function revokeFamily(familyId: string) {
  await prisma.refreshSession.updateMany({ where: { familyId, revokedAt: null }, data: { revokedAt: new Date() } });
  disconnectSession(familyId);
}

export async function logout(token: string) {
  const session = token ? await prisma.refreshSession.findUnique({ where: { tokenHash: sha256(token) } }) : null;
  if (session) await revokeFamily(session.familyId);
}

export async function forgotPassword(email: string) {
  const user = await prisma.user.findFirst({ where: { email, deletedAt: null } });
  if (!user) return;
  const token = randomToken();
  await prisma.$transaction([
    prisma.passwordResetToken.updateMany({ where: { userId: user.id, type: 'PASSWORD_RESET', usedAt: null }, data: { usedAt: new Date() } }),
    prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 30 * 60_000) } }),
  ]);
  void sendMail(user.email, 'Reset your ThinkNest password', `Use this link within 30 minutes to choose a new password:\n${env.clientUrl}/reset-password/${token}\n\nIf you did not ask for this, ignore this email.`);
}

export async function findToken(token: string, type: 'PASSWORD_RESET' | 'EMAIL_CHANGE') {
  const row = await prisma.passwordResetToken.findUnique({ where: { tokenHash: sha256(token) } });
  if (!row || row.type !== type || row.usedAt || row.expiresAt < new Date()) throw new AppError(400, 'This link is invalid or has expired');
  return row;
}

export async function resetPassword(token: string, password: string) {
  const row = await findToken(token, 'PASSWORD_RESET');
  const passwordHash = await bcrypt.hash(password, ROUNDS);
  await prisma.$transaction(async (tx) => {
    const claimed = await tx.passwordResetToken.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
    if (!claimed.count) throw new AppError(400, 'This link is invalid or has expired');
    await tx.user.update({ where: { id: row.userId }, data: { passwordHash } });
    await tx.refreshSession.updateMany({ where: { userId: row.userId, revokedAt: null }, data: { revokedAt: new Date() } });
  });
  disconnectUser(row.userId);
}

export async function verifyEmail(token: string) {
  const row = await findToken(token, 'EMAIL_CHANGE');
  if (await prisma.user.findUnique({ where: { email: row.newEmail! } })) throw conflict('That email is already registered');
  await prisma.$transaction([
    prisma.user.update({ where: { id: row.userId }, data: { email: row.newEmail!, emailVerified: true } }),
    prisma.passwordResetToken.update({ where: { id: row.id }, data: { usedAt: new Date() } }),
  ]);
}
