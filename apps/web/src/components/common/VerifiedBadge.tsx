import React from 'react';
import { ShieldCheck, CheckCircle2 } from 'lucide-react';
import { VerificationDto } from '@nxtopp/shared';
import { format } from 'date-fns';

interface VerifiedBadgeProps {
  verification?: VerificationDto | null;
  size?: 'sm' | 'md' | 'lg';
  showDetails?: boolean;
}

export const VerifiedBadge: React.FC<VerifiedBadgeProps> = ({
  verification,
  size = 'md',
  showDetails = false
}) => {
  if (!verification || verification.status !== 'APPROVED') {
    return null;
  }

  const ambassadorName = verification.ambassador?.name || 'Authorized Ambassador';
  const institutionName = verification.ambassador?.profile?.institution?.name || 'Verified Institution';
  const formattedDate = verification.verifiedAt
    ? format(new Date(verification.verifiedAt), 'dd MMM yyyy')
    : 'Recently';

  if (size === 'sm') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
        Verified
      </span>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 w-fit">
        <ShieldCheck className="w-4 h-4 text-emerald-600" />
        <span>Verified Discovery</span>
      </div>

      {showDetails && (
        <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span>Source checked by <strong className="text-slate-700">{ambassadorName}</strong> ({institutionName})</span>
          <span>•</span>
          <span>Last verified: <strong className="text-slate-700">{formattedDate}</strong></span>
        </div>
      )}
    </div>
  );
};

