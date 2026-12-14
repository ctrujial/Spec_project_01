import { useCallback, useEffect, useState } from 'react';
import { getAvailability, getCourts } from '../api/courts';
import { ApiError } from '../api/client';
import type { Court, Slot } from '../api/types';
import { todayYmd } from '../utils/date';

/** Estado de la exploración de disponibilidad: canchas, fecha y grilla de 15 bloques (07:00–22:00). */
export function useAvailability() {
  const [courts, setCourts] = useState<Court[]>([]);
  const [courtId, setCourtId] = useState<number | null>(null);
  const [date, setDate] = useState<string>(todayYmd());
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getCourts()
      .then((list) => {
        if (!active) return;
        setCourts(list);
        setCourtId((previous) => previous ?? list[0]?.id ?? null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : 'No se pudieron cargar las canchas.');
      });
    return () => {
      active = false;
    };
  }, []);

  const loadAvailability = useCallback(async () => {
    if (courtId == null) return;
    setLoading(true);
    setError(null);
    try {
      const response = await getAvailability(courtId, date);
      setSlots(response.slots);
    } catch (err) {
      setSlots([]);
      setError(err instanceof ApiError ? err.message : 'No se pudo cargar la disponibilidad.');
    } finally {
      setLoading(false);
    }
  }, [courtId, date]);

  useEffect(() => {
    void loadAvailability();
  }, [loadAvailability]);

  return {
    courts,
    courtId,
    setCourtId,
    date,
    setDate,
    slots,
    loading,
    error,
    refresh: loadAvailability,
  };
}
