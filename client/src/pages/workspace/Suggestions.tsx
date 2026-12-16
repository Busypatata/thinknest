import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Flag, Plus, ThumbsUp, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { errorMessage, get, send } from '../../api/client';
import { FEATURE_STATUSES, LIMITS, SUGGESTION_CATEGORIES, SUGGESTION_STATUSES } from '@thinknest/shared';
import { Avatar, Button, Confirm, Empty, ErrorState, Field, Spinner } from '../../components/common/ui';
import { useAction } from '../../hooks/useAction';
import { useAuth } from '../../contexts/AuthContext';
import { ago, label } from '../../utils/format';
import { ReportModal } from './Modals';
import type { Feature, Idea, Suggestion } from '../../types';

const staff = (i: Idea) => i.viewerRole === 'OWNER' || i.viewerRole === 'MODERATOR';
const tone: Record<string, string> = { PENDING: 'bg-[#E8EDF5] text-[#4C5A73]', UNDER_REVIEW: 'bg-[#FFF0CC] text-[#8A5F0A]', ACCEPTED: 'bg-[#DDF3E8] text-[#1d6c4a]', APPROVED: 'bg-[#DDF3E8] text-[#1d6c4a]', PROPOSED: 'bg-[#E8EDF5] text-[#4C5A73]', REJECTED: 'bg-[#FFE1E8] text-[#9b3356]', IMPLEMENTED: 'bg-accent-light text-accent-dark' };
const Status = ({ s }: { s: string }) => <span className={`chip ${tone[s] ?? ''}`}>{label(s)}</span>;
const canWrite = (i: Idea) => !!i.viewerRole && i.status === 'ACTIVE';

export function Suggestions({ idea }: { idea: Idea }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', category: 'NEW_FEATURE' });
  const [del, setDel] = useState<Suggestion | null>(null);
  const [report, setReport] = useState<string | null>(null);
  const keys = [['idea', idea.id, 'suggestions'], ['idea', idea.id, 'features']];
  const create = useAction(keys, () => { setOpen(false); setForm({ title: '', description: '', category: 'NEW_FEATURE' }); });
  const status = useAction(keys);
  const remove = useAction(keys, () => setDel(null));
  const q = useQuery({ queryKey: ['idea', idea.id, 'suggestions'], queryFn: () => get<Suggestion[]>(`/ideas/${idea.id}/suggestions`) });
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg">Suggestions {q.data && <span className="text-sm font-normal text-muted">({q.data.length})</span>}</h2>
        {canWrite(idea) && <Button small onClick={() => setOpen(!open)}><Plus size={15} />New suggestion</Button>}
      </div>
      {open && (
        <form className="card space-y-3 p-4" onSubmit={(e) => { e.preventDefault(); create.mutate({ method: 'post', url: `/ideas/${idea.id}/suggestions`, body: form }); }}>
          <Field label="Title" max={LIMITS.title} count={form.title.length}>{(id) => <input id={id} className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required minLength={3} />}</Field>
          <Field label="Category">{(id) => <select id={id} className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{SUGGESTION_CATEGORIES.map((c) => <option key={c} value={c}>{label(c)}</option>)}</select>}</Field>
          <Field label="Explanation" max={LIMITS.long} count={form.description.length}>{(id) => <textarea id={id} className="input min-h-24" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required minLength={10} />}</Field>
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" loading={create.isPending}>Submit suggestion</Button></div>
        </form>
      )}
      {!idea.viewerRole && <p className="rounded-xl bg-accent-faint p-4 text-sm text-muted">Join this idea to share suggestions.</p>}
      {q.isPending ? <Spinner /> : q.isError ? <ErrorState error={q.error} retry={() => q.refetch()} /> : q.data.length === 0 ? <Empty title="No suggestions yet">Spotted a gap or a better approach? Suggestions are reviewed by the idea’s owner and moderators.</Empty> : (
        <ul className="space-y-3">
          {q.data.map((s) => (
            <li key={s.id} className="card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="text-base">{s.title}</h3>
                <div className="flex items-center gap-2"><span className="chip bg-accent-faint text-muted">{label(s.category)}</span><Status s={s.status} /></div>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm text-muted">{s.description}</p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                <span className="flex items-center gap-2"><Avatar person={s.author} size={22} /><Link className="hover:underline" to={`/profile/${s.author.username}`}>{s.author.fullName}</Link> · {ago(s.createdAt)}</span>
                <span className="flex items-center gap-1">
                  {staff(idea) && idea.status !== 'ARCHIVED' && (
                    <select aria-label={`Status of ${s.title}`} className="input w-auto py-1 text-xs" value={s.status} disabled={status.isPending} onChange={(e) => status.mutate({ method: 'patch', url: `/suggestions/${s.id}/status`, body: { status: e.target.value } })}>
                      {SUGGESTION_STATUSES.map((x) => <option key={x} value={x}>{label(x)}</option>)}
                    </select>
                  )}
                  {(user?.id === s.authorId || staff(idea)) && <button className="icon-btn !h-8 !w-8" aria-label="Delete suggestion" onClick={() => setDel(s)}><Trash2 size={15} /></button>}
                  {idea.viewerRole && user?.id !== s.authorId && <button className="icon-btn !h-8 !w-8" aria-label="Report suggestion" onClick={() => setReport(s.id)}><Flag size={15} /></button>}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
      {del && <Confirm title="Delete suggestion" message={`Delete “${del.title}”? This cannot be undone.`} action="Delete" loading={remove.isPending} onClose={() => setDel(null)} onConfirm={() => remove.mutate({ method: 'delete', url: `/suggestions/${del.id}` })} />}
      {report && <ReportModal ideaId={idea.id} targetType="suggestion" targetId={report} onClose={() => setReport(null)} />}
    </div>
  );
}

export function Features({ idea }: { idea: Idea }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const key = ['idea', idea.id, 'features'];
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', priority: '' });
  const [del, setDel] = useState<Feature | null>(null);
  const [report, setReport] = useState<string | null>(null);
  const [voting, setVoting] = useState<string | null>(null);
  const create = useAction([key], () => { setOpen(false); setForm({ title: '', description: '', priority: '' }); });
  const update = useAction([key]);
  const remove = useAction([key], () => setDel(null));
  const q = useQuery({ queryKey: key, queryFn: () => get<Feature[]>(`/ideas/${idea.id}/features`) });
  const sorted = [...(q.data ?? [])].sort((a, b) => b.voteCount - a.voteCount);

  /** Optimistic vote: the UI moves first and rolls back if the server refuses. */
  const vote = async (f: Feature) => {
    if (voting) return;
    setVoting(f.id);
    const before = queryClient.getQueryData<Feature[]>(key);
    queryClient.setQueryData<Feature[]>(key, (old) => old?.map((x) => (x.id === f.id ? { ...x, voted: !f.voted, voteCount: x.voteCount + (f.voted ? -1 : 1) } : x)));
    try { await send(f.voted ? 'delete' : 'post', `/features/${f.id}/vote`); }
    catch (e) { queryClient.setQueryData(key, before); toast.error(errorMessage(e)); }
    await queryClient.invalidateQueries({ queryKey: ['idea', idea.id] });
    setVoting(null);
  };
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg">Features & voting {q.data && <span className="text-sm font-normal text-muted">({q.data.length})</span>}</h2>
        {canWrite(idea) && <Button small onClick={() => setOpen(!open)}><Plus size={15} />Propose feature</Button>}
      </div>
      {open && (
        <form className="card space-y-3 p-4" onSubmit={(e) => { e.preventDefault(); create.mutate({ method: 'post', url: `/ideas/${idea.id}/features`, body: { ...form, priority: form.priority || null } }); }}>
          <Field label="Feature title" max={LIMITS.title} count={form.title.length}>{(id) => <input id={id} className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required minLength={3} />}</Field>
          <Field label="Description" max={1000} count={form.description.length}>{(id) => <textarea id={id} className="input min-h-20" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />}</Field>
          <Field label="Priority" optional>{(id) => <select id={id} className="input" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}><option value="">Not set</option><option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option></select>}</Field>
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" loading={create.isPending}>Propose feature</Button></div>
        </form>
      )}
      {q.isPending ? <Spinner /> : q.isError ? <ErrorState error={q.error} retry={() => q.refetch()} /> : sorted.length === 0 ? <Empty title="No features proposed">Propose what this idea should do. Collaborators vote, and the owner approves what goes into the next version.</Empty> : (
        <ul className="space-y-3">
          {sorted.map((f) => (
            <li key={f.id} className="card flex gap-4 p-4">
              <button aria-pressed={f.voted} aria-label={`${f.voted ? 'Remove vote from' : 'Vote for'} ${f.title}`} disabled={!idea.viewerRole || idea.status !== 'ACTIVE' || voting === f.id} onClick={() => vote(f)}
                className={`flex h-16 w-14 shrink-0 flex-col items-center justify-center rounded-xl border text-sm font-semibold transition disabled:cursor-not-allowed ${f.voted ? 'border-accent bg-accent text-white' : 'border-line bg-white text-muted enabled:hover:border-accent enabled:hover:text-accent'}`}>
                <ThumbsUp size={16} />{f.voteCount}
              </button>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-start justify-between gap-2"><h3 className="text-base">{f.title}</h3><div className="flex gap-2">{f.priority && <span className="chip bg-accent-faint text-muted">{label(f.priority)} priority</span>}<Status s={f.status} /></div></div>
                <p className="mt-1 text-sm text-muted">{f.description}</p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                  <span>Proposed by <Link to={`/profile/${f.proposer.username}`} className="hover:underline">{f.proposer.fullName}</Link></span>
                  <span className="flex items-center gap-1">
                    {idea.viewerRole === 'OWNER' && idea.status === 'ACTIVE' && (
                      <select aria-label={`Status of ${f.title}`} className="input w-auto py-1 text-xs" value={f.status} disabled={update.isPending} onChange={(e) => update.mutate({ method: 'patch', url: `/features/${f.id}`, body: { status: e.target.value } })}>
                        {FEATURE_STATUSES.map((x) => <option key={x} value={x}>{label(x)}</option>)}
                      </select>
                    )}
                    {(user?.id === f.proposedBy || staff(idea)) && idea.status === 'ACTIVE' && <button className="icon-btn !h-8 !w-8" aria-label="Delete feature" onClick={() => setDel(f)}><Trash2 size={15} /></button>}
                    {idea.viewerRole && user?.id !== f.proposedBy && <button className="icon-btn !h-8 !w-8" aria-label="Report feature" onClick={() => setReport(f.id)}><Flag size={15} /></button>}
                  </span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {del && <Confirm title="Delete feature" message={`Delete “${del.title}” and its votes?`} action="Delete" loading={remove.isPending} onClose={() => setDel(null)} onConfirm={() => remove.mutate({ method: 'delete', url: `/features/${del.id}` })} />}
      {report && <ReportModal ideaId={idea.id} targetType="feature" targetId={report} onClose={() => setReport(null)} />}
    </div>
  );
}
