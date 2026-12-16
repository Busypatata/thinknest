import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, GitCommitVertical, Lightbulb, MessagesSquare, Rocket, ThumbsUp, UserPlus } from 'lucide-react';
import { get } from '../../api/client';
import { useAuth } from '../../contexts/AuthContext';
import { Footer, PublicHeader } from '../../components/layout/Layout';
import { NestHero } from '../../components/common/Art';
import { IdeaGrid } from '../../components/ideas/IdeaCard';
import { Empty, ErrorState, Spinner } from '../../components/common/ui';
import type { IdeaCardData, Page } from '../../types';

const STEPS = [
  [Lightbulb, '#FFF0CC', '#8A5F0A', 'Start with an idea', 'One honest sentence about a problem is enough to begin.'],
  [UserPlus, '#EAE7FF', '#5445C0', 'Bring people together', 'Publish it openly or invite a few trusted people.'],
  [MessagesSquare, '#DCF4F2', '#14706A', 'Collect suggestions', 'Discuss in threads and gather concrete improvements.'],
  [ThumbsUp, '#FFE4EC', '#A8375F', 'Vote on features', 'See which parts matter most before deciding.'],
  [GitCommitVertical, '#DEEAFF', '#2D55A0', 'Track every evolution', 'Each published version is kept exactly as it was.'],
  [Rocket, '#E1F4E4', '#2A7A45', 'Turn it into a project', 'Finalize and download a clear project proposal.'],
] as const;

export function Landing() {
  const { user } = useAuth();
  const start = user ? '/ideas/new' : '/signup';
  const featured = useQuery({ queryKey: ['ideas', 'featured'], queryFn: () => get<Page<IdeaCardData>>('/ideas', { sort: 'popular' }) });
  return (
    <div>
      <PublicHeader />
      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-12 sm:px-6 md:grid-cols-[1.15fr_1fr] md:py-20">
          <div>
            <h1 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">Great ideas don't happen all at once. <span className="marker font-hand text-[1.2em] font-semibold text-accent-dark">They evolve.</span></h1>
            <p className="mt-5 max-w-lg text-base text-muted sm:text-lg">ThinkNest is a collaborative space where rough ideas become refined projects through discussion, feedback and collective thinking.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to={start} className="btn btn-primary !h-12 !px-6">Start with an idea<ArrowRight size={17} /></Link>
              <Link to="/explore" className="btn btn-outline !h-12 !px-6">Explore ideas</Link>
            </div>
          </div>
          <NestHero className="mx-auto w-full max-w-md" />
        </section>

        <section className="bg-gradient-to-b from-accent-faint to-white py-14" aria-labelledby="how">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 id="how" className="text-center font-hand text-4xl font-semibold">How an idea grows here</h2>
            <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {STEPS.map(([Icon, bg, fg, title, text], i) => (
                <li key={title} className="card flex gap-4 p-5">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl" style={{ background: bg, color: fg }}><Icon size={22} /></span>
                  <div><h3 className="text-base"><span className="mr-1.5 text-accent">{i + 1}.</span>{title}</h3><p className="mt-1 text-sm text-muted">{text}</p></div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6" aria-labelledby="featured">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
            <h2 id="featured" className="text-2xl">Ideas growing right now</h2>
            <Link to="/explore" className="link text-sm">See all ideas</Link>
          </div>
          {featured.isPending ? <Spinner /> : featured.isError ? <ErrorState error={featured.error} retry={() => featured.refetch()} />
            : featured.data.items.length ? <IdeaGrid ideas={featured.data.items.slice(0, 3)} />
              : <Empty title="The nest is waiting" action={<Link to={start} className="btn btn-primary">Share the first idea</Link>}>Public ideas will appear here.</Empty>}
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <div className="rounded-3xl bg-accent-light px-6 py-12 text-center">
            <h2 className="font-hand text-4xl font-semibold">Every great project has a beginning.</h2>
            <Link to={start} className="btn btn-primary mt-5">Create your first idea</Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
