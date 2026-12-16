import bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';
import type { z } from 'zod';
import type { profileSchema } from '@thinknest/shared';
import { prisma } from '../../config/db';
import { env } from '../../config/env';
import { AppError, conflict, notFound } from '../../utils/http';
import { randomToken, sha256 } from '../../utils/crypto';
import { sendMail } from '../../utils/mail';
import { disconnectUser } from '../../socket';
import { ROUNDS, selfView } from '../auth/auth.service';
import { cards } from '../ideas/ideas.query';
import { activityInclude } from '../activities/activity';

export async function publicProfile(username: string, viewerId?: string) {
  const u = await prisma.user.findFirst({ where: { username: username.toLowerCase(), deletedAt: null } });
  if (!u) throw notFound('User');
  const base = { id: u.id, username: u.username, fullName: u.fullName, avatarUrl: u.avatarUrl };
  if (!u.publicProfile && viewerId !== u.id) return { ...base, private: true as const };
  const open = { visibility: 'PUBLIC' as const, status: { not: 'ARCHIVED' as const } };
  const [created, joined, suggestions, comments, votes, activity] = await Promise.all([
    prisma.idea.findMany({ where: { ownerId: u.id, ...open }, select: { id: true }, orderBy: { createdAt: 'desc' }, take: 30 }),
    prisma.ideaMember.findMany({ where: { userId: u.id, role: { not: 'OWNER' }, idea: open }, select: { ideaId: true }, orderBy: { joinedAt: 'desc' }, take: 30 }),
    prisma.suggestion.count({ where: { authorId: u.id, idea: open } }),
    prisma.comment.count({ where: { authorId: u.id, deletedAt: null, idea: open } }),
    prisma.featureVote.count({ where: { userId: u.id, feature: { idea: open } } }),
    u.showActivity || viewerId === u.id ? prisma.activity.findMany({ where: { actorId: u.id, idea: open }, orderBy: { createdAt: 'desc' }, take: 20, include: activityInclude }) : [],
  ]);
  return {
    ...base, private: false as const, bio: u.bio, skills: u.skills, interests: u.interests, createdAt: u.createdAt,
    ideas: await cards(created.map((i) => i.id), viewerId), collaborations: await cards(joined.map((m) => m.ideaId), viewerId),
    contributions: { suggestions, comments, votes }, activity,
  };
}

export async function updateProfile(userId: string, input: z.output<typeof profileSchema>) {
  if (input.username && (await prisma.user.findFirst({ where: { username: input.username, id: { not: userId } } }))) throw conflict('That username is taken', 'username');
  return selfView(await prisma.user.update({ where: { id: userId }, data: input }));
}

async function confirmPassword(userId: string, password: string) {
  const u = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!(await bcrypt.compare(password, u.passwordHash))) throw new AppError(400, 'Password is incorrect', [{ field: 'password', message: 'Password is incorrect' }]);
  return u;
}

export async function changePassword(userId: string, sessionId: string, current: string, next: string) {
  const u = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!(await bcrypt.compare(current, u.passwordHash))) throw new AppError(400, 'Current password is incorrect', [{ field: 'currentPassword', message: 'Current password is incorrect' }]);
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash: await bcrypt.hash(next, ROUNDS) } }),
    prisma.refreshSession.updateMany({ where: { userId, familyId: { not: sessionId }, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);
  void sendMail(u.email, 'Your ThinkNest password changed', 'Your password was just changed. If this was not you, reset it immediately.');
}

export async function requestEmailChange(userId: string, email: string, password: string) {
  const u = await confirmPassword(userId, password);
  if (await prisma.user.findUnique({ where: { email } })) throw conflict('That email is already registered', 'email');
  const token = randomToken();
  await prisma.passwordResetToken.create({ data: { userId, type: 'EMAIL_CHANGE', newEmail: email, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 60 * 60_000) } });
  void sendMail(email, 'Confirm your new ThinkNest email', `Confirm within one hour:\n${env.clientUrl}/verify-email/${token}`);
  void sendMail(u.email, 'ThinkNest email change requested', 'A change of your account email was requested. If this was not you, change your password.');
}

/** Anonymizes the account. Contributions stay in history under "Deleted user". */
export async function deleteAccount(userId: string, password: string) {
  await confirmPassword(userId, password);
  const passwordHash = await bcrypt.hash(randomUUID(), ROUNDS);
  await prisma.$transaction(async (tx) => {
    const owned = await tx.idea.findMany({ where: { ownerId: userId }, include: { _count: { select: { members: true, versions: true } } } });
    for (const idea of owned) {
      if (idea._count.members === 1 && idea._count.versions === 1) await tx.idea.delete({ where: { id: idea.id } });
      else await tx.idea.update({ where: { id: idea.id }, data: { status: 'ARCHIVED', visibility: 'PRIVATE' } });
    }
    const mine = { userId };
    await tx.refreshSession.deleteMany({ where: mine });
    await tx.passwordResetToken.deleteMany({ where: mine });
    await tx.bookmark.deleteMany({ where: mine });
    await tx.featureVote.deleteMany({ where: mine });
    await tx.ideaMember.deleteMany({ where: { userId, role: { not: 'OWNER' } } });
    await tx.notification.deleteMany({ where: { recipientId: userId } });
    await tx.invitation.deleteMany({ where: { OR: [{ inviteeId: userId }, { inviterId: userId }] } });
    const tag = userId.replace(/-/g, '').slice(0, 12);
    await tx.user.update({ where: { id: userId }, data: { fullName: 'Deleted user', username: `deleted_${tag}`, email: `${userId}@deleted.invalid`, passwordHash, bio: '', avatarUrl: null, skills: [], interests: [], publicProfile: false, deletedAt: new Date() } });
  });
  disconnectUser(userId);
}
