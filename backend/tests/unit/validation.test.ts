import { describe, expect, it } from 'vitest';
import { HttpError } from '../../src/utils/errors';
import { assertValidDate, assertValidHour } from '../../src/utils/validation';

describe('assertValidHour (ventana 07:00–22:00, FR-020)', () => {
  it.each([7, 12, 21])('acepta la hora %s', (hour) => {
    expect(assertValidHour(hour)).toBe(hour);
  });

  it.each([6, 22, 0, 23, 24])('rechaza la hora %s fuera de ventana con 400', (hour) => {
    expect(() => assertValidHour(hour)).toThrowError(
      expect.objectContaining({ status: 400, code: 'INVALID_HOUR' }),
    );
  });

  it('rechaza horas no enteras o no numéricas', () => {
    for (const value of [10.5, 'abc', '', null, undefined]) {
      expect(() => assertValidHour(value)).toThrowError(HttpError);
    }
  });

  it('acepta horas numéricas enviadas como string', () => {
    expect(assertValidHour('14')).toBe(14);
  });
});

describe('assertValidDate', () => {
  it('acepta fechas YYYY-MM-DD reales y rechaza las inexistentes', () => {
    expect(assertValidDate('2026-02-28')).toBe('2026-02-28');
    expect(() => assertValidDate('2026-02-31')).toThrowError(HttpError);
    expect(() => assertValidDate('10/12/2026')).toThrowError(HttpError);
  });
});
