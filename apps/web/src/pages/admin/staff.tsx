import React, { useState, useEffect, useMemo } from 'react';
import Head from 'next/head';
import {
  UserCheck,
  Mail,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  Copy,
  Shield,
  Trash2,
  Key,
  RefreshCw,
  X,
  ExternalLink,
  ChevronRight,
  Info
} from 'lucide-react';
import {
  AppPermission,
  StaffMemberDto,
  StaffInvitationDto,
  RoleDto,
  UserRole,
  UserStatus,
  PERMISSION_CATALOG,
  PermissionDefinition
} from '@nxtopp/shared';
import { ApiClient } from '../../lib/api';
import { usePermissions } from '../../lib/permissions-context';
import { useAuth } from '../../lib/auth-context';
import { AdminPageHeader } from '../../components/admin/AdminPageHeader';
import { AdminStateMessage } from '../../components/admin/AdminStateMessage';

export default function AdminStaffPage() {
  const { user: currentUser } = useAuth();
  const { hasPermission, isSuperAdmin: callerIsSuperAdmin } = usePermissions();

  const canView = hasPermission(AppPermission.STAFF_MANAGEMENT_VIEW);
  const canInvite = hasPermission(AppPermission.STAFF_MANAGEMENT_INVITE);
  const canAssignRoles = hasPermission(AppPermission.STAFF_MANAGEMENT_ASSIGN_ROLES);
  const canManagePerms = hasPermission(AppPermission.STAFF_MANAGEMENT_MANAGE_PERMISSIONS);

  // Active Tab
  const [activeTab, setActiveTab] = useState<'directory' | 'invitations'>('directory');

  // Data States
  const [staffMembers, setStaffMembers] = useState<StaffMemberDto[]>([]);
  const [invitations, setInvitations] = useState<StaffInvitationDto[]>([]);
  const [availableRoles, setAvailableRoles] = useState<RoleDto[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState<string>('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Invite Modal States
  const [inviteModalOpen, setInviteModalOpen] = useState<boolean>(false);
  const [inviteEmail, setInviteEmail] = useState<string>('');
  const [inviteRoleIds, setInviteRoleIds] = useState<string[]>([]);
  const [inviteSubmitting, setInviteSubmitting] = useState<boolean>(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSuccessResult, setInviteSuccessResult] = useState<{
    invitation: StaffInvitationDto;
    token?: string;
    deliveryStatus: string;
  } | null>(null);

  // Manage Roles Modal States
  const [roleModalUser, setRoleModalUser] = useState<StaffMemberDto | null>(null);
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);
  const [roleModalSubmitting, setRoleModalSubmitting] = useState<boolean>(false);
  const [roleModalError, setRoleModalError] = useState<string | null>(null);

  // Direct Permissions Modal / Drawer States
  const [permDrawerUser, setPermDrawerUser] = useState<any | null>(null);
  const [permDrawerLoading, setPermDrawerLoading] = useState<boolean>(false);
  const [newDirectPermId, setNewDirectPermId] = useState<string>('');
  const [newDirectPermReason, setNewDirectPermReason] = useState<string>('');
  const [grantSubmitting, setGrantSubmitting] = useState<boolean>(false);
  const [drawerError, setDrawerError] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [staffRes, invRes, rolesRes] = await Promise.all([
        ApiClient.getStaffMembers(),
        ApiClient.getStaffInvitations(),
        ApiClient.getRoles()
      ]);

      if (staffRes.success && staffRes.data) {
        setStaffMembers(staffRes.data);
      }
      if (invRes.success && invRes.data) {
        setInvitations(invRes.data);
      }
      if (rolesRes.success && rolesRes.data) {
        setAvailableRoles(rolesRes.data);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load staff data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const stats = useMemo(() => {
    const totalStaff = staffMembers.length;
    const pendingInvites = invitations.filter((i) => i.status === 'PENDING').length;
    const superAdmins = staffMembers.filter((s) => s.isSuperAdmin).length;
    return { totalStaff, pendingInvites, superAdmins };
  }, [staffMembers, invitations]);

  const filteredStaff = useMemo(() => {
    if (!search.trim()) return staffMembers;
    const q = search.toLowerCase();
    return staffMembers.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.roles.some((r) => r.displayName.toLowerCase().includes(q))
    );
  }, [staffMembers, search]);

  const filteredInvitations = useMemo(() => {
    if (!search.trim()) return invitations;
    const q = search.toLowerCase();
    return invitations.filter(
      (i) =>
        i.email.toLowerCase().includes(q) ||
        i.roles.some((r) => r.displayName.toLowerCase().includes(q))
    );
  }, [invitations, search]);

  // Open Manage Roles
  const handleOpenManageRoles = (member: StaffMemberDto) => {
    setRoleModalUser(member);
    setSelectedRoleIds(member.roles.map((r) => r.id));
    setRoleModalError(null);
  };

  // Submit Manage Roles
  const handleSubmitRoles = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleModalUser) return;
    setRoleModalSubmitting(true);
    setRoleModalError(null);

    try {
      const res = await ApiClient.assignStaffRoles(roleModalUser.id, {
        roleIds: selectedRoleIds
      });

      if (res.success) {
        showToast(`Roles updated for ${roleModalUser.name}.`);
        setRoleModalUser(null);
        await fetchData();
      } else {
        setRoleModalError(res.error?.message || 'Failed to assign roles');
      }
    } catch (err: any) {
      setRoleModalError(err?.message || 'An unexpected error occurred');
    } finally {
      setRoleModalSubmitting(false);
    }
  };

  // Open Direct Permissions Drawer
  const handleOpenDirectPerms = async (member: StaffMemberDto) => {
    setDrawerError(null);
    setPermDrawerLoading(true);
    try {
      const res = await ApiClient.getStaffMemberById(member.id);
      if (res.success && res.data) {
        setPermDrawerUser(res.data);
      } else {
        showToast(res.error?.message || 'Failed to fetch staff details');
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to fetch staff details');
    } finally {
      setPermDrawerLoading(false);
    }
  };

  // Grant Direct Permission
  const handleGrantPermission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!permDrawerUser || !newDirectPermId) return;
    setGrantSubmitting(true);
    setDrawerError(null);

    try {
      const res = await ApiClient.grantUserPermission(permDrawerUser.id, {
        permissionId: newDirectPermId,
        reason: newDirectPermReason.trim() || undefined
      });

      if (res.success) {
        showToast(`Permission ${newDirectPermId} granted.`);
        setNewDirectPermId('');
        setNewDirectPermReason('');
        // Refresh details
        const updated = await ApiClient.getStaffMemberById(permDrawerUser.id);
        if (updated.success && updated.data) {
          setPermDrawerUser(updated.data);
        }
        await fetchData();
      } else {
        setDrawerError(res.error?.message || 'Failed to grant permission');
      }
    } catch (err: any) {
      setDrawerError(err?.message || 'An unexpected error occurred');
    } finally {
      setGrantSubmitting(false);
    }
  };

  // Revoke Direct Permission
  const handleRevokePermission = async (permissionId: string) => {
    if (!permDrawerUser) return;
    try {
      const res = await ApiClient.revokeUserPermission(permDrawerUser.id, permissionId);
      if (res.success) {
        showToast(`Permission ${permissionId} revoked.`);
        const updated = await ApiClient.getStaffMemberById(permDrawerUser.id);
        if (updated.success && updated.data) {
          setPermDrawerUser(updated.data);
        }
        await fetchData();
      } else {
        showToast(res.error?.message || 'Failed to revoke permission');
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to revoke permission');
    }
  };

  // Send Staff Invitation
  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteSubmitting(true);
    setInviteError(null);
    setInviteSuccessResult(null);

    if (inviteRoleIds.length === 0) {
      setInviteError('Please select at least one role to assign.');
      setInviteSubmitting(false);
      return;
    }

    try {
      const res = await ApiClient.inviteStaff({
        email: inviteEmail.trim().toLowerCase(),
        roleIds: inviteRoleIds
      });

      if (res.success && res.data) {
        setInviteSuccessResult(res.data);
        await fetchData();
      } else {
        setInviteError(res.error?.message || 'Failed to issue invitation');
      }
    } catch (err: any) {
      setInviteError(err?.message || 'An unexpected error occurred');
    } finally {
      setInviteSubmitting(false);
    }
  };

  // Revoke Staff Invitation
  const handleRevokeInvitation = async (invitationId: string) => {
    try {
      const res = await ApiClient.revokeStaffInvitation(invitationId);
      if (res.success) {
        showToast('Invitation revoked.');
        await fetchData();
      } else {
        showToast(res.error?.message || 'Failed to revoke invitation');
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to revoke invitation');
    }
  };

  const getInvitationLink = (token: string) => {
    if (typeof window === 'undefined') return `/auth/invitation?token=${token}`;
    return `${window.location.origin}/auth/invitation?token=${token}`;
  };

  const handleCopyLink = (token: string) => {
    const link = getInvitationLink(token);
    navigator.clipboard.writeText(link);
    showToast('Invitation link copied to clipboard!');
  };

  return (
    <>
      <Head>
        <title>Staff & Invitations — NxtOpp Admin</title>
      </Head>

      <div className="space-y-6">
        {/* Header */}
        <AdminPageHeader
          title="Staff Management"
          description="Manage administrative staff accounts, assign granular roles, configure individual permission grants, and issue invitations."
          actions={
            canInvite && (
              <button
                type="button"
                onClick={() => {
                  setInviteEmail('');
                  setInviteRoleIds([]);
                  setInviteError(null);
                  setInviteSuccessResult(null);
                  setInviteModalOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <Plus className="w-4 h-4" />
                <span>Invite Staff</span>
              </button>
            )
          }
        />

        {/* Toast Alert */}
        {toastMessage && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium flex items-center justify-between shadow-sm">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{toastMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="text-emerald-600 hover:text-emerald-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <UserCheck className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Active Staff</p>
              <p className="text-2xl font-bold text-slate-900 mt-0.5">{stats.totalStaff}</p>
            </div>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Mail className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Pending Invites</p>
              <p className="text-2xl font-bold text-slate-900 mt-0.5">{stats.pendingInvites}</p>
            </div>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Super Admins</p>
              <p className="text-2xl font-bold text-slate-900 mt-0.5">{stats.superAdmins}</p>
            </div>
          </div>
        </div>

        {/* Tabs & Search */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 border-b sm:border-b-0 border-slate-100 pb-2 sm:pb-0 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setActiveTab('directory')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'directory'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              Staff Directory ({staffMembers.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('invitations')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'invitations'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              Invitations ({invitations.length})
            </button>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search staff or email…"
                className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <button
              type="button"
              onClick={fetchData}
              className="p-2 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors shrink-0"
              title="Refresh Data"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Tab 1: Staff Directory */}
        {activeTab === 'directory' && (
          <div>
            {loading ? (
              <AdminStateMessage
                kind="loading"
                message="Loading staff directory and role associations…"
              />
            ) : filteredStaff.length === 0 ? (
              <AdminStateMessage
                kind="empty"
                message={
                  search
                    ? `No staff match your search "${search}".`
                    : 'No staff accounts found. You can invite staff members using the button above.'
                }
              />
            ) : (
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10px]">
                      <tr>
                        <th className="py-3.5 px-4 sm:px-6">Staff Member</th>
                        <th className="py-3.5 px-4">Status</th>
                        <th className="py-3.5 px-4">Assigned Roles</th>
                        <th className="py-3.5 px-4">Direct Overrides</th>
                        <th className="py-3.5 px-4">Joined Date</th>
                        <th className="py-3.5 px-4 sm:px-6 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {filteredStaff.map((member) => (
                        <tr key={member.id} className="hover:bg-slate-50/60 transition-colors">
                          <td className="py-4 px-4 sm:px-6">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-700 font-bold flex items-center justify-center text-xs shrink-0">
                                {member.name.charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-slate-900 text-sm">{member.name}</span>
                                  {member.isSuperAdmin && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200 text-[10px] font-bold">
                                      <Shield className="w-3 h-3" />
                                      Super Admin
                                    </span>
                                  )}
                                </div>
                                <div className="text-slate-500 text-xs mt-0.5">{member.email}</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-4 px-4 whitespace-nowrap">
                            {member.status === UserStatus.ACTIVE ? (
                              <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold text-xs">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Active
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-rose-600 font-semibold text-xs">
                                <XCircle className="w-3.5 h-3.5" />
                                Suspended
                              </span>
                            )}
                          </td>
                          <td className="py-4 px-4">
                            <div className="flex flex-wrap gap-1.5">
                              {member.roles.length > 0 ? (
                                member.roles.map((r) => (
                                  <span
                                    key={r.id}
                                    className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-medium"
                                  >
                                    {r.displayName}
                                  </span>
                                ))
                              ) : (
                                <span className="text-slate-400 italic text-[11px]">No roles assigned</span>
                              )}
                            </div>
                          </td>
                          <td className="py-4 px-4 whitespace-nowrap">
                            {member.directPermissionsCount > 0 ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">
                                <Key className="w-3 h-3" />
                                {member.directPermissionsCount} direct grant{member.directPermissionsCount > 1 ? 's' : ''}
                              </span>
                            ) : (
                              <span className="text-slate-400 text-[11px]">0</span>
                            )}
                          </td>
                          <td className="py-4 px-4 whitespace-nowrap text-slate-500 text-xs">
                            {new Date(member.createdAt).toLocaleDateString()}
                          </td>
                          <td className="py-4 px-4 sm:px-6 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              {canAssignRoles && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenManageRoles(member)}
                                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 transition-colors"
                                >
                                  Manage Roles
                                </button>
                              )}
                              {canManagePerms && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenDirectPerms(member)}
                                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-amber-50 hover:text-amber-700 transition-colors"
                                >
                                  Permissions
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Staff Invitations */}
        {activeTab === 'invitations' && (
          <div>
            {loading ? (
              <AdminStateMessage
                kind="loading"
                message="Loading issued staff invitation links…"
              />
            ) : filteredInvitations.length === 0 ? (
              <AdminStateMessage
                kind="empty"
                message={
                  search
                    ? `No invitations match your search "${search}".`
                    : 'No staff invitations pending. Issue an invitation to onboard a new team member.'
                }
              />
            ) : (
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10px]">
                      <tr>
                        <th className="py-3.5 px-4 sm:px-6">Recipient Email</th>
                        <th className="py-3.5 px-4">Pre-Assigned Roles</th>
                        <th className="py-3.5 px-4">Status</th>
                        <th className="py-3.5 px-4">Invited By</th>
                        <th className="py-3.5 px-4">Expires</th>
                        <th className="py-3.5 px-4 sm:px-6 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {filteredInvitations.map((inv) => {
                        const isExpired = new Date(inv.expiresAt) <= new Date();
                        const isPending = inv.status === 'PENDING' && !isExpired;

                        return (
                          <tr key={inv.id} className="hover:bg-slate-50/60 transition-colors">
                            <td className="py-4 px-4 sm:px-6">
                              <div className="font-bold text-slate-900 text-xs font-mono">{inv.email}</div>
                              <div className="text-[11px] text-slate-400 mt-0.5">
                                Issued {new Date(inv.createdAt).toLocaleDateString()}
                              </div>
                            </td>
                            <td className="py-4 px-4">
                              <div className="flex flex-wrap gap-1.5">
                                {inv.roles.map((r) => (
                                  <span
                                    key={r.id}
                                    className="px-2 py-0.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-semibold"
                                  >
                                    {r.displayName}
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td className="py-4 px-4 whitespace-nowrap">
                              {inv.status === 'ACCEPTED' ? (
                                <span className="inline-flex items-center gap-1 text-emerald-600 font-bold text-xs">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Accepted
                                </span>
                              ) : inv.status === 'REVOKED' ? (
                                <span className="inline-flex items-center gap-1 text-slate-400 font-semibold text-xs">
                                  <XCircle className="w-3.5 h-3.5" />
                                  Revoked
                                </span>
                              ) : isExpired ? (
                                <span className="inline-flex items-center gap-1 text-rose-500 font-semibold text-xs">
                                  <Clock className="w-3.5 h-3.5" />
                                  Expired
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-amber-600 font-bold text-xs">
                                  <Clock className="w-3.5 h-3.5" />
                                  Pending Acceptance
                                </span>
                              )}
                            </td>
                            <td className="py-4 px-4 whitespace-nowrap text-slate-600 text-xs">
                              {inv.invitedBy?.name || 'Administrator'}
                            </td>
                            <td className="py-4 px-4 whitespace-nowrap text-slate-500 text-xs">
                              {new Date(inv.expiresAt).toLocaleDateString()}
                            </td>
                            <td className="py-4 px-4 sm:px-6 text-right whitespace-nowrap">
                              {isPending && canInvite && (
                                <button
                                  type="button"
                                  onClick={() => handleRevokeInvitation(inv.id)}
                                  className="text-xs font-semibold text-rose-600 hover:text-rose-800 p-1.5 rounded-lg hover:bg-rose-50 transition-colors"
                                >
                                  Revoke
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Invite Staff Modal */}
        {inviteModalOpen && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white w-full max-w-lg rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <Mail className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">Invite Staff Member</h3>
                    <p className="text-xs text-slate-500">Issue a secure single-use invitation link</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInviteModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {inviteSuccessResult ? (
                <div className="p-6 space-y-4">
                  {/* Honest Delivery Status Banner */}
                  {inviteSuccessResult.deliveryStatus === 'SENT' ? (
                    <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center gap-2 text-xs font-bold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Invitation email sent to {inviteSuccessResult.invitation.email}.</span>
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 space-y-2">
                      <div className="flex items-center gap-2 font-bold text-xs">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>{inviteSuccessResult.deliveryStatus === 'EMAIL_DELIVERY_FAILED' ? 'Invitation email could not be sent' : 'Invitation email is not configured'}</span>
                      </div>
                      <p className="text-xs text-amber-800 leading-relaxed">
                        The invitation was created securely, but has not been emailed. Copy the one-time link below and share it directly with <span className="font-mono font-bold">{inviteSuccessResult.invitation.email}</span>. Do not post or log this link publicly.
                      </p>
                    </div>
                  )}

                  {inviteSuccessResult.token && (
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-700">Invitation Link</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          readOnly
                          value={getInvitationLink(inviteSuccessResult.token)}
                          className="flex-1 px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl select-all focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleCopyLink(inviteSuccessResult.token!)}
                          className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition-colors flex items-center gap-1.5 shrink-0 shadow-sm"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </button>
                      </div>
                      <p className="text-[10px] text-slate-500">
                        Link expires in 7 days and can only be consumed once.
                      </p>
                    </div>
                  )}

                  <div className="pt-3 border-t border-slate-100 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setInviteModalOpen(false)}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 transition-colors"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSendInvite} className="p-6 space-y-5">
                  {inviteError && (
                    <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                      <span>{inviteError}</span>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Recipient Email <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="email"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="e.g. staff.member@university.edu"
                      required
                      className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Pre-Assigned Roles <span className="text-rose-500">*</span>
                    </label>
                    <div className="space-y-2 max-h-48 overflow-y-auto border border-slate-200 rounded-xl p-3 bg-slate-50/50">
                      {availableRoles
                        .filter((r) => callerIsSuperAdmin || r.name !== 'SUPER_ADMIN')
                        .map((r) => {
                          const checked = inviteRoleIds.includes(r.id);
                          return (
                            <label
                              key={r.id}
                              className={`flex items-center gap-2.5 p-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                                checked
                                  ? 'bg-indigo-50 border-indigo-200 text-slate-900 font-bold'
                                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  setInviteRoleIds((prev) =>
                                    prev.includes(r.id) ? prev.filter((id) => id !== r.id) : [...prev, r.id]
                                  );
                                }}
                                className="rounded text-indigo-600 focus:ring-indigo-500"
                              />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between">
                                  <span>{r.displayName}</span>
                                  {r.isSystem && (
                                    <span className="text-[10px] text-indigo-600 font-semibold">System</span>
                                  )}
                                </div>
                              </div>
                            </label>
                          );
                        })}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setInviteModalOpen(false)}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={inviteSubmitting}
                      className="px-5 py-2 rounded-xl text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors disabled:opacity-60 flex items-center gap-2 shadow-sm"
                    >
                      {inviteSubmitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                      <span>Issue Invitation</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}

        {/* Manage Roles Modal */}
        {roleModalUser && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white w-full max-w-md rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Manage Staff Roles</h3>
                  <p className="text-xs text-slate-500">{roleModalUser.name} ({roleModalUser.email})</p>
                </div>
                <button
                  type="button"
                  onClick={() => setRoleModalUser(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmitRoles} className="p-6 space-y-4">
                {roleModalError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                    <span>{roleModalError}</span>
                  </div>
                )}

                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {availableRoles
                    .filter((r) => callerIsSuperAdmin || r.name !== 'SUPER_ADMIN')
                    .map((r) => {
                      const checked = selectedRoleIds.includes(r.id);
                      return (
                        <label
                          key={r.id}
                          className={`flex items-center gap-3 p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                            checked
                              ? 'bg-indigo-50 border-indigo-200 text-slate-900 font-bold'
                              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              setSelectedRoleIds((prev) =>
                                prev.includes(r.id) ? prev.filter((id) => id !== r.id) : [...prev, r.id]
                              );
                            }}
                            className="rounded text-indigo-600 focus:ring-indigo-500"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <span>{r.displayName}</span>
                              <span className="font-mono text-[10px] text-slate-400">{r.name}</span>
                            </div>
                          </div>
                        </label>
                      );
                    })}
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setRoleModalUser(null)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={roleModalSubmitting}
                    className="px-5 py-2 rounded-xl text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors disabled:opacity-60 flex items-center gap-2 shadow-sm"
                  >
                    {roleModalSubmitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                    <span>Save Roles</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Direct Permissions Drawer / Modal */}
        {permDrawerUser && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white w-full max-w-lg rounded-2xl shadow-xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Direct Permission Overrides</h3>
                  <p className="text-xs text-slate-500">{permDrawerUser.name} ({permDrawerUser.email})</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPermDrawerUser(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-6 overflow-y-auto flex-1">
                {drawerError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                    <span>{drawerError}</span>
                  </div>
                )}

                {/* Grant New Permission Form */}
                <form onSubmit={handleGrantPermission} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Grant Direct Permission</h4>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Select Permission</label>
                    <select
                      value={newDirectPermId}
                      onChange={(e) => setNewDirectPermId(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="">-- Choose Discrete Permission --</option>
                      {PERMISSION_CATALOG.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.id}) {p.isDangerous ? '[ELEVATED]' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Audit Justification / Reason</label>
                    <input
                      type="text"
                      value={newDirectPermReason}
                      onChange={(e) => setNewDirectPermReason(e.target.value)}
                      placeholder="e.g. Temporary emergency moderation coverage"
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div className="flex justify-end pt-1">
                    <button
                      type="submit"
                      disabled={grantSubmitting || !newDirectPermId}
                      className="px-4 py-2 rounded-lg text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors disabled:opacity-60 flex items-center gap-1.5 shadow-sm"
                    >
                      {grantSubmitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                      <span>Grant Permission</span>
                    </button>
                  </div>
                </form>

                {/* Existing Direct Permissions List */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Active Direct Grants ({permDrawerUser.directPermissions?.length || 0})
                  </h4>

                  {permDrawerUser.directPermissions?.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">No direct permission overrides configured for this user.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                      {permDrawerUser.directPermissions.map((dp: any) => (
                        <div key={dp.id} className="p-3 bg-white flex items-center justify-between gap-3">
                          <div>
                            <div className="font-mono text-xs font-bold text-slate-800">{dp.permissionId}</div>
                            {dp.reason && (
                              <div className="text-[11px] text-slate-500 mt-0.5">Reason: {dp.reason}</div>
                            )}
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              Granted: {new Date(dp.createdAt).toLocaleDateString()}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRevokePermission(dp.permissionId)}
                            className="p-1.5 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded-lg transition-colors"
                            title="Revoke Permission"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
