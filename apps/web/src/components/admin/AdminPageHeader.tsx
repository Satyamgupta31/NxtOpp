import React from 'react';

export interface AdminPageHeaderProps {
  title: string;
  description?: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  children?: React.ReactNode;
}

export function AdminPageHeader({
  title,
  description,
  badge,
  actions,
  children
}: AdminPageHeaderProps) {
  return (
    <div className="mb-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="min-w-0 flex-1">
          {badge && <div className="mb-2">{badge}</div>}
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight truncate">
            {title}
          </h1>
          {description && (
            <p className="mt-1 text-sm text-slate-500 max-w-3xl">
              {description}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex items-center flex-wrap gap-2.5 flex-shrink-0">
            {actions}
          </div>
        )}
      </div>
      {children && <div>{children}</div>}
    </div>
  );
}

