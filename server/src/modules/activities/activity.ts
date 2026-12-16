import type { Prisma } from '@prisma/client';
import { prisma, type Tx } from '../../config/db';

/** Records a workspace event and marks the idea as recently updated. */
export async function record(tx: Tx, ideaId: string, actorId: string, activityType: string, metadata: Prisma.InputJsonObject = {}) {
  await tx.activity.create({ data: { ideaId, actorId, activityType, metadata } });
  await tx.idea.update({ where: { id: ideaId }, data: { updatedAt: new Date() } });
}
export const activityInclude = {
  actor: { select: { id: true, fullName: true, username: true, avatarUrl: true } },
  idea: { select: { id: true, title: true } },
};
export const listActivities = (ideaId: string, take = 30) =>
  prisma.activity.findMany({ where: { ideaId }, orderBy: { createdAt: 'desc' }, take, include: activityInclude });
