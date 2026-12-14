import React, { useEffect, useState } from 'react';
import { X, Bell, CheckCircle2, AlertTriangle, Info, CheckCheck } from 'lucide-react';
import { ApiClient } from '../../lib/api';
import { NotificationDto } from '@nxtopp/shared';
import Link from 'next/link';
import { format } from 'date-fns';

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onCountChange?: (count: number) => void;
  onReadUpdate?: () => void;
}

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({
  isOpen,
  onClose,
  onCountChange,
  onReadUpdate
}) => {
  const [notifications, setNotifications] = useState<NotificationDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const fetchNotifications = async () => {
    try {
      const res = await ApiClient.getNotifications();
      if (res.success && res.data) {
        setNotifications(res.data);
        const unread = res.data.filter((n: any) => !n.readAt).length;
        if (onCountChange) onCountChange(unread);
      }
    } catch {
      // Ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchNotifications();
    }
  }, [isOpen]);

  const markAsRead = async (id: string) => {
    try {
      await ApiClient.markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, readAt: new Date().toISOString() } : n))
      );
      const remainingUnread = notifications.filter((n) => n.id !== id && !n.readAt).length;
      if (onCountChange) onCountChange(remainingUnread);
      if (onReadUpdate) onReadUpdate();
    } catch {
      // Ignore
    }
  };

  const markAllRead = async () => {
    try {
      await ApiClient.markAllNotificationsRead();
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, readAt: new Date().toISOString() }))
      );
      if (onCountChange) onCountChange(0);
      if (onReadUpdate) onReadUpdate();
    } catch {
      // Ignore
    }
  };

  if (!isOpen) return null;

  const unreadCount = notifications.filter((n) => !n.readAt).length;
  const displayedNotifications =
    filter === 'unread' ? notifications.filter((n) => !n.readAt) : notifications;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={onClose} />
      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col">
          {/* Header */}
          <div className="p-4 bg-navy text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="w-5 h-5 text-teal" />
              <h2 className="font-bold text-lg">Notifications</h2>
              {unreadCount > 0 && (
                <span className="bg-teal text-navy text-xs font-bold px-2 py-0.5 rounded-full">
                  {unreadCount}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  onClick={markAllRead}
                  className="text-xs text-slate-300 hover:text-teal flex items-center gap-1 bg-slate-800 px-2.5 py-1 rounded border border-slate-700 transition"
                  title="Mark all as read"
                >
                  <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                </button>
              )}
              <button
                onClick={onClose}
                className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold gap-2">
            <button
              onClick={() => setFilter('all')}
              className={`px-3 py-1 rounded-full transition ${
                filter === 'all'
                  ? 'bg-navy text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-200'
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              onClick={() => setFilter('unread')}
              className={`px-3 py-1 rounded-full transition ${
                filter === 'unread'
                  ? 'bg-navy text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-200'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
            {loading ? (
              <div className="py-12 text-center text-sm text-slate-500">Loading notifications...</div>
            ) : displayedNotifications.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500">
                <Bell className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                {filter === 'unread' ? 'No unread notifications.' : 'No notifications yet.'}
              </div>
            ) : (
              displayedNotifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-3.5 rounded-xl transition-all border ${
                    n.readAt
                      ? 'bg-white border-slate-100 text-slate-700 opacity-80'
                      : 'bg-teal-50/40 border-teal-200 text-slate-900 shadow-xs'
                  }`}
                  onClick={() => !n.readAt && markAsRead(n.id)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {!n.readAt && (
                        <span className="w-2 h-2 rounded-full bg-teal shrink-0" />
                      )}
                      <h4 className="text-sm font-bold text-slate-900 leading-snug">{n.title}</h4>
                    </div>
                    <span className="text-[11px] text-slate-400 shrink-0 font-medium">
                      {format(new Date(n.createdAt), 'dd MMM')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{n.message}</p>
                  <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-slate-100">
                    {n.link ? (
                      <Link
                        href={n.link}
                        onClick={onClose}
                        className="text-xs font-semibold text-teal hover:underline inline-flex items-center gap-1"
                      >
                        View Details →
                      </Link>
                    ) : (
                      <span />
                    )}
                    {!n.readAt && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          markAsRead(n.id);
                        }}
                        className="text-[11px] text-slate-500 hover:text-teal font-medium"
                      >
                        Mark as read
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
