export interface CookieConsentPrefs {
  essential: true;
  preferences: boolean;
  updatedAt: string;
}

const CONSENT_COOKIE = 'circa_cookie_consent';
const SIX_MONTHS_SECONDS = 60 * 60 * 24 * 180;

export function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const prefix = `${encodeURIComponent(name)}=`;
  const parts = document.cookie.split(';');
  for (const raw of parts) {
    const item = raw.trim();
    if (item.startsWith(prefix)) {
      return decodeURIComponent(item.slice(prefix.length));
    }
  }
  return null;
}

export function setCookie(name: string, value: string, maxAgeSeconds = SIX_MONTHS_SECONDS): void {
  if (typeof document === 'undefined') return;
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; Max-Age=${maxAgeSeconds}; Path=/; SameSite=Lax${secure}`;
}

export function deleteCookie(name: string): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${encodeURIComponent(name)}=; Max-Age=0; Path=/; SameSite=Lax`;
}

export function getCookieConsent(): CookieConsentPrefs | null {
  const raw = getCookie(CONSENT_COOKIE);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<CookieConsentPrefs>;
    return {
      essential: true,
      preferences: Boolean(parsed.preferences),
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveCookieConsent(preferences: boolean): CookieConsentPrefs {
  const prefs: CookieConsentPrefs = {
    essential: true,
    preferences,
    updatedAt: new Date().toISOString(),
  };
  setCookie(CONSENT_COOKIE, JSON.stringify(prefs), SIX_MONTHS_SECONDS);
  if (!preferences) {
    deleteCookie('circa_preview_role');
  }
  return prefs;
}

export function hasPreferenceConsent(): boolean {
  const consent = getCookieConsent();
  return Boolean(consent?.preferences);
}
