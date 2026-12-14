import { useCallback, useEffect, useState } from 'react';
import { cancelReservation, getMyReservations } from '../api/reservations';
import { ApiError } from '../api/client';
import type { MyReservationsResponse } from '../api/types';

/** Panel del usuario: reservas futuras, historial y cancelación con confirmación. */
export function useMyReservations() {
  const [data, setData] = useState<MyReservationsResponse>({ upcoming: [], history: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await getMyReservations());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudieron cargar tus reservas.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const cancel = useCallback(
    async (id: number): Promise<boolean> => {
      setCancelling(true);
      setCancelError(null);
      try {
        await cancelReservation(id);
        await load();
        return true;
      } catch (err) {
        setCancelError(err instanceof ApiError ? err.message : 'No se pudo cancelar la reserva.');
        return false;
      } finally {
        setCancelling(false);
      }
    },
    [load],
  );

  const resetCancelError = useCallback(() => setCancelError(null), []);

  return {
    upcoming: data.upcoming,
    history: data.history,
    loading,
    error,
    cancel,
    cancelling,
    cancelError,
    resetCancelError,
  };
}
