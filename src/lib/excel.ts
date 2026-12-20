import * as XLSX from 'xlsx';

export interface OptionalImportColumns {
  gradeLevel: boolean;
  sdmsNumber: boolean;
  parentName: boolean;
  parentPhone: boolean;
}

export interface ParsedStudentRow {
  studentNumber: string;
  firstName: string;
  lastName: string;
  sdmsNumber: string;
  gradeLevel: string;
  parentName: string;
  parentPhone: string;
}

export function downloadStudentTemplate(options: OptionalImportColumns): void {
  const headers = ['Student ID', 'First Name', 'Last Name'];
  const sampleRow = ['STD-001', 'Example', 'Student'];

  if (options.sdmsNumber) {
    headers.push('SDMS Number');
    sampleRow.push('1234567890');
  }
  if (options.gradeLevel) {
    headers.push('Class / Grade');
    sampleRow.push('S4 A');
  }
  if (options.parentName) {
    headers.push('Parent / Guardian Name');
    sampleRow.push('Guardian Name');
  }
  if (options.parentPhone) {
    headers.push('Parent / Guardian Phone');
    sampleRow.push('+250788000000');
  }

  const ws = XLSX.utils.aoa_to_sheet([headers, sampleRow]);
  ws['!cols'] = headers.map(() => ({ wch: 24 }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Students');
  XLSX.writeFile(wb, 'CIRCA_Student_Import_Template.xlsx');
}

function normalizeHeader(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export async function parseStudentSpreadsheet(file: File): Promise<{
  headers: string[];
  missingRequired: string[];
  rows: ParsedStudentRow[];
}> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) {
    throw new Error('The uploaded workbook contains no sheets.');
  }
  const sheet = wb.Sheets[sheetName];
  const rawObjects = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  if (rawObjects.length === 0) {
    throw new Error('The spreadsheet has no data rows beneath the header.');
  }

  const headers = Object.keys(rawObjects[0]);
  const map = new Map<string, string>();
  headers.forEach((h) => map.set(normalizeHeader(h), h));

  const findHeader = (...candidates: string[]) => {
    for (const c of candidates) {
      const hit = map.get(normalizeHeader(c));
      if (hit) return hit;
    }
    return undefined;
  };

  const idKey = findHeader('Student ID', 'student_id', 'studentNumber', 'ID');
  const firstKey = findHeader('First Name', 'first_name', 'firstName');
  const lastKey = findHeader('Last Name', 'last_name', 'lastName', 'Surname');
  const sdmsKey = findHeader('SDMS Number', 'sdms', 'sdmsNumber');
  const gradeKey = findHeader('Class / Grade', 'Class', 'Grade', 'gradeLevel');
  const parentNameKey = findHeader('Parent / Guardian Name', 'Parent Name', 'Guardian Name', 'parentName');
  const parentPhoneKey = findHeader('Parent / Guardian Phone', 'Parent Phone', 'Guardian Phone', 'parentPhone');

  const missingRequired: string[] = [];
  if (!idKey) missingRequired.push('Student ID');
  if (!firstKey) missingRequired.push('First Name');
  if (!lastKey) missingRequired.push('Last Name');

  const rows: ParsedStudentRow[] = rawObjects.map((row) => ({
    studentNumber: idKey ? String(row[idKey] ?? '').trim() : '',
    firstName: firstKey ? String(row[firstKey] ?? '').trim() : '',
    lastName: lastKey ? String(row[lastKey] ?? '').trim() : '',
    sdmsNumber: sdmsKey ? String(row[sdmsKey] ?? '').trim() : '',
    gradeLevel: gradeKey ? String(row[gradeKey] ?? '').trim() : '',
    parentName: parentNameKey ? String(row[parentNameKey] ?? '').trim() : '',
    parentPhone: parentPhoneKey ? String(row[parentPhoneKey] ?? '').trim() : '',
  }));

  return { headers, missingRequired, rows };
}
