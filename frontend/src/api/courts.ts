import { apiFetch } from './client';
import type { AvailabilityResponse, Court } from './types';

export function getCourts(): Promise<Court[]> {
  return apiFetch<{ courts: Court[] }>('/api/courts').then((response) => response.courts);
}

export function getAvailability(courtId: number, date: string): Promise<AvailabilityResponse> {
  return apiFetch<AvailabilityResponse>(
    `/api/availability?courtId=${courtId}&date=${encodeURIComponent(date)}`,
  );
}
