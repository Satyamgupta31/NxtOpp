import React, { useEffect, useState } from 'react';
import { ApiClient } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import {
  ShieldAlert,
  Users,
  Award,
  FileCheck,
  Activity,
  UserCheck,
  UserX,
  RefreshCw,
  Search,
  CheckCircle,
  XCircle,
  Clock
} from 'lucide-react';
import { format } from 'date-fns';

export default function AdminPortal() {
  const { user, role } = useAuth();
  const [activeTab, setActiveTab] = useState<'stats' | 'users' | 'ambassadors' | 'posts' | 'audit'>('stats');
  const [stats, setStats] = useState<any | null>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [ambassadors, setAmbassadors] = useState<any[]>([]);
  const [posts, setPosts] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [statsRes, usersRes, ambRes, postsRes, auditRes] = await Promise.all([
        ApiClient.getAdminStats(),
        ApiClient.getAdminUsers(),
        ApiClient.getAdminAmbassadors(),
        ApiClient.getAdminPosts(),
        ApiClient.getAuditLogs()
      ]);

      if (statsRes.success && statsRes.data) setStats(statsRes.data);
      if (usersRes.success && usersRes.data) {
        setUsers(Array.isArray(usersRes.data) ? usersRes.data : (usersRes.data as any).users || []);
      }
      if (ambRes.success && ambRes.data) setAmbassadors(ambRes.data);
      if (postsRes.success && postsRes.data) {
        setPosts(Array.isArray(postsRes.data) ? postsRes.data : (postsRes.data as any).posts || []);
      }
      if (auditRes.success && auditRes.data) {
        setAuditLogs(Array.isArray(auditRes.data) ? auditRes.data : (auditRes.data as any).logs || []);
      }
    } catch (e) {
      console.error('Failed to load admin data:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (role === 'ADMIN') {
      loadData();
    }
  }, [role]);

  if (role !== 'ADMIN') {
    return (
      <div className="max-w-md mx-auto my-20 p-8 bg-white rounded-2xl border border-slate-200 text-center space-y-4 shadow-sm">
        <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-bold text-slate-900">Admin Governance Portal</h2>
        <p className="text-xs text-slate-500 leading-relaxed">
          Access is restricted to platform administrators. Use the Persona quick switcher to switch to Admin (`admin@nxtopp.org`).
        </p>
      </div>
    );
  }

  const handleToggleUserStatus = async (userId: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await ApiClient.updateUserStatus(userId, nextStatus);
      loadData();
    } catch (e) {
      console.error('Failed to update user status:', e);
    }
  };

  const handleApproveAmbassador = async (userId: string) => {
    try {
      await ApiClient.approveAmbassador(userId);
      loadData();
    } catch (e) {
      console.error('Failed to approve ambassador:', e);
    }
  };

  const handleOverridePostStatus = async (postId: string, status: string) => {
    try {
      await ApiClient.overridePostStatus(postId, status, 'Admin operational override');
      loadData();
    } catch (e) {
      console.error('Override failed:', e);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold mb-2">
            <ShieldAlert className="w-3.5 h-3.5" /> Platform Governance
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Admin Console & Audit Trail
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Oversee user accounts, ambassador rosters, discovery overrides, and immutable audit logs.
          </p>
        </div>

        {/* Tab Buttons */}
        <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
          {[
            { id: 'stats', label: 'Metrics' },
            { id: 'users', label: `Users (${users.length})` },
            { id: 'ambassadors', label: `Ambassadors (${ambassadors.length})` },
            { id: 'posts', label: `All Posts (${posts.length})` },
            { id: 'audit', label: 'Audit Logs' }
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as any)}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                activeTab === t.id ? 'bg-white text-navy shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Metrics View */}
      {activeTab === 'stats' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: 'Total Users', value: stats?.totalUsers || 0, icon: Users, color: 'text-blue-600' },
            { label: 'Verified Discoveries', value: stats?.verifiedPosts || 0, icon: CheckCircle, color: 'text-emerald-600' },
            { label: 'Pending Review', value: stats?.pendingSubmissions || 0, icon: Clock, color: 'text-amber-600' },
            { label: 'Active Ambassadors', value: stats?.activeAmbassadors || 0, icon: Award, color: 'text-teal-600' }
          ].map((m, i) => (
            <div key={i} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">{m.label}</span>
                <m.icon className={`w-4 h-4 ${m.color}`} />
              </div>
              <div className="text-2xl font-extrabold text-slate-900">{m.value}</div>
            </div>
          ))}
        </div>
      )}

      {/* Users Table */}
      {activeTab === 'users' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-6 py-3 text-left font-bold text-slate-500 uppercase">User</th>
                <th className="px-6 py-3 text-left font-bold text-slate-500 uppercase">Role</th>
                <th className="px-6 py-3 text-left font-bold text-slate-500 uppercase">Status</th>
                <th className="px-6 py-3 text-left font-bold text-slate-500 uppercase">Registered</th>
                <th className="px-6 py-3 text-right font-bold text-slate-500 uppercase">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="px-6 py-4">
                    <div className="font-bold text-slate-900">{u.name}</div>
                    <div className="text-slate-400">{u.email}</div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="bg-slate-100 font-bold px-2 py-0.5 rounded text-[11px]">
                      {u.role}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`font-bold px-2 py-0.5 rounded text-[11px] ${
                      u.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                    }`}>
                      {u.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-slate-500">
                    {format(new Date(u.createdAt), 'dd MMM yyyy')}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button
                      onClick={() => handleToggleUserStatus(u.id, u.status)}
                      className={`font-bold px-3 py-1 rounded text-xs transition-all ${
                        u.status === 'ACTIVE'
                          ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                          : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      {u.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Ambassadors List */}
      {activeTab === 'ambassadors' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden divide-y divide-slate-100">
          {ambassadors.map((a) => (
            <div key={a.id} className="p-6 flex items-center justify-between">
              <div>
                <h4 className="font-bold text-slate-900">{a.name}</h4>
                <div className="text-xs text-slate-500">{a.email} • {a.institution || 'Independent'}</div>
                <div className="text-xs text-teal-600 font-semibold mt-1">
                  {a.verificationsCount || 0} verifications completed
                </div>
              </div>
              <div>
                {a.status === 'PENDING_AMBASSADOR' ? (
                  <button
                    onClick={() => handleApproveAmbassador(a.id)}
                    className="bg-teal-500 hover:bg-teal-600 text-navy-950 font-bold px-4 py-2 rounded-lg text-xs shadow-sm"
                  >
                    Approve Ambassador
                  </button>
                ) : (
                  <span className="bg-emerald-50 text-emerald-700 font-bold px-3 py-1 rounded-full text-xs">
                    Active Ambassador
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Posts Moderation Overrides */}
      {activeTab === 'posts' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-6 py-3 text-left font-bold text-slate-500 uppercase">Opportunity</th>
                <th className="px-6 py-3 text-left font-bold text-slate-500 uppercase">Type</th>
                <th className="px-6 py-3 text-left font-bold text-slate-500 uppercase">Status</th>
                <th className="px-6 py-3 text-right font-bold text-slate-500 uppercase">Admin Override</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {posts.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-6 py-4">
                    <div className="font-bold text-slate-900">{p.title}</div>
                    <div className="text-slate-400">by {p.organizer}</div>
                  </td>
                  <td className="px-6 py-4 font-semibold text-slate-600">{p.type}</td>
                  <td className="px-6 py-4">
                    <span className="bg-slate-100 font-bold px-2 py-0.5 rounded text-[11px]">
                      {p.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right space-x-2">
                    {p.status !== 'APPROVED' && (
                      <button
                        onClick={() => handleOverridePostStatus(p.id, 'APPROVED')}
                        className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold px-2.5 py-1 rounded border border-emerald-200 text-xs"
                      >
                        Publish
                      </button>
                    )}
                    {p.status !== 'REJECTED' && (
                      <button
                        onClick={() => handleOverridePostStatus(p.id, 'REJECTED')}
                        className="bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold px-2.5 py-1 rounded border border-rose-200 text-xs"
                      >
                        Reject
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Append-Only Audit Trail */}
      {activeTab === 'audit' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden divide-y divide-slate-100">
          <div className="p-4 bg-slate-50 font-bold text-xs text-slate-600 flex justify-between">
            <span>Immutable Application Audit Log</span>
            <span>Append-Only</span>
          </div>
          {auditLogs.map((log) => (
            <div key={log.id} className="p-4 flex items-center justify-between text-xs hover:bg-slate-50">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-navy-900 bg-slate-100 px-2 py-0.5 rounded text-[11px]">
                    {log.action}
                  </span>
                  <span className="text-slate-500">
                    Entity: {log.entityType} ({log.entityId})
                  </span>
                </div>
                {log.metadata && (
                  <div className="text-slate-500 font-mono text-[11px]">
                    {typeof log.metadata === 'string' ? log.metadata : JSON.stringify(log.metadata)}
                  </div>
                )}
              </div>
              <div className="text-right text-slate-400 shrink-0 ml-4">
                {format(new Date(log.createdAt), 'dd MMM yyyy, HH:mm')}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
