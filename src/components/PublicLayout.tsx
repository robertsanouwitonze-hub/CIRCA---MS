import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, Menu, X } from 'lucide-react';
import { useRouter } from '../context/RouterContext';
import { useAuth } from '../context/AuthContext';
import { openCookieSettings } from './CookieConsent';

const PORTAL_LINKS = [
  { label: 'School Login', desc: 'Owner, Director & school workspace', to: '/login/school' },
  { label: 'Teacher & Staff Login', desc: 'Teachers, Animateur, Health & Discipline', to: '/login/staff' },
  { label: 'Parent Portal', desc: 'Verified linked children only', to: '/login/parent' },
  { label: 'CIRCA Academy Login', desc: 'Authorized platform administration', to: '/login/academy' },
];

export function PublicLayout({ children }: { children: ReactNode }) {
  const { pathname, navigate } = useRouter();
  const { user, academySessionVerified } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [portalOpen, setPortalOpen] = useState(false);
  const portalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (portalRef.current && !portalRef.current.contains(e.target as Node)) {
        setPortalOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPortalOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const cleanPath = pathname.replace(/\/+$/, '') || '/';

  const handleNav = (to: string) => {
    setMobileOpen(false);
    setPortalOpen(false);
    navigate(to);
  };

  const primaryNav = [
    { label: 'Home', action: () => handleNav('/'), active: cleanPath === '/' },
    { label: 'About', action: () => handleNav('/about'), active: cleanPath === '/about' },
    { label: 'Features', action: () => handleNav('/features'), active: cleanPath === '/features' },
    { label: 'How It Works', action: () => handleNav('/how-it-works'), active: cleanPath === '/how-it-works' },
    { label: 'Contact', action: () => handleNav('/contact'), active: cleanPath === '/contact' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200/90">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand crest & single-line wordmark */}
          <button
            type="button"
            onClick={() => handleNav('/')}
            className="inline-flex items-center gap-2.5 font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img
              src="/favicon.png"
              alt="CIRCA logo"
              className="w-8 h-8 object-contain shrink-0"
              referrerPolicy="no-referrer"
            />
            <span>CIRCA</span>
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav
            aria-label="Primary"
            className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            {primaryNav.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.action}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  item.active
                    ? 'text-sky-700 border-sky-700'
                    : 'border-transparent hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single primary Access Portal action */}
          <div className="flex items-center gap-2 shrink-0" ref={portalRef}>
            {academySessionVerified || user ? (
              <button
                type="button"
                onClick={() => handleNav(academySessionVerified ? '/academy' : '/dashboard')}
                className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold text-white bg-sky-700 rounded-md hover:bg-sky-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {academySessionVerified ? 'Academy Console' : 'Open Dashboard'}
              </button>
            ) : (
              <div className="relative hidden sm:block">
                <button
                  type="button"
                  aria-expanded={portalOpen}
                  aria-haspopup="menu"
                  onClick={() => setPortalOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-sky-700 rounded-md hover:bg-sky-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Access Portal</span>
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                {portalOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-72 bg-white border border-slate-200 rounded-lg shadow-[0_16px_40px_-16px_rgba(15,23,42,0.2)] py-2 z-50"
                  >
                    {PORTAL_LINKS.map((p) => (
                      <button
                        key={p.to}
                        role="menuitem"
                        type="button"
                        onClick={() => handleNav(p.to)}
                        className="w-full text-left px-4 py-2.5 hover:bg-sky-50 transition-colors cursor-pointer"
                      >
                        <p className="text-sm font-semibold text-slate-900">{p.label}</p>
                        <p className="text-xs text-slate-500">{p.desc}</p>
                      </button>
                    ))}
                    <div className="border-t border-slate-100 mt-1 pt-1 px-4 py-2">
                      <button
                        type="button"
                        onClick={() => handleNav('/register-school')}
                        className="text-xs font-semibold text-sky-700 hover:text-sky-800 cursor-pointer"
                      >
                        Register a new school →
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((v) => !v)}
              className="lg:hidden p-2.5 min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-slate-700 hover:bg-slate-100 rounded-md cursor-pointer"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-5 py-4 space-y-1">
            {primaryNav.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.action}
                className="flex items-center w-full min-h-[44px] text-left py-2 text-sm font-medium text-slate-700 hover:text-sky-700 border-b border-slate-100 cursor-pointer"
              >
                {item.label}
              </button>
            ))}
            <div className="pt-3 space-y-1">
              <p className="text-xs font-semibold text-slate-500 pb-1">Access Portal</p>
              {PORTAL_LINKS.map((p) => (
                <button
                  key={p.to}
                  type="button"
                  onClick={() => handleNav(p.to)}
                  className="flex items-center justify-between w-full min-h-[44px] text-left py-2 text-sm font-medium text-sky-800 hover:text-sky-900 cursor-pointer"
                >
                  <span>{p.label}</span>
                  <span className="text-xs text-slate-400">Sign in →</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleNav('/register-school')}
                className="mt-2 w-full min-h-[44px] inline-flex items-center justify-center px-4 py-2.5 text-sm font-semibold text-white bg-sky-700 rounded-md hover:bg-sky-800 cursor-pointer"
              >
                Register a School
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-slate-50 border-t border-slate-200 mt-auto">
        <div className="max-w-7xl mx-auto px-5 sm:px-6 py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4 space-y-3.5">
            <button
              type="button"
              onClick={() => handleNav('/')}
              className="inline-flex items-center gap-2.5 font-display text-base font-bold tracking-tight text-slate-900 cursor-pointer"
            >
              <img
                src="/favicon.png"
                alt="CIRCA logo"
                className="w-8 h-8 object-contain shrink-0"
                referrerPolicy="no-referrer"
              />
              <span>CIRCA-Management System</span>
            </button>
            <p className="text-sm text-slate-600 leading-relaxed max-w-sm">
              A connected school management platform bringing teachers, administrators, student services, and parents into one accountable workspace.
            </p>
            <p className="text-xs font-medium text-slate-700">
              Better School Management. Connected. Accountable. Secure.
            </p>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs font-semibold text-slate-900">Navigation</h3>
            <ul className="space-y-2 text-sm text-slate-600">
              <li><button type="button" onClick={() => handleNav('/')} className="hover:text-sky-700 cursor-pointer">Home</button></li>
              <li><button type="button" onClick={() => handleNav('/about')} className="hover:text-sky-700 cursor-pointer">About</button></li>
              <li><button type="button" onClick={() => handleNav('/features')} className="hover:text-sky-700 cursor-pointer">Features</button></li>
              <li><button type="button" onClick={() => handleNav('/how-it-works')} className="hover:text-sky-700 cursor-pointer">How It Works</button></li>
              <li><button type="button" onClick={() => handleNav('/security')} className="hover:text-sky-700 cursor-pointer">Security</button></li>
              <li><button type="button" onClick={() => handleNav('/contact')} className="hover:text-sky-700 cursor-pointer">Contact</button></li>
              <li><button type="button" onClick={() => handleNav('/register-school')} className="hover:text-sky-700 cursor-pointer">Register School</button></li>
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold text-slate-900">Authorized Portals</h3>
            <ul className="space-y-2 text-sm text-slate-600">
              {PORTAL_LINKS.map((p) => (
                <li key={p.to}>
                  <button type="button" onClick={() => handleNav(p.to)} className="hover:text-sky-700 cursor-pointer">
                    {p.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold text-slate-900">Contact &amp; Policy</h3>
            <div className="space-y-1.5 text-sm text-slate-600">
              <p>Kigali, Rwanda</p>
              <p className="text-xs text-slate-500">Monday – Friday, 08:00 – 17:00 CAT</p>
              <p className="text-xs text-slate-500 pt-1">
                Authorized adult access only · No student login accounts
              </p>
            </div>
            <div className="pt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
              <button type="button" onClick={() => handleNav('/privacy')} className="hover:text-sky-700 underline cursor-pointer">
                Privacy Policy
              </button>
              <button type="button" onClick={() => handleNav('/terms')} className="hover:text-sky-700 underline cursor-pointer">
                Terms of Service
              </button>
              <button type="button" onClick={openCookieSettings} className="hover:text-sky-700 underline cursor-pointer">
                Cookie Settings
              </button>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-200 px-5 sm:px-6 py-5 max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>© {new Date().getFullYear()} CIRCA-Management System. All rights reserved.</span>
          <span className="font-medium text-slate-600">Made by RillyM Production</span>
        </div>
      </footer>
    </div>
  );
}
