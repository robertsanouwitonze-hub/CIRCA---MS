import { useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  BookOpen,
  ClipboardCheck,
  HeartHandshake,
  HeartPulse,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { getCookie, hasPreferenceConsent, setCookie } from '../../lib/cookies';

type PreviewRole =
  | 'teacher'
  | 'animateur'
  | 'health'
  | 'discipline'
  | 'director'
  | 'parent';

interface RoleConfig {
  id: PreviewRole;
  label: string;
  title: string;
  nav: { label: string; active?: boolean }[];
  boundaryNote: string;
  accent: string;
  columns: string[];
  rows: { cells: string[]; tone?: 'sky' | 'amber' | 'red' | 'emerald' }[];
  summaryLabel: string;
  summaryText: string;
}

const ROLE_VIEWS: RoleConfig[] = [
  {
    id: 'teacher',
    label: 'Teacher',
    title: 'Student Activity Verification & Classroom Actions',
    nav: [
      { label: 'Student Lookup' },
      { label: 'Verify Activity', active: true },
      { label: 'Report / Refer' },
      { label: 'Attendance' },
      { label: 'Academic Records' },
      { label: 'Permissions' },
    ],
    boundaryNote:
      'Shows sanitized whereabouts and return confirmations only. Confidential medical and discipline notes remain hidden.',
    accent: 'text-sky-700',
    columns: ['Reference', 'Student', 'Department', 'Status', 'Return'],
    rows: [
      {
        cells: ['VER-2026-K4P9', 'Sample Student A', 'Health Personnel', 'In Progress', 'Not yet confirmed'],
        tone: 'sky',
      },
      {
        cells: ['VER-2026-M2R7', 'Sample Student B', 'Animateur / Welfare', 'Cleared to Return', 'Ready to confirm'],
        tone: 'emerald',
      },
      {
        cells: ['VER-2026-T8N3', 'Sample Student C', 'Discipline Office', 'Returned', 'Confirmed by Teacher'],
        tone: 'emerald',
      },
    ],
    summaryLabel: 'Connected Workflow',
    summaryText: 'Search by Student ID or SDMS number, record attendance, or submit a referral directly to the right department.',
  },
  {
    id: 'animateur',
    label: 'Animateur',
    title: 'Student Welfare Cases Queue',
    nav: [
      { label: 'Overview' },
      { label: 'Welfare Cases', active: true },
      { label: 'Verify Activity' },
      { label: 'Report / Refer' },
      { label: 'Permissions' },
      { label: 'Notifications' },
    ],
    boundaryNote:
      'Dedicated welfare workspace. Can refer students to Health Personnel without viewing clinical observations or discipline files.',
    accent: 'text-sky-700',
    columns: ['Reference', 'Student', 'Priority', 'Status', 'Next Action'],
    rows: [
      {
        cells: ['VER-2026-W3C1', 'Sample Student D', 'Normal', 'Open', 'Review intake'],
        tone: 'sky',
      },
      {
        cells: ['VER-2026-W6H8', 'Sample Student E', 'High', 'Follow-Up Required', 'Refer to Health'],
        tone: 'amber',
      },
      {
        cells: ['VER-2026-W1L4', 'Sample Student F', 'Normal', 'Resolved', 'Return verified'],
        tone: 'emerald',
      },
    ],
    summaryLabel: 'Department Scope',
    summaryText: 'Coordinate support plans, record follow-up notes, and hand off physical health concerns with strict separation.',
  },
  {
    id: 'health',
    label: 'Health Personnel',
    title: 'Confidential Medical Referrals',
    nav: [
      { label: 'Medical Referrals', active: true },
      { label: 'Health Profiles' },
      { label: 'Verify Activity' },
      { label: 'Report / Refer' },
      { label: 'Permissions' },
      { label: 'Notifications' },
    ],
    boundaryNote:
      'Isolated exclusively to authorized Health Personnel. Clinical records and visit notes are blocked from teachers, directors, owners, and parents.',
    accent: 'text-red-700',
    columns: ['Reference', 'Student', 'Priority', 'Status', 'Visibility'],
    rows: [
      {
        cells: ['VER-2026-K4P9', 'Sample Student A', 'Urgent', 'In Review', 'Health Only'],
        tone: 'red',
      },
      {
        cells: ['VER-2026-H5Q2', 'Sample Student G', 'Normal', 'Action Taken', 'Health Only'],
        tone: 'sky',
      },
      {
        cells: ['VER-2026-H9V6', 'Sample Student H', 'Normal', 'Cleared to Return', 'Health Only'],
        tone: 'emerald',
      },
    ],
    summaryLabel: 'Privacy Guarantee',
    summaryText: 'Enforced in database security rules so sensitive medical details never appear in general activity views.',
  },
  {
    id: 'discipline',
    label: 'Discipline',
    title: 'Discipline Cases & Case History',
    nav: [
      { label: 'Discipline Cases', active: true },
      { label: 'Incident Log' },
      { label: 'Verify Activity' },
      { label: 'Permissions' },
      { label: 'Announcements' },
      { label: 'Notifications' },
    ],
    boundaryNote:
      'Restricted to Discipline Officers and authorized school leadership. Every decision appends an immutable timeline entry.',
    accent: 'text-amber-700',
    columns: ['Reference', 'Student', 'Priority', 'Status', 'Export'],
    rows: [
      {
        cells: ['VER-2026-D2J5', 'Sample Student J', 'High', 'In Review', 'History logged'],
        tone: 'amber',
      },
      {
        cells: ['VER-2026-D7K2', 'Sample Student K', 'Normal', 'Action Taken', 'Decision saved'],
        tone: 'sky',
      },
      {
        cells: ['VER-2026-D1P8', 'Sample Student L', 'Low', 'Closed', 'CSV available'],
        tone: 'emerald',
      },
    ],
    summaryLabel: 'Accountability',
    summaryText: 'Maintain complete investigation logs, record actions taken, and export authorized school reports.',
  },
  {
    id: 'director',
    label: 'Director',
    title: 'School Operations Oversight',
    nav: [
      { label: 'Overview', active: true },
      { label: 'Verify Activity' },
      { label: 'Welfare Cases' },
      { label: 'Discipline Cases' },
      { label: 'Attendance' },
      { label: 'Staff & Classes' },
    ],
    boundaryNote:
      'Cross-department operational visibility across staff, attendance, welfare, and discipline — with medical notes kept isolated.',
    accent: 'text-slate-900',
    columns: ['Module', 'Scope', 'Oversight Access', 'Medical Notes'],
    rows: [
      {
        cells: ['Attendance & Academics', 'All classrooms', 'Full review & CSV', 'Not included'],
        tone: 'sky',
      },
      {
        cells: ['Welfare & Discipline', 'Assigned cases', 'Oversight & history', 'Isolated'],
        tone: 'sky',
      },
      {
        cells: ['Permissions & Notices', 'School-wide', 'Approve & publish', 'Not included'],
        tone: 'emerald',
      },
    ],
    summaryLabel: 'Operational Control',
    summaryText: 'Monitor daily activity, approve permissions, coordinate staff, and export school-wide operational summaries.',
  },
  {
    id: 'parent',
    label: 'Parent Portal',
    title: 'Verified Linked Children',
    nav: [
      { label: 'Linked Children', active: true },
      { label: 'Attendance' },
      { label: 'Academic Progress' },
      { label: 'Permissions' },
      { label: 'Announcements' },
    ],
    boundaryNote:
      'Strictly limited to children explicitly verified and linked to the parent account by the school.',
    accent: 'text-sky-700',
    columns: ['Record Area', 'Student Scope', 'Access Level', 'Login Policy'],
    rows: [
      {
        cells: ['Attendance History', 'Linked child only', 'View only', 'Adult account'],
        tone: 'emerald',
      },
      {
        cells: ['Academic Assessments', 'Linked child only', 'View only', 'Adult account'],
        tone: 'sky',
      },
      {
        cells: ['Exit & Event Permissions', 'Linked child only', 'Submit & track', 'Verified link'],
        tone: 'sky',
      },
    ],
    summaryLabel: 'Family Trust',
    summaryText: 'Parents never see other students, staff records, or internal department notes. Students hold no logins.',
  },
];

const ROLE_ICONS: Record<PreviewRole, typeof Activity> = {
  teacher: BookOpen,
  animateur: HeartHandshake,
  health: HeartPulse,
  discipline: ShieldAlert,
  director: Users,
  parent: ShieldCheck,
};

const TONE_CLASS = {
  sky: 'text-sky-700',
  amber: 'text-amber-700',
  red: 'text-red-700',
  emerald: 'text-emerald-700',
};

export function DashboardShowcase() {
  const [activeId, setActiveId] = useState<PreviewRole>('teacher');
  const active = ROLE_VIEWS.find((r) => r.id === activeId) || ROLE_VIEWS[0];

  useEffect(() => {
    if (!hasPreferenceConsent()) return;
    const saved = getCookie('circa_preview_role');
    if (saved && ROLE_VIEWS.some((r) => r.id === saved)) {
      setActiveId(saved as PreviewRole);
    }
  }, []);

  const handleSelectRole = (roleId: PreviewRole) => {
    setActiveId(roleId);
    if (hasPreferenceConsent()) {
      setCookie('circa_preview_role', roleId);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-[0_20px_50px_-24px_rgba(15,23,42,0.18)] overflow-hidden">
      {/* Interactive role selector bar */}
      <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="/favicon.png"
            alt=""
            className="w-5 h-5 object-contain shrink-0"
            referrerPolicy="no-referrer"
          />
          <span className="text-xs font-semibold text-slate-900 truncate">
            CIRCA Workspace Preview
          </span>
        </div>
        <div
          role="tablist"
          aria-label="Preview CIRCA role dashboards"
          className="flex items-center gap-1 overflow-x-auto pb-0.5 sm:pb-0"
        >
          {ROLE_VIEWS.map((role) => {
            const Icon = ROLE_ICONS[role.id];
            const selected = role.id === activeId;
            return (
              <button
                key={role.id}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => handleSelectRole(role.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selected
                    ? 'bg-sky-700 text-white'
                    : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                {role.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Simulated dashboard body */}
      <div className="grid grid-cols-1 md:grid-cols-12 min-h-[320px]">
        {/* Sidebar preview */}
        <aside className="hidden md:flex md:col-span-3 flex-col justify-between bg-slate-50/70 border-r border-slate-200 p-4">
          <div className="space-y-4">
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-slate-900">Pilot School Workspace</p>
              <p className="text-[11px] text-slate-500">Role: {active.label}</p>
            </div>
            <ul className="space-y-1 text-xs">
              {active.nav.map((item) => (
                <li
                  key={item.label}
                  className={`px-2.5 py-1.5 rounded-md ${
                    item.active
                      ? 'bg-sky-100 text-sky-900 font-semibold'
                      : 'text-slate-600'
                  }`}
                >
                  {item.label}
                </li>
              ))}
            </ul>
          </div>
          <div className="pt-3 border-t border-slate-200 flex items-center gap-1.5 text-[11px] text-slate-500">
            <Lock className="w-3 h-3 shrink-0 text-slate-400" aria-hidden="true" />
            <span>Isolated school scope</span>
          </div>
        </aside>

        {/* Main panel preview */}
        <div className="md:col-span-9 p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-sm sm:text-base font-semibold text-slate-900">
                  {active.title}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">{active.summaryText}</p>
              </div>
              <div className="flex items-center gap-2 text-slate-400 shrink-0">
                <Search className="w-4 h-4" aria-hidden="true" />
                <Bell className="w-4 h-4" aria-hidden="true" />
                <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
              </div>
            </div>

            <div className="border border-slate-200 rounded-lg overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    {active.columns.map((col) => (
                      <th key={col} className="px-3.5 py-2.5 font-medium whitespace-nowrap">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {active.rows.map((row, idx) => (
                    <tr key={idx} className="bg-white">
                      {row.cells.map((cell, cIdx) => {
                        const isRef = cell.startsWith('VER-');
                        const isStatus = cIdx === row.cells.length - 2 || cIdx === 3;
                        return (
                          <td
                            key={cIdx}
                            className={`px-3.5 py-2.5 whitespace-nowrap ${
                              isRef
                                ? 'font-mono font-medium text-sky-800'
                                : isStatus && row.tone
                                ? `font-medium ${TONE_CLASS[row.tone]}`
                                : cIdx === 1
                                ? 'font-medium text-slate-900'
                                : 'text-slate-600'
                            }`}
                          >
                            {cell}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-md px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-600">
            <div className="flex items-start gap-2">
              <Lock className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${active.accent}`} aria-hidden="true" />
              <span>{active.boundaryNote}</span>
            </div>
            <span className="text-slate-400 shrink-0">Illustrative interface preview</span>
          </div>
        </div>
      </div>
    </div>
  );
}
