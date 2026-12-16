import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { FileText, GitCompare, Lock } from 'lucide-react';
import { get } from '../../api/client';
import { Avatar, Button, Empty, ErrorState, Modal, Spinner } from '../../components/common/ui';
import { day, label } from '../../utils/format';
import type { FullSnapshot, Idea, Person, VersionRow } from '../../types';

const FIELD: Record<string, string> = { title: 'Title', shortDescription: 'Short description', problemStatement: 'Problem statement', proposedSolution: 'Proposed solution', targetAudience: 'Target audience', objectives: 'Objectives', category: 'Category', tags: 'Tags' };

function SnapshotModal({ ideaId, versionId, onClose }: { ideaId: string; versionId: string; onClose: () => void }) {
  const q = useQuery({ queryKey: ['idea', ideaId, 'version', versionId], queryFn: () => get<VersionRow & { snapshot: FullSnapshot }>(`/ideas/${ideaId}/versions/${versionId}`) });
  const s = q.data?.snapshot;
  const block = (t: string, v: string) => <section><h3 className="text-sm text-accent-dark">{t}</h3><p className="mt-1 whitespace-pre-wrap text-sm">{v || 'Not specified'}</p></section>;
  return (
    <Modal wide title={q.data ? `Version ${q.data.versionNumber} snapshot` : 'Version snapshot'} onClose={onClose}>
      {q.isPending ? <Spinner /> : q.isError ? <ErrorState error={q.error} /> : s && (
        <div className="space-y-4">
          <p className="flex items-center gap-2 rounded-xl bg-accent-faint p-3 text-xs text-muted"><Lock size={14} />Read-only. This is exactly how the idea looked when it was published.</p>
          <h2 className="text-xl">{s.title}</h2>
          {block('Short description', s.shortDescription)}{block('Problem', s.problemStatement)}{block('Solution', s.proposedSolution)}{block('Audience', s.targetAudience)}{block('Objectives', s.objectives)}
          <section><h3 className="text-sm text-accent-dark">Approved features</h3>{s.features.length ? <ul className="mt-1 list-disc pl-5 text-sm">{s.features.map((f) => <li key={f.id}><b>{f.title}</b> — {f.description}</li>)}</ul> : <p className="mt-1 text-sm text-muted">None</p>}</section>
          <section><h3 className="text-sm text-accent-dark">Contributors</h3><ul className="mt-2 flex flex-wrap gap-3">{s.contributors.map((c) => <li key={c.userId} className="flex items-center gap-2 text-sm"><Avatar person={c.user as Person | undefined} size={26} />{c.user?.fullName ?? 'Deleted user'}</li>)}</ul></section>
        </div>
      )}
    </Modal>
  );
}

interface Diff { from: string; to: string; fields: { field: string; before: string; after: string }[]; features: { added: { id: string; title: string }[]; removed: { id: string; title: string }[]; changed: { id: string; title: string }[] } }
function CompareModal({ ideaId, from, to, onClose }: { ideaId: string; from: VersionRow; to: VersionRow; onClose: () => void }) {
  const q = useQuery({ queryKey: ['idea', ideaId, 'compare', from.id, to.id], queryFn: () => get<Diff>(`/ideas/${ideaId}/versions/compare`, { from: from.id, to: to.id }) });
  const d = q.data;
  const none = d && !d.fields.length && !d.features.added.length && !d.features.removed.length && !d.features.changed.length;
  return (
    <Modal wide title={`Version ${from.versionNumber} → ${to.versionNumber}`} onClose={onClose}>
      {q.isPending ? <Spinner /> : q.isError ? <ErrorState error={q.error} /> : none ? <p className="text-sm text-muted">These two versions have identical content.</p> : d && (
        <div className="space-y-4">
          {d.fields.map((f) => (
            <section key={f.field}><h3 className="text-sm">{FIELD[f.field] ?? f.field}</h3>
              <p className="mt-1 whitespace-pre-wrap rounded-lg bg-[#FFE9EC] p-2 text-sm"><span className="sr-only">Before: </span>{f.before || '—'}</p>
              <p className="mt-1 whitespace-pre-wrap rounded-lg bg-[#DDF3E8] p-2 text-sm"><span className="sr-only">After: </span>{f.after || '—'}</p></section>
          ))}
          {([['added', 'Features added'], ['removed', 'Features removed'], ['changed', 'Features changed']] as const).map(([k, t]) => d.features[k].length > 0 && (
            <section key={k}><h3 className="text-sm">{t}</h3><ul className="mt-1 list-disc pl-5 text-sm">{d.features[k].map((f) => <li key={f.id}>{f.title}</li>)}</ul></section>
          ))}
        </div>
      )}
    </Modal>
  );
}

export function Versions({ idea }: { idea: Idea }) {
  const q = useQuery({ queryKey: ['idea', idea.id, 'versions'], queryFn: () => get<VersionRow[]>(`/ideas/${idea.id}/versions`) });
  const [view, setView] = useState<string | null>(null);
  const [pair, setPair] = useState<{ a: string; b: string }>({ a: '', b: '' });
  const [compare, setCompare] = useState<[VersionRow, VersionRow] | null>(null);
  if (q.isPending) return <Spinner />;
  if (q.isError) return <ErrorState error={q.error} retry={() => q.refetch()} />;
  const rows = q.data;
  if (!rows.length) return <Empty title="No versions yet">The owner publishes versions as the idea matures. Each one is a permanent snapshot.</Empty>;
  const a = rows.find((r) => r.id === pair.a); const b = rows.find((r) => r.id === pair.b);
  const ordered = a && b ? (new Date(a.createdAt) <= new Date(b.createdAt) ? [a, b] : [b, a]) as [VersionRow, VersionRow] : null;
  const picker = (k: 'a' | 'b', text: string) => (
    <select aria-label={text} className="input w-auto py-1.5" value={pair[k]} onChange={(e) => setPair({ ...pair, [k]: e.target.value })}>
      <option value="">{text}</option>{rows.map((r) => <option key={r.id} value={r.id}>v{r.versionNumber}</option>)}
    </select>
  );
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg">Version history <span className="text-sm font-normal text-muted">({rows.length})</span></h2>
        {rows.length > 1 && <div className="flex flex-wrap items-center gap-2">{picker('a', 'Compare…')}{picker('b', 'with…')}<Button small variant="secondary" disabled={!ordered || a?.id === b?.id} onClick={() => ordered && setCompare(ordered)}><GitCompare size={15} />Compare</Button></div>}
      </div>
      <ol className="relative space-y-4 border-l-2 border-accent-light pl-6">
        {rows.map((v, i) => (
          <li key={v.id} className="relative">
            <span className={`absolute -left-[33px] top-4 h-3.5 w-3.5 rounded-full border-2 border-white ${i === 0 ? 'bg-accent' : 'bg-[#C9C2F5]'}`} />
            <div className="card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex flex-wrap items-center gap-2 text-base">v{v.versionNumber} · {v.title}{i === 0 && <span className="chip bg-accent-light text-accent-dark">Latest</span>}{v.isFinal && <span className="chip bg-[#DDF3E8] text-[#1d6c4a]">Final</span>}</h3>
                <span className="text-xs text-muted">{day(v.createdAt)}</span>
              </div>
              <p className="mt-2 text-sm">{v.changeSummary}</p>
              {v.notes && <p className="mt-1 text-sm text-muted">{v.notes}</p>}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                <span className="flex items-center gap-2"><Avatar person={v.author} size={22} />Published by <Link to={`/profile/${v.author.username}`} className="hover:underline">{v.author.fullName}</Link></span>
                <Button small variant="outline" onClick={() => setView(v.id)}><FileText size={14} />View snapshot</Button>
              </div>
            </div>
          </li>
        ))}
      </ol>
      <p className="text-xs text-muted">Idea is {label(idea.status)} at version {idea.currentVersion}.</p>
      {view && <SnapshotModal ideaId={idea.id} versionId={view} onClose={() => setView(null)} />}
      {compare && <CompareModal ideaId={idea.id} from={compare[0]} to={compare[1]} onClose={() => setCompare(null)} />}
    </div>
  );
}
