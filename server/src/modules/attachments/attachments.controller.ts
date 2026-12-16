import { prisma } from '../../config/db';
import { conflict, forbidden, handle, notFound, ok, uid } from '../../utils/http';
import { discard, fetchPrivate, inspect, store } from '../../utils/storage';
import { access, assertActive, memberAccess } from '../ideas/access';
import { person } from '../ideas/ideas.query';

export const list = handle(async (req, res) => {
  await access(req.params.id, req.user?.id);
  const rows = await prisma.attachment.findMany({ where: { ideaId: req.params.id }, orderBy: { createdAt: 'desc' }, include: { uploader: person } });
  ok(res, rows.map(({ storageKey: _k, url: _u, ...a }) => a));
});
export const create = handle(async (req, res) => {
  const { idea } = await memberAccess(req.params.id, uid(req));
  assertActive(idea);
  if ((await prisma.attachment.count({ where: { ideaId: idea.id } })) >= 20) throw conflict('An idea can hold up to 20 attachments');
  const { file, mime, ext } = inspect(req.file);
  const saved = await store(file.buffer, ext, 'private');
  const row = await prisma.attachment.create({ data: { ideaId: idea.id, uploaderId: uid(req), fileName: file.originalname.replace(/[^\w. ()-]+/g, '_').slice(-100), mimeType: mime, size: file.size, url: saved.url, storageKey: saved.key } });
  ok(res, { id: row.id }, 'File attached', 201);
});
export const download = handle(async (req, res) => {
  const a = await prisma.attachment.findUnique({ where: { id: req.params.id } });
  if (!a) throw notFound('Attachment');
  await access(a.ideaId, req.user?.id);
  const data = await fetchPrivate(a.storageKey);
  res.type(a.mimeType).attachment(a.fileName).send(data);
});
export const remove = handle(async (req, res) => {
  const a = await prisma.attachment.findUnique({ where: { id: req.params.id } });
  if (!a) throw notFound('Attachment');
  const { role } = await memberAccess(a.ideaId, uid(req));
  if (a.uploaderId !== uid(req) && role !== 'OWNER') throw forbidden();
  await prisma.attachment.delete({ where: { id: a.id } });
  await discard(a.storageKey);
  ok(res, null, 'Attachment removed');
});
