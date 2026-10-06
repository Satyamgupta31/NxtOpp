import React, { useEffect, useState } from 'react';
import { ApiClient } from '../lib/api';
import { DiscoveryPostDto, PostStatus } from '@nxtopp/shared';
import { useAuth } from '../lib/auth-context';
import Link from 'next/link';
import {
  Clock,
  CheckCircle2,
  AlertCircle,
  XCircle,
  Edit3,
  ExternalLink,
  PlusCircle,
  RefreshCw,
  MessageSquare
} from 'lucide-react';
import { format } from 'date-fns';

export default function ContributionsPage() {
  const { user } = useAuth();
  const [submissions, setSubmissions] = useState<DiscoveryPostDto[]>([]);
  const [loading, setLoading] = useState(true);

  // Edit/Resubmit Modal
  const [editingPost, setEditingPost] = useState<DiscoveryPostDto | null>(null);
  const [editDescription, setEditDescription] = useState('');
  const [resubmitting, setResubmitting] = useState(false);

  const fetchSubmissions = async () => {
    try {
      const res = await ApiClient.getMySubmissions();
      if (res.success && res.data) {
        setSubmissions(res.data);
      }
    } catch (e) {
      console.error('Failed to load submissions:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubmissions();
  }, [user]);

  const handleOpenEdit = (post: DiscoveryPostDto) => {
    setEditingPost(post);
    setEditDescription(post.description);
  };

  const handleResubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPost || !editDescription.trim()) return;

    setResubmitting(true);
    try {
      const res = await ApiClient.updatePost(editingPost.id, {
        description: editDescription.trim()
      });
      if (res.success) {
        setEditingPost(null);
        fetchSubmissions();
      }
    } catch (err) {
      console.error('Failed to resubmit:', err);
    } finally {
      setResubmitting(false);
    }
  };

  const renderStatusBadge = (status: PostStatus | string) => {
    switch (status) {
      case 'APPROVED':
        return (
          <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-full text-xs font-bold">
            <CheckCircle2 className="w-3.5 h-3.5" /> Published
          </span>
        );
      case 'PENDING_REVIEW':
        return (
          <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-800 px-2.5 py-1 rounded-full text-xs font-bold">
            <Clock className="w-3.5 h-3.5" /> Pending Review
          </span>
        );
      case 'CHANGES_REQUESTED':
        return (
          <span className="inline-flex items-center gap-1 bg-blue-100 text-blue-800 px-2.5 py-1 rounded-full text-xs font-bold">
            <AlertCircle className="w-3.5 h-3.5" /> Changes Requested
          </span>
        );
      case 'REJECTED':
        return (
          <span className="inline-flex items-center gap-1 bg-rose-100 text-rose-800 px-2.5 py-1 rounded-full text-xs font-bold">
            <XCircle className="w-3.5 h-3.5" /> Rejected
          </span>
        );
      default:
        return (
          <span className="bg-slate-100 text-slate-700 px-2.5 py-1 rounded-full text-xs font-bold">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            My Submissions & Moderation History
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Track verification progress and resubmit updates requested by campus ambassadors.
          </p>
        </div>
        <Link
          href="/contribute"
          className="inline-flex items-center gap-2 bg-teal-500 hover:bg-teal-600 text-navy-950 font-bold px-5 py-2.5 rounded-xl text-xs transition-all shadow-sm"
        >
          <PlusCircle className="w-4 h-4" /> Submit Another
        </Link>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 bg-slate-100 animate-pulse rounded-xl" />
          ))}
        </div>
      ) : submissions.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-4 max-w-md mx-auto shadow-sm">
          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <PlusCircle className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">No Contributions Yet</h3>
          <p className="text-xs text-slate-500 leading-relaxed">
            Help fellow students discover hackathons, research positions, and fellowships by submitting opportunities you find.
          </p>
          <Link
            href="/contribute"
            className="inline-flex items-center gap-2 bg-teal-500 hover:bg-teal-600 text-navy-950 font-bold px-5 py-2.5 rounded-lg text-xs transition-all"
          >
            Submit an Opportunity
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden divide-y divide-slate-100">
          {submissions.map((post) => (
            <div key={post.id} className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-6 hover:bg-slate-50/50 transition-colors">
              <div className="space-y-2 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                    {post.type.replace('_', ' ')}
                  </span>
                  {renderStatusBadge(post.status)}
                  <span className="text-xs text-slate-400">
                    Submitted on {format(new Date(post.createdAt), 'dd MMMM yyyy')}
                  </span>
                </div>

                <h3 className="text-lg font-bold text-slate-900">
                  {post.title}
                </h3>

                <p className="text-xs text-slate-500 line-clamp-2">
                  {post.description}
                </p>

                {/* Reviewer comments for changes or rejection */}
                {post.reviews && post.reviews.length > 0 && (
                  <div className="bg-slate-50 rounded-lg p-3 border border-slate-200 text-xs space-y-1 mt-2">
                    <div className="flex items-center gap-1.5 font-bold text-slate-700">
                      <MessageSquare className="w-3.5 h-3.5 text-blue-500" />
                      Ambassador Feedback ({post.reviews[0].reviewer?.name || 'Campus Ambassador'}):
                    </div>
                    <p className="text-slate-600 italic">"{post.reviews[0].comments}"</p>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-3 shrink-0">
                {post.status === 'CHANGES_REQUESTED' && (
                  <button
                    onClick={() => handleOpenEdit(post)}
                    className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold px-4 py-2 rounded-lg text-xs transition-all shadow-sm"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit & Resubmit
                  </button>
                )}

                {post.status === 'APPROVED' && (
                  <Link
                    href={`/discoveries/${post.id}`}
                    className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold px-4 py-2 rounded-lg text-xs transition-all"
                  >
                    View Live Post <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit & Resubmit Modal */}
      {editingPost && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900">
              Resubmit: {editingPost.title}
            </h3>
            <p className="text-xs text-slate-500">
              Update the description and required details requested by the reviewer. Resubmission will move the opportunity back to the review queue.
            </p>

            <form onSubmit={handleResubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Updated Description / Source Information
                </label>
                <textarea
                  rows={6}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  required
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingPost(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resubmitting}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-5 py-2 rounded-lg text-xs transition-all shadow-md disabled:opacity-50"
                >
                  {resubmitting ? 'Submitting Revision...' : 'Resubmit for Review'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
