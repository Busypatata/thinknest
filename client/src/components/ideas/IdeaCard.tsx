import { Link, useNavigate } from 'react-router-dom';
import { Bookmark, Lightbulb, MessageCircle, ThumbsUp, Users } from 'lucide-react';
import { Avatar } from '../common/ui';
import { CategoryChip, categoryStyle } from './category';
import { useAction } from '../../hooks/useAction';
import { useAuth } from '../../contexts/AuthContext';
import { ago, STAGE_LABEL } from '../../utils/format';
import type { IdeaCardData } from '../../types';

export function BookmarkButton({ ideaId, saved }: { ideaId: string; saved: boolean }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const act = useAction([['ideas'], ['bookmarks'], ['idea', ideaId], ['search'], ['profile']]);
  return (
    <button type="button" className="icon-btn relative z-10" aria-pressed={saved} aria-label={saved ? 'Remove bookmark' : 'Bookmark idea'} disabled={act.isPending}
      onClick={() => (user ? act.mutate({ method: saved ? 'delete' : 'post', url: `/ideas/${ideaId}/bookmark` }) : navigate('/login', { state: { from: `/ideas/${ideaId}` } }))}>
      <Bookmark size={18} className={saved ? 'fill-accent text-accent' : ''} />
    </button>
  );
}

export function IdeaCard({ idea, workspace }: { idea: IdeaCardData; workspace?: boolean }) {
  const [, tint] = categoryStyle(idea.category);
  const stats = [[Users, idea.contributorCount, 'contributors'], [Lightbulb, idea.suggestionCount, 'suggestions'], [ThumbsUp, idea.voteCount, 'votes'], [MessageCircle, idea.commentCount, 'comments']] as const;
  return (
    <article className="card relative flex min-w-0 flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-lift" style={{ backgroundImage: `linear-gradient(180deg, ${tint}66, #fff 90px)` }}>
      <div className="flex items-start justify-between gap-2">
        <CategoryChip category={idea.category} />
        <BookmarkButton ideaId={idea.id} saved={idea.bookmarked} />
      </div>
      <h3 className="mt-2 text-lg leading-snug">
        {/* The stretched link makes the whole card clickable. */}
        <Link to={`/${workspace ? 'workspace' : 'ideas'}/${idea.id}`} className="after:absolute after:inset-0 after:rounded-2xl">{idea.title}</Link>
      </h3>
      <p className="mt-1.5 line-clamp-2 text-sm text-muted">{idea.shortDescription}</p>
      {idea.tags.length > 0 && <p className="mt-2 line-clamp-1 text-xs text-muted">{idea.tags.map((t) => `#${t}`).join('  ')}</p>}
      <div className="mt-auto pt-4">
        <div className="flex items-center justify-between gap-2 text-xs text-muted">
          <Link to={`/profile/${idea.owner.username}`} className="relative z-10 flex min-w-0 items-center gap-2 hover:text-accent">
            <Avatar person={idea.owner} size={26} /><span className="truncate">{idea.owner.fullName}</span>
          </Link>
          <span className="chip shrink-0 bg-wash text-muted">{idea.status === 'ARCHIVED' ? 'Archived' : STAGE_LABEL[idea.stage]} · v{idea.currentVersion}</span>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line pt-3 text-xs text-muted">
          {stats.map(([Icon, n, name]) => <span key={name} className="flex items-center gap-1" title={name}><Icon size={14} aria-hidden />{n}<span className="sr-only"> {name}</span></span>)}
          <span className="ml-auto">{ago(idea.updatedAt)}</span>
        </div>
      </div>
    </article>
  );
}

export const IdeaGrid = ({ ideas, workspace }: { ideas: IdeaCardData[]; workspace?: boolean }) => (
  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{ideas.map((i) => <IdeaCard key={i.id} idea={i} workspace={workspace} />)}</div>
);
