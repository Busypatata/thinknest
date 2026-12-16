import { prisma } from '../../config/db';
import { handle, ok, uid } from '../../utils/http';
import { inspect, store } from '../../utils/storage';
import { selfView } from '../auth/auth.service';
import * as s from './users.service';

export const profile = handle(async (req, res) => ok(res, await s.publicProfile(req.params.username, req.user?.id)));
export const update = handle(async (req, res) => ok(res, await s.updateProfile(uid(req), req.body), 'Profile saved'));
export const avatar = handle(async (req, res) => {
  const { file, ext } = inspect(req.file, true);
  const saved = await store(file.buffer, ext, 'public');
  ok(res, selfView(await prisma.user.update({ where: { id: uid(req) }, data: { avatarUrl: saved.url } })), 'Photo updated');
});
export const password = handle(async (req, res) => { await s.changePassword(uid(req), req.user!.sessionId, req.body.currentPassword, req.body.password); ok(res, null, 'Password changed'); });
export const email = handle(async (req, res) => { await s.requestEmailChange(uid(req), req.body.email, req.body.password); ok(res, null, 'Check your new inbox to confirm the change'); });
export const preferences = handle(async (req, res) => ok(res, selfView(await prisma.user.update({ where: { id: uid(req) }, data: req.body })), 'Preferences saved'));
export const remove = handle(async (req, res) => { await s.deleteAccount(uid(req), req.body.password); res.status(204).end(); });
