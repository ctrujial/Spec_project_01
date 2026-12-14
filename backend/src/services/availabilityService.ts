import { getDb } from '../db';
import {
  FIRST_OPERATING_HOUR,
  LAST_OPERATING_HOUR,
  formatEndHour,
  formatHour,
  getClubNow,
  isSlotStarted,
} from '../utils/time';

export interface Court {
  id: number;
  name: string;
}

export type SlotStatus = 'available' | 'reserved' | 'past';

export interface Slot {
  startHour: number;
  startTime: string;
  endTime: string;
  status: SlotStatus;
}

export function listCourts(): Court[] {
  return getDb().prepare('SELECT id, name FROM courts ORDER BY id').all() as unknown as Court[];
}

/**
 * Grilla de 15 bloques (07:00–22:00) para una cancha y fecha; nunca incluye
 * horarios de 22:00 a 07:00. Precedencia del estado:
 * `reserved` > `past` > `available` (data-model.md).
 */
export function getAvailability(court: Court, date: string): { court: Court; date: string; slots: Slot[] } {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT start_hour FROM reservations WHERE court_id = ? AND slot_date = ? AND status = 'active'",
    )
    .all(court.id, date) as unknown as { start_hour: number }[];
  const reservedHours = new Set(rows.map((row) => row.start_hour));
  const now = getClubNow();

  const slots: Slot[] = Array.from(
    { length: LAST_OPERATING_HOUR - FIRST_OPERATING_HOUR + 1 },
    (_, index) => {
      const hour = FIRST_OPERATING_HOUR + index;
      let status: SlotStatus = 'available';
      if (reservedHours.has(hour)) status = 'reserved';
      else if (isSlotStarted(date, hour, now)) status = 'past';

      return {
        startHour: hour,
        startTime: formatHour(hour),
        endTime: formatEndHour(hour),
        status,
      };
    },
  );

  return { court, date, slots };
}
