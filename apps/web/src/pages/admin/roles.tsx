import React, { useState, useEffect, useMemo } from 'react';
import Head from 'next/head';
import {
  Shield,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Trash2,
  Edit2,
  Lock,
  Layers,
  Info,
  RefreshCw,
  X
} from 'lucide-react';
import {
  AppPermission,
  RoleDto,
  PermissionDefinition,
  CreateRoleInput,
  UpdateRoleInput,
  PERMISSION_CATALOG,
  PermissionModule
} from '@nxtopp/shared';
import { ApiClient } from '../../lib/api';
import { usePermissions } from '../../lib/permissions-context';
import { AdminPageHeader } from '../../components/admin/AdminPageHeader';
import { AdminStateMessage } from '../../components/admin/AdminStateMessage';

export default function AdminRolesPage() {
  const { hasPermission } = usePermissions();

  const canCreate = hasPermission(AppPermission.ROLES_PERMISSIONS_CREATE);
  const canEdit = hasPermission(AppPermission.ROLES_PERMISSIONS_EDIT);
  const canDelete = hasPermission(AppPermission.ROLES_PERMISSIONS_DELETE);

  const [roles, setRoles] = useState<RoleDto[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState<string>('');

  // Modal States
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [editingRole, setEditingRole] = useState<RoleDto | null>(null);
  const [roleName, setRoleName] = useState<string>('');
  const [displayName, setDisplayName] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [isActive, setIsActive] = useState<boolean>(true);
  const [selectedPermissions, setSelectedPermissions] = useState<Set<string>>(new Set());
  const [modalSubmitting, setModalSubmitting] = useState<boolean>(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Delete Confirmation State
  const [deleteConfirmRole, setDeleteConfirmRole] = useState<RoleDto | null>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const fetchRoles = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await ApiClient.getRoles();
      if (res.success && res.data) {
        setRoles(res.data);
      } else {
        setError(res.error?.message || 'Failed to fetch roles');
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to fetch roles');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRoles();
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Group catalog by module
  const groupedCatalog = useMemo(() => {
    const groups: Record<string, PermissionDefinition[]> = {};
    Object.values(PermissionModule).forEach((mod) => {
      groups[mod] = [];
    });

    PERMISSION_CATALOG.forEach((perm) => {
      if (!groups[perm.module]) {
        groups[perm.module] = [];
      }
      groups[perm.module].push(perm);
    });

    return groups;
  }, []);

  const filteredRoles = useMemo(() => {
    if (!search.trim()) return roles;
    const q = search.toLowerCase();
    return roles.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.displayName.toLowerCase().includes(q) ||
        (r.description && r.description.toLowerCase().includes(q))
    );
  }, [roles, search]);

  const stats = useMemo(() => {
    const total = roles.length;
    const system = roles.filter((r) => r.isSystem).length;
    const custom = total - system;
    return { total, system, custom };
  }, [roles]);

  const handleOpenCreate = () => {
    setEditingRole(null);
    setRoleName('');
    setDisplayName('');
    setDescription('');
    setIsActive(true);
    setSelectedPermissions(new Set());
    setModalError(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (role: RoleDto) => {
    setEditingRole(role);
    setRoleName(role.name);
    setDisplayName(role.displayName);
    setDescription(role.description || '');
    setIsActive(role.isActive);
    setSelectedPermissions(new Set(role.permissions));
    setModalError(null);
    setModalOpen(true);
  };

  const togglePermission = (permId: string) => {
    setSelectedPermissions((prev) => {
      const next = new Set(prev);
      if (next.has(permId)) {
        next.delete(permId);
      } else {
        next.add(permId);
      }
      return next;
    });
  };

  const toggleModulePermissions = (module: string) => {
    const modulePerms = groupedCatalog[module] || [];
    const allSelected = modulePerms.every((p) => selectedPermissions.has(p.id));

    setSelectedPermissions((prev) => {
      const next = new Set(prev);
      modulePerms.forEach((p) => {
        if (allSelected) {
          next.delete(p.id);
        } else {
          next.add(p.id);
        }
      });
      return next;
    });
  };

  const handleSubmitRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    if (selectedPermissions.size === 0) {
      setModalError('At least one permission must be assigned to this role.');
      return;
    }

    setModalSubmitting(true);
    try {
      if (editingRole) {
        // Update
        const payload: UpdateRoleInput = {
          displayName: displayName.trim(),
          description: description.trim() || undefined,
          isActive,
          permissions: Array.from(selectedPermissions)
        };
        const res = await ApiClient.updateRole(editingRole.id, payload);
        if (res.success && res.data) {
          showToast(`Role "${res.data.displayName}" updated successfully.`);
          setModalOpen(false);
          await fetchRoles();
        } else {
          setModalError(res.error?.message || 'Failed to update role');
        }
      } else {
        // Create
        const cleanName = roleName.trim().toUpperCase().replace(/\s+/g, '_');
        const payload: CreateRoleInput = {
          name: cleanName,
          displayName: displayName.trim(),
          description: description.trim() || undefined,
          permissions: Array.from(selectedPermissions)
        };
        const res = await ApiClient.createRole(payload);
        if (res.success && res.data) {
          showToast(`Custom role "${res.data.displayName}" created successfully.`);
          setModalOpen(false);
          await fetchRoles();
        } else {
          setModalError(res.error?.message || 'Failed to create role');
        }
      }
    } catch (err: any) {
      setModalError(err?.message || 'An unexpected error occurred');
    } finally {
      setModalSubmitting(false);
    }
  };

  const handleDeleteRole = async () => {
    if (!deleteConfirmRole) return;
    setDeleteSubmitting(true);
    try {
      const res = await ApiClient.deleteRole(deleteConfirmRole.id);
      if (res.success) {
        showToast(`Role "${deleteConfirmRole.displayName}" has been deleted.`);
        setDeleteConfirmRole(null);
        await fetchRoles();
      } else {
        showToast(res.error?.message || 'Failed to delete role');
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to delete role');
    } finally {
      setDeleteSubmitting(false);
    }
  };

  return (
    <>
      <Head>
        <title>Roles & Permissions — NxtOpp Admin</title>
      </Head>

      <div className="space-y-6">
        {/* Header */}
        <AdminPageHeader
          title="Roles & Permissions"
          description="Manage platform system roles, configure custom staff roles, and audit discrete permission grants across modules."
          actions={
            canCreate && (
              <button
                type="button"
                onClick={handleOpenCreate}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <Plus className="w-4 h-4" />
                <span>Create Role</span>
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
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Roles</p>
              <p className="text-2xl font-bold text-slate-900 mt-0.5">{stats.total}</p>
            </div>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
              <Lock className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Protected System Roles</p>
              <p className="text-2xl font-bold text-slate-900 mt-0.5">{stats.system}</p>
            </div>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Layers className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Custom Roles</p>
              <p className="text-2xl font-bold text-slate-900 mt-0.5">{stats.custom}</p>
            </div>
          </div>
        </div>

        {/* Filter bar */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by role or display name…"
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <button
            type="button"
            onClick={fetchRoles}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Content Table / Cards */}
        {loading ? (
          <AdminStateMessage
            kind="loading"
            message="Loading platform roles and discrete permissions…"
          />
        ) : error ? (
          <AdminStateMessage
            kind="error"
            message={error}
            onRetry={fetchRoles}
          />
        ) : filteredRoles.length === 0 ? (
          <AdminStateMessage
            kind="empty"
            message={
              search
                ? `No roles match your search "${search}".`
                : 'No roles configured yet. You can create custom roles to delegate access.'
            }
          />
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="py-3.5 px-4 sm:px-6">Role Name & Key</th>
                    <th className="py-3.5 px-4">Type</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4">Description</th>
                    <th className="py-3.5 px-4">Permissions</th>
                    <th className="py-3.5 px-4 sm:px-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredRoles.map((role) => (
                    <tr key={role.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-4 px-4 sm:px-6">
                        <div className="font-bold text-slate-900 text-sm">{role.displayName}</div>
                        <div className="font-mono text-[11px] text-slate-500 mt-0.5">{role.name}</div>
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        {role.isSystem ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-bold">
                            <Lock className="w-3 h-3" />
                            System Role
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
                            Custom Role
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        {role.isActive ? (
                          <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold text-xs">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-rose-600 font-semibold text-xs">
                            <XCircle className="w-3.5 h-3.5" />
                            Disabled
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-4 max-w-xs text-slate-500 text-xs">
                        {role.description || '—'}
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-bold text-xs">
                          {role.permissions.length} grants
                        </span>
                      </td>
                      <td className="py-4 px-4 sm:px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(role)}
                              title="Edit Role"
                              className="p-2 rounded-lg text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                          )}
                          {role.isSystem ? (
                            <span
                              title="System roles are immutable and cannot be deleted"
                              className="p-2 text-slate-300 cursor-not-allowed inline-block"
                            >
                              <Lock className="w-4 h-4" />
                            </span>
                          ) : (
                            canDelete && (
                              <button
                                type="button"
                                onClick={() => setDeleteConfirmRole(role)}
                                title="Delete Custom Role"
                                className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )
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

        {/* Create / Edit Role Modal */}
        {modalOpen && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white w-full max-w-2xl rounded-2xl shadow-xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
              {/* Modal Header */}
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <Shield className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      {editingRole ? `Edit Role: ${editingRole.displayName}` : 'Create New Custom Role'}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {editingRole
                        ? 'Modify display details, permissions, and active status.'
                        : 'Define a new administrative role with discrete permissions.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Form */}
              <form onSubmit={handleSubmitRole} className="flex-1 overflow-y-auto p-6 space-y-6">
                {modalError && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                    <span>{modalError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Role Identifier (Key) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      disabled={Boolean(editingRole)}
                      value={roleName}
                      onChange={(e) => setRoleName(e.target.value.toUpperCase())}
                      placeholder="e.g. EVENT_COORDINATOR"
                      required
                      className="w-full px-3.5 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60 disabled:cursor-not-allowed"
                    />
                    <p className="text-[10px] text-slate-400 mt-1">Uppercase letters, numbers, and underscores.</p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Display Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="e.g. Event Coordinator"
                      required
                      className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Description</label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Brief summary of duties and privileges associated with this role…"
                    rows={2}
                    className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                {editingRole && !editingRole.isSystem && (
                  <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <input
                      type="checkbox"
                      id="isActiveToggle"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500"
                    />
                    <label htmlFor="isActiveToggle" className="text-xs font-bold text-slate-800 cursor-pointer">
                      Role is Active
                    </label>
                    <span className="text-[11px] text-slate-500">
                      (When disabled, assigned users immediately lose these permissions.)
                    </span>
                  </div>
                )}

                {/* Module-based Permissions Matrix */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                      Assigned Permissions ({selectedPermissions.size})
                    </h4>
                    <span className="text-[11px] text-slate-500">
                      Discrete module grants (wildcards forbidden)
                    </span>
                  </div>

                  <div className="space-y-4">
                    {Object.entries(groupedCatalog).map(([mod, perms]) => {
                      if (perms.length === 0) return null;
                      const allSelected = perms.every((p) => selectedPermissions.has(p.id));
                      const someSelected = perms.some((p) => selectedPermissions.has(p.id));

                      return (
                        <div
                          key={mod}
                          className="border border-slate-200 rounded-xl p-3.5 bg-white space-y-2.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold uppercase text-slate-800 tracking-wide">
                              {mod.replace('_', ' ')}
                            </span>
                            <button
                              type="button"
                              onClick={() => toggleModulePermissions(mod)}
                              className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800"
                            >
                              {allSelected ? 'Deselect All' : 'Select All'}
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {perms.map((p) => {
                              const checked = selectedPermissions.has(p.id);
                              return (
                                <label
                                  key={p.id}
                                  className={`flex items-start gap-2.5 p-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                                    checked
                                      ? 'bg-indigo-50/60 border-indigo-200 text-slate-900'
                                      : 'bg-slate-50/50 border-slate-100 text-slate-600 hover:bg-slate-50'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => togglePermission(p.id)}
                                    className="mt-0.5 rounded text-indigo-600 focus:ring-indigo-500"
                                  />
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="font-semibold text-slate-800 text-[11px]">
                                        {p.name}
                                      </span>
                                      {p.isDangerous && (
                                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                                          Elevated
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[10px] text-slate-500 mt-0.5 line-clamp-1">
                                      {p.description}
                                    </p>
                                  </div>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Modal Footer */}
                <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={modalSubmitting}
                    className="px-5 py-2 rounded-xl text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors disabled:opacity-60 flex items-center gap-2 shadow-sm"
                  >
                    {modalSubmitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                    <span>{editingRole ? 'Save Changes' : 'Create Role'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {deleteConfirmRole && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white w-full max-w-md rounded-2xl p-6 shadow-xl border border-slate-200 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto border border-rose-100">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Delete Custom Role?</h3>
                <p className="text-xs text-slate-600 mt-2">
                  Are you sure you want to delete <span className="font-bold text-slate-800">"{deleteConfirmRole.displayName}"</span>? Users currently assigned to this role will lose its associated permissions immediately.
                </p>
              </div>
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setDeleteConfirmRole(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDeleteRole}
                  disabled={deleteSubmitting}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 transition-colors disabled:opacity-60 flex items-center gap-1.5 shadow-sm"
                >
                  {deleteSubmitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>Confirm Delete</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
