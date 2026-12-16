import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, Lock, Settings } from 'lucide-react';
import { get, isNotFound } from '../../api/client';
import { Avatar, Empty, ErrorState, Spinner } from '../../components/common/ui';
import { IdeaGrid } from '../../components/ideas/IdeaCard';
import { ActivityList } from '../../components/ideas/ActivityList';
import { useAuth } from '../../contexts/AuthContext';
import { day } from '../../utils/format';
import type { Activity, IdeaCardData, Person } from '../../types';

type Profile = (Person & { private: true }) | (Person & { private: false; bio: string; skills: string[]; interests: string[]; createdAt: string; ideas: IdeaCardData[]; collaborations: IdeaCardData[]; contributions: { suggestions: number; comments: number; votes: number }; activity: Activity[] });

export function Profile() {
  const { username = '' } = useParams();
  const { user } = useAuth();
  const q = useQuery({ queryKey: ['profile', username], queryFn: () => get<Profile>(`/users/${username}`), retry: (n, e) => !isNotFound(e) && n < 1 });
  if (q.isPending) return <Spinner />;
  if (q.isError) return isNotFound(q.error) ? <div className="card mx-auto max-w-md p-10 text-center"><h1 className="text-2xl">Profile not found</h1><p className="mt-2 text-sm text-muted">No one goes by @{username}.</p></div> : <ErrorState error={q.error} retry={() => q.refetch()} />;
  const p = q.data;
  const mine = user?.id === p.id;
  const header = (
    <header className="card flex flex-wrap items-center gap-5 p-6">
      <Avatar person={p} size={88} />
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl sm:text-3xl">{p.fullName}</h1>
        <p className="text-sm text-muted">@{p.username}{!p.private && <span className="ml-3 inline-flex items-center gap-1"><CalendarDays size={13} />Joined {day(p.createdAt)}</span>}</p>
        {!p.private && p.bio && <p className="mt-2 max-w-xl text-sm">{p.bio}</p>}
      </div>
      {mine && <Link to="/settings" className="btn btn-outline"><Settings size={16} />Edit profile</Link>}
    </header>
  );
  if (p.private) return <div className="space-y-6">{header}<div className="card flex flex-col items-center gap-2 p-10 text-center"><Lock className="text-muted" /><p className="text-sm text-muted">This profile is private.</p></div></div>;
  const chips = (title: string, list: string[]) => list.length > 0 && <div><h2 className="mb-2 text-sm text-muted">{title}</h2><ul className="flex flex-wrap gap-2">{list.map((s) => <li key={s} className="chip bg-accent-light text-accent-dark">{s}</li>)}</ul></div>;
  const stats = [['Ideas', p.ideas.length], ['Collaborations', p.collaborations.length], ['Suggestions', p.contributions.suggestions], ['Comments', p.contributions.comments], ['Votes', p.contributions.votes]] as const;
  return (
    <div className="space-y-8">
      {header}
      <section aria-label="Contribution summary" className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {stats.map(([k, v]) => <div key={k} className="card p-4 text-center"><p className="text-2xl font-bold">{v}</p><p className="text-xs text-muted">{k}</p></div>)}
      </section>
      {(p.skills.length > 0 || p.interests.length > 0) && <section className="card space-y-4 p-5">{chips('Skills', p.skills)}{chips('Interests', p.interests)}</section>}
      <section><h2 className="mb-4 text-xl">Ideas</h2>{p.ideas.length ? <IdeaGrid ideas={p.ideas} /> : <Empty title="No public ideas yet" />}</section>
      {p.collaborations.length > 0 && <section><h2 className="mb-4 text-xl">Collaborating on</h2><IdeaGrid ideas={p.collaborations} /></section>}
      {p.activity.length > 0 && <section><h2 className="mb-4 text-xl">Recent activity</h2><div className="card p-5"><ActivityList items={p.activity} /></div></section>}
    </div>
  );
}
