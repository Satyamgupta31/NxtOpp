import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Clock, ShieldCheck, UserCheck } from 'lucide-react';
import { AuditLogDto, UserRole } from '@nxtopp/shared';
import { ApiClient } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { AdminPageHeader } from '../../components/admin/AdminPageHeader';
import { AdminStateMessage } from '../../components/admin/AdminStateMessage';
import { formatAdminDate, PaginationMeta } from '../../components/admin/adminUtils';

export default function AdminAuditLogsPage() {
  const { role } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogDto[]>([]);
  const [auditMeta, setAuditMeta] = useState<PaginationMeta>({});

  const loadAuditLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await ApiClient.getAdminAuditLogs();
      if (res.success && Array.isArray(res.data)) {
        setAuditLogs(res.data);
        setAuditMeta(res.meta || {});
      } else {
        setError(res.error?.message || 'Unable to load audit logs.');
      }
    } catch {
      setError('A network error occurred while loading audit logs.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (role === UserRole.ADMIN || role === UserRole.SUPER_ADMIN) {
      void loadAuditLogs();
    }
  }, [role, loadAuditLogs]);

  const auditCount = auditMeta.total ?? auditLogs.length;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={`System Audit Trail (${auditCount})`}
        description="Review immutable governance audit logs, actor attribution, operational overrides, and security events."
        badge={
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700 border border-indigo-200">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" /> Governance & Security
          </span>
        }
        actions={
          <button
            type="button"
            onClick={() => void loadAuditLogs()}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh Audit Logs
          </button>
        }
      />

      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadAuditLogs()}
            className="font-bold underline hover:no-underline"
          >
            Retry
          </button>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm divide-y divide-slate-100 overflow-hidden">
        {loading && !auditLogs.length ? (
          <AdminStateMessage kind="loading" message="Loading audit logs…" />
        ) : !auditLogs.length && !error ? (
          <AdminStateMessage kind="empty" message="No audit log events found." />
        ) : (
          auditLogs.map((log) => (
            <div
              key={log.id}
              className="p-5 flex flex-col md:flex-row md:items-start md:justify-between gap-4 hover:bg-slate-50/60 transition-colors"
            >
              <div className="space-y-2 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold bg-slate-100 text-slate-800 px-2.5 py-1 rounded-lg border border-slate-200">
                    {log.action}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">
                    Target: <span className="text-slate-800">{log.entityType}</span> ({log.entityId})
                  </span>
                </div>

                {log.actor && (
                  <div className="flex items-center gap-1.5 text-xs text-slate-600 font-medium">
                    <UserCheck className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                    <span>
                      Performed by <strong className="text-slate-900">{log.actor.name}</strong> ({log.actor.role})
                    </span>
                  </div>
                )}

                {(() => {
                  if (!log.metadata) return null;
                  let content = '';
                  if (typeof log.metadata === 'string') {
                    try {
                      content = JSON.stringify(JSON.parse(log.metadata), null, 2);
                    } catch {
                      content = log.metadata;
                    }
                  } else if (typeof log.metadata === 'object' && Object.keys(log.metadata).length > 0) {
                    content = JSON.stringify(log.metadata, null, 2);
                  }
                  if (!content) return null;
                  return (
                    <pre className="rounded-xl bg-slate-50 p-2.5 border border-slate-200 font-mono text-[11px] text-slate-600 overflow-x-auto whitespace-pre-wrap">
                      {content}
                    </pre>
                  );
                })()}
              </div>

              <div className="flex-shrink-0 text-xs font-medium text-slate-400 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                <span>{formatAdminDate(log.createdAt, 'dd MMM yyyy, HH:mm')}</span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

AdminAuditLogsPage.getLayout = function getLayout(page: React.ReactElement) {
  return <AdminLayout>{page}</AdminLayout>;
};

