import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Sparkles } from 'lucide-react';
import { useRouter } from 'next/router';
import { useAuth } from '../lib/auth-context';

function BrandMark({ light = false }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className={`flex h-11 w-11 items-center justify-center rounded-2xl text-lg font-black shadow-lg ${light ? 'bg-white text-[#123A7A]' : 'bg-[#123A7A] text-white'}`}>
        N<span className="text-teal-400">.</span>
      </div>
      <span className={`text-xl font-extrabold tracking-tight ${light ? 'text-white' : 'text-slate-950'}`}>NxtOpp</span>
    </div>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const result = await login({ email, password });
      if (result.success) {
        const rawNext = router.query.next;
        const isSafePath =
          typeof rawNext === 'string' &&
          rawNext.startsWith('/') &&
          !rawNext.startsWith('//') &&
          !rawNext.startsWith('/\\');
        await router.replace(isSafePath ? rawNext : '/');
      } else {
        setError(result.error || 'Unable to sign in. Please check your details and try again.');
      }
    } catch {
      setError('We couldn’t reach the server. Please try again in a moment.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f5f7fb] lg:grid lg:grid-cols-[1.04fr_0.96fr]">
      <section className="relative isolate flex min-h-[260px] flex-col justify-between overflow-hidden bg-[#0b1f44] px-6 py-6 sm:min-h-[330px] sm:px-10 sm:py-8 lg:min-h-screen lg:px-14 lg:py-11 xl:px-20">
        <img
          src="https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1800&q=85"
          alt="Students working together on a university campus"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-br from-[#081a39]/90 via-[#0c2854]/75 to-[#07172f]/85" />
        <div className="absolute -right-28 top-24 -z-10 h-80 w-80 rounded-full bg-teal-400/20 blur-3xl" />

        <BrandMark light />

        <div className="max-w-xl pb-2 pt-12 text-white sm:pb-6 lg:pb-16 lg:pt-20">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-teal-100 shadow-sm backdrop-blur-md">
            <Sparkles size={14} className="text-teal-300" />
            Your next opportunity starts here
          </div>
          <h1 className="max-w-lg text-3xl font-bold leading-[1.12] tracking-tight sm:text-4xl lg:text-5xl xl:text-[3.4rem]">
            Make your next move a <span className="text-teal-300">big one.</span>
          </h1>
          <p className="mt-4 max-w-md text-sm leading-6 text-blue-100/85 sm:text-base sm:leading-7">
            Find the scholarships, internships, fellowships and ideas that bring your ambition to life.
          </p>
          <div className="mt-7 hidden items-center gap-3 sm:flex lg:mt-10">
            <div className="flex -space-x-2">
              {['photo-1534528741775-53994a69daeb', 'photo-1500648767791-00dcc994a43e', 'photo-1531123897727-8f129e1688ce'].map((photo) => (
                <img key={photo} src={`https://images.unsplash.com/${photo}?auto=format&fit=crop&w=96&h=96&q=80`} alt="" className="h-9 w-9 rounded-full border-2 border-[#17345c] object-cover" />
              ))}
            </div>
            <p className="text-xs font-medium text-blue-100/90">A community moving forward, together.</p>
          </div>
        </div>
        <p className="hidden text-xs text-blue-100/60 lg:block">Discover more. Do more. Become more.</p>
      </section>

      <section className="flex min-h-[calc(100vh-260px)] items-center justify-center px-5 py-10 sm:min-h-[calc(100vh-330px)] sm:px-8 lg:min-h-screen lg:px-12 xl:px-20">
        <div className="w-full max-w-[440px]">
          <div className="mb-9 lg:hidden"><BrandMark /></div>
          <div className="mb-8">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-teal-700">Welcome back</p>
            <h2 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-[2.15rem]">Sign in to NxtOpp</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">Pick up where your next opportunity begins.</p>
          </div>

          <form onSubmit={submit} className="space-y-5">
            <label className="block text-sm font-semibold text-slate-700">
              Email address
              <input
                required
                autoComplete="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                className="mt-2 h-14 w-full rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
              />
            </label>

            <label className="block text-sm font-semibold text-slate-700">
              Password
              <span className="relative mt-2 block">
                <input
                  required
                  autoComplete="current-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  className="h-14 w-full rounded-xl border border-slate-200 bg-white px-4 py-3.5 pr-12 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-slate-400 transition hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-500"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </span>
            </label>

            {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-5 text-rose-700">{error}</p>}

            <button
              disabled={submitting}
              className="group flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#123A7A] px-4 text-sm font-bold text-white shadow-lg shadow-blue-950/15 transition hover:-translate-y-0.5 hover:bg-[#0b2a5c] hover:shadow-xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-900/20 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-65"
            >
              {submitting ? 'Signing you in…' : 'Sign in'}
              {!submitting && <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" />}
            </button>
          </form>

          <div className="my-7 flex items-center gap-3 text-[11px] font-medium uppercase tracking-wider text-slate-400">
            <span className="h-px flex-1 bg-slate-200" />
            <span>Made for what’s next</span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>
          <p className="text-center text-xs leading-5 text-slate-500">Your account keeps your saved opportunities and profile in one place.</p>
        </div>
      </section>
    </main>
  );
}
