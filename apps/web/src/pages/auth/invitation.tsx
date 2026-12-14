import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { ApiClient } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';

interface VerifiedInvitation {
  valid: boolean;
  email: string;
  inviterName: string;
  roles: Array<{ name: string; displayName: string }>;
  expiresAt: string;
}

export default function StaffInvitationPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const token = typeof router.query.token === 'string' ? router.query.token : '';

  const [verifying, setVerifying] = useState(true);
  const [invitation, setInvitation] = useState<VerifiedInvitation | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!router.isReady) return;

    if (!token) {
      setVerifying(false);
      setVerifyError('No invitation token was provided in the URL. Please check your invitation link.');
      return;
    }

    let isMounted = true;
    async function verify() {
      setVerifying(true);
      setVerifyError(null);
      const res = await ApiClient.verifyInvitation(token);
      if (!isMounted) return;

      if (res.success && res.data) {
        setInvitation(res.data);
      } else {
        setVerifyError(
          res.error?.message ||
            'This invitation link is invalid, expired, revoked, or has already been used.'
        );
      }
      setVerifying(false);
    }

    verify();

    return () => {
      isMounted = false;
    };
  }, [router.isReady, token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError('Please enter your full name.');
      return;
    }

    if (password.length < 8) {
      setFormError('Password must be at least 8 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setFormError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await ApiClient.acceptInvitation({
        token,
        name: name.trim(),
        password
      });

      if (res.success && res.data) {
        ApiClient.setTokens(res.data.accessToken, res.data.refreshToken);
        if (typeof window !== 'undefined') {
          localStorage.setItem('nxtopp_cached_user', JSON.stringify(res.data.user));
        }
        await refreshUser();
        await router.replace('/admin');
      } else {
        setFormError(res.error?.message || 'Failed to accept invitation. Please try again.');
      }
    } catch (err: any) {
      setFormError(err.message || 'An unexpected error occurred.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Head>
        <title>Accept Staff Invitation — NxtOpp</title>
      </Head>

      <main className="min-h-screen flex items-center justify-center p-4 bg-slate-50">
        <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-blue-900 to-indigo-900 px-8 py-6 text-white text-center">
            <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-blue-500/30 text-blue-100 border border-blue-400/30 mb-2">
              Staff & Administrator Onboarding
            </span>
            <h1 className="text-2xl font-bold tracking-tight">Join the NxtOpp Staff Team</h1>
            <p className="text-xs text-blue-200 mt-1">
              Complete your profile setup to access the internal administration console.
            </p>
          </div>

          <div className="p-8">
            {verifying ? (
              <div className="text-center py-12 space-y-4">
                <div className="inline-block h-10 w-10 animate-spin rounded-full border-4 border-solid border-blue-600 border-r-transparent"></div>
                <p className="text-sm font-medium text-slate-600">Verifying your staff invitation token…</p>
              </div>
            ) : verifyError ? (
              <div className="text-center py-8 space-y-4">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600">
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                    />
                  </svg>
                </div>
                <h2 className="text-lg font-bold text-slate-900">Invitation Invalid or Expired</h2>
                <p className="text-sm text-slate-600 max-w-sm mx-auto">{verifyError}</p>
                <div className="pt-4">
                  <Link
                    href="/login"
                    className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition shadow-sm"
                  >
                    Go to Sign In
                  </Link>
                </div>
              </div>
            ) : invitation ? (
              <div>
                {/* Invitation Summary Card */}
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 mb-6">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-xs uppercase font-bold tracking-wider text-slate-400">Invited By</p>
                      <p className="text-sm font-semibold text-slate-900">{invitation.inviterName}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs uppercase font-bold tracking-wider text-slate-400">Target Email</p>
                      <p className="text-sm font-semibold text-slate-900 font-mono">{invitation.email}</p>
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-slate-200/80">
                    <p className="text-xs font-semibold text-slate-600 mb-1.5">Pre-Assigned Roles:</p>
                    <div className="flex flex-wrap gap-1.5">
                      {invitation.roles.map((r, i) => (
                        <span
                          key={i}
                          className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200"
                        >
                          {r.displayName || r.name}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="mb-6 rounded-lg bg-rose-50 border border-rose-200 p-3 text-sm text-rose-700 font-medium"
                  >
                    {formError}
                  </div>
                )}

                {/* Account Setup Form */}
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Full Legal / Staff Name
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Alex Rivera"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Create Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Confirm Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2 disabled:opacity-50 transition shadow-sm"
                    >
                      {submitting ? 'Setting up account…' : 'Complete Setup & Join Team'}
                    </button>
                  </div>
                </form>
              </div>
            ) : null}
          </div>
        </div>
      </main>
    </>
  );
}

