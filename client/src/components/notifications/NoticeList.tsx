import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { send } from '../../api/client';
import { Avatar } from '../common/ui';
import { ago, noticeLink } from '../../utils/format';
import type { Notice } from '../../types';

export function NoticeList({ items, onOpen }: { items: Notice[]; onOpen?: () => void }) {
  const queryClient = useQueryClient();
  const open = (n: Notice) => {
    onOpen?.();
    if (!n.isRead) void send('patch', `/notifications/${n.id}/read`).then(() => queryClient.invalidateQueries({ queryKey: ['notifications'] })).catch(() => {});
  };
  return (
    <ul className="divide-y divide-line">
      {items.map((n) => (
        <li key={n.id}>
          <Link to={noticeLink(n)} onClick={() => open(n)} className={`flex items-start gap-3 rounded-xl px-3 py-3 text-sm hover:bg-accent-faint ${n.isRead ? '' : 'bg-accent-faint'}`}>
            <Avatar person={n.actor ?? undefined} size={32} />
            <span className="min-w-0 flex-1"><b className="font-semibold">{n.actor?.fullName ?? 'Deleted user'}</b> {n.message}<span className="block text-xs text-muted">{ago(n.createdAt)}</span></span>
            {!n.isRead && <span aria-label="Unread" className="mt-2 h-2 w-2 shrink-0 rounded-full bg-accent" />}
          </Link>
        </li>
      ))}
    </ul>
  );
}
