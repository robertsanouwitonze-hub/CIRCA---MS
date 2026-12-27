import { ArrowRight, Layers, Lock, ShieldCheck, Workflow } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { DashboardShowcase } from '../components/home/DashboardShowcase';
import { useRouter } from '../context/RouterContext';

const EXPLORE_PAGES = [
  {
    title: 'Features',
    description: 'Explore all 10 modules and how each school role stays separated.',
    to: '/features',
    icon: Layers,
  },
  {
    title: 'How It Works',
    description: 'Follow the 5-step connected workflow from report to verified return.',
    to: '/how-it-works',
    icon: Workflow,
  },
  {
    title: 'Security & Trust',
    description: 'Review school data isolation, health privacy, and role boundaries.',
    to: '/security',
    icon: Lock,
  },
  {
    title: 'About CIRCA',
    description: 'Read our mission, vision, and commitment to accountable schools.',
    to: '/about',
    icon: ShieldCheck,
  },
];

const PORTALS = [
  {
    title: 'School Login',
    description: 'For approved School Owners and Directors managing daily operations and staff.',
    to: '/login/school',
  },
  {
    title: 'Teacher & Staff Login',
    description: 'For Teachers, Animateurs, Health Personnel, and Discipline Officers.',
    to: '/login/staff',
  },
  {
    title: 'Parent Portal',
    description: 'For verified parents and guardians viewing their linked children.',
    to: '/login/parent',
  },
  {
    title: 'CIRCA Academy Login',
    description: 'Reserved exclusively for authorized central platform administration.',
    to: '/login/academy',
  },
];

export function HomePage() {
  const { navigate } = useRouter();

  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-white border-b border-slate-200">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(224,242,254,0.65),transparent_55%)]"
        />
        <div className="relative max-w-7xl mx-auto px-5 sm:px-6 pt-16 pb-16 lg:pt-24 lg:pb-20 space-y-12">
          <div className="max-w-3xl space-y-6">
            <p className="text-xs font-semibold text-sky-700 tracking-wide">
              CIRCA-Management System · Education Operations Platform
            </p>
            <h1
              className="font-display font-bold tracking-tight text-slate-900 leading-[1.08]"
              style={{ fontSize: 'clamp(2.25rem, 4.4vw, 3.75rem)', textWrap: 'balance' }}
            >
              One School. One System. Better Management.
            </h1>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
              Connect teachers, administrators, parents and student services through one intelligent school management platform.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('/features')}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-sky-700 rounded-md hover:bg-sky-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Explore CIRCA
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  document.getElementById('portals')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="inline-flex items-center px-6 py-3 text-sm font-semibold text-slate-900 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Access Portal
              </button>
            </div>
          </div>

          <DashboardShowcase />
        </div>
      </section>

      {/* Explore Dedicated Pages */}
      <section className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 py-14 lg:py-16">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {EXPLORE_PAGES.map((page) => {
              const Icon = page.icon;
              return (
                <button
                  key={page.to}
                  type="button"
                  onClick={() => navigate(page.to)}
                  className="group text-left bg-white border border-slate-200 rounded-lg p-6 hover:border-sky-600 transition-colors cursor-pointer flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <Icon className="w-5 h-5 text-sky-700" aria-hidden="true" />
                    <h2 className="font-display text-base font-semibold text-slate-900 group-hover:text-sky-800">
                      {page.title}
                    </h2>
                    <p className="text-xs text-slate-600 leading-relaxed">{page.description}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700">
                    Open page
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Authorized Portal Access */}
      <section id="portals" className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 py-16 lg:py-20 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-sky-700">Portal Access</p>
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
                Sign in to your authorized workspace
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              Adult accounts only · Students do not hold login credentials
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {PORTALS.map((portal) => (
              <button
                key={portal.to}
                type="button"
                onClick={() => navigate(portal.to)}
                className="group text-left bg-white border border-slate-200 rounded-lg p-5 hover:border-sky-600 transition-colors cursor-pointer flex flex-col justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <h3 className="font-display text-sm font-semibold text-slate-900 group-hover:text-sky-800">
                    {portal.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{portal.description}</p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700">
                  Continue
                  <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Closing CTA */}
      <section className="bg-white">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 py-14 lg:py-20">
          <div className="bg-sky-50 border border-sky-200 rounded-xl px-6 py-10 sm:px-12 sm:py-14 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="space-y-2.5 max-w-2xl">
              <h2
                className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900"
                style={{ textWrap: 'balance' }}
              >
                Bring Your School Operations Together.
              </h2>
              <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
                Discover a more organized, connected and accountable approach to school management.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => navigate('/contact')}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-sky-700 rounded-md hover:bg-sky-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Contact / Request a Demo
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/register-school')}
                className="inline-flex items-center px-6 py-3 text-sm font-semibold text-slate-900 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Register a School
              </button>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
