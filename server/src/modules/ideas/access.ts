import type { MemberRole } from '@prisma/client';
import { prisma } from '../../config/db';
import { conflict, forbidden, notFound } from '../../utils/http';

/** Loads an idea the viewer may see. Private ideas look non-existent to outsiders. */
export async function access(ideaId: string, userId?: string) {
  const idea = await prisma.idea.findUnique({ where: { id: ideaId } });
  if (!idea) throw notFound('Idea');
  const membership = userId ? await prisma.ideaMember.findUnique({ where: { ideaId_userId: { ideaId, userId } } }) : null;
  if (idea.visibility === 'PRIVATE' && !membership) throw notFound('Idea');
  return { idea, role: (membership?.role ?? null) as MemberRole | null };
}
export async function memberAccess(ideaId: string, userId: string) {
  const a = await access(ideaId, userId);
  if (!a.role) throw forbidden('Join this collaboration to take part');
  return { idea: a.idea, role: a.role };
}
export async function ownerAccess(ideaId: string, userId: string) {
  const a = await access(ideaId, userId);
  if (a.role !== 'OWNER') throw forbidden('Only the idea owner can do that');
  return a;
}
export const isStaff = (role: MemberRole | null) => role === 'OWNER' || role === 'MODERATOR';
export function assertActive(idea: { status: string }) {
  if (idea.status !== 'ACTIVE') throw conflict(`This idea is ${idea.status.toLowerCase()} and read-only. The owner can reopen it.`);
}
