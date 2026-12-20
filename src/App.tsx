import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider } from './context/AuthContext';
import { RouterProvider, useRouter } from './context/RouterContext';
import { HomePage } from './pages/HomePage';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
import { SchoolRegistrationPage } from './pages/SchoolRegistrationPage';
import { PortalLoginPage } from './pages/PortalLoginPage';
import { AcademyLoginPage } from './pages/AcademyLoginPage';
import { VerifyAcademyPage } from './pages/VerifyAcademyPage';
import { AcceptInvitePage } from './pages/AcceptInvitePage';
import { AcademyDashboard } from './pages/AcademyDashboard';
import { DashboardRouter } from './pages/DashboardRouter';

function AppRoutes() {
  const { pathname } = useRouter();
  const clean = pathname.replace(/\/+$/, '') || '/';

  switch (clean) {
    case '/':
      return <HomePage />;
    case '/about':
      return <AboutPage />;
    case '/contact':
      return <ContactPage />;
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
    case '/verify-academy':
      return <VerifyAcademyPage />;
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
        </AuthProvider>
      </RouterProvider>
    </ErrorBoundary>
  );
}
