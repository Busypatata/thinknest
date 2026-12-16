import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Loader2, X, ChevronLeft, ChevronRight, TriangleAlert } from 'lucide-react';
import { assetUrl, errorMessage } from '../../api/client';
import { EmptyNest } from './Art';

type Variant = 'primary' | 'secondary' | 'outline' | 'danger';
export function Button({ variant = 'primary', small, loading, className = '', children, disabled, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; small?: boolean; loading?: boolean }) {
  return (
    <button type="button" className={`btn btn-${variant} ${small ? 'btn-sm' : ''} ${className}`} disabled={disabled || loading} aria-busy={loading} {...props}>
      {loading && <Loader2 size={15} className="animate-spin" aria-hidden />}{children}
    </button>
  );
}

export function Field({ label, error, hint, count, max, children, optional }: { label: string; error?: string; hint?: string; count?: number; max?: number; optional?: boolean; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium">{label}{optional && <span className="ml-1 font-normal text-muted">(optional)</span>}</label>
        {max !== undefined && <span className={`text-xs ${(count ?? 0) > max ? 'text-danger' : 'text-muted'}`}>{count ?? 0}/{max}</span>}
      </div>
      {children(id)}
      {error ? <p role="alert" className="mt-1 text-xs text-danger">{error}</p> : hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function Avatar({ person, size = 36 }: { person?: { fullName: string; avatarUrl: string | null }; size?: number }) {
  const name = person?.fullName ?? 'Deleted user';
  const tone = ['bg-accent-light text-accent-dark', 'bg-[#FFE9C7] text-[#8a5a10]', 'bg-[#DDF3E8] text-[#1d6c4a]', 'bg-[#FFE1E8] text-[#9b3356]', 'bg-[#DEEAFF] text-[#2d55a0]'][name.charCodeAt(0) % 5];
  const style = { width: size, height: size, fontSize: size * 0.36 };
  return person?.avatarUrl
    ? <img src={assetUrl(person.avatarUrl)} alt={name} style={style} className="shrink-0 rounded-full border-2 border-white object-cover" />
    : <span role="img" aria-label={name} style={style} className={`inline-flex shrink-0 items-center justify-center rounded-full border-2 border-white font-semibold ${tone}`}>{name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()}</span>;
}

export const Spinner = ({ label = 'Loading' }: { label?: string }) => (
  <div role="status" className="flex items-center justify-center gap-2 py-16 text-sm text-muted"><Loader2 className="animate-spin text-accent" size={20} />{label}…</div>
);

export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  return (
    <div role="alert" className="card flex flex-col items-center gap-3 p-10 text-center">
      <TriangleAlert className="text-warning" />
      <p className="max-w-sm text-sm text-muted">{errorMessage(error)}</p>
      {retry && <Button variant="outline" onClick={retry}>Try again</Button>}
    </div>
  );
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line px-6 py-10 text-center">
      <EmptyNest />
      <h3 className="text-base">{title}</h3>
      {children && <p className="max-w-sm text-sm text-muted">{children}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={onClose} aria-label={title} className={`w-[calc(100%-1.5rem)] rounded-2xl border border-line p-0 text-ink shadow-lift backdrop:bg-ink/30 ${wide ? 'max-w-2xl' : 'max-w-md'}`}>
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
        <h2 className="text-lg">{title}</h2>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
      </div>
      <div className="max-h-[75vh] overflow-y-auto p-5">{children}</div>
    </dialog>
  );
}

export function Confirm({ title, message, action, loading, onConfirm, onClose, danger = true }: { title: string; message: string; action: string; loading?: boolean; danger?: boolean; onConfirm: () => void; onClose: () => void }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="text-sm text-muted">{message}</p>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button variant={danger ? 'danger' : 'primary'} loading={loading} onClick={onConfirm}>{action}</Button>
      </div>
    </Modal>
  );
}

export function Pagination({ page, pages, onChange }: { page: number; pages: number; onChange: (p: number) => void }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="mt-6 flex items-center justify-center gap-3 text-sm">
      <Button variant="outline" small disabled={page <= 1} onClick={() => onChange(page - 1)}><ChevronLeft size={15} />Previous</Button>
      <span className="text-muted">Page {page} of {pages}</span>
      <Button variant="outline" small disabled={page >= pages} onClick={() => onChange(page + 1)}>Next<ChevronRight size={15} /></Button>
    </nav>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-2xl sm:text-3xl">{title}</h1>{subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}</div>
      {action}
    </header>
  );
}
