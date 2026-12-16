/* Original ThinkNest doodles: eggs are ideas, the nest is where they grow. */
const stroke = { stroke: '#343052', strokeWidth: 2.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };

const Sparkle = ({ x, y, s = 1, color = '#8B7CF0' }: { x: number; y: number; s?: number; color?: string }) => (
  <path transform={`translate(${x} ${y}) scale(${s})`} d="M0-9C1.5-3 3-1.5 9 0 3 1.5 1.5 3 0 9-1.5 3-3 1.5-9 0-3-1.5-1.5-3 0-9Z" fill={color} />
);

const Nest = () => (
  <g>
    <path d="M62 196c10 62 206 62 216 0-44 22-172 22-216 0Z" fill="#F6D9A8" />
    <path d="M62 196c10 62 206 62 216 0M58 190c50 30 174 30 224 0M70 214c40 22 148 24 200-4M92 236c36 12 112 12 154-6M82 200l66 36M258 200l-70 42M128 210l84 14M46 184l34 16M294 182l-32 20" {...stroke} stroke="#8A6433" />
  </g>
);

export function NestHero({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 340 280" className={className} role="img" aria-label="A glowing idea egg resting in a nest">
      <ellipse cx="170" cy="140" rx="140" ry="124" fill="#F4F2FF" />
      <ellipse cx="128" cy="176" rx="30" ry="40" fill="#CDEBDD" transform="rotate(-18 128 176)" />
      <ellipse cx="220" cy="180" rx="28" ry="38" fill="#FFD9E0" transform="rotate(16 220 180)" />
      <path d="M172 72c34 0 56 52 56 84 0 34-24 52-56 52s-56-18-56-52c0-32 22-84 56-84Z" fill="#FFE59A" />
      <path d="M172 72c34 0 56 52 56 84 0 34-24 52-56 52s-56-18-56-52c0-32 22-84 56-84Z" {...stroke} />
      <path d="M150 150q6-8 12 0M184 150q6-8 12 0M160 168q13 12 26 0" {...stroke} />
      <Nest />
      <path d="M172 52V34M128 66l-14-15M216 66l14-15" {...stroke} stroke="#E0A526" />
      <g transform="rotate(-9 62 92)"><rect x="34" y="68" width="52" height="50" rx="7" fill="#D9E6FF" /><path d="M44 83h32M44 94h24M44 105h28" {...stroke} stroke="#6D83B8" /></g>
      <g transform="rotate(10 280 112)"><rect x="256" y="90" width="48" height="46" rx="7" fill="#E4F6D8" /><path d="M267 113l9 9 16-18" {...stroke} stroke="#3F8A58" /></g>
      <Sparkle x={92} y={46} /><Sparkle x={270} y={52} s={1.3} color="#F2A9C0" /><Sparkle x={46} y={150} s={0.7} color="#F5B942" />
    </svg>
  );
}

export function BirdArt({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 340 280" className={className} aria-hidden="true">
      <Nest />
      <ellipse cx="138" cy="186" rx="24" ry="30" fill="#FFE59A" />
      <ellipse cx="180" cy="190" rx="22" ry="28" fill="#CDEBDD" />
      <path d="M206 190c-18-38 0-78 34-78 26 0 42 20 42 44 0 28-26 48-76 34Z" fill="#B9AEF8" />
      <path d="M206 190c-18-38 0-78 34-78 26 0 42 20 42 44 0 28-26 48-76 34ZM228 160c14 2 30 14 30 26-18 2-30-8-30-26ZM214 138l-22 4 20 12" {...stroke} />
      <circle cx="232" cy="136" r="4" fill="#343052" />
      <path d="M118 62c26-18 52-10 58 12M176 74l2-14M176 74l-13-5" {...stroke} stroke="#8B7CF0" />
      <Sparkle x={76} y={104} /><Sparkle x={292} y={82} color="#F2A9C0" /><Sparkle x={220} y={60} s={0.8} color="#F5B942" />
    </svg>
  );
}

export function EmptyNest({ className = 'h-28' }: { className?: string }) {
  return (
    <svg viewBox="30 110 280 150" className={className} aria-hidden="true">
      <ellipse cx="170" cy="182" rx="28" ry="36" fill="#EAE7FF" />
      <ellipse cx="170" cy="182" rx="28" ry="36" {...stroke} strokeDasharray="6 7" />
      <Nest /><Sparkle x={228} y={140} />
    </svg>
  );
}
