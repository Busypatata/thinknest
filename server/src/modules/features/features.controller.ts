import { handle, ok, uid } from '../../utils/http';
import * as s from './features.service';

export const list = handle(async (req, res) => ok(res, await s.list(req.params.id, req.user?.id)));
export const create = handle(async (req, res) => ok(res, await s.create(req.params.id, uid(req), req.body), 'Feature added', 201));
export const update = handle(async (req, res) => { await s.update(req.params.id, uid(req), req.body); ok(res, null, 'Feature updated'); });
export const remove = handle(async (req, res) => { await s.remove(req.params.id, uid(req)); ok(res, null, 'Feature deleted'); });
export const vote = handle(async (req, res) => ok(res, await s.vote(req.params.id, uid(req)), 'Vote saved', 201));
export const unvote = handle(async (req, res) => ok(res, await s.unvote(req.params.id, uid(req)), 'Vote removed'));
