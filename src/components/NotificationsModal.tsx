import { useEffect } from 'react';
import {
  AlertTriangle,
  Award,
  Bell,
  CheckCheck,
  Shield,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { NotificationCategory, NotificationItem } from '../types/game';

interface NotificationsModalProps {
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onClearAll: () => void;
  onClose: () => void;
}

function categoryIcon(category: NotificationCategory) {
  switch (category) {
    case 'achievement':
      return <Award className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />;
    case 'friend':
      return <UserPlus className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />;
    case 'club':
      return <Shield className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />;
    case 'moderation':
      return <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />;
    default:
      return <Bell className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" />;
  }
}

export function NotificationsModal({
  notifications,
  onMarkAllRead,
  onClearAll,
  onClose,
}: NotificationsModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Inbox Notifications"
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[82vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h2 className="font-display font-bold text-base text-[var(--text-primary)]">
              Notifications Inbox
            </h2>
            {unreadCount > 0 && (
              <span className="text-xs font-mono text-[var(--text-secondary)]">
                ({unreadCount} unread)
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="px-2.5 py-1 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1 hover:opacity-90"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark read</span>
              </button>
            )}
            {notifications.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                aria-label="Clear notifications"
                className="p-1.5 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-rose-400"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="p-1.5 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto divide-y divide-[var(--border-subtle)]">
          {notifications.length === 0 ? (
            <div className="py-12 px-6 text-center text-xs text-[var(--text-muted)]">
              Your inbox is empty. Achievement unlocks, friend updates, club activity, and account alerts appear here.
            </div>
          ) : (
            notifications.map((item) => (
              <div
                key={item.id}
                className={`px-5 py-3.5 flex items-start gap-3 ${
                  item.read ? 'opacity-75' : 'bg-[var(--bg-elevated)]/40'
                }`}
              >
                {categoryIcon(item.category)}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-[var(--text-primary)]">
                      {item.title}
                    </div>
                    <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                      {item.createdAt}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                    {item.message}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
