import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Flag, Pencil, Reply, Trash2 } from 'lucide-react';
import { get } from '../../api/client';
import { Avatar, Button, Confirm, Empty, ErrorState, Field, Pagination, Spinner } from '../../components/common/ui';
import { useAction } from '../../hooks/useAction';
import { useAuth } from '../../contexts/AuthContext';
import { ago } from '../../utils/format';
import { ReportModal } from './Modals';
import type { Comment, Idea, Page } from '../../types';

const isStaff = (idea: Idea) => idea.viewerRole === 'OWNER' || idea.viewerRole === 'MODERATOR';

function Composer({ idea, parentId, initial = '', commentId, onDone, label = 'Add a comment' }: { idea: Idea; parentId?: string; initial?: string; commentId?: string; onDone?: () => void; label?: string }) {
  const [text, setText] = useState(initial);
  const act = useAction([['idea', idea.id, 'comments']], () => { setText(''); onDone?.(); });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (commentId) act.mutate({ method: 'patch', url: `/comments/${commentId}`, body: { content: text } });
    else act.mutate({ method: 'post', url: `/ideas/${idea.id}/comments`, body: { content: text, parentId } });
  };
  return (
    <form onSubmit={submit} className="space-y-2">
      <Field label={label} max={2000} count={text.length}>{(id) => <textarea id={id} className="input min-h-20" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} />}</Field>
      <div className="flex justify-end gap-2">
        {onDone && <Button variant="outline" small onClick={onDone}>Cancel</Button>}
        <Button type="submit" small disabled={!text.trim()} loading={act.isPending}>{commentId ? 'Save' : parentId ? 'Reply' : 'Post comment'}</Button>
      </div>
    </form>
  );
}

function Item({ idea, c, top }: { idea: Idea; c: Comment; top: Comment }) {
  const { user } = useAuth();
  const [mode, setMode] = useState<'' | 'reply' | 'edit' | 'delete' | 'report'>('');
  const act = useAction([['idea', idea.id, 'comments']], () => setMode(''));
  const member = !!idea.viewerRole && idea.status !== 'ARCHIVED';
  if (c.deleted) return <p className="text-sm italic text-muted">This comment was removed.</p>;
  return (
    <div className="flex gap-3">
      <Link to={`/profile/${c.author.username}`}><Avatar person={c.author} size={34} /></Link>
      <div className="min-w-0 flex-1">
        <p className="text-sm"><Link to={`/profile/${c.author.username}`} className="font-semibold hover:underline">{c.author.fullName}</Link> <span className="text-xs text-muted">· {ago(c.createdAt)}{c.edited && ' · edited'}</span></p>
        {mode === 'edit' ? <div className="mt-2"><Composer idea={idea} commentId={c.id} initial={c.content} label="Edit comment" onDone={() => setMode('')} /></div> : <p className="mt-0.5 whitespace-pre-wrap text-sm">{c.content}</p>}
        {mode !== 'edit' && (
          <div className="mt-1 flex flex-wrap gap-1 text-xs text-muted">
            {member && <button className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-accent-faint hover:text-accent" onClick={() => setMode('reply')}><Reply size={13} />Reply</button>}
            {user?.id === c.author.id && <button className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-accent-faint hover:text-accent" onClick={() => setMode('edit')}><Pencil size={13} />Edit</button>}
            {(user?.id === c.author.id || isStaff(idea)) && <button className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-accent-faint hover:text-danger" onClick={() => setMode('delete')}><Trash2 size={13} />Delete</button>}
            {member && user?.id !== c.author.id && <button className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-accent-faint hover:text-accent" onClick={() => setMode('report')}><Flag size={13} />Report</button>}
          </div>
        )}
        {mode === 'reply' && <div className="mt-2"><Composer idea={idea} parentId={top.id} label={`Reply to ${c.author.fullName}`} onDone={() => setMode('')} /></div>}
      </div>
      {mode === 'delete' && <Confirm title="Delete comment" message="This comment will be removed from the discussion." action="Delete" loading={act.isPending} onClose={() => setMode('')} onConfirm={() => act.mutate({ method: 'delete', url: `/comments/${c.id}` })} />}
      {mode === 'report' && <ReportModal ideaId={idea.id} targetType="comment" targetId={c.id} onClose={() => setMode('')} />}
    </div>
  );
}

export function Discussion({ idea }: { idea: Idea }) {
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest');
  const q = useQuery({ queryKey: ['idea', idea.id, 'comments', page, sort], queryFn: () => get<Page<Comment>>(`/ideas/${idea.id}/comments`, { page, sort }), placeholderData: (p) => p });
  const member = !!idea.viewerRole && idea.status !== 'ARCHIVED';
  return (
    <div className="space-y-6">
      {member ? <div className="card p-4"><Composer idea={idea} /></div> : <p className="rounded-xl bg-accent-faint p-4 text-sm text-muted">Join this idea’s collaboration to take part in the discussion.</p>}
      <div className="flex items-center justify-between">
        <h2 className="text-lg">Discussion {q.data && <span className="text-sm font-normal text-muted">({q.data.total})</span>}</h2>
        <select className="input w-auto py-1.5" aria-label="Sort comments" value={sort} onChange={(e) => { setSort(e.target.value as 'newest' | 'oldest'); setPage(1); }}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select>
      </div>
      {q.isPending ? <Spinner /> : q.isError ? <ErrorState error={q.error} retry={() => q.refetch()} /> : q.data.items.length === 0 ? <Empty title="No comments yet">Start the conversation with a question or a first reaction.</Empty> : (
        <ul className="space-y-5">
          {q.data.items.map((c) => (
            <li key={c.id} className="card p-4">
              <Item idea={idea} c={c} top={c} />
              {!!c.replies?.length && <ul className="ml-5 mt-4 space-y-4 border-l-2 border-accent-light pl-4">{c.replies.map((r) => <li key={r.id}><Item idea={idea} c={r} top={c} /></li>)}</ul>}
            </li>
          ))}
        </ul>
      )}
      {q.data && <Pagination page={page} pages={q.data.pages} onChange={setPage} />}
    </div>
  );
}
