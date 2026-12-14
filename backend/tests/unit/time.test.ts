import { describe, expect, it } from 'vitest';
import {
  FIRST_OPERATING_HOUR,
  LAST_OPERATING_HOUR,
  formatEndHour,
  formatHour,
  getClubNow,
  getSlotTimeState,
  type ClubNow,
} from '../../src/utils/time';

describe('time (ventana operativa 07:00–22:00)', () => {
  it('expone la ventana 7–21', () => {
    expect(FIRST_OPERATING_HOUR).toBe(7);
    expect(LAST_OPERATING_HOUR).toBe(21);
  });

  it('formatea inicio y fin dentro del mismo día', () => {
    expect(formatHour(7)).toBe('07:00');
    expect(formatEndHour(7)).toBe('08:00');
    expect(formatHour(21)).toBe('21:00');
    expect(formatEndHour(21)).toBe('22:00');
  });

  it('clasifica past / inProgress / future según el reloj del club', () => {
    const now: ClubNow = { date: '2026-12-10', hour: 10, minute: 30 };

    expect(getSlotTimeState('2026-12-10', 9, now)).toBe('past');
    expect(getSlotTimeState('2026-12-10', 10, now)).toBe('inProgress');
    expect(getSlotTimeState('2026-12-10', 11, now)).toBe('future');
    expect(getSlotTimeState('2026-12-10', 21, now)).toBe('future');
    expect(getSlotTimeState('2026-12-11', 7, now)).toBe('future');
    expect(getSlotTimeState('2026-12-09', 21, now)).toBe('past');
  });

  it('convierte un instante UTC a la hora de pared de America/Bogota', () => {
    // 2026-01-15T04:30:00Z = 2026-01-14 23:30 en Bogota (UTC-5).
    expect(getClubNow(new Date('2026-01-15T04:30:00.000Z'))).toEqual({
      date: '2026-01-14',
      hour: 23,
      minute: 30,
    });
  });
});
