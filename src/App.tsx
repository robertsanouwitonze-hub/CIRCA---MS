import { ErrorBoundary } from './components/ErrorBoundary';
import { CookieConsent } from './components/CookieConsent';
import { AuthProvider } from './context/AuthContext';
import { RouterProvider, useRouter } from './context/RouterContext';
import { HomePage } from './pages/HomePage';
import { AboutPage } from './pages/AboutPage';
import { FeaturesPage } from './pages/FeaturesPage';
import { HowItWorksPage } from './pages/HowItWorksPage';
import { SecurityPage } from './pages/SecurityPage';
import { ContactPage } from './pages/ContactPage';
import { SchoolRegistrationPage } from './pages/SchoolRegistrationPage';
import { PortalLoginPage } from './pages/PortalLoginPage';
import { AcademyLoginPage } from './pages/AcademyLoginPage';
import { AcceptInvitePage } from './pages/AcceptInvitePage';
import { AcademyDashboard } from './pages/AcademyDashboard';
import { DashboardRouter } from './pages/DashboardRouter';
import { PrivacyPolicyPage, TermsOfServicePage } from './pages/LegalPages';

function AppRoutes() {
  const { pathname } = useRouter();
  const clean = pathname.replace(/\/+$/, '') || '/';

  switch (clean) {
    case '/':
      return <HomePage />;
    case '/about':
      return <AboutPage />;
    case '/features':
      return <FeaturesPage />;
    case '/how-it-works':
      return <HowItWorksPage />;
    case '/security':
      return <SecurityPage />;
    case '/contact':
      return <ContactPage />;
    case '/privacy':
      return <PrivacyPolicyPage />;
    case '/terms':
      return <TermsOfServicePage />;
    case '/register-school':
      return <SchoolRegistrationPage />;
    case '/login/school':
      return <PortalLoginPage variant="school" />;
    case '/login/staff':
      return <PortalLoginPage variant="staff" />;
    case '/login/parent':
      return <PortalLoginPage variant="parent" />;
    case '/login/academy':
      return <AcademyLoginPage />;
    case '/accept-invite':
      return <AcceptInvitePage />;
    case '/academy':
      return <AcademyDashboard />;
    case '/dashboard':
      return <DashboardRouter />;
    default:
      return <HomePage />;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <RouterProvider>
        <AuthProvider>
          <AppRoutes />
          <CookieConsent />
        </AuthProvider>
      </RouterProvider>
    </ErrorBoundary>
  );
}
