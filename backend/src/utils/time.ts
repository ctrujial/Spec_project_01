/**
 * Manejo de tiempo en la zona horaria del club (America/Bogota, UTC-5 fijo).
 * Las fechas de calendario se modelan como `YYYY-MM-DD` y las horas como
 * enteros de la ventana operativa 07:00–22:00 (inicios 7–21); las
 * comparaciones se hacen lexicográficamente sobre la hora de pared del
 * club, sin conversiones manuales de offset.
 */

/** Primer bloque reservable: 07:00. */
export const FIRST_OPERATING_HOUR = 7;
/** Último bloque reservable: 21:00–22:00. */
export const LAST_OPERATING_HOUR = 21;

export interface ClubNow {
  date: string;
  hour: number;
  minute: number;
}

export type SlotTimeState = 'past' | 'inProgress' | 'future';

export function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function getClubNow(now: Date = new Date()): ClubNow {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);

  const get = (type: string): string => parts.find((part) => part.type === type)?.value ?? '00';

  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    hour: Number(get('hour')),
    minute: Number(get('minute')),
  };
}

export function formatHour(hour: number): string {
  return `${pad2(hour)}:00`;
}

/** Hora de fin mostrada: el último bloque 21:00 termina a las 22:00 del mismo día. */
export function formatEndHour(hour: number): string {
  return `${pad2(hour + 1)}:00`;
}

function slotStartKey(date: string, hour: number): string {
  return `${date}T${pad2(hour)}:00`;
}

function slotEndKey(date: string, hour: number): string {
  return `${date}T${pad2(hour + 1)}:00`;
}

function nowKey(now: ClubNow): string {
  return `${now.date}T${pad2(now.hour)}:${pad2(now.minute)}`;
}

/** `past` | `inProgress` | `future` según el instante actual del club. */
export function getSlotTimeState(date: string, hour: number, now: ClubNow = getClubNow()): SlotTimeState {
  const current = nowKey(now);
  if (slotStartKey(date, hour) > current) return 'future';
  if (current < slotEndKey(date, hour)) return 'inProgress';
  return 'past';
}

/** Un bloque es reservable solo si su inicio aún no ocurrió. */
export function isSlotStarted(date: string, hour: number, now: ClubNow = getClubNow()): boolean {
  return slotStartKey(date, hour) <= nowKey(now);
}
