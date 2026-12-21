// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
  navigate: vi.fn(), goBack: vi.fn(), showError: vi.fn(), showSuccess: vi.fn(),
  signIn: vi.fn(async (_email: string, _password: string) => ({ user: { email: 'test@example.invalid' } })),
}));
vi.mock('../../navigation/navigation', () => ({ useNavigation: () => ({ navigate: mocks.navigate, goBack: mocks.goBack }) }));
vi.mock('../../store/authStore', () => ({ useAuthStore: (selector: (state: any) => unknown) => selector({ session: { user: { id: 'test-user' } } }) }));
vi.mock('../../hooks/useErrorHandler', () => ({ useErrorHandler: () => ({ showError: mocks.showError, showSuccess: mocks.showSuccess }) }));
vi.mock('../../lib/api/authApi', () => ({ authApi: { signIn: mocks.signIn } }));
import Auth from '../../components/Auth';
import Hybrid15, { Hybrid15CatalogCard } from './Hybrid15';

describe('Acesso ao Híbrido 15', () => {
  beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); });
  afterEach(cleanup);
  it('exibe o card real do catálogo e navega para a rota do programa', () => {
    render(<Hybrid15CatalogCard />);
    expect(screen.getByRole('heading', { name: 'Híbrido 15 — Calistenia + HIIT' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ver programa' }));
    expect(mocks.navigate).toHaveBeenCalledWith('hybrid15');
  });
  it('exibe a seleção de semanas e inicia o player do programa', () => {
    render(<Hybrid15 />);
    expect(screen.getByRole('heading', { name: 'Híbrido 15 — Calistenia + HIIT' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Semana 4/ }));
    expect(screen.getByText(/Manter 35\/25/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Iniciar · 15:00' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar · 15:00' }));
    expect(screen.getByRole('heading', { name: 'Marcha no lugar' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pausar' })).toBeTruthy();
  });
  it('login do deep link mantém o destino e não força o dashboard', async () => {
    render(<Auth stayOnRoute />);
    expect(screen.getByText('Entre ou continue como convidado para abrir o Híbrido 15.')).toBeTruthy();
    expect(screen.getByRole('button', { name: /continuar como convidado/i })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'test@example.invalid' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'test-password' } });
    fireEvent.click(screen.getByRole('button', { name: /^entrar$/i }));
    await waitFor(() => expect(mocks.signIn).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByRole('button', { name: /^entrar$/i })).toBeTruthy());
    expect(mocks.navigate).not.toHaveBeenCalled();
  });
  it('login normal continua enviando ao dashboard', async () => {
    render(<Auth />);
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'test@example.invalid' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'test-password' } });
    fireEvent.click(screen.getByRole('button', { name: /^entrar$/i }));
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith('dashboard'));
  });
});
