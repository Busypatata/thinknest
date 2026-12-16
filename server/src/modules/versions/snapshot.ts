import type { Snapshot } from '@thinknest/shared';
import type { Prisma } from '@prisma/client';
import type { Tx } from '../../config/db';

/** Copies the idea as it is now. featureIds omitted means "every feature" (the original 0.1). */
export async function buildSnapshot(tx: Tx, ideaId: string, featureIds?: string[]): Promise<Prisma.InputJsonObject> {
  const idea = await tx.idea.findUniqueOrThrow({
    where: { id: ideaId },
    include: {
      tags: { include: { tag: true } },
      features: { where: featureIds ? { id: { in: featureIds } } : {}, orderBy: { createdAt: 'asc' } },
      members: { orderBy: { joinedAt: 'asc' } },
      suggestions: { where: { category: 'TECHNICAL', status: { in: ['ACCEPTED', 'IMPLEMENTED'] } } },
    },
  });
  const snapshot: Snapshot = {
    title: idea.title, shortDescription: idea.shortDescription, problemStatement: idea.problemStatement,
    proposedSolution: idea.proposedSolution, targetAudience: idea.targetAudience, objectives: idea.objectives,
    category: idea.category, tags: idea.tags.map((t) => t.tag.name).sort(),
    features: idea.features.map((f) => ({ id: f.id, title: f.title, description: f.description })),
    contributors: idea.members.map((m) => ({ userId: m.userId, role: m.role })),
    technicalSuggestions: idea.suggestions.map((s) => ({ title: s.title, description: s.description })),
  };
  return snapshot as unknown as Prisma.InputJsonObject;
}
