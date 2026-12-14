import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AvailabilityPage from '../src/pages/AvailabilityPage';
import { getAvailability, getCourts } from '../src/api/courts';
import { createReservation } from '../src/api/reservations';
import type { AvailabilityResponse, Court, Slot } from '../src/api/types';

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

beforeEach(() => {
  vi.clearAllMocks();
  mockGetCourts.mockResolvedValue(courts);
  mockGetAvailability.mockResolvedValue(availabilityResponse());
});

describe('AvailabilityPage (US2)', () => {
  it('renderiza exactamente 15 bloques horarios', async () => {
    render(<AvailabilityPage />);

    expect(await screen.findAllByTestId('slot')).toHaveLength(15);
  });

  it('muestra las etiquetas Disponible y Reservado', async () => {
    render(<AvailabilityPage />);
    await screen.findAllByTestId('slot');

    expect(screen.getAllByText('Disponible')).toHaveLength(13);
    expect(screen.getAllByText('Reservado')).toHaveLength(1);
  });

  it('no permite reservar bloques pasados ni reservados', async () => {
    render(<AvailabilityPage />);
    const slots = await screen.findAllByTestId('slot');

    expect(slots[0]).toBeEnabled();
    expect(slots[1]).toBeDisabled();
    expect(slots[2]).toBeDisabled();
  });

  it('recarga la disponibilidad al cambiar de cancha', async () => {
    const user = userEvent.setup();
    render(<AvailabilityPage />);
    await screen.findAllByTestId('slot');

    await user.click(screen.getByRole('button', { name: 'Cancha El Poblado' }));

    await waitFor(() => expect(mockGetAvailability).toHaveBeenLastCalledWith(2, expect.any(String)));
  });

  it('muestra un error amigable si la disponibilidad no se puede cargar', async () => {
    mockGetAvailability.mockRejectedValue(new Error('falló'));
    render(<AvailabilityPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo cargar la disponibilidad.',
    );
  });
});
