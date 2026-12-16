import { handle, ok, str, uid } from '../../utils/http';
import * as s from './versions.service';
import { writeProposalPdf } from './proposal.pdf';

export const list = handle(async (req, res) => ok(res, await s.list(req.params.id, req.user?.id)));
export const get = handle(async (req, res) => ok(res, await s.get(req.params.id, req.params.versionId, req.user?.id)));
export const compare = handle(async (req, res) => ok(res, await s.compare(req.params.id, str(req.query.from), str(req.query.to), req.user?.id)));
export const publish = handle(async (req, res) => ok(res, await s.publish(req.params.id, uid(req), req.body, false), 'Version published', 201));
export const finalize = handle(async (req, res) => ok(res, await s.publish(req.params.id, uid(req), req.body, true), 'Idea finalized', 201));
export const proposal = handle(async (req, res) => ok(res, await s.proposal(req.params.id, req.user?.id)));
export const pdf = handle(async (req, res) => {
  const data = await s.proposal(req.params.id, req.user?.id);
  const name = data.snapshot.title.replace(/[^\w-]+/g, '-').slice(0, 60) || 'proposal';
  res.type('application/pdf').attachment(`${name}-v${data.versionNumber}.pdf`);
  writeProposalPdf(data, res);
});
