import {
  ArrowRight,
  Database,
  HeartPulse,
  KeyRound,
  Lock,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { useRouter } from '../context/RouterContext';

const SECURITY_PILLARS = [
  {
    title: 'Role-Based Access',
    description:
      'Distinct dashboards and database rules separate School Owners, Directors, Teachers, Animateurs, Discipline Officers, Health Personnel, and Parents.',
    icon: ShieldCheck,
  },
  {
    title: 'Protected Student Records',
    description:
      'Health records and clinic visit notes are restricted strictly to Health Personnel, and never appear in teacher or general verification views.',
    icon: HeartPulse,
  },
  {
    title: 'School Data Isolation',
    description:
      'Every database request checks school membership so records belonging to one school are never accessible to another school.',
    icon: Database,
  },
  {
    title: 'Controlled Permissions',
    description:
      'Sensitive approvals, case updates, and school settings remain restricted to explicitly authorized roles with self-approval protections.',
    icon: Lock,
  },
  {
    title: 'Account Security',
    description:
      'Adult-only authentication via verified invitations and secure sign-in protects access. Students do not hold login accounts.',
    icon: KeyRound,
  },
  {
    title: 'Responsible Information Management',
    description:
      'Important administrative and case actions create immutable audit entries supporting transparent, accountable school operations.',
    icon: Shield,
  },
];

const ISOLATION_MATRIX = [
  { area: 'Health Profiles & Clinic Visits', allowed: 'Health Personnel only', blocked: 'Teachers, Animateurs, Directors, Owners, Parents, Academy' },
  { area: 'Discipline Cases & History', allowed: 'Discipline Officer, Director, School Owner', blocked: 'Teachers, Animateurs, Health Personnel, Parents' },
  { area: 'Welfare Cases & Follow-Ups', allowed: 'Animateur, Director, School Owner', blocked: 'Unassigned staff, Parents, other schools' },
  { area: 'Student Activity Verification', allowed: 'Authorized school staff (sanitized)', blocked: 'No clinical or discipline notes exposed' },
  { area: 'Parent Portal Records', allowed: 'Verified linked parent/guardian only', blocked: 'All other students and internal case notes' },
  { area: 'Student Login Accounts', allowed: 'None (adult-only platform)', blocked: 'Students never hold credentials' },
];

export function SecurityPage() {
  const { navigate } = useRouter();

  return (
    <PublicLayout>
      <section className="bg-slate-900 text-white">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 py-16 lg:py-20 space-y-4">
          <p className="text-xs font-semibold text-sky-300 tracking-wide">Security &amp; Trust</p>
          <h1
            className="font-display font-bold tracking-tight text-white leading-[1.1] max-w-3xl"
            style={{ fontSize: 'clamp(2rem, 3.8vw, 3rem)', textWrap: 'balance' }}
          >
            Designed around strict isolation and accountable access
          </h1>
          <p className="text-base text-slate-300 max-w-2xl leading-relaxed">
            Access rules are enforced in database security policies on every request — not hidden merely in the user interface.
          </p>
        </div>
      </section>

      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 py-16 lg:py-20">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {SECURITY_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <article
                  key={pillar.title}
                  className="bg-white border border-slate-200 rounded-lg p-6 space-y-3"
                >
                  <div className="w-10 h-10 rounded-md bg-sky-50 border border-sky-100 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5 text-sky-700" aria-hidden="true" />
                  </div>
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    {pillar.title}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">{pillar.description}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 py-16 lg:py-20 space-y-6">
          <div className="max-w-2xl space-y-2">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              Data Separation Overview
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Clear boundaries ensure sensitive records remain accessible only to authorized roles within their own school.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="px-5 py-3 font-semibold">Record Area</th>
                  <th className="px-5 py-3 font-semibold">Authorized Access</th>
                  <th className="px-5 py-3 font-semibold">Boundary / Exclusion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ISOLATION_MATRIX.map((row) => (
                  <tr key={row.area}>
                    <td className="px-5 py-3.5 font-medium text-slate-900 whitespace-nowrap">{row.area}</td>
                    <td className="px-5 py-3.5 text-emerald-800">{row.allowed}</td>
                    <td className="px-5 py-3.5 text-slate-600">{row.blocked}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="bg-white">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 py-14 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-semibold text-slate-900">
              Questions about privacy or school access policies?
            </h2>
            <p className="text-sm text-slate-600">
              Review our Privacy Policy or contact CIRCA Academy administration directly.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/privacy')}
              className="px-5 py-2.5 text-sm font-semibold text-slate-900 border border-slate-300 bg-white rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => navigate('/contact')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-sky-700 rounded-md hover:bg-sky-800 transition-colors cursor-pointer"
            >
              Contact Support
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
