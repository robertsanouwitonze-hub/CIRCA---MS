import { AlertTriangle, ArrowRight } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { DashboardShowcase } from '../components/home/DashboardShowcase';
import { useRouter } from '../context/RouterContext';

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Teachers Identify Students & Submit Reports',
    description:
      'Teachers search students by name, Student ID, or SDMS number and submit attendance, medical referrals, welfare concerns, or discipline incident reports.',
  },
  {
    num: '02',
    title: 'CIRCA Routes Reports to Responsible Personnel',
    description:
      'Each report is routed automatically to the appropriate department with priority levels and sanitized notifications that never expose confidential notes.',
  },
  {
    num: '03',
    title: 'Departments Manage Assigned Cases',
    description:
      'Animateurs manage welfare cases, Health Personnel handle medical referrals confidentially, and Discipline Officers manage investigations with immutable history.',
  },
  {
    num: '04',
    title: 'Authorized Management Monitors Operations',
    description:
      'School Owners and Directors oversee attendance, academics, welfare, discipline, and permissions while keeping clinical medical records strictly isolated.',
  },
  {
    num: '05',
    title: 'Staff Verify Activity & Confirm Returns',
    description:
      'Authorized staff verify student whereabouts using unique VER references and record real, timestamped return confirmations back to class.',
  },
];

export function HowItWorksPage() {
  const { navigate } = useRouter();

  return (
    <PublicLayout>
      {/* Header */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 py-16 lg:py-20 space-y-4">
          <p className="text-xs font-semibold text-sky-700">How CIRCA Works</p>
          <h1
            className="font-display font-bold tracking-tight text-slate-900 leading-[1.1] max-w-3xl"
            style={{ fontSize: 'clamp(2rem, 3.8vw, 3rem)', textWrap: 'balance' }}
          >
            A clear, connected workflow from report to verified return
          </h1>
          <p className="text-base text-slate-600 max-w-2xl leading-relaxed">
            Every handoff between classrooms, student welfare, health, discipline, and school leadership stays traceable and strictly isolated.
          </p>
        </div>
      </section>

      {/* 5-step connected workflow */}
      <section className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 py-16 lg:py-20 space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
            {WORKFLOW_STEPS.map((step, idx) => (
              <div key={step.num} className="space-y-3 pt-4 border-t border-slate-300">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-sky-700 tabular-nums">
                    {step.num}
                  </span>
                  {idx < WORKFLOW_STEPS.length - 1 && (
                    <ArrowRight className="hidden md:block w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                  )}
                </div>
                <h2 className="font-display text-sm font-semibold text-slate-900 leading-snug">
                  {step.title}
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">{step.description}</p>
              </div>
            ))}
          </div>

          <div className="bg-red-50 border border-red-200 rounded-lg px-5 py-4 flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-xs text-red-950 leading-relaxed">
              <strong className="font-semibold">Urgent student safety comes first:</strong> In an emergency, staff must assist the student immediately and never delay urgent medical care to complete software procedures.
            </p>
          </div>
        </div>
      </section>

      {/* Interactive Workspace Preview */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 py-16 lg:py-20 space-y-6">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold text-sky-700">Interactive Role Preview</p>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              See what each department sees inside CIRCA
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Switch tabs below to compare role views and verify how sensitive medical and discipline records remain isolated.
            </p>
          </div>
          <DashboardShowcase />
        </div>
      </section>

      {/* CTA */}
      <section className="bg-white">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 py-14 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-semibold text-slate-900">
              Explore CIRCA security boundaries
            </h2>
            <p className="text-sm text-slate-600">
              Learn how school data isolation and role-based access are enforced across every request.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/security')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-sky-700 rounded-md hover:bg-sky-800 transition-colors cursor-pointer"
            >
              Security &amp; Trust
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/contact')}
              className="px-5 py-2.5 text-sm font-semibold text-slate-900 border border-slate-300 bg-white rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Contact Us
            </button>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
