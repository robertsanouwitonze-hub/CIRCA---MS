import { PublicLayout } from '../components/PublicLayout';
import { useRouter } from '../context/RouterContext';

export function AboutPage() {
  const { navigate } = useRouter();

  const sections = [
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
      body: 'Students have no login accounts on CIRCA. Only authorized teachers, academic staff, health officers, discipline officers, school owners, and verified parents/guardians can access permitted information.',
    },
    {
      num: '04',
      title: 'Built for Rwanda, Ready to Expand',
      body: 'School registration supports all 30 districts across Rwanda, sector-level location details, and optional SDMS student identifiers, while keeping the underlying architecture cleanly adaptable to regional expansion.',
    },
  ];

  return (
    <PublicLayout>
      <div className="max-w-5xl mx-auto px-6 py-16 lg:py-24 space-y-16">
        <header className="space-y-4 border-b border-slate-200 pb-10">
          <p className="text-xs font-medium text-blue-800">About CIRCA</p>
          <h1 className="font-display text-3xl lg:text-4xl font-bold tracking-tight text-slate-900">
            Centralized Integrated Record and Campus Administration
          </h1>
          <p className="text-base text-slate-600 max-w-2xl leading-relaxed">
            CIRCA is a structured school management platform designed for trustworthy administration, clear accountability, and strong protection of student welfare records.
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
          {sections.map((item) => (
            <div key={item.num} className="space-y-2.5 border-t border-slate-200 pt-6">
              <p className="font-mono text-xs text-blue-700 tabular-nums">{item.num}</p>
              <h2 className="font-display text-lg font-semibold text-slate-900">{item.title}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">{item.body}</p>
            </div>
          ))}
        </div>

        <section className="bg-slate-50 border border-slate-200 rounded-lg p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-semibold text-slate-900">How schools join CIRCA</h2>
            <p className="text-sm text-slate-600">
              Apply through our registration form or accept an invitation link issued by CIRCA Academy.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/register-school')}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Register a School
          </button>
        </section>
      </div>
    </PublicLayout>
  );
}
