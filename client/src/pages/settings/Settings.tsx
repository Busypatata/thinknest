import { useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Camera } from 'lucide-react';
import { NOTIFICATION_TYPES, LIMITS } from '@thinknest/shared';
import { api, errorMessage, fieldErrors, send } from '../../api/client';
import { Avatar, Button, Field, Modal, PageHeader } from '../../components/common/ui';
import { useAuth } from '../../contexts/AuthContext';
import { label } from '../../utils/format';
import type { Me } from '../../types';

const Section = ({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) => (
  <section className="card p-5 sm:p-6"><h2 className="text-lg">{title}</h2>{hint && <p className="mb-4 mt-1 text-sm text-muted">{hint}</p>}<div className={hint ? '' : 'mt-4'}>{children}</div></section>
);
const list = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);

function ProfileForm({ me }: { me: Me }) {
  const { setUser } = useAuth();
  const [f, setF] = useState({ fullName: me.fullName, username: me.username, bio: me.bio, skills: me.skills.join(', '), interests: me.interests.join(', ') });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErrors({});
    try { const res = await send<Me>('patch', '/users/me', { fullName: f.fullName, username: f.username, bio: f.bio, skills: list(f.skills), interests: list(f.interests) }); setUser(res.data); toast.success(res.message); }
    catch (err) { setErrors(Object.fromEntries(fieldErrors(err).map((x) => [x.field, x.message]))); toast.error(errorMessage(err)); }
    setBusy(false);
  };
  const photo = async (picked?: File) => {
    if (!picked) return;
    setPhotoBusy(true);
    const body = new FormData(); body.append('file', picked);
    try { const res = await api.post('/users/me/avatar', body); setUser(res.data.data); toast.success(res.data.message); } catch (err) { toast.error(errorMessage(err)); }
    setPhotoBusy(false); if (file.current) file.current.value = '';
  };
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <Section title="Profile" hint="This is what other people see on your public profile.">
      <div className="mb-5 flex items-center gap-4">
        <Avatar person={me} size={72} />
        <input ref={file} type="file" hidden accept="image/png,image/jpeg,image/webp" aria-label="Choose a profile photo" onChange={(e) => photo(e.target.files?.[0])} />
        <Button variant="outline" small loading={photoBusy} onClick={() => file.current?.click()}><Camera size={15} />Change photo</Button>
      </div>
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" error={errors.fullName}>{(id) => <input id={id} className="input" value={f.fullName} onChange={set('fullName')} required maxLength={80} />}</Field>
        <Field label="Username" error={errors.username}>{(id) => <input id={id} className="input" value={f.username} onChange={set('username')} required />}</Field>
        <div className="sm:col-span-2"><Field label="Bio" error={errors.bio} max={LIMITS.bio} count={f.bio.length} optional>{(id) => <textarea id={id} className="input" rows={3} value={f.bio} onChange={set('bio')} maxLength={LIMITS.bio} />}</Field></div>
        <Field label="Skills" hint="Separate with commas" error={errors.skills} optional>{(id) => <input id={id} className="input" value={f.skills} onChange={set('skills')} />}</Field>
        <Field label="Interests" hint="Separate with commas" error={errors.interests} optional>{(id) => <input id={id} className="input" value={f.interests} onChange={set('interests')} />}</Field>
        <div className="sm:col-span-2"><Button type="submit" loading={busy}>Save profile</Button></div>
      </form>
    </Section>
  );
}

function Account({ me }: { me: Me }) {
  const [email, setEmail] = useState({ email: '', password: '' });
  const [pw, setPw] = useState({ currentPassword: '', password: '', confirmPassword: '' });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState('');
  const run = (name: string, fn: () => Promise<{ message: string }>, done: () => void) => async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(name); setErrs({});
    try { toast.success((await fn()).message); done(); } catch (err) { setErrs(Object.fromEntries(fieldErrors(err).map((x) => [x.field, x.message]))); toast.error(errorMessage(err)); }
    setBusy('');
  };
  return (
    <Section title="Account" hint={`Signed in as ${me.email}${me.emailVerified ? '' : ' (not verified yet)'}.`}>
      <div className="grid gap-8 lg:grid-cols-2">
        <form onSubmit={run('email', () => send('patch', '/users/me/email', email), () => setEmail({ email: '', password: '' }))} className="space-y-3">
          <h3 className="text-base">Change email</h3>
          <Field label="New email" error={errs.email}>{(id) => <input id={id} type="email" className="input" value={email.email} onChange={(e) => setEmail({ ...email, email: e.target.value })} required autoComplete="email" />}</Field>
          <Field label="Current password" error={errs.password}>{(id) => <input id={id} type="password" className="input" value={email.password} onChange={(e) => setEmail({ ...email, password: e.target.value })} required autoComplete="current-password" />}</Field>
          <Button type="submit" variant="secondary" loading={busy === 'email'}>Send confirmation link</Button>
        </form>
        <form onSubmit={run('pw', () => send('patch', '/users/me/password', pw), () => setPw({ currentPassword: '', password: '', confirmPassword: '' }))} className="space-y-3">
          <h3 className="text-base">Change password</h3>
          <Field label="Current password" error={errs.currentPassword}>{(id) => <input id={id} type="password" className="input" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} required autoComplete="current-password" />}</Field>
          <Field label="New password" error={errs.password} hint="At least 8 characters with letters and numbers.">{(id) => <input id={id} type="password" className="input" value={pw.password} onChange={(e) => setPw({ ...pw, password: e.target.value })} required autoComplete="new-password" />}</Field>
          <Field label="Confirm new password" error={errs.confirmPassword}>{(id) => <input id={id} type="password" className="input" value={pw.confirmPassword} onChange={(e) => setPw({ ...pw, confirmPassword: e.target.value })} required autoComplete="new-password" />}</Field>
          <Button type="submit" variant="secondary" loading={busy === 'pw'}>Update password</Button>
        </form>
      </div>
    </Section>
  );
}

function Preferences({ me }: { me: Me }) {
  const { setUser } = useAuth();
  const [busy, setBusy] = useState(false);
  const patch = async (body: Partial<Pick<Me, 'emailNotifications' | 'mutedTypes' | 'publicProfile' | 'showActivity'>>) => {
    setBusy(true);
    try { const res = await send<Me>('patch', '/users/me/preferences', body); setUser(res.data); toast.success(res.message); } catch (e) { toast.error(errorMessage(e)); }
    setBusy(false);
  };
  const toggle = (text: string, desc: string, on: boolean, change: (v: boolean) => void) => (
    <label key={text} className="flex items-start justify-between gap-4 py-3">
      <span><span className="block text-sm font-medium">{text}</span><span className="text-xs text-muted">{desc}</span></span>
      <input type="checkbox" role="switch" className="mt-1 h-5 w-5 shrink-0 accent-accent" checked={on} disabled={busy} onChange={(e) => change(e.target.checked)} />
    </label>
  );
  return (
    <>
      <Section title="Notifications" hint="Choose which updates reach you. Muted types are not saved at all.">
        <div className="divide-y divide-line">
          {toggle('Email notifications', 'Also send important updates to your inbox.', me.emailNotifications, (v) => patch({ emailNotifications: v }))}
          {NOTIFICATION_TYPES.map((t) => toggle(label(t), `Notify me about ${label(t).toLowerCase()} events.`, !me.mutedTypes.includes(t), (v) => patch({ mutedTypes: v ? me.mutedTypes.filter((x) => x !== t) : [...me.mutedTypes, t] })))}
        </div>
      </Section>
      <Section title="Privacy">
        <div className="divide-y divide-line">
          {toggle('Public profile', 'Anyone can see your bio, skills and public ideas.', me.publicProfile, (v) => patch({ publicProfile: v }))}
          {toggle('Show my activity', 'List recent activity on public ideas on your profile.', me.showActivity, (v) => patch({ showActivity: v }))}
        </div>
      </Section>
    </>
  );
}

function DeleteAccount() {
  const { clearSession } = useAuth();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true);
    try { await send('delete', '/users/me', { password }); toast.success('Your account was deleted'); clearSession(); }
    catch (err) { toast.error(errorMessage(err)); setBusy(false); }
  };
  return (
    <Section title="Delete account" hint="Your profile is removed and your name disappears from comments and versions (shown as “Deleted user”). Ideas you own are archived. This cannot be undone.">
      <Button variant="danger" onClick={() => setOpen(true)}>Delete my account</Button>
      {open && (
        <Modal title="Delete your account" onClose={() => setOpen(false)}>
          <form onSubmit={submit} className="space-y-4">
            <Field label="Confirm with your password">{(id) => <input id={id} type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />}</Field>
            <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" variant="danger" loading={busy}>Delete permanently</Button></div>
          </form>
        </Modal>
      )}
    </Section>
  );
}

export function SettingsPage() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Settings" subtitle="Manage your profile, account and privacy." />
      <ProfileForm me={user} /><Account me={user} /><Preferences me={user} /><DeleteAccount />
    </div>
  );
}
