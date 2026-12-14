import { useState } from 'react';
import Calendar from '../components/Calendar';
import ConfirmDialog from '../components/ConfirmDialog';
import CourtSelector from '../components/CourtSelector';
import SlotGrid from '../components/SlotGrid';
import { useAvailability } from '../hooks/useAvailability';
import { useReservations } from '../hooks/useReservations';
import type { Slot } from '../api/types';
import { formatLongDate } from '../utils/date';

export default function AvailabilityPage() {
  const { courts, courtId, setCourtId, date, setDate, slots, loading, error, refresh } =
    useAvailability();
  const { create, submitting, error: reservationError, reset } = useReservations();
  const [pendingSlot, setPendingSlot] = useState<Slot | null>(null);

  const selectedCourt = courts.find((court) => court.id === courtId);

  function openDialog(slot: Slot) {
    reset();
    setPendingSlot(slot);
  }

  function closeDialog() {
    if (submitting) return;
    setPendingSlot(null);
    reset();
  }

  async function confirmReservation() {
    if (!pendingSlot || courtId == null) return;
    const reservation = await create({ courtId, date, startHour: pendingSlot.startHour });
    if (reservation) {
      setPendingSlot(null);
      await refresh();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-bold text-emerald-700">Disponibilidad</h1>
        <p className="text-sm capitalize text-slate-500">{formatLongDate(date)}</p>
      </div>

      <CourtSelector courts={courts} selectedId={courtId} onSelect={setCourtId} />

      <div className="grid gap-6 md:grid-cols-[320px,1fr]">
        <Calendar selectedDate={date} onSelect={setDate} />

        <div className="space-y-3">
          {selectedCourt && (
            <h2 className="text-lg font-semibold text-slate-700">{selectedCourt.name}</h2>
          )}
          {error && (
            <p role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}
          {loading ? (
            <p className="text-slate-500">Cargando disponibilidad…</p>
          ) : (
            <SlotGrid slots={slots} onSelect={openDialog} />
          )}
        </div>
      </div>

      <ConfirmDialog
        open={pendingSlot !== null}
        title="Confirmar reserva"
        message={
          pendingSlot
            ? `${selectedCourt?.name ?? 'Cancha'} · ${formatLongDate(date)} · ${pendingSlot.startTime} – ${pendingSlot.endTime}`
            : ''
        }
        confirmLabel="Confirmar reserva"
        cancelLabel="Volver"
        busy={submitting}
        error={reservationError}
        onConfirm={confirmReservation}
        onCancel={closeDialog}
      />
    </div>
  );
}
