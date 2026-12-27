import {
  ArrowRight,
  BarChart3,
  Building2,
  ClipboardCheck,
  GraduationCap,
  HeartHandshake,
  HeartPulse,
  ShieldAlert,
  UserCheck,
  UserCog,
  Users,
} from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { useRouter } from '../context/RouterContext';

const FEATURES = [
  {
    title: 'Student Management',
    description:
      'Maintain accurate school-specific student records identified by Student ID and SDMS number, with bulk import and zero student login accounts.',
    icon: GraduationCap,
  },
  {
    title: 'Attendance Management',
    description:
      'Record daily attendance statuses across classrooms with clear timestamps, notes, and leadership oversight.',
    icon: UserCheck,
  },
  {
    title: 'Student Care and Welfare',
    description:
      'Equip Animateurs with dedicated welfare case queues, follow-up logs, and controlled referrals to Health Personnel.',
    icon: HeartHandshake,
  },
  {
    title: 'Health Management',
    description:
      'Store clinic visits and medical referrals inside a confidential module accessible exclusively to authorized Health Personnel.',
    icon: HeartPulse,
  },
  {
    title: 'Discipline Management',
    description:
      'Track incident reports, investigations, decisions, and full case timelines with role-restricted visibility.',
    icon: ShieldAlert,
  },
  {
    title: 'Student Permission Management',
    description:
      'Coordinate exit passes, medical leave, event participation, and parent pickup requests with auditable approval decisions.',
    icon: ClipboardCheck,
  },
  {
    title: 'Staff Management',
    description:
      'Invite teachers, officers, directors, and administrators via school-scoped invitation links with distinct role assignments.',
    icon: UserCog,
  },
  {
    title: 'Parent Portal',
    description:
      'Connect verified parents and guardians strictly to their own linked children for transparent updates and permission tracking.',
    icon: Users,
  },
  {
    title: 'Reports and Analytics',
    description:
      'Export authorized attendance, discipline, and operational case records to CSV for school review and accountability.',
    icon: BarChart3,
  },
  {
    title: 'School Administration',
    description:
      'Configure departments, classrooms, announcements, and platform-guided policies from a structured administrative workspace.',
    icon: Building2,
  },
];

const CONNECTED_ROLES = [
  {
    name: 'Students',
    scope: 'Central master identity linked to school and SDMS ID. No student login accounts are created.',
    icon: GraduationCap,
  },
  {
    name: 'Teachers',
    scope: 'Search students, record attendance, submit referrals, request permissions, and confirm returns.',
    icon: UserCheck,
  },
  {
    name: 'School Administrators',
    scope: 'School Owners and Directors oversee staff, departments, classrooms, operations, and reports.',
    icon: Building2,
  },
  {
    name: 'Animateurs',
    scope: 'Receive welfare notifications, manage student care cases, record follow-ups, and refer to Health.',
    icon: HeartHandshake,
  },
  {
    name: 'Discipline Officers',
    scope: 'Handle incident reports, investigations, decisions, immutable case history, and authorized exports.',
    icon: ShieldAlert,
  },
  {
    name: 'Health Personnel',
    scope: 'Manage confidential medical referrals, clinic profiles, visits, follow-ups, and return clearances.',
    icon: HeartPulse,
  },
  {
    name: 'Parents & Guardians',
    scope: 'Access verified linked children only for attendance updates, communications, and permissions.',
    icon: Users,
  },
];

export function FeaturesPage() {
  const { navigate } = useRouter();

  return (
    <PublicLayout>
      {/* Header */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 py-16 lg:py-20 space-y-4">
          <p className="text-xs font-semibold text-sky-700">Platform Features</p>
          <h1
            className="font-display font-bold tracking-tight text-slate-900 leading-[1.1] max-w-3xl"
            style={{ fontSize: 'clamp(2rem, 3.8vw, 3rem)', textWrap: 'balance' }}
          >
            Structured tools for every core school operation
          </h1>
          <p className="text-base text-slate-600 max-w-2xl leading-relaxed">
            Every module communicates through a shared, school-isolated student record so teams coordinate clearly without exposing sensitive department files.
          </p>
        </div>
      </section>

      {/* 10 Feature Modules */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 py-14 lg:py-20">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <article
                  key={feature.title}
                  className="bg-white border border-slate-200 rounded-lg p-6 hover:border-sky-300 hover:bg-sky-50/20 transition-colors duration-150 flex flex-col gap-3"
                >
                  <div className="w-10 h-10 rounded-md bg-sky-50 border border-sky-100 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5 text-sky-700" aria-hidden="true" />
                  </div>
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    {feature.title}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {feature.description}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Connected Roles */}
      <section className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 py-16 lg:py-20 space-y-10">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-xs font-semibold text-sky-700">Connected Ecosystem</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Built around clearly separated school roles
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Each authorized adult receives only the workspace, tools, and records required for their role.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 border border-slate-200 rounded-lg overflow-hidden">
            {CONNECTED_ROLES.map((role) => {
              const Icon = role.icon;
              return (
                <div key={role.name} className="bg-white p-6 space-y-2.5">
                  <Icon className="w-5 h-5 text-sky-700" aria-hidden="true" />
                  <h3 className="font-display text-sm font-semibold text-slate-900">{role.name}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{role.scope}</p>
                </div>
              );
            })}
            <div className="bg-sky-50/80 p-6 flex flex-col justify-between gap-4">
              <div className="space-y-1.5">
                <p className="font-display text-sm font-semibold text-slate-900">
                  See how roles connect
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Walk through the 5-step workflow from classroom report to verified return.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/how-it-works')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-800 hover:text-sky-900 cursor-pointer"
              >
                How It Works
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-white">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 py-14 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-semibold text-slate-900">
              Want to review these modules with your school team?
            </h2>
            <p className="text-sm text-slate-600">
              Submit an inquiry or register your school for CIRCA Academy review.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/contact')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-sky-700 rounded-md hover:bg-sky-800 transition-colors cursor-pointer"
            >
              Request a Demo
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/register-school')}
              className="px-5 py-2.5 text-sm font-semibold text-slate-900 border border-slate-300 bg-white rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Register a School
            </button>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
