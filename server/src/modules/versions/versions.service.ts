import type { z } from 'zod';
import type { publishSchema, Snapshot } from '@thinknest/shared';
import { prisma } from '../../config/db';
import { AppError, conflict, notFound } from '../../utils/http';
import { record } from '../activities/activity';
import { memberIds, notify } from '../notifications/notify';
import { emitIdea } from '../../socket';
import { access, assertActive, ownerAccess } from '../ideas/access';
import { person } from '../ideas/ideas.query';
import { buildSnapshot } from './snapshot';

export async function list(ideaId: string, userId?: string) {
  await access(ideaId, userId);
  return prisma.ideaVersion.findMany({ where: { ideaId }, orderBy: { createdAt: 'desc' }, select: { id: true, versionNumber: true, title: true, changeSummary: true, notes: true, isFinal: true, createdAt: true, author: person } });
}

/** Names are resolved at read time so a deleted account never leaks from old snapshots. */
export async function withPeople(snapshot: Snapshot) {
  const users = await prisma.user.findMany({ where: { id: { in: snapshot.contributors.map((c) => c.userId) } }, select: person.select });
  return { ...snapshot, contributors: snapshot.contributors.map((c) => ({ ...c, user: users.find((u) => u.id === c.userId) })) };
}

async function load(ideaId: string, versionId: string) {
  const v = /^[0-9a-f-]{36}$/i.test(versionId) ? await prisma.ideaVersion.findFirst({ where: { id: versionId, ideaId }, include: { author: person } }) : null;
  if (!v) throw notFound('Version');
  return v;
}
export async function get(ideaId: string, versionId: string, userId?: string) {
  await access(ideaId, userId);
  const v = await load(ideaId, versionId);
  return { ...v, snapshot: await withPeople(v.snapshot as unknown as Snapshot) };
}

export async function compare(ideaId: string, fromId: string, toId: string, userId?: string) {
  await access(ideaId, userId);
  const [from, to] = await Promise.all([load(ideaId, fromId), load(ideaId, toId)]);
  const a = from.snapshot as unknown as Snapshot; const b = to.snapshot as unknown as Snapshot;
  const keys = ['title', 'shortDescription', 'problemStatement', 'proposedSolution', 'targetAudience', 'objectives', 'category', 'tags'] as const;
  const fields = keys.filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).map((k) => ({ field: k, before: [a[k]].flat().join(', '), after: [b[k]].flat().join(', ') }));
  const has = (s: Snapshot, id: string) => s.features.find((f) => f.id === id);
  return {
    from: from.versionNumber, to: to.versionNumber, fields,
    features: {
      added: b.features.filter((f) => !has(a, f.id)),
      removed: a.features.filter((f) => !has(b, f.id)),
      changed: b.features.filter((f) => { const old = has(a, f.id); return old && (old.title !== f.title || old.description !== f.description); }),
    },
  };
}

export function nextVersion(current: string, final: boolean) {
  const [major, minor] = current.split('.').map(Number);
  return final ? `${major + 1}.0` : `${major}.${minor + 1}`;
}

export async function publish(ideaId: string, userId: string, input: z.output<typeof publishSchema>, final: boolean) {
  const { idea } = await ownerAccess(ideaId, userId);
  assertActive(idea);
  const { expectedVersion, title, changeSummary, notes, featureIds, ...fields } = input;
  const stale = () => conflict('Another version was published while you were working. Review it and try again.');
  if (idea.currentVersion !== expectedVersion) throw stale();
  const ids = [...new Set(featureIds)];
  const approved = await prisma.feature.count({ where: { ideaId, id: { in: ids }, status: { in: ['APPROVED', 'IMPLEMENTED'] } } });
  if (approved !== ids.length) throw new AppError(400, 'Only approved features of this idea can be included');
  const versionNumber = nextVersion(expectedVersion, final);
  const version = await prisma.$transaction(async (tx) => {
    // The conditional update is the lock: only one concurrent publisher can move the version forward.
    const moved = await tx.idea.updateMany({
      where: { id: ideaId, currentVersion: expectedVersion, status: 'ACTIVE' },
      data: { ...fields, currentVersion: versionNumber, ...(final ? { status: 'FINALIZED', stage: 'FINAL' } : {}) },
    });
    if (!moved.count) throw stale();
    const snapshot = await buildSnapshot(tx, ideaId, ids);
    const row = await tx.ideaVersion.create({ data: { ideaId, authorId: userId, versionNumber, title, changeSummary, notes, isFinal: final, snapshot } });
    await record(tx, ideaId, userId, final ? 'IDEA_FINALIZED' : 'VERSION_PUBLISHED', { versionId: row.id, versionNumber });
    return row;
  });
  emitIdea(ideaId, 'version:published');
  await notify({
    recipients: await memberIds(ideaId), actorId: userId, ideaId, type: final ? 'FINALIZED' : 'VERSION',
    message: final ? `finalized “${idea.title}” as version ${versionNumber}` : `published version ${versionNumber} of “${idea.title}”`,
    targetType: 'version', targetId: version.id,
  });
  return { id: version.id, versionNumber };
}

export async function proposal(ideaId: string, userId?: string) {
  await access(ideaId, userId);
  const v = await prisma.ideaVersion.findFirst({ where: { ideaId, isFinal: true }, orderBy: { createdAt: 'desc' }, include: { author: person } });
  if (!v) throw notFound('Proposal (finalize the idea first)');
  return { versionNumber: v.versionNumber, title: v.title, changeSummary: v.changeSummary, notes: v.notes, createdAt: v.createdAt, author: v.author, snapshot: await withPeople(v.snapshot as unknown as Snapshot) };
}
