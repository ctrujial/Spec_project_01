import type { Slot, SlotStatus } from '../api/types';

type SlotGridProps = {
  slots: Slot[];
  onSelect?: (slot: Slot) => void;
};

const STATUS_LABELS: Record<SlotStatus, string> = {
  available: 'Disponible',
  reserved: 'Reservado',
  past: 'Pasado',
};

const STATUS_STYLES: Record<SlotStatus, string> = {
  available: 'border-emerald-200 bg-white hover:border-emerald-500 hover:bg-emerald-50',
  reserved: 'border-red-200 bg-red-50 text-red-700',
  past: 'border-slate-200 bg-slate-100 text-slate-400',
};

export default function SlotGrid({ slots, onSelect }: SlotGridProps) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
      {slots.map((slot) => (
        <button
          key={slot.startHour}
          type="button"
          data-testid="slot"
          disabled={slot.status !== 'available'}
          onClick={() => onSelect?.(slot)}
          className={`rounded-lg border px-2 py-2 text-left transition disabled:cursor-not-allowed ${STATUS_STYLES[slot.status]}`}
        >
          <span className="block text-sm font-semibold">
            {slot.startTime} – {slot.endTime}
          </span>
          <span className="block text-xs">{STATUS_LABELS[slot.status]}</span>
        </button>
      ))}
    </div>
  );
}
