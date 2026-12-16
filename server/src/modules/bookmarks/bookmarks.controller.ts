import { prisma } from '../../config/db';
import { conflict, handle, ok, pageOf, str, uid } from '../../utils/http';
import { access } from '../ideas/access';
import { cards } from '../ideas/ideas.query';

export const list = handle(async (req, res) => {
  const { page, size, skip } = pageOf(req, 9);
  const userId = uid(req);
  const where = { userId, idea: { OR: [{ visibility: 'PUBLIC' as const }, { members: { some: { userId } } }] } };
  const [rows, total] = await Promise.all([
    prisma.bookmark.findMany({ where, orderBy: { createdAt: str(req.query.sort) === 'oldest' ? 'asc' : 'desc' }, skip, take: size }),
    prisma.bookmark.count({ where }),
  ]);
  ok(res, { items: await cards(rows.map((r) => r.ideaId), userId), total, page, pages: Math.ceil(total / size) });
});
export const add = handle(async (req, res) => {
  await access(req.params.id, uid(req));
  const key = { userId: uid(req), ideaId: req.params.id };
  if (await prisma.bookmark.findUnique({ where: { userId_ideaId: key } })) throw conflict('Already bookmarked');
  await prisma.bookmark.create({ data: key });
  ok(res, null, 'Saved to bookmarks', 201);
});
export const remove = handle(async (req, res) => {
  await prisma.bookmark.deleteMany({ where: { userId: uid(req), ideaId: req.params.id } });
  ok(res, null, 'Removed from bookmarks');
});
