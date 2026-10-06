import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { ApiClient } from '../lib/api';
import { DiscoveryPostDto, PostType, PostMode } from '@nxtopp/shared';
import { DiscoveryCard } from '../components/common/DiscoveryCard';
import {
  Search,
  Filter,
  Layers,
  MapPin,
  Globe,
  SlidersHorizontal,
  RotateCcw,
  Sparkles
} from 'lucide-react';

const POST_TYPES = [
  { value: '', label: 'All Types' },
  { value: 'FELLOWSHIP', label: 'Fellowships & Mentorship' },
  { value: 'HACKATHON', label: 'Hackathons & Sprints' },
  { value: 'RESEARCH_GRANT', label: 'Research & Grants' },
  { value: 'INTERNSHIP', label: 'Internships & Trainee' },
  { value: 'WORKSHOP', label: 'Workshops & Bootcamps' },
  { value: 'CONFERENCE', label: 'Conferences & Summits' },
  { value: 'SCHOLARSHIP', label: 'Scholarships & Aid' }
];

const MODES = [
  { value: '', label: 'All Modes' },
  { value: 'ONLINE', label: 'Online / Remote' },
  { value: 'IN_PERSON', label: 'In-Person' },
  { value: 'HYBRID', label: 'Hybrid' }
];

export default function ExplorePage() {
  const router = useRouter();
  const [posts, setPosts] = useState<DiscoveryPostDto[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);

  // Filters State
  const [search, setSearch] = useState((router.query.search as string) || '');
  const [type, setType] = useState((router.query.type as string) || '');
  const [categoryId, setCategoryId] = useState((router.query.categoryId as string) || '');
  const [mode, setMode] = useState((router.query.mode as string) || '');
  const [page, setPage] = useState(1);

  useEffect(() => {
    async function loadCategories() {
      const res = await ApiClient.getCategories();
      if (res.success && res.data) setCategories(res.data);
    }
    loadCategories();
  }, []);

  useEffect(() => {
    if (router.isReady) {
      if (router.query.search) setSearch(router.query.search as string);
      if (router.query.type) setType(router.query.type as string);
      if (router.query.categoryId) setCategoryId(router.query.categoryId as string);
      if (router.query.mode) setMode(router.query.mode as string);
    }
  }, [router.isReady, router.query]);

  const fetchDiscoveries = async () => {
    setLoading(true);
    try {
      const res = await ApiClient.getPosts({
        page,
        limit: 18,
        search: search.trim() || undefined,
        type: (type as PostType) || undefined,
        categoryId: categoryId || undefined,
        mode: (mode as PostMode) || undefined
      });

      if (res.success && res.data) {
        setPosts(res.data);
        setTotal(res.meta?.total || res.data.length);
      }
    } catch (e) {
      console.error('Failed to query posts:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDiscoveries();
  }, [page, type, categoryId, mode]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchDiscoveries();
  };

  const handleResetFilters = () => {
    setSearch('');
    setType('');
    setCategoryId('');
    setMode('');
    setPage(1);
    router.push('/explore', undefined, { shallow: true });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
          Explore Verified Opportunities
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Peer-curated and ambassador-verified hackathons, research grants, and career programs.
        </p>
      </div>

      {/* Filter Controls Bar */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        {/* Search row */}
        <form onSubmit={handleSearchSubmit} className="flex gap-3">
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="Search by title, organizer, keywords, technology, or city..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:bg-white transition-all"
            />
          </div>
          <button
            type="submit"
            className="bg-navy hover:bg-navy-800 text-white font-bold px-6 py-2.5 rounded-xl text-sm transition-all shrink-0"
          >
            Search
          </button>
        </form>

        {/* Faceted Filter Dropdowns */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
              Opportunity Type
            </label>
            <select
              value={type}
              onChange={(e) => {
                setType(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-teal-500"
            >
              {POST_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
              Domain / Category
            </label>
            <select
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-teal-500"
            >
              <option value="">All Domains</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
              Participation Mode
            </label>
            <select
              value={mode}
              onChange={(e) => {
                setMode(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-teal-500"
            >
              {MODES.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {(search || type || categoryId || mode) && (
          <div className="flex items-center justify-between pt-2 text-xs">
            <span className="text-slate-500">
              Active filters applied. Showing {posts.length} of {total} results.
            </span>
            <button
              onClick={handleResetFilters}
              className="text-red-600 hover:text-red-700 font-semibold flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset all filters
            </button>
          </div>
        )}
      </div>

      {/* Discoveries Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-64 bg-slate-100 animate-pulse rounded-xl border border-slate-200" />
          ))}
        </div>
      ) : posts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-4 max-w-md mx-auto">
          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <Search className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">No opportunities match your filter</h3>
          <p className="text-xs text-slate-500">
            Try adjusting your keywords or clearing domain filters to see more verified opportunities.
          </p>
          <button
            onClick={handleResetFilters}
            className="bg-teal-500 hover:bg-teal-600 text-navy-950 font-bold px-4 py-2 rounded-lg text-xs transition-all"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {posts.map((post) => (
            <DiscoveryCard key={post.id} post={post} />
          ))}
        </div>
      )}
    </div>
  );
}

