import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Users,
  UserPlus,
  Shield,
  ShieldAlert,
  ShieldCheck,
  CheckCircle,
  AlertTriangle,
  RefreshCw,
  Search,
  Filter,
  X,
  ChevronLeft,
  ChevronRight,
  Eye,
  Edit2,
  Trash2,
  Lock,
  Unlock,
  Clock,
  Building2,
  GraduationCap,
  Mail,
  Calendar,
  Activity,
  FileText,
  Check,
  AlertCircle,
  ExternalLink,
  UserCheck
} from 'lucide-react';
import {
  AppPermission,
  UserRole,
  UserStatus,
  UserSummaryDto,
  AdminUserDetailDto,
  UserDependencyCheckDto
} from '@nxtopp/shared';
import { ApiClient, AdminUserDto } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { usePermissions } from '../../lib/permissions-context';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { AdminPageHeader } from '../../components/admin/AdminPageHeader';
import { AdminStateMessage } from '../../components/admin/AdminStateMessage';
import { formatAdminDate, PaginationMeta } from '../../components/admin/adminUtils';

const ROLE_BADGE_CONFIG: Record<string, { label: string; badge: string }> = {
  [UserRole.SUPER_ADMIN]: { label: 'Super Admin', badge: 'bg-purple-50 text-purple-700 border-purple-200' },
  [UserRole.ADMIN]: { label: 'Admin', badge: 'bg-blue-50 text-blue-700 border-blue-200' },
  [UserRole.AMBASSADOR]: { label: 'Ambassador', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  [UserRole.USER]: { label: 'Student', badge: 'bg-slate-100 text-slate-700 border-slate-200' }
};

const STATUS_BADGE_CONFIG: Record<string, { label: string; badge: string; dot: string }> = {
  [UserStatus.ACTIVE]: { label: 'Active', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
  [UserStatus.SUSPENDED]: { label: 'Suspended', badge: 'bg-rose-50 text-rose-700 border-rose-200', dot: 'bg-rose-500' },
  [UserStatus.PENDING_AMBASSADOR]: { label: 'Pending Ambassador', badge: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-500' }
};

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const { hasPermission, isSuperAdmin } = usePermissions();

  const canViewUsers = isSuperAdmin || hasPermission(AppPermission.USERS_VIEW);
  const canEditUsers = isSuperAdmin || hasPermission(AppPermission.USERS_EDIT);
  const canSuspendUsers = isSuperAdmin || hasPermission(AppPermission.USERS_SUSPEND);
  const canDeleteUsers = isSuperAdmin || hasPermission(AppPermission.USERS_DELETE);
  const canInviteStaff = isSuperAdmin || hasPermission(AppPermission.STAFF_MANAGEMENT_INVITE);
  const canAssignRoles = isSuperAdmin || hasPermission(AppPermission.STAFF_MANAGEMENT_ASSIGN_ROLES);

  // Directory state
  const [users, setUsers] = useState<AdminUserDto[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({});
  const [summary, setSummary] = useState<UserSummaryDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Filters & Sorting
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [roleFilter, setRoleFilter] = useState<string>('');
  const [sortBy, setSortBy] = useState<string>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(20);

  // Institutions for dropdowns
  const [institutions, setInstitutions] = useState<any[]>([]);

  // Drawers & Modals
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [detailUser, setDetailUser] = useState<AdminUserDetailDto | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [activeDetailTab, setActiveDetailTab] = useState<'overview' | 'roles' | 'activity' | 'audit'>('overview');

  // Edit Profile Modal
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editTargetUser, setEditTargetUser] = useState<AdminUserDto | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    institutionId: '',
    degree: '',
    department: '',
    academicYear: '',
    location: '',
    bio: '',
    skills: '',
    interests: ''
  });
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Create User Modal
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    email: '',
    password: '',
    institutionId: '',
    degree: ''
  });
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Suspend / Reactivate Modal
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [statusTargetUser, setStatusTargetUser] = useState<AdminUserDto | null>(null);
  const [statusReason, setStatusReason] = useState('');
  const [statusSubmitting, setStatusSubmitting] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  // Change Role Modal
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [roleTargetUser, setRoleTargetUser] = useState<AdminUserDto | null>(null);
  const [selectedNewRole, setSelectedNewRole] = useState<string>('');
  const [roleSubmitting, setRoleSubmitting] = useState(false);
  const [roleError, setRoleError] = useState<string | null>(null);

  // Delete / Deactivate Modal
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteTargetUser, setDeleteTargetUser] = useState<AdminUserDto | null>(null);
  const [deleteMode, setDeleteMode] = useState<'permanent' | 'deactivate'>('permanent');
  const [deleteReason, setDeleteReason] = useState('');
  const [depCheck, setDepCheck] = useState<UserDependencyCheckDto | null>(null);
  const [depChecking, setDepChecking] = useState(false);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [confirmName, setConfirmName] = useState('');

  // Load summary metrics
  const loadSummary = useCallback(async () => {
    setSummaryLoading(true);
    try {
      const res = await ApiClient.getAdminUsersSummary();
      if (res.success && res.data) {
        setSummary(res.data);
      }
    } catch {
      // non-fatal
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  // Load user directory
  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, any> = {
        page,
        limit,
        sortBy,
        sortOrder
      };
      if (search.trim()) params.search = search.trim();
      if (statusFilter) params.status = statusFilter;
      if (roleFilter) params.role = roleFilter;

      const res = await ApiClient.getAdminUsers(params);
      if (res.success && Array.isArray(res.data)) {
        setUsers(res.data);
        setMeta(res.meta || {});
      } else {
        setError(res.error?.message || 'Unable to load users.');
      }
    } catch {
      setError('A network error occurred while loading users.');
    } finally {
      setLoading(false);
    }
  }, [page, limit, sortBy, sortOrder, search, statusFilter, roleFilter]);

  // Load institutions list once
  useEffect(() => {
    ApiClient.getInstitutions().then((res) => {
      if (res.success && Array.isArray(res.data)) {
        setInstitutions(res.data);
      }
    });
  }, []);

  // Initial load
  useEffect(() => {
    void loadUsers();
    void loadSummary();
  }, [loadUsers, loadSummary]);

  // Load User Detail
  const openDetailDrawer = useCallback(async (userId: string) => {
    setSelectedUserId(userId);
    setDetailLoading(true);
    setActiveDetailTab('overview');
    try {
      const res = await ApiClient.getAdminUserById(userId);
      if (res.success && res.data) {
        setDetailUser(res.data);
      } else {
        setNotice(res.error?.message || 'Unable to load user details.');
      }
    } catch {
      setNotice('Failed to load user details.');
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const closeDetailDrawer = () => {
    setSelectedUserId(null);
    setDetailUser(null);
  };

  // Open Edit Profile Modal
  const openEditModal = async (u: AdminUserDto) => {
    setEditTargetUser(u);
    setEditError(null);
    setEditSubmitting(false);

    // Prepopulate from existing user or fetch latest details
    let profileData: any = {};
    try {
      const res = await ApiClient.getAdminUserById(u.id);
      if (res.success && res.data?.profile) {
        profileData = res.data.profile;
      }
    } catch {}

    setEditForm({
      name: u.name || '',
      institutionId: profileData.institutionId || '',
      degree: profileData.degree || u.degree || '',
      department: profileData.department || '',
      academicYear: profileData.academicYear || '',
      location: profileData.location || '',
      bio: profileData.bio || '',
      skills: Array.isArray(profileData.skills) ? profileData.skills.join(', ') : '',
      interests: Array.isArray(profileData.interests) ? profileData.interests.join(', ') : ''
    });
    setEditModalOpen(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTargetUser) return;

    if (!editForm.name.trim()) {
      setEditError('Name is required.');
      return;
    }

    setEditSubmitting(true);
    setEditError(null);

    const payload: any = {
      name: editForm.name.trim(),
      institutionId: editForm.institutionId || null,
      degree: editForm.degree.trim() || null,
      department: editForm.department.trim() || null,
      academicYear: editForm.academicYear.trim() || null,
      location: editForm.location.trim() || null,
      bio: editForm.bio.trim() || null,
      skills: editForm.skills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      interests: editForm.interests
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    };

    const res = await ApiClient.updateAdminUserProfile(editTargetUser.id, payload);
    setEditSubmitting(false);

    if (res.success) {
      setNotice(`Profile updated successfully for ${editTargetUser.name}.`);
      setEditModalOpen(false);
      void loadUsers();
      if (selectedUserId === editTargetUser.id) {
        void openDetailDrawer(editTargetUser.id);
      }
    } else {
      setEditError(res.error?.message || 'Failed to update profile.');
    }
  };

  // Open Create Student User Modal
  const openCreateModal = () => {
    setCreateForm({
      name: '',
      email: '',
      password: '',
      institutionId: '',
      degree: ''
    });
    setCreateError(null);
    setCreateSubmitting(false);
    setCreateModalOpen(true);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.name.trim() || !createForm.email.trim() || !createForm.password) {
      setCreateError('Name, email, and password are required.');
      return;
    }

    if (createForm.password.length < 8 || !/[A-Z]/.test(createForm.password) || !/[0-9]/.test(createForm.password)) {
      setCreateError('Password must be at least 8 characters and contain at least one uppercase letter and one number.');
      return;
    }

    setCreateSubmitting(true);
    setCreateError(null);

    const payload = {
      name: createForm.name.trim(),
      email: createForm.email.trim().toLowerCase(),
      password: createForm.password,
      institutionId: createForm.institutionId || null,
      degree: createForm.degree.trim() || null
    };

    const res = await ApiClient.createAdminUser(payload);
    setCreateSubmitting(false);

    if (res.success) {
      setNotice(`Student account created successfully for ${payload.name} (${payload.email}).`);
      setCreateModalOpen(false);
      void loadUsers();
      void loadSummary();
    } else {
      setCreateError(res.error?.message || 'Failed to create student account.');
    }
  };

  // Open Suspend / Reactivate Modal
  const openStatusModal = (u: AdminUserDto) => {
    setStatusTargetUser(u);
    setStatusReason('');
    setStatusError(null);
    setStatusSubmitting(false);
    setStatusModalOpen(true);
  };

  const handleStatusSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusTargetUser) return;

    if (statusTargetUser.id === currentUser?.id && statusTargetUser.status === UserStatus.ACTIVE) {
      setStatusError('Administrators cannot suspend their own account.');
      return;
    }

    setStatusSubmitting(true);
    setStatusError(null);

    const nextStatus =
      statusTargetUser.status === UserStatus.ACTIVE ? UserStatus.SUSPENDED : UserStatus.ACTIVE;

    const res = await ApiClient.updateAdminUserStatus(statusTargetUser.id, nextStatus, statusReason.trim() || undefined);
    setStatusSubmitting(false);

    if (res.success) {
      setNotice(
        `User account ${nextStatus === UserStatus.SUSPENDED ? 'suspended' : 'reactivated'} successfully.`
      );
      setStatusModalOpen(false);
      void loadUsers();
      void loadSummary();
      if (selectedUserId === statusTargetUser.id) {
        void openDetailDrawer(statusTargetUser.id);
      }
    } else {
      setStatusError(res.error?.message || 'Status update failed.');
    }
  };

  // Open Change Role Modal
  const openRoleModal = (u: AdminUserDto) => {
    setRoleTargetUser(u);
    setSelectedNewRole(u.role || UserRole.USER);
    setRoleError(null);
    setRoleSubmitting(false);
    setRoleModalOpen(true);
  };

  const handleRoleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleTargetUser || !selectedNewRole) return;

    setRoleSubmitting(true);
    setRoleError(null);

    const res = await ApiClient.updateAdminUserRole(roleTargetUser.id, selectedNewRole);
    setRoleSubmitting(false);

    if (res.success) {
      setNotice(`Role updated to ${selectedNewRole} for ${roleTargetUser.name}.`);
      setRoleModalOpen(false);
      void loadUsers();
      void loadSummary();
      if (selectedUserId === roleTargetUser.id) {
        void openDetailDrawer(roleTargetUser.id);
      }
    } else {
      setRoleError(res.error?.message || 'Failed to update role.');
    }
  };

  // Open Delete / Deactivate Modal
  const openDeleteModal = async (u: AdminUserDto) => {
    setDeleteTargetUser(u);
    setDeleteError(null);
    setDeleteReason('');
    setConfirmName('');
    setDeleteSubmitting(false);
    setDeleteMode('permanent');
    setDeleteModalOpen(true);

    // Preflight dependency check
    setDepChecking(true);
    setDepCheck(null);
    try {
      const res = await ApiClient.checkAdminUserDependencies(u.id);
      if (res.success && res.data) {
        setDepCheck(res.data);
        if (!res.data.canPermanentlyDelete) {
          setDeleteMode('deactivate');
        }
      }
    } catch {
      setDeleteError('Failed to inspect dependent records.');
    } finally {
      setDepChecking(false);
    }
  };

  const handleDeleteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteTargetUser) return;

    if (deleteTargetUser.id === currentUser?.id) {
      setDeleteError('Administrators cannot delete or deactivate their own account.');
      return;
    }

    if (deleteMode === 'permanent' && confirmName.trim().toLowerCase() !== deleteTargetUser.name.trim().toLowerCase()) {
      setDeleteError(`Please type "${deleteTargetUser.name}" exactly to confirm permanent deletion.`);
      return;
    }

    setDeleteSubmitting(true);
    setDeleteError(null);

    const res = await ApiClient.deleteOrDeactivateAdminUser(deleteTargetUser.id, {
      mode: deleteMode,
      reason: deleteReason.trim() || undefined
    });
    setDeleteSubmitting(false);

    if (res.success) {
      setNotice(
        deleteMode === 'deactivate'
          ? `User account safely deactivated and anonymized.`
          : `User account permanently deleted.`
      );
      setDeleteModalOpen(false);
      if (selectedUserId === deleteTargetUser.id) {
        closeDetailDrawer();
      }
      void loadUsers();
      void loadSummary();
    } else {
      setDeleteError(res.error?.message || 'Operation failed.');
    }
  };

  // Active filter count
  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (search.trim()) count++;
    if (statusFilter) count++;
    if (roleFilter) count++;
    return count;
  }, [search, statusFilter, roleFilter]);

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('');
    setRoleFilter('');
    setPage(1);
  };

  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
    setPage(1);
  };

  const totalUsersCount = meta.total ?? users.length;
  const totalPages = meta.totalPages || 1;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={`User Directory (${totalUsersCount})`}
        description="Search platform accounts, inspect verified credentials, manage profile attributes, and handle account lifecycles safely."
        badge={
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700 border border-indigo-200">
            <Users className="w-3.5 h-3.5" aria-hidden="true" /> Identity & Access
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            {canInviteStaff && (
              <Link
                href="/admin/staff"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-indigo-200 bg-indigo-50 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors shadow-sm"
              >
                <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                Staff Invitations
              </Link>
            )}
            {canEditUsers && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors shadow-sm"
              >
                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                Register Student
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                void loadUsers();
                void loadSummary();
              }}
              disabled={loading || summaryLoading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading || summaryLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
              Refresh
            </button>
          </div>
        }
      />

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-semibold">Total Accounts</span>
            <Users className="w-4 h-4 text-slate-400" aria-hidden="true" />
          </div>
          <div className="text-2xl font-black text-slate-900">
            {summaryLoading ? '—' : summary?.totalUsers ?? totalUsersCount}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Platform-wide identity records</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-semibold">Active Users</span>
            <CheckCircle className="w-4 h-4 text-emerald-500" aria-hidden="true" />
          </div>
          <div className="text-2xl font-black text-emerald-700">
            {summaryLoading ? '—' : summary?.activeUsers ?? '—'}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Full platform access</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-semibold">Suspended</span>
            <Lock className="w-4 h-4 text-rose-500" aria-hidden="true" />
          </div>
          <div className="text-2xl font-black text-rose-700">
            {summaryLoading ? '—' : summary?.suspendedUsers ?? '—'}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Sessions revoked & blocked</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-semibold">Pending Ambassador</span>
            <Clock className="w-4 h-4 text-amber-500" aria-hidden="true" />
          </div>
          <div className="text-2xl font-black text-amber-700">
            {summaryLoading ? '—' : summary?.pendingAmbassadors ?? '—'}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Applications in queue</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-semibold">Staff & Admins</span>
            <ShieldCheck className="w-4 h-4 text-indigo-500" aria-hidden="true" />
          </div>
          <div className="text-2xl font-black text-indigo-700">
            {summaryLoading ? '—' : (summary ? (summary.roles.admins + summary.roles.superAdmins) : '—')}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {summary ? `${summary.roles.superAdmins} super, ${summary.roles.admins} staff` : 'Administrative accounts'}
          </div>
        </div>
      </div>

      {/* Global Alerts */}
      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadUsers()}
            className="font-bold underline hover:no-underline text-xs"
          >
            Retry
          </button>
        </div>
      )}

      {notice && (
        <div role="status" className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 font-medium">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" aria-hidden="true" />
            <span>{notice}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-emerald-600 hover:text-emerald-900"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Search, Filter & Sort Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by name or email address..."
              className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setPage(1);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
            {/* Role Filter */}
            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">All Roles</option>
              <option value={UserRole.USER}>Students</option>
              <option value={UserRole.AMBASSADOR}>Ambassadors</option>
              <option value={UserRole.ADMIN}>Administrators</option>
              <option value={UserRole.SUPER_ADMIN}>Super Administrators</option>
            </select>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">All Statuses</option>
              <option value={UserStatus.ACTIVE}>Active</option>
              <option value={UserStatus.SUSPENDED}>Suspended</option>
              <option value={UserStatus.PENDING_AMBASSADOR}>Pending Ambassador</option>
            </select>

            {/* Sort Order Selector */}
            <select
              value={`${sortBy}-${sortOrder}`}
              onChange={(e) => {
                const [f, o] = e.target.value.split('-');
                setSortBy(f);
                setSortOrder(o as 'asc' | 'desc');
                setPage(1);
              }}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="createdAt-desc">Newest Registered</option>
              <option value="createdAt-asc">Oldest Registered</option>
              <option value="name-asc">Name (A-Z)</option>
              <option value="name-desc">Name (Z-A)</option>
              <option value="email-asc">Email (A-Z)</option>
              <option value="status-asc">Status</option>
            </select>

            {activeFiltersCount > 0 && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-colors"
              >
                <X className="w-3 h-3" aria-hidden="true" />
                Reset ({activeFiltersCount})
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {loading && !users.length ? (
          <AdminStateMessage kind="loading" message="Loading users from directory…" />
        ) : !users.length && !error ? (
          <div className="p-8 text-center space-y-3">
            <Users className="w-10 h-10 text-slate-300 mx-auto" aria-hidden="true" />
            <div className="text-sm font-bold text-slate-800">No matching user accounts found</div>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              {activeFiltersCount > 0
                ? 'Try clearing search filters or adjusting your status/role selection.'
                : 'The platform directory has no registered user records.'}
            </p>
            {activeFiltersCount > 0 && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100"
              >
                Reset All Filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 select-none">
                <tr>
                  <th
                    scope="col"
                    onClick={() => handleSort('name')}
                    className="px-6 py-3.5 text-left font-bold text-slate-500 uppercase tracking-wider cursor-pointer hover:text-slate-800"
                  >
                    User {sortBy === 'name' && (sortOrder === 'asc' ? '↑' : '↓')}
                  </th>
                  <th
                    scope="col"
                    onClick={() => handleSort('role')}
                    className="px-6 py-3.5 text-left font-bold text-slate-500 uppercase tracking-wider cursor-pointer hover:text-slate-800"
                  >
                    Role {sortBy === 'role' && (sortOrder === 'asc' ? '↑' : '↓')}
                  </th>
                  <th
                    scope="col"
                    onClick={() => handleSort('status')}
                    className="px-6 py-3.5 text-left font-bold text-slate-500 uppercase tracking-wider cursor-pointer hover:text-slate-800"
                  >
                    Status {sortBy === 'status' && (sortOrder === 'asc' ? '↑' : '↓')}
                  </th>
                  <th scope="col" className="px-6 py-3.5 text-left font-bold text-slate-500 uppercase tracking-wider">
                    Institution / Education
                  </th>
                  <th scope="col" className="px-6 py-3.5 text-left font-bold text-slate-500 uppercase tracking-wider">
                    Activity
                  </th>
                  <th
                    scope="col"
                    onClick={() => handleSort('createdAt')}
                    className="px-6 py-3.5 text-left font-bold text-slate-500 uppercase tracking-wider cursor-pointer hover:text-slate-800"
                  >
                    Registered {sortBy === 'createdAt' && (sortOrder === 'asc' ? '↑' : '↓')}
                  </th>
                  <th scope="col" className="px-6 py-3.5 text-right font-bold text-slate-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {users.map((u) => {
                  const isCurrentAdmin = currentUser?.id === u.id;
                  const isSuspended = u.status === UserStatus.SUSPENDED;
                  const roleConfig = ROLE_BADGE_CONFIG[u.role] || {
                    label: u.role,
                    badge: 'bg-slate-100 text-slate-700 border-slate-200'
                  };
                  const statusConfig = STATUS_BADGE_CONFIG[u.status] || {
                    label: u.status,
                    badge: 'bg-slate-100 text-slate-700 border-slate-200',
                    dot: 'bg-slate-400'
                  };

                  return (
                    <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center font-bold text-xs flex-shrink-0 border border-slate-200">
                            {u.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 flex items-center gap-1.5">
                              <span>{u.name}</span>
                              {isCurrentAdmin && (
                                <span className="text-[10px] font-semibold bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded border border-indigo-200">
                                  You
                                </span>
                              )}
                              {u.emailVerifiedAt && (
                                <span title="Email verified" className="text-emerald-600">
                                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                </span>
                              )}
                            </div>
                            <div className="text-slate-400 mt-0.5">{u.email}</div>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${roleConfig.badge}`}
                        >
                          {u.isSuperAdmin && <ShieldCheck className="w-3 h-3 text-purple-600" aria-hidden="true" />}
                          {u.isSuperAdmin ? 'Super Admin' : roleConfig.label}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusConfig.badge}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${statusConfig.dot}`} />
                          {statusConfig.label}
                        </span>
                      </td>

                      <td className="px-6 py-4 text-slate-600">
                        {u.institution ? (
                          <div>
                            <div className="font-semibold text-slate-800">{u.institution}</div>
                            {u.degree && <div className="text-[11px] text-slate-400">{u.degree}</div>}
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">Not specified</span>
                        )}
                      </td>

                      <td className="px-6 py-4 text-slate-500">
                        <div className="flex items-center gap-3 text-[11px]">
                          <span title="Submitted Opportunities" className="font-medium">
                            <span className="font-bold text-slate-900">{u.counts?.submissions ?? 0}</span> posts
                          </span>
                          <span title="Verifications" className="font-medium">
                            <span className="font-bold text-slate-900">{u.counts?.verifications ?? 0}</span> verified
                          </span>
                          <span title="Saved Opportunities" className="font-medium text-slate-400">
                            {u.counts?.savedPosts ?? 0} saved
                          </span>
                        </div>
                      </td>

                      <td className="px-6 py-4 text-slate-500">{formatAdminDate(u.createdAt)}</td>

                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {/* Inspect Details */}
                          <button
                            type="button"
                            onClick={() => void openDetailDrawer(u.id)}
                            title="Inspect user details"
                            className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>

                          {/* Edit Profile */}
                          {canEditUsers && (
                            <button
                              type="button"
                              onClick={() => void openEditModal(u)}
                              title="Edit user profile"
                              className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition-colors"
                            >
                              <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}

                          {/* Change Role */}
                          {(canAssignRoles || canEditUsers) && (
                            <button
                              type="button"
                              onClick={() => openRoleModal(u)}
                              title="Change user role"
                              className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded-lg transition-colors"
                            >
                              <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}

                          {/* Suspend / Reactivate */}
                          {canSuspendUsers && (
                            <button
                              type="button"
                              onClick={() => openStatusModal(u)}
                              disabled={isCurrentAdmin && !isSuspended}
                              title={
                                isCurrentAdmin && !isSuspended
                                  ? 'Your own administrator account cannot be suspended'
                                  : isSuspended
                                  ? 'Reactivate account'
                                  : 'Suspend account'
                              }
                              className={`p-1.5 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                                isSuspended
                                  ? 'text-emerald-600 hover:bg-emerald-50'
                                  : 'text-amber-600 hover:bg-amber-50'
                              }`}
                            >
                              {isSuspended ? (
                                <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                            </button>
                          )}

                          {/* Safe Deletion / Deactivation */}
                          {canDeleteUsers && (
                            <button
                              type="button"
                              onClick={() => void openDeleteModal(u)}
                              disabled={isCurrentAdmin}
                              title={
                                isCurrentAdmin
                                  ? 'Your own account cannot be deleted'
                                  : 'Delete or safely deactivate account'
                              }
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Server-Side Pagination Bar */}
        {users.length > 0 && (
          <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
            <div>
              Showing <span className="font-bold text-slate-900">{(page - 1) * limit + 1}</span> to{' '}
              <span className="font-bold text-slate-900">{Math.min(page * limit, totalUsersCount)}</span> of{' '}
              <span className="font-bold text-slate-900">{totalUsersCount}</span> users
            </div>

            <div className="flex items-center gap-2">
              <select
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setPage(1);
                }}
                className="px-2 py-1 rounded-lg border border-slate-200 text-xs bg-white text-slate-700"
              >
                <option value={10}>10 / page</option>
                <option value={20}>20 / page</option>
                <option value={50}>50 / page</option>
              </select>

              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors"
                aria-label="Previous Page"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <span className="px-2 font-bold text-slate-700">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors"
                aria-label="Next Page"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* User Detail Slide-Over Drawer */}
      {selectedUserId && (
        <div className="fixed inset-0 z-50 overflow-hidden" role="dialog" aria-modal="true">
          <div
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
            onClick={closeDetailDrawer}
          />
          <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
            <div className="w-screen max-w-xl bg-white shadow-2xl flex flex-col justify-between">
              {/* Drawer Header */}
              <div className="p-6 border-b border-slate-200 flex items-start justify-between bg-slate-50/50">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-base flex-shrink-0 border border-indigo-200">
                    {detailUser ? detailUser.name.slice(0, 2).toUpperCase() : '..'}
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                      {detailUser?.name || 'Loading user...'}
                      {detailUser?.isSuperAdmin && (
                        <span className="text-[10px] font-bold bg-purple-50 text-purple-700 px-2 py-0.5 rounded-full border border-purple-200">
                          Super Admin
                        </span>
                      )}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">{detailUser?.email}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeDetailDrawer}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              {/* Drawer Tabs & Content */}
              <div className="flex-1 overflow-y-auto">
                {detailLoading ? (
                  <div className="p-12 text-center">
                    <RefreshCw className="w-6 h-6 animate-spin text-indigo-600 mx-auto mb-2" aria-hidden="true" />
                    <p className="text-xs text-slate-500">Loading user profile and security audit...</p>
                  </div>
                ) : detailUser ? (
                  <div>
                    {/* Navigation tabs inside drawer */}
                    <div className="flex border-b border-slate-200 px-6 bg-white sticky top-0 z-10 text-xs font-semibold">
                      {(['overview', 'roles', 'activity', 'audit'] as const).map((tab) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setActiveDetailTab(tab)}
                          className={`py-3 px-3 border-b-2 font-bold capitalize transition-colors ${
                            activeDetailTab === tab
                              ? 'border-indigo-600 text-indigo-600'
                              : 'border-transparent text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          {tab}
                        </button>
                      ))}
                    </div>

                    <div className="p-6 space-y-6">
                      {/* Tab 1: Overview & Profile */}
                      {activeDetailTab === 'overview' && (
                        <div className="space-y-5">
                          {/* Account status banner */}
                          {detailUser.status === UserStatus.SUSPENDED && (
                            <div className="p-4 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 text-xs space-y-1">
                              <div className="font-bold flex items-center gap-1.5">
                                <Lock className="w-4 h-4 text-rose-600" aria-hidden="true" />
                                Account Suspended
                              </div>
                              <p>
                                Active sessions are revoked. The user cannot log in or make API calls.
                              </p>
                              {detailUser.suspensionInfo?.reason && (
                                <p className="font-medium text-rose-900 mt-1">
                                  Reason: &ldquo;{detailUser.suspensionInfo.reason}&rdquo;
                                </p>
                              )}
                            </div>
                          )}

                          <div className="grid grid-cols-2 gap-4 text-xs">
                            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                              <span className="text-slate-400 block text-[11px]">Primary Role</span>
                              <span className="font-bold text-slate-800">{detailUser.role}</span>
                            </div>
                            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                              <span className="text-slate-400 block text-[11px]">Account Status</span>
                              <span
                                className={`font-bold ${
                                  detailUser.status === UserStatus.ACTIVE
                                    ? 'text-emerald-700'
                                    : detailUser.status === UserStatus.SUSPENDED
                                    ? 'text-rose-700'
                                    : 'text-amber-700'
                                }`}
                              >
                                {detailUser.status}
                              </span>
                            </div>
                            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                              <span className="text-slate-400 block text-[11px]">Email Verification</span>
                              <span className="font-bold text-slate-800 flex items-center gap-1">
                                {detailUser.emailVerifiedAt ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                                    Verified ({formatAdminDate(detailUser.emailVerifiedAt)})
                                  </>
                                ) : (
                                  <span className="text-amber-600">Pending verification</span>
                                )}
                              </span>
                            </div>
                            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                              <span className="text-slate-400 block text-[11px]">Registered Date</span>
                              <span className="font-bold text-slate-800">{formatAdminDate(detailUser.createdAt)}</span>
                            </div>
                          </div>

                          {/* Profile Section */}
                          <div className="space-y-3">
                            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                              <GraduationCap className="w-4 h-4 text-indigo-500" aria-hidden="true" />
                              Education & Profile
                            </h3>
                            <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 space-y-2.5 text-xs">
                              <div>
                                <span className="text-slate-400 block text-[11px]">Institution</span>
                                <span className="font-semibold text-slate-800">
                                  {detailUser.profile?.institution?.name || 'None linked'}
                                </span>
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <span className="text-slate-400 block text-[11px]">Degree Program</span>
                                  <span className="font-semibold text-slate-800">
                                    {detailUser.profile?.degree || '—'}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-slate-400 block text-[11px]">Department / Major</span>
                                  <span className="font-semibold text-slate-800">
                                    {detailUser.profile?.department || '—'}
                                  </span>
                                </div>
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <span className="text-slate-400 block text-[11px]">Academic Year</span>
                                  <span className="font-semibold text-slate-800">
                                    {detailUser.profile?.academicYear || '—'}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-slate-400 block text-[11px]">Location</span>
                                  <span className="font-semibold text-slate-800">
                                    {detailUser.profile?.location || '—'}
                                  </span>
                                </div>
                              </div>
                              {detailUser.profile?.bio && (
                                <div>
                                  <span className="text-slate-400 block text-[11px]">Bio</span>
                                  <p className="text-slate-700 italic mt-0.5">{detailUser.profile.bio}</p>
                                </div>
                              )}
                              {detailUser.profile?.skills && detailUser.profile.skills.length > 0 && (
                                <div>
                                  <span className="text-slate-400 block text-[11px] mb-1">Skills</span>
                                  <div className="flex flex-wrap gap-1">
                                    {detailUser.profile.skills.map((s, idx) => (
                                      <span
                                        key={idx}
                                        className="px-2 py-0.5 bg-white border border-slate-200 text-slate-700 rounded-md text-[10px] font-semibold"
                                      >
                                        {s}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Tab 2: Roles & Permissions */}
                      {activeDetailTab === 'roles' && (
                        <div className="space-y-5 text-xs">
                          <div>
                            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                              Assigned Staff Roles
                            </h3>
                            {detailUser.roles.length === 0 ? (
                              <p className="text-slate-400 italic">No administrative roles assigned.</p>
                            ) : (
                              <div className="space-y-2">
                                {detailUser.roles.map((r) => (
                                  <div key={r.id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                                    <div className="flex items-center justify-between">
                                      <span className="font-bold text-slate-900">{r.displayName}</span>
                                      <span className="text-[10px] font-mono text-slate-400">{r.name}</span>
                                    </div>
                                    {r.description && <p className="text-slate-500 mt-1">{r.description}</p>}
                                    <div className="text-[10px] text-slate-400 mt-2">
                                      Assigned {formatAdminDate(r.assignedAt)}
                                      {r.assignedBy && ` by ${r.assignedBy.name}`}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          <div>
                            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                              Effective RBAC Permissions ({detailUser.effectivePermissions.permissions.length})
                            </h3>
                            {detailUser.effectivePermissions.isSuperAdmin ? (
                              <div className="p-3 bg-purple-50 border border-purple-200 text-purple-800 rounded-xl font-bold flex items-center gap-2">
                                <ShieldCheck className="w-4 h-4 text-purple-600" aria-hidden="true" />
                                Super-Administrator (Unrestricted access to all catalog permissions)
                              </div>
                            ) : detailUser.effectivePermissions.permissions.length === 0 ? (
                              <p className="text-slate-400 italic">No administrative permissions granted.</p>
                            ) : (
                              <div className="flex flex-wrap gap-1.5 max-h-52 overflow-y-auto p-2 bg-slate-50 rounded-xl border border-slate-100">
                                {detailUser.effectivePermissions.permissions.map((p) => (
                                  <span
                                    key={p}
                                    className="px-2 py-0.5 bg-white border border-slate-200 text-slate-700 rounded text-[11px] font-mono"
                                  >
                                    {p}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Tab 3: Activity Breakdown */}
                      {activeDetailTab === 'activity' && (
                        <div className="space-y-4 text-xs">
                          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                            Platform Contribution Counters
                          </h3>
                          <div className="grid grid-cols-2 gap-3">
                            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                              <span className="text-slate-400 block text-[11px]">Submitted Opportunities</span>
                              <span className="text-lg font-black text-slate-900">{detailUser.counts.submissions}</span>
                            </div>
                            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                              <span className="text-slate-400 block text-[11px]">Verifications Handled</span>
                              <span className="text-lg font-black text-slate-900">{detailUser.counts.verifications}</span>
                            </div>
                            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                              <span className="text-slate-400 block text-[11px]">Moderation Reviews</span>
                              <span className="text-lg font-black text-slate-900">{detailUser.counts.reviews}</span>
                            </div>
                            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                              <span className="text-slate-400 block text-[11px]">Update Suggestions</span>
                              <span className="text-lg font-black text-slate-900">{detailUser.counts.updateSuggestions}</span>
                            </div>
                            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                              <span className="text-slate-400 block text-[11px]">Reports Filed</span>
                              <span className="text-lg font-black text-slate-900">{detailUser.counts.reports}</span>
                            </div>
                            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                              <span className="text-slate-400 block text-[11px]">Saved Opportunities</span>
                              <span className="text-lg font-black text-slate-900">{detailUser.counts.savedPosts}</span>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Tab 4: Audit History */}
                      {activeDetailTab === 'audit' && (
                        <div className="space-y-4 text-xs">
                          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                            Recent Security & Account Audit History
                          </h3>
                          {detailUser.recentAuditLogs.length === 0 ? (
                            <p className="text-slate-400 italic">No recent audit records found for this account.</p>
                          ) : (
                            <div className="space-y-2.5">
                              {detailUser.recentAuditLogs.map((log) => (
                                <div key={log.id} className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                                  <div className="flex items-center justify-between">
                                    <span className="font-bold text-slate-800 font-mono text-[11px]">{log.action}</span>
                                    <span className="text-slate-400 text-[10px]">{formatAdminDate(log.createdAt)}</span>
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    Actor: {log.actorName ? `${log.actorName} (${log.actorEmail})` : 'System'}
                                  </div>
                                  {log.metadata && (
                                    <pre className="p-2 bg-white rounded border border-slate-100 text-[10px] text-slate-600 font-mono overflow-x-auto">
                                      {JSON.stringify(log.metadata, null, 2)}
                                    </pre>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Drawer Footer Actions */}
              {detailUser && (
                <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {canEditUsers && (
                      <button
                        type="button"
                        onClick={() => {
                          const matching = users.find((u) => u.id === detailUser.id);
                          if (matching) void openEditModal(matching);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100"
                      >
                        Edit Profile
                      </button>
                    )}
                    {(canAssignRoles || canEditUsers) && (
                      <button
                        type="button"
                        onClick={() => {
                          const matching = users.find((u) => u.id === detailUser.id);
                          if (matching) openRoleModal(matching);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100"
                      >
                        Roles
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {canSuspendUsers && (
                      <button
                        type="button"
                        onClick={() => {
                          const matching = users.find((u) => u.id === detailUser.id);
                          if (matching) openStatusModal(matching);
                        }}
                        disabled={currentUser?.id === detailUser.id && detailUser.status === UserStatus.ACTIVE}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold disabled:opacity-50 ${
                          detailUser.status === UserStatus.SUSPENDED
                            ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                            : 'bg-amber-600 text-white hover:bg-amber-700'
                        }`}
                      >
                        {detailUser.status === UserStatus.SUSPENDED ? 'Reactivate' : 'Suspend'}
                      </button>
                    )}
                    {canDeleteUsers && (
                      <button
                        type="button"
                        onClick={() => {
                          const matching = users.find((u) => u.id === detailUser.id);
                          if (matching) void openDeleteModal(matching);
                        }}
                        disabled={currentUser?.id === detailUser.id}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 disabled:opacity-40"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Profile Modal */}
      {editModalOpen && editTargetUser && (
        <div className="fixed inset-0 z-50 overflow-y-auto" role="dialog" aria-modal="true">
          <div className="min-h-screen px-4 text-center flex items-center justify-center">
            <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity" onClick={() => setEditModalOpen(false)} />
            <div className="inline-block w-full max-w-lg p-6 my-8 text-left bg-white rounded-2xl shadow-xl transform transition-all relative">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Edit2 className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                  Edit Profile: {editTargetUser.name}
                </h3>
                <button type="button" onClick={() => setEditModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              {editError && (
                <div className="mt-4 p-3 rounded-xl border border-rose-200 bg-rose-50 text-xs text-rose-800">
                  {editError}
                </div>
              )}

              <form onSubmit={handleEditSubmit} className="mt-4 space-y-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 text-xs"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Institution</label>
                  <select
                    value={editForm.institutionId}
                    onChange={(e) => setEditForm({ ...editForm, institutionId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 text-xs"
                  >
                    <option value="">None / Unaffiliated</option>
                    {institutions.map((inst) => (
                      <option key={inst.id} value={inst.id}>
                        {inst.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Degree Program</label>
                    <input
                      type="text"
                      value={editForm.degree}
                      onChange={(e) => setEditForm({ ...editForm, degree: e.target.value })}
                      placeholder="e.g. B.Tech Computer Science"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Department</label>
                    <input
                      type="text"
                      value={editForm.department}
                      onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
                      placeholder="e.g. School of Engineering"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Academic Year</label>
                    <input
                      type="text"
                      value={editForm.academicYear}
                      onChange={(e) => setEditForm({ ...editForm, academicYear: e.target.value })}
                      placeholder="e.g. 3rd Year"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Location</label>
                    <input
                      type="text"
                      value={editForm.location}
                      onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
                      placeholder="e.g. Mumbai, India"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Bio</label>
                  <textarea
                    rows={2}
                    value={editForm.bio}
                    onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
                    placeholder="Short biography..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 text-xs"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Skills (comma-separated)</label>
                  <input
                    type="text"
                    value={editForm.skills}
                    onChange={(e) => setEditForm({ ...editForm, skills: e.target.value })}
                    placeholder="e.g. Python, React, Data Analysis"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 text-xs"
                  />
                </div>

                <div className="pt-4 flex items-center justify-end gap-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setEditModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={editSubmitting}
                    className="px-4 py-2 rounded-xl bg-indigo-600 font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {editSubmitting ? 'Saving Changes...' : 'Save Profile'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Create Student Account Modal */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto" role="dialog" aria-modal="true">
          <div className="min-h-screen px-4 text-center flex items-center justify-center">
            <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity" onClick={() => setCreateModalOpen(false)} />
            <div className="inline-block w-full max-w-md p-6 my-8 text-left bg-white rounded-2xl shadow-xl transform transition-all relative">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                  Direct Student Account Creation
                </h3>
                <button type="button" onClick={() => setCreateModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-3 p-3 bg-indigo-50 rounded-xl border border-indigo-100 text-xs text-indigo-800">
                <span className="font-bold">Note:</span> Staff accounts with administrative privileges should be invited via the{' '}
                <Link href="/admin/staff" className="underline font-bold">
                  Staff Management
                </Link>{' '}
                portal to ensure secure token generation and verified credentials.
              </div>

              {createError && (
                <div className="mt-3 p-3 rounded-xl border border-rose-200 bg-rose-50 text-xs text-rose-800">
                  {createError}
                </div>
              )}

              <form onSubmit={handleCreateSubmit} className="mt-4 space-y-3.5 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Student Name</label>
                  <input
                    type="text"
                    required
                    value={createForm.name}
                    onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                    placeholder="e.g. Alex Johnson"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 text-xs"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Email Address</label>
                  <input
                    type="email"
                    required
                    value={createForm.email}
                    onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                    placeholder="student@institution.edu"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 text-xs"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Temporary Initial Password</label>
                  <input
                    type="password"
                    required
                    value={createForm.password}
                    onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                    placeholder="Min 8 chars, 1 uppercase, 1 digit"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 text-xs"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Institution (Optional)</label>
                  <select
                    value={createForm.institutionId}
                    onChange={(e) => setCreateForm({ ...createForm, institutionId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 text-xs"
                  >
                    <option value="">None / Unaffiliated</option>
                    {institutions.map((inst) => (
                      <option key={inst.id} value={inst.id}>
                        {inst.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pt-4 flex items-center justify-end gap-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setCreateModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={createSubmitting}
                    className="px-4 py-2 rounded-xl bg-indigo-600 font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {createSubmitting ? 'Creating...' : 'Create Account'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Suspend / Reactivate Modal */}
      {statusModalOpen && statusTargetUser && (
        <div className="fixed inset-0 z-50 overflow-y-auto" role="dialog" aria-modal="true">
          <div className="min-h-screen px-4 text-center flex items-center justify-center">
            <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity" onClick={() => setStatusModalOpen(false)} />
            <div className="inline-block w-full max-w-md p-6 my-8 text-left bg-white rounded-2xl shadow-xl transform transition-all relative">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  {statusTargetUser.status === UserStatus.ACTIVE ? (
                    <>
                      <Lock className="w-4 h-4 text-rose-600" aria-hidden="true" />
                      Suspend Account: {statusTargetUser.name}
                    </>
                  ) : (
                    <>
                      <Unlock className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                      Reactivate Account: {statusTargetUser.name}
                    </>
                  )}
                </h3>
                <button type="button" onClick={() => setStatusModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              {statusError && (
                <div className="mt-3 p-3 rounded-xl border border-rose-200 bg-rose-50 text-xs text-rose-800">
                  {statusError}
                </div>
              )}

              <form onSubmit={handleStatusSubmit} className="mt-4 space-y-4 text-xs">
                <p className="text-slate-600">
                  {statusTargetUser.status === UserStatus.ACTIVE ? (
                    <>
                      Suspending this account will immediately revoke all active authentication sessions. The user will be blocked from accessing protected APIs.
                    </>
                  ) : (
                    <>
                      Reactivating this account will restore standard login capabilities. Any roles or permissions previously held will become active again.
                    </>
                  )}
                </p>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Administrative Reason {statusTargetUser.status === UserStatus.ACTIVE ? '(Recommended)' : '(Optional)'}
                  </label>
                  <textarea
                    rows={3}
                    value={statusReason}
                    onChange={(e) => setStatusReason(e.target.value)}
                    placeholder="Enter context for this lifecycle change to be logged in security audit history..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 text-xs"
                  />
                </div>

                <div className="pt-4 flex items-center justify-end gap-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setStatusModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={statusSubmitting}
                    className={`px-4 py-2 rounded-xl font-bold text-white disabled:opacity-50 ${
                      statusTargetUser.status === UserStatus.ACTIVE
                        ? 'bg-rose-600 hover:bg-rose-700'
                        : 'bg-emerald-600 hover:bg-emerald-700'
                    }`}
                  >
                    {statusSubmitting
                      ? 'Saving...'
                      : statusTargetUser.status === UserStatus.ACTIVE
                      ? 'Confirm Suspension'
                      : 'Confirm Reactivation'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Change Role Modal */}
      {roleModalOpen && roleTargetUser && (
        <div className="fixed inset-0 z-50 overflow-y-auto" role="dialog" aria-modal="true">
          <div className="min-h-screen px-4 text-center flex items-center justify-center">
            <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity" onClick={() => setRoleModalOpen(false)} />
            <div className="inline-block w-full max-w-md p-6 my-8 text-left bg-white rounded-2xl shadow-xl transform transition-all relative">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                  Assign Role: {roleTargetUser.name}
                </h3>
                <button type="button" onClick={() => setRoleModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              {roleError && (
                <div className="mt-3 p-3 rounded-xl border border-rose-200 bg-rose-50 text-xs text-rose-800">
                  {roleError}
                </div>
              )}

              <form onSubmit={handleRoleSubmit} className="mt-4 space-y-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Select Account Role</label>
                  <select
                    value={selectedNewRole}
                    onChange={(e) => setSelectedNewRole(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 text-xs"
                  >
                    <option value={UserRole.USER}>Student (Standard platform discovery)</option>
                    <option value={UserRole.AMBASSADOR}>Ambassador (Campus leadership & opportunity review)</option>
                    <option value={UserRole.ADMIN}>Administrator (Operational staff permissions)</option>
                    {isSuperAdmin && (
                      <option value={UserRole.SUPER_ADMIN}>Super Administrator (Unrestricted access)</option>
                    )}
                  </select>
                </div>

                <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-800 text-[11px] space-y-1">
                  <div className="font-bold flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                    Security Notice
                  </div>
                  <p>
                    Changing an account role immediately synchronizes role assignments and effective permissions. Role demotions for the last active super-admin are strictly prevented by the database write lock.
                  </p>
                </div>

                <div className="pt-4 flex items-center justify-end gap-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setRoleModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={roleSubmitting}
                    className="px-4 py-2 rounded-xl bg-indigo-600 font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {roleSubmitting ? 'Updating...' : 'Apply Role'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Delete / Deactivate Modal */}
      {deleteModalOpen && deleteTargetUser && (
        <div className="fixed inset-0 z-50 overflow-y-auto" role="dialog" aria-modal="true">
          <div className="min-h-screen px-4 text-center flex items-center justify-center">
            <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity" onClick={() => setDeleteModalOpen(false)} />
            <div className="inline-block w-full max-w-lg p-6 my-8 text-left bg-white rounded-2xl shadow-xl transform transition-all relative">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Trash2 className="w-4 h-4 text-rose-600" aria-hidden="true" />
                  Account Lifecycle: {deleteTargetUser.name}
                </h3>
                <button type="button" onClick={() => setDeleteModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              {deleteError && (
                <div className="mt-3 p-3 rounded-xl border border-rose-200 bg-rose-50 text-xs text-rose-800">
                  {deleteError}
                </div>
              )}

              {depChecking ? (
                <div className="py-8 text-center space-y-2">
                  <RefreshCw className="w-5 h-5 animate-spin text-indigo-600 mx-auto" aria-hidden="true" />
                  <p className="text-xs text-slate-500 font-medium">Inspecting relational dependencies and audit logs...</p>
                </div>
              ) : (
                <form onSubmit={handleDeleteSubmit} className="mt-4 space-y-4 text-xs">
                  {/* Dependency notice */}
                  {depCheck && !depCheck.canPermanentlyDelete ? (
                    <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-800 text-xs space-y-2">
                      <div className="font-bold flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4 text-amber-600" aria-hidden="true" />
                        Dependent Records Exist ({depCheck.blockingCount})
                      </div>
                      <p className="text-[11px]">
                        Permanent deletion is blocked to preserve data integrity and historical attribution.
                      </p>
                      <div className="grid grid-cols-2 gap-2 text-[10px] bg-white p-2 rounded-lg border border-amber-100">
                        <span>Submitted Posts: {depCheck.dependencies.submissions}</span>
                        <span>Verifications: {depCheck.dependencies.verifications}</span>
                        <span>Reviews: {depCheck.dependencies.reviews}</span>
                        <span>Reports: {depCheck.dependencies.reports + depCheck.dependencies.resolvedReports}</span>
                        <span>Update Suggestions: {depCheck.dependencies.updateSuggestions}</span>
                        <span>Sent Invitations: {depCheck.dependencies.sentInvitations}</span>
                      </div>
                      <p className="font-semibold text-[11px] text-amber-900">
                        Safe Deactivation & Anonymization will be used instead.
                      </p>
                    </div>
                  ) : (
                    <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-emerald-800 text-xs space-y-1">
                      <div className="font-bold flex items-center gap-1.5">
                        <CheckCircle className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                        No Blocking Dependencies Found
                      </div>
                      <p className="text-[11px]">
                        This user account has 0 historical submissions, reports, or verifications. Permanent deletion can proceed safely.
                      </p>
                    </div>
                  )}

                  {/* Mode Selector */}
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Lifecycle Action</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setDeleteMode('deactivate')}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          deleteMode === 'deactivate'
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-900 font-bold'
                            : 'border-slate-200 bg-white text-slate-600'
                        }`}
                      >
                        <div className="font-bold">Safe Deactivation</div>
                        <div className="text-[10px] text-slate-500 mt-0.5">Anonymize bio, revoke sessions, retain history</div>
                      </button>

                      <button
                        type="button"
                        disabled={depCheck ? !depCheck.canPermanentlyDelete : false}
                        onClick={() => setDeleteMode('permanent')}
                        className={`p-3 rounded-xl border text-left transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                          deleteMode === 'permanent'
                            ? 'border-rose-600 bg-rose-50 text-rose-900 font-bold'
                            : 'border-slate-200 bg-white text-slate-600'
                        }`}
                      >
                        <div className="font-bold">Permanent Deletion</div>
                        <div className="text-[10px] text-slate-500 mt-0.5">Completely delete record from database</div>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Reason for Action (Optional)</label>
                    <input
                      type="text"
                      value={deleteReason}
                      onChange={(e) => setDeleteReason(e.target.value)}
                      placeholder="e.g. Account closure request or spam prevention"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 text-xs"
                    />
                  </div>

                  {deleteMode === 'permanent' && (
                    <div className="p-3 bg-rose-50 rounded-xl border border-rose-200 text-rose-800 space-y-2">
                      <div className="font-bold">Explicit Confirmation Required</div>
                      <p className="text-[11px]">
                        Please type <span className="font-bold text-slate-900 font-mono">{deleteTargetUser.name}</span> below to confirm permanent deletion:
                      </p>
                      <input
                        type="text"
                        value={confirmName}
                        onChange={(e) => setConfirmName(e.target.value)}
                        placeholder="Type user's full name to confirm"
                        className="w-full px-3 py-1.5 rounded-lg border border-rose-300 focus:ring-2 focus:ring-rose-500 text-xs bg-white text-slate-800"
                      />
                    </div>
                  )}

                  <div className="pt-4 flex items-center justify-end gap-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setDeleteModalOpen(false)}
                      className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={deleteSubmitting}
                      className={`px-4 py-2 rounded-xl font-bold text-white disabled:opacity-50 ${
                        deleteMode === 'permanent'
                          ? 'bg-rose-600 hover:bg-rose-700'
                          : 'bg-indigo-600 hover:bg-indigo-700'
                      }`}
                    >
                      {deleteSubmitting
                        ? 'Executing...'
                        : deleteMode === 'permanent'
                        ? 'Permanently Delete'
                        : 'Confirm Deactivation'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

AdminUsersPage.getLayout = function getLayout(page: React.ReactElement) {
  return <AdminLayout>{page}</AdminLayout>;
};
