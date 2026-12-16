import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Download } from 'lucide-react';
import { toast } from 'sonner';
import { download, errorMessage, get, send } from '../../api/client';
import { Avatar, Button, ErrorState, Spinner } from '../../components/common/ui';
import { Logo } from '../../components/common/Logo';
import { BirdArt } from '../../components/common/Art';
import { day, label } from '../../utils/format';
import type { FullSnapshot, Person } from '../../types';

interface Proposal { versionNumber: string; title: string; changeSummary: string; notes: string; createdAt: string; author: Person; snapshot: FullSnapshot }

export function ProposalPage() {
  const { id } = useParams();
  const [busy, setBusy] = useState(false);
  const query = useQuery({ queryKey: ['idea', id, 'proposal'], queryFn: () => get<Proposal>(`/ideas/${id}/proposal`) });
  if (query.isPending) return <Spinner />;
  if (query.isError) return <ErrorState error={query.error} retry={() => query.refetch()} />;
  const p = query.data; const s = p.snapshot;
  const pdf = async () => {
    setBusy(true);
    try { await download(`/ideas/${id}/proposal.pdf`, 'proposal.pdf'); } catch (e) { toast.error(errorMessage(e)); }
    setBusy(false);
  };
  const items = (list: { title: string; description: string }[]) => (list.length ? <ul className="space-y-2">{list.map((f, i) => <li key={i}><b className="text-sm">{f.title}</b><p className="text-sm text-muted">{f.description}</p></li>)}</ul> : <p className="text-sm text-muted">None recorded.</p>);
  const text = (t: string) => <p className="whitespace-pre-wrap text-sm leading-relaxed">{t || 'Not specified'}</p>;
  const sections = [['Project overview', text(s.shortDescription)], ['Problem statement', text(s.problemStatement)], ['Proposed solution', text(s.proposedSolution)],
    ['Target audience', text(s.targetAudience)], ['Project objectives', text(s.objectives)], ['Approved features', items(s.features)], ['Technical suggestions', items(s.technicalSuggestions)],
    ['Contributors', <ul key="c" className="flex flex-wrap gap-3">{s.contributors.map((c) => <li key={c.userId} className="flex items-center gap-2 text-sm"><Avatar person={c.user} size={28} />{c.user?.fullName ?? 'Deleted user'}<span className="text-muted">· {label(c.role)}</span></li>)}</ul>],
    ['Final version details', text(`${p.title} (v${p.versionNumber}), published by ${p.author.fullName} on ${day(p.createdAt)}.\n${p.changeSummary}${p.notes ? `\n\n${p.notes}` : ''}`)]] as const;
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex flex-wrap justify-between gap-3">
        <Link to={`/ideas/${id}`} className="btn btn-outline"><ArrowLeft size={16} />Back to idea</Link>
        <Button loading={busy} onClick={pdf}><Download size={16} />Download as PDF</Button>
      </div>
      <article className="card p-6 sm:p-10">
        <Logo />
        <p className="mt-6 text-sm text-muted">Project proposal · Version {p.versionNumber} · {day(p.createdAt)}</p>
        <h1 className="mt-1 text-3xl">{s.title}</h1>
        {sections.map(([h, body], i) => <section key={h} className="mt-7"><h2 className="mb-2 text-lg text-accent-dark">{i + 2}. {h}</h2>{body}</section>)}
      </article>
    </div>
  );
}

export function InvitationPage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const query = useQuery({ queryKey: ['invitation', token], queryFn: () => get<{ ideaId: string; title: string; shortDescription: string; inviter: Person; accepted: boolean }>(`/invitations/${token}`), staleTime: 0 });
  if (query.isPending) return <Spinner />;
  if (query.isError) return <><ErrorState error={query.error} /><p className="mt-3 text-center text-sm text-muted">Invitations work only for the account they were sent to.</p></>;
  const i = query.data;
  const accept = async () => {
    setBusy(true);
    try { const res = await send('post', `/invitations/${token}/accept`); await queryClient.invalidateQueries(); toast.success(res.message); navigate(`/workspace/${i.ideaId}`); }
    catch (e) { toast.error(errorMessage(e)); setBusy(false); }
  };
  return (
    <div className="card mx-auto max-w-lg p-8 text-center">
      <BirdArt className="mx-auto h-40" />
      <p className="text-sm text-muted">{i.inviter.fullName} invited you to collaborate on</p>
      <h1 className="mt-1 text-2xl">{i.title}</h1>
      <p className="mt-2 text-sm text-muted">{i.shortDescription}</p>
      <div className="mt-5">{i.accepted ? <Link to={`/workspace/${i.ideaId}`} className="btn btn-primary">Open workspace</Link> : <Button loading={busy} onClick={accept}>Accept invitation</Button>}</div>
    </div>
  );
}
