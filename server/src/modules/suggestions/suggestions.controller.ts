import { handle, ok, uid } from '../../utils/http';
import * as s from './suggestions.service';

export const list = handle(async (req, res) => ok(res, await s.list(req.params.id, req.user?.id)));
export const create = handle(async (req, res) => ok(res, await s.create(req.params.id, uid(req), req.body), 'Suggestion submitted', 201));
export const edit = handle(async (req, res) => { await s.edit(req.params.id, uid(req), req.body); ok(res, null, 'Suggestion updated'); });
export const status = handle(async (req, res) => { await s.setStatus(req.params.id, uid(req), req.body.status); ok(res, null, 'Status updated'); });
export const remove = handle(async (req, res) => { await s.remove(req.params.id, uid(req)); ok(res, null, 'Suggestion deleted'); });
