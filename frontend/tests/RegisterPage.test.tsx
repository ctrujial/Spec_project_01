import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import RegisterPage from '../src/pages/RegisterPage';
import { register } from '../src/api/auth';
import { ApiError } from '../src/api/client';
import type { User } from '../src/api/types';

vi.mock('../src/api/auth', () => ({
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  getMe: vi.fn(),
}));

const mockRegister = vi.mocked(register);

function renderPage(user: User | null = null) {
  const onLogin = vi.fn();
  render(
    <MemoryRouter initialEntries={['/register']}>
      <Routes>
        <Route path="/register" element={<RegisterPage user={user} onLogin={onLogin} />} />
        <Route path="/availability" element={<div>Disponibilidad</div>} />
        <Route path="/login" element={<div>Iniciar sesión</div>} />
      </Routes>
    </MemoryRouter>,
  );
  return { onLogin };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('RegisterPage (US1)', () => {
  it('valida el formato del correo', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByLabelText('Correo electrónico'), 'no-es-correo');
    await user.type(screen.getByLabelText('Contraseña'), 'secreto123');
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }));

    expect(screen.getByText('Ingresa un correo válido.')).toBeInTheDocument();
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it('exige una contraseña de al menos 8 caracteres', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByLabelText('Correo electrónico'), 'ana@example.com');
    await user.type(screen.getByLabelText('Contraseña'), 'corta');
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }));

    expect(screen.getByText('La contraseña debe tener al menos 8 caracteres.')).toBeInTheDocument();
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it('muestra el error cuando el correo ya está registrado', async () => {
    const user = userEvent.setup();
    mockRegister.mockRejectedValue(new ApiError(409, 'EMAIL_TAKEN', 'Ese correo ya está registrado.'));
    renderPage();

    await user.type(screen.getByLabelText('Correo electrónico'), 'ana@example.com');
    await user.type(screen.getByLabelText('Contraseña'), 'secreto123');
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }));

    expect(await screen.findByText('Ese correo ya está registrado.')).toBeInTheDocument();
  });

  it('llama a onLogin tras un registro correcto', async () => {
    const user = userEvent.setup();
    const newUser = { id: 2, email: 'nueva@example.com' };
    mockRegister.mockResolvedValue({ user: newUser });
    const { onLogin } = renderPage();

    await user.type(screen.getByLabelText('Correo electrónico'), 'nueva@example.com');
    await user.type(screen.getByLabelText('Contraseña'), 'secreto123');
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }));

    await waitFor(() => expect(onLogin).toHaveBeenCalledWith(newUser));
  });

  it('redirige a la disponibilidad si ya hay sesión', () => {
    renderPage({ id: 1, email: 'ana@example.com' });

    expect(screen.getByText('Disponibilidad')).toBeInTheDocument();
  });
});
