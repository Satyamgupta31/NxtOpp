import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ApiClient } from '../lib/api';
import { DiscoveryPostDto } from '@nxtopp/shared';
import { DiscoveryCard } from '../components/common/DiscoveryCard';
import { Bookmark, Compass, ArrowRight } from 'lucide-react';
import { useAuth } from '../lib/auth-context';

export default function SavedPage() {
  const { user } = useAuth();
  const [savedPosts, setSavedPosts] = useState<DiscoveryPostDto[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchSaved = async () => {
    try {
      const res = await ApiClient.getSavedPosts();
      if (res.success && res.data) {
        setSavedPosts(res.data.map((item: any) => item.post));
      }
    } catch (e) {
      console.error('Failed to load saved posts:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSaved();
  }, [user]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-3">
          <Bookmark className="w-8 h-8 text-amber-500 fill-amber-500" />
          Saved Bookmarks
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Keep track of important deadlines and verified opportunities you've bookmarked.
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 bg-slate-100 animate-pulse rounded-xl border border-slate-200" />
          ))}
        </div>
      ) : savedPosts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-4 max-w-md mx-auto shadow-sm">
          <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-500 flex items-center justify-center mx-auto">
            <Bookmark className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">No Saved Bookmarks Yet</h3>
          <p className="text-xs text-slate-500 leading-relaxed">
            As you explore hackathons, research grants, and fellowships, click the bookmark icon to keep them organized here.
          </p>
          <Link
            href="/explore"
            className="inline-flex items-center gap-2 bg-teal-500 hover:bg-teal-600 text-navy-950 font-bold px-5 py-2.5 rounded-lg text-xs transition-all"
          >
            <Compass className="w-4 h-4" /> Explore Opportunities
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {savedPosts.map((post) => (
            <DiscoveryCard
              key={post.id}
              post={post}
              onBookmarkChange={() => fetchSaved()}
            />
          ))}
        </div>
      )}
    </div>
  );
}

