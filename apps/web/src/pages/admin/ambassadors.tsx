import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Award, CheckCircle, GraduationCap, Clock } from 'lucide-react';
import { AppPermission, UserRole, UserStatus } from '@nxtopp/shared';
import { ApiClient } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { usePermissions } from '../../lib/permissions-context';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { AdminPageHeader } from '../../components/admin/AdminPageHeader';
import { AdminStateMessage } from '../../components/admin/AdminStateMessage';

interface AmbassadorItem {
  id: string;
  name: string;
  email: string;
  institution?: string | null;
  status: string;
}

export default function AdminAmbassadorsPage() {
  const { role } = useAuth();
  const { hasPermission, isSuperAdmin } = usePermissions();
  const canApprove = isSuperAdmin || hasPermission(AppPermission.AMBASSADORS_APPROVE);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [ambassadors, setAmbassadors] = useState<AmbassadorItem[]>([]);
  const [busyAmbassadorId, setBusyAmbassadorId] = useState<string | null>(null);

  const loadAmbassadors = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await ApiClient.getAdminAmbassadors();
      if (res.success && Array.isArray(res.data)) {
        setAmbassadors(res.data);
      } else {
        setError(res.error?.message || 'Unable to load ambassadors.');
      }
    } catch {
      setError('A network error occurred while loading ambassadors.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (role === UserRole.ADMIN || role === UserRole.SUPER_ADMIN) {
      void loadAmbassadors();
    }
  }, [role, loadAmbassadors]);

  async function handleApprove(id: string) {
    if (!canApprove) return;
    setBusyAmbassadorId(id);
    setNotice(null);
    try {
      const res = await ApiClient.approveAmbassadorAdmin(id);
      if (res.success) {
        setNotice('Campus Ambassador approved successfully.');
        await loadAmbassadors();
      } else {
        setNotice(res.error?.message || 'Failed to approve ambassador.');
      }
    } catch {
      setNotice('A network error occurred while approving the ambassador.');
    } finally {
      setBusyAmbassadorId(null);
    }
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={`Campus Ambassadors (${ambassadors.length})`}
        description="Inspect designated campus ambassadors, verify institution affiliations, and process ambassador applications."
        badge={
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700 border border-indigo-200">
            <Award className="w-3.5 h-3.5" aria-hidden="true" /> Campus Network
          </span>
        }
        actions={
          <button
            type="button"
            onClick={() => void loadAmbassadors()}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh Ambassadors
          </button>
        }
      />

      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadAmbassadors()}
            className="font-bold underline hover:no-underline"
          >
            Retry
          </button>
        </div>
      )}

      {notice && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 font-medium">
          <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm divide-y divide-slate-100 overflow-hidden">
        {loading && !ambassadors.length ? (
          <AdminStateMessage kind="loading" message="Loading ambassadors…" />
        ) : !ambassadors.length && !error ? (
          <AdminStateMessage kind="empty" message="No campus ambassadors found." />
        ) : (
          ambassadors.map((a) => {
            const isPending = a.status === UserStatus.PENDING_AMBASSADOR || a.status === 'PENDING';
            const isBusy = busyAmbassadorId === a.id;

            return (
              <div
                key={a.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 hover:bg-slate-50/60 transition-colors"
              >
                <div className="flex items-start sm:items-center gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-100 text-teal-700 flex items-center justify-center font-bold text-sm flex-shrink-0">
                    <GraduationCap className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm">{a.name}</h4>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {a.email} <span className="text-slate-300">•</span> {a.institution || 'Independent Campus'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {isPending ? (
                    <button
                      type="button"
                      disabled={isBusy || !canApprove}
                      onClick={() => void handleApprove(a.id)}
                      title={!canApprove ? 'You do not have permission to approve campus ambassadors' : undefined}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-bold border border-emerald-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      {isBusy ? 'Approving…' : 'Approve Ambassador'}
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      {a.status}
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

AdminAmbassadorsPage.getLayout = function getLayout(page: React.ReactElement) {
  return <AdminLayout>{page}</AdminLayout>;
};
