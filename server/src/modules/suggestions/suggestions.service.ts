import type { SuggestionStatus } from '@prisma/client';
import type { z } from 'zod';
import type { suggestionSchema } from '@thinknest/shared';
import { prisma } from '../../config/db';
import { forbidden, notFound } from '../../utils/http';
import { record } from '../activities/activity';
import { memberIds, notify } from '../notifications/notify';
import { emitIdea } from '../../socket';
import { access, assertActive, isStaff, memberAccess } from '../ideas/access';
import { person } from '../ideas/ideas.query';

export async function list(ideaId: string, userId?: string) {
  await access(ideaId, userId);
  return prisma.suggestion.findMany({ where: { ideaId }, orderBy: { createdAt: 'desc' }, include: { author: person } });
}
export async function create(ideaId: string, userId: string, input: z.output<typeof suggestionSchema>) {
  const { idea } = await memberAccess(ideaId, userId);
  assertActive(idea);
  const row = await prisma.$transaction(async (tx) => {
    const s = await tx.suggestion.create({ data: { ...input, ideaId, authorId: userId } });
    await record(tx, ideaId, userId, 'SUGGESTION_ADDED', { suggestionId: s.id, title: s.title });
    return s;
  });
  emitIdea(ideaId, 'suggestion:created');
  await notify({ recipients: await memberIds(ideaId, ['OWNER', 'MODERATOR']), actorId: userId, ideaId, type: 'SUGGESTION', message: `suggested “${row.title}” for “${idea.title}”`, targetType: 'suggestion', targetId: row.id });
  return row;
}
async function load(id: string, userId: string) {
  const s = await prisma.suggestion.findUnique({ where: { id } });
  if (!s) throw notFound('Suggestion');
  const { idea, role } = await memberAccess(s.ideaId, userId);
  assertActive(idea);
  return { s, idea, role };
}
export async function edit(id: string, userId: string, input: z.output<typeof suggestionSchema>) {
  const { s } = await load(id, userId);
  if (s.authorId !== userId) throw forbidden('You can only edit your own suggestions');
  if (s.status !== 'PENDING') throw forbidden('A reviewed suggestion can no longer be edited');
  await prisma.suggestion.update({ where: { id }, data: input });
  emitIdea(s.ideaId, 'suggestion:updated');
}
export async function setStatus(id: string, userId: string, status: SuggestionStatus) {
  const { s, idea, role } = await load(id, userId);
  if (!isStaff(role)) throw forbidden('Only the owner or a moderator can review suggestions');
  await prisma.$transaction(async (tx) => {
    await tx.suggestion.update({ where: { id }, data: { status } });
    await record(tx, s.ideaId, userId, 'SUGGESTION_STATUS', { suggestionId: id, title: s.title, status });
  });
  emitIdea(s.ideaId, 'suggestion:updated');
  if (status === 'ACCEPTED' || status === 'REJECTED') {
    await notify({ recipients: [s.authorId], actorId: userId, ideaId: s.ideaId, type: 'SUGGESTION_STATUS', message: `${status.toLowerCase()} your suggestion “${s.title}” on “${idea.title}”`, targetType: 'suggestion', targetId: id });
  }
}
export async function remove(id: string, userId: string) {
  const { s, role } = await load(id, userId);
  if (s.authorId !== userId && !isStaff(role)) throw forbidden();
  await prisma.suggestion.delete({ where: { id } });
  emitIdea(s.ideaId, 'suggestion:updated');
}
