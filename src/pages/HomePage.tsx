import { ArrowRight } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { useRouter } from '../context/RouterContext';

const PORTALS = [
  {
    title: 'School Owner Login',
    description: 'Manage school profile, staff, departments, and students.',
    to: '/login/school',
  },
  {
    title: 'Teacher & Staff Login',
    description: 'Classrooms, attendance, health, discipline, and permissions.',
    to: '/login/staff',
  },
  {
    title: 'Parent Portal Login',
    description: 'View linked children, attendance, and permissions.',
    to: '/login/parent',
  },
  {
    title: 'CIRCA Academy Login',
    description: 'Authorized central platform administration only.',
    to: '/login/academy',
  },
];

export function HomePage() {
  const { navigate } = useRouter();

  return (
    <PublicLayout>
      {/* Minimal Hero */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-6 py-20 lg:py-28 space-y-6">
          <p className="text-xs font-semibold text-blue-700 tracking-wide uppercase">
            CIRCA-Management System
          </p>
          <h1
            className="font-display font-bold tracking-tight text-slate-900 leading-[1.12] max-w-3xl"
            style={{ fontSize: 'clamp(2.25rem, 4.2vw, 3.25rem)', textWrap: 'balance' }}
          >
            Simple, secure management for approved schools.
          </h1>
          <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
            Manage school registration, staff roles, students, attendance, permissions, health, and discipline records with strict school-level isolation. No student login accounts.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/register-school')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors cursor-pointer"
            >
              Register a School
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/about')}
              className="inline-flex items-center px-5 py-2.5 text-sm font-medium text-slate-800 border border-slate-300 bg-white rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
            >
              About
            </button>
          </div>
        </div>
      </section>

      {/* Portal Access */}
      <section className="max-w-5xl mx-auto px-6 py-16">
        <div className="mb-8 space-y-1">
          <h2 className="font-display text-xl font-semibold text-slate-900">
            Authorized Portals
          </h2>
          <p className="text-sm text-slate-600">
            Select your portal to sign in.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {PORTALS.map((portal) => (
            <button
              key={portal.to}
              type="button"
              onClick={() => navigate(portal.to)}
              className="text-left p-5 bg-white border border-slate-200 rounded-md hover:border-blue-700 transition-colors cursor-pointer space-y-1"
            >
              <div className="font-semibold text-sm text-slate-900">{portal.title}</div>
              <div className="text-xs text-slate-600">{portal.description}</div>
            </button>
          ))}
        </div>
      </section>
    </PublicLayout>
  );
}
