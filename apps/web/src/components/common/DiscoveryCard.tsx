import React, { useState } from 'react';
import Link from 'next/link';
import { DiscoveryPostDto, POST_TYPE_LABELS } from '@nxtopp/shared';
import { VerifiedBadge } from './VerifiedBadge';
import { Calendar, MapPin, Globe, Bookmark, ExternalLink, Building2, Clock } from 'lucide-react';
import { format, differenceInDays } from 'date-fns';
import { ApiClient } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';

interface DiscoveryCardProps {
  post: DiscoveryPostDto;
  onBookmarkChange?: (postId: string, isSaved: boolean) => void;
}

export const DiscoveryCard: React.FC<DiscoveryCardProps> = ({ post, onBookmarkChange }) => {
  const { user } = useAuth();
  const [isSaved, setIsSaved] = useState<boolean>(Boolean(post.isSaved));
  const [saving, setSaving] = useState<boolean>(false);

  const toggleSave = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      alert('Please log in to save opportunities');
      return;
    }

    setSaving(true);
    const nextState = !isSaved;
    setIsSaved(nextState);

    if (nextState) {
      await ApiClient.savePost(post.id);
    } else {
      await ApiClient.unsavePost(post.id);
    }
    setSaving(false);
    onBookmarkChange?.(post.id, nextState);
  };

  const getDeadlineInfo = () => {
    if (!post.deadline) return null;
    const daysLeft = differenceInDays(new Date(post.deadline), new Date());
    const formattedDate = format(new Date(post.deadline), 'dd MMM yyyy');

    if (daysLeft < 0) {
      return { text: 'Closed', color: 'text-slate-400 bg-slate-100' };
    }
    if (daysLeft === 0) {
      return { text: 'Closes Today!', color: 'text-red-700 bg-red-50 font-bold border-red-200' };
    }
    if (daysLeft <= 3) {
      return { text: `${daysLeft}d left (${formattedDate})`, color: 'text-amber-700 bg-amber-50 font-semibold border-amber-200' };
    }
    return { text: `Deadline: ${formattedDate}`, color: 'text-slate-600 bg-slate-50' };
  };

  const deadline = getDeadlineInfo();

  return (
    <div className="group bg-white rounded-2xl border border-slate-200/80 shadow-card hover:shadow-hover hover:border-slate-300 transition-all duration-200 flex flex-col justify-between overflow-hidden relative">
      {/* Top Banner & Tags */}
      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-800 border border-blue-100">
              {POST_TYPE_LABELS[post.type] || post.type}
            </span>
            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-600">
              {post.mode === 'ONLINE' ? '🌐 Online' : post.mode === 'HYBRID' ? '⚡ Hybrid' : '📍 In-Person'}
            </span>
          </div>

          <button
            onClick={toggleSave}
            disabled={saving}
            aria-label="Save discovery"
            className={`p-2 rounded-xl border transition-colors ${
              isSaved
                ? 'bg-blue-50 border-blue-200 text-blue-600 hover:bg-blue-100'
                : 'bg-white border-slate-200 text-slate-400 hover:text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-blue-600 text-blue-600' : ''}`} />
          </button>
        </div>

        {/* Title */}
        <Link href={`/discoveries/${post.id}`} className="block">
          <h3 className="font-bold text-slate-900 text-lg group-hover:text-blue-900 transition-colors line-clamp-2 mb-2 leading-snug">
            {post.title}
          </h3>
        </Link>

        {/* Organizer */}
        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 mb-3">
          <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="truncate">{post.organizer}</span>
          {post.location && (
            <>
              <span className="text-slate-300">•</span>
              <span className="truncate text-slate-500">{post.location}</span>
            </>
          )}
        </div>

        {/* Short Description */}
        <p className="text-xs text-slate-600 line-clamp-2 mb-4 leading-relaxed">
          {post.description}
        </p>

        {/* Verification Status Pill */}
        <div className="mt-auto pt-2">
          {post.verification ? (
            <VerifiedBadge verification={post.verification} size="sm" />
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
              <Clock className="w-3.5 h-3.5 text-amber-600" />
              Under Verification
            </span>
          )}
        </div>
      </div>

      {/* Card Footer: Deadline & Action */}
      <div className="px-5 py-3 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between text-xs">
        {deadline ? (
          <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] ${deadline.color}`}>
            <Calendar className="w-3 h-3" />
            <span>{deadline.text}</span>
          </div>
        ) : (
          <span className="text-slate-400 text-[11px]">No fixed deadline</span>
        )}

        <Link
          href={`/discoveries/${post.id}`}
          className="inline-flex items-center gap-1 font-semibold text-blue-800 hover:text-blue-950 transition-colors"
        >
          <span>Details</span>
          <ExternalLink className="w-3 h-3" />
        </Link>
      </div>
    </div>
  );
};

