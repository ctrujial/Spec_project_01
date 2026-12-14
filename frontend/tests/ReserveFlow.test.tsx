import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AvailabilityPage from '../src/pages/AvailabilityPage';
import { getAvailability, getCourts } from '../src/api/courts';
import { createReservation } from '../src/api/reservations';
import { ApiError } from '../src/api/client';
import type { AvailabilityResponse, Court, Reservation, Slot } from '../src/api/types';

vi.mock('../src/api/courts', () => ({
  getCourts: vi.fn(),
  getAvailability: vi.fn(),
}));

vi.mock('../src/api/reservations', () => ({
  createReservation: vi.fn(),
  getMyReservations: vi.fn(),
  cancelReservation: vi.fn(),
}));

const mockGetCourts = vi.mocked(getCourts);
const mockGetAvailability = vi.mocked(getAvailability);
const mockCreateReservation = vi.mocked(createReservation);

const courts: Court[] = [
  { id: 1, name: 'Cancha Laureles' },
  { id: 2, name: 'Cancha El Poblado' },
  { id: 3, name: 'Cancha Belén' },
  { id: 4, name: 'Cancha Robledo' },
  { id: 5, name: 'Cancha Envigado' },
];

function buildSlots(): Slot[] {
  // Ventana operativa 07:00–22:00: hora 8 pasada, hora 9 reservada.
  return Array.from({ length: 15 }, (_, index) => {
    const hour = 7 + index;
    return {
      startHour: hour,
      startTime: `${String(hour).padStart(2, '0')}:00`,
      endTime: `${String(hour + 1).padStart(2, '0')}:00`,
      status: hour === 8 ? 'past' : hour === 9 ? 'reserved' : 'available',
    } as Slot;
  });
}

function availabilityResponse(): AvailabilityResponse {
  return { court: courts[0], date: '2026-12-10', slots: buildSlots() };
}

const createdReservation: Reservation = {
  id: 9,
  courtId: 1,
  courtName: 'Cancha Laureles',
  date: '2026-12-10',
  startHour: 10,
  startTime: '10:00',
  endTime: '11:00',
  state: 'future',
};

beforeEach(() => {
  vi.clearAllMocks();
  mockGetCourts.mockResolvedValue(courts);
  mockGetAvailability.mockResolvedValue(availabilityResponse());
});

describe('Flujo de reserva (US3)', () => {
  it('confirma una reserva y refresca la grilla', async () => {
    const user = userEvent.setup();
    mockCreateReservation.mockResolvedValue(createdReservation);
    render(<AvailabilityPage />);

    const slots = await screen.findAllByTestId('slot');
    await user.click(slots[3]);

    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Confirmar reserva' }));

    await waitFor(() =>
      expect(mockCreateReservation).toHaveBeenCalledWith({
        courtId: 1,
        date: expect.any(String),
        startHour: 10,
      }),
    );
    await waitFor(() => expect(mockGetAvailability).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('muestra el mensaje de conflicto cuando el bloque ya fue tomado (409)', async () => {
    const user = userEvent.setup();
    mockCreateReservation.mockRejectedValue(
      new ApiError(409, 'SLOT_TAKEN', 'La cancha ya fue reservada en este horario.'),
    );
    render(<AvailabilityPage />);

    const slots = await screen.findAllByTestId('slot');
    await user.click(slots[4]);
    await user.click(screen.getByRole('button', { name: 'Confirmar reserva' }));

    expect(await screen.findByText('La cancha ya fue reservada en este horario.')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('muestra el mensaje cuando ya existe una reserva futura activa (400)', async () => {
    const user = userEvent.setup();
    mockCreateReservation.mockRejectedValue(
      new ApiError(
        400,
        'ACTIVE_RESERVATION_EXISTS',
        'Debes cancelar o consumir tu reserva actual antes de reservar otro horario.',
      ),
    );
    render(<AvailabilityPage />);

    const slots = await screen.findAllByTestId('slot');
    await user.click(slots[5]);
    await user.click(screen.getByRole('button', { name: 'Confirmar reserva' }));

    expect(
      await screen.findByText(
        'Debes cancelar o consumir tu reserva actual antes de reservar otro horario.',
      ),
    ).toBeInTheDocument();
  });

  it('no abre el diálogo al hacer clic en un bloque no disponible', async () => {
    const user = userEvent.setup();
    render(<AvailabilityPage />);

    const slots = await screen.findAllByTestId('slot');
    await user.click(slots[1]);
    await user.click(slots[2]);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
