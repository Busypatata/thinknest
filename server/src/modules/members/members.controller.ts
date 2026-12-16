import { handle, ok, uid } from '../../utils/http';
import * as s from './members.service';

export const list = handle(async (req, res) => ok(res, await s.list(req.params.id, req.user?.id)));
export const join = handle(async (req, res) => { await s.join(req.params.id, uid(req)); ok(res, null, 'You joined the collaboration', 201); });
export const leave = handle(async (req, res) => { await s.leave(req.params.id, uid(req)); ok(res, null, 'You left the collaboration'); });
export const setRole = handle(async (req, res) => { await s.setRole(req.params.id, uid(req), req.params.userId, req.body.role); ok(res, null, 'Role updated'); });
export const remove = handle(async (req, res) => { await s.remove(req.params.id, uid(req), req.params.userId); ok(res, null, 'Member removed'); });
export const transfer = handle(async (req, res) => { await s.transfer(req.params.id, uid(req), req.body.userId); ok(res, null, 'Ownership transferred'); });
export const invite = handle(async (req, res) => { await s.invite(req.params.id, uid(req), req.body.identifier); ok(res, null, 'Invitation sent', 201); });
export const preview = handle(async (req, res) => ok(res, await s.preview(req.params.token, uid(req))));
export const accept = handle(async (req, res) => ok(res, await s.accept(req.params.token, uid(req)), 'Invitation accepted'));
