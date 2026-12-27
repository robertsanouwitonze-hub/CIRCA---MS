import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, RefreshCw } from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { Alert, Button, EmptyState } from '../ui';
import { db, formatTimestamp, parseFriendlyError } from '../../lib/firebase';
import type { NotificationItem, SchoolRole } from '../../types/circa';

function sortNotifications(items: NotificationItem[]): NotificationItem[] {
  return [...items].sort((a, b) => {
    if (a.read !== b.read) return a.read ? 1 : -1;
    const ta =
      a.createdAt && typeof a.createdAt === 'object' && 'toMillis' in a.createdAt
        ? (a.createdAt as { toMillis: () => number }).toMillis()
        : 0;
    const tb =
      b.createdAt && typeof b.createdAt === 'object' && 'toMillis' in b.createdAt
        ? (b.createdAt as { toMillis: () => number }).toMillis()
        : 0;
    return tb - ta;
  });
}

async function fetchSchoolNotifications(
  schoolId: string,
  uid: string,
  role: SchoolRole
): Promise<NotificationItem[]> {
  const [directSnap, roleSnap] = await Promise.all([
    getDocs(
      query(
        collection(db, 'notifications'),
        where('schoolId', '==', schoolId),
        where('recipientUid', '==', uid),
        limit(100)
      )
    ),
    getDocs(
      query(
        collection(db, 'notifications'),
        where('schoolId', '==', schoolId),
        where('targetRole', '==', role),
        limit(100)
      )
    ),
  ]);

  const byId = new Map<string, NotificationItem>();
  directSnap.docs.forEach((d) => byId.set(d.id, d.data() as NotificationItem));
  roleSnap.docs.forEach((d) => byId.set(d.id, d.data() as NotificationItem));
  return sortNotifications(Array.from(byId.values()));
}

export function useUnreadNotificationCount(schoolId: string, uid: string, role: SchoolRole) {
  const [unreadCount, setUnreadCount] = useState(0);

  const refresh = useCallback(async () => {
    if (!schoolId || !uid) return;
    try {
      const items = await fetchSchoolNotifications(schoolId, uid, role);
      setUnreadCount(items.filter((n) => !n.read).length);
    } catch {
      // Ignore badge load error silently
    }
  }, [schoolId, uid, role]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { unreadCount, setUnreadCount, refresh };
}

export function NotificationsPanel({
  schoolId,
  uid,
  role,
  onCountChange,
}: {
  schoolId: string;
  uid: string;
  role: SchoolRole;
  onCountChange?: (unread: number) => void;
}) {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterUnread, setFilterUnread] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const list = await fetchSchoolNotifications(schoolId, uid, role);
      setItems(list);
      onCountChange?.(list.filter((n) => !n.read).length);
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schoolId, uid, role]);

  const markRead = async (item: NotificationItem) => {
    if (item.read) return;
    try {
      await updateDoc(doc(db, 'notifications', item.id), { read: true });
      const next = items.map((n) => (n.id === item.id ? { ...n, read: true } : n));
      setItems(sortNotifications(next));
      onCountChange?.(next.filter((n) => !n.read).length);
    } catch (err) {
      setError(parseFriendlyError(err));
    }
  };

  const markAllRead = async () => {
    const unread = items.filter((n) => !n.read);
    if (unread.length === 0) return;
    try {
      const batch = writeBatch(db);
      unread.forEach((n) => batch.update(doc(db, 'notifications', n.id), { read: true }));
      await batch.commit();
      const next = items.map((n) => ({ ...n, read: true }));
      setItems(next);
      onCountChange?.(0);
    } catch (err) {
      setError(parseFriendlyError(err));
    }
  };

  const visible = filterUnread ? items.filter((n) => !n.read) : items;
  const unreadTotal = items.filter((n) => !n.read).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Notifications ({unreadTotal} unread)
          </h2>
          <p className="text-xs text-slate-500">
            Real-time routed alerts for your role. Confidential medical and discipline notes are never exposed in notifications.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={filterUnread ? 'primary' : 'secondary'}
            onClick={() => setFilterUnread((v) => !v)}
          >
            {filterUnread ? 'Showing Unread' : 'Unread Only'}
          </Button>
          {unreadTotal > 0 && (
            <Button size="sm" variant="secondary" onClick={markAllRead}>
              <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
              Mark All Read
            </Button>
          )}
          <Button size="sm" variant="secondary" onClick={load} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </Button>
        </div>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-sm text-slate-500">
          Loading notifications...
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          title={filterUnread ? 'No unread notifications' : 'No notifications yet'}
          description="Referrals, status updates, and workflow alerts assigned to your role will appear here."
        />
      ) : (
        <div className="space-y-2.5">
          {visible.map((n) => (
            <article
              key={n.id}
              className={`border rounded-lg p-4 flex items-start justify-between gap-4 transition-colors ${
                n.read
                  ? 'bg-white border-slate-200'
                  : n.priority === 'Urgent'
                  ? 'bg-red-50 border-red-200'
                  : 'bg-sky-50 border-sky-200'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <Bell
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    n.priority === 'Urgent' && !n.read
                      ? 'text-red-700'
                      : !n.read
                      ? 'text-sky-700'
                      : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className={`text-sm ${n.read ? 'font-medium text-slate-800' : 'font-semibold text-slate-900'}`}>
                      {n.title}
                    </h3>
                    <span
                      className={`text-[11px] font-semibold uppercase tracking-wide ${
                        n.priority === 'Urgent'
                          ? 'text-red-700'
                          : n.priority === 'High'
                          ? 'text-amber-700'
                          : 'text-slate-500'
                      }`}
                    >
                      {n.priority}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">{n.body}</p>
                  <p className="text-[11px] text-slate-500">{formatTimestamp(n.createdAt)}</p>
                </div>
              </div>
              {!n.read && (
                <Button size="sm" variant="ghost" onClick={() => markRead(n)}>
                  Mark Read
                </Button>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
