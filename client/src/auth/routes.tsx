import { Navigate, Outlet, useLocation } from 'react-router';
import { FullScreenLoader } from '../components/ui/FullScreenLoader';
import { useAuth } from './auth-context';

export function ProtectedRoute() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <FullScreenLoader />;
  if (status === 'anonymous') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <Outlet />;
}

export function PublicOnlyRoute() {
  const { status } = useAuth();

  if (status === 'loading') return <FullScreenLoader />;
  if (status === 'authenticated') return <Navigate to="/chat" replace />;
  return <Outlet />;
}
