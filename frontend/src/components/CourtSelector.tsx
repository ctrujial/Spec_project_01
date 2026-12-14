import type { Court } from '../api/types';

type CourtSelectorProps = {
  courts: Court[];
  selectedId: number | null;
  onSelect: (courtId: number) => void;
};

export default function CourtSelector({ courts, selectedId, onSelect }: CourtSelectorProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {courts.map((court) => (
        <button
          key={court.id}
          type="button"
          onClick={() => onSelect(court.id)}
          className={`rounded-full px-4 py-2 text-sm font-medium transition ${
            court.id === selectedId
              ? 'bg-emerald-600 text-white shadow'
              : 'bg-white text-slate-700 shadow-sm hover:bg-emerald-50'
          }`}
        >
          {court.name}
        </button>
      ))}
    </div>
  );
}
