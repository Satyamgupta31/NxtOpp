import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useAuth, PRESET_ACCOUNTS } from '../../lib/auth-context';
import {
  Compass,
  PlusCircle,
  Bookmark,
  Bell,
  User,
  Shield,
  ShieldCheck,
  LogOut,
  ChevronDown,
  Layers,
  Sparkles,
  Menu,
  X
} from 'lucide-react';
import { ApiClient } from '../../lib/api';
import { NotificationDrawer } from './NotificationDrawer';

export const Navbar: React.FC = () => {
  const router = useRouter();
  const { user, role, logout, quickLogin } = useAuth();
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isSwitchMenuOpen, setIsSwitchMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const fetchUnread = async () => {
    if (!user) return;
    try {
      const res = await ApiClient.getNotifications();
      if (res.success && res.data) {
        const count = res.data.filter((n) => !n.readAt).length;
        setUnreadCount(count);
      }
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    fetchUnread();
    const interval = setInterval(fetchUnread, 30000);
    return () => clearInterval(interval);
  }, [user]);

  const isActive = (path: string) => router.pathname === path;

  return (
    <>
      {/* Top Notification / Demo Bar */}
      <div className="bg-[#0B1F44] text-white text-xs py-1.5 px-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 bg-blue-500/20 text-blue-200 px-2 py-0.5 rounded text-[11px] font-medium border border-blue-400/30">
              <Sparkles className="w-3 h-3" /> MVP Live
            </span>
            <span className="text-slate-300 hidden sm:inline">
              Community-Powered Academic & Career Discovery Platform
            </span>
          </div>

          {/* Quick Demo Switcher */}
          <div className="flex items-center gap-2 relative">
            <span className="text-slate-400 text-[11px]">Active Persona:</span>
            <div className="relative">
              <button
                onClick={() => setIsSwitchMenuOpen(!isSwitchMenuOpen)}
                className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-white font-medium border border-slate-700"
              >
                <span>{user ? `${user.name} (${user.role})` : 'Guest / Not Logged In'}</span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>

              {isSwitchMenuOpen && (
                <div
                  className="absolute right-0 mt-1 w-64 bg-white rounded-xl shadow-modal border border-slate-200 py-1.5 z-50 text-slate-800"
                  onClick={() => setIsSwitchMenuOpen(false)}
                >
                  <div className="px-3 py-1 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Switch Test Account
                  </div>
                  <button
                    onClick={() => quickLogin('student')}
                    className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 flex flex-col"
                  >
                    <span className="font-semibold text-slate-900">👨‍🎓 Student (Aarav Patel)</span>
                    <span className="text-[11px] text-slate-500">Normal student contributor</span>
                  </button>
                  <button
                    onClick={() => quickLogin('ambassador_iitd')}
                    className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 flex flex-col border-t border-slate-100"
                  >
                    <span className="font-semibold text-blue-800">🛡️ Ambassador (Satyam - IIT Delhi)</span>
                    <span className="text-[11px] text-slate-500">Can verify & moderate posts</span>
                  </button>
                  <button
                    onClick={() => quickLogin('ambassador_iitb')}
                    className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 flex flex-col border-t border-slate-100"
                  >
                    <span className="font-semibold text-blue-800">🛡️ Ambassador (Priya - IIT Bombay)</span>
                    <span className="text-[11px] text-slate-500">Can verify & review updates</span>
                  </button>
                  <button
                    onClick={() => quickLogin('admin')}
                    className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 flex flex-col border-t border-slate-100"
                  >
                    <span className="font-semibold text-purple-900">👨‍💼 System Admin</span>
                    <span className="text-[11px] text-slate-500">Full governance, logs & overrides</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <div className="flex items-center gap-8">
              <Link href="/" className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#173B8F] flex items-center justify-center text-white font-black text-lg shadow-sm">
                  N
                </div>
                <div>
                  <span className="font-extrabold text-xl tracking-tight text-[#0B1F44]">NxtOpp</span>
                  <span className="hidden sm:inline-block ml-2 text-[10px] uppercase font-bold tracking-widest px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                    Discovery
                  </span>
                </div>
              </Link>

              {/* Desktop Nav Links */}
              <nav className="hidden md:flex items-center gap-1">
                <Link
                  href="/"
                  className={`px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                    isActive('/') ? 'text-[#173B8F] bg-blue-50/80 font-semibold' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  Home
                </Link>
                <Link
                  href="/explore"
                  className={`px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                    isActive('/explore') ? 'text-[#173B8F] bg-blue-50/80 font-semibold' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  Explore
                </Link>
                <Link
                  href="/saved"
                  className={`px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                    isActive('/saved') ? 'text-[#173B8F] bg-blue-50/80 font-semibold' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  Saved
                </Link>
                <Link
                  href="/contributions"
                  className={`px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                    isActive('/contributions') ? 'text-[#173B8F] bg-blue-50/80 font-semibold' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  My Submissions
                </Link>
              </nav>
            </div>

            {/* Right Side: Contribute CTA + Role Portals + Notifications + Profile */}
            <div className="flex items-center gap-3">
              {/* Contribute Button */}
              <Link
                href="/contribute"
                className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-[#173B8F] hover:bg-[#0B1F44] transition-all shadow-sm"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Submit Discovery</span>
              </Link>

              {/* Ambassador Review Queue Badge */}
              {(role === 'AMBASSADOR' || role === 'ADMIN') && (
                <Link
                  href="/ambassador"
                  className={`hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                    isActive('/ambassador')
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Review Queue</span>
                </Link>
              )}

              {/* Admin Portal Badge */}
              {role === 'ADMIN' && (
                <Link
                  href="/admin"
                  className={`hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                    isActive('/admin')
                      ? 'bg-purple-100 text-purple-900 border-purple-300'
                      : 'bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5 text-purple-600" />
                  <span>Admin Console</span>
                </Link>
              )}

              {/* Notifications Bell */}
              {user && (
                <button
                  onClick={() => setIsNotifOpen(true)}
                  className="relative p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
                  aria-label="Notifications"
                >
                  <Bell className="w-5 h-5" />
                  {unreadCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 w-4 h-4 bg-red-600 text-white rounded-full text-[10px] font-bold flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </button>
              )}

              {/* User Account Menu */}
              {user ? (
                <div className="relative">
                  <button
                    onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                    className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-slate-100 transition-colors"
                  >
                    <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-800 font-bold text-xs flex items-center justify-center border border-blue-200">
                      {user.name.charAt(0)}
                    </div>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
                  </button>

                  {isUserMenuOpen && (
                    <div
                      className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-modal border border-slate-200 py-2 z-50"
                      onClick={() => setIsUserMenuOpen(false)}
                    >
                      <div className="px-4 py-2 border-b border-slate-100">
                        <p className="text-xs font-bold text-slate-900 truncate">{user.name}</p>
                        <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
                        <span className="inline-block mt-1 text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-blue-50 text-blue-700">
                          {user.role}
                        </span>
                      </div>

                      <Link
                        href="/profile"
                        className="flex items-center gap-2 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                      >
                        <User className="w-4 h-4 text-slate-400" />
                        <span>Student Profile</span>
                      </Link>

                      <Link
                        href="/contributions"
                        className="flex items-center gap-2 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                      >
                        <Layers className="w-4 h-4 text-slate-400" />
                        <span>My Submissions</span>
                      </Link>

                      {(role === 'AMBASSADOR' || role === 'ADMIN') && (
                        <Link
                          href="/ambassador"
                          className="flex items-center gap-2 px-4 py-2 text-xs text-emerald-800 bg-emerald-50/50 hover:bg-emerald-50"
                        >
                          <ShieldCheck className="w-4 h-4 text-emerald-600" />
                          <span>Ambassador Portal</span>
                        </Link>
                      )}

                      {role === 'ADMIN' && (
                        <Link
                          href="/admin"
                          className="flex items-center gap-2 px-4 py-2 text-xs text-purple-900 bg-purple-50/50 hover:bg-purple-50"
                        >
                          <Shield className="w-4 h-4 text-purple-600" />
                          <span>Admin Console</span>
                        </Link>
                      )}

                      <div className="border-t border-slate-100 my-1"></div>

                      <button
                        onClick={logout}
                        className="w-full flex items-center gap-2 px-4 py-2 text-xs text-red-600 hover:bg-red-50 text-left"
                      >
                        <LogOut className="w-4 h-4 text-red-500" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => quickLogin('student')}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                  >
                    Quick Student Login
                  </button>
                </div>
              )}

              {/* Mobile Menu Button */}
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="md:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation Dropdown */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-2">
            <Link
              href="/"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Home
            </Link>
            <Link
              href="/explore"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Explore
            </Link>
            <Link
              href="/saved"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Saved
            </Link>
            <Link
              href="/contribute"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium text-[#173B8F] bg-blue-50"
            >
              + Submit Discovery
            </Link>
            <Link
              href="/contributions"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              My Submissions
            </Link>
            {(role === 'AMBASSADOR' || role === 'ADMIN') && (
              <Link
                href="/ambassador"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-sm font-medium text-emerald-800 bg-emerald-50"
              >
                Ambassador Portal
              </Link>
            )}
            {role === 'ADMIN' && (
              <Link
                href="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-sm font-medium text-purple-900 bg-purple-50"
              >
                Admin Console
              </Link>
            )}
          </div>
        )}
      </header>

      {/* Notification Drawer */}
      <NotificationDrawer isOpen={isNotifOpen} onClose={() => setIsNotifOpen(false)} onReadUpdate={fetchUnread} />
    </>
  );
};

