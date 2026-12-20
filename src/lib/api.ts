import { auth } from './firebase';
import type { SystemServiceStatus } from '../types/circa';

export interface EmailSendResponse {
  status: 'sent' | 'unconfigured' | 'failed';
  provider: 'resend' | 'smtp' | 'unconfigured';
  messageId?: string;
  error?: string;
}

export interface AcademyChallengeResponse {
  challengeId: string;
  expiresAt: number;
  emailDeliveryStatus: 'sent' | 'unconfigured' | 'failed';
  emailProvider: 'resend' | 'smtp' | 'unconfigured';
  emailMessageId: string | null;
  emailError: string | null;
}

async function getIdToken(): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be signed in to perform this action.');
  return user.getIdToken();
}

export async function fetchSystemStatus(): Promise<SystemServiceStatus> {
  const res = await fetch('/api/system/status');
  if (!res.ok) throw new Error('Unable to read platform service status.');
  return res.json();
}

export async function checkAcademyOwnerEmail(email: string): Promise<{ authorized: boolean; error?: string }> {
  const res = await fetch('/api/academy/login/check-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  const data = await res.json();
  if (!res.ok) {
    return { authorized: false, error: data.error || 'Access denied.' };
  }
  return data;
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
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not establish Academy session.');
  return data;
}

export async function requestAcademyVerificationChallenge(): Promise<AcademyChallengeResponse> {
  const token = await getIdToken();
  const res = await fetch('/api/academy/login/challenge', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not initiate verification challenge.');
  return data;
}

export async function verifyAcademyChallenge(
  challengeId: string,
  challengeToken: string
): Promise<{ verified: boolean; academySessionToken: string; expiresAt: number }> {
  const token = await getIdToken();
  const res = await fetch('/api/academy/login/verify-challenge', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ challengeId, token: challengeToken }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Verification failed.');
  return data;
}

export async function checkAcademySession(sessionToken: string): Promise<{ active: boolean; expiresAt?: number }> {
  if (!sessionToken || !auth.currentUser) return { active: false };
  const token = await getIdToken();
  const res = await fetch('/api/academy/session', {
    headers: {
      Authorization: `Bearer ${token}`,
      'X-Academy-Session': sessionToken,
    },
  });
  if (!res.ok) return { active: false };
  return res.json();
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

export async function sendTransactionalEmail(
  to: string,
  template: string,
  data: Record<string, string>
): Promise<EmailSendResponse> {
  if (!auth.currentUser) {
    return {
      status: 'failed',
      provider: 'unconfigured',
      error: 'Authentication required to send emails.',
    };
  }
  const token = await getIdToken();
  const res = await fetch('/api/email/send', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ to, template, data }),
  });
  return res.json();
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
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Import validation failed.');
  return data;
}
