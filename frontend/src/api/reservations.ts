import { apiFetch } from './client';
import type { MyReservationsResponse, Reservation } from './types';

export type CreateReservationInput = {
  courtId: number;
  date: string;
  startHour: number;
};

export function createReservation(input: CreateReservationInput): Promise<Reservation> {
  return apiFetch<{ reservation: Reservation }>('/api/reservations', {
    method: 'POST',
    body: JSON.stringify(input),
  }).then((response) => response.reservation);
}

export function getMyReservations(): Promise<MyReservationsResponse> {
  return apiFetch<MyReservationsResponse>('/api/reservations/mine');
}

export function cancelReservation(id: number): Promise<Reservation> {
  return apiFetch<{ reservation: Reservation }>(`/api/reservations/${id}/cancel`, {
    method: 'POST',
  }).then((response) => response.reservation);
}
