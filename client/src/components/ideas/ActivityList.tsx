import { Link } from 'react-router-dom';
import { Avatar } from '../common/ui';
import { ago, label } from '../../utils/format';
import type { Activity } from '../../types';

export function describe(a: Activity) {
  const m = a.metadata;
  const text: Record<string, string> = {
    IDEA_CREATED: 'started the idea', IDEA_UPDATED: 'updated the draft', IDEA_ARCHIVED: 'archived the idea', IDEA_REOPENED: 'reopened the idea',
    IDEA_FINALIZED: 'finalized the idea', MEMBER_JOINED: 'joined the collaboration', MEMBER_LEFT: 'left the collaboration', MEMBER_REMOVED: 'removed a member',
    ROLE_CHANGED: 'changed a member role', OWNERSHIP_TRANSFERRED: 'transferred ownership', COMMENT_ADDED: 'commented',
    SUGGESTION_ADDED: `suggested “${m.title}”`, SUGGESTION_STATUS: `marked “${m.title}” ${label(m.status ?? '').toLowerCase()}`,
    FEATURE_ADDED: `proposed “${m.title}”`, FEATURE_UPDATED: `edited “${m.title}”`, FEATURE_STATUS: `marked “${m.title}” ${label(m.status ?? '').toLowerCase()}`,
    VOTE_CAST: `voted for “${m.title}”`, VERSION_PUBLISHED: `published version ${m.versionNumber}`,
  };
  return text[a.activityType] ?? 'made a change';
}

export function ActivityList({ items, showIdea = true }: { items: Activity[]; showIdea?: boolean }) {
  return (
    <ul className="divide-y divide-line">
      {items.map((a) => (
        <li key={a.id} className="flex gap-3 py-3">
          <Avatar person={a.actor} size={32} />
          <p className="min-w-0 flex-1 text-sm">
            <Link to={`/profile/${a.actor.username}`} className="font-semibold hover:text-accent">{a.actor.fullName}</Link>{' '}{describe(a)}
            {showIdea && <> in <Link className="link" to={`/workspace/${a.idea.id}`}>{a.idea.title}</Link></>}
            <span className="block text-xs text-muted">{ago(a.createdAt)}</span>
          </p>
        </li>
      ))}
    </ul>
  );
}
