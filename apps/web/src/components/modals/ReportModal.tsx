import React, { useState } from 'react';
import { DiscoveryPostDto, ReportReason } from '@nxtopp/shared';
import { ApiClient } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { X, Flag, CheckCircle2, AlertCircle } from 'lucide-react';

interface ReportModalProps {
  post: DiscoveryPostDto;
  isOpen: boolean;
  onClose: () => void;
}

const REPORT_REASONS: { reason: ReportReason; label: string; desc: string }[] = [
  { reason: ReportReason.INCORRECT_INFO, label: 'Incorrect Information', desc: 'Eligibility, dates, or terms mismatch the official source' },
  { reason: ReportReason.SUSPICIOUS_MISLEADING, label: 'Suspicious / Scam / Fraud', desc: 'Asking for payments, crypto, or looks deceptive' },
  { reason: ReportReason.EXPIRED, label: 'Expired / Closed', desc: 'Deadline passed or program is no longer accepting applications' },
  { reason: ReportReason.DUPLICATE, label: 'Duplicate Discovery', desc: 'Already posted earlier on NxtOpp' },
  { reason: ReportReason.BROKEN_LINK, label: 'Broken or unreachable link', desc: '404 error or domain suspended' },
  { reason: ReportReason.OTHER, label: 'Other violation', desc: 'Does not belong on student discovery platform' }
];

export const ReportModal: React.FC<ReportModalProps> = ({ post, isOpen, onClose }) => {
  const { user } = useAuth();
  const [selectedReason, setSelectedReason] = useState<ReportReason>(ReportReason.INCORRECT_INFO);
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setError('Please log in to submit a report');
      return;
    }
    if (!description.trim()) {
      setError('Please provide a reason description');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await ApiClient.reportPost(post.id, {
        reason: selectedReason,
        description: description.trim()
      });

      if (res.success) {
        setSuccess(true);
        setTimeout(() => {
          onClose();
        }, 1500);
      } else {
        setError(res.error?.message || 'Failed to submit report');
      }
    } catch {
      setError('Network error occurred');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-3xl shadow-modal max-w-lg w-full overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="p-5 bg-red-50/60 border-b border-red-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-red-100 text-red-700 rounded-xl">
              <Flag className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Report Opportunity</h3>
              <p className="text-xs text-slate-500 truncate max-w-xs">{post.title}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        {success ? (
          <div className="p-8 text-center space-y-3">
            <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
            <h4 className="font-bold text-slate-900 text-base">Report Submitted</h4>
            <p className="text-xs text-slate-600 leading-relaxed max-w-sm mx-auto">
              Our moderation team and ambassadors will review this discovery promptly.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2">Why are you reporting this?</label>
              <div className="grid grid-cols-1 gap-2 max-h-48 overflow-y-auto pr-1">
                {REPORT_REASONS.map((r) => (
                  <label
                    key={r.reason}
                    className={`flex items-start gap-3 p-2.5 rounded-xl border cursor-pointer transition-all ${
                      selectedReason === r.reason
                        ? 'bg-red-50/50 border-red-400 text-slate-900 font-medium'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="reportReason"
                      value={r.reason}
                      checked={selectedReason === r.reason}
                      onChange={() => setSelectedReason(r.reason)}
                      className="mt-0.5 text-red-600 focus:ring-red-600"
                    />
                    <div className="text-xs">
                      <div className="font-semibold text-slate-900">{r.label}</div>
                      <div className="text-[11px] text-slate-500">{r.desc}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Description of issue <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={3}
                required
                placeholder="Explain what is misleading, incorrect, or broken..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-red-500 focus:outline-none resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl shadow-sm transition-all"
              >
                {loading ? 'Submitting...' : 'Submit Report'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

