import {
  createContext,
  useContext,
  useEffect,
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
  ACADEMY_OWNER_EMAIL,
  type AcademyUser,
  type School,
  type SchoolUser,
  type SystemServiceStatus,
} from '../types/circa';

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
  setAcademySession: (token: string, expiresAt: number) => void;
  setActiveSchoolId: (schoolId: string) => Promise<void>;
  refreshMemberships: () => Promise<void>;
  refreshSystemStatus: () => Promise<void>;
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

  const refreshSystemStatus = useCallback(async () => {
    try {
      const status = await fetchSystemStatus();
      setSystemStatus(status);
    } catch {
      // Keep previous status
    }
  }, []);

  useEffect(() => {
    testConnection().then((res) => setDbOffline(res.offline));
    refreshSystemStatus();
  }, [refreshSystemStatus]);

  const loadSchoolForMembership = useCallback(async (m: SchoolUser | null) => {
    if (!m) {
      setActiveSchool(null);
      return;
    }
    try {
      const snap = await getDoc(doc(db, 'schools', m.schoolId));
      if (snap.exists()) {
        setActiveSchool(snap.data() as School);
      } else {
        setActiveSchool(null);
      }
    } catch {
      setActiveSchool(null);
    }
  }, []);

  const refreshMemberships = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) {
      setMemberships([]);
      setActiveMembership(null);
      setActiveSchool(null);
      setAcademyProfile(null);
      return;
    }

    setLoadingMemberships(true);
    try {
      // Load school memberships scoped to this authenticated user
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

      // Load academy_users profile if owner or verified platform staff
      if (current.email?.toLowerCase() === ACADEMY_OWNER_EMAIL || current.emailVerified) {
        try {
          const acadSnap = await getDoc(doc(db, 'academy_users', current.uid));
          if (acadSnap.exists()) {
            setAcademyProfile(acadSnap.data() as AcademyUser);
          } else if (current.email?.toLowerCase() === ACADEMY_OWNER_EMAIL) {
            // Provision initial Academy Owner document securely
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
    } catch {
      setMemberships([]);
    } finally {
      setLoadingMemberships(false);
    }
  }, [activeMembership, loadSchoolForMembership]);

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
    await firebaseSignOut(auth);
  }, [academySessionToken]);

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
        setAcademySession,
        setActiveSchoolId,
        refreshMemberships,
        refreshSystemStatus,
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
