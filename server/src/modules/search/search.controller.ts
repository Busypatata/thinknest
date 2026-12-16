import { CATEGORIES } from '@thinknest/shared';
import { prisma } from '../../config/db';
import { handle, ok, str, uid } from '../../utils/http';
import { explore, cards, person } from '../ideas/ideas.query';
import { activityInclude } from '../activities/activity';

export const search = handle(async (req, res) => {
  const q = str(req.query.q).trim().slice(0, 80);
  if (!q) return ok(res, { ideas: [], users: [], categories: [], tags: [] });
  const contains = { contains: q, mode: 'insensitive' as const };
  const [ideas, users, tags] = await Promise.all([
    explore({ q, page: 1, size: 12, skip: 0 }, req.user?.id),
    prisma.user.findMany({ where: { deletedAt: null, publicProfile: true, OR: [{ fullName: contains }, { username: contains }] }, select: person.select, take: 12 }),
    prisma.tag.findMany({ where: { name: contains, ideas: { some: { idea: { visibility: 'PUBLIC', status: { not: 'ARCHIVED' } } } } }, take: 20, select: { name: true } }),
  ]);
  ok(res, { ideas: ideas.items, users, tags: tags.map((t) => t.name), categories: CATEGORIES.filter((c) => c.toLowerCase().includes(q.toLowerCase())) });
});

export const dashboard = handle(async (req, res) => {
  const userId = uid(req);
  const [ideasCreated, activeCollaborations, suggestionsReceived, votesReceived, activity, mine, collabs] = await Promise.all([
    prisma.idea.count({ where: { ownerId: userId } }),
    prisma.ideaMember.count({ where: { userId, role: { not: 'OWNER' }, idea: { status: 'ACTIVE' } } }),
    prisma.suggestion.count({ where: { idea: { ownerId: userId }, authorId: { not: userId } } }),
    prisma.featureVote.count({ where: { feature: { proposedBy: userId }, userId: { not: userId } } }),
    prisma.activity.findMany({ where: { idea: { members: { some: { userId } } } }, orderBy: { createdAt: 'desc' }, take: 10, include: activityInclude }),
    prisma.idea.findMany({ where: { ownerId: userId, status: { not: 'ARCHIVED' } }, orderBy: { updatedAt: 'desc' }, take: 4, select: { id: true } }),
    prisma.ideaMember.findMany({ where: { userId, role: { not: 'OWNER' } }, orderBy: { idea: { updatedAt: 'desc' } }, take: 4, select: { ideaId: true } }),
  ]);
  ok(res, {
    stats: { ideasCreated, activeCollaborations, suggestionsReceived, votesReceived }, activity,
    myIdeas: await cards(mine.map((i) => i.id), userId), collaborations: await cards(collabs.map((m) => m.ideaId), userId),
  });
});

const myList = (where: (userId: string) => object) => handle(async (req, res) => {
  const userId = uid(req);
  const rows = await prisma.idea.findMany({ where: where(userId), orderBy: { updatedAt: 'desc' }, take: 100, select: { id: true } });
  ok(res, await cards(rows.map((r) => r.id), userId));
});
export const myIdeas = myList((userId) => ({ ownerId: userId }));
export const myCollaborations = myList((userId) => ({ members: { some: { userId, role: { not: 'OWNER' } } } }));
