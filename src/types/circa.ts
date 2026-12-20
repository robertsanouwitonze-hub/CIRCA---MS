export type SchoolStatus =
  | 'Pending'
  | 'Approved'
  | 'Active'
  | 'Suspended'
  | 'Rejected'
  | 'Archived';

export type SchoolType = 'Primary' | 'Secondary' | 'Combined' | 'Other';

export type ApplicationStatus =
  | 'Pending'
  | 'Approved'
  | 'Rejected'
  | 'InfoRequested';

export type AcademyRole = 'academy_owner' | 'platform_staff';

export type PlatformPermission =
  | 'view_overview'
  | 'manage_schools'
  | 'manage_invitations'
  | 'view_analytics'
  | 'view_audit_logs'
  | 'manage_contacts';

export type SchoolRole =
  | 'school_owner'
  | 'teacher'
  | 'academic_staff'
  | 'health_officer'
  | 'discipline_officer'
  | 'staff'
  | 'parent';

export const ACADEMY_OWNER_EMAIL = 'robertsanouwitonze@gmail.com';

export const RWANDA_DISTRICTS = [
  'Bugesera', 'Burera', 'Gakenke', 'Gasabo', 'Gatsibo', 'Gicumbi', 'Gisagara',
  'Huye', 'Kamonyi', 'Karongi', 'Kayonza', 'Kicukiro', 'Kirehe', 'Muhanga',
  'Musanze', 'Ngoma', 'Ngororero', 'Nyabihu', 'Nyagatare', 'Nyamagabe',
  'Nyamasheke', 'Nyanza', 'Nyarugenge', 'Nyaruguru', 'Rubavu', 'Ruhango',
  'Rulindo', 'Rusizi', 'Rutsiro', 'Rwamagana',
] as const;

export const SCHOOL_ROLE_LABELS: Record<SchoolRole, string> = {
  school_owner: 'School Owner / Headteacher',
  teacher: 'Teacher',
  academic_staff: 'Academic Staff',
  health_officer: 'Health Officer',
  discipline_officer: 'Discipline Officer',
  staff: 'General Staff',
  parent: 'Parent / Guardian',
};

export interface PlatformSettings {
  platformName: string;
  publicRegistrationEnabled: boolean;
  defaultInvitationExpiryDays: number;
  supportEmail: string;
  supportPhone: string;
  securityNotes: string;
  updatedAt: unknown;
}

export interface AcademyUser {
  uid: string;
  email: string;
  displayName: string;
  role: AcademyRole;
  permissions: PlatformPermission[];
  status: 'Active' | 'Disabled';
  createdAt: unknown;
  updatedAt: unknown;
}

export interface AcademyInvitation {
  id: string;
  label: string;
  targetEmail: string;
  maxUses: number;
  usedCount: number;
  status: 'Active' | 'Revoked' | 'Expired';
  expiresAtMs: number;
  createdByUid: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface SchoolApplication {
  id: string;
  schoolName: string;
  schoolType: SchoolType;
  district: string;
  sector: string;
  location: string;
  officialEmail: string;
  ownerName: string;
  ownerPosition: string;
  contactPhone: string;
  additionalInfo: string;
  invitationId: string;
  status: ApplicationStatus;
  decisionNotes: string;
  decidedByUid: string;
  approvedSchoolId: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface School {
  id: string;
  name: string;
  schoolType: SchoolType;
  district: string;
  sector: string;
  location: string;
  officialEmail: string;
  ownerName: string;
  ownerUid: string;
  contactPhone: string;
  status: SchoolStatus;
  suspensionReason: string;
  suspendedByUid: string;
  applicationId: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface SchoolUser {
  id: string;
  schoolId: string;
  uid: string;
  email: string;
  displayName: string;
  role: SchoolRole;
  status: 'Active' | 'Pending' | 'Deactivated';
  departmentId: string;
  invitationId: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface StaffInvitation {
  id: string;
  schoolId: string;
  schoolName: string;
  email: string;
  role: SchoolRole;
  departmentId: string;
  status: 'Active' | 'Accepted' | 'Revoked' | 'Expired';
  expiresAtMs: number;
  createdByUid: string;
  acceptedByUid: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface Department {
  id: string;
  schoolId: string;
  name: string;
  code: string;
  headName: string;
  description: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface Classroom {
  id: string;
  schoolId: string;
  departmentId: string;
  name: string;
  gradeLevel: string;
  academicYear: string;
  teacherUid: string;
  teacherName: string;
  capacity: number;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface Student {
  id: string;
  schoolId: string;
  studentNumber: string;
  sdmsNumber: string;
  firstName: string;
  lastName: string;
  classroomId: string;
  classroomName: string;
  gradeLevel: string;
  parentName: string;
  parentPhone: string;
  parentUid: string;
  enrollmentStatus: 'Active' | 'Transferred' | 'Graduated' | 'Withdrawn';
  createdByUid: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface ParentStudentRelationship {
  id: string;
  schoolId: string;
  parentUid: string;
  parentEmail: string;
  studentId: string;
  studentName: string;
  relationship: string;
  verified: boolean;
  verifiedByUid: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface Attendance {
  id: string;
  schoolId: string;
  classroomId: string;
  studentId: string;
  studentName: string;
  parentUid: string;
  date: string;
  status: 'Present' | 'Absent' | 'Late' | 'Excused';
  notes: string;
  recordedByUid: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface AcademicRecord {
  id: string;
  schoolId: string;
  classroomId: string;
  studentId: string;
  studentName: string;
  parentUid: string;
  subject: string;
  term: string;
  academicYear: string;
  score: number;
  maxScore: number;
  grade: string;
  remarks: string;
  recordedByUid: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface HealthRecord {
  id: string;
  schoolId: string;
  studentId: string;
  studentName: string;
  bloodGroup: string;
  allergies: string;
  conditions: string;
  emergencyNotes: string;
  recordedByUid: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface HealthVisit {
  id: string;
  schoolId: string;
  studentId: string;
  studentName: string;
  visitDate: string;
  reason: string;
  notes: string;
  followUpRequired: boolean;
  followUpStatus: 'None' | 'Pending' | 'Completed';
  recordedByUid: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface DisciplineRecord {
  id: string;
  schoolId: string;
  studentId: string;
  studentName: string;
  incidentDate: string;
  category: string;
  severity: 'Low' | 'Moderate' | 'High' | 'Critical';
  description: string;
  actionTaken: string;
  followUpStatus: 'Open' | 'In Review' | 'Resolved';
  recordedByUid: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface PermissionRequest {
  id: string;
  schoolId: string;
  studentId: string;
  studentName: string;
  parentUid: string;
  category: 'Exit Pass' | 'Medical Leave' | 'Event Participation' | 'Parent Pickup' | 'Other';
  reason: string;
  validDate: string;
  requestedByUid: string;
  requestedByName: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  approvedByUid: string;
  approvedByName: string;
  decisionNotes: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface Announcement {
  id: string;
  schoolId: string;
  title: string;
  body: string;
  audience: 'All' | 'Staff' | 'Parents';
  authorUid: string;
  authorName: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface NotificationItem {
  id: string;
  schoolId: string;
  recipientUid: string;
  title: string;
  body: string;
  category: string;
  read: boolean;
  createdAt: unknown;
}

export interface MessageItem {
  id: string;
  schoolId: string;
  senderUid: string;
  senderName: string;
  recipientUid: string;
  subject: string;
  body: string;
  read: boolean;
  createdAt: unknown;
}

export interface AuditLog {
  id: string;
  scope: 'platform' | 'school';
  schoolId: string;
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  outcome: 'Success' | 'Denied' | 'Warning';
  createdAt: unknown;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  organization: string;
  subject: string;
  message: string;
  status: 'New' | 'Reviewed' | 'Closed';
  createdAt: unknown;
}

export interface PlatformHealthEvent {
  id: string;
  component: string;
  severity: 'Info' | 'Warning' | 'Error';
  message: string;
  createdAt: unknown;
}

export interface SystemServiceStatus {
  emailConfigured: boolean;
  emailProvider: 'resend' | 'smtp' | 'unconfigured';
  academyOwnerConfigured: boolean;
  publicRegistrationEnabled: boolean;
  appUrlConfigured: boolean;
  firebaseProjectId: string;
}
