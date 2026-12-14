export type User = { id: number; email: string };

export type Court = { id: number; name: string };

export type SlotStatus = 'available' | 'reserved' | 'past';

export type ReservationState = 'future' | 'inProgress' | 'past' | 'cancelled';

export type Slot = {
  startHour: number; // 7–21 (ventana operativa 07:00–22:00)
  startTime: string;
  endTime: string;
  status: SlotStatus;
};

export type Reservation = {
  id: number;
  courtId: number;
  courtName: string;
  date: string;
  startHour: number;
  startTime: string;
  endTime: string;
  state: ReservationState;
};

export type AvailabilityResponse = {
  court: Court;
  date: string;
  slots: Slot[];
};

export type MyReservationsResponse = {
  upcoming: Reservation[];
  history: Reservation[];
};

export type AuthResponse = { user: User };

export type ApiErrorBody = { error: { code: string; message: string } };
