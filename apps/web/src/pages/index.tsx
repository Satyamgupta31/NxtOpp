import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ApiClient } from '../lib/api';
import { DiscoveryPostDto, RecommendedOpportunityDto } from '@nxtopp/shared';
import { DiscoveryCard } from '../components/common/DiscoveryCard';
import {
  Compass,
  Sparkles,
  ShieldCheck,
  Search,
  ArrowRight,
  PlusCircle,
  Flame,
  Clock,
  Layers,
  Award
} from 'lucide-react';
import { useRouter } from 'next/router';
import { useAuth } from '../lib/auth-context';

export default function HomePage() {
  const router = useRouter();
  const { user, isLoading: authLoading, refreshUser } = useAuth();
  const [featured, setFeatured] = useState<DiscoveryPostDto[]>([]);
  const [recent, setRecent] = useState<DiscoveryPostDto[]>([]);
  const [recommendations, setRecommendations] = useState<RecommendedOpportunityDto[]>([]);
  const [isPersonalized, setIsPersonalized] = useState(false);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (authLoading) return;

    let cancelled = false;
    async function loadData() {
      setLoading(true);
      try {
        const [postsRes, catRes, recommendationsRes] = await Promise.all([
          ApiClient.getPosts({ limit: 12 }),
          ApiClient.getCategories(),
          user ? ApiClient.getRecommendations({ limit: 6 }) : Promise.resolve(null)
        ]);

        if (cancelled) return;
        if (postsRes.success && postsRes.data) {
          const posts = postsRes.data;
          setFeatured(posts.filter((p: any) => p.isFeatured));
          setRecent(posts);
        }
        if (catRes.success && catRes.data) {
          setCategories(catRes.data);
        }
        if (recommendationsRes?.success) {
          setRecommendations(recommendationsRes.data || []);
          setIsPersonalized(Boolean(recommendationsRes.meta?.isPersonalized));
        } else {
          setRecommendations([]);
          setIsPersonalized(false);
          const authError = recommendationsRes?.error?.code;
          if (authError && ['UNAUTHORIZED', 'INVALID_SESSION', 'USER_NOT_FOUND', 'ACCOUNT_SUSPENDED'].includes(authError)) {
            await refreshUser();
          }
        }
      } catch (e) {
        console.error('Failed to load home data:', e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadData();
    return () => { cancelled = true; };
  }, [authLoading, user?.id, user?.updatedAt, refreshUser]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (search.trim()) {
      router.push(`/explore?search=${encodeURIComponent(search.trim())}`);
    }
  };

  return (
    <div className="space-y-16 pb-20">
      {/* Hero Header */}
      <section className="relative bg-navy text-white pt-20 pb-24 overflow-hidden">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#00D1B2_1px,transparent_1px)] [background-size:16px_16px]" />
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="max-w-3xl space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/10 border border-teal-500/30 text-teal-300 text-xs font-semibold">
              <ShieldCheck className="w-4 h-4 text-teal-400" />
              <span>{user ? 'Your opportunities, all in one place' : 'Campus Ambassador Verified Discoveries'}</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-tight">
              {user ? <>Welcome back, {user.name.split(' ')[0]}. <span className="text-teal-400">What’s next?</span></> : <>Discover opportunities that define your <span className="text-teal-400">career path</span>.</>}
            </h1>

            <p className="text-lg text-slate-300 max-w-2xl leading-relaxed">
              {user?.profile?.institution?.name || user?.profile?.degree || user?.profile?.department
                ? [user.profile.institution?.name, user.profile.degree, user.profile.department].filter(Boolean).join(' · ')
                : user
                  ? 'Your saved opportunities, profile and personalized discoveries are ready whenever you are.'
                  : 'No more searching through cluttered WhatsApp groups. Explore peer-curated, ambassador-verified hackathons, research fellowships, grants, competitions, and internships.'}
            </p>

            {/* Hero Search Box */}
            <form onSubmit={handleSearchSubmit} className="pt-2 max-w-2xl">
              <div className="flex items-center bg-white rounded-xl p-1.5 shadow-2xl border border-slate-700">
                <Search className="w-5 h-5 text-slate-400 ml-3 shrink-0" />
                <input
                  type="text"
                  placeholder="Search hackathons, GSoC, summer research, AI fellowships..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full px-3 py-2.5 text-slate-900 placeholder-slate-400 text-sm focus:outline-none"
                />
                <button
                  type="submit"
                  className="bg-teal-500 hover:bg-teal-600 text-navy-950 font-bold px-6 py-2.5 rounded-lg text-sm transition-all shadow-md shrink-0"
                >
                  Explore
                </button>
              </div>
            </form>

            <div className="flex flex-wrap items-center gap-6 pt-4 text-xs text-slate-400">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-teal-400 animate-pulse" />
                <span>100% Primary Source Verified</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-blue-400" />
                <span>Zero Social Clutter / Strictly Opportunities</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Area */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Categories Bar */}
        <section>
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Explore by Domain</h2>
              <p className="text-sm text-slate-500">Find curated opportunities aligned with your academic field</p>
            </div>
            <Link href="/explore" className="text-sm font-semibold text-teal-600 hover:text-teal-700 flex items-center gap-1">
              All categories <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/explore?categoryId=${cat.id}`}
                className="group p-4 bg-white rounded-xl border border-slate-200 hover:border-teal-400 hover:shadow-md transition-all text-center flex flex-col items-center justify-center space-y-2"
              >
                <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center group-hover:bg-teal-500 group-hover:text-navy-950 transition-colors">
                  <Layers className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold text-slate-800 group-hover:text-teal-700 line-clamp-1">
                  {cat.name}
                </span>
                <span className="text-[11px] text-slate-400">{cat._count?.posts || 0} active</span>
              </Link>
            ))}
          </div>
        </section>

        {/* Featured Discoveries */}
        {user && (
          <section className="space-y-6">
            <div className="flex items-end justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-amber-500" />
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                    {isPersonalized ? 'Picked for you' : 'Recommended opportunities'}
                  </h2>
                </div>
                <p className="mt-1 text-sm text-slate-500">
                  {isPersonalized
                    ? 'Matched to your saved academic profile and interests.'
                    : 'Complete your profile to get recommendations tailored to you.'}
                </p>
              </div>
              {!user.profile?.skills?.length && !user.profile?.interests?.length && (
                <Link href="/profile" className="hidden shrink-0 text-sm font-semibold text-teal-700 hover:text-teal-800 sm:inline-flex">
                  Complete profile <ArrowRight className="ml-1 h-4 w-4" />
                </Link>
              )}
            </div>
            {loading ? (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {[1, 2, 3].map((i) => <div key={i} className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-slate-100" />)}
              </div>
            ) : recommendations.length ? (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {recommendations.map((recommendation) => (
                  <div key={recommendation.post.id}>
                    <div className="mb-2 flex min-h-6 items-center gap-1.5 text-xs font-medium text-teal-800">
                      <Sparkles className="h-3.5 w-3.5 shrink-0" />
                      <span className="line-clamp-1">{recommendation.matchReasons?.[0]?.reason || (recommendation.isPersonalized ? 'A match for your profile' : 'Popular opportunity')}</span>
                    </div>
                    <DiscoveryCard post={recommendation.post} />
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
                <p className="font-semibold text-slate-800">No recommendations yet</p>
                <p className="mt-1 text-sm text-slate-500">Explore current opportunities or update your profile to improve your matches.</p>
                <Link href="/explore" className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-teal-700">Explore opportunities <ArrowRight className="h-4 w-4" /></Link>
              </div>
            )}
          </section>
        )}

        {featured.length > 0 && (
          <section className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-500" />
                <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Featured Discoveries</h2>
              </div>
              <Link href="/explore" className="text-sm font-semibold text-teal-600 hover:text-teal-700 flex items-center gap-1">
                View all <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {featured.map((post) => (
                <DiscoveryCard key={post.id} post={post} />
              ))}
            </div>
          </section>
        )}

        {/* Recently Verified */}
        <section className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-teal-500" />
              <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Recently Verified Opportunities</h2>
            </div>
            <Link href="/explore" className="text-sm font-semibold text-teal-600 hover:text-teal-700 flex items-center gap-1">
              Explore feed <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-64 bg-slate-100 animate-pulse rounded-xl border border-slate-200" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {recent.map((post) => (
                <DiscoveryCard key={post.id} post={post} />
              ))}
            </div>
          )}
        </section>

        {/* Community Call to Action */}
        <section className="bg-gradient-to-r from-navy-900 to-navy-950 rounded-2xl text-white p-8 sm:p-12 relative overflow-hidden border border-slate-800">
          <div className="max-w-2xl space-y-4">
            <span className="text-xs font-bold text-teal-400 uppercase tracking-wider">Crowd-Powered Discovery</span>
            <h3 className="text-3xl font-extrabold tracking-tight">
              Know of an opportunity students shouldn't miss?
            </h3>
            <p className="text-slate-300 text-sm leading-relaxed">
              Submit hackathons, research positions, or scholarships in under 2 minutes. Our campus ambassadors verify the source and publish it for the entire student community.
            </p>
            <div className="pt-2 flex flex-wrap gap-4">
              <Link
                href="/contribute"
                className="inline-flex items-center gap-2 bg-teal-500 hover:bg-teal-600 text-navy-950 font-bold px-6 py-3 rounded-lg text-sm transition-all shadow-lg"
              >
                <PlusCircle className="w-4 h-4" /> Submit an Opportunity
              </Link>
              <Link
                href="/profile"
                className="inline-flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-white font-semibold px-6 py-3 rounded-lg text-sm border border-slate-700 transition-all"
              >
                Apply as Campus Ambassador
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

