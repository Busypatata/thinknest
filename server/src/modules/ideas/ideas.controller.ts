import { handle, ok, pageOf, str, uid } from '../../utils/http';
import { access } from './access';
import { listActivities } from '../activities/activity';
import { explore } from './ideas.query';
import * as service from './ideas.service';

export const list = handle(async (req, res) => ok(res, await explore({
  ...pageOf(req, 9), q: str(req.query.q).trim(), category: str(req.query.category), stage: str(req.query.stage), tag: str(req.query.tag), sort: str(req.query.sort),
}, req.user?.id)));
export const create = handle(async (req, res) => {
  const idea = await service.createIdea(uid(req), req.body);
  ok(res, { id: idea.id, title: idea.title, currentVersion: idea.currentVersion }, 'Idea published', 201);
});
export const get = handle(async (req, res) => ok(res, await service.getIdea(req.params.id, req.user?.id)));
export const update = handle(async (req, res) => { await service.updateIdea(req.params.id, uid(req), req.body); ok(res, null, 'Idea updated'); });
export const remove = handle(async (req, res) => {
  const outcome = await service.deleteIdea(req.params.id, uid(req));
  ok(res, { outcome }, outcome === 'archived' ? 'Idea archived; its history is preserved' : 'Idea deleted');
});
export const reopen = handle(async (req, res) => { await service.reopenIdea(req.params.id, uid(req)); ok(res, null, 'Idea reopened'); });
export const activities = handle(async (req, res) => { await access(req.params.id, req.user?.id); ok(res, await listActivities(req.params.id)); });
