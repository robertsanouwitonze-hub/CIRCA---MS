import { useState, type ChangeEvent } from 'react';
import { Download, Upload } from 'lucide-react';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { Alert, Button } from './ui';
import {
  downloadStudentTemplate,
  parseStudentSpreadsheet,
  type OptionalImportColumns,
} from '../lib/excel';
import { validateStudentImportRows, type ValidatedImportResult } from '../lib/api';
import { db, generateId, parseFriendlyError, recordAuditLog } from '../lib/firebase';
import type { Student } from '../types/circa';

export function StudentExcelImport({
  schoolId,
  actorUid,
  existingStudents,
  onImported,
}: {
  schoolId: string;
  actorUid: string;
  existingStudents: Student[];
  onImported: () => Promise<void>;
}) {
  const [options, setOptions] = useState<OptionalImportColumns>({
    sdmsNumber: true,
    gradeLevel: true,
    parentName: true,
    parentPhone: true,
  });

  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState<ValidatedImportResult | null>(null);
  const [savedSummary, setSavedSummary] = useState('');

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setSavedSummary('');
    setReport(null);
    setParsing(true);
    try {
      const parsed = await parseStudentSpreadsheet(file);
      if (parsed.missingRequired.length > 0) {
        setError(
          `Missing required column(s): ${parsed.missingRequired.join(', ')}. Download the template below and try again.`
        );
        return;
      }
      const existingNumbers = existingStudents.map((s) => s.studentNumber);
      const validated = await validateStudentImportRows(
        parsed.rows as unknown as Record<string, unknown>[],
        existingNumbers
      );
      setReport(validated);
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setParsing(false);
      e.target.value = '';
    }
  };

  const handleCommitImport = async () => {
    if (!report || report.valid.length === 0) return;
    setImporting(true);
    setError('');
    let created = 0;
    let failed = 0;

    try {
      const CHUNK_SIZE = 400;
      for (let i = 0; i < report.valid.length; i += CHUNK_SIZE) {
        const slice = report.valid.slice(i, i + CHUNK_SIZE);
        const batch = writeBatch(db);
        for (const row of slice) {
          const id = generateId('stu');
          batch.set(doc(db, 'students', id), {
            id,
            schoolId,
            studentNumber: row.studentNumber,
            sdmsNumber: row.sdmsNumber || row.studentNumber,
            firstName: row.firstName,
            lastName: row.lastName,
            classroomId: '',
            classroomName: row.gradeLevel || '',
            gradeLevel: row.gradeLevel || '',
            parentName: row.parentName || '',
            parentPhone: row.parentPhone || '',
            parentUid: '',
            enrollmentStatus: 'Active',
            createdByUid: actorUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        try {
          await batch.commit();
          created += slice.length;
        } catch (batchErr) {
          failed += slice.length;
          setError(parseFriendlyError(batchErr));
        }
      }

      await recordAuditLog({
        scope: 'school',
        schoolId,
        actorRole: 'school_owner',
        action: 'students_excel_import',
        targetType: 'students',
        targetId: schoolId,
        summary: `Imported ${created} student record(s) from Excel (${failed} failed, ${report.invalidCount} skipped validation).`,
        outcome: failed > 0 ? 'Warning' : 'Success',
      });

      setSavedSummary(
        `Import complete: ${created} student record(s) saved to Firestore${
          failed > 0 ? `, ${failed} failed` : ''
        }${report.invalidCount > 0 ? `, ${report.invalidCount} invalid row(s) skipped` : ''}.`
      );
      setReport(null);
      await onImported();
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
      <div>
        <h3 className="font-display text-base font-semibold text-slate-900">
          Excel Student Import
        </h3>
        <p className="text-xs text-slate-600 mt-1 leading-relaxed">
          Required columns: <strong>Student ID</strong>, <strong>First Name</strong>, and <strong>Last Name</strong>. Select optional columns below before downloading your template. Records are validated on the server and saved individually to Firestore.
        </p>
      </div>

      {error && <Alert tone="error">{error}</Alert>}
      {savedSummary && <Alert tone="success">{savedSummary}</Alert>}

      <div className="flex flex-wrap gap-4 text-sm text-slate-700 border border-slate-200 rounded-md p-4 bg-slate-50">
        {[
          { key: 'sdmsNumber' as const, label: 'SDMS Number' },
          { key: 'gradeLevel' as const, label: 'Class / Grade' },
          { key: 'parentName' as const, label: 'Parent / Guardian Name' },
          { key: 'parentPhone' as const, label: 'Parent / Guardian Phone' },
        ].map((col) => (
          <label key={col.key} className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={options[col.key]}
              onChange={(e) =>
                setOptions((prev) => ({ ...prev, [col.key]: e.target.checked }))
              }
            />
            <span>{col.label}</span>
          </label>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="secondary"
          onClick={() => downloadStudentTemplate(options)}
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          Download Excel Template
        </Button>

        <label className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors cursor-pointer">
          <Upload className="w-4 h-4" aria-hidden="true" />
          {parsing ? 'Validating File...' : 'Upload Spreadsheet (.xlsx / .csv)'}
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={handleFileChange}
            disabled={parsing || importing}
          />
        </label>
      </div>

      {report && (
        <div className="space-y-4 pt-3 border-t border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-800">
              Total rows: <strong className="tabular-nums">{report.totalRows}</strong> · Valid:{' '}
              <strong className="text-emerald-700 tabular-nums">{report.validCount}</strong> · Invalid:{' '}
              <strong className="text-red-700 tabular-nums">{report.invalidCount}</strong>
            </p>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => setReport(null)}>
                Cancel Import
              </Button>
              <Button
                size="sm"
                disabled={report.validCount === 0 || importing}
                onClick={handleCommitImport}
              >
                {importing ? 'Saving...' : `Import ${report.validCount} Valid Student(s)`}
              </Button>
            </div>
          </div>

          {report.invalid.length > 0 && (
            <div className="border border-red-200 rounded-md overflow-x-auto">
              <div className="bg-red-50 px-4 py-2 text-xs font-semibold text-red-900">
                Invalid Rows (Skipped)
              </div>
              <table className="w-full text-xs">
                <thead className="bg-white border-b border-red-100 text-left text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Row</th>
                    <th className="px-3 py-2">Student ID</th>
                    <th className="px-3 py-2">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-red-50">
                  {report.invalid.map((inv) => (
                    <tr key={`${inv.rowNumber}-${inv.studentNumber}`}>
                      <td className="px-3 py-2 font-mono tabular-nums">{inv.rowNumber}</td>
                      <td className="px-3 py-2 font-mono">{inv.studentNumber || '—'}</td>
                      <td className="px-3 py-2 text-red-800">{inv.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {report.valid.length > 0 && (
            <div className="border border-slate-200 rounded-md overflow-x-auto">
              <div className="bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800">
                Preview Valid Records (First {Math.min(10, report.valid.length)})
              </div>
              <table className="w-full text-xs">
                <thead className="bg-white border-b border-slate-200 text-left text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Student ID</th>
                    <th className="px-3 py-2">Name</th>
                    <th className="px-3 py-2">Class / Grade</th>
                    <th className="px-3 py-2">Parent / Guardian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.valid.slice(0, 10).map((row) => (
                    <tr key={row.studentNumber}>
                      <td className="px-3 py-2 font-mono">{row.studentNumber}</td>
                      <td className="px-3 py-2 text-slate-900 font-medium">
                        {row.firstName} {row.lastName}
                      </td>
                      <td className="px-3 py-2 text-slate-600">{row.gradeLevel || '—'}</td>
                      <td className="px-3 py-2 text-slate-600">
                        {row.parentName ? `${row.parentName} ${row.parentPhone}` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
