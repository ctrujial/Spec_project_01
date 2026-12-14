import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import type { User } from '../api/types';

type ProtectedRouteProps = {
  user: User | null;
  children: ReactNode;
};

/** Redirige al inicio de sesión cuando no hay sesión activa. */
export default function ProtectedRoute({ user, children }: ProtectedRouteProps) {
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}
