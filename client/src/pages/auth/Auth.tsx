import { forwardRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useForm, type FieldValues, type Path, type UseFormSetError } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { Eye, EyeOff, MailCheck } from 'lucide-react';
import { forgotSchema, loginSchema, registerSchema, resetSchema } from '@thinknest/shared';
import type { z } from 'zod';
import { errorMessage, fieldErrors, get, send } from '../../api/client';
import { useAuth } from '../../contexts/AuthContext';
import { Button, ErrorState, Field, Spinner } from '../../components/common/ui';
import { BirdArt } from '../../components/common/Art';
import { Logo } from '../../components/common/Logo';

function Frame({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen md:grid-cols-[2fr_3fr]">
      <aside className="hidden flex-col justify-between bg-accent-faint p-8 md:flex">
        <Link to="/"><Logo /></Link>
        <div>
          <p className="font-hand text-4xl font-semibold leading-tight">A warm place for half-formed ideas.</p>
          <p className="mt-3 text-sm text-muted">Share early, refine together, keep every step.</p>
          <BirdArt className="mt-6 w-full max-w-sm" />
        </div>
        <span />
      </aside>
      <main className="flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm">
          <Link to="/" className="mb-8 inline-block md:hidden"><Logo /></Link>
          <h1 className="text-3xl">{title}</h1>
          <p className="mb-6 mt-1 text-sm text-muted">{subtitle}</p>
          {children}
        </div>
      </main>
    </div>
  );
}

function applyErrors<T extends FieldValues>(e: unknown, setError: UseFormSetError<T>) {
  const fields = fieldErrors(e);
  fields.forEach((f) => setError(f.field as Path<T>, { message: f.message }));
  setError('root', { message: errorMessage(e) });
}
const RootError = ({ message }: { message?: string }) => (message ? <p role="alert" className="rounded-xl bg-[#FDECEC] px-3 py-2 text-sm text-danger">{message}</p> : null);

const PasswordInput = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function PasswordInput(props, ref) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input {...props} ref={ref} type={show ? 'text' : 'password'} className="input !pr-11" />
      <button type="button" className="icon-btn absolute right-0.5 top-0.5 !h-9 !w-9" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>
    </div>
  );
});

export function Login() {
  const { signIn } = useAuth();
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<z.input<typeof loginSchema>>({ resolver: zodResolver(loginSchema), defaultValues: { identifier: '', password: '', remember: false } });
  const submit = handleSubmit(async (values) => { try { await signIn('login', values); } catch (e) { applyErrors(e, setError); } });
  return (
    <Frame title="Welcome back" subtitle="Log in to your nest.">
      <form onSubmit={submit} noValidate className="space-y-4">
        <RootError message={errors.root?.message} />
        <Field label="Email or username" error={errors.identifier?.message}>{(id) => <input id={id} className="input" autoComplete="username" {...register('identifier')} />}</Field>
        <Field label="Password" error={errors.password?.message}>{(id) => <PasswordInput id={id} autoComplete="current-password" {...register('password')} />}</Field>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" className="accent-accent" {...register('remember')} />Remember me</label>
          <Link to="/forgot-password" className="link">Forgot password?</Link>
        </div>
        <Button type="submit" className="w-full" loading={isSubmitting}>Log in</Button>
        <p className="text-center text-sm text-muted">New here? <Link to="/signup" className="link">Create an account</Link></p>
      </form>
    </Frame>
  );
}

export function Signup() {
  const { signIn } = useAuth();
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<z.input<typeof registerSchema>>({ resolver: zodResolver(registerSchema), defaultValues: { fullName: '', username: '', email: '', password: '', confirmPassword: '', acceptTerms: false } });
  // Send the raw values; the server validates and normalises them again.
  const submit = handleSubmit(async (_parsed, event) => {
    const form = new FormData(event!.target as HTMLFormElement);
    try { await signIn('register', { ...Object.fromEntries(form), acceptTerms: form.has('acceptTerms') }); }
    catch (e) { applyErrors(e, setError); }
  });
  return (
    <Frame title="Create your account" subtitle="Free to start. Bring one idea.">
      <form onSubmit={submit} noValidate className="space-y-4">
        <RootError message={errors.root?.message} />
        <Field label="Full name" error={errors.fullName?.message}>{(id) => <input id={id} className="input" autoComplete="name" {...register('fullName')} />}</Field>
        <Field label="Username" hint="3-20 letters, numbers or underscores" error={errors.username?.message}>{(id) => <input id={id} className="input" autoComplete="username" {...register('username')} />}</Field>
        <Field label="Email address" error={errors.email?.message}>{(id) => <input id={id} type="email" className="input" autoComplete="email" {...register('email')} />}</Field>
        <Field label="Password" hint="8+ characters, mixing three character types" error={errors.password?.message}>{(id) => <PasswordInput id={id} autoComplete="new-password" {...register('password')} />}</Field>
        <Field label="Confirm password" error={errors.confirmPassword?.message}>{(id) => <PasswordInput id={id} autoComplete="new-password" {...register('confirmPassword')} />}</Field>
        <div>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 accent-accent" {...register('acceptTerms')} /><span>I agree to the <Link className="link" to="/terms" target="_blank">Terms</Link> and <Link className="link" to="/privacy" target="_blank">Privacy Policy</Link></span></label>
          {errors.acceptTerms && <p role="alert" className="mt-1 text-xs text-danger">{errors.acceptTerms.message}</p>}
        </div>
        <Button type="submit" className="w-full" loading={isSubmitting}>Sign up</Button>
        <p className="text-center text-sm text-muted">Already have an account? <Link to="/login" className="link">Log in</Link></p>
      </form>
    </Frame>
  );
}

export function ForgotPassword() {
  const [sent, setSent] = useState('');
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<z.input<typeof forgotSchema>>({ resolver: zodResolver(forgotSchema), defaultValues: { email: '' } });
  const submit = handleSubmit(async (values) => { try { setSent((await send('post', '/auth/forgot-password', values)).message); } catch (e) { applyErrors(e, setError); } });
  return (
    <Frame title="Reset your password" subtitle="We'll email you a link that works for 30 minutes.">
      {sent ? <div className="card p-5 text-center text-sm"><MailCheck className="mx-auto mb-2 text-success" />{sent}<Link to="/login" className="link mt-3 block">Back to log in</Link></div> : (
        <form onSubmit={submit} noValidate className="space-y-4">
          <RootError message={errors.root?.message} />
          <Field label="Email address" error={errors.email?.message}>{(id) => <input id={id} type="email" className="input" {...register('email')} />}</Field>
          <Button type="submit" className="w-full" loading={isSubmitting}>Send reset link</Button>
          <Link to="/login" className="link block text-center text-sm">Back to log in</Link>
        </form>
      )}
    </Frame>
  );
}

export function ResetPassword() {
  const { token = '' } = useParams();
  const { clearSession } = useAuth();
  const navigate = useNavigate();
  const check = useQuery({ queryKey: ['reset', token], queryFn: () => get(`/auth/reset-password/${token}`), retry: false });
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<z.input<typeof resetSchema>>({ resolver: zodResolver(resetSchema), defaultValues: { token, password: '', confirmPassword: '' } });
  const submit = handleSubmit(async (values) => {
    try { await send('post', '/auth/reset-password', values); clearSession(); navigate('/login'); }
    catch (e) { applyErrors(e, setError); }
  });
  return (
    <Frame title="Choose a new password" subtitle="This signs you out everywhere.">
      {check.isPending ? <Spinner /> : check.isError ? <><ErrorState error={check.error} /><Link to="/forgot-password" className="link mt-3 block text-center text-sm">Request a new link</Link></> : (
        <form onSubmit={submit} noValidate className="space-y-4">
          <RootError message={errors.root?.message} />
          <Field label="New password" error={errors.password?.message}>{(id) => <PasswordInput id={id} autoComplete="new-password" {...register('password')} />}</Field>
          <Field label="Confirm new password" error={errors.confirmPassword?.message}>{(id) => <PasswordInput id={id} autoComplete="new-password" {...register('confirmPassword')} />}</Field>
          <Button type="submit" className="w-full" loading={isSubmitting}>Update password</Button>
        </form>
      )}
    </Frame>
  );
}

export function VerifyEmail() {
  const { token = '' } = useParams();
  const { user, setUser } = useAuth();
  const [state, setState] = useState<{ done?: string; error?: string; busy?: boolean }>({});
  const confirm = async () => {
    setState({ busy: true });
    try {
      const res = await send('post', '/auth/verify-email', { token });
      if (user) setUser(await get('/auth/me'));
      setState({ done: res.message });
    } catch (e) { setState({ error: errorMessage(e) }); }
  };
  return (
    <Frame title="Confirm your email" subtitle="Finish changing the address on your account.">
      <RootError message={state.error} />
      {state.done ? <p className="card p-4 text-center text-sm">{state.done}. <Link className="link" to="/dashboard">Continue</Link></p>
        : <Button className="mt-3 w-full" loading={state.busy} onClick={confirm}>Confirm new email</Button>}
    </Frame>
  );
}
