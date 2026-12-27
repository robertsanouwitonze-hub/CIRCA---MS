import { useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { Alert, Button, Field, Select, Textarea } from '../ui';
import { StudentSearchPicker } from './StudentSearchPicker';
import {
  CASE_CATEGORY_LABELS,
  createStudentCaseAtomic,
} from '../../lib/cases';
import { parseFriendlyError } from '../../lib/firebase';
import {
  SCHOOL_ROLE_LABELS,
  type CaseCategory,
  type CasePriority,
  type SchoolRole,
  type Student,
} from '../../types/circa';

export function CaseReportForm({
  schoolId,
  students,
  actorUid,
  actorEmail,
  actorName,
  actorRole,
  defaultCategory = 'medical',
  allowedCategories = ['medical', 'welfare', 'discipline'],
  onSubmitted,
}: {
  schoolId: string;
  students: Student[];
  actorUid: string;
  actorEmail: string;
  actorName: string;
  actorRole: SchoolRole;
  defaultCategory?: CaseCategory;
  allowedCategories?: CaseCategory[];
  onSubmitted?: (verificationCode: string) => void;
}) {
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [category, setCategory] = useState<CaseCategory>(defaultCategory);
  const [priority, setPriority] = useState<CasePriority>('Normal');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<{
    verificationCode: string;
    studentName: string;
    category: CaseCategory;
    assignedLabel: string;
  } | null>(null);

  const assignedLabel =
    category === 'medical'
      ? SCHOOL_ROLE_LABELS.health_officer
      : category === 'welfare'
      ? SCHOOL_ROLE_LABELS.animateur
      : SCHOOL_ROLE_LABELS.discipline_officer;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setReceipt(null);
    if (!selectedStudent) {
      setError('Please search and verify the exact student before submitting.');
      return;
    }
    if (description.trim().length < 5) {
      setError('Please provide a clear factual description (at least 5 characters).');
      return;
    }
    setSubmitting(true);
    try {
      const result = await createStudentCaseAtomic({
        schoolId,
        student: selectedStudent,
        category,
        priority,
        description,
        actorUid,
        actorEmail,
        actorName,
        actorRole,
      });
      setReceipt({
        verificationCode: result.verificationCode,
        studentName: `${selectedStudent.firstName} ${selectedStudent.lastName}`,
        category,
        assignedLabel,
      });
      setSelectedStudent(null);
      setDescription('');
      setPriority('Normal');
      onSubmitted?.(result.verificationCode);
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="text-sm text-red-950 leading-relaxed">
          <p className="font-semibold">Urgent Emergency Safety Notice</p>
          <p className="text-xs text-red-900 mt-0.5">
            Never delay emergency medical assistance or immediate student safety intervention to complete software forms. Assist the student first, then log the referral record.
          </p>
        </div>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      {receipt && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-5 flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1 text-sm text-emerald-950">
            <p className="font-semibold">Report Submitted &amp; Routed</p>
            <p>
              <strong>{receipt.studentName}</strong> — {CASE_CATEGORY_LABELS[receipt.category]} has been routed securely to{' '}
              <strong>{receipt.assignedLabel}</strong>.
            </p>
            <p className="text-xs font-mono text-emerald-900">
              Verification Reference: <strong>{receipt.verificationCode}</strong>
            </p>
            <p className="text-xs text-emerald-800">
              Use the Student Activity Verification view to verify recorded whereabouts and confirm student return without viewing confidential department notes.
            </p>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-lg p-6 space-y-5"
      >
        <div className="border-b border-slate-100 pb-4">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Submit Student Referral or Incident Report
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Reports are stored confidentially in the target department. A sanitized whereabouts reference is created automatically for school verification.
          </p>
        </div>

        <StudentSearchPicker
          students={students}
          selectedStudent={selectedStudent}
          onSelect={setSelectedStudent}
          required
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Report Category">
            <Select
              value={category}
              onChange={(e) => setCategory(e.target.value as CaseCategory)}
            >
              {allowedCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {CASE_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Priority Level">
            <Select
              value={priority}
              onChange={(e) => setPriority(e.target.value as CasePriority)}
            >
              <option value="Low">Low</option>
              <option value="Normal">Normal</option>
              <option value="High">High</option>
              <option value="Urgent">Urgent</option>
            </Select>
          </Field>
        </div>

        <div className="flex items-start gap-2.5 bg-slate-50 border border-slate-200 rounded-md px-3.5 py-2.5 text-xs text-slate-700">
          <ShieldAlert className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            Confidential routing: Details entered below are accessible strictly to{' '}
            <strong>{assignedLabel}</strong>
            {category === 'medical'
              ? ' (isolated from teachers, animateurs, directors, and school owners).'
              : ' and authorized school leadership.'}
          </span>
        </div>

        <Field
          label="Factual Description"
          hint="Record observed facts, time, and location. Avoid speculation."
        >
          <Textarea
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={
              category === 'medical'
                ? 'e.g., Student reported dizziness during Period 3 in S2B and was escorted to the clinic...'
                : category === 'welfare'
                ? 'e.g., Student appeared distressed and requested support after morning assembly...'
                : 'e.g., Describe the observed incident, location, and any immediate action taken...'
            }
            required
          />
        </Field>

        <div className="flex items-center justify-end gap-3 pt-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setSelectedStudent(null);
              setDescription('');
              setPriority('Normal');
              setError('');
            }}
          >
            Reset Form
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Routing Report...' : 'Submit Secure Report'}
          </Button>
        </div>
      </form>
    </div>
  );
}
