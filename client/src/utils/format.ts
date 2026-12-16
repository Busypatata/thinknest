import { format, formatDistanceToNow } from 'date-fns';
import type { Notice } from '../types';

export const ago = (d: string) => formatDistanceToNow(new Date(d), { addSuffix: true });
export const day = (d: string) => format(new Date(d), 'd MMM yyyy');
export const label = (v: string) => v.charAt(0) + v.slice(1).toLowerCase().replace(/_/g, ' ');
export const STAGE_LABEL: Record<string, string> = { CONCEPT: 'Fresh concept', FEEDBACK: 'Gathering feedback', REFINING: 'Refining', FINAL: 'Final proposal' };

export function noticeLink(n: Notice) {
  if (n.targetType === 'invitation') return `/invitations/${n.targetId}`;
  const tab: Record<string, string> = { comment: 'discussion', suggestion: 'suggestions', feature: 'features', member: 'contributors', version: 'versions' };
  return `/workspace/${n.ideaId}?tab=${tab[n.targetType] ?? 'overview'}`;
}
