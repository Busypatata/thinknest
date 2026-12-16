import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { Compass, Lightbulb, MessageSquarePlus, Plus, ThumbsUp, Users } from 'lucide-react';
import { get } from '../../api/client';
import { useAuth } from '../../contexts/AuthContext';
import { useAction } from '../../hooks/useAction';
import { Button, Empty, ErrorState, PageHeader, Pagination, Spinner } from '../../components/common/ui';
import { IdeaCard, IdeaGrid } from '../../components/ideas/IdeaCard';
import { ActivityList } from '../../components/ideas/ActivityList';
import { NoticeList } from '../../components/notifications/NoticeList';
import type { Activity, IdeaCardData, Notice, Page } from '../../types';

function Loaded<T>({ query, children }: { query: UseQueryResult<T>; children: (data: T) => ReactNode }) {
  if (query.isPending) return <Spinner />;
  if (query.isError) return <ErrorState error={query.error} retry={() => query.refetch()} />;
  return <>{children(query.data)}</>;
}

interface Summary {
  stats: { ideasCreated: number; activeCollaborations: number; suggestionsReceived: number; votesReceived: number };
  activity: Activity[]; myIdeas: IdeaCardData[]; collaborations: IdeaCardData[];
}
const STATS = [
  ['ideasCreated', 'Ideas created', Lightbulb, '#FFF0CC', '#8A5F0A'], ['activeCollaborations', 'Active collaborations', Users, '#EAE7FF', '#5445C0'],
  ['suggestionsReceived', 'Suggestions received', MessageSquarePlus, '#DCF4F2', '#14706A'], ['votesReceived', 'Votes received', ThumbsUp, '#FFE4EC', '#A8375F'],
] as const;

export function Dashboard() {
  const { user } = useAuth();
  const query = useQuery({ queryKey: ['dashboard'], queryFn: () => get<Summary>('/dashboard'), staleTime: 0 });
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  return (
    <>
      <PageHeader title={`${greeting}, ${user!.fullName.split(' ')[0]}.`} subtitle="Here's what's happening with your ideas." />
      <Loaded query={query}>{(d) => (
        <div className="space-y-8">
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {STATS.map(([key, name, Icon, bg, fg]) => (
              <div key={key} className="card flex flex-col gap-2 p-4">
                <span className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: bg, color: fg }}><Icon size={20} /></span>
                <dd className="font-display text-3xl font-extrabold">{d.stats[key]}</dd>
                <dt className="text-xs text-muted sm:text-sm">{name}</dt>
              </div>
            ))}
          </dl>
          <div className="grid gap-4 lg:grid-cols-3">
            <section className="card p-5 lg:col-span-2" aria-labelledby="recent">
              <h2 id="recent" className="text-lg">Recent activity</h2>
              {d.activity.length ? <ActivityList items={d.activity} /> : <p className="py-6 text-sm text-muted">Activity from your ideas and collaborations will show up here.</p>}
            </section>
            <section className="card flex h-fit flex-col gap-2 p-5" aria-label="Quick actions">
              <h2 className="mb-1 text-lg">Quick actions</h2>
              <Link to="/ideas/new" className="btn btn-primary"><Plus size={16} />Create a new idea</Link>
              <Link to="/explore" className="btn btn-outline"><Compass size={16} />Explore public ideas</Link>
              <Link to="/collaborations" className="btn btn-outline"><Users size={16} />View collaborations</Link>
            </section>
          </div>
          <section aria-labelledby="mine">
            <h2 id="mine" className="mb-3 text-lg">My active ideas</h2>
            {d.myIdeas.length ? <IdeaGrid ideas={d.myIdeas} workspace /> : <Empty title="Your first idea starts here." action={<Link to="/ideas/new" className="btn btn-primary">Create Idea</Link>}>Write down a problem you care about. Others can help shape the rest.</Empty>}
          </section>
          {d.collaborations.length > 0 && (
            <section aria-labelledby="collab">
              <h2 id="collab" className="mb-3 text-lg">Recent collaborations</h2>
              <IdeaGrid ideas={d.collaborations} workspace />
            </section>
          )}
        </div>
      )}</Loaded>
    </>
  );
}

function IdeaListPage({ url, title, subtitle, emptyTitle, to, cta }: { url: string; title: string; subtitle: string; emptyTitle: string; to: string; cta: string }) {
  const query = useQuery({ queryKey: ['ideas', url], queryFn: () => get<IdeaCardData[]>(url), staleTime: 0 });
  return (
    <>
      <PageHeader title={title} subtitle={subtitle} />
      <Loaded query={query}>{(items) => (items.length ? <IdeaGrid ideas={items} workspace /> : <Empty title={emptyTitle} action={<Link to={to} className="btn btn-primary">{cta}</Link>} />)}</Loaded>
    </>
  );
}
export const MyIdeas = () => <IdeaListPage url="/me/ideas" title="My ideas" subtitle="Ideas you own, newest activity first." emptyTitle="Your first idea starts here." to="/ideas/new" cta="Create Idea" />;
export const Collaborations = () => <IdeaListPage url="/me/collaborations" title="Collaborations" subtitle="Ideas you are helping to grow." emptyTitle="You haven't joined an idea yet" to="/explore" cta="Explore ideas" />;

export function Bookmarks() {
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState('newest');
  const query = useQuery({ queryKey: ['bookmarks', page, sort], queryFn: () => get<Page<IdeaCardData>>('/bookmarks', { page, sort }), staleTime: 0 });
  return (
    <>
      <PageHeader title="Bookmarks" subtitle="Only you can see this list." action={
        <select aria-label="Sort bookmarks" className="input !w-auto !py-2" value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}><option value="newest">Saved: newest</option><option value="oldest">Saved: oldest</option></select>} />
      <Loaded query={query}>{(d) => (d.items.length ? <>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{d.items.map((i) => <IdeaCard key={i.id} idea={i} workspace />)}</div>
        <Pagination page={page} pages={d.pages} onChange={setPage} />
      </> : <Empty title="Nothing saved yet" action={<Link to="/explore" className="btn btn-primary">Explore ideas</Link>}>Use the bookmark icon on any idea.</Empty>)}</Loaded>
    </>
  );
}

const FILTERS = [['All', ''], ['Comments', 'COMMENT,REPLY'], ['Suggestions', 'SUGGESTION,SUGGESTION_STATUS'], ['Updates', 'MEMBER_JOINED,INVITATION,VOTE,VERSION,FINALIZED']];
export function Notifications() {
  const [page, setPage] = useState(1);
  const [type, setType] = useState('');
  const query = useQuery({ queryKey: ['notifications', 'all', page, type], queryFn: () => get<Page<Notice> & { unread: number }>('/notifications', { page, type }), staleTime: 0 });
  const act = useAction([['notifications']]);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Notifications" subtitle={query.data ? `${query.data.unread} unread` : undefined}
        action={<Button variant="outline" disabled={!query.data?.unread} loading={act.isPending} onClick={() => act.mutate({ method: 'patch', url: '/notifications/read-all' })}>Mark all as read</Button>} />
      <div role="tablist" className="mb-4 flex gap-1 overflow-x-auto">
        {FILTERS.map(([name, value]) => <button key={name} role="tab" type="button" aria-selected={type === value} onClick={() => { setType(value); setPage(1); }} className={`chip !px-3.5 !py-2 ${type === value ? 'bg-accent-light text-accent-dark' : 'text-muted hover:bg-accent-faint'}`}>{name}</button>)}
      </div>
      <Loaded query={query}>{(d) => (d.items.length ? <><div className="card p-2"><NoticeList items={d.items} /></div><Pagination page={page} pages={d.pages} onChange={setPage} /></> : <Empty title="All quiet">New activity on your ideas will appear here.</Empty>)}</Loaded>
    </div>
  );
}
