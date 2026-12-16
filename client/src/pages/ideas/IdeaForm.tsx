import { useState, type KeyboardEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Globe, Lightbulb, Lock, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { CATEGORIES, createIdeaSchema, LIMITS, type CreateIdeaInput } from '@thinknest/shared';
import { errorMessage, fieldErrors, get, send } from '../../api/client';
import { Button, ErrorState, Field, PageHeader, Spinner } from '../../components/common/ui';
import type { Idea } from '../../types';

const blank: CreateIdeaInput = { title: '', shortDescription: '', problemStatement: '', proposedSolution: '', targetAudience: '', objectives: '', category: '' as never, visibility: 'PUBLIC', tags: [], features: [] };

export function IdeaFormPage() {
  const { id } = useParams();
  const existing = useQuery({ queryKey: ['idea', id], queryFn: () => get<Idea>(`/ideas/${id}`), enabled: !!id, staleTime: 0 });
  if (!id) return <IdeaForm initial={blank} />;
  if (existing.isPending) return <Spinner />;
  if (existing.isError) return <ErrorState error={existing.error} retry={() => existing.refetch()} />;
  const i = existing.data;
  if (i.viewerRole !== 'OWNER' || i.status !== 'ACTIVE') return <ErrorState error={null} />;
  return <IdeaForm id={id} initial={{ ...blank, title: i.title, shortDescription: i.shortDescription, problemStatement: i.problemStatement, proposedSolution: i.proposedSolution, targetAudience: i.targetAudience, objectives: i.objectives, category: i.category as never, visibility: i.visibility, tags: i.tags }} stage={i.stage} />;
}

function IdeaForm({ id, initial, stage: initialStage }: { id?: string; initial: CreateIdeaInput; stage?: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [tag, setTag] = useState('');
  const [stage, setStage] = useState(initialStage);
  const { register, control, handleSubmit, watch, setValue, setError, formState: { errors, isSubmitting } } = useForm<CreateIdeaInput>({ resolver: zodResolver(createIdeaSchema), defaultValues: initial });
  const features = useFieldArray({ control, name: 'features' });
  const values = watch();
  const tags = values.tags ?? [];
  const addTag = () => {
    const next = tag.trim().toLowerCase().replace(/^#/, '');
    if (next && !tags.includes(next) && tags.length < 8) setValue('tags', [...tags, next.slice(0, 24)]);
    setTag('');
  };
  const onTagKey = (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(); } };

  const submit = handleSubmit(async (data) => {
    try {
      if (id) {
        const { features: _unused, ...changes } = data;
        await send('patch', `/ideas/${id}`, { ...changes, ...(stage ? { stage } : {}) });
        await queryClient.invalidateQueries();
        toast.success('Draft saved. Publish a version when you reach a milestone.');
        navigate(`/workspace/${id}`);
      } else {
        const res = await send<{ id: string }>('post', '/ideas', data);
        await queryClient.invalidateQueries();
        toast.success(res.message);
        navigate(`/workspace/${res.data.id}`);
      }
    } catch (e) {
      fieldErrors(e).forEach((f) => setError(f.field as keyof CreateIdeaInput, { message: f.message }));
      toast.error(errorMessage(e));
    }
  }, () => toast.error('Please fix the highlighted fields.'));

  const area = (name: 'problemStatement' | 'proposedSolution' | 'objectives', labelText: string, placeholder: string, max: number, optional = false) => (
    <Field label={labelText} optional={optional} error={errors[name]?.message} count={values[name]?.length} max={max}>
      {(fid) => <textarea id={fid} rows={4} className="input" placeholder={placeholder} {...register(name)} />}
    </Field>
  );
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={id ? 'Edit idea' : 'Create a new idea'} subtitle={id ? 'These are working changes. They do not create a version.' : 'It does not need to be perfect. It will be saved as version 0.1.'} />
      {!id && <p className="mb-5 flex gap-2 rounded-2xl bg-[#FFF6D9] p-4 text-sm text-[#6e5210]"><Lightbulb size={18} className="shrink-0" />Describe the problem first. People help most when they can picture who is stuck and why.</p>}
      <form onSubmit={submit} noValidate className="space-y-5">
        <fieldset className="card space-y-4 p-5">
          <legend className="sr-only">Basic information</legend>
          <h2 className="text-lg">Basic information</h2>
          <Field label="Idea title" error={errors.title?.message} count={values.title.length} max={LIMITS.title}>{(f) => <input id={f} className="input" placeholder="Name it in a few words" {...register('title')} />}</Field>
          <Field label="Short description" error={errors.shortDescription?.message} count={values.shortDescription.length} max={LIMITS.short}>{(f) => <textarea id={f} rows={2} className="input" placeholder="One or two sentences shown on the idea card" {...register('shortDescription')} />}</Field>
          {area('problemStatement', 'Problem statement', 'What goes wrong today, and for whom?', LIMITS.long)}
          {area('proposedSolution', 'Proposed solution', 'How might this fix it?', LIMITS.long)}
          <Field label="Target audience" error={errors.targetAudience?.message} count={values.targetAudience.length} max={500}>{(f) => <input id={f} className="input" placeholder="Who is it for?" {...register('targetAudience')} />}</Field>
          {area('objectives', 'Project objectives', 'What would success look like? Needed before finalizing.', 2000, true)}
        </fieldset>
        <fieldset className="card space-y-4 p-5">
          <legend className="sr-only">Classification</legend>
          <h2 className="text-lg">Classification</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category" error={errors.category?.message}>{(f) => <select id={f} className="input" {...register('category')}><option value="">Choose one</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>}</Field>
            <Field label="Tags" optional hint="Press Enter or comma to add, up to 8">{(f) => <input id={f} className="input" value={tag} maxLength={24} onChange={(e) => setTag(e.target.value)} onKeyDown={onTagKey} onBlur={addTag} />}</Field>
          </div>
          {tags.length > 0 && <ul className="flex flex-wrap gap-2">{tags.map((t) => <li key={t} className="chip gap-1 bg-accent-light text-accent-dark">#{t}<button type="button" aria-label={`Remove tag ${t}`} onClick={() => setValue('tags', tags.filter((x) => x !== t))}><X size={13} /></button></li>)}</ul>}
          {id && <Field label="Development stage">{(f) => <select id={f} className="input" value={stage} onChange={(e) => setStage(e.target.value)}><option value="CONCEPT">Fresh concept</option><option value="FEEDBACK">Gathering feedback</option><option value="REFINING">Refining</option></select>}</Field>}
          <div role="radiogroup" aria-label="Visibility" className="grid gap-3 sm:grid-cols-2">
            {([['PUBLIC', Globe, 'Public', 'Anyone can discover and view it.'], ['PRIVATE', Lock, 'Private', 'Only you and invited collaborators.']] as const).map(([v, Icon, name, text]) => (
              <label key={v} className={`flex cursor-pointer gap-3 rounded-xl border p-3 ${values.visibility === v ? 'border-accent bg-accent-faint' : 'border-line'}`}>
                <input type="radio" value={v} className="mt-1 accent-accent" {...register('visibility')} />
                <span><span className="flex items-center gap-1.5 text-sm font-semibold"><Icon size={15} />{name}</span><span className="text-xs text-muted">{text}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        {!id && (
          <fieldset className="card space-y-4 p-5">
            <legend className="sr-only">Initial feature ideas</legend>
            <h2 className="text-lg">Initial feature ideas <span className="text-sm font-normal text-muted">(optional)</span></h2>
            {features.fields.map((field, i) => (
              <div key={field.id} className="space-y-3 rounded-xl border border-line bg-wash p-4">
                <div className="flex items-center justify-between"><b className="text-sm">Feature {i + 1}</b><button type="button" className="icon-btn" aria-label={`Remove feature ${i + 1}`} onClick={() => features.remove(i)}><Trash2 size={16} /></button></div>
                <Field label="Feature title" error={errors.features?.[i]?.title?.message}>{(f) => <input id={f} className="input" {...register(`features.${i}.title`)} />}</Field>
                <Field label="Feature description" error={errors.features?.[i]?.description?.message}>{(f) => <textarea id={f} rows={2} className="input" {...register(`features.${i}.description`)} />}</Field>
                <Field label="Priority" optional>{(f) => <select id={f} className="input sm:w-48" {...register(`features.${i}.priority`, { setValueAs: (v) => v || null })}><option value="">None</option><option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option></select>}</Field>
              </div>
            ))}
            <Button variant="secondary" disabled={features.fields.length >= 20} onClick={() => features.append({ title: '', description: '', priority: null })}><Plus size={16} />Add feature</Button>
          </fieldset>
        )}
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="outline" onClick={() => navigate(-1)}>Cancel</Button>
          <Button type="submit" loading={isSubmitting}>{id ? 'Save changes' : 'Publish Idea'}</Button>
        </div>
      </form>
    </div>
  );
}
