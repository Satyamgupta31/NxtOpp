import React, { useEffect, useState } from 'react';
import { ApiClient } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ExternalLink,
  Clock,
  FileText,
  AlertTriangle,
  History,
  CheckSquare,
  MessageSquare
} from 'lucide-react';
import { format } from 'date-fns';

export default function AmbassadorPortal() {
  const { user, role } = useAuth();
  const [activeTab, setActiveTab] = useState<'queue' | 'updates' | 'reports' | 'history'>('queue');
  const [reviewQueue, setReviewQueue] = useState<any[]>([]);
  const [updateRequests, setUpdateRequests] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [myReviews, setMyReviews] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  // Active Review State
  const [selectedSubmission, setSelectedSubmission] = useState<any | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [checklist, setChecklist] = useState({
    sourceVerified: true,
    deadlineAccurate: true,
    eligibilityClear: true,
    noDuplicateFound: true,
    contentLegitimate: true
  });
  const [actionInProgress, setActionInProgress] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [queueRes, updatesRes, reportsRes, historyRes] = await Promise.all([
        ApiClient.getAmbassadorReviewQueue(),
        ApiClient.getAmbassadorUpdateRequests(),
        ApiClient.getAmbassadorReports(),
        ApiClient.getMyReviews()
      ]);

      if (queueRes.success && queueRes.data) setReviewQueue(queueRes.data);
      if (updatesRes.success && updatesRes.data) setUpdateRequests(updatesRes.data);
      if (reportsRes.success && reportsRes.data) setReports(reportsRes.data);
      if (historyRes.success && historyRes.data) setMyReviews(historyRes.data);
    } catch (e) {
      console.error('Failed to load ambassador data:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (role === 'AMBASSADOR' || role === 'ADMIN') {
      loadData();
    }
  }, [role]);

  if (role !== 'AMBASSADOR' && role !== 'ADMIN') {
    return (
      <div className="max-w-md mx-auto my-20 p-8 bg-white rounded-2xl border border-slate-200 text-center space-y-4 shadow-sm">
        <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-bold text-slate-900">Ambassador Access Required</h2>
        <p className="text-xs text-slate-500 leading-relaxed">
          The verification queue is reserved for authorized Campus Ambassadors. Switch to an Ambassador persona in the top navigation bar to evaluate this module.
        </p>
      </div>
    );
  }

  const handleApprove = async () => {
    if (!selectedSubmission) return;
    setActionInProgress(true);
    try {
      const res = await ApiClient.approveSubmission(selectedSubmission.id, {
        notes: reviewNotes || 'Source verified against primary institutional domain.',
        checklist
      });
      if (res.success) {
        setSelectedSubmission(null);
        setReviewNotes('');
        loadData();
      }
    } catch (e) {
      console.error('Approval failed:', e);
    } finally {
      setActionInProgress(false);
    }
  };

  const handleReject = async () => {
    if (!selectedSubmission || !reviewNotes.trim()) {
      alert('Please provide a constructive rationale for rejection in the reviewer notes.');
      return;
    }
    setActionInProgress(true);
    try {
      const res = await ApiClient.rejectSubmission(selectedSubmission.id, reviewNotes.trim());
      if (res.success) {
        setSelectedSubmission(null);
        setReviewNotes('');
        loadData();
      }
    } catch (e) {
      console.error('Rejection failed:', e);
    } finally {
      setActionInProgress(false);
    }
  };

  const handleRequestChanges = async () => {
    if (!selectedSubmission || !reviewNotes.trim()) {
      alert('Please specify the required updates or missing sources for the submitter.');
      return;
    }
    setActionInProgress(true);
    try {
      const res = await ApiClient.requestChanges(selectedSubmission.id, reviewNotes.trim());
      if (res.success) {
        setSelectedSubmission(null);
        setReviewNotes('');
        loadData();
      }
    } catch (e) {
      console.error('Request changes failed:', e);
    } finally {
      setActionInProgress(false);
    }
  };

  const handleReviewUpdate = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    try {
      await ApiClient.reviewUpdateSuggestion(id, {
        status,
        applyChanges: status === 'APPROVED'
      });
      loadData();
    } catch (e) {
      console.error('Failed to review update:', e);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Portal Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200 text-xs font-bold mb-2">
            <ShieldCheck className="w-3.5 h-3.5" /> Campus Ambassador Portal
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Moderation & Verification Console
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Review crowd-sourced submissions, verify primary URLs, and govern community quality.
          </p>
        </div>

        {/* Tab Navigation */}
        <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
          <button
            onClick={() => setActiveTab('queue')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'queue' ? 'bg-white text-navy shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Review Queue ({reviewQueue.length})
          </button>
          <button
            onClick={() => setActiveTab('updates')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'updates' ? 'bg-white text-navy shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Update Suggestions ({updateRequests.length})
          </button>
          <button
            onClick={() => setActiveTab('reports')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'reports' ? 'bg-white text-navy shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Reports ({reports.length})
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'history' ? 'bg-white text-navy shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            My Activity
          </button>
        </div>
      </div>

      {/* Main Tab Content */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 bg-slate-100 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : activeTab === 'queue' ? (
        <div className="space-y-6">
          {reviewQueue.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3 max-w-md mx-auto shadow-sm">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
              <h3 className="text-lg font-bold text-slate-900">Review Queue is Clear!</h3>
              <p className="text-xs text-slate-500">
                All submitted opportunities have been verified and processed. Great job!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {reviewQueue.map((post) => (
                <div
                  key={post.id}
                  className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4 flex flex-col justify-between hover:border-teal-400 transition-all"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded">
                        {post.type.replace('_', ' ')}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        Submitted {format(new Date(post.createdAt), 'dd MMM yyyy')}
                      </span>
                    </div>

                    <h3 className="text-lg font-bold text-slate-900 leading-snug">
                      {post.title}
                    </h3>

                    <div className="text-xs text-slate-600 space-y-1">
                      <div><span className="font-semibold text-slate-500">Organizer:</span> {post.organizer}</div>
                      <div>
                        <span className="font-semibold text-slate-500">Source:</span>{' '}
                        <a
                          href={post.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-teal-600 hover:underline font-medium inline-flex items-center gap-1"
                        >
                          {post.sourceUrl} <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                      {post.deadline && (
                        <div>
                          <span className="font-semibold text-slate-500">Deadline:</span>{' '}
                          {format(new Date(post.deadline), 'dd MMMM yyyy')}
                        </div>
                      )}
                    </div>

                    <p className="text-xs text-slate-600 line-clamp-3 bg-slate-50 p-3 rounded-xl border border-slate-100">
                      {post.description}
                    </p>

                    {/* Duplicate Candidate Warning */}
                    {post.hasDuplicateWarning && (
                      <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900 space-y-1">
                        <div className="font-bold flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                          Potential Duplicate Match Detected
                        </div>
                        <div className="text-[11px] text-amber-800">
                          {post.duplicateMatches?.[0]?.title} ({Math.round(post.duplicateMatches?.[0]?.similarityScore * 100)}% match)
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs text-slate-400">
                      Author: {post.submittedBy?.name || 'Student'}
                    </span>
                    <button
                      onClick={() => {
                        setSelectedSubmission(post);
                        setReviewNotes('');
                      }}
                      className="bg-navy hover:bg-navy-800 text-white font-bold px-4 py-2 rounded-xl text-xs transition-all"
                    >
                      Inspect & Review
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : activeTab === 'updates' ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm divide-y divide-slate-100">
          {updateRequests.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">No pending update requests.</div>
          ) : (
            updateRequests.map((req) => (
              <div key={req.id} className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-2 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="bg-amber-50 text-amber-800 font-bold px-2 py-0.5 rounded text-xs">
                      {req.type}
                    </span>
                    <span className="text-xs text-slate-400">
                      Suggested on {format(new Date(req.createdAt), 'dd MMM yyyy')}
                    </span>
                  </div>
                  <h4 className="text-base font-bold text-slate-900">
                    Post: {req.post?.title || 'Discovery'}
                  </h4>
                  <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    "{req.description}"
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleReviewUpdate(req.id, 'APPROVED')}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-lg text-xs"
                  >
                    Accept & Apply
                  </button>
                  <button
                    onClick={() => handleReviewUpdate(req.id, 'REJECTED')}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-4 py-2 rounded-lg text-xs"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : activeTab === 'reports' ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm divide-y divide-slate-100">
          {reports.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">No active reports filed by students.</div>
          ) : (
            reports.map((rep) => (
              <div key={rep.id} className="p-6 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="bg-rose-50 text-rose-700 font-bold px-2 py-0.5 rounded text-xs">
                    {rep.reason}
                  </span>
                  <span className="text-xs text-slate-400">
                    {format(new Date(rep.createdAt), 'dd MMM yyyy')}
                  </span>
                </div>
                <h4 className="font-bold text-slate-900 text-sm">
                  Flagged Post: {rep.post?.title}
                </h4>
                <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg">
                  "{rep.description}"
                </p>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6 shadow-sm">
          <div className="flex items-center gap-4 border-b border-slate-100 pb-4">
            <div>
              <div className="text-2xl font-extrabold text-slate-900">
                {myReviews?.totalVerifications || 0}
              </div>
              <div className="text-xs text-slate-500 font-medium">Verified Discoveries Published</div>
            </div>
          </div>

          <div className="space-y-3 divide-y divide-slate-100">
            {myReviews?.reviews?.map((r: any) => (
              <div key={r.id} className="pt-3 flex items-center justify-between text-xs">
                <div>
                  <span className="font-bold text-slate-900">{r.post?.title}</span>
                  <span className="text-slate-400 ml-2">({format(new Date(r.createdAt), 'dd MMM yyyy')})</span>
                </div>
                <span className={`font-bold px-2 py-0.5 rounded ${
                  r.action === 'APPROVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                }`}>
                  {r.action}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Review Inspection Modal */}
      {selectedSubmission && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 sm:p-8 space-y-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                  {selectedSubmission.type.replace('_', ' ')}
                </span>
                <h3 className="text-xl font-bold text-slate-900 mt-1">
                  {selectedSubmission.title}
                </h3>
              </div>
              <button
                onClick={() => setSelectedSubmission(null)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                ✕
              </button>
            </div>

            {/* Source Verification Box */}
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 space-y-2 text-xs">
              <div className="font-bold text-blue-900">Primary Source Verification Link</div>
              <a
                href={selectedSubmission.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="text-blue-700 font-semibold hover:underline flex items-center gap-1.5 break-all"
              >
                {selectedSubmission.sourceUrl} <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
              <div className="text-blue-600 text-[11px]">
                Click to open and confirm the original dates, organizers, and eligibility on the host website.
              </div>
            </div>

            {/* 5-Point Verification Checklist */}
            <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
              <div className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                5-Point Verification Checklist
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {[
                  { key: 'sourceVerified', label: 'Primary source verified on host domain' },
                  { key: 'deadlineAccurate', label: 'Application deadline is accurate' },
                  { key: 'eligibilityClear', label: 'Eligibility requirements are clear' },
                  { key: 'noDuplicateFound', label: 'No existing duplicate in database' },
                  { key: 'contentLegitimate', label: 'Legitimate academic/career value' }
                ].map((item) => (
                  <label key={item.key} className="flex items-center gap-2 text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={(checklist as any)[item.key]}
                      onChange={(e) =>
                        setChecklist({ ...checklist, [item.key]: e.target.checked })
                      }
                      className="rounded text-teal-600 focus:ring-teal-500"
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Reviewer Feedback / Notes */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Reviewer Notes & Verification Provenance
              </label>
              <textarea
                rows={3}
                placeholder="Add verification notes (e.g. 'Source confirmed on official university portal. Registration link verified.')..."
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white"
              />
            </div>

            {/* Action Bar */}
            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleReject}
                disabled={actionInProgress}
                className="bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold px-4 py-2.5 rounded-xl text-xs border border-rose-200 transition-all disabled:opacity-50"
              >
                Reject Submission
              </button>
              <button
                type="button"
                onClick={handleRequestChanges}
                disabled={actionInProgress}
                className="bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold px-4 py-2.5 rounded-xl text-xs border border-blue-200 transition-all disabled:opacity-50"
              >
                Request Changes
              </button>
              <button
                type="button"
                onClick={handleApprove}
                disabled={actionInProgress}
                className="bg-teal-500 hover:bg-teal-600 text-navy-950 font-bold px-6 py-2.5 rounded-xl text-xs transition-all shadow-md disabled:opacity-50"
              >
                {actionInProgress ? 'Publishing...' : 'Approve & Publish Live'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

