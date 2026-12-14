import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MyReservationsPage from '../src/pages/MyReservationsPage';
import { cancelReservation, getMyReservations } from '../src/api/reservations';
import type { Reservation } from '../src/api/types';

vi.mock('../src/api/reservations', () => ({
  createReservation: vi.fn(),
  getMyReservations: vi.fn(),
  cancelReservation: vi.fn(),
}));

const mockGetMyReservations = vi.mocked(getMyReservations);
const mockCancelReservation = vi.mocked(cancelReservation);

const upcoming: Reservation[] = [
  {
    id: 7,
    courtId: 1,
    courtName: 'Cancha Laureles',
    date: '2026-12-10',
    startHour: 14,
    startTime: '14:00',
    endTime: '15:00',
    state: 'future',
  },
];

const history: Reservation[] = [
  {
    id: 4,
    courtId: 3,
    courtName: 'Cancha Belén',
    date: '2026-12-01',
    startHour: 9,
    startTime: '09:00',
    endTime: '10:00',
    state: 'past',
  },
  {
    id: 3,
    courtId: 5,
    courtName: 'Cancha Envigado',
    date: '2026-12-02',
    startHour: 18,
    startTime: '18:00',
    endTime: '19:00',
    state: 'cancelled',
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  mockGetMyReservations.mockResolvedValue({ upcoming, history });
});

describe('MyReservationsPage (US4)', () => {
  it('lista las reservas futuras con cancha, fecha y hora', async () => {
    render(<MyReservationsPage />);

    expect(await screen.findByText('Cancha Laureles')).toBeInTheDocument();
    expect(screen.getByText(/10 de diciembre de 2026/)).toBeInTheDocument();
    expect(screen.getByText(/14:00 – 15:00/)).toBeInTheDocument();
  });

  it('muestra el historial con la reserva cancelada marcada', async () => {
    render(<MyReservationsPage />);

    await screen.findByText('Cancha Belén');
    expect(screen.getByText('Cancelada')).toBeInTheDocument();
    expect(screen.getByText('Pasada')).toBeInTheDocument();
  });

  it('pide confirmación antes de cancelar y refresca el panel', async () => {
    const user = userEvent.setup();
    mockCancelReservation.mockResolvedValue({ ...upcoming[0], state: 'cancelled' });
    render(<MyReservationsPage />);

    await screen.findByText('Cancha Laureles');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Sí, cancelar reserva' }));

    await waitFor(() => expect(mockCancelReservation).toHaveBeenCalledWith(7));
    await waitFor(() => expect(mockGetMyReservations).toHaveBeenCalledTimes(2));
  });

  it('mantiene la reserva si no se confirma la cancelación', async () => {
    const user = userEvent.setup();
    render(<MyReservationsPage />);

    await screen.findByText('Cancha Laureles');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    await user.click(screen.getByRole('button', { name: 'Mantener reserva' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(mockCancelReservation).not.toHaveBeenCalled();
  });

  it('muestra un error amigable si el panel no se puede cargar', async () => {
    mockGetMyReservations.mockRejectedValue(new Error('falló'));
    render(<MyReservationsPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar tus reservas.');
  });
});
