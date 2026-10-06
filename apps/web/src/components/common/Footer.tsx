import React from 'react';
import Link from 'next/link';
import { ShieldCheck, Sparkles, Heart } from 'lucide-react';
import { PLATFORM_DISCLAIMER } from '@nxtopp/shared';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-white border-t border-slate-200 mt-20 pt-12 pb-8 text-xs text-slate-500">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-10">
          {/* Col 1 */}
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-[#173B8F] flex items-center justify-center text-white font-bold text-sm">
                N
              </div>
              <span className="font-extrabold text-base text-[#0B1F44]">NxtOpp</span>
            </div>
            <p className="text-slate-600 text-xs max-w-md leading-relaxed">
              A community-powered, verified discovery platform for students and learners. Built to solve fragmented opportunity discovery across hackathons, research fellowships, scholarships, and internships.
            </p>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 text-[11px] font-medium">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Verified by Authorised Campus Ambassadors</span>
            </div>
          </div>

          {/* Col 2 */}
          <div>
            <h4 className="font-bold text-slate-900 mb-3 uppercase tracking-wider text-[11px]">Discover</h4>
            <ul className="space-y-2">
              <li>
                <Link href="/explore?type=HACKATHON" className="hover:text-blue-900 transition-colors">
                  Hackathons & Contests
                </Link>
              </li>
              <li>
                <Link href="/explore?type=RESEARCH_OPPORTUNITY" className="hover:text-blue-900 transition-colors">
                  Research Fellowships
                </Link>
              </li>
              <li>
                <Link href="/explore?type=SCHOLARSHIP" className="hover:text-blue-900 transition-colors">
                  Scholarships & Grants
                </Link>
              </li>
              <li>
                <Link href="/explore?type=INTERNSHIP" className="hover:text-blue-900 transition-colors">
                  Internships & Jobs
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3 */}
          <div>
            <h4 className="font-bold text-slate-900 mb-3 uppercase tracking-wider text-[11px]">Community & Trust</h4>
            <ul className="space-y-2">
              <li>
                <Link href="/contribute" className="hover:text-blue-900 transition-colors">
                  Submit a Discovery
                </Link>
              </li>
              <li>
                <Link href="/ambassador" className="hover:text-blue-900 transition-colors">
                  Ambassador Queue
                </Link>
              </li>
              <li>
                <Link href="/profile" className="hover:text-blue-900 transition-colors">
                  Become an Ambassador
                </Link>
              </li>
              <li>
                <Link href="/admin" className="hover:text-blue-900 transition-colors">
                  Governance & Audits
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Disclaimer Box */}
        <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200/80 text-amber-900 text-xs mb-8 leading-relaxed">
          <strong>Important Disclaimer:</strong> {PLATFORM_DISCLAIMER} NxtOpp verifies official source provenance and eligibility parameters through authorized student ambassadors, but is not the organizing entity.
        </div>

        <div className="border-t border-slate-100 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px]">
          <p>© {new Date().getFullYear()} NxtOpp Platform. Open Community Discovery.</p>
          <p className="flex items-center gap-1">
            <span>Anyone can contribute • Trusted people verify • Everyone discovers</span>
          </p>
        </div>
      </div>
    </footer>
  );
};

