import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ShieldAlert,
  RefreshCw,
  Users,
  CheckCircle,
  Clock,
  Award,
  ArrowRight,
  Compass,
  FileText,
  AlertTriangle,
  UserPlus,
  ShieldCheck,
  Mail
} from 'lucide-react';
import { ApiClient } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { usePermissions } from '../../lib/permissions-context';
import { AppPermission, UserRole } from '@nxtopp/shared';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { AdminPageHeader } from '../../components/admin/AdminPageHeader';
import { AdminStateMessage } from '../../components/admin/AdminStateMessage';

export default function AdminDashboard() {
  const { role } = useAuth();
  const { hasPermission, isSuperAdmin } = usePermissions();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<Record<string, number> | null>(null);

  const canViewStats = isSuperAdmin || hasPermission(AppPermission.DASHBOARD_VIEW);

  const loadStats = useCallback(async () => {
    if (!canViewStats) return;
    setLoading(true);
    setError(null);
    try {
      const res = await ApiClient.getAdminStats();
      if (res.success && res.data) {
        setStats(res.data);
      } else {
        setError(res.error?.message || 'Unable to load dashboard statistics.');
      }
    } catch {
      setError('A network error occurred while loading dashboard statistics.');
    } finally {
      setLoading(false);
    }
  }, [canViewStats]);

  useEffect(() => {
    if ((role === UserRole.ADMIN || role === UserRole.SUPER_ADMIN) && canViewStats) {
      void loadStats();
    }
  }, [role, canViewStats, loadStats]);

  const allMetricCards = [
    {
      id: 'users',
      label: 'Total Users',
      value: stats?.totalUsers,
      icon: Users,
      color: 'text-indigo-600',
      bg: 'bg-indigo-50 border-indigo-100',
      href: '/admin/users',
      permission: AppPermission.USERS_VIEW
    },
    {
      id: 'opportunities_verified',
      label: 'Verified Opportunities',
      value: stats?.verifiedPosts,
      icon: CheckCircle,
      color: 'text-emerald-600',
      bg: 'bg-emerald-50 border-emerald-100',
      href: '/admin/opportunities',
      permission: AppPermission.OPPORTUNITIES_VIEW
    },
    {
      id: 'opportunities_pending',
      label: 'Pending Review',
      value: stats?.pendingSubmissions,
      icon: Clock,
      color: 'text-amber-600',
      bg: 'bg-amber-50 border-amber-100',
      href: '/admin/opportunities',
      permission: AppPermission.OPPORTUNITIES_VIEW
    },
    {
      id: 'ambassadors',
      label: 'Active Ambassadors',
      value: stats?.activeAmbassadors,
      icon: Award,
      color: 'text-teal-600',
      bg: 'bg-teal-50 border-teal-100',
      href: '/admin/ambassadors',
      permission: AppPermission.AMBASSADORS_VIEW
    }
  ];

  const metricCards = allMetricCards.filter(
    (card) => isSuperAdmin || hasPermission(card.permission)
  );

  const allQuickNav = [
    {
      title: 'Opportunity Moderation',
      description: 'Review submissions, override publication status, and curate the discovery pipeline.',
      href: '/admin/opportunities',
      icon: Compass,
      badge: stats?.pendingSubmissions !== undefined ? `${stats.pendingSubmissions} pending` : undefined,
      permission: AppPermission.OPPORTUNITIES_VIEW
    },
    {
      title: 'User Management',
      description: 'Inspect registered student and ambassador accounts and manage access suspensions.',
      href: '/admin/users',
      icon: Users,
      badge: stats?.totalUsers !== undefined ? `${stats.totalUsers} total` : undefined,
      permission: AppPermission.USERS_VIEW
    },
    {
      title: 'Ambassador Roster',
      description: 'Oversee campus representatives, institution affiliations, and ambassador statuses.',
      href: '/admin/ambassadors',
      icon: Award,
      badge: stats?.activeAmbassadors !== undefined ? `${stats.activeAmbassadors} active` : undefined,
      permission: AppPermission.AMBASSADORS_VIEW
    },
    {
      title: 'Reports Management',
      description: 'Investigate student dispute submissions, evaluate broken links or inaccuracies, and record decisions.',
      href: '/admin/reports',
      icon: AlertTriangle,
      badge: stats?.pendingReports !== undefined ? `${stats.pendingReports} pending` : undefined,
      permission: AppPermission.REPORTS_VIEW
    },
    {
      title: 'Staff & Team Access',
      description: 'Invite administrative staff, manage role memberships, and grant granular permissions.',
      href: '/admin/staff',
      icon: UserPlus,
      permission: AppPermission.STAFF_MANAGEMENT_VIEW
    },
    {
      title: 'Roles & Permissions',
      description: 'Configure custom operational roles and define fine-grained permission assignments.',
      href: '/admin/roles',
      icon: ShieldCheck,
      permission: AppPermission.ROLES_PERMISSIONS_VIEW
    },
    {
      title: 'Announcements & Email',
      description: 'Broadcast in-app notifications and branded emails to students, ambassadors, or staff.',
      href: '/admin/announcements',
      icon: Mail,
      permission: AppPermission.USERS_VIEW
    },
    {
      title: 'System Audit Trail',
      description: 'Review immutable governance audit logs, actor attribution, and operational history.',
      href: '/admin/audit-logs',
      icon: FileText,
      permission: AppPermission.AUDIT_LOGS_VIEW
    }
  ];

  const quickNav = allQuickNav.filter(
    (item) => isSuperAdmin || hasPermission(item.permission)
  );

  return (
    <div className="space-y-8">
      <AdminPageHeader
        title="Admin Dashboard & Overview"
        description="Monitor system-wide metrics, moderation pipeline, and platform governance activities."
        badge={
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700 border border-indigo-200">
            <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" /> Platform Governance
          </span>
        }
        actions={
          <button
            type="button"
            onClick={() => void loadStats()}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh Metrics
          </button>
        }
      />

      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadStats()}
            className="font-bold underline hover:no-underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {metricCards.map(({ label, value, icon: Icon, color, bg, href }) => (
          <Link
            key={label}
            href={href}
            className="group block bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:border-indigo-300 hover:shadow-md transition-all"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{label}</span>
              <div className={`p-2 rounded-xl border ${bg} ${color}`}>
                <Icon className="w-4 h-4" aria-hidden="true" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-slate-900 mt-3 tracking-tight">
              {loading && value === undefined ? (
                <span className="text-slate-300">…</span>
              ) : (
                value ?? 0
              )}
            </div>
            <div className="mt-3 flex items-center text-xs font-semibold text-indigo-600 group-hover:text-indigo-700">
              <span>View details</span>
              <ArrowRight className="w-3 h-3 ml-1 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
            </div>
          </Link>
        ))}
      </div>

      {/* Quick Navigation Hub */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900 tracking-tight">
          Governance & Management Workspaces
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {quickNav.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.href}
                href={card.href}
                className="group flex flex-col justify-between p-5 bg-white rounded-2xl border border-slate-200 shadow-sm hover:border-indigo-400 hover:shadow-md transition-all"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-xl bg-slate-100 text-slate-700 group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-colors">
                        <Icon className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <h3 className="font-bold text-slate-900 text-base group-hover:text-indigo-600 transition-colors">
                        {card.title}
                      </h3>
                    </div>
                    {card.badge && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 group-hover:bg-indigo-50 group-hover:text-indigo-700">
                        {card.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {card.description}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center text-xs font-semibold text-indigo-600 group-hover:text-indigo-700">
                  <span>Open workspace</span>
                  <ArrowRight className="w-3.5 h-3.5 ml-1 group-hover:translate-x-1 transition-transform" aria-hidden="true" />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}

AdminDashboard.getLayout = function getLayout(page: React.ReactElement) {
  return <AdminLayout>{page}</AdminLayout>;
};
