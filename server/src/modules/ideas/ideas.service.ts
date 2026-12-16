import type { z } from 'zod';
import type { createIdeaSchema, updateIdeaSchema } from '@thinknest/shared';
import { prisma, type Tx } from '../../config/db';
import { conflict } from '../../utils/http';
import { record } from '../activities/activity';
import { emitIdea, resetIdeaRoom } from '../../socket';
import { access, assertActive, ownerAccess } from './access';
import { person } from './ideas.query';
import { buildSnapshot } from '../versions/snapshot';

async function setTags(tx: Tx, ideaId: string, names: string[]) {
  await tx.ideaTag.deleteMany({ where: { ideaId } });
  for (const name of new Set(names)) {
    const tag = await tx.tag.upsert({ where: { name }, create: { name }, update: {} });
    await tx.ideaTag.create({ data: { ideaId, tagId: tag.id } });
  }
}

export async function createIdea(userId: string, { features, tags, ...fields }: z.output<typeof createIdeaSchema>) {
  return prisma.$transaction(async (tx) => {
    const idea = await tx.idea.create({ data: { ...fields, ownerId: userId, members: { create: { userId, role: 'OWNER' } } } });
    await setTags(tx, idea.id, tags);
    for (const f of features) await tx.feature.create({ data: { ...f, ideaId: idea.id, proposedBy: userId } });
    const snapshot = await buildSnapshot(tx, idea.id);
    await tx.ideaVersion.create({ data: { ideaId: idea.id, authorId: userId, versionNumber: '0.1', title: 'Original idea', changeSummary: 'The idea as first shared', snapshot } });
    await record(tx, idea.id, userId, 'IDEA_CREATED');
    return idea;
  });
}

export async function getIdea(ideaId: string, userId?: string) {
  const { role } = await access(ideaId, userId);
  const [idea, voteCount, bookmark, final] = await Promise.all([
    prisma.idea.findUniqueOrThrow({
      where: { id: ideaId },
      include: { owner: person, tags: { include: { tag: true } }, _count: { select: { members: true, suggestions: true, features: true, versions: true, comments: { where: { deletedAt: null } } } } },
    }),
    prisma.featureVote.count({ where: { feature: { ideaId } } }),
    userId ? prisma.bookmark.findUnique({ where: { userId_ideaId: { userId, ideaId } } }) : null,
    prisma.ideaVersion.findFirst({ where: { ideaId, isFinal: true }, select: { id: true } }),
  ]);
  const { _count, tags, ...rest } = idea;
  return { ...rest, tags: tags.map((t) => t.tag.name), counts: { ..._count, votes: voteCount }, viewerRole: role, bookmarked: !!bookmark, hasProposal: !!final };
}

export async function updateIdea(ideaId: string, userId: string, { tags, ...fields }: z.output<typeof updateIdeaSchema>) {
  const { idea } = await ownerAccess(ideaId, userId);
  assertActive(idea);
  await prisma.$transaction(async (tx) => {
    await tx.idea.update({ where: { id: ideaId }, data: fields });
    if (tags) await setTags(tx, ideaId, tags);
    await record(tx, ideaId, userId, 'IDEA_UPDATED');
  });
  if (fields.visibility === 'PRIVATE' && idea.visibility === 'PUBLIC') resetIdeaRoom(ideaId);
  emitIdea(ideaId, 'idea:updated');
}

/** Ideas with published history are archived so the record survives; untouched ones are removed. */
export async function deleteIdea(ideaId: string, userId: string) {
  await ownerAccess(ideaId, userId);
  const versions = await prisma.ideaVersion.count({ where: { ideaId } });
  if (versions > 1) {
    await prisma.$transaction(async (tx) => {
      await tx.idea.update({ where: { id: ideaId }, data: { status: 'ARCHIVED' } });
      await record(tx, ideaId, userId, 'IDEA_ARCHIVED');
    });
    return 'archived' as const;
  }
  await prisma.idea.delete({ where: { id: ideaId } });
  resetIdeaRoom(ideaId);
  return 'deleted' as const;
}

export async function reopenIdea(ideaId: string, userId: string) {
  const { idea } = await ownerAccess(ideaId, userId);
  if (idea.status === 'ACTIVE') throw conflict('This idea is already open');
  await prisma.$transaction(async (tx) => {
    await tx.idea.update({ where: { id: ideaId }, data: { status: 'ACTIVE', stage: 'REFINING' } });
    await record(tx, ideaId, userId, 'IDEA_REOPENED');
  });
  emitIdea(ideaId, 'idea:updated');
}
