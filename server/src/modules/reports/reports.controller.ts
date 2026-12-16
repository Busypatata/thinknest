import { prisma } from '../../config/db';
import { conflict, forbidden, handle, notFound, ok, uid } from '../../utils/http';
import { access, isStaff } from '../ideas/access';
import { person } from '../ideas/ideas.query';

export const create = handle(async (req, res) => {
  const ideaId = req.params.id;
  await access(ideaId, uid(req));
  const { targetType, targetId, reason } = req.body as { targetType: 'comment' | 'suggestion' | 'feature'; targetId: string; reason: string };
  const where = { id: targetId, ideaId };
  const exists = targetType === 'comment' ? await prisma.comment.findFirst({ where }) : targetType === 'suggestion' ? await prisma.suggestion.findFirst({ where }) : await prisma.feature.findFirst({ where });
  if (!exists) throw notFound('Content');
  if (await prisma.report.findUnique({ where: { reporterId_targetType_targetId: { reporterId: uid(req), targetType, targetId } } })) throw conflict('You have already reported this');
  await prisma.report.create({ data: { ideaId, reporterId: uid(req), targetType, targetId, reason } });
  ok(res, null, 'Report sent to the idea moderators', 201);
});

export const list = handle(async (req, res) => {
  const { role } = await access(req.params.id, uid(req));
  if (!isStaff(role)) throw forbidden();
  const rows = await prisma.report.findMany({ where: { ideaId: req.params.id, status: 'OPEN' }, include: { reporter: person }, orderBy: { createdAt: 'asc' } });
  const items = await Promise.all(rows.map(async (r) => {
    let excerpt = '';
    if (r.targetType === 'comment') excerpt = (await prisma.comment.findUnique({ where: { id: r.targetId } }))?.content ?? '';
    else if (r.targetType === 'suggestion') excerpt = (await prisma.suggestion.findUnique({ where: { id: r.targetId } }))?.title ?? '';
    else excerpt = (await prisma.feature.findUnique({ where: { id: r.targetId } }))?.title ?? '';
    return { ...r, excerpt: excerpt.slice(0, 200) };
  }));
  ok(res, items);
});

export const resolve = handle(async (req, res) => {
  const report = await prisma.report.findUnique({ where: { id: req.params.id } });
  if (!report) throw notFound('Report');
  const { role } = await access(report.ideaId, uid(req));
  if (!isStaff(role)) throw forbidden();
  await prisma.report.update({ where: { id: report.id }, data: { status: req.body.status } });
  ok(res, null, 'Report closed');
});
