import { handle, notFound, ok, pageOf, str, uid } from '../../utils/http';
import { prisma } from '../../config/db';
import { actorSelect } from './notify';

export const list = handle(async (req, res) => {
  const { page, size, skip } = pageOf(req, 15);
  const type = str(req.query.type);
  const where = { recipientId: uid(req), ...(type ? { type: { in: type.split(',') } } : {}) };
  const [items, total, unread] = await Promise.all([
    prisma.notification.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: size, include: { actor: actorSelect } }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { recipientId: uid(req), isRead: false } }),
  ]);
  ok(res, { items, total, unread, page, pages: Math.ceil(total / size) });
});
export const readAll = handle(async (req, res) => {
  await prisma.notification.updateMany({ where: { recipientId: uid(req), isRead: false }, data: { isRead: true } });
  ok(res, null, 'All notifications marked as read');
});
export const read = handle(async (req, res) => {
  const changed = await prisma.notification.updateMany({ where: { id: req.params.id, recipientId: uid(req) }, data: { isRead: true } });
  if (!changed.count) throw notFound('Notification');
  ok(res, null);
});
