import type {
  DocumentTemplate,
  DocumentTemplateId,
  GlobalControlConfig,
  ModuleFlags,
  ModuleKey,
  NotificationTemplate,
  NotificationTemplateId,
  SchoolSettingsOverride,
} from '../types/circa';

export const MODULE_METADATA: { key: ModuleKey; label: string; description: string }[] = [
  {
    key: 'permissions',
    label: 'Permissions & Exit Passes',
    description: 'Student permission requests, approvals, and pass verification.',
  },
  {
    key: 'attendance',
    label: 'Daily Attendance',
    description: 'Classroom attendance recording and parent attendance history.',
  },
  {
    key: 'academics',
    label: 'Academic Records',
    description: 'Subject scores, term grades, and academic updates for families.',
  },
  {
    key: 'health',
    label: 'Health & Clinic Records',
    description: 'Confidential medical profiles and clinic visits (health officers only).',
  },
  {
    key: 'discipline',
    label: 'Discipline Management',
    description: 'Incident tracking and follow-ups (discipline officers and school owner).',
  },
  {
    key: 'announcements',
    label: 'School Announcements',
    description: 'Targeted notices sent to staff, parents, or the entire school.',
  },
  {
    key: 'parentPortal',
    label: 'Parent / Guardian Portal',
    description: 'Verified family access to linked children records and permissions.',
  },
  {
    key: 'excelImport',
    label: 'Student Excel Import',
    description: 'Bulk spreadsheet import for onboarding student rosters.',
  },
];

export const DEFAULT_GLOBAL_MODULES: ModuleFlags = {
  permissions: true,
  attendance: true,
  academics: true,
  health: true,
  discipline: true,
  announcements: true,
  parentPortal: true,
  excelImport: true,
};

export const DEFAULT_GLOBAL_CONTROL_CONFIG: GlobalControlConfig = {
  platformName: 'CIRCA-Management System',
  tagline: 'Secure multi-school administration platform',
  publicRegistrationEnabled: true,
  maintenanceMode: false,
  maintenanceMessage:
    'CIRCA-Management System is undergoing scheduled maintenance. Please check back shortly.',
  defaultInvitationExpiryDays: 14,
  supportEmail: 'robertsanouwitonze@gmail.com',
  supportPhone: '',
  securityNotes: '',

  sessionTimeoutMinutes: 120,
  enforceEmailVerificationForStaff: true,
  enforceEmailVerificationForInvites: false,
  preventSelfApproval: true,
  maxImportRows: 500,
  passwordMinLength: 8,

  globalModules: { ...DEFAULT_GLOBAL_MODULES },
  featureFlags: {
    pilotModeEnabled: true,
    enableQrVerification: false,
    enableAutoExpiry: true,
    enableBulkAttendance: false,
    enableAdvancedAnalytics: true,
  },

  defaultMaxStudents: 1000,
  defaultMaxStaff: 100,
  defaultMaxClassrooms: 40,
  defaultMaxDepartments: 15,
  maxSchoolsAllowed: 100,

  defaultTier: 'Pilot',
  tierLimits: {
    Pilot: {
      maxStudents: 500,
      maxStaff: 50,
      maxClassrooms: 20,
      maxDepartments: 10,
      storageQuotaMb: 250,
    },
    Standard: {
      maxStudents: 1500,
      maxStaff: 150,
      maxClassrooms: 60,
      maxDepartments: 20,
      storageQuotaMb: 1024,
    },
    Enterprise: {
      maxStudents: 5000,
      maxStaff: 500,
      maxClassrooms: 200,
      maxDepartments: 50,
      storageQuotaMb: 5120,
    },
  },

  defaultPermissionWorkflows: {
    'Exit Pass': {
      approverRole: 'discipline_officer',
      requireGuardianNotice: false,
      defaultValidHours: 4,
    },
    'Medical Leave': {
      approverRole: 'health_officer',
      requireGuardianNotice: true,
      defaultValidHours: 24,
    },
    'Event Participation': {
      approverRole: 'academic_staff',
      requireGuardianNotice: true,
      defaultValidHours: 12,
    },
    'Parent Pickup': {
      approverRole: 'discipline_officer',
      requireGuardianNotice: true,
      defaultValidHours: 2,
    },
    Other: {
      approverRole: 'school_owner',
      requireGuardianNotice: false,
      defaultValidHours: 8,
    },
  },

  auditRetentionDays: 365,
  permissionRetentionDays: 180,
  healthRetentionDays: 90,
  autoArchiveSuspendedDays: 90,
  storageQuotaMbPerSchool: 500,

  currentAcademicYear: '2026',
  currentTerm: 'Term 1',
  terms: [
    { id: 'term_1', name: 'Term 1', startDate: '2026-01-12', endDate: '2026-04-03' },
    { id: 'term_2', name: 'Term 2', startDate: '2026-04-20', endDate: '2026-07-10' },
    { id: 'term_3', name: 'Term 3', startDate: '2026-09-07', endDate: '2026-12-04' },
  ],

  defaultLanguage: 'en',
  timezone: 'Africa/Kigali',
  dateFormat: 'DD/MM/YYYY',
  country: 'Rwanda',
  currency: 'RWF',

  configVersion: 1,
  updatedByUid: '',
  updatedAt: null,
};

export const DEFAULT_NOTIFICATION_TEMPLATES: NotificationTemplate[] = [
  {
    id: 'school_approved',
    label: 'School Approved',
    subject: '{{schoolName}} approved on {{platformName}}',
    heading: 'Your school workspace is ready',
    body: '{{schoolName}} has been approved by CIRCA Academy. Use the link below with {{email}} to activate your School Owner account.\n\n{{notes}}',
    updatedByUid: '',
    updatedAt: null,
  },
  {
    id: 'school_rejected',
    label: 'School Application Update / Rejected',
    subject: '{{platformName}} application update for {{schoolName}}',
    heading: 'Application status: {{status}}',
    body: 'Your application for {{schoolName}} was updated to "{{status}}" by CIRCA Academy.\n\n{{notes}}',
    updatedByUid: '',
    updatedAt: null,
  },
  {
    id: 'school_suspended',
    label: 'School Suspended / Status Changed',
    subject: '{{schoolName}} status updated to {{status}}',
    heading: 'School status: {{status}}',
    body: 'CIRCA Academy updated the workspace status for {{schoolName}} to {{status}}.\n\n{{notes}}',
    updatedByUid: '',
    updatedAt: null,
  },
  {
    id: 'staff_invited',
    label: 'Staff / Parent Invitation',
    subject: 'Invitation to join {{schoolName}} on {{platformName}}',
    heading: 'You have been invited as {{role}}',
    body: '{{schoolName}} has invited you ({{email}}) to join their {{platformName}} workspace as {{role}}. This invitation expires in {{expiryDays}} days.',
    updatedByUid: '',
    updatedAt: null,
  },
  {
    id: 'permission_approved',
    label: 'Permission Approved',
    subject: 'Permission approved for {{studentName}}',
    heading: 'Student permission approved',
    body: 'A {{category}} request for {{studentName}} valid on {{validDate}} has been approved by {{schoolName}}.',
    updatedByUid: '',
    updatedAt: null,
  },
  {
    id: 'permission_rejected',
    label: 'Permission Rejected',
    subject: 'Permission update for {{studentName}}',
    heading: 'Student permission not approved',
    body: 'A {{category}} request for {{studentName}} valid on {{validDate}} was declined by {{schoolName}}.\n\n{{notes}}',
    updatedByUid: '',
    updatedAt: null,
  },
];

export const DEFAULT_DOCUMENT_TEMPLATES: DocumentTemplate[] = [
  {
    id: 'permission_slip',
    label: 'Official Permission Slip',
    headerTitle: 'OFFICIAL STUDENT PERMISSION CONFIRMATION',
    headerSubtitle: 'Issued via CIRCA-Management System',
    footerText: 'Keep this confirmation accessible during authorized school exit or event.',
    verificationNotice: 'This slip is valid only when approved inside the school CIRCA workspace.',
    showSchoolId: true,
    showSignatureLine: true,
    showTimestamp: true,
    updatedByUid: '',
    updatedAt: null,
  },
  {
    id: 'school_certificate',
    label: 'Enrollment / Status Confirmation',
    headerTitle: 'STUDENT ENROLLMENT CONFIRMATION',
    headerSubtitle: 'Verified School Administrative Record',
    footerText: 'Issued by the Office of the Headteacher.',
    verificationNotice: 'Confirm authenticity directly with the issuing school administration.',
    showSchoolId: true,
    showSignatureLine: true,
    showTimestamp: true,
    updatedByUid: '',
    updatedAt: null,
  },
  {
    id: 'attendance_report',
    label: 'Attendance Summary Sheet',
    headerTitle: 'TERM ATTENDANCE SUMMARY REPORT',
    headerSubtitle: 'CIRCA Academic & Attendance Registry',
    footerText: 'Prepared for authorized school leadership and guardian review.',
    verificationNotice: 'Generated from verified daily attendance entries.',
    showSchoolId: false,
    showSignatureLine: true,
    showTimestamp: true,
    updatedByUid: '',
    updatedAt: null,
  },
];

/**
 * Safely merge persisted Firestore global config over safe defaults
 * so older or partially-initialized documents never break the app.
 */
export function mergeGlobalConfig(raw?: Partial<GlobalControlConfig> | null): GlobalControlConfig {
  if (!raw) return DEFAULT_GLOBAL_CONTROL_CONFIG;
  return {
    ...DEFAULT_GLOBAL_CONTROL_CONFIG,
    ...raw,
    globalModules: {
      ...DEFAULT_GLOBAL_MODULES,
      ...(raw.globalModules || {}),
    },
    featureFlags: {
      ...DEFAULT_GLOBAL_CONTROL_CONFIG.featureFlags,
      ...(raw.featureFlags || {}),
    },
    tierLimits: {
      Pilot: { ...DEFAULT_GLOBAL_CONTROL_CONFIG.tierLimits.Pilot, ...(raw.tierLimits?.Pilot || {}) },
      Standard: {
        ...DEFAULT_GLOBAL_CONTROL_CONFIG.tierLimits.Standard,
        ...(raw.tierLimits?.Standard || {}),
      },
      Enterprise: {
        ...DEFAULT_GLOBAL_CONTROL_CONFIG.tierLimits.Enterprise,
        ...(raw.tierLimits?.Enterprise || {}),
      },
    },
    defaultPermissionWorkflows: {
      ...DEFAULT_GLOBAL_CONTROL_CONFIG.defaultPermissionWorkflows,
      ...(raw.defaultPermissionWorkflows || {}),
    },
    terms: Array.isArray(raw.terms) && raw.terms.length > 0 ? raw.terms : DEFAULT_GLOBAL_CONTROL_CONFIG.terms,
  };
}

/**
 * Compute effective module flags: a school override can disable a module,
 * but can NEVER turn on a module that is disabled globally.
 */
export function resolveEffectiveModules(
  globalConfig: GlobalControlConfig,
  override?: SchoolSettingsOverride | null
): ModuleFlags {
  const result = { ...globalConfig.globalModules };
  if (!override?.enabledModules) return result;
  (Object.keys(result) as ModuleKey[]).forEach((k) => {
    result[k] = Boolean(globalConfig.globalModules[k] && override.enabledModules[k]);
  });
  return result;
}

/**
 * Compute effective resource limits for a school, clamped within platform limits.
 */
export function resolveSchoolLimits(
  globalConfig: GlobalControlConfig,
  override?: SchoolSettingsOverride | null
): {
  maxStudents: number;
  maxStaff: number;
  maxClassrooms: number;
  maxDepartments: number;
} {
  const tier = override?.tier || globalConfig.defaultTier;
  const tierDefaults = globalConfig.tierLimits[tier] || globalConfig.tierLimits.Pilot;
  return {
    maxStudents: Math.max(10, Math.min(20000, override?.maxStudents || tierDefaults.maxStudents || globalConfig.defaultMaxStudents)),
    maxStaff: Math.max(5, Math.min(2000, override?.maxStaff || tierDefaults.maxStaff || globalConfig.defaultMaxStaff)),
    maxClassrooms: Math.max(1, Math.min(500, override?.maxClassrooms || tierDefaults.maxClassrooms || globalConfig.defaultMaxClassrooms)),
    maxDepartments: Math.max(1, Math.min(200, override?.maxDepartments || tierDefaults.maxDepartments || globalConfig.defaultMaxDepartments)),
  };
}

/**
 * Render simple {{placeholder}} tokens in notification templates.
 */
export function renderTemplateText(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) => {
    const val = vars[key];
    return val === undefined || val === null ? '' : String(val);
  });
}

export function getNotificationTemplate(
  id: NotificationTemplateId,
  customTemplates: NotificationTemplate[]
): NotificationTemplate {
  return (
    customTemplates.find((t) => t.id === id) ||
    DEFAULT_NOTIFICATION_TEMPLATES.find((t) => t.id === id) ||
    DEFAULT_NOTIFICATION_TEMPLATES[0]
  );
}

export function getDocumentTemplate(
  id: DocumentTemplateId,
  customTemplates: DocumentTemplate[]
): DocumentTemplate {
  return (
    customTemplates.find((t) => t.id === id) ||
    DEFAULT_DOCUMENT_TEMPLATES.find((t) => t.id === id) ||
    DEFAULT_DOCUMENT_TEMPLATES[0]
  );
}

/**
 * Build a clean JSON snapshot object for config_history (strips Firestore timestamps).
 */
export function toPlainSnapshot(obj: unknown): Record<string, unknown> {
  try {
    return JSON.parse(
      JSON.stringify(obj, (_key, value) => {
        if (value && typeof value === 'object' && 'toDate' in value && typeof value.toDate === 'function') {
          return null;
        }
        return value;
      })
    ) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export function downloadJsonFile(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadCsvFile(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escape = (v: string | number) => {
    const s = String(v ?? '');
    if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const lines = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
