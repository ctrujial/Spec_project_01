import { useState } from 'react';
import {
  WEEKDAY_LABELS,
  addMonths,
  buildMonthGrid,
  formatYmd,
  monthLabel,
  parseYmd,
  todayYmd,
} from '../utils/date';

type CalendarProps = {
  selectedDate: string;
  onSelect: (date: string) => void;
};

/** Calendario mensual propio (7 columnas) sin librería externa. */
export default function Calendar({ selectedDate, onSelect }: CalendarProps) {
  const selected = parseYmd(selectedDate);
  const [view, setView] = useState({ year: selected.getFullYear(), month: selected.getMonth() });
  const weeks = buildMonthGrid(view.year, view.month);
  const today = todayYmd();

  return (
    <div className="rounded-xl bg-white p-4 shadow">
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          aria-label="Mes anterior"
          onClick={() => setView(addMonths(view.year, view.month, -1))}
          className="rounded px-2 py-1 text-slate-600 hover:bg-slate-100"
        >
          ←
        </button>
        <span className="font-semibold capitalize text-slate-700">{monthLabel(view.year, view.month)}</span>
        <button
          type="button"
          aria-label="Mes siguiente"
          onClick={() => setView(addMonths(view.year, view.month, 1))}
          className="rounded px-2 py-1 text-slate-600 hover:bg-slate-100"
        >
          →
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-slate-400">
        {WEEKDAY_LABELS.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-7 gap-1">
        {weeks.flat().map((day, index) => {
          if (day === null) return <span key={`empty-${index}`} />;
          const ymd = formatYmd(new Date(view.year, view.month, day));
          const isSelected = ymd === selectedDate;
          const isToday = ymd === today;

          return (
            <button
              key={ymd}
              type="button"
              onClick={() => onSelect(ymd)}
              className={`rounded py-1 text-sm transition ${
                isSelected
                  ? 'bg-emerald-600 font-semibold text-white'
                  : isToday
                    ? 'border border-emerald-500 text-emerald-700'
                    : 'text-slate-700 hover:bg-emerald-50'
              }`}
            >
              {day}
            </button>
          );
        })}
      </div>
    </div>
  );
}
