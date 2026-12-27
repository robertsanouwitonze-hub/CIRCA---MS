import { PublicLayout } from '../components/PublicLayout';
import { openCookieSettings } from '../components/CookieConsent';
import { useRouter } from '../context/RouterContext';

export function PrivacyPolicyPage() {
  const { navigate } = useRouter();

  return (
    <PublicLayout>
      <article className="max-w-3xl mx-auto px-6 py-16 lg:py-24 space-y-10">
        <header className="space-y-3 border-b border-slate-200 pb-8">
          <p className="text-xs font-semibold text-sky-700">Legal</p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900">
            Privacy Policy
          </h1>
          <p className="text-sm text-slate-500">
            CIRCA-Management System · Effective {new Date().getFullYear()}
          </p>
        </header>

        <section className="space-y-3 text-sm text-slate-700 leading-relaxed">
          <h2 className="font-display text-lg font-semibold text-slate-900">1. Information Responsibility</h2>
          <p>
            CIRCA processes school administrative records, staff account profiles, student enrollment records, attendance logs, permission requests, and department-isolated welfare, discipline, and health records solely to support authorized school operations.
          </p>
        </section>

        <section className="space-y-3 text-sm text-slate-700 leading-relaxed">
          <h2 className="font-display text-lg font-semibold text-slate-900">2. School-Level Isolation &amp; Role Boundaries</h2>
          <p>
            Each school workspace is strictly isolated so staff and parents from one school cannot access records belonging to another school. Confidential health records are restricted solely to authorized Health Personnel, and students do not hold login accounts.
          </p>
        </section>

        <section className="space-y-3 text-sm text-slate-700 leading-relaxed">
          <h2 className="font-display text-lg font-semibold text-slate-900">3. Parent &amp; Guardian Access</h2>
          <p>
            Parent Portal accounts can access only records for children explicitly verified and linked by an authorized school administrator. Parents cannot view other students or internal staff case notes.
          </p>
        </section>

        <section className="space-y-3 text-sm text-slate-700 leading-relaxed">
          <h2 className="font-display text-lg font-semibold text-slate-900">4. Cookies &amp; Preferences</h2>
          <p>
            CIRCA uses essential first-party cookies for authentication reliability and storing your consent choice, plus optional preference cookies to remember non-sensitive interface selections. You can update your choice anytime:{' '}
            <button
              type="button"
              onClick={openCookieSettings}
              className="text-sky-700 underline font-medium cursor-pointer"
            >
              Manage Cookie Preferences
            </button>
            .
          </p>
        </section>

        <section className="space-y-3 text-sm text-slate-700 leading-relaxed">
          <h2 className="font-display text-lg font-semibold text-slate-900">5. Auditability &amp; Contact</h2>
          <p>
            Important administrative and case actions are logged for accountability. For privacy inquiries or data correction requests, contact your school administration or reach CIRCA Academy through the{' '}
            <button
              type="button"
              onClick={() => navigate('/contact')}
              className="text-sky-700 underline font-medium cursor-pointer"
            >
              Contact page
            </button>
            .
          </p>
        </section>
      </article>
    </PublicLayout>
  );
}

export function TermsOfServicePage() {
  const { navigate } = useRouter();

  return (
    <PublicLayout>
      <article className="max-w-3xl mx-auto px-6 py-16 lg:py-24 space-y-10">
        <header className="space-y-3 border-b border-slate-200 pb-8">
          <p className="text-xs font-semibold text-sky-700">Legal</p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900">
            Terms of Service
          </h1>
          <p className="text-sm text-slate-500">
            CIRCA-Management System · Effective {new Date().getFullYear()}
          </p>
        </header>

        <section className="space-y-3 text-sm text-slate-700 leading-relaxed">
          <h2 className="font-display text-lg font-semibold text-slate-900">1. Authorized Use</h2>
          <p>
            Access to CIRCA is restricted to approved schools, invited adult staff members, verified parents or guardians, and authorized CIRCA Academy administrators. Sharing credentials or attempting to bypass role restrictions is prohibited.
          </p>
        </section>

        <section className="space-y-3 text-sm text-slate-700 leading-relaxed">
          <h2 className="font-display text-lg font-semibold text-slate-900">2. School Responsibilities</h2>
          <p>
            Schools remain responsible for verifying staff roles, maintaining accurate student and parent linkage records, and complying with applicable education and student-protection rules in their jurisdiction.
          </p>
        </section>

        <section className="space-y-3 text-sm text-slate-700 leading-relaxed">
          <h2 className="font-display text-lg font-semibold text-slate-900">3. Emergency Situations</h2>
          <p>
            CIRCA supports coordination and record-keeping. Staff must never delay urgent medical care or immediate student safety intervention in order to complete software workflows.
          </p>
        </section>

        <section className="space-y-3 text-sm text-slate-700 leading-relaxed">
          <h2 className="font-display text-lg font-semibold text-slate-900">4. Questions &amp; Support</h2>
          <p>
            School owners and administrators may submit questions regarding onboarding, account status, or suspension reviews via the{' '}
            <button
              type="button"
              onClick={() => navigate('/contact')}
              className="text-sky-700 underline font-medium cursor-pointer"
            >
              Contact page
            </button>
            .
          </p>
        </section>
      </article>
    </PublicLayout>
  );
}
