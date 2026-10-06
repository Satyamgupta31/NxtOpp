import React, { useState } from 'react';
import { DiscoveryPostDto, UpdateSuggestionType } from '@nxtopp/shared';
import { ApiClient } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { X, RefreshCw, CheckCircle2, AlertCircle } from 'lucide-react';

interface SuggestUpdateModalProps {
  post: DiscoveryPostDto;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const UPDATE_TYPES: { type: UpdateSuggestionType; label: string; desc: string }[] = [
  { type: UpdateSuggestionType.DEADLINE_CHANGED, label: 'Deadline changed / extended', desc: 'Application or registration deadline has updated' },
  { type: UpdateSuggestionType.REGISTRATION_CLOSED, label: 'Registration closed early', desc: 'Seats are full or portal closed' },
  { type: UpdateSuggestionType.ELIGIBILITY_CHANGED, label: 'Eligibility criteria updated', desc: 'New batch or qualification rules' },
  { type: UpdateSuggestionType.LINK_BROKEN, label: 'Official link broken / 404', desc: 'New application URL is available' },
  { type: UpdateSuggestionType.EVENT_CANCELLED, label: 'Event or opportunity cancelled', desc: 'Organizer postponed or cancelled the event' },
  { type: UpdateSuggestionType.INCORRECT_INFO, label: 'Incorrect detail / Typo', desc: 'Stipend, dates, or organizer details mismatch' },
  { type: UpdateSuggestionType.OTHER, label: 'Other correction', desc: 'Any other relevant update' }
];

export const SuggestUpdateModal: React.FC<SuggestUpdateModalProps> = ({
  post,
  isOpen,
  onClose,
  onSuccess
}) => {
  const { user } = useAuth();
  const [selectedType, setSelectedType] = useState<UpdateSuggestionType>(UpdateSuggestionType.DEADLINE_CHANGED);
  const [description, setDescription] = useState('');
  const [newDeadline, setNewDeadline] = useState('');
  const [newSourceUrl, setNewSourceUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setError('Please log in to suggest updates');
      return;
    }
    if (!description.trim()) {
      setError('Please provide details for the update');
      return;
    }

    setLoading(true);
    setError(null);

    const proposedChanges: Record<string, any> = {};
    if (selectedType === UpdateSuggestionType.DEADLINE_CHANGED && newDeadline) {
      proposedChanges.deadline = new Date(newDeadline).toISOString();
    }
    if (selectedType === UpdateSuggestionType.LINK_BROKEN && newSourceUrl) {
      proposedChanges.sourceUrl = newSourceUrl;
    }

    try {
      const res = await ApiClient.suggestUpdate(post.id, {
        type: selectedType,
        description: description.trim(),
        proposedChanges: Object.keys(proposedChanges).length > 0 ? proposedChanges : undefined
      });

      if (res.success) {
        setSuccess(true);
        setTimeout(() => {
          onSuccess?.();
          onClose();
        }, 1500);
      } else {
        setError(res.error?.message || 'Failed to submit update suggestion');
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
        <div className="p-5 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-blue-50 text-blue-800 rounded-xl">
              <RefreshCw className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Suggest an Update</h3>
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
            <h4 className="font-bold text-slate-900 text-base">Update Suggested!</h4>
            <p className="text-xs text-slate-600 leading-relaxed max-w-sm mx-auto">
              Thank you for keeping the community discovery accurate. An ambassador will review your update shortly.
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
              <label className="block text-xs font-bold text-slate-700 mb-2">What changed?</label>
              <div className="grid grid-cols-1 gap-2 max-h-48 overflow-y-auto pr-1">
                {UPDATE_TYPES.map((t) => (
                  <label
                    key={t.type}
                    className={`flex items-start gap-3 p-2.5 rounded-xl border cursor-pointer transition-all ${
                      selectedType === t.type
                        ? 'bg-blue-50/60 border-blue-500/80 text-slate-900 font-medium'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="updateType"
                      value={t.type}
                      checked={selectedType === t.type}
                      onChange={() => setSelectedType(t.type)}
                      className="mt-0.5 text-blue-800 focus:ring-blue-800"
                    />
                    <div className="text-xs">
                      <div className="font-semibold text-slate-900">{t.label}</div>
                      <div className="text-[11px] text-slate-500">{t.desc}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {selectedType === UpdateSuggestionType.DEADLINE_CHANGED && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">New Extended Deadline</label>
                <input
                  type="date"
                  value={newDeadline}
                  onChange={(e) => setNewDeadline(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>
            )}

            {selectedType === UpdateSuggestionType.LINK_BROKEN && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">New Official Working Link</label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={newSourceUrl}
                  onChange={(e) => setNewSourceUrl(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Details / Official Source Proof <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={3}
                required
                placeholder="Explain the correction and where you found the updated information..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-600 focus:outline-none resize-none"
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
                className="px-5 py-2 text-xs font-bold text-white bg-[#173B8F] hover:bg-[#0B1F44] rounded-xl shadow-sm transition-all"
              >
                {loading ? 'Submitting...' : 'Submit Suggestion'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

