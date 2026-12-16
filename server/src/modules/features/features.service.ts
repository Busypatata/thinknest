import type { z } from 'zod';
import { Prisma } from '@prisma/client';
import type { featureSchema, updateFeatureSchema } from '@thinknest/shared';
import { prisma } from '../../config/db';
import { conflict, forbidden, notFound } from '../../utils/http';
import { record } from '../activities/activity';
import { notify } from '../notifications/notify';
import { emitIdea } from '../../socket';
import { access, assertActive, isStaff, memberAccess } from '../ideas/access';
import { person } from '../ideas/ideas.query';

export async function list(ideaId: string, userId?: string) {
  await access(ideaId, userId);
  const rows = await prisma.feature.findMany({
    where: { ideaId }, orderBy: [{ votes: { _count: 'desc' } }, { createdAt: 'asc' }],
    include: { proposer: person, _count: { select: { votes: true } }, votes: { where: { userId: userId ?? '00000000-0000-0000-0000-000000000000' }, select: { id: true } } },
  });
  return rows.map(({ _count, votes, ...f }) => ({ ...f, voteCount: _count.votes, voted: votes.length > 0 }));
}
export async function create(ideaId: string, userId: string, input: z.output<typeof featureSchema>) {
  const { idea } = await memberAccess(ideaId, userId);
  assertActive(idea);
  const feature = await prisma.$transaction(async (tx) => {
    const f = await tx.feature.create({ data: { ...input, ideaId, proposedBy: userId } });
    await record(tx, ideaId, userId, 'FEATURE_ADDED', { featureId: f.id, title: f.title });
    return f;
  });
  emitIdea(ideaId, 'feature:created');
  return feature;
}
async function load(id: string, userId: string) {
  const f = await prisma.feature.findUnique({ where: { id } });
  if (!f) throw notFound('Feature');
  const { idea, role } = await memberAccess(f.ideaId, userId);
  assertActive(idea);
  return { f, idea, role };
}
export async function update(id: string, userId: string, { status, ...fields }: z.output<typeof updateFeatureSchema>) {
  const { f, role } = await load(id, userId);
  if (status && !isStaff(role)) throw forbidden('Only the owner or a moderator can change a feature status');
  if (Object.keys(fields).length && role !== 'OWNER' && !(f.proposedBy === userId && f.status === 'PROPOSED')) throw forbidden('You can only edit your own proposed features');
  await prisma.$transaction(async (tx) => {
    await tx.feature.update({ where: { id }, data: { ...fields, ...(status ? { status } : {}) } });
    await record(tx, f.ideaId, userId, status ? 'FEATURE_STATUS' : 'FEATURE_UPDATED', { featureId: id, title: f.title, ...(status ? { status } : {}) });
  });
  emitIdea(f.ideaId, 'feature:created');
}
export async function remove(id: string, userId: string) {
  const { f, role } = await load(id, userId);
  if (role !== 'OWNER' && !(f.proposedBy === userId && f.status === 'PROPOSED')) throw forbidden();
  await prisma.feature.delete({ where: { id } });
  emitIdea(f.ideaId, 'feature:created');
}
const count = (featureId: string) => prisma.featureVote.count({ where: { featureId } });

export async function vote(id: string, userId: string) {
  const { f, idea } = await load(id, userId);
  try {
    await prisma.$transaction(async (tx) => {
      await tx.featureVote.create({ data: { featureId: id, userId } });
      await record(tx, f.ideaId, userId, 'VOTE_CAST', { featureId: id, title: f.title });
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') throw conflict('You have already voted for this feature');
    throw err;
  }
  const voteCount = await count(id);
  emitIdea(f.ideaId, 'feature:vote-updated', { featureId: id, voteCount });
  // One unread vote notice per voter and feature, so vote toggling cannot spam.
  const pending = await prisma.notification.findFirst({ where: { actorId: userId, type: 'VOTE', targetId: id, isRead: false } });
  if (!pending) await notify({ recipients: [f.proposedBy], actorId: userId, ideaId: f.ideaId, type: 'VOTE', message: `voted for your feature “${f.title}” on “${idea.title}”`, targetType: 'feature', targetId: id });
  return { voteCount, voted: true };
}
export async function unvote(id: string, userId: string) {
  const { f } = await load(id, userId);
  await prisma.featureVote.deleteMany({ where: { featureId: id, userId } });
  const voteCount = await count(id);
  emitIdea(f.ideaId, 'feature:vote-updated', { featureId: id, voteCount });
  return { voteCount, voted: false };
}
