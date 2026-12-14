import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Compass,
  RefreshCw,
  Search,
  Filter,
  Plus,
  Edit2,
  Trash2,
  Eye,
  CheckCircle,
  XCircle,
  AlertCircle,
  Calendar,
  Clock,
  MapPin,
  Globe,
  Building2,
  ExternalLink,
  Shield,
  ShieldCheck,
  Archive,
  Flag,
  RotateCcw,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  Layers,
  Tag,
  AlertTriangle,
  Bookmark,
  Sparkles,
  ArrowRight
} from 'lucide-react';
import {
  AppPermission,
  UserRole,
  PostStatus,
  PostType,
  PostMode,
  OpportunitySummaryDto,
  CreateAdminPostInput,
  UpdateAdminPostInput
} from '@nxtopp/shared';
import { ApiClient, AdminPostDto } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { usePermissions } from '../../lib/permissions-context';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { AdminPageHeader } from '../../components/admin/AdminPageHeader';
import { AdminStateMessage } from '../../components/admin/AdminStateMessage';
import { formatAdminDate, PaginationMeta } from '../../components/admin/adminUtils';

const POST_TYPE_LABELS: Record<string, string> = {
  [PostType.INTERNSHIP]: 'Internship',
  [PostType.HACKATHON]: 'Hackathon',
  [PostType.SCHOLARSHIP]: 'Scholarship',
  [PostType.RESEARCH_GRANT]: 'Research Grant',
  [PostType.COMPETITION]: 'Competition',
  [PostType.FELLOWSHIP]: 'Fellowship',
  [PostType.WORKSHOP]: 'Workshop',
  [PostType.CONFERENCE]: 'Conference',
  [PostType.HIRING_CHALLENGE]: 'Hiring Challenge'
};

const MODE_LABELS: Record<string, string> = {
  [PostMode.ONLINE]: 'Online / Remote',
  [PostMode.IN_PERSON]: 'In-Person',
  [PostMode.HYBRID]: 'Hybrid'
};

const STATUS_CONFIG: Record<string, { label: string; badge: string; dot: string }> = {
  [PostStatus.APPROVED]: {
    label: 'Published',
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dot: 'bg-emerald-500'
  },
  [PostStatus.DRAFT]: {
    label: 'Draft',
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
    dot: 'bg-slate-400'
  },
  [PostStatus.PENDING_REVIEW]: {
    label: 'In Review',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    dot: 'bg-amber-500'
  },
  [PostStatus.CHANGES_REQUESTED]: {
    label: 'Changes Requested',
    badge: 'bg-orange-50 text-orange-800 border-orange-200',
    dot: 'bg-orange-500'
  },
  [PostStatus.REJECTED]: {
    label: 'Rejected',
    badge: 'bg-rose-50 text-rose-800 border-rose-200',
    dot: 'bg-rose-500'
  },
  [PostStatus.ARCHIVED]: {
    label: 'Archived',
    badge: 'bg-zinc-100 text-zinc-700 border-zinc-300',
    dot: 'bg-zinc-400'
  },
  [PostStatus.FLAGGED]: {
    label: 'Suspended / Flagged',
    badge: 'bg-purple-50 text-purple-800 border-purple-200',
    dot: 'bg-purple-500'
  },
  [PostStatus.EXPIRED]: {
    label: 'Expired',
    badge: 'bg-red-50 text-red-700 border-red-200',
    dot: 'bg-red-500'
  }
};

interface FormState {
  title: string;
  organizer: string;
  type: PostType;
  mode: PostMode;
  location: string;
  categoryId: string;
  sourceUrl: string;
  sourceType: string;
  deadline: string;
  eventDate: string;
  description: string;
  eligibility: string;
  tags: string[];
  imageUrl: string;
  isFeatured: boolean;
  status: PostStatus;
}

const INITIAL_FORM: FormState = {
  title: '',
  organizer: '',
  type: PostType.INTERNSHIP,
  mode: PostMode.ONLINE,
  location: '',
  categoryId: '',
  sourceUrl: '',
  sourceType: 'ADMIN_ENTRY',
  deadline: '',
  eventDate: '',
  description: '',
  eligibility: '',
  tags: [],
  imageUrl: '',
  isFeatured: false,
  status: PostStatus.DRAFT
};

export default function AdminOpportunitiesPage() {
  const { role } = useAuth();
  const { hasPermission, isSuperAdmin } = usePermissions();

  const canView = isSuperAdmin || hasPermission(AppPermission.OPPORTUNITIES_VIEW);
  const canCreate = isSuperAdmin || hasPermission(AppPermission.OPPORTUNITIES_CREATE);
  const canEdit = isSuperAdmin || hasPermission(AppPermission.OPPORTUNITIES_EDIT);
  const canApprove = isSuperAdmin || hasPermission(AppPermission.OPPORTUNITIES_APPROVE);
  const canReject = isSuperAdmin || hasPermission(AppPermission.OPPORTUNITIES_REJECT);
  const canSuspend = isSuperAdmin || hasPermission(AppPermission.OPPORTUNITIES_SUSPEND);
  const canDelete = isSuperAdmin || hasPermission(AppPermission.OPPORTUNITIES_DELETE);

  // Data states
  const [posts, setPosts] = useState<AdminPostDto[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [summary, setSummary] = useState<OpportunitySummaryDto | null>(null);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);

  // Loading & notification states
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyPostId, setBusyPostId] = useState<string | null>(null);

  // Filters & Pagination state
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [modeFilter, setModeFilter] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [closingSoonFilter, setClosingSoonFilter] = useState(false);
  const [sortBy, setSortBy] = useState<string>('createdAt');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  // Search debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Load summary metrics
  const loadSummary = useCallback(async () => {
    try {
      const res = await ApiClient.getAdminPostsSummary();
      if (res.success && res.data) {
        setSummary(res.data);
      }
    } catch {
      // Non-blocking for summary
    }
  }, []);

  // Load categories
  useEffect(() => {
    async function fetchCategories() {
      try {
        const res = await ApiClient.getCategories();
        if (res.success && Array.isArray(res.data)) {
          setCategories(res.data.map((c: any) => ({ id: c.id, name: c.name })));
        }
      } catch {
        // Fallback
      }
    }
    void fetchCategories();
  }, []);

  // Load posts listing
  const loadPosts = useCallback(async () => {
    if (!canView) return;
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, any> = {
        page,
        limit,
        sortBy,
        sortOrder
      };
      if (debouncedSearch) params.search = debouncedSearch;
      if (statusFilter) params.status = statusFilter;
      if (typeFilter) params.type = typeFilter;
      if (modeFilter) params.mode = modeFilter;
      if (categoryFilter) params.categoryId = categoryFilter;
      if (closingSoonFilter) params.closingSoon = true;

      const res = await ApiClient.getAdminPosts(params);
      if (res.success && Array.isArray(res.data)) {
        setPosts(res.data);
        setMeta(res.meta || { page, limit, total: res.data.length, totalPages: 1 });
      } else {
        setError(res.error?.message || 'Unable to load opportunities.');
      }
    } catch {
      setError('A network error occurred while loading opportunities.');
    } finally {
      setLoading(false);
    }
  }, [canView, page, limit, sortBy, sortOrder, debouncedSearch, statusFilter, typeFilter, modeFilter, categoryFilter, closingSoonFilter]);

  useEffect(() => {
    if (role === UserRole.ADMIN || role === UserRole.SUPER_ADMIN) {
      void loadSummary();
      void loadPosts();
    }
  }, [role, loadSummary, loadPosts]);

  // Detail Drawer state
  const [inspectingPostId, setInspectingPostId] = useState<string | null>(null);
  const [postDetail, setPostDetail] = useState<any | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailTab, setDetailTab] = useState<'inspect' | 'preview'>('inspect');

  const openDetailDrawer = async (postId: string) => {
    setInspectingPostId(postId);
    setLoadingDetail(true);
    setDetailTab('inspect');
    try {
      const res = await ApiClient.getAdminPostById(postId);
      if (res.success && res.data) {
        setPostDetail(res.data);
      } else {
        setNotice(res.error?.message || 'Failed to load opportunity details.');
      }
    } catch {
      setNotice('Network error loading opportunity details.');
    } finally {
      setLoadingDetail(false);
    }
  };

  const closeDetailDrawer = () => {
    setInspectingPostId(null);
    setPostDetail(null);
  };

  // Form Modal / Drawer state (Create & Edit)
  const [formOpen, setFormOpen] = useState(false);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [formState, setFormState] = useState<FormState>(INITIAL_FORM);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [tagInput, setTagInput] = useState('');
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState<any | null>(null);
  const [formIsDirty, setFormIsDirty] = useState(false);

  const openCreateForm = () => {
    setEditingPostId(null);
    setFormState(INITIAL_FORM);
    setFormErrors({});
    setDuplicateWarning(null);
    setFormIsDirty(false);
    setFormOpen(true);
  };

  const openEditForm = async (post: AdminPostDto | any) => {
    setEditingPostId(post.id);
    setFormErrors({});
    setDuplicateWarning(null);
    setFormIsDirty(false);
    setFormState({
      title: post.title || '',
      organizer: post.organizer || '',
      type: post.type || PostType.INTERNSHIP,
      mode: post.mode || PostMode.ONLINE,
      location: post.location || '',
      categoryId: post.categoryId || '',
      sourceUrl: post.sourceUrl || '',
      sourceType: post.sourceType || 'ADMIN_ENTRY',
      deadline: post.deadline ? post.deadline.slice(0, 16) : '',
      eventDate: post.eventDate ? post.eventDate.slice(0, 16) : '',
      description: post.description || '',
      eligibility: post.eligibility || '',
      tags: Array.isArray(post.tags) ? post.tags : [],
      imageUrl: post.imageUrl || '',
      isFeatured: Boolean(post.isFeatured),
      status: post.status || PostStatus.DRAFT
    });
    setFormOpen(true);
  };

  const closeForm = () => {
    if (formIsDirty) {
      if (!window.confirm('You have unsaved changes. Are you sure you want to discard them?')) {
        return;
      }
    }
    setFormOpen(false);
    setEditingPostId(null);
    setFormIsDirty(false);
  };

  const handleAddTag = () => {
    const trimmed = tagInput.trim();
    if (!trimmed) return;
    if (!formState.tags.includes(trimmed)) {
      setFormState((prev) => ({ ...prev, tags: [...prev.tags, trimmed] }));
      setFormIsDirty(true);
    }
    setTagInput('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setFormState((prev) => ({
      ...prev,
      tags: prev.tags.filter((t) => t !== tagToRemove)
    }));
    setFormIsDirty(true);
  };

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    if (!formState.title.trim() || formState.title.trim().length < 5) {
      errors.title = 'Title must be at least 5 characters.';
    }
    if (!formState.organizer.trim() || formState.organizer.trim().length < 2) {
      errors.organizer = 'Organizer name is required (min 2 characters).';
    }
    if (!formState.description.trim() || formState.description.trim().length < 20) {
      errors.description = 'Description must be at least 20 characters.';
    }
    if (!formState.sourceUrl.trim()) {
      errors.sourceUrl = 'Valid application / source URL is required.';
    } else {
      try {
        new URL(formState.sourceUrl);
      } catch {
        errors.sourceUrl = 'Must be a valid URL starting with http:// or https://';
      }
    }
    if (formState.imageUrl && formState.imageUrl.trim()) {
      try {
        new URL(formState.imageUrl);
      } catch {
        errors.imageUrl = 'Image URL must be a valid http:// or https:// URL';
      }
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmitForm = async (targetStatus?: PostStatus) => {
    if (!validateForm()) return;
    setFormSubmitting(true);
    setDuplicateWarning(null);

    const payload: CreateAdminPostInput = {
      title: formState.title.trim(),
      organizer: formState.organizer.trim(),
      type: formState.type,
      mode: formState.mode,
      location: formState.location.trim() || null,
      categoryId: formState.categoryId || null,
      sourceUrl: formState.sourceUrl.trim(),
      sourceType: formState.sourceType.trim() || 'ADMIN_ENTRY',
      deadline: formState.deadline ? new Date(formState.deadline).toISOString() : null,
      eventDate: formState.eventDate ? new Date(formState.eventDate).toISOString() : null,
      description: formState.description.trim(),
      eligibility: formState.eligibility.trim() || null,
      tags: formState.tags,
      imageUrl: formState.imageUrl.trim() || null,
      isFeatured: formState.isFeatured,
      status: targetStatus || formState.status
    };

    try {
      if (editingPostId) {
        // Edit existing opportunity
        const res = await ApiClient.updateAdminPost(editingPostId, payload);
        if (res.success) {
          setNotice(`Opportunity "${payload.title}" updated successfully.`);
          setFormIsDirty(false);
          setFormOpen(false);
          await loadSummary();
          await loadPosts();
          if (inspectingPostId === editingPostId) {
            void openDetailDrawer(editingPostId);
          }
        } else {
          setNotice(res.error?.message || 'Failed to update opportunity.');
        }
      } else {
        // Create new opportunity
        const res = await ApiClient.createAdminPost(payload);
        if (res.success) {
          setNotice(`Opportunity "${payload.title}" created successfully as ${payload.status}.`);
          if (res.duplicateWarning?.hasDuplicateWarning) {
            setDuplicateWarning(res.duplicateWarning);
          }
          setFormIsDirty(false);
          setFormOpen(false);
          await loadSummary();
          await loadPosts();
        } else {
          setNotice(res.error?.message || 'Failed to create opportunity.');
        }
      }
    } catch {
      setNotice('Network error occurred while saving the opportunity.');
    } finally {
      setFormSubmitting(false);
    }
  };

  // Consequential Action Confirmation Dialog state
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean;
    post: AdminPostDto | any | null;
    action: 'APPROVE' | 'REJECT' | 'ARCHIVE' | 'FLAG' | 'RESTORE' | 'DELETE';
    reason: string;
  }>({
    open: false,
    post: null,
    action: 'APPROVE',
    reason: ''
  });

  const handleOpenActionConfirm = (
    post: AdminPostDto | any,
    action: 'APPROVE' | 'REJECT' | 'ARCHIVE' | 'FLAG' | 'RESTORE' | 'DELETE'
  ) => {
    setConfirmDialog({
      open: true,
      post,
      action,
      reason: ''
    });
  };

  const handleExecuteActionConfirm = async () => {
    const { post, action, reason } = confirmDialog;
    if (!post) return;
    setBusyPostId(post.id);
    setConfirmDialog((prev) => ({ ...prev, open: false }));

    try {
      if (action === 'DELETE') {
        const res = await ApiClient.deleteAdminPost(post.id);
        if (res.success) {
          setNotice(`Opportunity "${post.title}" permanently deleted.`);
          if (inspectingPostId === post.id) closeDetailDrawer();
          await loadSummary();
          await loadPosts();
        } else {
          setNotice(res.error?.message || 'Failed to delete opportunity.');
        }
      } else {
        let newStatus: PostStatus;
        if (action === 'APPROVE') newStatus = PostStatus.APPROVED;
        else if (action === 'REJECT') newStatus = PostStatus.REJECTED;
        else if (action === 'ARCHIVE') newStatus = PostStatus.ARCHIVED;
        else if (action === 'FLAG') newStatus = PostStatus.FLAGGED;
        else newStatus = PostStatus.APPROVED;

        const res = await ApiClient.overrideAdminPostStatus(post.id, {
          status: newStatus,
          reason: reason || `Administrative status change to ${newStatus}`
        });
        if (res.success) {
          setNotice(`Opportunity status updated to ${newStatus}.`);
          if (inspectingPostId === post.id) {
            void openDetailDrawer(post.id);
          }
          await loadSummary();
          await loadPosts();
        } else {
          setNotice(res.error?.message || 'Status transition failed.');
        }
      }
    } catch {
      setNotice('Network error occurred during moderation action.');
    } finally {
      setBusyPostId(null);
    }
  };

  const resetAllFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setStatusFilter('');
    setTypeFilter('');
    setModeFilter('');
    setCategoryFilter('');
    setClosingSoonFilter(false);
    setSortBy('createdAt');
    setSortOrder('desc');
    setPage(1);
  };

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (debouncedSearch) count++;
    if (statusFilter) count++;
    if (typeFilter) count++;
    if (modeFilter) count++;
    if (categoryFilter) count++;
    if (closingSoonFilter) count++;
    return count;
  }, [debouncedSearch, statusFilter, typeFilter, modeFilter, categoryFilter, closingSoonFilter]);

  // Unread / Restricted Guard
  if (!canView) {
    return (
      <div className="p-8 text-center bg-white rounded-2xl border border-slate-200">
        <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto mb-3" />
        <h2 className="text-base font-bold text-slate-800">Access Restricted</h2>
        <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
          You do not have permission to view opportunities. Please contact your Super Administrator.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <AdminPageHeader
        title={`Opportunities Management (${summary?.total ?? meta.total ?? posts.length})`}
        description="Author, curate, verify, and moderate live discoveries, scholarships, internships, and student challenges."
        badge={
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700 border border-indigo-200">
            <Compass className="w-3.5 h-3.5" aria-hidden="true" /> Discovery Hub
          </span>
        }
        actions={
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                void loadSummary();
                void loadPosts();
              }}
              disabled={loading}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              Refresh
            </button>
            {canCreate && (
              <button
                type="button"
                onClick={openCreateForm}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-xs font-bold text-white transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Post Opportunity
              </button>
            )}
          </div>
        }
      />

      {/* Global Alerts & Notices */}
      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-800">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={() => void loadPosts()} className="font-bold underline hover:no-underline">
            Retry
          </button>
        </div>
      )}

      {notice && (
        <div role="status" className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-800 font-medium">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" aria-hidden="true" />
            <span>{notice}</span>
          </div>
          <button type="button" onClick={() => setNotice(null)} className="text-emerald-700 hover:text-emerald-900">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Summary Metrics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
        {[
          { label: 'Total', count: summary?.total ?? meta.total ?? 0, filter: '', color: 'text-slate-900', bg: 'bg-white' },
          { label: 'Published', count: summary?.published ?? 0, filter: PostStatus.APPROVED, color: 'text-emerald-700', bg: 'bg-emerald-50/50 hover:bg-emerald-50' },
          { label: 'In Review', count: summary?.pendingReview ?? 0, filter: PostStatus.PENDING_REVIEW, color: 'text-amber-700', bg: 'bg-amber-50/50 hover:bg-amber-50' },
          { label: 'Drafts', count: summary?.draft ?? 0, filter: PostStatus.DRAFT, color: 'text-slate-700', bg: 'bg-slate-50 hover:bg-slate-100' },
          { label: 'Changes Req.', count: summary?.changesRequested ?? 0, filter: PostStatus.CHANGES_REQUESTED, color: 'text-orange-700', bg: 'bg-orange-50/50 hover:bg-orange-50' },
          { label: 'Rejected', count: summary?.rejected ?? 0, filter: PostStatus.REJECTED, color: 'text-rose-700', bg: 'bg-rose-50/50 hover:bg-rose-50' },
          { label: 'Suspended', count: (summary?.flagged ?? 0) + (summary?.archived ?? 0), filter: PostStatus.FLAGGED, color: 'text-purple-700', bg: 'bg-purple-50/50 hover:bg-purple-50' },
          { label: 'Expired', count: summary?.expired ?? 0, filter: PostStatus.EXPIRED, color: 'text-red-700', bg: 'bg-red-50/50 hover:bg-red-50' }
        ].map((item, idx) => {
          const isSelected = statusFilter === item.filter && item.filter !== '';
          return (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setStatusFilter(item.filter);
                setPage(1);
              }}
              className={`p-3 rounded-xl border text-left transition-all ${
                isSelected
                  ? 'border-indigo-500 ring-2 ring-indigo-500/20 bg-indigo-50/30'
                  : 'border-slate-200 ' + item.bg
              }`}
            >
              <div className="text-[11px] font-medium text-slate-500 truncate">{item.label}</div>
              <div className={`text-lg font-extrabold mt-0.5 ${item.color}`}>{item.count}</div>
            </button>
          );
        })}
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Search */}
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search by title, organizer, tags…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Status Filter */}
          <div className="md:col-span-2">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">All Statuses</option>
              <option value={PostStatus.APPROVED}>Published (Approved)</option>
              <option value={PostStatus.DRAFT}>Draft</option>
              <option value={PostStatus.PENDING_REVIEW}>In Review</option>
              <option value={PostStatus.CHANGES_REQUESTED}>Changes Requested</option>
              <option value={PostStatus.REJECTED}>Rejected</option>
              <option value={PostStatus.FLAGGED}>Suspended / Flagged</option>
              <option value={PostStatus.ARCHIVED}>Archived</option>
              <option value={PostStatus.EXPIRED}>Expired</option>
            </select>
          </div>

          {/* Type Filter */}
          <div className="md:col-span-2">
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">All Types</option>
              {Object.entries(POST_TYPE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>

          {/* Mode Filter */}
          <div className="md:col-span-2">
            <select
              value={modeFilter}
              onChange={(e) => {
                setModeFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">All Modes</option>
              <option value={PostMode.ONLINE}>Online / Remote</option>
              <option value={PostMode.IN_PERSON}>In-Person</option>
              <option value={PostMode.HYBRID}>Hybrid</option>
            </select>
          </div>

          {/* Sort By & Direction */}
          <div className="md:col-span-2 flex items-center gap-1.5">
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="createdAt">Created Date</option>
              <option value="updatedAt">Last Updated</option>
              <option value="deadline">Deadline</option>
              <option value="title">Title (A-Z)</option>
              <option value="status">Status</option>
              <option value="publishedAt">Publish Date</option>
            </select>
            <button
              type="button"
              onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
              title={`Sort ${sortOrder === 'asc' ? 'Ascending' : 'Descending'}`}
              className="px-2.5 py-2 border border-slate-200 bg-slate-50 hover:bg-slate-100 rounded-xl text-xs font-bold text-slate-700 transition-colors"
            >
              {sortOrder === 'asc' ? '↑' : '↓'}
            </button>
          </div>
        </div>

        {/* Active Filters Row */}
        {activeFiltersCount > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-400">Active filters:</span>
              {debouncedSearch && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px]">
                  Search: "{debouncedSearch}"
                  <button type="button" onClick={() => setSearch('')}><X className="w-3 h-3" /></button>
                </span>
              )}
              {statusFilter && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px]">
                  Status: {STATUS_CONFIG[statusFilter]?.label || statusFilter}
                  <button type="button" onClick={() => setStatusFilter('')}><X className="w-3 h-3" /></button>
                </span>
              )}
              {typeFilter && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px]">
                  Type: {POST_TYPE_LABELS[typeFilter] || typeFilter}
                  <button type="button" onClick={() => setTypeFilter('')}><X className="w-3 h-3" /></button>
                </span>
              )}
              {modeFilter && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px]">
                  Mode: {MODE_LABELS[modeFilter] || modeFilter}
                  <button type="button" onClick={() => setModeFilter('')}><X className="w-3 h-3" /></button>
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:text-rose-700 transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Filters
            </button>
          </div>
        )}
      </div>

      {/* Main Opportunities Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {loading && !posts.length ? (
          <div className="p-8">
            <AdminStateMessage kind="loading" message="Loading opportunities catalog…" />
          </div>
        ) : !posts.length && !error ? (
          <div className="p-8 text-center">
            <Compass className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <h3 className="text-sm font-bold text-slate-700">No opportunities match criteria</h3>
            <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
              Try adjusting your search terms or active filters to inspect other opportunities.
            </p>
            {activeFiltersCount > 0 && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-3 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Clear all filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50">
                <tr>
                  <th scope="col" className="px-5 py-3.5 text-left font-bold text-slate-500 uppercase tracking-wider">
                    Opportunity
                  </th>
                  <th scope="col" className="px-4 py-3.5 text-left font-bold text-slate-500 uppercase tracking-wider">
                    Type & Category
                  </th>
                  <th scope="col" className="px-4 py-3.5 text-left font-bold text-slate-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3.5 text-left font-bold text-slate-500 uppercase tracking-wider">
                    Mode & Location
                  </th>
                  <th scope="col" className="px-4 py-3.5 text-left font-bold text-slate-500 uppercase tracking-wider">
                    Deadline
                  </th>
                  <th scope="col" className="px-4 py-3.5 text-left font-bold text-slate-500 uppercase tracking-wider">
                    Engagement
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-right font-bold text-slate-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {posts.map((p) => {
                  const isBusy = busyPostId === p.id;
                  const cfg = STATUS_CONFIG[p.status] || {
                    label: p.status,
                    badge: 'bg-slate-100 text-slate-700 border-slate-200',
                    dot: 'bg-slate-400'
                  };

                  const isApproved = p.status === PostStatus.APPROVED;
                  const isRejected = p.status === PostStatus.REJECTED;
                  const isFlagged = p.status === PostStatus.FLAGGED;
                  const isArchived = p.status === PostStatus.ARCHIVED;

                  return (
                    <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                      {/* Title & Organizer */}
                      <td className="px-5 py-3.5">
                        <div className="font-bold text-slate-900 line-clamp-1 max-w-xs sm:max-w-sm">
                          {p.title}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-slate-400 text-[11px]">
                          <span>by <strong className="text-slate-600">{p.organizer}</strong></span>
                          {p.sourceUrl && (
                            <a
                              href={p.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-indigo-600 hover:text-indigo-800"
                              title="Open original application link"
                            >
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </td>

                      {/* Type & Category */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="font-medium text-slate-700">
                          {POST_TYPE_LABELS[p.type] || p.type}
                        </div>
                        {p.category && (
                          <div className="text-[11px] text-slate-400 truncate max-w-[120px]">
                            {p.category.name}
                          </div>
                        )}
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${cfg.badge}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
                          {cfg.label}
                        </span>
                      </td>

                      {/* Mode & Location */}
                      <td className="px-4 py-3.5 whitespace-nowrap text-slate-600">
                        <div className="flex items-center gap-1 font-medium">
                          {p.mode === PostMode.ONLINE ? (
                            <Globe className="w-3 h-3 text-teal-600" />
                          ) : (
                            <MapPin className="w-3 h-3 text-slate-400" />
                          )}
                          <span>{MODE_LABELS[p.mode] || p.mode}</span>
                        </div>
                        {p.location && (
                          <div className="text-[11px] text-slate-400 truncate max-w-[130px]">
                            {p.location}
                          </div>
                        )}
                      </td>

                      {/* Deadline */}
                      <td className="px-4 py-3.5 whitespace-nowrap text-slate-500">
                        {p.deadline ? (
                          <div className="flex items-center gap-1">
                            <Clock className="w-3 h-3 text-slate-400" />
                            <span>{formatAdminDate(p.deadline)}</span>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">Rolling / Open</span>
                        )}
                      </td>

                      {/* Engagement Counts */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2 text-slate-400 text-[11px]">
                          <span title={`${p._count?.savedBy || 0} students saved this`}>
                            🔖 {p._count?.savedBy || 0}
                          </span>
                          {(p._count?.reports || 0) > 0 && (
                            <span
                              title={`${p._count?.reports} user reports filed`}
                              className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 font-bold border border-rose-200 text-[10px]"
                            >
                              ⚠️ {p._count?.reports}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          {/* Inspect / Preview Button */}
                          <button
                            type="button"
                            onClick={() => void openDetailDrawer(p.id)}
                            title="Inspect details & preview"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {/* Edit Button */}
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => void openEditForm(p)}
                              title="Edit Opportunity"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                          )}

                          {/* Quick Lifecycle Controls */}
                          {canApprove && !isApproved && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleOpenActionConfirm(p, 'APPROVE')}
                              title="Publish / Approve"
                              className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 transition-colors disabled:opacity-50"
                            >
                              <CheckCircle className="w-4 h-4" />
                            </button>
                          )}

                          {canReject && !isRejected && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleOpenActionConfirm(p, 'REJECT')}
                              title="Reject Opportunity"
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors disabled:opacity-50"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          )}

                          {canSuspend && !isFlagged && !isArchived && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleOpenActionConfirm(p, 'FLAG')}
                              title="Suspend / Flag"
                              className="p-1.5 rounded-lg text-purple-600 hover:bg-purple-50 transition-colors disabled:opacity-50"
                            >
                              <Flag className="w-4 h-4" />
                            </button>
                          )}

                          {canDelete && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleOpenActionConfirm(p, 'DELETE')}
                              title="Delete Opportunity"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors disabled:opacity-50"
                            >
                              <Trash2 className="w-4 h-4" />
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

        {/* Pagination Bar */}
        {meta.total ? (
          <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <span>
                Showing <strong>{(page - 1) * limit + 1}</strong> to{' '}
                <strong>{Math.min(page * limit, meta.total)}</strong> of <strong>{meta.total}</strong> records
              </span>
              <span className="text-slate-300">|</span>
              <span>Per page:</span>
              <select
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setPage(1);
                }}
                className="bg-white border border-slate-200 rounded px-1.5 py-0.5 text-xs focus:outline-none"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span>
                Page <strong>{page}</strong> of <strong>{meta.totalPages || 1}</strong>
              </span>
              <button
                type="button"
                disabled={page >= (meta.totalPages || 1) || loading}
                onClick={() => setPage((p) => p + 1)}
                className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* DETAIL & PREVIEW SLIDE-OVER DRAWER */}
      {inspectingPostId && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-sm transition-opacity">
          <div className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col border-l border-slate-200 animate-in slide-in-from-right duration-200">
            {/* Drawer Header */}
            <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <Compass className="w-5 h-5 text-indigo-600" />
                <h3 className="font-bold text-sm text-slate-800 truncate max-w-md">
                  {postDetail?.title || 'Opportunity Detail'}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeDetailDrawer}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* View Mode Tabs: Inspect vs. Student Preview */}
            <div className="flex border-b border-slate-200 bg-white px-5 pt-2">
              <button
                type="button"
                onClick={() => setDetailTab('inspect')}
                className={`pb-2.5 px-3 text-xs font-bold border-b-2 transition-colors ${
                  detailTab === 'inspect'
                    ? 'border-indigo-600 text-indigo-600'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                Admin Inspection
              </button>
              <button
                type="button"
                onClick={() => setDetailTab('preview')}
                className={`pb-2.5 px-3 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
                  detailTab === 'preview'
                    ? 'border-indigo-600 text-indigo-600'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                Student Feed Preview
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {loadingDetail ? (
                <AdminStateMessage kind="loading" message="Loading full record details…" />
              ) : !postDetail ? (
                <AdminStateMessage kind="empty" message="Unable to load opportunity record." />
              ) : detailTab === 'preview' ? (
                /* STUDENT DISCOVERY PREVIEW */
                <div className="space-y-4">
                  <div className="p-3 bg-indigo-50/70 border border-indigo-200 rounded-xl text-xs text-indigo-900 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                    <span>This shows how students will see this opportunity in discovery feeds.</span>
                  </div>

                  <div className="max-w-md mx-auto bg-white rounded-2xl border border-slate-200 shadow-md p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700">
                        {POST_TYPE_LABELS[postDetail.type] || postDetail.type}
                      </span>
                      {postDetail.verification?.status === 'APPROVED' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
                          <ShieldCheck className="w-3 h-3" /> Campus Verified
                        </span>
                      )}
                    </div>

                    <h4 className="font-bold text-slate-900 text-base leading-snug">{postDetail.title}</h4>
                    <p className="text-xs text-slate-500 font-medium">Offered by {postDetail.organizer}</p>

                    <div className="flex flex-wrap gap-2 text-xs text-slate-600 pt-1">
                      <div className="flex items-center gap-1 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-100">
                        {postDetail.mode === PostMode.ONLINE ? <Globe className="w-3.5 h-3.5 text-teal-600" /> : <MapPin className="w-3.5 h-3.5 text-slate-400" />}
                        <span>{MODE_LABELS[postDetail.mode] || postDetail.mode}</span>
                      </div>
                      {postDetail.deadline && (
                        <div className="flex items-center gap-1 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-100">
                          <Clock className="w-3.5 h-3.5 text-amber-600" />
                          <span>Deadline: {formatAdminDate(postDetail.deadline)}</span>
                        </div>
                      )}
                    </div>

                    <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed pt-1">
                      {postDetail.description}
                    </p>

                    {postDetail.tags?.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {postDetail.tags.map((t: string, idx: number) => (
                          <span key={idx} className="px-2 py-0.5 bg-slate-100 text-slate-600 text-[10px] font-medium rounded">
                            #{t}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                      <button
                        type="button"
                        disabled
                        className="flex items-center gap-1 text-slate-400 text-xs font-semibold cursor-not-allowed"
                      >
                        <Bookmark className="w-4 h-4" /> Save
                      </button>
                      {postDetail.sourceUrl && (
                        <a
                          href={postDetail.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700"
                        >
                          Apply Externally <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                /* ADMIN INSPECTION VIEW */
                <div className="space-y-6 text-xs">
                  {/* Status & ID Header */}
                  <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                    <div>
                      <span className="text-[11px] text-slate-400">Opportunity ID:</span>
                      <div className="font-mono text-slate-700 text-[11px]">{postDetail.id}</div>
                    </div>
                    <div>
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${STATUS_CONFIG[postDetail.status]?.badge}`}>
                        <span className={`w-2 h-2 rounded-full ${STATUS_CONFIG[postDetail.status]?.dot}`} />
                        {STATUS_CONFIG[postDetail.status]?.label || postDetail.status}
                      </span>
                    </div>
                  </div>

                  {/* Core Attributes */}
                  <div className="grid grid-cols-2 gap-4 p-4 border border-slate-200 rounded-xl">
                    <div>
                      <span className="text-slate-400">Organizer:</span>
                      <div className="font-bold text-slate-800">{postDetail.organizer}</div>
                    </div>
                    <div>
                      <span className="text-slate-400">Type:</span>
                      <div className="font-bold text-slate-800">{POST_TYPE_LABELS[postDetail.type] || postDetail.type}</div>
                    </div>
                    <div>
                      <span className="text-slate-400">Mode:</span>
                      <div className="font-bold text-slate-800">{MODE_LABELS[postDetail.mode] || postDetail.mode}</div>
                    </div>
                    <div>
                      <span className="text-slate-400">Location:</span>
                      <div className="font-bold text-slate-800">{postDetail.location || 'Not specified'}</div>
                    </div>
                    <div>
                      <span className="text-slate-400">Application Deadline:</span>
                      <div className="font-bold text-slate-800">{postDetail.deadline ? formatAdminDate(postDetail.deadline) : 'Rolling / None'}</div>
                    </div>
                    <div>
                      <span className="text-slate-400">Event Date:</span>
                      <div className="font-bold text-slate-800">{postDetail.eventDate ? formatAdminDate(postDetail.eventDate) : 'None'}</div>
                    </div>
                    <div>
                      <span className="text-slate-400">Source Type:</span>
                      <div className="font-bold text-slate-800">{postDetail.sourceType || 'ADMIN_ENTRY'}</div>
                    </div>
                    <div>
                      <span className="text-slate-400">Submitted By:</span>
                      <div className="font-bold text-slate-800">
                        {postDetail.submittedBy?.name || 'Admin'} ({postDetail.submittedBy?.email || 'System'})
                      </div>
                    </div>
                  </div>

                  {/* Application Link */}
                  {postDetail.sourceUrl && (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                      <span className="text-slate-400 text-[11px]">External Link:</span>
                      <div className="mt-0.5">
                        <a
                          href={postDetail.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-indigo-600 hover:text-indigo-800 font-mono text-[11px] break-all inline-flex items-center gap-1"
                        >
                          {postDetail.sourceUrl} <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  )}

                  {/* Description */}
                  <div>
                    <h4 className="font-bold text-slate-800 mb-1.5">Description</h4>
                    <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 whitespace-pre-wrap leading-relaxed">
                      {postDetail.description}
                    </div>
                  </div>

                  {/* Eligibility */}
                  {postDetail.eligibility && (
                    <div>
                      <h4 className="font-bold text-slate-800 mb-1.5">Eligibility Criteria</h4>
                      <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 whitespace-pre-wrap leading-relaxed">
                        {postDetail.eligibility}
                      </div>
                    </div>
                  )}

                  {/* Tags */}
                  {postDetail.tags?.length > 0 && (
                    <div>
                      <h4 className="font-bold text-slate-800 mb-1.5">Categorization Tags</h4>
                      <div className="flex flex-wrap gap-1.5">
                        {postDetail.tags.map((t: string, idx: number) => (
                          <span key={idx} className="px-2.5 py-1 bg-slate-100 text-slate-700 rounded-lg text-xs font-medium border border-slate-200">
                            #{t}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Verification Record */}
                  {postDetail.verification && (
                    <div className="p-4 bg-teal-50/50 border border-teal-200 rounded-xl space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-teal-900 flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4 text-teal-600" />
                          Ambassador Verification
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 font-bold text-[10px]">
                          {postDetail.verification.status}
                        </span>
                      </div>
                      <div className="text-slate-600">
                        Verified by <strong>{postDetail.verification.ambassador?.name}</strong> on {formatAdminDate(postDetail.verification.verifiedAt)}
                      </div>
                      {postDetail.verification.notes && (
                        <p className="text-slate-600 italic">"{postDetail.verification.notes}"</p>
                      )}
                    </div>
                  )}

                  {/* Submission Reviews & History */}
                  {postDetail.reviews?.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="font-bold text-slate-800">Review & Moderation Notes</h4>
                      <div className="space-y-2">
                        {postDetail.reviews.map((r: any) => (
                          <div key={r.id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1">
                            <div className="flex items-center justify-between font-semibold text-slate-700">
                              <span>{r.reviewer?.name || 'Administrator'} ({r.action})</span>
                              <span className="text-slate-400 font-normal">{formatAdminDate(r.createdAt)}</span>
                            </div>
                            {r.comments && <p className="text-slate-600">{r.comments}</p>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Audit Trail */}
                  {postDetail.auditTrail?.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-slate-200">
                      <h4 className="font-bold text-slate-800">Audit Trail History</h4>
                      <div className="space-y-1.5">
                        {postDetail.auditTrail.map((log: any) => (
                          <div key={log.id} className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-[11px] flex items-center justify-between">
                            <div>
                              <strong className="text-slate-800">{log.action}</strong> by{' '}
                              <span className="text-slate-600">{log.actor?.name || 'System'}</span>
                            </div>
                            <span className="text-slate-400">{formatAdminDate(log.createdAt)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Drawer Footer Actions */}
            <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
              <div>
                {canDelete && postDetail && (
                  <button
                    type="button"
                    onClick={() => handleOpenActionConfirm(postDetail, 'DELETE')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 text-xs font-bold border border-rose-200"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete Record
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                {canEdit && postDetail && (
                  <button
                    type="button"
                    onClick={() => void openEditForm(postDetail)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold shadow-sm"
                  >
                    <Edit2 className="w-3.5 h-3.5" /> Edit Record
                  </button>
                )}
                {canApprove && postDetail && postDetail.status !== PostStatus.APPROVED && (
                  <button
                    type="button"
                    onClick={() => handleOpenActionConfirm(postDetail, 'APPROVE')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-bold shadow-sm"
                  >
                    <CheckCircle className="w-3.5 h-3.5" /> Publish Now
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CREATE & EDIT FORM DRAWER */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-sm">
          <div className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col border-l border-slate-200 animate-in slide-in-from-right duration-200">
            {/* Form Header */}
            <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <Compass className="w-5 h-5 text-indigo-600" />
                <h3 className="font-bold text-sm text-slate-800">
                  {editingPostId ? 'Edit Opportunity' : 'Create New Opportunity'}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeForm}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
              {/* Duplicate Warning Alert */}
              {duplicateWarning && (
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-2">
                  <div className="flex items-center gap-2 text-amber-900 font-bold">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    <span>Potential Duplicate Submissions Detected</span>
                  </div>
                  <p className="text-amber-800 text-[11px]">
                    Similar opportunities exist in the database with high similarity:
                  </p>
                  <ul className="list-disc pl-5 text-[11px] text-amber-900 space-y-1">
                    {duplicateWarning.candidates?.map((c: any) => (
                      <li key={c.id}>
                        <strong>{c.title}</strong> by {c.organizer} ({Math.round(c.similarityScore * 100)}% match)
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* SECTION: Basic Details */}
              <div className="space-y-3">
                <h4 className="font-bold text-slate-900 border-b border-slate-100 pb-1.5 uppercase tracking-wider text-[11px]">
                  1. Opportunity Title & Organizer
                </h4>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Opportunity Title <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Google Summer of Code 2026 / NASA Space Apps Challenge"
                    value={formState.title}
                    onChange={(e) => {
                      setFormState({ ...formState, title: e.target.value });
                      setFormIsDirty(true);
                    }}
                    className={`w-full px-3 py-2 bg-slate-50 border rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white ${
                      formErrors.title ? 'border-rose-400' : 'border-slate-200'
                    }`}
                  />
                  {formErrors.title && <span className="text-rose-600 text-[11px] mt-0.5 block">{formErrors.title}</span>}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Organizer / Organization <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Google, CERN, Stanford"
                      value={formState.organizer}
                      onChange={(e) => {
                        setFormState({ ...formState, organizer: e.target.value });
                        setFormIsDirty(true);
                      }}
                      className={`w-full px-3 py-2 bg-slate-50 border rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white ${
                        formErrors.organizer ? 'border-rose-400' : 'border-slate-200'
                      }`}
                    />
                    {formErrors.organizer && <span className="text-rose-600 text-[11px] mt-0.5 block">{formErrors.organizer}</span>}
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Opportunity Type <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={formState.type}
                      onChange={(e) => {
                        setFormState({ ...formState, type: e.target.value as PostType });
                        setFormIsDirty(true);
                      }}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {Object.entries(POST_TYPE_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>{v}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* SECTION: Classification & Mode */}
              <div className="space-y-3 pt-2">
                <h4 className="font-bold text-slate-900 border-b border-slate-100 pb-1.5 uppercase tracking-wider text-[11px]">
                  2. Classification, Mode & Location
                </h4>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Work / Event Mode</label>
                    <select
                      value={formState.mode}
                      onChange={(e) => {
                        setFormState({ ...formState, mode: e.target.value as PostMode });
                        setFormIsDirty(true);
                      }}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value={PostMode.ONLINE}>Online / Remote</option>
                      <option value={PostMode.IN_PERSON}>In-Person</option>
                      <option value={PostMode.HYBRID}>Hybrid</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Location</label>
                    <input
                      type="text"
                      placeholder="e.g. San Francisco, CA / Geneva"
                      value={formState.location}
                      onChange={(e) => {
                        setFormState({ ...formState, location: e.target.value });
                        setFormIsDirty(true);
                      }}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Category</label>
                    <select
                      value={formState.categoryId}
                      onChange={(e) => {
                        setFormState({ ...formState, categoryId: e.target.value });
                        setFormIsDirty(true);
                      }}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="">None / Unassigned</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* SECTION: URLs & Source */}
              <div className="space-y-3 pt-2">
                <h4 className="font-bold text-slate-900 border-b border-slate-100 pb-1.5 uppercase tracking-wider text-[11px]">
                  3. Application Links & Source
                </h4>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Official Application URL <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="url"
                      placeholder="https://organization.org/apply"
                      value={formState.sourceUrl}
                      onChange={(e) => {
                        setFormState({ ...formState, sourceUrl: e.target.value });
                        setFormIsDirty(true);
                      }}
                      className={`w-full px-3 py-2 bg-slate-50 border rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white ${
                        formErrors.sourceUrl ? 'border-rose-400' : 'border-slate-200'
                      }`}
                    />
                    {formErrors.sourceUrl && <span className="text-rose-600 text-[11px] mt-0.5 block">{formErrors.sourceUrl}</span>}
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Source / Provenance</label>
                    <input
                      type="text"
                      placeholder="e.g. OFFICIAL_PORTAL, ADMIN_ENTRY"
                      value={formState.sourceType}
                      onChange={(e) => {
                        setFormState({ ...formState, sourceType: e.target.value });
                        setFormIsDirty(true);
                      }}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Image Banner URL (Optional)</label>
                  <input
                    type="url"
                    placeholder="https://cdn.example.com/banner.png"
                    value={formState.imageUrl}
                    onChange={(e) => {
                      setFormState({ ...formState, imageUrl: e.target.value });
                      setFormIsDirty(true);
                    }}
                    className={`w-full px-3 py-2 bg-slate-50 border rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white ${
                      formErrors.imageUrl ? 'border-rose-400' : 'border-slate-200'
                    }`}
                  />
                  {formErrors.imageUrl && <span className="text-rose-600 text-[11px] mt-0.5 block">{formErrors.imageUrl}</span>}
                </div>
              </div>

              {/* SECTION: Deadlines & Dates */}
              <div className="space-y-3 pt-2">
                <h4 className="font-bold text-slate-900 border-b border-slate-100 pb-1.5 uppercase tracking-wider text-[11px]">
                  4. Deadlines & Schedule
                </h4>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Application Deadline</label>
                    <input
                      type="datetime-local"
                      value={formState.deadline}
                      onChange={(e) => {
                        setFormState({ ...formState, deadline: e.target.value });
                        setFormIsDirty(true);
                      }}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Event / Start Date</label>
                    <input
                      type="datetime-local"
                      value={formState.eventDate}
                      onChange={(e) => {
                        setFormState({ ...formState, eventDate: e.target.value });
                        setFormIsDirty(true);
                      }}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* SECTION: Description & Eligibility */}
              <div className="space-y-3 pt-2">
                <h4 className="font-bold text-slate-900 border-b border-slate-100 pb-1.5 uppercase tracking-wider text-[11px]">
                  5. Full Description & Eligibility
                </h4>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Description <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={5}
                    placeholder="Provide full opportunity context, scope, stipends/rewards, and expected commitments…"
                    value={formState.description}
                    onChange={(e) => {
                      setFormState({ ...formState, description: e.target.value });
                      setFormIsDirty(true);
                    }}
                    className={`w-full px-3 py-2 bg-slate-50 border rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white ${
                      formErrors.description ? 'border-rose-400' : 'border-slate-200'
                    }`}
                  />
                  {formErrors.description && <span className="text-rose-600 text-[11px] mt-0.5 block">{formErrors.description}</span>}
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Eligibility Criteria</label>
                  <textarea
                    rows={3}
                    placeholder="Specify degrees, academic years, eligible departments, prerequisites, or geographic criteria…"
                    value={formState.eligibility}
                    onChange={(e) => {
                      setFormState({ ...formState, eligibility: e.target.value });
                      setFormIsDirty(true);
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white"
                  />
                </div>
              </div>

              {/* SECTION: Tags */}
              <div className="space-y-3 pt-2">
                <h4 className="font-bold text-slate-900 border-b border-slate-100 pb-1.5 uppercase tracking-wider text-[11px]">
                  6. Categorization Tags
                </h4>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tags (Press Enter or click Add)</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="e.g. MachineLearning, Python, Web3, FullTime"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddTag();
                        }
                      }}
                      className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={handleAddTag}
                      className="px-3.5 py-2 bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-xl font-bold"
                    >
                      Add Tag
                    </button>
                  </div>

                  {formState.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {formState.tags.map((t) => (
                        <span
                          key={t}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded-lg text-xs font-semibold border border-indigo-200"
                        >
                          #{t}
                          <button type="button" onClick={() => handleRemoveTag(t)}>
                            <X className="w-3 h-3 text-indigo-500 hover:text-indigo-700" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-2 flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="isFeaturedToggle"
                    checked={formState.isFeatured}
                    onChange={(e) => {
                      setFormState({ ...formState, isFeatured: e.target.checked });
                      setFormIsDirty(true);
                    }}
                    className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500"
                  />
                  <label htmlFor="isFeaturedToggle" className="font-bold text-slate-700 cursor-pointer">
                    Highlight as Featured Discovery
                  </label>
                </div>
              </div>
            </div>

            {/* Form Footer */}
            <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
              <button
                type="button"
                onClick={closeForm}
                disabled={formSubmitting}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 text-xs font-bold"
              >
                Cancel
              </button>

              <div className="flex items-center gap-2">
                {/* Save Draft */}
                <button
                  type="button"
                  disabled={formSubmitting}
                  onClick={() => handleSubmitForm(PostStatus.DRAFT)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold shadow-sm disabled:opacity-50"
                >
                  {formSubmitting ? 'Saving…' : 'Save as Draft'}
                </button>

                {/* Submit to review / Publish */}
                {canApprove ? (
                  <button
                    type="button"
                    disabled={formSubmitting}
                    onClick={() => handleSubmitForm(PostStatus.APPROVED)}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm disabled:opacity-50"
                  >
                    {formSubmitting ? 'Publishing…' : 'Publish Live'}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={formSubmitting}
                    onClick={() => handleSubmitForm(PostStatus.PENDING_REVIEW)}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm disabled:opacity-50"
                  >
                    {formSubmitting ? 'Saving…' : 'Submit for Review'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ACTION CONFIRMATION MODAL */}
      {confirmDialog.open && confirmDialog.post && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3">
              {confirmDialog.action === 'DELETE' ? (
                <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center">
                  <Trash2 className="w-5 h-5" />
                </div>
              ) : confirmDialog.action === 'APPROVE' ? (
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
                  <CheckCircle className="w-5 h-5" />
                </div>
              ) : confirmDialog.action === 'REJECT' ? (
                <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center">
                  <XCircle className="w-5 h-5" />
                </div>
              ) : (
                <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center">
                  <Flag className="w-5 h-5" />
                </div>
              )}
              <div>
                <h3 className="font-bold text-slate-800 text-sm">
                  {confirmDialog.action === 'DELETE' && 'Permanently Delete Opportunity'}
                  {confirmDialog.action === 'APPROVE' && 'Publish Opportunity Live'}
                  {confirmDialog.action === 'REJECT' && 'Reject Opportunity'}
                  {confirmDialog.action === 'FLAG' && 'Suspend / Flag Opportunity'}
                  {confirmDialog.action === 'ARCHIVE' && 'Archive Opportunity'}
                </h3>
                <p className="text-slate-500 text-xs">Confirm this moderation action</p>
              </div>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1">
              <span className="text-slate-400">Target Opportunity:</span>
              <div className="font-bold text-slate-900">{confirmDialog.post.title}</div>
              <div className="text-slate-500">by {confirmDialog.post.organizer}</div>
            </div>

            {confirmDialog.action === 'DELETE' ? (
              <p className="text-xs text-rose-700 bg-rose-50 p-3 rounded-xl border border-rose-200">
                Warning: This permanently removes this opportunity and all related verification records and bookmarks. This action cannot be undone.
              </p>
            ) : (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Optional Reason / Reviewer Notes
                </label>
                <input
                  type="text"
                  placeholder="e.g. Approved after campus verification / Discontinued program"
                  value={confirmDialog.reason}
                  onChange={(e) => setConfirmDialog((prev) => ({ ...prev, reason: e.target.value }))}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDialog((prev) => ({ ...prev, open: false }))}
                className="px-3.5 py-2 text-xs font-bold rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteActionConfirm}
                className={`px-4 py-2 text-xs font-bold text-white rounded-xl shadow-sm ${
                  confirmDialog.action === 'DELETE' || confirmDialog.action === 'REJECT'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : confirmDialog.action === 'APPROVE'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-purple-600 hover:bg-purple-700'
                }`}
              >
                Confirm {confirmDialog.action}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

AdminOpportunitiesPage.getLayout = function getLayout(page: React.ReactElement) {
  return <AdminLayout>{page}</AdminLayout>;
};
