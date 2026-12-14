import { useCallback, useState } from 'react';
import { createReservation, type CreateReservationInput } from '../api/reservations';
import { ApiError } from '../api/client';
import type { Reservation } from '../api/types';

/** Creación de reservas con estado de envío y mensaje de error amigable. */
export function useReservations() {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = useCallback(async (input: CreateReservationInput): Promise<Reservation | null> => {
    setSubmitting(true);
    setError(null);
    try {
      return await createReservation(input);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo crear la reserva.');
      return null;
    } finally {
      setSubmitting(false);
    }
  }, []);

  const reset = useCallback(() => setError(null), []);

  return { create, submitting, error, reset };
}
