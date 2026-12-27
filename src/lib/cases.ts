import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, generateId } from './firebase';
import {
  SCHOOL_ROLE_LABELS,
  type CaseCategory,
  type CasePriority,
  type CaseStatus,
  type SchoolRole,
  type Student,
  type StudentActivityCategory,
  type StudentActivityStatus,
  type StudentCase,
} from '../types/circa';

export const ASSIGNED_ROLE_BY_CATEGORY: Record<
  CaseCategory,
  'health_officer' | 'animateur' | 'discipline_officer'
> = {
  medical: 'health_officer',
  welfare: 'animateur',
  discipline: 'discipline_officer',
};

export const ACTIVITY_CATEGORY_BY_CASE_CATEGORY: Record<
  CaseCategory,
  StudentActivityCategory
> = {
  medical: 'Illness / Health',
  welfare: 'Welfare',
  discipline: 'Discipline',
};

export const CASE_CATEGORY_LABELS: Record<CaseCategory, string> = {
  medical: 'Illness / Medical Referral',
  welfare: 'Student Welfare Concern',
  discipline: 'Discipline Incident',
};

export const CASE_STATUS_TO_ACTIVITY_STATUS: Record<CaseStatus, StudentActivityStatus> = {
  Open: 'Reported',
  'In Review': 'In Progress',
  'Action Taken': 'In Progress',
  'Follow-Up Required': 'In Progress',
  Resolved: 'Cleared to Return',
  Closed: 'Closed',
};

export const VALID_STATUS_TRANSITIONS: Record<CaseStatus, CaseStatus[]> = {
  Open: ['In Review', 'Action Taken', 'Follow-Up Required', 'Resolved'],
  'In Review': ['Action Taken', 'Follow-Up Required', 'Resolved', 'Closed'],
  'Action Taken': ['Follow-Up Required', 'Resolved', 'Closed'],
  'Follow-Up Required': ['In Review', 'Action Taken', 'Resolved'],
  Resolved: ['Follow-Up Required', 'Closed'],
  Closed: ['Follow-Up Required'],
};

export function generateVerificationCode(): string {
  const year = new Date().getFullYear();
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  const code = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
  return `VER-${year}-${code}`;
}

export async function createStudentCaseAtomic(params: {
  schoolId: string;
  student: Student;
  category: CaseCategory;
  priority: CasePriority;
  description: string;
  actorUid: string;
  actorEmail: string;
  actorName: string;
  actorRole: SchoolRole;
  sourceWelfareCaseId?: string;
}): Promise<{ caseId: string; activityId: string; verificationCode: string }> {
  const caseId = generateId('case');
  const activityId = generateId('act');
  const historyId = generateId('hist');
  const notificationId = generateId('ntf');
  const auditId = generateId('log');
  const verificationCode = generateVerificationCode();

  const assignedRole = ASSIGNED_ROLE_BY_CATEGORY[params.category];
  const studentFullName = `${params.student.firstName} ${params.student.lastName}`.trim();
  const today = new Date().toISOString().slice(0, 10);
  const cleanDescription = params.description.trim().slice(0, 2000);

  const batch = writeBatch(db);

  // 1. Department-isolated StudentCase (confidential description lives ONLY here)
  batch.set(doc(db, 'student_cases', caseId), {
    id: caseId,
    schoolId: params.schoolId,
    studentId: params.student.id,
    studentNumber: (params.student.studentNumber || '').slice(0, 64),
    sdmsNumber: (params.student.sdmsNumber || '').slice(0, 64),
    studentName: studentFullName.slice(0, 180),
    category: params.category,
    priority: params.priority,
    status: 'Open',
    reportedByUid: params.actorUid,
    reportedByName: (params.actorName || params.actorEmail || 'Staff Member').slice(0, 140),
    reportedByRole: params.actorRole,
    assignedRole,
    description: cleanDescription,
    actionsTaken: '',
    followUpNotes: '',
    activityId,
    verificationCode,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 2. Sanitized StudentActivity (ZERO confidential medical or discipline descriptions)
  batch.set(doc(db, 'student_activities', activityId), {
    id: activityId,
    schoolId: params.schoolId,
    studentId: params.student.id,
    studentNumber: (params.student.studentNumber || '').slice(0, 64),
    sdmsNumber: (params.student.sdmsNumber || '').slice(0, 64),
    studentName: studentFullName.slice(0, 180),
    date: today,
    category: ACTIVITY_CATEGORY_BY_CASE_CATEGORY[params.category],
    currentStatus: 'Reported',
    responsibleRole: assignedRole,
    verificationCode,
    returnedConfirmed: false,
    returnConfirmedByName: '',
    returnConfirmedAtMs: 0,
    linkedCaseId: caseId,
    createdByUid: params.actorUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 3. Immutable CaseHistory entry (restricted by category matching StudentCase)
  batch.set(doc(db, 'case_history', historyId), {
    id: historyId,
    schoolId: params.schoolId,
    caseId,
    studentId: params.student.id,
    category: params.category,
    action: params.sourceWelfareCaseId ? 'Cross-Department Referral Created' : 'Case Reported',
    previousStatus: '',
    newStatus: 'Open',
    notes: params.sourceWelfareCaseId
      ? `Referred from welfare case ${params.sourceWelfareCaseId}.`
      : `Priority: ${params.priority}. Ref: ${verificationCode}.`,
    actorUid: params.actorUid,
    actorName: (params.actorName || params.actorEmail || 'Staff Member').slice(0, 140),
    actorRole: params.actorRole,
    createdAt: serverTimestamp(),
  });

  // Optional welfare history note when Animateur refers student to Health (never leaks clinical notes)
  if (params.sourceWelfareCaseId) {
    const srcHistId = generateId('hist');
    batch.set(doc(db, 'case_history', srcHistId), {
      id: srcHistId,
      schoolId: params.schoolId,
      caseId: params.sourceWelfareCaseId,
      studentId: params.student.id,
      category: 'welfare',
      action: 'Referred to Health Personnel',
      previousStatus: '',
      newStatus: '',
      notes: `Medical referral sent (Ref: ${verificationCode}, Priority: ${params.priority}). Clinical details remain isolated with Health Personnel.`,
      actorUid: params.actorUid,
      actorName: (params.actorName || params.actorEmail || 'Staff Member').slice(0, 140),
      actorRole: params.actorRole,
      createdAt: serverTimestamp(),
    });
  }

  // 4. Role-routed Notification (ZERO confidential clinical or discipline text!)
  batch.set(doc(db, 'notifications', notificationId), {
    id: notificationId,
    schoolId: params.schoolId,
    recipientUid: `role_${assignedRole}`,
    targetRole: assignedRole,
    relatedCaseId: caseId,
    priority: params.priority,
    title: `${params.priority === 'Urgent' ? '[URGENT] ' : ''}${CASE_CATEGORY_LABELS[params.category]}`,
    body: `${studentFullName} (ID: ${params.student.studentNumber || params.student.sdmsNumber || 'N/A'}) referred by ${SCHOOL_ROLE_LABELS[params.actorRole]}. Ref: ${verificationCode}.`,
    category: params.category,
    read: false,
    createdAt: serverTimestamp(),
  });

  // 5. Immutable AuditLog (sanitized)
  batch.set(doc(db, 'audit_logs', auditId), {
    id: auditId,
    scope: 'school',
    schoolId: params.schoolId,
    actorUid: params.actorUid,
    actorEmail: (params.actorEmail || '').slice(0, 160),
    actorRole: params.actorRole,
    action: `${params.category}_case_created`,
    targetType: 'student_case',
    targetId: caseId,
    summary: `Created ${params.category} case (${params.priority}) for ${params.student.studentNumber || studentFullName} [Ref: ${verificationCode}].`,
    outcome: 'Success',
    createdAt: serverTimestamp(),
  });

  await batch.commit();
  return { caseId, activityId, verificationCode };
}

export async function updateStudentCaseStatusAtomic(params: {
  caseItem: StudentCase;
  newStatus: CaseStatus;
  newPriority?: CasePriority;
  actionNote: string;
  followUpNote?: string;
  actorUid: string;
  actorEmail: string;
  actorName: string;
  actorRole: SchoolRole;
  notifyReporter?: boolean;
  preserveReturnedActivity?: boolean;
}): Promise<void> {
  const { caseItem, newStatus, actionNote, followUpNote, actorUid, actorEmail, actorName, actorRole } = params;
  const cleanAction = actionNote.trim();
  const cleanFollowUp = (followUpNote || '').trim();
  const historyId = generateId('hist');
  const auditId = generateId('log');

  const combinedActions = cleanAction
    ? [caseItem.actionsTaken, `[${new Date().toISOString().slice(0, 16).replace('T', ' ')} ${actorName}] ${cleanAction}`]
        .filter(Boolean)
        .join('\n')
        .slice(0, 2000)
    : caseItem.actionsTaken;

  const combinedFollowUp = cleanFollowUp
    ? [caseItem.followUpNotes, `[${new Date().toISOString().slice(0, 16).replace('T', ' ')}] ${cleanFollowUp}`]
        .filter(Boolean)
        .join('\n')
        .slice(0, 2000)
    : caseItem.followUpNotes;

  const batch = writeBatch(db);

  // 1. Update StudentCase
  batch.update(doc(db, 'student_cases', caseItem.id), {
    status: newStatus,
    priority: params.newPriority || caseItem.priority,
    actionsTaken: combinedActions,
    followUpNotes: combinedFollowUp,
    updatedAt: serverTimestamp(),
  });

  // 2. Sync sanitized StudentActivity status (unless already confirmed Returned)
  if (caseItem.activityId && !params.preserveReturnedActivity) {
    batch.update(doc(db, 'student_activities', caseItem.activityId), {
      currentStatus: CASE_STATUS_TO_ACTIVITY_STATUS[newStatus],
      updatedAt: serverTimestamp(),
    });
  }

  // 3. Immutable CaseHistory entry
  batch.set(doc(db, 'case_history', historyId), {
    id: historyId,
    schoolId: caseItem.schoolId,
    caseId: caseItem.id,
    studentId: caseItem.studentId,
    category: caseItem.category,
    action: newStatus === caseItem.status ? 'Case Action Recorded' : `Status Changed to ${newStatus}`,
    previousStatus: caseItem.status,
    newStatus,
    notes: [cleanAction, cleanFollowUp].filter(Boolean).join(' | ').slice(0, 1500) || `Updated status to ${newStatus}.`,
    actorUid,
    actorName: (actorName || actorEmail || 'Staff Member').slice(0, 140),
    actorRole,
    createdAt: serverTimestamp(),
  });

  // 4. Optional sanitized notification to original reporter (ZERO confidential notes!)
  if (params.notifyReporter && caseItem.reportedByUid && caseItem.reportedByUid !== actorUid) {
    const notifId = generateId('ntf');
    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      schoolId: caseItem.schoolId,
      recipientUid: caseItem.reportedByUid,
      targetRole: '',
      relatedCaseId: caseItem.id,
      priority: params.newPriority || caseItem.priority,
      title: `Case Status Update (${caseItem.verificationCode})`,
      body: `${caseItem.studentName} (${CASE_CATEGORY_LABELS[caseItem.category]}) is now marked "${newStatus}" by ${SCHOOL_ROLE_LABELS[actorRole]}.`,
      category: caseItem.category,
      read: false,
      createdAt: serverTimestamp(),
    });
  }

  // 5. Immutable AuditLog (sanitized)
  batch.set(doc(db, 'audit_logs', auditId), {
    id: auditId,
    scope: 'school',
    schoolId: caseItem.schoolId,
    actorUid,
    actorEmail: (actorEmail || '').slice(0, 160),
    actorRole,
    action: `${caseItem.category}_case_updated`,
    targetType: 'student_case',
    targetId: caseItem.id,
    summary: `Updated ${caseItem.category} case ${caseItem.verificationCode} from ${caseItem.status} to ${newStatus}.`,
    outcome: 'Success',
    createdAt: serverTimestamp(),
  });

  await batch.commit();
}

export async function confirmStudentReturnAtomic(params: {
  schoolId: string;
  activityId: string;
  studentId: string;
  studentName: string;
  verificationCode: string;
  linkedCaseId?: string;
  caseCategory?: CaseCategory;
  actorUid: string;
  actorEmail: string;
  actorName: string;
  actorRole: SchoolRole;
}): Promise<number> {
  const confirmedAtMs = Date.now();
  const auditId = generateId('log');
  const batch = writeBatch(db);

  batch.update(doc(db, 'student_activities', params.activityId), {
    currentStatus: 'Returned',
    returnedConfirmed: true,
    returnConfirmedByName: (params.actorName || params.actorEmail || 'Authorized Staff').slice(0, 140),
    returnConfirmedAtMs: confirmedAtMs,
    updatedAt: serverTimestamp(),
  });

  if (params.linkedCaseId && params.caseCategory) {
    const historyId = generateId('hist');
    batch.set(doc(db, 'case_history', historyId), {
      id: historyId,
      schoolId: params.schoolId,
      caseId: params.linkedCaseId,
      studentId: params.studentId,
      category: params.caseCategory,
      action: 'Student Return Confirmed',
      previousStatus: '',
      newStatus: 'Returned',
      notes: `Student return verified by ${params.actorName || params.actorEmail} (${SCHOOL_ROLE_LABELS[params.actorRole]}). Ref: ${params.verificationCode}.`,
      actorUid: params.actorUid,
      actorName: (params.actorName || params.actorEmail || 'Staff Member').slice(0, 140),
      actorRole: params.actorRole,
      createdAt: serverTimestamp(),
    });
  }

  batch.set(doc(db, 'audit_logs', auditId), {
    id: auditId,
    scope: 'school',
    schoolId: params.schoolId,
    actorUid: params.actorUid,
    actorEmail: (params.actorEmail || '').slice(0, 160),
    actorRole: params.actorRole,
    action: 'student_return_confirmed',
    targetType: 'student_activity',
    targetId: params.activityId,
    summary: `Confirmed return of ${params.studentName} [Ref: ${params.verificationCode}].`,
    outcome: 'Success',
    createdAt: serverTimestamp(),
  });

  await batch.commit();
  return confirmedAtMs;
}
