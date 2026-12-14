import React, { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  LayoutDashboard,
  Compass,
  Award,
  Users,
  Clock,
  AlertTriangle,
  ShieldAlert,
  Shield,
  UserCheck,
  Mail,
  ChevronLeft,
  ChevronRight,
  X
} from 'lucide-react';
import {
  ADMIN_NAV_GROUPS,
  NavItemConfig,
  NavGroupConfig,
  getFilteredNavGroups
} from './navigationConfig';
import { usePermissions } from '../../lib/permissions-context';

export { ADMIN_NAV_GROUPS };
export type { NavItemConfig, NavGroupConfig };

const ICON_MAP = {
  LayoutDashboard,
  Compass,
  Award,
  Users,
  Clock,
  AlertTriangle,
  Shield,
  UserCheck,
  Mail
};

export interface AdminSidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function AdminSidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile
}: AdminSidebarProps) {
  const router = useRouter();

  // Close mobile drawer on route change
  useEffect(() => {
    const handleRouteChange = () => {
      onCloseMobile();
    };
    router.events.on('routeChangeComplete', handleRouteChange);
    return () => {
      router.events.off('routeChangeComplete', handleRouteChange);
    };
  }, [router, onCloseMobile]);

  // Handle Escape key to close mobile drawer
  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const { hasPermission } = usePermissions();
  const navGroups = getFilteredNavGroups(hasPermission);

  const isItemActive = (item: NavItemConfig) => {
    if (item.exact) {
      return router.pathname === item.href;
    }
    return router.pathname.startsWith(item.href);
  };

  const renderNavItems = (isCollapsedMode: boolean, isMobile = false) => (
    <div className="space-y-6">
      {navGroups.map((group) => (
        <div key={group.title} className="space-y-1">
          {!isCollapsedMode ? (
            <div className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {group.title}
            </div>
          ) : (
            <div className="my-2 border-t border-slate-800" aria-hidden="true" />
          )}

          <div className="space-y-1">
            {group.items.map((item) => {
              const active = isItemActive(item);
              const Icon = ICON_MAP[item.iconName];

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => {
                    if (isMobile) onCloseMobile();
                  }}
                  aria-current={active ? 'page' : undefined}
                  title={isCollapsedMode ? item.label : undefined}
                  className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B1F44] ${
                    isCollapsedMode ? 'justify-center px-2' : ''
                  } ${
                    active
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-900/30 font-bold'
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                  }`}
                >
                  <Icon
                    className={`h-5 w-5 flex-shrink-0 transition-colors ${
                      active ? 'text-white' : 'text-slate-400 group-hover:text-white'
                    }`}
                    aria-hidden="true"
                  />
                  {!isCollapsedMode ? (
                    <span className="truncate">{item.label}</span>
                  ) : (
                    <span className="sr-only">{item.label}</span>
                  )}

                  {active && !isCollapsedMode && (
                    <span
                      className="ml-auto h-2 w-2 rounded-full bg-teal-400"
                      aria-hidden="true"
                    />
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <>
      {/* ================= Mobile Slide-Over Drawer ================= */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Navigation drawer"
          className="fixed inset-0 z-50 lg:hidden"
        >
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm transition-opacity"
            onClick={onCloseMobile}
            aria-hidden="true"
          />

          {/* Drawer Content */}
          <div className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col bg-[#0B1F44] text-white shadow-2xl">
            {/* Header with close button */}
            <div className="flex h-16 items-center justify-between border-b border-slate-800 px-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-inner">
                  <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <span className="font-extrabold tracking-tight text-white">NxtOpp</span>
                  <span className="ml-1.5 rounded bg-indigo-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-300 border border-indigo-400/30">
                    Admin
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={onCloseMobile}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {/* Nav list */}
            <nav aria-label="Mobile Admin Navigation" className="flex-1 overflow-y-auto p-4">
              {renderNavItems(false, true)}
            </nav>
          </div>
        </div>
      )}

      {/* ================= Desktop Persistent Sidebar ================= */}
      <aside
        aria-label="Admin Sidebar"
        className={`fixed inset-y-0 left-0 z-30 hidden border-r border-slate-800 bg-[#0B1F44] text-white transition-all duration-200 lg:flex lg:flex-col ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        {/* Brand Header */}
        <div className={`flex h-16 items-center border-b border-slate-800 px-4 ${collapsed ? 'justify-center' : 'justify-between'}`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-md shadow-indigo-950/50"
              title="NxtOpp Admin Workspace"
            >
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            </div>
            {!collapsed && (
              <div className="truncate">
                <span className="font-extrabold tracking-tight text-white text-base">NxtOpp</span>
                <span className="ml-2 rounded bg-indigo-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-300 border border-indigo-400/30">
                  Admin
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Navigation list */}
        <nav
          aria-label="Admin Navigation"
          className="flex-1 overflow-y-auto px-3 py-5"
        >
          {renderNavItems(collapsed, false)}
        </nav>

        {/* Desktop Collapse Toggle at Bottom */}
        <div className="border-t border-slate-800 p-3">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="flex w-full items-center justify-center gap-2 rounded-xl py-2 px-2.5 text-xs font-semibold text-slate-400 hover:bg-slate-800/80 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            ) : (
              <>
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>Collapse sidebar</span>
              </>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}

