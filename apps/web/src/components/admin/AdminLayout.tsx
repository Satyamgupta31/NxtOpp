import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { RefreshCw, ShieldAlert, Lock } from 'lucide-react';
import { UserRole } from '@nxtopp/shared';
import { useAuth } from '../../lib/auth-context';
import { usePermissions } from '../../lib/permissions-context';
import { AdminSidebar } from './AdminSidebar';
import { AdminTopbar } from './AdminTopbar';
import { ADMIN_ROUTE_PERMISSIONS } from './navigationConfig';

export interface AdminLayoutProps {
  children: React.ReactNode;
}

export function AdminLayout({ children }: AdminLayoutProps) {
  const router = useRouter();
  const { user, role, isLoading: authLoading } = useAuth();
  const { hasPermission, isLoading: permsLoading } = usePermissions();
  const [collapsed, setCollapsed] = useState<boolean>(false);
  const [mobileOpen, setMobileOpen] = useState<boolean>(false);

  // Restore sidebar collapsed preference on mount (SSR-safe)
  useEffect(() => {
    try {
      const saved = localStorage.getItem('nxtopp_admin_sidebar_collapsed');
      if (saved !== null) {
        setCollapsed(saved === 'true');
      }
    } catch {
      // Storage unavailable or disabled
    }
  }, []);

  const handleToggleCollapse = () => {
    setCollapsed(prev => {
      const next = !prev;
      try {
        localStorage.setItem('nxtopp_admin_sidebar_collapsed', String(next));
      } catch {
        // Storage unavailable
      }
      return next;
    });
  };

  // Safe redirect for unauthenticated users
  useEffect(() => {
    if (!authLoading && !user) {
      const target = router.asPath || '/admin';
      void router.replace(`/login?next=${encodeURIComponent(target)}`);
    }
  }, [authLoading, user, router]);

  // Loading state while restoring session
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-900">
        <div className="text-center p-8">
          <RefreshCw className="w-8 h-8 mx-auto mb-3 animate-spin text-indigo-600" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-800">Restoring your session…</h2>
          <p className="text-xs text-slate-500 mt-1">Verifying administrator credentials</p>
        </div>
      </div>
    );
  }

  // Not signed in: show waiting state while redirecting
  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-900">
        <div className="text-center p-8">
          <RefreshCw className="w-8 h-8 mx-auto mb-3 animate-spin text-indigo-600" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-800">Redirecting to sign in…</h2>
          <p className="text-xs text-slate-500 mt-1">Please wait while we route you to the login screen</p>
        </div>
      </div>
    );
  }

  // Non-admin user access restriction
  if (role !== UserRole.ADMIN && role !== UserRole.SUPER_ADMIN) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-900 p-4">
        <div className="max-w-md w-full bg-white rounded-2xl p-6 border border-rose-200 shadow-sm text-center">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4 border border-rose-100">
            <ShieldAlert className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">Access Restricted</h2>
          <p className="text-sm text-slate-600 mt-2 mb-6">
            Access to this management console is restricted exclusively to platform administrators and authorized staff.
          </p>
          <button
            type="button"
            onClick={() => void router.replace('/')}
            className="w-full inline-flex justify-center items-center py-2.5 px-4 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
          >
            Return to Consumer Portal
          </button>
        </div>
      </div>
    );
  }

  // Route-level permission validation
  const cleanPath = router.pathname.split('?')[0].replace(/\/+$/, '') || '/admin';
  const requiredPermission = ADMIN_ROUTE_PERMISSIONS[cleanPath];
  const isPermitted = !requiredPermission || hasPermission(requiredPermission);

  // Authenticated administrator workspace
  return (
    <>
      <Head>
        <title>NxtOpp Admin — Platform Governance</title>
      </Head>

      <div className="min-h-screen bg-slate-50 text-slate-900 flex antialiased">
        {/* Responsive Sidebar (Desktop & Mobile Drawer) */}
        <AdminSidebar
          collapsed={collapsed}
          onToggleCollapse={handleToggleCollapse}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
        />

        {/* Primary Content Column */}
        <div className="flex-1 flex flex-col min-w-0 min-h-screen">
          {/* Top Utility Bar */}
          <AdminTopbar
            onToggleMobile={() => setMobileOpen(true)}
            collapsed={collapsed}
            onToggleCollapse={handleToggleCollapse}
          />

          {/* Main Work Area */}
          <main
            id="admin-main-content"
            className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto focus:outline-none"
            tabIndex={-1}
          >
            <div className="max-w-7xl mx-auto">
              {permsLoading ? (
                <div className="flex items-center justify-center p-12">
                  <RefreshCw className="w-6 h-6 animate-spin text-indigo-600 mr-3" />
                  <span className="text-sm text-slate-600">Verifying administrative permissions…</span>
                </div>
              ) : !isPermitted ? (
                <div className="bg-white rounded-2xl p-8 border border-rose-200 text-center shadow-sm max-w-lg mx-auto my-12">
                  <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4 border border-rose-100">
                    <Lock className="w-7 h-7" aria-hidden="true" />
                  </div>
                  <h2 className="text-xl font-bold text-slate-900">Permission Required</h2>
                  <p className="text-sm text-slate-600 mt-2 mb-2">
                    You do not possess the required permission to access this administrative module.
                  </p>
                  <p className="text-xs font-mono bg-slate-100 text-slate-700 py-1 px-2.5 rounded-lg inline-block mb-6">
                    {requiredPermission}
                  </p>
                  <div className="flex flex-col sm:flex-row gap-3 justify-center">
                    <button
                      type="button"
                      onClick={() => void router.push('/admin')}
                      className="inline-flex justify-center items-center py-2.5 px-5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition-colors shadow-sm"
                    >
                      Return to Dashboard
                    </button>
                    <button
                      type="button"
                      onClick={() => void router.push('/')}
                      className="inline-flex justify-center items-center py-2.5 px-5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 transition-colors"
                    >
                      Consumer Portal
                    </button>
                  </div>
                </div>
              ) : (
                children
              )}
            </div>
          </main>
        </div>
      </div>
    </>
  );
}
