import type { Reservation, ReservationState } from '../api/types';
import { formatLongDate } from '../utils/date';

type ReservationCardProps = {
  reservation: Reservation;
  onCancel?: (reservation: Reservation) => void;
};

const STATE_LABELS: Record<ReservationState, string> = {
  future: 'Futura',
  inProgress: 'En curso',
  past: 'Pasada',
  cancelled: 'Cancelada',
};

const STATE_STYLES: Record<ReservationState, string> = {
  future: 'bg-emerald-100 text-emerald-700',
  inProgress: 'bg-amber-100 text-amber-700',
  past: 'bg-slate-200 text-slate-600',
  cancelled: 'bg-red-100 text-red-700',
};

export default function ReservationCard({ reservation, onCancel }: ReservationCardProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4 shadow">
      <div>
        <p className="font-semibold text-slate-800">{reservation.courtName}</p>
        <p className="text-sm capitalize text-slate-500">
          {formatLongDate(reservation.date)} · {reservation.startTime} – {reservation.endTime}
        </p>
      </div>

      <div className="flex items-center gap-3">
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${STATE_STYLES[reservation.state]}`}
        >
          {STATE_LABELS[reservation.state]}
        </span>
        {reservation.state === 'future' && onCancel && (
          <button
            type="button"
            onClick={() => onCancel(reservation)}
            className="rounded border border-red-300 px-3 py-1 text-sm font-medium text-red-700 hover:bg-red-50"
          >
            Cancelar
          </button>
        )}
      </div>
    </div>
  );
}
