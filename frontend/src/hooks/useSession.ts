import { useEffect, useState } from 'react';
import { getMe } from '../api/auth';
import type { User } from '../api/types';

/** Carga la sesión actual una vez y expone el usuario para el resto de la app. */
export function useSession() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getMe()
      .then(({ user: current }) => {
        if (active) setUser(current);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return { user, setUser, loading };
}
