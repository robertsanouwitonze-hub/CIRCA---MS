import { useMemo, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import { Input } from '../ui';
import type { Student } from '../../types/circa';

export function StudentSearchPicker({
  students,
  selectedStudent,
  onSelect,
  label = 'Search & Verify Student',
  placeholder = 'Type student name, Student ID, or SDMS number...',
  required = false,
}: {
  students: Student[];
  selectedStudent: Student | null;
  onSelect: (student: Student | null) => void;
  label?: string;
  placeholder?: string;
  required?: boolean;
}) {
  const [queryText, setQueryText] = useState('');

  const matches = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return students.slice(0, 8);
    return students
      .filter(
        (s) =>
          `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) ||
          s.studentNumber.toLowerCase().includes(q) ||
          (s.sdmsNumber || '').toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [students, queryText]);

  return (
    <div className="space-y-2">
      <span className="block text-sm font-medium text-slate-800">
        {label} {required && <span className="text-red-700">*</span>}
      </span>

      {selectedStudent ? (
        <div className="flex items-center justify-between gap-3 border border-sky-300 bg-sky-50 rounded-md px-4 py-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <Check className="w-4 h-4 text-sky-700 mt-0.5 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 truncate">
                {selectedStudent.firstName} {selectedStudent.lastName}
              </p>
              <p className="text-xs text-slate-600 font-mono">
                ID: {selectedStudent.studentNumber}
                {selectedStudent.sdmsNumber && selectedStudent.sdmsNumber !== selectedStudent.studentNumber
                  ? ` · SDMS: ${selectedStudent.sdmsNumber}`
                  : ''}
                {selectedStudent.classroomName ? ` · ${selectedStudent.classroomName}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onSelect(null);
              setQueryText('');
            }}
            aria-label="Clear selected student"
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-white rounded-md cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <Input
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder={placeholder}
              className="pl-9"
            />
          </div>
          <div className="border border-slate-200 rounded-md divide-y divide-slate-100 max-h-56 overflow-y-auto bg-white">
            {matches.length === 0 ? (
              <p className="px-3 py-4 text-xs text-slate-500 text-center">
                No matching student found in your school.
              </p>
            ) : (
              matches.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelect(s)}
                  className="w-full text-left px-3 py-2.5 hover:bg-sky-50 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {s.firstName} {s.lastName}
                    </p>
                    <p className="text-xs text-slate-500 font-mono">
                      ID: {s.studentNumber}
                      {s.sdmsNumber ? ` · SDMS: ${s.sdmsNumber}` : ''}
                    </p>
                  </div>
                  <span className="text-xs text-slate-500 shrink-0">
                    {s.classroomName || s.gradeLevel || '—'}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
