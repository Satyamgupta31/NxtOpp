import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  RefreshCw,
  Search,
  Filter,
  CheckCircle,
  XCircle,
  Clock,
  Eye,
  Check,
  X,
  ExternalLink,
  User,
  Shield,
  Compass,
  ArrowRight,
  FileText,
  AlertCircle
} from 'lucide-react';
import {
  UserRole,
  ReportStatus,
  ReportReason,
  PostStatus,
  ReportSummaryDto,
  AdminReportDto,
  AdminReportDetailDto,
  AppPermission
} from '@nxtopp/shared';
import { ApiClient } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { usePermissions } from '../../lib/permissions-context';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { AdminPageHeader } from '../../components/admin/AdminPageHeader';
import { AdminStateMessage } from '../../components/admin/AdminStateMessage';
import { formatAdminDate, PaginationMeta } from '../../components/admin/adminUtils';

const REASON_LABELS: Record<string, { label: string; color: string }> = {
  [ReportReason.INCORRECT_INFO]: { label: 'Incorrect Info', color: 'bg-amber-50 text-amber-800 border-amber-200' },
  [ReportReason.SUSPICIOUS_MISLEADING]: { label: 'Suspicious / Fraud', color: 'bg-rose-50 text-rose-800 border-rose-200' },
  [ReportReason.EXPIRED]: { label: 'Expired', color: 'bg-slate-100 text-slate-800 border-slate-200' },
  [ReportReason.EXPIRED_OPPORTUNITY]: { label: 'Expired', color: 'bg-slate-100 text-slate-800 border-slate-200' },
  [ReportReason.DUPLICATE]: { label: 'Duplicate', color: 'bg-blue-50 text-blue-800 border-blue-200' },
  [ReportReason.DUPLICATE_POST]: { label: 'Duplicate', color: 'bg-blue-50 text-blue-800 border-blue-200' },
  [ReportReason.BROKEN_LINK]: { label: 'Broken Link', color: 'bg-orange-50 text-orange-800 border-orange-200' },
  [ReportReason.SPAM_PROMOTIONAL]: { label: 'Spam / Promo', color: 'bg-purple-50 text-purple-800 border-purple-200' },
  [ReportReason.OTHER]: { label: 'Other Concern', color: 'bg-slate-50 text-slate-700 border-slate-200' }
};

const STATUS_CONFIG: Record<string, { label: string; badge: string; dot: string }> = {
  [ReportStatus.PENDING]: {
    label: 'Open / Pending',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    dot: 'bg-amber-500'
  },
  [ReportStatus.UNDER_REVIEW]: {
    label: 'Under Review',
    badge: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    dot: 'bg-indigo-500'
  },
  [ReportStatus.RESOLVED]: {
    label: 'Resolved',
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dot: 'bg-emerald-500'
  },
  [ReportStatus.DISMISSED]: {
    label: 'Dismissed',
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
    dot: 'bg-slate-400'
  }
};

export default function AdminReportsPage() {
  const { role } = useAuth();
  const { hasPermission, isSuperAdmin } = usePermissions();
  const canReview = isSuperAdmin || hasPermission(AppPermission.REPORTS_REVIEW);
  const canResolve = isSuperAdmin || hasPermission(AppPermission.REPORTS_RESOLVE);
  const canDismiss = isSuperAdmin || hasPermission(AppPermission.REPORTS_DISMISS);

  // Data states
  const [reports, setReports] = useState<AdminReportDto[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [summary, setSummary] = useState<ReportSummaryDto | null>(null);

  // Interaction states
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyReportId, setBusyReportId] = useState<string | null>(null);

  // Filters & Pagination
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [reasonFilter, setReasonFilter] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sortBy, setSortBy] = useState<'createdAt' | 'status'>('createdAt');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  // Drawer / Inspection
  const [inspectingReportId, setInspectingReportId] = useState<string | null>(null);
  const [reportDetail, setReportDetail] = useState<AdminReportDetailDto | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Resolution Dialog State
  const [resolveDialogOpen, setResolveDialogOpen] = useState(false);
  const [targetResolveReport, setTargetResolveReport] = useState<AdminReportDto | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [overridePostStatus, setOverridePostStatus] = useState<string>('');
  const [resolving, setResolving] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);

  // Dismissal Dialog State
  const [dismissDialogOpen, setDismissDialogOpen] = useState(false);
  const [targetDismissReport, setTargetDismissReport] = useState<AdminReportDto | null>(null);
  const [dismissalNotes, setDismissalNotes] = useState('');
  const [dismissing, setDismissing] = useState(false);

  // Search input debouncer
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Load summary statistics
  const loadSummary = useCallback(async () => {
    try {
      const res = await ApiClient.getAdminReportsSummary();
      if (res.success && res.data) {
        setSummary(res.data);
      }
    } catch {
      // Non-blocking for list rendering
    }
  }, []);

  // Load reports list
  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, any> = {
        page,
        limit: 20,
        sortBy,
        sortOrder
      };
      if (statusFilter) params.status = statusFilter;
      if (reasonFilter) params.reason = reasonFilter;
      if (debouncedSearch) params.search = debouncedSearch;

      const res = await ApiClient.getAdminReports(params);
      if (res.success && Array.isArray(res.data)) {
        setReports(res.data);
        setMeta(res.meta || {});
      } else {
        setError(res.error?.message || 'Unable to load moderation reports.');
      }
    } catch {
      setError('A network error occurred while loading reports.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, reasonFilter, debouncedSearch, sortBy, sortOrder]);

  useEffect(() => {
    if (role === UserRole.ADMIN || role === UserRole.SUPER_ADMIN) {
      void loadSummary();
      void loadReports();
    }
  }, [role, loadSummary, loadReports]);

  // Fetch report details when inspector is opened
  const openInspector = async (report: AdminReportDto) => {
    setInspectingReportId(report.id);
    setLoadingDetail(true);
    setReportDetail(null);
    try {
      const res = await ApiClient.getAdminReportById(report.id);
      if (res.success && res.data) {
        setReportDetail(res.data);
      } else {
        setNotice(res.error?.message || 'Could not fetch report details.');
      }
    } catch {
      setNotice('Network error fetching report details.');
    } finally {
      setLoadingDetail(false);
    }
  };

  const closeInspector = () => {
    setInspectingReportId(null);
    setReportDetail(null);
  };

  // Start review action (transition to UNDER_REVIEW)
  const handleStartReview = async (reportId: string) => {
    if (!canReview) return;
    setBusyReportId(reportId);
    setNotice(null);
    try {
      const res = await ApiClient.updateAdminReportStatus(reportId, {
        status: ReportStatus.UNDER_REVIEW,
        expectedStatus: ReportStatus.PENDING
      });
      if (res.success) {
        setNotice(`Report ${reportId.slice(0, 8)} marked Under Review.`);
        await Promise.all([loadReports(), loadSummary()]);
        if (inspectingReportId === reportId) {
          const detailRes = await ApiClient.getAdminReportById(reportId);
          if (detailRes.success && detailRes.data) setReportDetail(detailRes.data);
        }
      } else {
        if (res.error?.code === 'CONCURRENT_MODIFICATION') {
          await Promise.all([loadReports(), loadSummary()]);
          if (inspectingReportId === reportId) {
            const detailRes = await ApiClient.getAdminReportById(reportId);
            if (detailRes.success && detailRes.data) setReportDetail(detailRes.data);
          }
        }
        setNotice(res.error?.message || 'Could not update report status.');
      }
    } catch {
      setNotice('A network error occurred while updating status.');
    } finally {
      setBusyReportId(null);
    }
  };

  // Open resolve modal
  const openResolveDialog = (report: AdminReportDto) => {
    if (!canResolve) return;
    setTargetResolveReport(report);
    setResolutionNotes('');
    setOverridePostStatus('');
    setDialogError(null);
    setResolveDialogOpen(true);
  };

  // Submit report resolution
  const handleConfirmResolve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetResolveReport) return;
    if (resolutionNotes.trim().length < 3) {
      setDialogError('Please provide a resolution note of at least 3 characters.');
      return;
    }

    setResolving(true);
    setDialogError(null);
    try {
      const payload: any = {
        status: ReportStatus.RESOLVED,
        notes: resolutionNotes.trim(),
        expectedStatus: targetResolveReport.status
      };
      if (overridePostStatus) {
        payload.overridePostStatus = overridePostStatus;
      }

      const res = await ApiClient.updateAdminReportStatus(targetResolveReport.id, payload);
      if (res.success) {
        setNotice(`Report ${targetResolveReport.id.slice(0, 8)} resolved successfully.`);
        setResolveDialogOpen(false);
        setTargetResolveReport(null);
        await Promise.all([loadReports(), loadSummary()]);
        if (inspectingReportId === targetResolveReport.id) {
          const detailRes = await ApiClient.getAdminReportById(targetResolveReport.id);
          if (detailRes.success && detailRes.data) setReportDetail(detailRes.data);
        }
      } else {
        if (res.error?.code === 'CONCURRENT_MODIFICATION') {
          await Promise.all([loadReports(), loadSummary()]);
          if (inspectingReportId === targetResolveReport.id) {
            const detailRes = await ApiClient.getAdminReportById(targetResolveReport.id);
            if (detailRes.success && detailRes.data) setReportDetail(detailRes.data);
          }
        }
        setDialogError(res.error?.message || 'Failed to resolve report.');
      }
    } catch {
      setDialogError('A network error occurred while submitting resolution.');
    } finally {
      setResolving(false);
    }
  };

  // Open dismiss modal
  const openDismissDialog = (report: AdminReportDto) => {
    if (!canDismiss) return;
    setTargetDismissReport(report);
    setDismissalNotes('');
    setDialogError(null);
    setDismissDialogOpen(true);
  };

  // Submit report dismissal
  const handleConfirmDismiss = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetDismissReport) return;
    if (dismissalNotes.trim().length < 3) {
      setDialogError('Please provide a dismissal reason of at least 3 characters.');
      return;
    }

    setDismissing(true);
    setDialogError(null);
    try {
      const res = await ApiClient.updateAdminReportStatus(targetDismissReport.id, {
        status: ReportStatus.DISMISSED,
        notes: dismissalNotes.trim(),
        expectedStatus: targetDismissReport.status
      });
      if (res.success) {
        setNotice(`Report ${targetDismissReport.id.slice(0, 8)} dismissed.`);
        setDismissDialogOpen(false);
        setTargetDismissReport(null);
        await Promise.all([loadReports(), loadSummary()]);
        if (inspectingReportId === targetDismissReport.id) {
          const detailRes = await ApiClient.getAdminReportById(targetDismissReport.id);
          if (detailRes.success && detailRes.data) setReportDetail(detailRes.data);
        }
      } else {
        if (res.error?.code === 'CONCURRENT_MODIFICATION') {
          await Promise.all([loadReports(), loadSummary()]);
          if (inspectingReportId === targetDismissReport.id) {
            const detailRes = await ApiClient.getAdminReportById(targetDismissReport.id);
            if (detailRes.success && detailRes.data) setReportDetail(detailRes.data);
          }
        }
        setDialogError(res.error?.message || 'Failed to dismiss report.');
      }
    } catch {
      setDialogError('A network error occurred while submitting dismissal.');
    } finally {
      setDismissing(false);
    }
  };

  const handleResetFilters = () => {
    setStatusFilter('');
    setReasonFilter('');
    setSearchQuery('');
    setDebouncedSearch('');
    setSortBy('createdAt');
    setSortOrder('desc');
    setPage(1);
  };

  const hasActiveFilters = Boolean(statusFilter || reasonFilter || debouncedSearch);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={`Reports Management (${meta.total ?? reports.length})`}
        description="Investigate community-reported inaccuracies, broken links, fraudulent submissions, and record moderation decisions."
        badge={
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-800 border border-amber-200">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" /> Moderation Triage
          </span>
        }
        actions={
          <button
            type="button"
            onClick={() => {
              void loadSummary();
              void loadReports();
            }}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh Reports
          </button>
        }
      />

      {/* Global Notifications */}
      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadReports()}
            className="font-bold underline hover:no-underline"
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
            className="text-xs text-emerald-700 hover:text-emerald-900"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Overview Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          {
            key: 'ALL',
            label: 'Total Reports',
            count: summary?.total,
            statusValue: '',
            color: 'text-indigo-600',
            bg: 'bg-indigo-50 border-indigo-100',
            activeBg: 'ring-2 ring-indigo-500'
          },
          {
            key: ReportStatus.PENDING,
            label: 'Open / Pending',
            count: summary?.pending,
            statusValue: ReportStatus.PENDING,
            color: 'text-amber-600',
            bg: 'bg-amber-50 border-amber-100',
            activeBg: 'ring-2 ring-amber-500'
          },
          {
            key: ReportStatus.UNDER_REVIEW,
            label: 'Under Review',
            count: summary?.underReview,
            statusValue: ReportStatus.UNDER_REVIEW,
            color: 'text-blue-600',
            bg: 'bg-blue-50 border-blue-100',
            activeBg: 'ring-2 ring-blue-500'
          },
          {
            key: ReportStatus.RESOLVED,
            label: 'Resolved',
            count: summary?.resolved,
            statusValue: ReportStatus.RESOLVED,
            color: 'text-emerald-600',
            bg: 'bg-emerald-50 border-emerald-100',
            activeBg: 'ring-2 ring-emerald-500'
          },
          {
            key: ReportStatus.DISMISSED,
            label: 'Dismissed',
            count: summary?.dismissed,
            statusValue: ReportStatus.DISMISSED,
            color: 'text-slate-600',
            bg: 'bg-slate-50 border-slate-200',
            activeBg: 'ring-2 ring-slate-400'
          }
        ].map((item) => {
          const isSelected = statusFilter === item.statusValue;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setStatusFilter(item.statusValue);
                setPage(1);
              }}
              className={`p-4 rounded-2xl border text-left bg-white transition-all shadow-sm hover:shadow ${
                isSelected ? item.activeBg : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
                {item.label}
              </div>
              <div className="text-2xl font-extrabold text-slate-900 mt-1">
                {item.count !== undefined ? item.count : <span className="text-slate-300">…</span>}
              </div>
              <div className="text-[10px] font-semibold text-slate-400 mt-1">
                {isSelected ? '● Active Filter' : 'Click to filter'}
              </div>
            </button>
          );
        })}
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" aria-hidden="true" />
            <input
              type="text"
              placeholder="Search reports by ID, description, opportunity title, or organizer..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Filter Dropdowns */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Status Select */}
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by status"
              className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">All Statuses</option>
              <option value={ReportStatus.PENDING}>Pending / Open</option>
              <option value={ReportStatus.UNDER_REVIEW}>Under Review</option>
              <option value={ReportStatus.RESOLVED}>Resolved</option>
              <option value={ReportStatus.DISMISSED}>Dismissed</option>
            </select>

            {/* Reason Select */}
            <select
              value={reasonFilter}
              onChange={(e) => {
                setReasonFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by reason"
              className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">All Reasons</option>
              <option value={ReportReason.INCORRECT_INFO}>Incorrect Information</option>
              <option value={ReportReason.SUSPICIOUS_MISLEADING}>Suspicious / Fraud</option>
              <option value={ReportReason.EXPIRED}>Expired / Closed</option>
              <option value={ReportReason.DUPLICATE}>Duplicate Listing</option>
              <option value={ReportReason.BROKEN_LINK}>Broken Link</option>
              <option value={ReportReason.SPAM_PROMOTIONAL}>Spam / Promotional</option>
              <option value={ReportReason.OTHER}>Other Issue</option>
            </select>

            {/* Sort Order */}
            <select
              value={`${sortBy}-${sortOrder}`}
              onChange={(e) => {
                const [sb, so] = e.target.value.split('-') as ['createdAt' | 'status', 'desc' | 'asc'];
                setSortBy(sb);
                setSortOrder(so);
                setPage(1);
              }}
              aria-label="Sort reports"
              className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="createdAt-desc">Newest First</option>
              <option value="createdAt-asc">Oldest First</option>
              <option value="status-asc">Status (A-Z)</option>
            </select>

            {/* Clear Filters Button */}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Reports Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {loading && !reports.length ? (
          <AdminStateMessage kind="loading" message="Loading reports queue…" />
        ) : !reports.length && !error ? (
          <div className="p-12 text-center space-y-3">
            <CheckCircle className="w-10 h-10 text-emerald-500 mx-auto" aria-hidden="true" />
            <h3 className="font-bold text-slate-800 text-sm">
              {hasActiveFilters ? 'No reports match your filters' : 'No reports pending review'}
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              {hasActiveFilters
                ? 'Try broadening your search term or clearing active status and reason filters.'
                : 'All community reports have been processed. The platform queue is completely clear.'}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold shadow-sm hover:bg-indigo-700"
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
                    Report ID / Date
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-left font-bold text-slate-500 uppercase tracking-wider">
                    Reported Opportunity
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-left font-bold text-slate-500 uppercase tracking-wider">
                    Reason
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-left font-bold text-slate-500 uppercase tracking-wider">
                    Reporter
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-left font-bold text-slate-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th scope="col" className="px-5 py-3.5 text-right font-bold text-slate-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {reports.map((report) => {
                  const isBusy = busyReportId === report.id;
                  const reasonInfo = REASON_LABELS[report.reason] || { label: report.reason, color: 'bg-slate-100 text-slate-700' };
                  const statusInfo = STATUS_CONFIG[report.status] || { label: report.status, badge: 'bg-slate-100 text-slate-700', dot: 'bg-slate-400' };
                  const isPending = report.status === ReportStatus.PENDING;
                  const isUnderReview = report.status === ReportStatus.UNDER_REVIEW;
                  const isFinalized = report.status === ReportStatus.RESOLVED || report.status === ReportStatus.DISMISSED;

                  return (
                    <tr key={report.id} className="hover:bg-slate-50/80 transition-colors">
                      {/* ID and Date */}
                      <td className="px-5 py-4 whitespace-nowrap">
                        <div className="font-mono font-bold text-slate-900">
                          #{report.id.slice(0, 8)}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {formatAdminDate(report.createdAt, 'dd MMM yyyy, HH:mm')}
                        </div>
                      </td>

                      {/* Opportunity */}
                      <td className="px-5 py-4">
                        {report.post ? (
                          <div className="max-w-xs md:max-w-sm">
                            <div className="font-bold text-slate-900 line-clamp-1">
                              {report.post.title}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5 truncate">
                              <span>by {report.post.organizer}</span>
                              <span>•</span>
                              <span className="font-semibold text-slate-600">{report.post.type}</span>
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">Target opportunity unavailable</span>
                        )}
                      </td>

                      {/* Reason */}
                      <td className="px-5 py-4">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold border ${reasonInfo.color}`}>
                          {reasonInfo.label}
                        </span>
                        <div className="text-[11px] text-slate-500 line-clamp-1 mt-1 max-w-[200px]" title={report.description}>
                          {report.description}
                        </div>
                      </td>

                      {/* Reporter */}
                      <td className="px-5 py-4 whitespace-nowrap">
                        {report.reportedBy ? (
                          <div>
                            <div className="font-semibold text-slate-800">
                              {report.reportedBy.name}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {report.reportedBy.email}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400">System</span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${statusInfo.badge}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${statusInfo.dot}`} aria-hidden="true" />
                          {statusInfo.label}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-4 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          onClick={() => void openInspector(report)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm"
                          title="Inspect full report details"
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          Inspect
                        </button>

                        {isPending && canReview && (
                          <button
                            type="button"
                            onClick={() => void handleStartReview(report.id)}
                            disabled={isBusy}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 text-xs font-bold text-indigo-700 hover:bg-indigo-100 transition-colors disabled:opacity-50"
                            title="Start investigation"
                          >
                            Review
                          </button>
                        )}

                        {!isFinalized && (
                          <>
                            {canResolve && (
                              <button
                                type="button"
                                onClick={() => openResolveDialog(report)}
                                disabled={isBusy}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition-colors disabled:opacity-50"
                                title="Resolve report"
                              >
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                Resolve
                              </button>
                            )}
                            {canDismiss && (
                              <button
                                type="button"
                                onClick={() => openDismissDialog(report)}
                                disabled={isBusy}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors disabled:opacity-50"
                                title="Dismiss report as unfounded"
                              >
                                <X className="w-3.5 h-3.5" aria-hidden="true" />
                                Dismiss
                              </button>
                            )}
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        {meta.totalPages && meta.totalPages > 1 && (
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <div>
              Showing page <strong className="text-slate-900">{meta.page}</strong> of{' '}
              <strong className="text-slate-900">{meta.totalPages}</strong> ({meta.total} total reports)
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= (meta.totalPages || 1) || loading}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ================= REPORT INSPECTOR SLIDE-OVER DRAWER ================= */}
      {inspectingReportId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Report Inspection Panel"
          className="fixed inset-0 z-50 overflow-hidden"
        >
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm transition-opacity"
            onClick={closeInspector}
            aria-hidden="true"
          />

          <div className="fixed inset-y-0 right-0 z-50 flex max-w-full pl-10">
            <div className="w-screen max-w-xl bg-white shadow-2xl flex flex-col">
              {/* Drawer Header */}
              <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200">
                    <FileText className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900">
                      Report #{inspectingReportId.slice(0, 8)}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Detailed moderation inspection &amp; audit history
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeInspector}
                  className="rounded-lg p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition-colors"
                  aria-label="Close inspector"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Drawer Content */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {loadingDetail || !reportDetail ? (
                  <AdminStateMessage kind="loading" message="Loading report dossier…" />
                ) : (
                  <>
                    {/* Status & Reason Overview */}
                    <div className="grid grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Current Lifecycle
                        </div>
                        <div className="mt-1">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${STATUS_CONFIG[reportDetail.status]?.badge}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${STATUS_CONFIG[reportDetail.status]?.dot}`} />
                            {STATUS_CONFIG[reportDetail.status]?.label || reportDetail.status}
                          </span>
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Violation Category
                        </div>
                        <div className="mt-1">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold border ${REASON_LABELS[reportDetail.reason]?.color}`}>
                            {REASON_LABELS[reportDetail.reason]?.label || reportDetail.reason}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Report Description */}
                    <div className="space-y-1.5">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Student Explanation
                      </h3>
                      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-800 leading-relaxed font-medium">
                        "{reportDetail.description}"
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Submitted on {formatAdminDate(reportDetail.createdAt, 'dd MMMM yyyy, HH:mm')}
                      </div>
                    </div>

                    {/* Target Opportunity Information */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Target Opportunity
                        </h3>
                        <Link
                          href="/admin/opportunities"
                          className="text-xs font-bold text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-1"
                        >
                          <Compass className="w-3.5 h-3.5" />
                          Inspect in Moderation
                        </Link>
                      </div>

                      {reportDetail.post ? (
                        <div className="p-4 rounded-2xl border border-slate-200 bg-white space-y-3">
                          <div>
                            <div className="font-extrabold text-slate-900 text-sm">
                              {reportDetail.post.title}
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">
                              Organizer: <strong className="text-slate-800">{reportDetail.post.organizer}</strong>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-xs">
                            <div className="text-slate-500">
                              Type: <span className="font-bold text-slate-800">{reportDetail.post.type}</span>
                            </div>
                            <div className="text-slate-500">
                              Status: <span className="font-bold text-slate-800">{reportDetail.post.status}</span>
                            </div>
                            {reportDetail.post.deadline && (
                              <div className="text-slate-500 col-span-2">
                                Deadline: <span className="font-medium text-slate-800">{formatAdminDate(reportDetail.post.deadline, 'dd MMM yyyy')}</span>
                              </div>
                            )}
                          </div>

                          {reportDetail.post.sourceUrl && (
                            <a
                              href={reportDetail.post.sourceUrl}
                              target="_blank"
                              rel="noreferrer noopener"
                              className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-800 pt-1"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              Visit Official Source URL
                            </a>
                          )}
                        </div>
                      ) : (
                        <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50 text-xs text-slate-400 italic">
                          Target opportunity record has been removed.
                        </div>
                      )}
                    </div>

                    {/* Reporter Context */}
                    <div className="space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Reporter Identity
                      </h3>
                      {reportDetail.reportedBy ? (
                        <div className="p-4 rounded-2xl border border-slate-200 bg-white space-y-2">
                          <div className="flex items-center gap-2.5">
                            <div className="p-2 rounded-xl bg-slate-100 text-slate-700">
                              <User className="w-4 h-4" />
                            </div>
                            <div>
                              <div className="font-bold text-slate-900 text-xs">
                                {reportDetail.reportedBy.name}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {reportDetail.reportedBy.email}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                            <span>Role: <strong className="text-slate-700">{reportDetail.reportedBy.role}</strong></span>
                            <span>•</span>
                            <span>Status: <strong className="text-slate-700">{reportDetail.reportedBy.status}</strong></span>
                          </div>
                        </div>
                      ) : (
                        <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50 text-xs text-slate-500">
                          Anonymous or internal platform report.
                        </div>
                      )}
                    </div>

                    {/* Resolution Info & Audit History */}
                    <div className="space-y-3">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Review &amp; Audit Trail
                      </h3>

                      {reportDetail.resolvedBy && (
                        <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50 text-xs text-emerald-900 space-y-1">
                          <div className="font-bold flex items-center gap-1.5">
                            <CheckCircle className="w-4 h-4 text-emerald-600" />
                            Finalized by {reportDetail.resolvedBy.name}
                          </div>
                          {reportDetail.resolvedAt && (
                            <div className="text-[11px] text-emerald-700">
                              Completed on {formatAdminDate(reportDetail.resolvedAt, 'dd MMM yyyy, HH:mm')}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Audit event timeline */}
                      {reportDetail.auditTrail && reportDetail.auditTrail.length > 0 ? (
                        <div className="space-y-2 border-l-2 border-slate-200 pl-4 ml-2">
                          {reportDetail.auditTrail.map((ev) => (
                            <div key={ev.id} className="relative space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[10px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200">
                                  {ev.action}
                                </span>
                                <span className="text-[11px] text-slate-400">
                                  {formatAdminDate(ev.createdAt, 'dd MMM, HH:mm')}
                                </span>
                              </div>
                              {ev.actor && (
                                <div className="text-[11px] text-slate-600">
                                  by <strong className="text-slate-900">{ev.actor.name}</strong> ({ev.actor.role})
                                </div>
                              )}
                              {ev.metadata?.notes && (
                                <div className="text-xs text-slate-800 bg-slate-50 p-2 rounded-lg border border-slate-200">
                                  "{ev.metadata.notes}"
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-xs text-slate-400 italic">No previous audit logs on this report.</div>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Drawer Footer Actions */}
              {reportDetail && reportDetail.status !== ReportStatus.RESOLVED && reportDetail.status !== ReportStatus.DISMISSED && (
                <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
                  {reportDetail.status === ReportStatus.PENDING && canReview && (
                    <button
                      type="button"
                      onClick={() => void handleStartReview(reportDetail.id)}
                      disabled={busyReportId === reportDetail.id}
                      className="px-3 py-2 rounded-xl border border-indigo-200 bg-indigo-50 text-xs font-bold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
                    >
                      Mark Under Review
                    </button>
                  )}
                  <div className="flex items-center gap-2 ml-auto">
                    {canDismiss && (
                      <button
                        type="button"
                        onClick={() => openDismissDialog(reportDetail)}
                        className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100"
                      >
                        Dismiss Report
                      </button>
                    )}
                    {canResolve && (
                      <button
                        type="button"
                        onClick={() => openResolveDialog(reportDetail)}
                        className="px-4 py-2 rounded-xl bg-emerald-600 text-xs font-bold text-white hover:bg-emerald-700 shadow-sm"
                      >
                        Resolve Report
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= RESOLVE REPORT DIALOG ================= */}
      {resolveDialogOpen && targetResolveReport && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="resolve-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm"
        >
          <div className="bg-white rounded-3xl max-w-lg w-full border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-emerald-50/60">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-100 text-emerald-800">
                  <CheckCircle className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 id="resolve-dialog-title" className="font-extrabold text-slate-900 text-sm">
                    Resolve Report #{targetResolveReport.id.slice(0, 8)}
                  </h3>
                  <p className="text-xs text-slate-500">Record administrative resolution and notes</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setResolveDialogOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
                aria-label="Close dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmResolve} className="p-6 space-y-4">
              {dialogError && (
                <div role="alert" className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{dialogError}</span>
                </div>
              )}

              <div>
                <label htmlFor="resolution-notes" className="block text-xs font-bold text-slate-700 mb-1">
                  Resolution Explanation / Corrective Actions Taken <span className="text-rose-500">*</span>
                </label>
                <textarea
                  id="resolution-notes"
                  rows={3}
                  required
                  placeholder="Explain how this report was evaluated and resolved (e.g., corrected dates, replaced URL, confirmed valid)..."
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <span className="text-[11px] text-slate-400">
                  Minimum 3 characters. Stored permanently in system audit trail.
                </span>
              </div>

              {/* Explicit Opportunity Moderation Override */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <label htmlFor="post-status-override" className="block text-xs font-bold text-slate-800">
                  Opportunity Status Moderation (Optional)
                </label>
                <select
                  id="post-status-override"
                  value={overridePostStatus}
                  onChange={(e) => setOverridePostStatus(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">Keep current opportunity status (Decoupled)</option>
                  <option value={PostStatus.REJECTED}>Reject Opportunity (REJECTED)</option>
                  <option value={PostStatus.CHANGES_REQUESTED}>Request Changes (CHANGES_REQUESTED)</option>
                  <option value={PostStatus.APPROVED}>Approve / Publish (APPROVED)</option>
                </select>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Resolving this report does not alter the opportunity unless explicitly selected above.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setResolveDialogOpen(false)}
                  disabled={resolving}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resolving}
                  className="px-5 py-2 rounded-xl bg-emerald-600 text-xs font-bold text-white hover:bg-emerald-700 shadow-sm disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  {resolving && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  {resolving ? 'Submitting…' : 'Confirm Resolution'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= DISMISS REPORT DIALOG ================= */}
      {dismissDialogOpen && targetDismissReport && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="dismiss-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm"
        >
          <div className="bg-white rounded-3xl max-w-lg w-full border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-100/80">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-slate-200 text-slate-700">
                  <XCircle className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 id="dismiss-dialog-title" className="font-extrabold text-slate-900 text-sm">
                    Dismiss Report #{targetDismissReport.id.slice(0, 8)}
                  </h3>
                  <p className="text-xs text-slate-500">Close report inquiry without moderation penalties</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDismissDialogOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
                aria-label="Close dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmDismiss} className="p-6 space-y-4">
              {dialogError && (
                <div role="alert" className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{dialogError}</span>
                </div>
              )}

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 leading-relaxed">
                Dismissing marks this report as unfounded, obsolete, or non-actionable. No changes will be applied to the target opportunity or user account.
              </div>

              <div>
                <label htmlFor="dismissal-notes" className="block text-xs font-bold text-slate-700 mb-1">
                  Reason for Dismissal <span className="text-rose-500">*</span>
                </label>
                <textarea
                  id="dismissal-notes"
                  rows={3}
                  required
                  placeholder="Explain why this report is being dismissed (e.g. Official source verified accurate; link is operational; duplicate report)..."
                  value={dismissalNotes}
                  onChange={(e) => setDismissalNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <span className="text-[11px] text-slate-400">
                  Minimum 3 characters. Stored permanently in system audit trail.
                </span>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setDismissDialogOpen(false)}
                  disabled={dismissing}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={dismissing}
                  className="px-5 py-2 rounded-xl bg-slate-800 text-xs font-bold text-white hover:bg-slate-900 shadow-sm disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  {dismissing && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  {dismissing ? 'Dismissing…' : 'Confirm Dismissal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

AdminReportsPage.getLayout = function getLayout(page: React.ReactElement) {
  return <AdminLayout>{page}</AdminLayout>;
};

