import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Crown, Download, Paperclip, Trash2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { download, errorMessage, get, api } from '../../api/client';
import { Avatar, Button, Confirm, Empty, ErrorState, Spinner } from '../../components/common/ui';
import { useAction } from '../../hooks/useAction';
import { useAuth } from '../../contexts/AuthContext';
import { ago, label } from '../../utils/format';
import { InviteModal } from './Modals';
import type { Attachment, Idea, Member } from '../../types';

interface Report { id: string; targetType: string; reason: string; excerpt: string; createdAt: string; reporter: { fullName: string } }
const kb = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

function Reports({ idea }: { idea: Idea }) {
  const q = useQuery({ queryKey: ['idea', idea.id, 'reports'], queryFn: () => get<Report[]>(`/ideas/${idea.id}/reports`) });
  const act = useAction([['idea', idea.id]]);
  if (!q.data?.length) return null;
  return (
    <section>
      <h2 className="mb-3 text-lg">Reported content <span className="text-sm font-normal text-muted">({q.data.length})</span></h2>
      <ul className="space-y-3">
        {q.data.map((r) => (
          <li key={r.id} className="card p-4 text-sm">
            <p className="text-xs text-muted">{label(r.targetType)} reported by {r.reporter.fullName} · {ago(r.createdAt)}</p>
            <p className="mt-1 font-medium">“{r.excerpt}”</p><p className="mt-1 text-muted">Reason: {r.reason}</p>
            <div className="mt-3 flex gap-2">
              <Button small variant="secondary" disabled={act.isPending} onClick={() => act.mutate({ method: 'patch', url: `/reports/${r.id}`, body: { status: 'RESOLVED' } })}>Mark resolved</Button>
              <Button small variant="outline" disabled={act.isPending} onClick={() => act.mutate({ method: 'patch', url: `/reports/${r.id}`, body: { status: 'DISMISSED' } })}>Dismiss</Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Files({ idea }: { idea: Idea }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const key = ['idea', idea.id, 'attachments'];
  const q = useQuery({ queryKey: key, queryFn: () => get<Attachment[]>(`/ideas/${idea.id}/attachments`) });
  const remove = useAction([key]);
  const upload = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    const body = new FormData(); body.append('file', file);
    try { await api.post(`/ideas/${idea.id}/attachments`, body); toast.success('File attached'); await queryClient.invalidateQueries({ queryKey: key }); }
    catch (e) { toast.error(errorMessage(e)); }
    setBusy(false); if (input.current) input.current.value = '';
  };
  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-lg">Attachments</h2>
        {idea.viewerRole && idea.status === 'ACTIVE' && <><input ref={input} type="file" hidden aria-label="Choose a file" onChange={(e) => upload(e.target.files?.[0])} /><Button small variant="outline" loading={busy} onClick={() => input.current?.click()}><Paperclip size={15} />Attach file</Button></>}
      </div>
      {q.isPending ? <Spinner /> : q.isError ? <ErrorState error={q.error} /> : !q.data.length ? <p className="text-sm text-muted">No files attached. Images, PDFs and text files up to 5 MB are accepted.</p> : (
        <ul className="divide-y divide-line rounded-2xl border border-line">
          {q.data.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3 p-3 text-sm">
              <span className="min-w-0"><b className="block truncate font-medium">{a.fileName}</b><span className="text-xs text-muted">{kb(a.size)} · {a.uploader.fullName} · {ago(a.createdAt)}</span></span>
              <span className="flex shrink-0">
                <button className="icon-btn" aria-label={`Download ${a.fileName}`} onClick={() => download(`/attachments/${a.id}/download`, a.fileName).catch((e) => toast.error(errorMessage(e)))}><Download size={17} /></button>
                {(user?.id === a.uploaderId || idea.viewerRole === 'OWNER') && <button className="icon-btn" aria-label={`Delete ${a.fileName}`} disabled={remove.isPending} onClick={() => remove.mutate({ method: 'delete', url: `/attachments/${a.id}` })}><Trash2 size={17} /></button>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function People({ idea }: { idea: Idea }) {
  const [invite, setInvite] = useState(false);
  const [confirm, setConfirm] = useState<{ m: Member; kind: 'remove' | 'transfer' } | null>(null);
  const owner = idea.viewerRole === 'OWNER';
  const staff = owner || idea.viewerRole === 'MODERATOR';
  const keys = [['idea', idea.id]];
  const act = useAction(keys, () => setConfirm(null));
  const q = useQuery({ queryKey: ['idea', idea.id, 'members'], queryFn: () => get<Member[]>(`/ideas/${idea.id}/members`) });
  return (
    <div className="space-y-8">
      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-lg">Contributors {q.data && <span className="text-sm font-normal text-muted">({q.data.length})</span>}</h2>
          {owner && idea.status === 'ACTIVE' && <Button small onClick={() => setInvite(true)}><UserPlus size={15} />Invite</Button>}
        </div>
        {q.isPending ? <Spinner /> : q.isError ? <ErrorState error={q.error} retry={() => q.refetch()} /> : !q.data.length ? <Empty title="No contributors" /> : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {q.data.map((m) => (
              <li key={m.userId} className="card flex items-center gap-3 p-3">
                <Avatar person={m.user} size={42} />
                <div className="min-w-0 flex-1">
                  <Link to={`/profile/${m.user.username}`} className="block truncate text-sm font-semibold hover:underline">{m.user.fullName}</Link>
                  <p className="flex items-center gap-1 text-xs text-muted">{m.role === 'OWNER' && <Crown size={12} className="text-warning" />}{label(m.role)} · joined {ago(m.joinedAt)}</p>
                </div>
                {owner && m.role !== 'OWNER' && (
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <select aria-label={`Role of ${m.user.fullName}`} className="input w-auto py-1 text-xs" value={m.role} disabled={act.isPending} onChange={(e) => act.mutate({ method: 'patch', url: `/ideas/${idea.id}/members/${m.userId}`, body: { role: e.target.value } })}>
                      <option value="COLLABORATOR">Collaborator</option><option value="MODERATOR">Moderator</option>
                    </select>
                    <span className="flex gap-2 text-xs"><button className="text-accent hover:underline" onClick={() => setConfirm({ m, kind: 'transfer' })}>Make owner</button><button className="text-danger hover:underline" onClick={() => setConfirm({ m, kind: 'remove' })}>Remove</button></span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      {staff && <Reports idea={idea} />}
      <Files idea={idea} />
      {invite && <InviteModal ideaId={idea.id} onClose={() => setInvite(false)} />}
      {confirm && (
        <Confirm danger={confirm.kind === 'remove'} title={confirm.kind === 'remove' ? 'Remove contributor' : 'Transfer ownership'} action={confirm.kind === 'remove' ? 'Remove' : 'Transfer'} loading={act.isPending} onClose={() => setConfirm(null)}
          message={confirm.kind === 'remove' ? `${confirm.m.user.fullName} will lose access to this idea’s workspace${idea.visibility === 'PRIVATE' ? ' entirely' : ''}.` : `${confirm.m.user.fullName} becomes the owner and you become a moderator. Only they can undo this.`}
          onConfirm={() => confirm.kind === 'remove' ? act.mutate({ method: 'delete', url: `/ideas/${idea.id}/members/${confirm.m.userId}` }) : act.mutate({ method: 'post', url: `/ideas/${idea.id}/transfer`, body: { userId: confirm.m.userId } })} />
      )}
    </div>
  );
}
