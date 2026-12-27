import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useCallback,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
  limit,
} from 'firebase/firestore';
import { auth, db, testConnection } from '../lib/firebase';
import { checkAcademySession, logoutAcademySession, fetchSystemStatus } from '../lib/api';
import {
  DEFAULT_GLOBAL_CONTROL_CONFIG,
  mergeGlobalConfig,
  resolveEffectiveModules,
  resolveSchoolLimits,
} from '../lib/controlCenter';
import {
  ACADEMY_OWNER_EMAIL,
  type AcademyUser,
  type DocumentTemplate,
  type GlobalControlConfig,
  type ModuleFlags,
  type NotificationTemplate,
  type PlatformAnnouncement,
  type School,
  type SchoolSettingsOverride,
  type SchoolUser,
  type SystemServiceStatus,
} from '../types/circa';

interface EffectiveSchoolLimits {
  maxStudents: number;
  maxStaff: number;
  maxClassrooms: number;
  maxDepartments: number;
}

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  dbOffline: boolean;
  systemStatus: SystemServiceStatus | null;
  academyProfile: AcademyUser | null;
  academySessionToken: string;
  academySessionVerified: boolean;
  academySessionExpiresAt: number | null;
  memberships: SchoolUser[];
  activeMembership: SchoolUser | null;
  activeSchool: School | null;
  loadingMemberships: boolean;
  globalConfig: GlobalControlConfig;
  schoolOverride: SchoolSettingsOverride | null;
  effectiveModules: ModuleFlags;
  effectiveLimits: EffectiveSchoolLimits;
  platformAnnouncements: PlatformAnnouncement[];
  notificationTemplates: NotificationTemplate[];
  documentTemplates: DocumentTemplate[];
  setAcademySession: (token: string, expiresAt: number) => void;
  setActiveSchoolId: (schoolId: string) => Promise<void>;
  refreshMemberships: () => Promise<void>;
  refreshSystemStatus: () => Promise<void>;
  refreshPlatformConfig: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [dbOffline, setDbOffline] = useState(false);
  const [systemStatus, setSystemStatus] = useState<SystemServiceStatus | null>(null);

  // Kept strictly in React memory — never persisted in localStorage/sessionStorage
  const [academySessionToken, setAcademySessionToken] = useState('');
  const [academySessionVerified, setAcademySessionVerified] = useState(false);
  const [academySessionExpiresAt, setAcademySessionExpiresAt] = useState<number | null>(null);
  const [academyProfile, setAcademyProfile] = useState<AcademyUser | null>(null);

  const [memberships, setMemberships] = useState<SchoolUser[]>([]);
  const [activeMembership, setActiveMembership] = useState<SchoolUser | null>(null);
  const [activeSchool, setActiveSchool] = useState<School | null>(null);
  const [loadingMemberships, setLoadingMemberships] = useState(false);

  const [globalConfig, setGlobalConfig] = useState<GlobalControlConfig>(DEFAULT_GLOBAL_CONTROL_CONFIG);
  const [schoolOverride, setSchoolOverride] = useState<SchoolSettingsOverride | null>(null);
  const [rawPlatformAnnouncements, setRawPlatformAnnouncements] = useState<PlatformAnnouncement[]>([]);
  const [notificationTemplates, setNotificationTemplates] = useState<NotificationTemplate[]>([]);
  const [documentTemplates, setDocumentTemplates] = useState<DocumentTemplate[]>([]);

  const refreshSystemStatus = useCallback(async () => {
    try {
      const status = await fetchSystemStatus();
      setSystemStatus(status);
    } catch {
      // Keep previous status
    }
  }, []);

  const refreshPlatformConfig = useCallback(async () => {
    try {
      const cfgSnap = await getDoc(doc(db, 'platform_settings', 'control_center'));
      if (cfgSnap.exists()) {
        setGlobalConfig(mergeGlobalConfig(cfgSnap.data() as Partial<GlobalControlConfig>));
      } else {
        setGlobalConfig(DEFAULT_GLOBAL_CONTROL_CONFIG);
      }
    } catch {
      // Keep safe defaults
    }

    if (!auth.currentUser) return;

    try {
      const [annSnap, ntSnap, dtSnap] = await Promise.all([
        getDocs(query(collection(db, 'platform_announcements'), where('active', '==', true), limit(20))),
        getDocs(query(collection(db, 'notification_templates'), limit(20))),
        getDocs(query(collection(db, 'document_templates'), limit(20))),
      ]);
      setRawPlatformAnnouncements(annSnap.docs.map((d) => d.data() as PlatformAnnouncement));
      setNotificationTemplates(ntSnap.docs.map((d) => d.data() as NotificationTemplate));
      setDocumentTemplates(dtSnap.docs.map((d) => d.data() as DocumentTemplate));
    } catch {
      // Non-blocking
    }
  }, []);

  useEffect(() => {
    testConnection().then((res) => setDbOffline(res.offline));
    refreshSystemStatus();
    refreshPlatformConfig();
  }, [refreshSystemStatus, refreshPlatformConfig]);

  const loadSchoolForMembership = useCallback(async (m: SchoolUser | null) => {
    if (!m) {
      setActiveSchool(null);
      setSchoolOverride(null);
      return;
    }
    try {
      const [snap, overrideSnap] = await Promise.all([
        getDoc(doc(db, 'schools', m.schoolId)),
        getDoc(doc(db, 'school_settings', m.schoolId)).catch(() => null),
      ]);
      if (snap.exists()) {
        setActiveSchool(snap.data() as School);
      } else {
        setActiveSchool(null);
      }
      if (overrideSnap && overrideSnap.exists()) {
        setSchoolOverride(overrideSnap.data() as SchoolSettingsOverride);
      } else {
        setSchoolOverride(null);
      }
    } catch {
      setActiveSchool(null);
      setSchoolOverride(null);
    }
  }, []);

  const refreshMemberships = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) {
      setMemberships([]);
      setActiveMembership(null);
      setActiveSchool(null);
      setSchoolOverride(null);
      setAcademyProfile(null);
      return;
    }

    setLoadingMemberships(true);
    try {
      const mQuery = query(
        collection(db, 'school_users'),
        where('uid', '==', current.uid),
        limit(20)
      );
      const snap = await getDocs(mQuery);
      const list = snap.docs
        .map((d) => d.data() as SchoolUser)
        .filter((m) => m.status !== 'Deactivated');
      setMemberships(list);

      const nextActive =
        (activeMembership && list.find((m) => m.schoolId === activeMembership.schoolId)) ||
        list[0] ||
        null;
      setActiveMembership(nextActive);
      await loadSchoolForMembership(nextActive);

      if (current.email?.toLowerCase() === ACADEMY_OWNER_EMAIL || current.emailVerified) {
        try {
          const acadSnap = await getDoc(doc(db, 'academy_users', current.uid));
          if (acadSnap.exists()) {
            setAcademyProfile(acadSnap.data() as AcademyUser);
          } else if (current.email?.toLowerCase() === ACADEMY_OWNER_EMAIL) {
            const ownerDoc: AcademyUser = {
              uid: current.uid,
              email: current.email.toLowerCase(),
              displayName: current.displayName || 'CIRCA Academy Owner',
              role: 'academy_owner',
              permissions: [
                'view_overview',
                'manage_schools',
                'manage_invitations',
                'view_analytics',
                'view_audit_logs',
                'manage_contacts',
              ],
              status: 'Active',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            await setDoc(doc(db, 'academy_users', current.uid), ownerDoc);
            await setDoc(doc(db, 'platform_settings', 'owner_claim'), {
              claimed: true,
              claimedAt: serverTimestamp(),
            }).catch(() => {});
            setAcademyProfile(ownerDoc);
          } else {
            setAcademyProfile(null);
          }
        } catch {
          setAcademyProfile(null);
        }
      }
      await refreshPlatformConfig();
    } catch {
      setMemberships([]);
    } finally {
      setLoadingMemberships(false);
    }
  }, [activeMembership, loadSchoolForMembership, refreshPlatformConfig]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setAcademySessionToken('');
        setAcademySessionVerified(false);
        setAcademySessionExpiresAt(null);
        setAcademyProfile(null);
        setMemberships([]);
        setActiveMembership(null);
        setActiveSchool(null);
        setSchoolOverride(null);
        setRawPlatformAnnouncements([]);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (authReady && user) {
      refreshMemberships();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user?.uid, user?.emailVerified]);

  // Verify in-memory Academy session with server when token changes
  useEffect(() => {
    if (!user || !academySessionToken) {
      setAcademySessionVerified(false);
      return;
    }
    let cancelled = false;
    checkAcademySession(academySessionToken).then((res) => {
      if (cancelled) return;
      if (res.active) {
        setAcademySessionVerified(true);
        setAcademySessionExpiresAt(res.expiresAt || null);
      } else {
        setAcademySessionToken('');
        setAcademySessionVerified(false);
        setAcademySessionExpiresAt(null);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [user, academySessionToken]);

  const setAcademySession = useCallback((token: string, expiresAt: number) => {
    setAcademySessionToken(token);
    setAcademySessionExpiresAt(expiresAt);
    setAcademySessionVerified(true);
  }, []);

  const setActiveSchoolId = useCallback(
    async (schoolId: string) => {
      const target = memberships.find((m) => m.schoolId === schoolId) || null;
      setActiveMembership(target);
      await loadSchoolForMembership(target);
    },
    [memberships, loadSchoolForMembership]
  );

  const signOut = useCallback(async () => {
    if (academySessionToken) {
      await logoutAcademySession(academySessionToken);
    }
    setAcademySessionToken('');
    setAcademySessionVerified(false);
    setAcademySessionExpiresAt(null);
    setAcademyProfile(null);
    setMemberships([]);
    setActiveMembership(null);
    setActiveSchool(null);
    setSchoolOverride(null);
    await firebaseSignOut(auth);
  }, [academySessionToken]);

  // Enforce configured sessionTimeoutMinutes for active Academy sessions
  useEffect(() => {
    if (!academySessionVerified) return;
    const timeoutMs = Math.max(15, Math.min(1440, globalConfig.sessionTimeoutMinutes || 120)) * 60 * 1000;
    let timer = window.setTimeout(() => {
      signOut().catch(() => {});
    }, timeoutMs);

    const resetTimer = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        signOut().catch(() => {});
      }, timeoutMs);
    };

    const events = ['pointerdown', 'keydown', 'scroll'];
    events.forEach((evt) => window.addEventListener(evt, resetTimer, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      events.forEach((evt) => window.removeEventListener(evt, resetTimer));
    };
  }, [academySessionVerified, globalConfig.sessionTimeoutMinutes, signOut]);

  const effectiveModules = useMemo(
    () => resolveEffectiveModules(globalConfig, schoolOverride),
    [globalConfig, schoolOverride]
  );

  const effectiveLimits = useMemo(
    () => resolveSchoolLimits(globalConfig, schoolOverride),
    [globalConfig, schoolOverride]
  );

  const platformAnnouncements = useMemo(() => {
    return rawPlatformAnnouncements.filter((a) => {
      if (!a.active) return false;
      if (a.targetScope === 'all') return true;
      if (a.targetScope === 'active') return activeSchool?.status === 'Active';
      if (a.targetScope === 'pilot') return Boolean(schoolOverride?.isPilot || schoolOverride?.tier === 'Pilot');
      return false;
    });
  }, [rawPlatformAnnouncements, activeSchool?.status, schoolOverride?.isPilot, schoolOverride?.tier]);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        dbOffline,
        systemStatus,
        academyProfile,
        academySessionToken,
        academySessionVerified,
        academySessionExpiresAt,
        memberships,
        activeMembership,
        activeSchool,
        loadingMemberships,
        globalConfig,
        schoolOverride,
        effectiveModules,
        effectiveLimits,
        platformAnnouncements,
        notificationTemplates,
        documentTemplates,
        setAcademySession,
        setActiveSchoolId,
        refreshMemberships,
        refreshSystemStatus,
        refreshPlatformConfig,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

