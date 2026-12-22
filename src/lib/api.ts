import { auth } from './firebase';
import type { SystemServiceStatus } from '../types/circa';

async function getIdToken(): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be signed in to perform this action.');
  return user.getIdToken();
}

async function readJsonSafely<T>(res: Response, fallbackError: string): Promise<T> {
  const text = await res.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    const preview = text.trim().slice(0, 120);
    throw new Error(
      res.status === 404
        ? 'Backend API route was not found (404). Make sure vercel.json and /api/index.ts are deployed.'
        : preview || fallbackError
    );
  }
}

export async function fetchSystemStatus(): Promise<SystemServiceStatus> {
  const res = await fetch('/api/system/status');
  if (!res.ok) throw new Error('Unable to read platform service status.');
  return readJsonSafely<SystemServiceStatus>(res, 'Invalid server status response.');
}

export async function checkAcademyOwnerEmail(
  email: string
): Promise<{ authorized: boolean; error?: string }> {
  const res = await fetch('/api/academy/login/check-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  const data = await readJsonSafely<{ authorized?: boolean; error?: string }>(
    res,
    'Unable to verify email authorization.'
  );
  if (!res.ok) {
    return { authorized: false, error: data.error || 'Access denied.' };
  }
  return { authorized: Boolean(data.authorized), error: data.error };
}

export async function createAcademySession(): Promise<{
  authenticated: boolean;
  academySessionToken: string;
  expiresAt: number;
}> {
  const token = await getIdToken();
  const res = await fetch('/api/academy/login/session', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await readJsonSafely<{
    authenticated: boolean;
    academySessionToken: string;
    expiresAt: number;
    error?: string;
  }>(res, 'Could not establish Academy session.');
  if (!res.ok) throw new Error(data.error || 'Could not establish Academy session.');
  return data;
}

export async function checkAcademySession(
  sessionToken: string
): Promise<{ active: boolean; expiresAt?: number }> {
  if (!sessionToken || !auth.currentUser) return { active: false };
  const token = await getIdToken();
  const res = await fetch('/api/academy/session', {
    headers: {
      Authorization: `Bearer ${token}`,
      'X-Academy-Session': sessionToken,
    },
  });
  if (!res.ok) return { active: false };
  return readJsonSafely<{ active: boolean; expiresAt?: number }>(res, 'Session check failed.');
}

export async function logoutAcademySession(sessionToken: string): Promise<void> {
  if (!auth.currentUser) return;
  const token = await getIdToken();
  await fetch('/api/academy/logout', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'X-Academy-Session': sessionToken,
    },
  }).catch(() => {});
}

export interface ValidatedImportResult {
  totalRows: number;
  validCount: number;
  invalidCount: number;
  valid: {
    studentNumber: string;
    sdmsNumber: string;
    firstName: string;
    lastName: string;
    gradeLevel: string;
    parentName: string;
    parentPhone: string;
  }[];
  invalid: {
    rowNumber: number;
    studentNumber: string;
    reason: string;
    raw: {
      studentNumber: string;
      sdmsNumber: string;
      firstName: string;
      lastName: string;
      gradeLevel: string;
      parentName: string;
      parentPhone: string;
    };
  }[];
}

export async function validateStudentImportRows(
  rows: Record<string, unknown>[],
  existingNumbers: string[]
): Promise<ValidatedImportResult> {
  const token = await getIdToken();
  const res = await fetch('/api/students/validate-import', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ rows, existingNumbers }),
  });
  const data = await readJsonSafely<ValidatedImportResult & { error?: string }>(
    res,
    'Import validation failed.'
  );
  if (!res.ok) throw new Error(data.error || 'Import validation failed.');
  return data;
}

export interface BrevoEmailPayload {
  to: string;
  subject: string;
  heading?: string;
  message: string;
  actionLabel?: string;
  actionUrl?: string;
}

export async function sendBrevoEmail(
  payload: BrevoEmailPayload
): Promise<{ sent: boolean; configured?: boolean; error?: string }> {
  try {
    const token = await getIdToken();
    const res = await fetch('/api/email/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await readJsonSafely<{ sent?: boolean; configured?: boolean; error?: string }>(
      res,
      'Email delivery request failed.'
    );
    return {
      sent: Boolean(res.ok && data.sent),
      configured: data.configured,
      error: data.error,
    };
  } catch (err) {
    return {
      sent: false,
      error: err instanceof Error ? err.message : 'Unable to send email.',
    };
  }
}
