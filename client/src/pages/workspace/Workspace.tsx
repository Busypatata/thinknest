import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, FileText, LogOut, Pencil, RotateCcw, Send, Trash2, UserPlus, Lock, Globe } from 'lucide-react';
import { STAGES } from '@thinknest/shared';
import { get, isNotFound } from '../../api/client';
import { Avatar, Button, Confirm, ErrorState, Spinner } from '../../components/common/ui';
import { CategoryBlob, CategoryChip } from '../../components/ideas/category';
import { BookmarkButton } from '../../components/ideas/IdeaCard';
import { ActivityList } from '../../components/ideas/ActivityList';
import { useAuth } from '../../contexts/AuthContext';
import { useAction } from '../../hooks/useAction';
import { useIdeaRoom } from '../../hooks/useLive';
import { ago, label, STAGE_LABEL } from '../../utils/format';
import { Discussion } from './Discussion';
import { Features, Suggestions } from './Suggestions';
import { People } from './People';
import { Versions } from './Versions';
import { PublishModal } from './Modals';
import type { Activity, Idea } from '../../types';

const TABS = [['overview', 'Overview'], ['discussion', 'Discussion'], ['suggestions', 'Suggestions'], ['features', 'Features & voting'], ['people', 'Contributors'], ['versions', 'Version history']] as const;
type Tab = (typeof TABS)[number][0];

function Overview({ idea }: { idea: Idea }) {
  const acts = useQuery({ queryKey: ['idea', idea.id, 'activities'], queryFn: () => get<{ items: Activity[] } | Activity[]>(`/ideas/${idea.id}/activities`) });
  const items = Array.isArray(acts.data) ? acts.data : acts.data?.items ?? [];
  const sections = [['The problem', idea.problemStatement], ['Proposed solution', idea.proposedSolution], ['Who it is for', idea.targetAudience], ['Objectives', idea.objectives]] as const;
  const stageIndex = STAGES.indexOf(idea.stage as (typeof STAGES)[number]);
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        <section className="card p-5" aria-label="Idea progress">
          <h2 className="mb-4 text-base">Idea progress</h2>
          <ol className="flex items-start">
            {STAGES.map((s, i) => (
              <li key={s} className="flex flex-1 flex-col items-center text-center" aria-current={i === stageIndex ? 'step' : undefined}>
                <div className="flex w-full items-center">
                  <span className={`h-0.5 flex-1 ${i === 0 ? 'opacity-0' : i <= stageIndex ? 'bg-accent' : 'bg-line'}`} />
                  <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${i <= stageIndex ? 'bg-accent text-white' : 'bg-accent-faint text-muted'}`}>{i < stageIndex ? <CheckCircle2 size={15} /> : i + 1}</span>
                  <span className={`h-0.5 flex-1 ${i === STAGES.length - 1 ? 'opacity-0' : i < stageIndex ? 'bg-accent' : 'bg-line'}`} />
                </div>
                <span className={`mt-2 px-1 text-[11px] leading-tight sm:text-xs ${i === stageIndex ? 'font-semibold text-accent-dark' : 'text-muted'}`}>{STAGE_LABEL[s]}</span>
              </li>
            ))}
          </ol>
        </section>
        {sections.map(([t, v]) => <section key={t} className="card p-5"><h2 className="mb-2 text-base">{t}</h2><p className="whitespace-pre-wrap text-sm leading-relaxed">{v || 'Not specified yet.'}</p></section>)}
      </div>
      <aside className="space-y-4">
        <section className="card p-5">
          <h2 className="mb-3 text-base">At a glance</h2>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            {([['Contributors', idea.counts.members], ['Suggestions', idea.counts.suggestions], ['Features', idea.counts.features], ['Votes', idea.counts.votes], ['Comments', idea.counts.comments], ['Versions', idea.counts.versions]] as const).map(([k, v]) => <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="text-lg font-bold">{v}</dd></div>)}
          </dl>
        </section>
        <section className="card p-5"><h2 className="mb-3 text-base">Recent activity</h2>{acts.isPending ? <Spinner /> : items.length ? <ActivityList items={items.slice(0, 8)} showIdea={false} /> : <p className="text-sm text-muted">Nothing yet.</p>}</section>
      </aside>
    </div>
  );
}

export function Workspace() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [sp, setSp] = useSearchParams();
  const [modal, setModal] = useState<'' | 'publish' | 'final' | 'delete' | 'leave' | 'reopen'>('');
  useIdeaRoom(id);
  const q = useQuery({ queryKey: ['idea', id], queryFn: () => get<Idea>(`/ideas/${id}`), retry: (n, e) => !isNotFound(e) && n < 1 });
  const close = () => setModal('');
  const join = useAction([['idea', id], ['ideas'], ['collaborations']]);
  const leave = useAction([['ideas'], ['collaborations']], () => { close(); navigate('/collaborations'); });
  const reopen = useAction([['idea', id], ['ideas']], close);
  const del = useAction([['ideas']], () => { close(); navigate('/my-ideas'); });
  if (q.isPending) return <Spinner />;
  if (q.isError) return isNotFound(q.error)
    ? <div className="card mx-auto max-w-md p-10 text-center"><h1 className="text-2xl">Idea not found</h1><p className="mt-2 text-sm text-muted">It may have been removed, or it is private and you are not a member.</p><Link to="/explore" className="btn btn-primary mt-5">Explore ideas</Link></div>
    : <ErrorState error={q.error} retry={() => q.refetch()} />;
  const idea = q.data;
  const owner = idea.viewerRole === 'OWNER';
  const tab: Tab = (TABS.find(([k]) => k === sp.get('tab'))?.[0]) ?? 'overview';
  const counts: Partial<Record<Tab, number>> = { discussion: idea.counts.comments, suggestions: idea.counts.suggestions, features: idea.counts.features, people: idea.counts.members, versions: idea.counts.versions };
  const joinNow = () => (user ? join.mutate({ method: 'post', url: `/ideas/${id}/join` }) : navigate('/login', { state: { from: `/ideas/${id}` } }));
  return (
    <div>
      <header className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-start gap-4">
          <CategoryBlob category={idea.category} size={64} />
          <div className="min-w-[min(100%,16rem)] flex-1">
            <div className="flex flex-wrap items-center gap-2"><CategoryChip category={idea.category} />
              <span className="chip bg-accent-faint text-muted">{idea.visibility === 'PRIVATE' ? <Lock size={12} className="mr-1" /> : <Globe size={12} className="mr-1" />}{label(idea.visibility)}</span>
              <span className="chip bg-accent-light text-accent-dark">v{idea.currentVersion}</span>
              {idea.status !== 'ACTIVE' && <span className="chip bg-[#FFF0CC] text-[#8A5F0A]">{label(idea.status)}</span>}
              {idea.tags.map((t) => <span key={t} className="chip bg-accent-faint text-muted">#{t}</span>)}
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl">{idea.title}</h1>
            <p className="mt-1 text-sm text-muted">{idea.shortDescription}</p>
            <p className="mt-3 flex items-center gap-2 text-xs text-muted"><Avatar person={idea.owner} size={24} />By <Link className="font-medium hover:underline" to={`/profile/${idea.owner.username}`}>{idea.owner.fullName}</Link> · updated {ago(idea.updatedAt)}</p>
          </div>
          <BookmarkButton ideaId={idea.id} saved={idea.bookmarked} />
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          {!idea.viewerRole && idea.status === 'ACTIVE' && <Button loading={join.isPending} onClick={joinNow}><UserPlus size={16} />Join collaboration</Button>}
          {owner && idea.status === 'ACTIVE' && <><Button onClick={() => setModal('publish')}><Send size={16} />Publish version</Button><Button variant="secondary" onClick={() => setModal('final')}><CheckCircle2 size={16} />Finalize</Button><Link to={`/ideas/${id}/edit`} className="btn btn-outline"><Pencil size={16} />Edit idea</Link></>}
          {owner && idea.status === 'FINALIZED' && <Button variant="secondary" onClick={() => setModal('reopen')}><RotateCcw size={16} />Reopen for changes</Button>}
          {idea.hasProposal && <Link to={`/ideas/${id}/proposal`} className="btn btn-outline"><FileText size={16} />View proposal</Link>}
          {idea.viewerRole && !owner && <Button variant="outline" onClick={() => setModal('leave')}><LogOut size={16} />Leave</Button>}
          {owner && <Button variant="outline" onClick={() => setModal('delete')}><Trash2 size={16} />Delete</Button>}
        </div>
      </header>
      <div role="tablist" aria-label="Idea sections" className="no-scrollbar -mx-4 mt-6 flex gap-1 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0">
        {TABS.map(([k, t]) => (
          <button key={k} role="tab" id={`tab-${k}`} aria-selected={tab === k} aria-controls="panel" onClick={() => setSp(k === 'overview' ? {} : { tab: k }, { replace: true })}
            className={`-mb-px shrink-0 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition ${tab === k ? 'border-accent text-accent-dark' : 'border-transparent text-muted hover:text-ink'}`}>
            {t}{counts[k] !== undefined && <span className="ml-1.5 rounded-full bg-accent-faint px-1.5 py-0.5 text-xs">{counts[k]}</span>}
          </button>
        ))}
      </div>
      <div id="panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="mt-6">
        {tab === 'overview' && <Overview idea={idea} />}
        {tab === 'discussion' && <Discussion idea={idea} />}
        {tab === 'suggestions' && <Suggestions idea={idea} />}
        {tab === 'features' && <Features idea={idea} />}
        {tab === 'people' && <People idea={idea} />}
        {tab === 'versions' && <Versions idea={idea} />}
      </div>
      {(modal === 'publish' || modal === 'final') && <PublishModal idea={idea} final={modal === 'final'} onClose={close} />}
      {modal === 'leave' && <Confirm title="Leave this idea" message="You will stop receiving updates. Your past comments and suggestions stay." action="Leave" loading={leave.isPending} onClose={close} onConfirm={() => leave.mutate({ method: 'post', url: `/ideas/${id}/leave` })} />}
      {modal === 'reopen' && <Confirm danger={false} title="Reopen idea" message="The idea becomes active again. Your next published version will be a minor update of the final one." action="Reopen" loading={reopen.isPending} onClose={close} onConfirm={() => reopen.mutate({ method: 'post', url: `/ideas/${id}/reopen` })} />}
      {modal === 'delete' && <Confirm title="Delete idea" message={idea.counts.versions > 1 ? 'This idea has published versions, so it will be archived and become read-only instead of being erased.' : 'This permanently deletes the idea and everything in it.'} action={idea.counts.versions > 1 ? 'Archive' : 'Delete'} loading={del.isPending} onClose={close} onConfirm={() => del.mutate({ method: 'delete', url: `/ideas/${id}` })} />}
    </div>
  );
}
