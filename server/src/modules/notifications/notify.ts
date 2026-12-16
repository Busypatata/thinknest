import type { NOTIFICATION_TYPES } from '@thinknest/shared';
import { prisma } from '../../config/db';
import { env } from '../../config/env';
import { emitUser } from '../../socket';
import { sendMail } from '../../utils/mail';

export const actorSelect = { select: { id: true, fullName: true, username: true, avatarUrl: true } };

interface Notice {
  recipients: string[]; actorId: string; ideaId: string; type: (typeof NOTIFICATION_TYPES)[number];
  message: string; targetType: string; targetId: string;
}

/** Persists notifications first, then delivers them. Call after the triggering write has committed. */
export async function notify({ recipients, ...notice }: Notice) {
  try {
    const ids = [...new Set(recipients)].filter((id) => id !== notice.actorId);
    if (!ids.length) return;
    const users = await prisma.user.findMany({ where: { id: { in: ids }, deletedAt: null } });
    for (const user of users) {
      if (notice.type !== 'INVITATION' && user.mutedTypes.includes(notice.type)) continue;
      const row = await prisma.notification.create({ data: { ...notice, recipientId: user.id }, include: { actor: actorSelect } });
      emitUser(user.id, 'notification:created', row);
      if (user.emailNotifications) void sendMail(user.email, `ThinkNest: ${row.actor?.fullName} ${notice.message}`, `${row.actor?.fullName} ${notice.message}\n\n${env.clientUrl}/notifications`);
    }
  } catch (err) {
    // The action already succeeded; a notification failure must not report it as failed.
    console.error('Notification failed:', err);
  }
}

export const memberIds = async (ideaId: string, roles?: ('OWNER' | 'MODERATOR' | 'COLLABORATOR')[]) =>
  (await prisma.ideaMember.findMany({ where: { ideaId, ...(roles ? { role: { in: roles } } : {}) }, select: { userId: true } })).map((m) => m.userId);
