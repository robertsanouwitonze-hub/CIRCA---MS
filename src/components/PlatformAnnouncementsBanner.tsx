import { useState } from 'react';
import { AlertTriangle, Info, ShieldAlert, X } from 'lucide-react';
import type { PlatformAnnouncement } from '../types/circa';

export function PlatformAnnouncementsBanner({
  announcements,
}: {
  announcements: PlatformAnnouncement[];
}) {
  const [dismissed, setDismissed] = useState<string[]>([]);
  const visible = announcements.filter((a) => !dismissed.includes(a.id));
  if (visible.length === 0) return null;

  return (
    <div className="space-y-2">
      {visible.map((a) => {
        const tone =
          a.severity === 'critical'
            ? 'bg-red-50 border-red-200 text-red-950'
            : a.severity === 'warning'
            ? 'bg-amber-50 border-amber-200 text-amber-950'
            : 'bg-sky-50 border-sky-200 text-slate-900';
        const Icon =
          a.severity === 'critical'
            ? ShieldAlert
            : a.severity === 'warning'
            ? AlertTriangle
            : Info;
        const iconColor =
          a.severity === 'critical'
            ? 'text-red-700'
            : a.severity === 'warning'
            ? 'text-amber-700'
            : 'text-sky-700';

        return (
          <div
            key={a.id}
            role="status"
            className={`flex items-start gap-3 border rounded-md px-4 py-3 text-sm ${tone}`}
          >
            <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} aria-hidden="true" />
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-xs uppercase tracking-wide opacity-80">
                CIRCA Academy Notice
              </p>
              <p className="font-semibold mt-0.5">{a.title}</p>
              <p className="text-xs mt-0.5 leading-relaxed opacity-90">{a.body}</p>
            </div>
            <button
              type="button"
              onClick={() => setDismissed((prev) => [...prev, a.id])}
              aria-label="Dismiss announcement"
              className="p-1 opacity-60 hover:opacity-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
