import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { ApiClient } from '../../lib/api';
import { DiscoveryPostDto, POST_TYPE_LABELS, PLATFORM_DISCLAIMER } from '@nxtopp/shared';
import { VerifiedBadge } from '../../components/common/VerifiedBadge';
import { SuggestUpdateModal } from '../../components/modals/SuggestUpdateModal';
import { ReportModal } from '../../components/modals/ReportModal';
import { useAuth } from '../../lib/auth-context';
import {
  Calendar,
  MapPin,
  ExternalLink,
  Bookmark,
  Share2,
  Flag,
  RefreshCw,
  Building2,
  Clock,
  ShieldCheck,
  CheckCircle2,
  ArrowLeft,
  Tag,
  AlertCircle
} from 'lucide-react';
import { format, differenceInDays } from 'date-fns';
import Link from 'next/link';

export default function DiscoveryDetailPage() {
  const router = useRouter();
  const { id } = router.query;
  const { user } = useAuth();

  const [post, setPost] = useState<DiscoveryPostDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSaved, setIsSaved] = useState(false);
  const [copied, setCopied] = useState(false);

  // Modals
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);

  const fetchPost = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await ApiClient.getPostById(String(id));
      if (res.success && res.data) {
        setPost(res.data);
        setIsSaved(Boolean(res.data.isSaved));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPost();
  }, [id]);

  const toggleSave = async () => {
    if (!user) {
      alert('Please log in to save opportunities');
      return;
    }
    if (!post) return;

    const nextState = !isSaved;
    setIsSaved(nextState);
    if (nextState) {
      await ApiClient.savePost(post.id);
    } else {
      await ApiClient.unsavePost(post.id);
    }
  };

  const handleShare = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <div className="w-8 h-8 border-4 border-blue-800 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-xs text-slate-500">Loading verified opportunity details...</p>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <AlertCircle className="w-12 h-12 text-slate-400 mx-auto" />
        <h2 className="text-lg font-bold text-slate-800">Opportunity not found</h2>
        <p className="text-xs text-slate-500">
          This post may have been removed or is pending verification by our ambassadors.
        </p>
        <Link
          href="/explore"
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-900 rounded-xl text-xs font-bold"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Explore
        </Link>
      </div>
    );
  }

  const daysLeft = post.deadline ? differenceInDays(new Date(post.deadline), new Date()) : null;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Back button */}
      <div>
        <button
          onClick={() => router.back()}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
      </div>

      {/* Main Content Card */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card overflow-hidden">
        {/* Verification Provenance Banner */}
        {post.verification ? (
          <div className="p-4 sm:p-5 bg-emerald-50/80 border-b border-emerald-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3">
              <div className="p-2 bg-emerald-600 text-white rounded-xl shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-emerald-900 uppercase tracking-wider">
                    Verified Opportunity
                  </span>
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                </div>
                <p className="text-xs text-emerald-800 font-medium">
                  Source checked by{' '}
                  <strong>{post.verification.ambassador?.name || 'Campus Ambassador'}</strong>
                  {post.verification.ambassador?.profile?.institution && (
                    <span> ({post.verification.ambassador.profile.institution.name})</span>
                  )}
                  {' • '}
                  Last verified:{' '}
                  <strong>{format(new Date(post.verification.lastCheckedAt), 'dd MMMM yyyy')}</strong>
                </p>
              </div>
            </div>

            {post.verification.checklist && (
              <div className="text-[11px] text-emerald-800 bg-emerald-100/70 px-3 py-1.5 rounded-xl border border-emerald-300/60 font-medium">
                ✓ Source & Eligibility Authenticated
              </div>
            )}
          </div>
        ) : (
          <div className="p-4 bg-amber-50 border-b border-amber-200 flex items-center gap-2 text-xs font-semibold text-amber-900">
            <Clock className="w-4 h-4 text-amber-700" />
            <span>This submission is currently under review by our campus ambassador network.</span>
          </div>
        )}

        {/* Post Core Details */}
        <div className="p-6 sm:p-8 space-y-6">
          {/* Tags & Action Row */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-900 border border-blue-200">
                {POST_TYPE_LABELS[post.type] || post.type}
              </span>
              <span className="px-3 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                {post.mode === 'ONLINE' ? '🌐 Online' : post.mode === 'HYBRID' ? '⚡ Hybrid' : '📍 In-Person'}
              </span>
              {post.category && (
                <span className="px-3 py-1 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-100">
                  {post.category.name}
                </span>
              )}
            </div>

            {/* Save & Share */}
            <div className="flex items-center gap-2">
              <button
                onClick={toggleSave}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                  isSaved
                    ? 'bg-blue-50 border-blue-300 text-blue-700'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-blue-700 text-blue-700' : ''}`} />
                <span>{isSaved ? 'Saved' : 'Save'}</span>
              </button>

              <button
                onClick={handleShare}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-all"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>{copied ? 'Link Copied!' : 'Share'}</span>
              </button>
            </div>
          </div>

          {/* Title */}
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight">
            {post.title}
          </h1>

          {/* Organizer & Meta */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-100 text-xs">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-slate-500 shrink-0" />
              <div>
                <span className="text-[10px] text-slate-400 block font-medium">ORGANIZER</span>
                <span className="font-bold text-slate-800">{post.organizer}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-slate-500 shrink-0" />
              <div>
                <span className="text-[10px] text-slate-400 block font-medium">LOCATION</span>
                <span className="font-bold text-slate-800">{post.location || 'Online / Global'}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-slate-500 shrink-0" />
              <div>
                <span className="text-[10px] text-slate-400 block font-medium">APPLICATION DEADLINE</span>
                <span className="font-bold text-slate-800">
                  {post.deadline ? format(new Date(post.deadline), 'dd MMM yyyy') : 'Rolling / No deadline'}
                </span>
                {daysLeft !== null && daysLeft >= 0 && (
                  <span className="text-[10px] text-red-600 block font-semibold">
                    ({daysLeft} days remaining)
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Description */}
          <div className="space-y-3 pt-2">
            <h3 className="font-bold text-sm text-slate-900 uppercase tracking-wider text-xs">
              About this Opportunity
            </h3>
            <div className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
              {post.description}
            </div>
          </div>

          {/* Eligibility Requirements */}
          {post.eligibility && (
            <div className="p-4 bg-blue-50/50 rounded-2xl border border-blue-100 space-y-1.5">
              <h4 className="font-bold text-xs text-blue-900 uppercase tracking-wider">
                Eligibility & Target Audience
              </h4>
              <p className="text-xs text-slate-700 leading-relaxed">{post.eligibility}</p>
            </div>
          )}

          {/* Tags */}
          {post.tags && post.tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-2">
              <Tag className="w-3.5 h-3.5 text-slate-400 mr-1" />
              {post.tags.map((t, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-600 text-xs font-medium"
                >
                  #{t}
                </span>
              ))}
            </div>
          )}

          {/* Official Source & CTA */}
          <div className="pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="space-y-0.5 text-center sm:text-left">
              <span className="text-xs text-slate-500">Official verified link:</span>
              <p className="text-xs font-mono text-slate-700 truncate max-w-sm">{post.sourceUrl}</p>
            </div>

            <a
              href={post.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-[#173B8F] hover:bg-[#0B1F44] text-white font-bold text-sm shadow-sm transition-all"
            >
              <span>Visit Official Source</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>

        {/* Bottom Mandatory Disclaimer & Community Feedback */}
        <div className="p-5 bg-slate-50 border-t border-slate-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs">
          <div className="text-slate-500 max-w-lg leading-relaxed">
            <strong className="text-slate-700">Notice:</strong> {PLATFORM_DISCLAIMER}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setUpdateModalOpen(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold"
            >
              <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
              <span>Suggest Update</span>
            </button>

            <button
              onClick={() => setReportModalOpen(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 text-xs font-semibold"
            >
              <Flag className="w-3.5 h-3.5 text-red-500" />
              <span>Report</span>
            </button>
          </div>
        </div>
      </div>

      {/* Modals */}
      <SuggestUpdateModal
        post={post}
        isOpen={updateModalOpen}
        onClose={() => setUpdateModalOpen(false)}
        onSuccess={fetchPost}
      />
      <ReportModal
        post={post}
        isOpen={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
      />
    </div>
  );
}

