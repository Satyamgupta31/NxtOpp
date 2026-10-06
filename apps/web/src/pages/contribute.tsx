import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { ApiClient } from '../lib/api';
import { PostType, PostMode, POST_TYPE_LABELS } from '@nxtopp/shared';
import {
  PlusCircle,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Info,
  Layers,
  Calendar,
  Building2,
  FileText
} from 'lucide-react';
import Link from 'next/link';

export default function ContributePage() {
  const router = useRouter();
  const [categories, setCategories] = useState<any[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [successPost, setSuccessPost] = useState<any | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form State
  const [title, setTitle] = useState('');
  const [type, setType] = useState<PostType>(PostType.HACKATHON);
  const [categoryId, setCategoryId] = useState('');
  const [organizer, setOrganizer] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [location, setLocation] = useState('');
  const [mode, setMode] = useState<PostMode>(PostMode.ONLINE);
  const [deadline, setDeadline] = useState('');
  const [eligibility, setEligibility] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');

  // Real-time Duplicate Preflight Warning
  const [duplicateWarning, setDuplicateWarning] = useState<any | null>(null);

  useEffect(() => {
    async function loadCategories() {
      const res = await ApiClient.getCategories();
      if (res.success && res.data) {
        setCategories(res.data);
        if (res.data.length > 0) setCategoryId(res.data[0].id);
      }
    }
    loadCategories();
  }, []);

  // Preflight duplicate check debounced on URL / Title change
  useEffect(() => {
    if (!title.trim() && !sourceUrl.trim()) {
      setDuplicateWarning(null);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const res = await ApiClient.checkDuplicate({
          title: title.trim(),
          organizer: organizer.trim(),
          sourceUrl: sourceUrl.trim(),
          deadline: deadline || undefined
        });
        if (res.success && res.data && res.data.hasDuplicateWarning) {
          setDuplicateWarning(res.data);
        } else {
          setDuplicateWarning(null);
        }
      } catch {
        // Ignore preflight errors
      }
    }, 600);

    return () => clearTimeout(timer);
  }, [title, sourceUrl, organizer, deadline]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !organizer.trim() || !sourceUrl.trim() || !description.trim()) {
      setErrorMsg('Please fill in all mandatory fields (Title, Organizer, Source URL, Description).');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const payload: any = {
        title: title.trim(),
        type,
        categoryId: categoryId || undefined,
        organizer: organizer.trim(),
        sourceUrl: sourceUrl.trim(),
        location: location.trim() || undefined,
        mode,
        deadline: deadline ? new Date(deadline).toISOString() : undefined,
        eligibility: eligibility.trim() || undefined,
        description: description.trim(),
        tags: tags ? tags.split(',').map((t) => t.trim()).filter(Boolean) : []
      };

      const res = await ApiClient.submitPost(payload);

      if (res.success && res.data) {
        setSuccessPost(res.data);
      } else {
        setErrorMsg(res.error?.message || 'Failed to submit discovery opportunity.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'A network error occurred.');
    } finally {
      setSubmitting(false);
    }
  };

  if (successPost) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-6">
        <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-sm">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <h1 className="text-3xl font-extrabold text-slate-900">Submitted for Verification!</h1>
        <p className="text-sm text-slate-600 leading-relaxed max-w-lg mx-auto">
          Thank you for contributing <span className="font-bold text-slate-900">"{successPost.title}"</span>. Our campus ambassadors will inspect the official source and verify the details before publishing to the live feed.
        </p>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-slate-600 space-y-2 text-left max-w-md mx-auto">
          <div className="flex justify-between">
            <span className="font-semibold text-slate-500">Status:</span>
            <span className="bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded">UNDER REVIEW</span>
          </div>
          <div className="flex justify-between">
            <span className="font-semibold text-slate-500">Organizer:</span>
            <span className="font-medium">{successPost.organizer}</span>
          </div>
        </div>

        <div className="pt-4 flex justify-center gap-4">
          <Link
            href="/contributions"
            className="bg-navy hover:bg-navy-800 text-white font-bold px-6 py-2.5 rounded-lg text-sm transition-all"
          >
            Track in My Contributions
          </Link>
          <button
            onClick={() => {
              setSuccessPost(null);
              setTitle('');
              setOrganizer('');
              setSourceUrl('');
              setDescription('');
              setEligibility('');
              setDeadline('');
              setTags('');
              setDuplicateWarning(null);
            }}
            className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold px-6 py-2.5 rounded-lg text-sm transition-all"
          >
            Submit Another Opportunity
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-3">
          <PlusCircle className="w-8 h-8 text-teal-500" />
          Contribute an Academic / Career Discovery
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Share high-impact hackathons, fellowships, research grants, or scholarships with fellow students.
        </p>
      </div>

      {/* Duplicate Warning Box */}
      {duplicateWarning && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <span>Possible Duplicate Discovery Detected</span>
          </div>
          <p className="text-xs text-amber-800 leading-relaxed">
            {duplicateWarning.warningMessage}
          </p>

          <div className="bg-white rounded-xl p-3 border border-amber-200 divide-y divide-slate-100 text-xs">
            {duplicateWarning.candidates.map((c: any) => (
              <div key={c.id} className="py-2 flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-900">{c.title}</span>
                  <span className="text-slate-500 ml-2">by {c.organizer}</span>
                  <div className="text-[11px] text-amber-700 mt-0.5">
                    Match Factors: {c.matchReasons?.join(', ')}
                  </div>
                </div>
                <span className="bg-amber-100 text-amber-900 font-bold px-2 py-1 rounded text-[11px]">
                  {Math.round(c.similarityScore * 100)}% match
                </span>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-slate-500 italic">
            You may still submit if your opportunity is a new cohort, edition, or track.
          </p>
        </div>
      )}

      {errorMsg && (
        <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl text-sm font-medium">
          {errorMsg}
        </div>
      )}

      {/* Submission Form */}
      <form onSubmit={handleSubmit} className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Opportunity Title *
            </label>
            <input
              type="text"
              placeholder="e.g. Google Summer of Code 2026 Mentorship"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Opportunity Type *
            </label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as PostType)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white"
            >
              {Object.entries(POST_TYPE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Domain / Category
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Organizing Entity / University / Sponsor *
            </label>
            <input
              type="text"
              placeholder="e.g. MIT EECS Department / Devfolio"
              value={organizer}
              onChange={(e) => setOrganizer(e.target.value)}
              required
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Official Primary Source URL *
            </label>
            <input
              type="url"
              placeholder="https://..."
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              required
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Participation Mode
            </label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as PostMode)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white"
            >
              <option value="ONLINE">Online / Virtual</option>
              <option value="IN_PERSON">In-Person</option>
              <option value="HYBRID">Hybrid</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Location / Venue (if applicable)
            </label>
            <input
              type="text"
              placeholder="e.g. IIT Delhi Campus / Geneva, Switzerland"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Application Deadline
            </label>
            <input
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Tags (Comma separated)
            </label>
            <input
              type="text"
              placeholder="OpenSource, Python, AI, Stipend"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Eligibility Criteria
            </label>
            <input
              type="text"
              placeholder="e.g. Open to undergraduate students enrolled in STEM degrees with GPA > 3.0"
              value={eligibility}
              onChange={(e) => setEligibility(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Detailed Description & Perks *
            </label>
            <textarea
              rows={5}
              placeholder="Summarize key dates, stipend amounts, evaluation criteria, and project topics..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
          <span className="text-xs text-slate-400">
            Submissions are audited by authorized Campus Ambassadors.
          </span>
          <button
            type="submit"
            disabled={submitting}
            className="bg-teal-500 hover:bg-teal-600 text-navy-950 font-bold px-8 py-3 rounded-xl text-sm transition-all shadow-md disabled:opacity-50"
          >
            {submitting ? 'Validating & Submitting...' : 'Submit for Verification'}
          </button>
        </div>
      </form>
    </div>
  );
}

