import React, { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import {
  Mail,
  Send,
  Eye,
  CheckCircle,
  AlertTriangle,
  Clock,
  Users,
  Bell,
  RefreshCw,
  ExternalLink,
  ShieldAlert,
  X,
  AlertCircle,
  Layers,
  ArrowRight,
  Info
} from 'lucide-react';
import { ApiClient } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { usePermissions } from '../../lib/permissions-context';
import { AppPermission, UserRole, AnnouncementAudience } from '@nxtopp/shared';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { AdminPageHeader } from '../../components/admin/AdminPageHeader';
import { AdminStateMessage } from '../../components/admin/AdminStateMessage';

export default function AdminAnnouncementsPage() {
  const { user, role } = useAuth();
  const { hasPermission, isSuperAdmin } = usePermissions();

  const canView = isSuperAdmin || hasPermission(AppPermission.USERS_VIEW);
  const canSend = isSuperAdmin || hasPermission(AppPermission.USERS_EDIT);

  const [activeTab, setActiveTab] = useState<'create' | 'history'>('create');
  const [emailConfig, setEmailConfig] = useState<any>(null);
  const [loadingConfig, setLoadingConfig] = useState(false);

  // Form State
  const [targetAudience, setTargetAudience] = useState<AnnouncementAudience>('ALL');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [link, setLink] = useState('');
  const [sendInApp, setSendInApp] = useState(true);
  const [sendEmail, setSendEmail] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  // Preview & Confirmation Modal State
  const [previewData, setPreviewData] = useState<any>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [previewTab, setPreviewTab] = useState<'email' | 'inapp'>('email');

  // Transmission State
  const [sending, setSending] = useState(false);
  const [sendResult, setSendResult] = useState<any>(null);
  const [showResultModal, setShowResultModal] = useState(false);

  // History State
  const [history, setHistory] = useState<any[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyMeta, setHistoryMeta] = useState<{ page: number; limit: number; total: number; totalPages: number }>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1
  });

  // Selected Detail Drawer
  const [selectedDetail, setSelectedDetail] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Load Email Config Status
  const loadConfig = useCallback(async () => {
    if (!canView) return;
    setLoadingConfig(true);
    try {
      const res = await ApiClient.getAdminEmailConfigStatus();
      if (res.success && res.data) {
        setEmailConfig(res.data);
      }
    } catch (err) {
      console.error('Failed to load email config:', err);
    } finally {
      setLoadingConfig(false);
    }
  }, [canView]);

  // Load History
  const loadHistory = useCallback(async (page = 1) => {
    if (!canView) return;
    setHistoryLoading(true);
    try {
      const res = await ApiClient.getAdminAnnouncementsHistory(page, 20);
      if (res.success && res.data) {
        setHistory(res.data);
        if (res.meta) {
          setHistoryMeta(res.meta as any);
        }
      }
    } catch (err) {
      console.error('Failed to load announcements history:', err);
    } finally {
      setHistoryLoading(false);
    }
  }, [canView]);

  useEffect(() => {
    if (canView) {
      void loadConfig();
      void loadHistory(1);
    }
  }, [canView, loadConfig, loadHistory]);

  // Handle Preview Trigger
  const handlePreview = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (title.trim().length < 3) {
      setFormError('Title must be at least 3 characters long.');
      return;
    }
    if (message.trim().length < 10) {
      setFormError('Message must be at least 10 characters long.');
      return;
    }
    if (!sendInApp && !sendEmail) {
      setFormError('At least one delivery channel (In-App or Email) must be selected.');
      return;
    }

    setPreviewLoading(true);
    try {
      const res = await ApiClient.previewAdminAnnouncement({
        title: title.trim(),
        message: message.trim(),
        link: link.trim() || null,
        targetAudience
      });

      if (res.success && res.data) {
        setPreviewData(res.data);
        setShowPreviewModal(true);
      } else {
        setFormError(res.error?.message || 'Failed to generate announcement preview.');
      }
    } catch (err: any) {
      setFormError(err?.message || 'Network error while generating announcement preview.');
    } finally {
      setPreviewLoading(false);
    }
  };

  // Handle Confirmed Send
  const handleConfirmSend = async () => {
    if (!previewData || sending) return;
    setSending(true);

    try {
      const idempotencyKey = `ann-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
      const res = await ApiClient.sendAdminAnnouncement({
        title: title.trim(),
        message: message.trim(),
        link: link.trim() || null,
        targetAudience,
        sendInApp,
        sendEmail,
        idempotencyKey
      });

      if (res.success && res.data) {
        setSendResult(res.data);
        setShowPreviewModal(false);
        setShowResultModal(true);
        // Reset form
        setTitle('');
        setMessage('');
        setLink('');
        // Refresh history
        void loadHistory(1);
      } else {
        alert(res.error?.message || 'Failed to broadcast announcement.');
      }
    } catch (err: any) {
      alert(err?.message || 'A network error occurred while sending the announcement.');
    } finally {
      setSending(false);
    }
  };

  // Handle View Details
  const handleViewDetails = async (announcementId: string) => {
    setDetailLoading(true);
    try {
      const res = await ApiClient.getAdminAnnouncementDetails(announcementId);
      if (res.success && res.data) {
        setSelectedDetail(res.data);
      }
    } catch (err) {
      console.error('Failed to load detail:', err);
    } finally {
      setDetailLoading(false);
    }
  };

  if (!canView) {
    return (
      <div className="py-12">
        <AdminStateMessage
          kind="error"
          message="You do not have the required permissions to view announcements."
        />
      </div>
    );
  }

  return (
    <>
      <Head>
        <title>Announcements & Email Communication | NxtOpp Admin</title>
      </Head>

      <div className="space-y-6">
        <AdminPageHeader
          title="Announcements & Communications"
          description="Send persistent in-app notifications and branded emails to students, campus ambassadors, or staff."
          badge={
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700 border border-blue-200">
              <Mail className="w-3.5 h-3.5" aria-hidden="true" /> Email-First Notifications
            </span>
          }
          actions={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  void loadConfig();
                  void loadHistory(historyMeta.page);
                }}
                disabled={loadingConfig || historyLoading}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingConfig || historyLoading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>
          }
        />

        {/* SMTP Status Alert */}
        {emailConfig && (
          <div
            className={`p-4 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-3 text-sm shadow-sm ${
              emailConfig.configured
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            <div className="flex items-start gap-3">
              {emailConfig.configured ? (
                <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              )}
              <div>
                <p className="font-bold">
                  {emailConfig.configured
                    ? 'SMTP Email Delivery Configured & Active'
                    : 'Email Delivery Unavailable (SMTP Not Configured)'}
                </p>
                <p className="text-xs mt-0.5 opacity-90">
                  {emailConfig.configured
                    ? `Outbound SMTP host: ${emailConfig.host}:${emailConfig.port} (Sender: ${emailConfig.from || 'default'}). Real emails will be delivered.`
                    : 'SMTP credentials are not configured or delivery is disabled. Announcements will be persisted as in-app notifications only.'}
                </p>
              </div>
            </div>
            <div className="text-xs font-medium px-3 py-1 rounded-md bg-white/80 border border-current shrink-0 self-start md:self-auto">
              Channels: In-App {emailConfig.configured ? '+ Real SMTP' : '(Only)'}
            </div>
          </div>
        )}

        {/* Tab Navigation */}
        <div className="border-b border-slate-200">
          <nav className="flex space-x-8" aria-label="Tabs">
            <button
              type="button"
              onClick={() => setActiveTab('create')}
              className={`pb-4 px-1 border-b-2 font-medium text-sm transition-colors flex items-center gap-2 ${
                activeTab === 'create'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
              }`}
            >
              <Send className="w-4 h-4" />
              New Announcement
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`pb-4 px-1 border-b-2 font-medium text-sm transition-colors flex items-center gap-2 ${
                activeTab === 'history'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
              }`}
            >
              <Clock className="w-4 h-4" />
              Broadcast History ({historyMeta.total})
            </button>
          </nav>
        </div>

        {/* Tab 1: Create Announcement */}
        {activeTab === 'create' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm max-w-3xl">
            <h2 className="text-lg font-bold text-slate-900 mb-1">Compose Announcement</h2>
            <p className="text-xs text-slate-500 mb-6">
              Create a system-wide or targeted notification. You will be able to review recipients and preview the branded email before transmission.
            </p>

            {formError && (
              <div role="alert" className="mb-6 p-4 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 text-sm flex items-center gap-3">
                <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handlePreview} className="space-y-6">
              {/* Target Audience */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                  Target Audience
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { id: 'ALL', label: 'All Users', desc: 'Students, Ambassadors, Staff' },
                    { id: 'STUDENTS', label: 'Students Only', desc: 'Registered students' },
                    { id: 'AMBASSADORS', label: 'Ambassadors', desc: 'Campus reps' },
                    { id: 'ADMINS', label: 'Staff & Admins', desc: 'Platform managers' }
                  ].map((aud) => (
                    <button
                      key={aud.id}
                      type="button"
                      onClick={() => setTargetAudience(aud.id as AnnouncementAudience)}
                      className={`text-left p-3 rounded-xl border transition-all ${
                        targetAudience === aud.id
                          ? 'border-blue-600 bg-blue-50/50 ring-2 ring-blue-500/20'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <p className={`text-sm font-bold ${targetAudience === aud.id ? 'text-blue-900' : 'text-slate-800'}`}>
                        {aud.label}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">{aud.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Title */}
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label htmlFor="announcement-title" className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Subject / Title <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-xs text-slate-400">{title.length} / 150</span>
                </div>
                <input
                  id="announcement-title"
                  type="text"
                  maxLength={150}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Annual Global AI Hackathon Registrations Are Now Open!"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium text-slate-900"
                  required
                />
              </div>

              {/* Message Body */}
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label htmlFor="announcement-message" className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Announcement Message <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-xs text-slate-400">{message.length} / 5000</span>
                </div>
                <textarea
                  id="announcement-message"
                  rows={6}
                  maxLength={5000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Provide clear details about the announcement, important deadlines, eligibility rules, or updates..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm text-slate-900 resize-y"
                  required
                />
              </div>

              {/* Action Link */}
              <div>
                <label htmlFor="announcement-link" className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Call to Action Link (Optional)
                </label>
                <input
                  id="announcement-link"
                  type="text"
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  placeholder="https://... or /explore"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm text-slate-900"
                />
                <p className="text-xs text-slate-400 mt-1">
                  Optional destination URL. Renders a &quot;View Details&quot; button in the branded email and notification click destination.
                </p>
              </div>

              {/* Channel Selection */}
              <div className="pt-2 border-t border-slate-100">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-3">
                  Delivery Channels
                </label>
                <div className="space-y-3">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sendInApp}
                      onChange={(e) => setSendInApp(e.target.checked)}
                      className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300"
                    />
                    <div>
                      <p className="text-sm font-semibold text-slate-900">In-App Notifications</p>
                      <p className="text-xs text-slate-500">Persisted in NxtOpp database for recipient accounts.</p>
                    </div>
                  </label>

                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sendEmail}
                      onChange={(e) => setSendEmail(e.target.checked)}
                      className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300"
                    />
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Branded Outbound Email</p>
                      <p className="text-xs text-slate-500">
                        Dispatches branded HTML email via SMTP server ({emailConfig?.configured ? 'Active' : 'Unconfigured'}).
                      </p>
                    </div>
                  </label>
                </div>
              </div>

              {/* Actions */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs text-slate-400">
                  You will review recipient counts and visual preview before sending.
                </span>

                <button
                  type="submit"
                  disabled={previewLoading || !canSend}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white font-semibold text-sm hover:bg-blue-700 focus:ring-2 focus:ring-blue-500 focus:outline-none shadow-sm disabled:opacity-50 transition-colors"
                >
                  {previewLoading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Resolving Audience...
                    </>
                  ) : (
                    <>
                      <Eye className="w-4 h-4" />
                      Preview & Confirm
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Tab 2: History */}
        {activeTab === 'history' && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Past Announcements</h3>
                <p className="text-xs text-slate-500">Immutable audit log records of sent communications.</p>
              </div>
              <span className="text-xs font-semibold text-slate-500">
                Total: {historyMeta.total}
              </span>
            </div>

            {historyLoading && history.length === 0 ? (
              <div className="p-12 text-center text-slate-400 text-sm">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-slate-300" />
                Loading broadcast history...
              </div>
            ) : history.length === 0 ? (
              <div className="p-12 text-center text-slate-400 text-sm">
                <Mail className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                No announcements broadcast yet. Use the New Announcement tab to compose one.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-700">
                  <thead className="bg-slate-50 text-xs uppercase font-bold text-slate-500 border-b border-slate-100">
                    <tr>
                      <th className="px-6 py-3">Date & Time</th>
                      <th className="px-6 py-3">Announcement Title</th>
                      <th className="px-6 py-3">Target Audience</th>
                      <th className="px-6 py-3">In-App Created</th>
                      <th className="px-6 py-3">Email Delivery</th>
                      <th className="px-6 py-3">Sent By</th>
                      <th className="px-6 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {history.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-6 py-4 whitespace-nowrap text-xs text-slate-500">
                          {new Date(item.createdAt).toLocaleString()}
                        </td>
                        <td className="px-6 py-4 font-semibold text-slate-900 max-w-xs truncate">
                          {item.title}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className="inline-block px-2 py-0.5 rounded text-xs font-bold bg-slate-100 text-slate-700">
                            {item.targetAudience}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-xs">
                          {item.inAppCount > 0 ? (
                            <span className="text-emerald-700 font-bold">{item.inAppCount} recipients</span>
                          ) : (
                            <span className="text-slate-400">Skipped</span>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          {item.emailStatus === 'DELIVERED' && (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                              <CheckCircle className="w-3 h-3" /> {item.emailDeliveredCount} Sent
                            </span>
                          )}
                          {item.emailStatus === 'PARTIAL' && (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                              <AlertTriangle className="w-3 h-3" /> {item.emailDeliveredCount} / {item.emailDeliveredCount + item.emailFailedCount}
                            </span>
                          )}
                          {item.emailStatus === 'FAILED' && (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                              <AlertCircle className="w-3 h-3" /> Failed
                            </span>
                          )}
                          {(item.emailStatus === 'DISABLED' || item.emailStatus === 'SKIPPED') && (
                            <span className="text-xs text-slate-400 font-normal">
                              {item.emailStatus === 'DISABLED' ? 'Disabled (No SMTP)' : 'Skipped'}
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-xs text-slate-600">
                          {item.sender?.name || 'Administrator'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right">
                          <button
                            type="button"
                            onClick={() => void handleViewDetails(item.announcementId)}
                            className="text-xs font-semibold text-blue-600 hover:text-blue-800 hover:underline"
                          >
                            Details
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Modal: Preview & Confirmation */}
        {showPreviewModal && previewData && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
              {/* Header */}
              <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                <div className="flex items-center gap-2">
                  <Eye className="w-5 h-5 text-blue-600" />
                  <h3 className="font-bold text-slate-900 text-base">Confirm Broadcast Preview</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPreviewModal(false)}
                  className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Body */}
              <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
                {/* Audience Summary Box */}
                <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-100 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-blue-700 uppercase tracking-wider">Target Recipients</p>
                    <p className="text-lg font-extrabold text-blue-900 mt-0.5">
                      {previewData.recipientCount} Active Users
                    </p>
                    <p className="text-xs text-blue-600">Audience: {previewData.targetAudience}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-medium text-slate-500">Channels Selected</p>
                    <div className="flex gap-1.5 mt-1 justify-end">
                      {sendInApp && (
                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-xs font-bold">
                          In-App ({previewData.recipientCount})
                        </span>
                      )}
                      {sendEmail && (
                        <span
                          className={`px-2 py-0.5 rounded text-xs font-bold ${
                            previewData.emailDeliveryAvailable
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          Email ({previewData.emailDeliveryAvailable ? 'SMTP Ready' : 'Disabled'})
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Sample Recipients */}
                {previewData.sampleRecipients && previewData.sampleRecipients.length > 0 && (
                  <div>
                    <p className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                      Sample Recipients ({previewData.sampleRecipients.length} of {previewData.recipientCount})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {previewData.sampleRecipients.map((r: any) => (
                        <span
                          key={r.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium border border-slate-200"
                        >
                          <span className="font-semibold text-slate-900">{r.name}</span>
                          <span className="text-slate-400">({r.email})</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Preview Tabs: Email vs In-App */}
                <div>
                  <div className="flex border-b border-slate-200 mb-3">
                    <button
                      type="button"
                      onClick={() => setPreviewTab('email')}
                      className={`pb-2 px-3 text-xs font-bold transition-colors ${
                        previewTab === 'email'
                          ? 'border-b-2 border-blue-600 text-blue-600'
                          : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      Branded Email Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewTab('inapp')}
                      className={`pb-2 px-3 text-xs font-bold transition-colors ${
                        previewTab === 'inapp'
                          ? 'border-b-2 border-blue-600 text-blue-600'
                          : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      In-App Card Simulation
                    </button>
                  </div>

                  {previewTab === 'email' ? (
                    <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm bg-slate-50">
                      <div className="p-3 border-b border-slate-200 bg-slate-100 text-xs text-slate-600 flex justify-between">
                        <span><strong>Subject:</strong> {previewData.emailPreview.subject}</span>
                        <span><strong>From:</strong> {previewData.emailPreview.from}</span>
                      </div>
                      <div className="p-4 bg-white">
                        <div
                          className="prose prose-sm max-w-none"
                          dangerouslySetInnerHTML={{ __html: previewData.emailPreview.html }}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 border border-slate-200 rounded-xl bg-white shadow-sm flex items-start gap-3">
                      <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                        <Bell className="w-5 h-5" />
                      </div>
                      <div className="flex-1">
                        <h4 className="font-bold text-slate-900 text-sm">{previewData.inAppPreview.title}</h4>
                        <p className="text-xs text-slate-600 mt-1 whitespace-pre-wrap">{previewData.inAppPreview.message}</p>
                        {previewData.inAppPreview.link && (
                          <div className="mt-2 text-xs font-semibold text-blue-600 flex items-center gap-1">
                            <span>{previewData.inAppPreview.link}</span>
                            <ExternalLink className="w-3 h-3" />
                          </div>
                        )}
                        <span className="text-[10px] text-slate-400 mt-2 block">Just now</span>
                      </div>
                    </div>
                  )}
                </div>

                {!previewData.emailDeliveryAvailable && sendEmail && (
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
                    <Info className="w-4 h-4 shrink-0 text-amber-600" />
                    <span>
                      Notice: SMTP email delivery is disabled in environment. If you proceed, recipients will receive in-app notifications only, and email will be recorded as disabled.
                    </span>
                  </div>
                )}
              </div>

              {/* Footer Actions */}
              <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowPreviewModal(false)}
                  disabled={sending}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 font-semibold text-xs hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSend}
                  disabled={sending}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-600 text-white font-semibold text-xs hover:bg-blue-700 shadow-sm disabled:opacity-50"
                >
                  {sending ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      Transmitting Broadcast...
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      Confirm & Send Broadcast
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Broadcast Result Summary */}
        {showResultModal && sendResult && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150 p-6 space-y-5">
              <div className="text-center">
                <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-3">
                  <CheckCircle className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-slate-900">Broadcast Transmitted</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Announcement was processed across the selected communication channels.
                </p>
              </div>

              {/* Separate Outcome Cards */}
              <div className="space-y-3">
                {/* Channel 1: In-App */}
                <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/50 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Bell className="w-4 h-4 text-emerald-600" />
                    <div>
                      <p className="text-xs font-bold text-emerald-900">In-App Notifications</p>
                      <p className="text-xs text-emerald-700">Persisted in database</p>
                    </div>
                  </div>
                  <span className="font-extrabold text-sm text-emerald-900">
                    {sendResult.inApp.count} Created
                  </span>
                </div>

                {/* Channel 2: Email */}
                <div
                  className={`p-3.5 rounded-xl border flex items-center justify-between ${
                    sendResult.email.status === 'DELIVERED'
                      ? 'border-emerald-200 bg-emerald-50/50'
                      : sendResult.email.status === 'DISABLED' || sendResult.email.status === 'SKIPPED'
                      ? 'border-slate-200 bg-slate-50'
                      : 'border-rose-200 bg-rose-50/50'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Mail className="w-4 h-4 text-slate-600" />
                    <div>
                      <p className="text-xs font-bold text-slate-900">Email Delivery</p>
                      <p className="text-xs text-slate-500">
                        Status: <strong className="uppercase">{sendResult.email.status}</strong>
                      </p>
                    </div>
                  </div>
                  <span className="font-bold text-xs text-slate-700">
                    {sendResult.email.deliveredCount} Sent ({sendResult.email.failedCount} Failed)
                  </span>
                </div>
              </div>

              {sendResult.email.message && (
                <p className="text-xs text-slate-500 italic bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                  {sendResult.email.message}
                </p>
              )}

              <button
                type="button"
                onClick={() => {
                  setShowResultModal(false);
                  setActiveTab('history');
                }}
                className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-semibold text-xs hover:bg-slate-800 transition-colors"
              >
                Close & View History
              </button>
            </div>
          </div>
        )}

        {/* Drawer: Detailed Inspection */}
        {selectedDetail && (
          <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900/40 backdrop-blur-xs flex justify-end">
            <div className="bg-white w-full max-w-md h-full shadow-2xl p-6 overflow-y-auto space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h3 className="font-bold text-slate-900 text-base">Announcement Details</h3>
                  <p className="text-xs text-slate-500">Audit ID: {selectedDetail.announcementId.substring(0, 12)}...</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDetail(null)}
                  className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase">Subject</label>
                  <p className="text-sm font-bold text-slate-900 mt-0.5">{selectedDetail.title}</p>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase">Target Audience</label>
                  <p className="text-sm font-semibold text-blue-700 mt-0.5">{selectedDetail.targetAudience}</p>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase">Sent At</label>
                  <p className="text-xs text-slate-700 mt-0.5">{new Date(selectedDetail.createdAt).toLocaleString()}</p>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase">Sent By</label>
                  <p className="text-xs text-slate-700 mt-0.5">{selectedDetail.actor?.name || 'Administrator'} ({selectedDetail.actor?.email})</p>
                </div>

                <div className="border-t border-slate-100 pt-4">
                  <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">Delivery Outcomes</h4>
                  <div className="space-y-2">
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs flex justify-between">
                      <span className="font-medium text-slate-600">In-App Notifications:</span>
                      <strong className="text-slate-900">{selectedDetail.inApp?.count || 0} Created</strong>
                    </div>

                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs flex justify-between">
                      <span className="font-medium text-slate-600">Email Status:</span>
                      <strong className="text-slate-900">{selectedDetail.email?.status}</strong>
                    </div>

                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs flex justify-between">
                      <span className="font-medium text-slate-600">Emails Sent / Failed:</span>
                      <strong className="text-slate-900">
                        {selectedDetail.email?.deliveredCount || 0} Sent / {selectedDetail.email?.failedCount || 0} Failed
                      </strong>
                    </div>
                  </div>
                </div>

                {selectedDetail.email?.errors && selectedDetail.email.errors.length > 0 && (
                  <div className="border-t border-slate-100 pt-4">
                    <h4 className="text-xs font-bold text-rose-700 uppercase tracking-wider mb-2">Delivery Errors</h4>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {selectedDetail.email.errors.map((err: any, idx: number) => (
                        <div key={idx} className="p-2 rounded bg-rose-50 border border-rose-200 text-[11px] text-rose-900">
                          <strong>{err.recipient}:</strong> {err.error}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

AdminAnnouncementsPage.getLayout = function getLayout(page: React.ReactElement) {
  return <AdminLayout>{page}</AdminLayout>;
};
