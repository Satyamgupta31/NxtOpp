import React from 'react';
import { AlertCircle, RefreshCw, Inbox } from 'lucide-react';

export interface AdminStateMessageProps {
  kind: 'loading' | 'empty' | 'error';
  message: string;
  onRetry?: () => void;
}

export function AdminStateMessage({ kind, message, onRetry }: AdminStateMessageProps) {
  return (
    <div className="py-12 px-4 text-center">
      {kind === 'loading' && (
        <RefreshCw className="w-6 h-6 mx-auto mb-3 animate-spin text-indigo-600" aria-hidden="true" />
      )}
      {kind === 'empty' && (
        <Inbox className="w-8 h-8 mx-auto mb-3 text-slate-400" aria-hidden="true" />
      )}
      {kind === 'error' && (
        <AlertCircle className="w-8 h-8 mx-auto mb-3 text-rose-500" aria-hidden="true" />
      )}
      <p className="text-sm font-medium text-slate-600 max-w-md mx-auto">{message}</p>
      {kind === 'error' && onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" /> Retry
        </button>
      )}
    </div>
  );
}

