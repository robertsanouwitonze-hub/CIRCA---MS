import { useEffect, useState } from 'react';
import { Cookie } from 'lucide-react';
import { Button, Modal } from './ui';
import { getCookieConsent, saveCookieConsent } from '../lib/cookies';
import { useRouter } from '../context/RouterContext';

export const OPEN_COOKIE_SETTINGS_EVENT = 'circa:open-cookie-settings';

export function openCookieSettings() {
  window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS_EVENT));
}

export function CookieConsent() {
  const { navigate } = useRouter();
  const [visible, setVisible] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [prefEnabled, setPrefEnabled] = useState(true);

  useEffect(() => {
    const existing = getCookieConsent();
    if (!existing) {
      setVisible(true);
    } else {
      setPrefEnabled(existing.preferences);
    }

    const onOpen = () => {
      const current = getCookieConsent();
      setPrefEnabled(current ? current.preferences : true);
      setModalOpen(true);
    };
    window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, onOpen);
  }, []);

  const acceptAll = () => {
    saveCookieConsent(true);
    setPrefEnabled(true);
    setVisible(false);
    setModalOpen(false);
  };

  const acceptEssentialOnly = () => {
    saveCookieConsent(false);
    setPrefEnabled(false);
    setVisible(false);
    setModalOpen(false);
  };

  const saveCustom = () => {
    saveCookieConsent(prefEnabled);
    setVisible(false);
    setModalOpen(false);
  };

  return (
    <>
      {visible && (
        <div
          role="region"
          aria-label="Cookie preferences"
          className="fixed bottom-0 inset-x-0 z-50 bg-white border-t border-slate-200 shadow-[0_-8px_30px_-12px_rgba(15,23,42,0.12)]"
        >
          <div className="max-w-7xl mx-auto px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-2.5 text-xs text-slate-700 leading-relaxed">
              <Cookie className="w-4 h-4 text-sky-700 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
              <span>
                CIRCA uses essential cookies to keep sign-in and security reliable, and optional cookies to remember your display preferences.{' '}
                <button
                  type="button"
                  onClick={() => navigate('/privacy')}
                  className="text-sky-700 underline font-medium cursor-pointer"
                >
                  Privacy Policy
                </button>
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 underline cursor-pointer whitespace-nowrap"
              >
                Preferences
              </button>
              <Button size="sm" variant="secondary" onClick={acceptEssentialOnly}>
                Essential Only
              </Button>
              <Button size="sm" onClick={acceptAll}>
                Accept All
              </Button>
            </div>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        title="Cookie Preferences"
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            Manage how CIRCA uses cookies in your browser. Preferences are saved directly in a first-party cookie for 6 months.
          </p>

          <div className="border border-slate-200 rounded-md p-3.5 space-y-1">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-semibold text-slate-900">Essential Cookies</span>
              <span className="text-xs font-medium text-emerald-700">Always Active</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Required for secure authentication sessions, routing protection, and storing your cookie consent choice.
            </p>
          </div>

          <label className="border border-slate-200 rounded-md p-3.5 flex items-start justify-between gap-3 cursor-pointer">
            <div className="space-y-1">
              <span className="block text-sm font-semibold text-slate-900">Preference Cookies</span>
              <span className="block text-xs text-slate-600 leading-relaxed">
                Remembers non-sensitive interface selections such as your last-viewed workspace preview tab.
              </span>
            </div>
            <input
              type="checkbox"
              checked={prefEnabled}
              onChange={(e) => setPrefEnabled(e.target.checked)}
              className="mt-1 h-4 w-4 accent-sky-700 shrink-0"
            />
          </label>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button size="sm" variant="secondary" onClick={acceptEssentialOnly}>
              Essential Only
            </Button>
            <Button size="sm" onClick={saveCustom}>
              Save Preferences
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
