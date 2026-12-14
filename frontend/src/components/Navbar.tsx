import { NavLink } from 'react-router-dom';
import type { User } from '../api/types';

type NavbarProps = {
  user: User;
  onLogout: () => void;
};

export default function Navbar({ user, onLogout }: NavbarProps) {
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `rounded px-3 py-1 text-sm font-medium ${
      isActive ? 'bg-emerald-800 text-white' : 'text-emerald-50 hover:bg-emerald-600'
    }`;

  return (
    <nav className="bg-emerald-700 px-6 py-3 text-white shadow">
      <div className="mx-auto flex max-w-5xl items-center justify-between">
        <div className="flex items-center gap-6">
          <span className="font-bold">Canchas de Pádel</span>
          <NavLink to="/availability" className={linkClass}>
            Disponibilidad
          </NavLink>
          <NavLink to="/my-reservations" className={linkClass}>
            Mis reservas
          </NavLink>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <span>{user.email}</span>
          <button
            type="button"
            onClick={onLogout}
            className="rounded border border-white/40 px-3 py-1 font-medium hover:bg-emerald-600"
          >
            Cerrar sesión
          </button>
        </div>
      </div>
    </nav>
  );
}
