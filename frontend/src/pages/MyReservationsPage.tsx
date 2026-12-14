import { useState } from 'react';
import ConfirmDialog from '../components/ConfirmDialog';
import ReservationCard from '../components/ReservationCard';
import { useMyReservations } from '../hooks/useMyReservations';
import type { Reservation } from '../api/types';
import { formatLongDate } from '../utils/date';

export default function MyReservationsPage() {
  const {
    upcoming,
    history,
    loading,
    error,
    cancel,
    cancelling,
    cancelError,
    resetCancelError,
  } = useMyReservations();
  const [pending, setPending] = useState<Reservation | null>(null);

  function openCancel(reservation: Reservation) {
    resetCancelError();
    setPending(reservation);
  }

  function closeCancel() {
    if (cancelling) return;
    setPending(null);
  }

  async function confirmCancel() {
    if (!pending) return;
    const cancelled = await cancel(pending.id);
    if (cancelled) setPending(null);
  }

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-emerald-700">Mis reservas</h1>

      {error && (
        <p role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-slate-500">Cargando tus reservas…</p>
      ) : (
        <>
          <section>
            <h2 className="mb-3 text-lg font-semibold text-slate-700">Próximas reservas</h2>
            {upcoming.length === 0 ? (
              <p className="text-sm text-slate-500">No tienes reservas futuras.</p>
            ) : (
              <div className="space-y-3">
                {upcoming.map((reservation) => (
                  <ReservationCard
                    key={reservation.id}
                    reservation={reservation}
                    onCancel={openCancel}
                  />
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold text-slate-700">Historial</h2>
            {history.length === 0 ? (
              <p className="text-sm text-slate-500">Aún no tienes historial.</p>
            ) : (
              <div className="space-y-3">
                {history.map((reservation) => (
                  <ReservationCard key={reservation.id} reservation={reservation} />
                ))}
              </div>
            )}
          </section>
        </>
      )}

      <ConfirmDialog
        open={pending !== null}
        title="Cancelar reserva"
        message={
          pending
            ? `${pending.courtName} · ${formatLongDate(pending.date)} · ${pending.startTime} – ${pending.endTime}`
            : ''
        }
        confirmLabel="Sí, cancelar reserva"
        cancelLabel="Mantener reserva"
        busy={cancelling}
        error={cancelError}
        onConfirm={confirmCancel}
        onCancel={closeCancel}
      />
    </div>
  );
}
