import { handle, ok, pageOf, str, uid } from '../../utils/http';
import * as s from './comments.service';

export const list = handle(async (req, res) => {
  const { skip, size } = pageOf(req, 10);
  ok(res, await s.list(req.params.id, req.user?.id, str(req.query.sort), skip, size));
});
export const create = handle(async (req, res) => ok(res, await s.create(req.params.id, uid(req), req.body.content, req.body.parentId), 'Comment posted', 201));
export const edit = handle(async (req, res) => { await s.edit(req.params.id, uid(req), req.body.content); ok(res, null, 'Comment updated'); });
export const remove = handle(async (req, res) => { await s.remove(req.params.id, uid(req)); ok(res, null, 'Comment deleted'); });
