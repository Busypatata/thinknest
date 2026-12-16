export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 font-display text-lg font-extrabold text-ink">
      <img src="/favicon.svg" alt="" width={32} height={32} />
      {compact ? <span className="sr-only">ThinkNest</span> : 'ThinkNest'}
    </span>
  );
}
