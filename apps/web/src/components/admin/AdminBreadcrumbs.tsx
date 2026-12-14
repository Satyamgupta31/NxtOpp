import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { ChevronRight, Home } from 'lucide-react';
import { getAdminBreadcrumbs, BreadcrumbItem } from './navigationConfig';

export { getAdminBreadcrumbs };
export type { BreadcrumbItem };

export function AdminBreadcrumbs() {
  const router = useRouter();
  const breadcrumbs = getAdminBreadcrumbs(router.pathname);

  return (
    <nav aria-label="Breadcrumb" className="flex items-center text-xs text-slate-500 overflow-hidden">
      <ol className="flex items-center space-x-1.5 truncate">
        {breadcrumbs.map((crumb, index) => {
          const isLast = index === breadcrumbs.length - 1;
          return (
            <li key={crumb.label + index} className="flex items-center space-x-1.5">
              {index > 0 && (
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" aria-hidden="true" />
              )}
              {isLast ? (
                <span
                  className="font-semibold text-slate-800 truncate"
                  aria-current="page"
                >
                  {crumb.label}
                </span>
              ) : crumb.href ? (
                <Link
                  href={crumb.href}
                  className="hover:text-indigo-600 transition-colors truncate focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-indigo-500 rounded"
                >
                  {index === 0 ? (
                    <span className="inline-flex items-center gap-1">
                      <Home className="w-3 h-3 text-slate-400" aria-hidden="true" />
                      {crumb.label}
                    </span>
                  ) : (
                    crumb.label
                  )}
                </Link>
              ) : (
                <span className="truncate">{crumb.label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

