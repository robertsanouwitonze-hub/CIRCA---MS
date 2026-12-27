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
  | 'director'
  | 'teacher'
  | 'academic_staff'
  | 'animateur'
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
  school_owner: 'School Owner',
  director: 'Director / Head Teacher',
  teacher: 'Teacher',
  academic_staff: 'Academic Staff',
  animateur: 'Animateur / Animatrice',
  health_officer: 'Health Personnel',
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

export type CaseCategory = 'medical' | 'welfare' | 'discipline';

export type CasePriority = 'Low' | 'Normal' | 'High' | 'Urgent';

export type CaseStatus =
  | 'Open'
  | 'In Review'
  | 'Action Taken'
  | 'Follow-Up Required'
  | 'Resolved'
  | 'Closed';

export type StudentActivityCategory =
  | 'Illness / Health'
  | 'Welfare'
  | 'Discipline'
  | 'Permission';

export type StudentActivityStatus =
  | 'Reported'
  | 'In Progress'
  | 'Cleared to Return'
  | 'Returned'
  | 'Closed';

export interface StudentCase {
  id: string;
  schoolId: string;
  studentId: string;
  studentNumber: string;
  sdmsNumber: string;
  studentName: string;
  category: CaseCategory;
  priority: CasePriority;
  status: CaseStatus;
  reportedByUid: string;
  reportedByName: string;
  reportedByRole: string;
  assignedRole: 'health_officer' | 'animateur' | 'discipline_officer';
  description: string;
  actionsTaken: string;
  followUpNotes: string;
  activityId: string;
  verificationCode: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface StudentActivity {
  id: string;
  schoolId: string;
  studentId: string;
  studentNumber: string;
  sdmsNumber: string;
  studentName: string;
  date: string;
  category: StudentActivityCategory;
  currentStatus: StudentActivityStatus;
  responsibleRole: string;
  verificationCode: string;
  returnedConfirmed: boolean;
  returnConfirmedByName: string;
  returnConfirmedAtMs: number;
  linkedCaseId: string;
  createdByUid: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface CaseHistoryEntry {
  id: string;
  schoolId: string;
  caseId: string;
  studentId: string;
  category: CaseCategory;
  action: string;
  previousStatus: string;
  newStatus: string;
  notes: string;
  actorUid: string;
  actorName: string;
  actorRole: string;
  createdAt: unknown;
}

export interface NotificationItem {
  id: string;
  schoolId: string;
  recipientUid: string;
  targetRole: string;
  relatedCaseId: string;
  priority: CasePriority;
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
  academyOwnerConfigured: boolean;
  publicRegistrationEnabled: boolean;
  firebaseProjectId: string;
  emailConfigured: boolean;
  emailProvider: string;
  smtpHost: string;
}

// ---- Advanced Platform Control Center ----

export type ModuleKey =
  | 'permissions'
  | 'attendance'
  | 'academics'
  | 'health'
  | 'discipline'
  | 'announcements'
  | 'parentPortal'
  | 'excelImport';

export type ModuleFlags = Record<ModuleKey, boolean>;

export type SubscriptionTier = 'Pilot' | 'Standard' | 'Enterprise';

export interface TierLimits {
  maxStudents: number;
  maxStaff: number;
  maxClassrooms: number;
  maxDepartments: number;
  storageQuotaMb: number;
}

export interface FeatureFlags {
  pilotModeEnabled: boolean;
  enableQrVerification: boolean;
  enableAutoExpiry: boolean;
  enableBulkAttendance: boolean;
  enableAdvancedAnalytics: boolean;
}

export interface AcademicTermConfig {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
}

export type PermissionCategoryKey =
  | 'Exit Pass'
  | 'Medical Leave'
  | 'Event Participation'
  | 'Parent Pickup'
  | 'Other';

export interface PermissionWorkflowRule {
  approverRole: 'school_owner' | 'academic_staff' | 'discipline_officer' | 'health_officer';
  requireGuardianNotice: boolean;
  defaultValidHours: number;
}

export type PermissionWorkflowsConfig = Record<PermissionCategoryKey, PermissionWorkflowRule>;

export interface GlobalControlConfig {
  // General
  platformName: string;
  tagline: string;
  publicRegistrationEnabled: boolean;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  defaultInvitationExpiryDays: number;
  supportEmail: string;
  supportPhone: string;
  securityNotes: string;
  // Security
  sessionTimeoutMinutes: number;
  enforceEmailVerificationForStaff: boolean;
  enforceEmailVerificationForInvites: boolean;
  preventSelfApproval: boolean;
  maxImportRows: number;
  passwordMinLength: number;
  // Modules & Feature Flags
  globalModules: ModuleFlags;
  featureFlags: FeatureFlags;
  // School Limits
  defaultMaxStudents: number;
  defaultMaxStaff: number;
  defaultMaxClassrooms: number;
  defaultMaxDepartments: number;
  maxSchoolsAllowed: number;
  // Subscriptions / Tiers
  defaultTier: SubscriptionTier;
  tierLimits: Record<SubscriptionTier, TierLimits>;
  // Workflows
  defaultPermissionWorkflows: PermissionWorkflowsConfig;
  // Data & Retention
  auditRetentionDays: number;
  permissionRetentionDays: number;
  healthRetentionDays: number;
  autoArchiveSuspendedDays: number;
  storageQuotaMbPerSchool: number;
  // Academic Configuration
  currentAcademicYear: string;
  currentTerm: string;
  terms: AcademicTermConfig[];
  // Localization
  defaultLanguage: 'en' | 'fr' | 'rw';
  timezone: string;
  dateFormat: 'YYYY-MM-DD' | 'DD/MM/YYYY' | 'MMM D, YYYY';
  country: string;
  currency: string;
  // Metadata
  configVersion: number;
  updatedByUid: string;
  updatedAt: unknown;
}

export interface SchoolSettingsOverride {
  schoolId: string;
  tier: SubscriptionTier;
  isPilot: boolean;
  enabledModules: ModuleFlags;
  maxStudents: number;
  maxStaff: number;
  maxClassrooms: number;
  maxDepartments: number;
  customAcademicYear: string;
  customTerm: string;
  notes: string;
  updatedByUid: string;
  updatedAt: unknown;
}

export interface ConfigHistoryEntry {
  id: string;
  scope: 'global' | 'school';
  schoolId: string;
  category: string;
  versionLabel: string;
  changeSummary: string;
  snapshot: Record<string, unknown>;
  actorUid: string;
  actorEmail: string;
  createdAt: unknown;
}

export interface PlatformAnnouncement {
  id: string;
  title: string;
  body: string;
  targetScope: 'all' | 'active' | 'pilot';
  severity: 'info' | 'warning' | 'critical';
  active: boolean;
  authorUid: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export type NotificationTemplateId =
  | 'school_approved'
  | 'school_rejected'
  | 'school_suspended'
  | 'staff_invited'
  | 'permission_approved'
  | 'permission_rejected';

export interface NotificationTemplate {
  id: NotificationTemplateId;
  label: string;
  subject: string;
  heading: string;
  body: string;
  updatedByUid: string;
  updatedAt: unknown;
}

export type DocumentTemplateId =
  | 'permission_slip'
  | 'school_certificate'
  | 'attendance_report';

export interface DocumentTemplate {
  id: DocumentTemplateId;
  label: string;
  headerTitle: string;
  headerSubtitle: string;
  footerText: string;
  verificationNotice: string;
  showSchoolId: boolean;
  showSignatureLine: boolean;
  showTimestamp: boolean;
  updatedByUid: string;
  updatedAt: unknown;
}

export type ControlCenterCategoryId =
  | 'general'
  | 'schools'
  | 'users'
  | 'security'
  | 'modules'
  | 'notifications'
  | 'workflows'
  | 'data'
  | 'analytics'
  | 'documents'
  | 'academic'
  | 'monitoring'
  | 'subscriptions'
  | 'integrations'
  | 'audit'
  | 'localization';

