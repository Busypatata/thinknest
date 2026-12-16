import { Cpu, GraduationCap, ListChecks, HeartPulse, Leaf, PiggyBank, HandHeart, Clapperboard, Shapes, type LucideIcon } from 'lucide-react';

const styles: Record<string, [LucideIcon, string, string]> = {
  Technology: [Cpu, '#EAE7FF', '#5445C0'], Education: [GraduationCap, '#FFE4EC', '#A8375F'], Productivity: [ListChecks, '#DCF4F2', '#14706A'],
  Healthcare: [HeartPulse, '#FFE5E0', '#B0432F'], Environment: [Leaf, '#E1F4E4', '#2A7A45'], Finance: [PiggyBank, '#FFF0CC', '#8A5F0A'],
  'Social Impact': [HandHeart, '#FFEBDB', '#A4541A'], Entertainment: [Clapperboard, '#F3E5FF', '#7A39A8'], Other: [Shapes, '#E8EDF5', '#4C5A73'],
};
export const categoryStyle = (c: string) => styles[c] ?? styles.Other;

export function CategoryChip({ category }: { category: string }) {
  const [Icon, bg, fg] = categoryStyle(category);
  return <span className="chip gap-1.5" style={{ background: bg, color: fg }}><Icon size={13} aria-hidden />{category}</span>;
}
export function CategoryBlob({ category, size = 56 }: { category: string; size?: number }) {
  const [Icon, bg, fg] = categoryStyle(category);
  return <span aria-hidden className="inline-flex shrink-0 items-center justify-center rounded-[38%_62%_55%_45%/48%_45%_55%_52%]" style={{ background: bg, color: fg, width: size, height: size }}><Icon size={size * 0.46} strokeWidth={1.8} /></span>;
}
