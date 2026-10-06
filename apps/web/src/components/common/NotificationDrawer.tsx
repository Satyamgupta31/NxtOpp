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
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={markAllRead}
                className="text-xs text-slate-300 hover:text-teal flex items-center gap-1 bg-slate-800 px-2.5 py-1 rounded border border-slate-700"
              >
                <CheckCheck className="w-3.5 h-3.5" /> Mark all read
              </button>
              <button onClick={onClose} className="p-1 text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto p-4 divide-y divide-slate-100">
            {loading ? (
              <div className="py-12 text-center text-sm text-slate-500">Loading notifications...</div>
            ) : notifications.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500">
                <Bell className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                No notifications yet.
              </div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`py-3.5 px-3 rounded-lg transition-colors ${
                    n.readAt ? 'bg-white opacity-70' : 'bg-teal-50/50 border border-teal-100'
                  }`}
                  onClick={() => !n.readAt && markAsRead(n.id)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-bold text-slate-900">{n.title}</h4>
                    <span className="text-[11px] text-slate-400 shrink-0">
                      {format(new Date(n.createdAt), 'dd MMM')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{n.message}</p>
                  {n.link && (
                    <Link
                      href={n.link}
                      onClick={onClose}
                      className="inline-block mt-2 text-xs font-semibold text-teal-600 hover:underline"
                    >
                      View Details →
                    </Link>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
