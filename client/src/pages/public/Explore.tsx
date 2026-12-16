import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { CATEGORIES, STAGES } from '@thinknest/shared';
import { get } from '../../api/client';
import { Avatar, Empty, ErrorState, PageHeader, Pagination, Spinner } from '../../components/common/ui';
import { IdeaGrid } from '../../components/ideas/IdeaCard';
import { STAGE_LABEL } from '../../utils/format';
import type { IdeaCardData, Page, Person } from '../../types';

const SORT_LABELS = { latest: 'Recently created', updated: 'Recently updated', discussed: 'Most discussed', voted: 'Most voted', contributors: 'Most contributors', popular: 'Most popular' };

export function Explore() {
  const [params, setParams] = useSearchParams();
  const get_ = (k: string) => params.get(k) ?? '';
  const [text, setText] = useState(get_('q'));
  const set = (key: string, value: string) => setParams((p) => {
    const next = new URLSearchParams(p);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== 'page') next.delete('page');
    return next;
  }, { replace: true });
  // Debounce typing before asking the server.
  useEffect(() => {
    if (text === (params.get('q') ?? '')) return;
    const t = setTimeout(() => set('q', text), 350);
    return () => clearTimeout(t);
  });
  const filters = { q: get_('q'), category: get_('category'), stage: get_('stage'), tag: get_('tag'), sort: get_('sort') || 'latest', page: Number(get_('page')) || 1 };
  const query = useQuery({ queryKey: ['ideas', filters], queryFn: () => get<Page<IdeaCardData>>('/ideas', filters), placeholderData: keepPreviousData });
  const select = (name: string, aria: string, all: string, options: [string, string][]) => (
    <select aria-label={aria} className="input !py-2 sm:w-auto" value={get_(name)} onChange={(e) => set(name, e.target.value)}>
      {all && <option value="">{all}</option>}
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
  return (
    <>
      <PageHeader title="Explore ideas" subtitle="Find something worth growing and add your thinking." />
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <div className="relative min-w-0 flex-1 sm:min-w-[16rem]">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input type="search" aria-label="Search ideas" className="input !py-2 !pl-9" placeholder="Title, description, tag or category" value={text} onChange={(e) => setText(e.target.value)} />
        </div>
        {select('category', 'Category', 'All categories', CATEGORIES.map((c) => [c, c]))}
        {select('stage', 'Development stage', 'All stages', STAGES.map((s) => [s, STAGE_LABEL[s]]))}
        {select('sort', 'Sort by', '', Object.entries(SORT_LABELS))}
      </div>
      {filters.tag && <button type="button" className="chip mb-4 bg-accent-light text-accent-dark" onClick={() => set('tag', '')}>#{filters.tag} · clear</button>}
      {query.isPending ? <Spinner /> : query.isError ? <ErrorState error={query.error} retry={() => query.refetch()} />
        : query.data.items.length ? <>
          <p className="mb-3 text-sm text-muted">{query.data.total} idea{query.data.total === 1 ? '' : 's'}</p>
          <IdeaGrid ideas={query.data.items} />
          <Pagination page={filters.page} pages={query.data.pages} onChange={(p) => set('page', String(p))} />
        </> : <Empty title="No ideas match" action={<Link to="/ideas/new" className="btn btn-primary">Start this idea</Link>}>Try other words or filters.</Empty>}
    </>
  );
}

interface Results { ideas: IdeaCardData[]; users: Person[]; tags: string[]; categories: string[] }
export function SearchPage() {
  const q = useSearchParams()[0].get('q') ?? '';
  const [tab, setTab] = useState<keyof Results>('ideas');
  const query = useQuery({ queryKey: ['search', q], queryFn: () => get<Results>('/search', { q }) });
  const tabs: [keyof Results, string][] = [['ideas', 'Ideas'], ['users', 'People'], ['categories', 'Categories'], ['tags', 'Tags']];
  return (
    <>
      <PageHeader title="Search" subtitle={q ? `Results for “${q}”` : 'Type something in the search bar.'} />
      {query.isPending ? <Spinner /> : query.isError ? <ErrorState error={query.error} retry={() => query.refetch()} /> : <>
        <div role="tablist" className="mb-5 flex gap-1 overflow-x-auto border-b border-line">
          {tabs.map(([k, name]) => <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)} className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium ${tab === k ? 'border-accent text-accent' : 'border-transparent text-muted'}`}>{name} ({query.data[k].length})</button>)}
        </div>
        {!query.data[tab].length ? <Empty title="Nothing found" />
          : tab === 'ideas' ? <IdeaGrid ideas={query.data.ideas} />
            : tab === 'users' ? <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{query.data.users.map((u) => <li key={u.id}><Link to={`/profile/${u.username}`} className="card flex items-center gap-3 p-4 hover:shadow-lift"><Avatar person={u} /><span className="min-w-0"><b className="block truncate text-sm">{u.fullName}</b><span className="text-xs text-muted">@{u.username}</span></span></Link></li>)}</ul>
              : <div className="flex flex-wrap gap-2">{query.data[tab].map((v) => <Link key={v as string} to={`/explore?${tab === 'tags' ? 'tag' : 'category'}=${encodeURIComponent(v as string)}`} className="chip bg-accent-light !px-4 !py-2 text-accent-dark">{tab === 'tags' ? '#' : ''}{v as string}</Link>)}</div>}
      </>}
    </>
  );
}
