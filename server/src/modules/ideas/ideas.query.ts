import { Prisma } from '@prisma/client';
import { prisma } from '../../config/db';

export const person = { select: { id: true, fullName: true, username: true, avatarUrl: true } };

const cardInclude = {
  owner: person,
  tags: { include: { tag: true } },
  members: { take: 4, orderBy: { joinedAt: 'asc' as const }, include: { user: person } },
  _count: { select: { members: true, suggestions: true, comments: { where: { deletedAt: null } } } },
};

export async function cards(ids: string[], viewerId?: string) {
  if (!ids.length) return [];
  const [ideas, votes, marks] = await Promise.all([
    prisma.idea.findMany({ where: { id: { in: ids } }, include: cardInclude }),
    prisma.$queryRaw<{ ideaId: string; n: number }[]>`SELECT f."ideaId", count(*)::int AS n FROM feature_votes v JOIN features f ON f.id = v."featureId" WHERE f."ideaId"::text IN (${Prisma.join(ids)}) GROUP BY f."ideaId"`,
    viewerId ? prisma.bookmark.findMany({ where: { userId: viewerId, ideaId: { in: ids } }, select: { ideaId: true } }) : [],
  ]);
  return ids.flatMap((id) => {
    const i = ideas.find((x) => x.id === id);
    if (!i) return [];
    return [{
      id: i.id, title: i.title, shortDescription: i.shortDescription, category: i.category, visibility: i.visibility,
      status: i.status, stage: i.stage, currentVersion: i.currentVersion, createdAt: i.createdAt, updatedAt: i.updatedAt,
      owner: i.owner, tags: i.tags.map((t) => t.tag.name), members: i.members.map((m) => m.user),
      contributorCount: i._count.members, suggestionCount: i._count.suggestions, commentCount: i._count.comments,
      voteCount: votes.find((v) => v.ideaId === i.id)?.n ?? 0, bookmarked: marks.some((m) => m.ideaId === i.id),
    }];
  });
}

export interface Filters { q?: string; category?: string; stage?: string; tag?: string; sort?: string; page: number; size: number; skip: number }

/** Public discovery. Sorting uses counts computed from the real rows. */
export async function explore(f: Filters, viewerId?: string) {
  const where = [Prisma.sql`i.visibility = 'PUBLIC'`, Prisma.sql`i.status <> 'ARCHIVED'`];
  if (f.q) {
    const like = `%${f.q.slice(0, 80).replace(/[\\%_]/g, '\\$&')}%`;
    where.push(Prisma.sql`(i.title ILIKE ${like} OR i."shortDescription" ILIKE ${like} OR i."problemStatement" ILIKE ${like} OR i."proposedSolution" ILIKE ${like} OR i.category ILIKE ${like}
      OR EXISTS (SELECT 1 FROM idea_tags it JOIN tags t ON t.id = it."tagId" WHERE it."ideaId" = i.id AND t.name ILIKE ${like}))`);
  }
  if (f.category) where.push(Prisma.sql`i.category = ${f.category}`);
  if (f.stage) where.push(Prisma.sql`i.stage::text = ${f.stage}`);
  if (f.tag) where.push(Prisma.sql`EXISTS (SELECT 1 FROM idea_tags it JOIN tags t ON t.id = it."tagId" WHERE it."ideaId" = i.id AND t.name = ${f.tag})`);
  const comments = Prisma.sql`(SELECT count(*) FROM comments c WHERE c."ideaId" = i.id AND c."deletedAt" IS NULL)`;
  const votes = Prisma.sql`(SELECT count(*) FROM feature_votes v JOIN features ft ON ft.id = v."featureId" WHERE ft."ideaId" = i.id)`;
  const members = Prisma.sql`(SELECT count(*) FROM idea_members m WHERE m."ideaId" = i.id)`;
  const order = {
    updated: Prisma.sql`i."updatedAt"`, discussed: comments, voted: votes, contributors: members,
    popular: Prisma.sql`${comments} + ${votes} + ${members}`,
  }[f.sort ?? ''] ?? Prisma.sql`i."createdAt"`;
  const condition = Prisma.join(where, ' AND ');
  const [rows, count] = await Promise.all([
    prisma.$queryRaw<{ id: string }[]>`SELECT i.id::text AS id FROM ideas i WHERE ${condition} ORDER BY ${order} DESC, i."createdAt" DESC, i.id LIMIT ${f.size} OFFSET ${f.skip}`,
    prisma.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM ideas i WHERE ${condition}`,
  ]);
  return { items: await cards(rows.map((r) => r.id), viewerId), total: count[0].n, page: f.page, pages: Math.ceil(count[0].n / f.size) };
}
