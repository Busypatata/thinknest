import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { errorMessage, fieldErrors, get, send } from '../../api/client';
import { Button, Field, Modal, Spinner } from '../../components/common/ui';
import { useAction } from '../../hooks/useAction';
import type { Feature, Idea } from '../../types';

export function ReportModal({ ideaId, targetType, targetId, onClose }: { ideaId: string; targetType: 'comment' | 'suggestion' | 'feature'; targetId: string; onClose: () => void }) {
  const [reason, setReason] = useState('');
  const act = useAction([['idea', ideaId, 'reports']], onClose);
  const short = reason.trim().length < 5;
  return (
    <Modal title="Report this content" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); act.mutate({ method: 'post', url: `/ideas/${ideaId}/reports`, body: { targetType, targetId, reason } }); }} className="space-y-4">
        <Field label="What is wrong with it?" max={500} count={reason.length}>
          {(id) => <textarea id={id} className="input min-h-24" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} required />}
        </Field>
        <p className="text-xs text-muted">Only the idea’s owner and moderators can see reports.</p>
        <div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={short} loading={act.isPending}>Send report</Button></div>
      </form>
    </Modal>
  );
}

export function InviteModal({ ideaId, onClose }: { ideaId: string; onClose: () => void }) {
  const [identifier, setIdentifier] = useState('');
  const act = useAction([['idea', ideaId, 'members']], onClose);
  return (
    <Modal title="Invite a collaborator" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); act.mutate({ method: 'post', url: `/ideas/${ideaId}/invitations`, body: { identifier } }); }} className="space-y-4">
        <Field label="Username or email" hint="They get a notification, and an email if the address belongs to an account.">
          {(id) => <input id={id} className="input" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required minLength={3} autoFocus />}
        </Field>
        <div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" loading={act.isPending}>Send invitation</Button></div>
      </form>
    </Modal>
  );
}

export function PublishModal({ idea, final, onClose }: { idea: Idea; final: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const features = useQuery({ queryKey: ['idea', idea.id, 'features'], queryFn: () => get<Feature[]>(`/ideas/${idea.id}/features`) });
  const [form, setForm] = useState({ title: '', changeSummary: '', notes: '', shortDescription: idea.shortDescription, problemStatement: idea.problemStatement, proposedSolution: idea.proposedSolution, targetAudience: idea.targetAudience, objectives: idea.objectives });
  const [picked, setPicked] = useState<string[] | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  if (features.isPending) return <Modal title="Loading" onClose={onClose}><Spinner /></Modal>;
  const approved = (features.data ?? []).filter((f) => f.status === 'APPROVED' || f.status === 'IMPLEMENTED');
  const chosen = picked ?? approved.map((f) => f.id);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErrors({});
    try {
      const res = await send('post', `/ideas/${idea.id}/${final ? 'finalize' : 'versions'}`, { ...form, expectedVersion: idea.currentVersion, featureIds: chosen });
      toast.success(res.message);
      await queryClient.invalidateQueries({ queryKey: ['idea', idea.id] }); await queryClient.invalidateQueries({ queryKey: ['ideas'] });
      onClose();
    } catch (err) {
      const fe = fieldErrors(err);
      if (fe.length) setErrors(Object.fromEntries(fe.map((x) => [x.field, x.message])));
      toast.error(errorMessage(err));
      setBusy(false);
    }
  };
  const area = (k: keyof typeof form, label: string, max: number, rows = 3) => (
    <Field label={label} error={errors[k]} max={max} count={form[k].length}>
      {(id) => <textarea id={id} className="input" rows={rows} value={form[k]} onChange={set(k)} />}
    </Field>
  );
  return (
    <Modal wide title={final ? 'Finalize idea' : 'Publish new version'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="rounded-xl bg-accent-faint p-3 text-sm text-muted">
          {final ? 'Finalizing locks this idea at the next major version and builds its proposal. You can reopen it later.' : 'Publishing saves a permanent snapshot. Versions can never be edited afterwards.'} Current version: <b>{idea.currentVersion}</b>.
        </p>
        <Field label="Version title" error={errors.title} max={100} count={form.title.length}>{(id) => <input id={id} className="input" value={form.title} onChange={set('title')} required />}</Field>
        <Field label="What changed?" error={errors.changeSummary} max={1000} count={form.changeSummary.length}>{(id) => <textarea id={id} className="input" rows={2} value={form.changeSummary} onChange={set('changeSummary')} required />}</Field>
        <Field label="Notes" optional max={1000} count={form.notes.length}>{(id) => <textarea id={id} className="input" rows={2} value={form.notes} onChange={set('notes')} />}</Field>
        {area('shortDescription', 'Short description', 200, 2)}
        {area('problemStatement', 'Problem statement', 4000)}
        {area('proposedSolution', 'Proposed solution', 4000)}
        {area('targetAudience', 'Target audience', 4000, 2)}
        {area('objectives', 'Objectives', 4000, 2)}
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium">Features included</legend>
          {approved.length === 0 ? <p className="text-sm text-muted">No approved features yet. Approve features in the Features tab to include them.</p> : (
            <ul className="space-y-1.5">
              {approved.map((f) => (
                <li key={f.id}><label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 accent-accent" checked={chosen.includes(f.id)} onChange={(e) => setPicked(e.target.checked ? [...chosen, f.id] : chosen.filter((x) => x !== f.id))} />{f.title}</label></li>
              ))}
            </ul>
          )}
        </fieldset>
        <div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" loading={busy}>{final ? 'Finalize' : 'Publish version'}</Button></div>
      </form>
    </Modal>
  );
}
