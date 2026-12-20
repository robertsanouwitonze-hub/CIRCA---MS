import { useState, type ReactNode } from 'react';
import { Menu, X } from 'lucide-react';
import { useRouter } from '../context/RouterContext';
import { useAuth } from '../context/AuthContext';

export function PublicLayout({ children }: { children: ReactNode }) {
  const { pathname, navigate } = useRouter();
  const { user, academySessionVerified } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { label: 'About', to: '/about' },
    { label: 'Register School', to: '/register-school' },
    { label: 'Staff Login', to: '/login/staff' },
    { label: 'Parent Portal', to: '/login/parent' },
    { label: 'Contact', to: '/contact' },
  ];

  const handleNav = (to: string) => {
    setMobileOpen(false);
    navigate(to);
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text wordmark */}
          <button
            type="button"
            onClick={() => handleNav('/')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            CIRCA
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav aria-label="Primary" className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600">
            {navLinks.map((link) => {
              const active = pathname === link.to;
              return (
                <button
                  key={link.to}
                  type="button"
                  onClick={() => handleNav(link.to)}
                  className={`whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer ${
                    active
                      ? 'text-blue-700 border-b-2 border-blue-700'
                      : 'hover:text-slate-900 border-b-2 border-transparent'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() =>
                handleNav(
                  academySessionVerified
                    ? '/academy'
                    : user
                    ? '/dashboard'
                    : '/login/school'
                )
              }
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {academySessionVerified ? 'Academy Console' : user ? 'Open Dashboard' : 'School Login'}
            </button>
            <button
              type="button"
              aria-label="Toggle navigation menu"
              onClick={() => setMobileOpen((v) => !v)}
              className="lg:hidden p-2 text-slate-700 hover:bg-slate-100 rounded-md cursor-pointer"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-6 py-4 space-y-2">
            {navLinks.map((link) => (
              <button
                key={link.to}
                type="button"
                onClick={() => handleNav(link.to)}
                className="block w-full text-left py-2.5 text-sm font-medium text-slate-700 hover:text-blue-700 border-b border-slate-100 cursor-pointer"
              >
                {link.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleNav('/login/school')}
              className="block w-full text-left py-2.5 text-sm font-semibold text-blue-700 cursor-pointer"
            >
              School Login
            </button>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-slate-50 border-t border-slate-200 mt-auto">
        <div className="max-w-7xl mx-auto px-6 py-14 grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="md:col-span-2 space-y-3">
            <div className="font-display text-lg font-bold tracking-tight text-slate-900">CIRCA</div>
            <p className="text-sm text-slate-600 max-w-md leading-relaxed">
              Centralized Integrated Record and Campus Administration. Multi-school digital operations designed for Rwandan educational institutions with strict school-level data isolation.
            </p>
            <p className="text-xs text-slate-500">
              Authorized adult access only · Students do not hold login accounts
            </p>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-900">Platform</h3>
            <ul className="space-y-2 text-sm text-slate-600">
              <li><button type="button" onClick={() => handleNav('/about')} className="hover:text-blue-700 cursor-pointer">About CIRCA</button></li>
              <li><button type="button" onClick={() => handleNav('/register-school')} className="hover:text-blue-700 cursor-pointer">School Registration</button></li>
              <li><button type="button" onClick={() => handleNav('/contact')} className="hover:text-blue-700 cursor-pointer">Contact</button></li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-900">Authorized Portals</h3>
            <ul className="space-y-2 text-sm text-slate-600">
              <li><button type="button" onClick={() => handleNav('/login/school')} className="hover:text-blue-700 cursor-pointer">School Login</button></li>
              <li><button type="button" onClick={() => handleNav('/login/staff')} className="hover:text-blue-700 cursor-pointer">Teacher &amp; Staff Login</button></li>
              <li><button type="button" onClick={() => handleNav('/login/parent')} className="hover:text-blue-700 cursor-pointer">Parent Portal Login</button></li>
              <li><button type="button" onClick={() => handleNav('/login/academy')} className="hover:text-blue-700 cursor-pointer">CIRCA Academy Login</button></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-200 px-6 py-5 max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>© {new Date().getFullYear()} CIRCA — Centralized Integrated Record and Campus Administration</span>
          <span>Kigali, Rwanda</span>
        </div>
      </footer>
    </div>
  );
}
