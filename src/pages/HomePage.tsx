import { ArrowRight } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { useRouter } from '../context/RouterContext';

const HERO_IMG = '/src/assets/images/hero_campus_rwanda_1797771632779.jpg';
const ADMIN_IMG = '/src/assets/images/about_administration_1797771633024.jpg';
const CLASSROOM_IMG = '/src/assets/images/feature_classroom_1797771633943.jpg';
const WELLNESS_IMG = '/src/assets/images/feature_wellness_campus_1797771633574.jpg';

export function HomePage() {
  const { navigate } = useRouter();

  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="bg-gradient-to-b from-sky-50/70 via-white to-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-xs font-medium text-blue-800 tracking-wide">
              Rwanda school operations · Multi-tenant platform
            </p>
            <h1
              className="font-display font-bold tracking-tight text-slate-900 leading-[1.1]"
              style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', textWrap: 'balance' }}
            >
              Structured campus records for every approved school.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              CIRCA connects central platform governance through CIRCA Academy with independent school workspaces, teacher workflows, verified parent access, and strictly isolated health and discipline records.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => navigate('/register-school')}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors cursor-pointer"
              >
                Register a School
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/about')}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-slate-800 border border-slate-300 bg-white rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Learn How It Works
              </button>
            </div>
            <p className="text-xs text-slate-500 pt-1">
              Strict school-level isolation · Role-based permissions · No student login accounts
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[300px] lg:min-h-[420px] rounded-lg overflow-hidden border border-slate-200 bg-sky-100">
              <img
                src={HERO_IMG}
                alt="Modern secondary school campus in Kigali, Rwanda with white plaster buildings and sunlit walkways"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Core Platform Pillars */}
      <section className="max-w-7xl mx-auto px-6 py-20">
        <div className="max-w-2xl mb-14 space-y-3">
          <h2 className="font-display text-3xl font-semibold tracking-tight text-slate-900">
            One platform governance layer. Independent school workspaces.
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Every institution approved by CIRCA Academy receives an isolated database scope. Accounts, staff invitations, classrooms, and records never cross school boundaries.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <article className="lg:col-span-7 border border-slate-200 rounded-lg overflow-hidden bg-white flex flex-col">
            <div className="aspect-[16/9] bg-slate-100 overflow-hidden">
              <img
                src={ADMIN_IMG}
                alt="School administration workspace desk overlooking a campus courtyard"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-8 space-y-3">
              <h3 className="font-display text-xl font-semibold text-slate-900">
                01. School Governance &amp; Onboarding
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
                Schools submit verified registration requests or apply via Academy-issued invitation links. Approval, activation, suspension, and restoration are enforced directly on the backend database rules.
              </p>
            </div>
          </article>

          <article className="lg:col-span-5 border border-slate-200 rounded-lg overflow-hidden bg-white flex flex-col">
            <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
              <img
                src={CLASSROOM_IMG}
                alt="Bright modern secondary classroom prepared for instruction"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-8 space-y-3">
              <h3 className="font-display text-xl font-semibold text-slate-900">
                02. Departments, Classrooms &amp; Student Imports
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Separate department and classroom structures, SDMS-ready student lookup for authorized staff, attendance tracking, and validated Excel spreadsheet imports with duplicate detection.
              </p>
            </div>
          </article>

          <article className="lg:col-span-5 border border-slate-200 rounded-lg overflow-hidden bg-white flex flex-col">
            <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
              <img
                src={WELLNESS_IMG}
                alt="School wellness courtyard pavilion with frosted blue entrance doors"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-8 space-y-3">
              <h3 className="font-display text-xl font-semibold text-slate-900">
                03. Restricted Health &amp; Discipline Records
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Medical visits and sensitive health notes are locked exclusively to authorized health officers. Discipline incidents remain restricted to designated officers and the school owner.
              </p>
            </div>
          </article>

          <div className="lg:col-span-7 border border-slate-200 rounded-lg bg-slate-50 p-8 lg:p-10 flex flex-col justify-between space-y-8">
            <div className="space-y-3">
              <h3 className="font-display text-xl font-semibold text-slate-900">
                04. Verified Adult-Only Portals
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
                Students never receive login credentials. Every record is accessed exclusively by verified adults through role-scoped portals with server-enforced membership checks and audit trails.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => navigate('/login/school')}
                className="text-left p-4 bg-white border border-slate-200 rounded-md hover:border-blue-600 transition-colors cursor-pointer"
              >
                <div className="font-semibold text-sm text-slate-900">School Owner Login</div>
                <div className="text-xs text-slate-500 mt-1">Manage profile, staff, departments, and students</div>
              </button>
              <button
                type="button"
                onClick={() => navigate('/login/staff')}
                className="text-left p-4 bg-white border border-slate-200 rounded-md hover:border-blue-600 transition-colors cursor-pointer"
              >
                <div className="font-semibold text-sm text-slate-900">Teacher &amp; Staff Login</div>
                <div className="text-xs text-slate-500 mt-1">Classrooms, attendance, health, discipline, permissions</div>
              </button>
              <button
                type="button"
                onClick={() => navigate('/login/parent')}
                className="text-left p-4 bg-white border border-slate-200 rounded-md hover:border-blue-600 transition-colors cursor-pointer"
              >
                <div className="font-semibold text-sm text-slate-900">Parent Portal Login</div>
                <div className="text-xs text-slate-500 mt-1">View verified children, attendance, and permissions</div>
              </button>
              <button
                type="button"
                onClick={() => navigate('/login/academy')}
                className="text-left p-4 bg-white border border-slate-200 rounded-md hover:border-blue-600 transition-colors cursor-pointer"
              >
                <div className="font-semibold text-sm text-slate-900">CIRCA Academy Login</div>
                <div className="text-xs text-slate-500 mt-1">Authorized central platform administration only</div>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Onboarding CTA */}
      <section className="bg-sky-50 border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-16 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div className="max-w-xl space-y-2">
            <h2 className="font-display text-2xl font-semibold text-slate-900">
              Ready to bring your school onto CIRCA?
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Submit your school application for review by CIRCA Academy, or use an official Academy invitation link if your institution has already been invited.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/register-school')}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              Apply for School Access
            </button>
            <button
              type="button"
              onClick={() => navigate('/contact')}
              className="px-5 py-2.5 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              Contact Administration
            </button>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
