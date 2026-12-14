import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { logout } from './api/auth';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import { useSession } from './hooks/useSession';
import AvailabilityPage from './pages/AvailabilityPage';
import LoginPage from './pages/LoginPage';
import MyReservationsPage from './pages/MyReservationsPage';
import RegisterPage from './pages/RegisterPage';

export default function App() {
  const { user, setUser, loading } = useSession();

  if (loading) {
    return <div className="p-8 text-center text-slate-600">Cargando…</div>;
  }

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      setUser(null);
    }
  };

  return (
    <BrowserRouter>
      {user && <Navbar user={user} onLogout={handleLogout} />}
      <main className="mx-auto max-w-5xl p-6">
        <Routes>
          <Route path="/login" element={<LoginPage user={user} onLogin={setUser} />} />
          <Route path="/register" element={<RegisterPage user={user} onLogin={setUser} />} />
          <Route
            path="/availability"
            element={
              <ProtectedRoute user={user}>
                <AvailabilityPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-reservations"
            element={
              <ProtectedRoute user={user}>
                <MyReservationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="*"
            element={<Navigate to={user ? '/availability' : '/login'} replace />}
          />
        </Routes>
      </main>
    </BrowserRouter>
  );
}
