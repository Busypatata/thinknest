import { prisma } from '../../config/db';
import { env } from '../../config/env';
import { AppError, conflict, forbidden, notFound } from '../../utils/http';
import { randomToken, sha256 } from '../../utils/crypto';
import { sendMail } from '../../utils/mail';
import { record } from '../activities/activity';
import { memberIds, notify } from '../notifications/notify';
import { emitIdea, revokeIdeaAccess } from '../../socket';
import { access, assertActive, ownerAccess } from '../ideas/access';
import { person } from '../ideas/ideas.query';

export async function list(ideaId: string, userId?: string) {
  await access(ideaId, userId);
  const rows = await prisma.ideaMember.findMany({ where: { ideaId }, include: { user: person }, orderBy: { joinedAt: 'asc' } });
  return rows.map((m) => ({ userId: m.userId, role: m.role, joinedAt: m.joinedAt, user: m.user }));
}

async function welcome(ideaId: string, userId: string, title: string, inviteId?: string) {
  await prisma.$transaction(async (tx) => {
    await tx.ideaMember.create({ data: { ideaId, userId } });
    if (inviteId) await tx.invitation.update({ where: { id: inviteId }, data: { acceptedAt: new Date() } });
    await record(tx, ideaId, userId, 'MEMBER_JOINED');
  });
  emitIdea(ideaId, 'member:joined');
  await notify({ recipients: await memberIds(ideaId, ['OWNER']), actorId: userId, ideaId, type: 'MEMBER_JOINED', message: `joined your idea “${title}”`, targetType: 'member', targetId: userId });
}

export async function join(ideaId: string, userId: string) {
  const { idea, role } = await access(ideaId, userId);
  if (role) throw conflict('You are already part of this collaboration');
  assertActive(idea);
  await welcome(ideaId, userId, idea.title);
}

export async function leave(ideaId: string, userId: string) {
  const { role } = await access(ideaId, userId);
  if (!role) throw notFound('Membership');
  if (role === 'OWNER') throw conflict('Transfer ownership before leaving your own idea');
  await prisma.$transaction(async (tx) => {
    await tx.ideaMember.delete({ where: { ideaId_userId: { ideaId, userId } } });
    await record(tx, ideaId, userId, 'MEMBER_LEFT');
  });
  revokeIdeaAccess(userId, ideaId);
  emitIdea(ideaId, 'member:joined');
}

async function target(ideaId: string, userId: string) {
  const member = await prisma.ideaMember.findUnique({ where: { ideaId_userId: { ideaId, userId } } });
  if (!member) throw notFound('Member');
  if (member.role === 'OWNER') throw forbidden('The owner cannot be changed this way');
  return member;
}

export async function setRole(ideaId: string, actorId: string, userId: string, role: 'COLLABORATOR' | 'MODERATOR') {
  await ownerAccess(ideaId, actorId);
  const member = await target(ideaId, userId);
  await prisma.$transaction(async (tx) => {
    await tx.ideaMember.update({ where: { id: member.id }, data: { role } });
    await record(tx, ideaId, actorId, 'ROLE_CHANGED', { userId, role });
  });
  emitIdea(ideaId, 'member:joined');
}

export async function remove(ideaId: string, actorId: string, userId: string) {
  await ownerAccess(ideaId, actorId);
  const member = await target(ideaId, userId);
  await prisma.$transaction(async (tx) => {
    await tx.ideaMember.delete({ where: { id: member.id } });
    await tx.invitation.deleteMany({ where: { ideaId, inviteeId: userId } });
    await record(tx, ideaId, actorId, 'MEMBER_REMOVED', { userId });
  });
  revokeIdeaAccess(userId, ideaId);
  emitIdea(ideaId, 'member:joined');
}

export async function transfer(ideaId: string, ownerId: string, userId: string) {
  await ownerAccess(ideaId, ownerId);
  const member = await target(ideaId, userId);
  await prisma.$transaction(async (tx) => {
    await tx.ideaMember.update({ where: { id: member.id }, data: { role: 'OWNER' } });
    await tx.ideaMember.update({ where: { ideaId_userId: { ideaId, userId: ownerId } }, data: { role: 'COLLABORATOR' } });
    await tx.idea.update({ where: { id: ideaId }, data: { ownerId: userId } });
    await record(tx, ideaId, ownerId, 'OWNERSHIP_TRANSFERRED', { userId });
  });
  emitIdea(ideaId, 'idea:updated');
}

export async function invite(ideaId: string, inviterId: string, identifier: string) {
  const { idea } = await ownerAccess(ideaId, inviterId);
  assertActive(idea);
  const id = identifier.toLowerCase().replace(/^@/, '');
  const invitee = await prisma.user.findFirst({ where: { OR: [{ email: id }, { username: id }], deletedAt: null } });
  if (!invitee) throw new AppError(404, 'No ThinkNest account matches that username or email', [{ field: 'identifier', message: 'No matching account' }]);
  if (await prisma.ideaMember.findUnique({ where: { ideaId_userId: { ideaId, userId: invitee.id } } })) throw conflict('That person is already a member', 'identifier');
  const token = randomToken();
  const data = { tokenHash: sha256(token), inviterId, expiresAt: new Date(Date.now() + 14 * 864e5), acceptedAt: null };
  const invitation = await prisma.invitation.upsert({ where: { ideaId_inviteeId: { ideaId, inviteeId: invitee.id } }, create: { ...data, ideaId, inviteeId: invitee.id }, update: data });
  await notify({ recipients: [invitee.id], actorId: inviterId, ideaId, type: 'INVITATION', message: `invited you to collaborate on “${idea.title}”`, targetType: 'invitation', targetId: invitation.id });
  void sendMail(invitee.email, `You're invited to “${idea.title}” on ThinkNest`, `Accept your invitation (valid 14 days):\n${env.clientUrl}/invitations/${token}`);
}

/** Accepts the emailed token or the invitation id from the in-app notice; only the invitee may use either. */
async function findInvitation(key: string, userId: string) {
  const byId = /^[0-9a-f-]{36}$/i.test(key);
  const invitation = await prisma.invitation.findUnique({ where: byId ? { id: key } : { tokenHash: sha256(key) }, include: { idea: true, inviter: person } });
  if (!invitation || invitation.inviteeId !== userId || invitation.expiresAt < new Date()) throw notFound('Invitation');
  return invitation;
}
export async function preview(key: string, userId: string) {
  const i = await findInvitation(key, userId);
  return { ideaId: i.ideaId, title: i.idea.title, shortDescription: i.idea.shortDescription, inviter: i.inviter, accepted: !!i.acceptedAt };
}
export async function accept(key: string, userId: string) {
  const i = await findInvitation(key, userId);
  if (i.acceptedAt) throw conflict('This invitation has already been used');
  await welcome(i.ideaId, userId, i.idea.title, i.id);
  return { ideaId: i.ideaId };
}
