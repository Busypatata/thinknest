import { prisma } from '../../config/db';
import { conflict, forbidden, notFound } from '../../utils/http';
import { record } from '../activities/activity';
import { memberIds, notify } from '../notifications/notify';
import { emitIdea } from '../../socket';
import { access, isStaff, memberAccess } from '../ideas/access';
import { person } from '../ideas/ideas.query';

type Row = { id: string; parentId: string | null; content: string; createdAt: Date; updatedAt: Date; deletedAt: Date | null; author: object };
const view = (c: Row) => ({
  id: c.id, parentId: c.parentId, createdAt: c.createdAt, author: c.author, deleted: !!c.deletedAt,
  content: c.deletedAt ? '' : c.content, edited: !c.deletedAt && c.updatedAt.getTime() - c.createdAt.getTime() > 1000,
});

export async function list(ideaId: string, userId: string | undefined, sort: string, skip: number, size: number) {
  await access(ideaId, userId);
  const where = { ideaId, parentId: null };
  const [rows, total] = await Promise.all([
    prisma.comment.findMany({ where, orderBy: { createdAt: sort === 'oldest' ? 'asc' : 'desc' }, skip, take: size, include: { author: person, replies: { orderBy: { createdAt: 'asc' }, include: { author: person } } } }),
    prisma.comment.count({ where }),
  ]);
  return { items: rows.map((c) => ({ ...view(c), replies: c.replies.map(view) })), total, pages: Math.ceil(total / size) };
}

export async function create(ideaId: string, userId: string, content: string, parentId?: string | null) {
  const { idea } = await memberAccess(ideaId, userId);
  if (idea.status === 'ARCHIVED') throw conflict('Archived ideas are read-only');
  const parent = parentId ? await prisma.comment.findFirst({ where: { id: parentId, ideaId, deletedAt: null } }) : null;
  if (parentId && !parent) throw notFound('Comment');
  // One level of nesting: replying to a reply attaches to the same thread.
  const rootId = parent ? parent.parentId ?? parent.id : null;
  const comment = await prisma.$transaction(async (tx) => {
    const row = await tx.comment.create({ data: { ideaId, authorId: userId, content, parentId: rootId }, include: { author: person } });
    await record(tx, ideaId, userId, 'COMMENT_ADDED', { commentId: row.id });
    return row;
  });
  emitIdea(ideaId, 'comment:created');
  const base = { actorId: userId, ideaId, targetType: 'comment', targetId: comment.id };
  if (parent) await notify({ ...base, recipients: [parent.authorId].filter(Boolean), type: 'REPLY', message: `replied to your comment on “${idea.title}”` });
  await notify({ ...base, recipients: (await memberIds(ideaId)).filter((id) => id !== parent?.authorId), type: 'COMMENT', message: `commented on “${idea.title}”` });
  return view(comment);
}

async function find(id: string) {
  const c = await prisma.comment.findUnique({ where: { id } });
  if (!c || c.deletedAt) throw notFound('Comment');
  return c;
}
export async function edit(id: string, userId: string, content: string) {
  const c = await find(id);
  await memberAccess(c.ideaId, userId);
  if (c.authorId !== userId) throw forbidden('You can only edit your own comments');
  await prisma.comment.update({ where: { id }, data: { content } });
  emitIdea(c.ideaId, 'comment:updated');
}
export async function remove(id: string, userId: string) {
  const c = await find(id);
  const { role } = await memberAccess(c.ideaId, userId);
  if (c.authorId !== userId && !isStaff(role)) throw forbidden('You can only delete your own comments');
  await prisma.comment.update({ where: { id }, data: { deletedAt: new Date(), content: '' } });
  emitIdea(c.ideaId, 'comment:updated');
}
