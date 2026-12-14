import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import LoginPage from '../src/pages/LoginPage';
import { login } from '../src/api/auth';
import { ApiError } from '../src/api/client';
import type { User } from '../src/api/types';

vi.mock('../src/api/auth', () => ({
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  getMe: vi.fn(),
}));

const mockLogin = vi.mocked(login);

function renderPage(user: User | null = null) {
  const onLogin = vi.fn();
  render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<LoginPage user={user} onLogin={onLogin} />} />
        <Route path="/availability" element={<div>Disponibilidad</div>} />
        <Route path="/register" element={<div>Registro</div>} />
      </Routes>
    </MemoryRouter>,
  );
  return { onLogin };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('LoginPage (US1)', () => {
  it('valida el formato del correo antes de llamar a la API', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByLabelText('Correo electrónico'), 'no-es-correo');
    await user.type(screen.getByLabelText('Contraseña'), 'secreto123');
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    expect(screen.getByText('Ingresa un correo válido.')).toBeInTheDocument();
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('valida que la contraseña esté presente', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByLabelText('Correo electrónico'), 'ana@example.com');
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    expect(screen.getByText('Ingresa tu contraseña.')).toBeInTheDocument();
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('muestra el mensaje genérico ante credenciales incorrectas', async () => {
    const user = userEvent.setup();
    mockLogin.mockRejectedValue(
      new ApiError(401, 'INVALID_CREDENTIALS', 'Correo o contraseña incorrectos.'),
    );
    renderPage();

    await user.type(screen.getByLabelText('Correo electrónico'), 'ana@example.com');
    await user.type(screen.getByLabelText('Contraseña'), 'incorrecta');
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    expect(await screen.findByText('Correo o contraseña incorrectos.')).toBeInTheDocument();
  });

  it('llama a onLogin cuando el inicio de sesión es correcto', async () => {
    const user = userEvent.setup();
    const loggedUser = { id: 1, email: 'ana@example.com' };
    mockLogin.mockResolvedValue({ user: loggedUser });
    const { onLogin } = renderPage();

    await user.type(screen.getByLabelText('Correo electrónico'), 'ana@example.com');
    await user.type(screen.getByLabelText('Contraseña'), 'secreto123');
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    await waitFor(() => expect(onLogin).toHaveBeenCalledWith(loggedUser));
  });

  it('redirige a la disponibilidad si ya hay sesión', () => {
    renderPage({ id: 1, email: 'ana@example.com' });

    expect(screen.getByText('Disponibilidad')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Iniciar sesión' })).not.toBeInTheDocument();
  });
});
