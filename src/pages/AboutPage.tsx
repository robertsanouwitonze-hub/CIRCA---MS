import { ArrowRight } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { useRouter } from '../context/RouterContext';

export function AboutPage() {
  const { navigate } = useRouter();

  const missionCards = [
    {
      title: 'Mission',
      body: 'To help schools coordinate staff, records, student welfare, and parent communication reliably with strict respect for role boundaries and student privacy.',
    },
    {
      title: 'Vision',
      body: 'A standard of organized, accountable school management where authorized educators and guardians have timely clarity without scattered paper logs.',
    },
    {
      title: 'Problems We Solve',
      body: 'Disconnected notebooks, unrecorded student movements between departments, unclear handoffs, and accidental over-sharing of confidential health or discipline details.',
    },
    {
      title: 'Our Commitment',
      body: 'Practical, transparent software engineered around real school responsibilities — starting with careful pilot testing and continuous accountability improvements.',
    },
  ];

  const architecture = [
    {
      num: '01',
      title: 'Two-Level Institutional Architecture',
      body: 'CIRCA Academy oversees platform governance, school approvals, invitations, audit logs, and suspension controls. Each approved school operates inside its own isolated workspace with independent staff, departments, classrooms, and records.',
    },
    {
      num: '02',
      title: 'Strict School-Level Isolation',
      body: 'Database security rules verify both authentication and school membership on every single request. Knowing a student identifier or school code never grants access to another school or family record.',
    },
    {
      num: '03',
      title: 'Adult-Only Access & Student Privacy',
      body: 'Students have no login accounts on CIRCA. Only authorized teachers, academic staff, animateurs, directors, health personnel, discipline officers, school owners, and verified parents/guardians can access permitted information.',
    },
    {
      num: '04',
      title: 'Built for Rwanda, Ready to Expand',
      body: 'School registration supports all 30 districts across Rwanda, sector-level location details, and optional SDMS student identifiers, while keeping the underlying architecture cleanly adaptable to regional expansion.',
    },
  ];

  return (
    <PublicLayout>
      <div className="max-w-7xl mx-auto px-5 sm:px-6 py-16 lg:py-24 space-y-16">
        <header className="space-y-4 border-b border-slate-200 pb-10">
          <p className="text-xs font-semibold text-sky-700">About CIRCA</p>
          <h1
            className="font-display font-bold tracking-tight text-slate-900 max-w-3xl leading-[1.1]"
            style={{ fontSize: 'clamp(2rem, 3.8vw, 3rem)', textWrap: 'balance' }}
          >
            Built for clear, accountable school administration
          </h1>
          <p className="text-base text-slate-600 max-w-2xl leading-relaxed">
            CIRCA-Management System brings everyday school operations, student care coordination, and family communication into a single dependable workspace with strict school-level isolation.
          </p>
        </header>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {missionCards.map((card) => (
            <div key={card.title} className="space-y-2.5 border-t border-slate-200 pt-6">
              <h2 className="font-display text-lg font-semibold text-slate-900">{card.title}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">{card.body}</p>
            </div>
          ))}
        </section>

        <section className="space-y-8">
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            How CIRCA Is Structured
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
            {architecture.map((item) => (
              <div key={item.num} className="space-y-2.5 border-t border-slate-200 pt-6">
                <p className="font-mono text-xs text-sky-700 tabular-nums">{item.num}</p>
                <h3 className="font-display text-lg font-semibold text-slate-900">{item.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{item.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-slate-50 border border-slate-200 rounded-lg p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-semibold text-slate-900">How schools join CIRCA</h2>
            <p className="text-sm text-slate-600">
              Apply through our registration form or accept an invitation link issued by CIRCA Academy.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/features')}
              className="px-5 py-2.5 text-sm font-semibold text-slate-900 border border-slate-300 bg-white rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
            >
              View Features
            </button>
            <button
              type="button"
              onClick={() => navigate('/register-school')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-sky-700 rounded-md hover:bg-sky-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Register a School
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>
    </PublicLayout>
  );
}
