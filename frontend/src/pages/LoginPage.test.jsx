import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import LoginPage from './LoginPage.jsx';
import { useAuth } from '../AuthContext.jsx';

vi.mock('../AuthContext.jsx', () => ({ useAuth: vi.fn() }));

async function fillAndSubmit(user) {
  await user.type(screen.getByLabelText('Email'), 'a@b.com');
  await user.type(screen.getByLabelText('Password'), 'wrongpassword');
  await user.click(screen.getByRole('button', { name: /log in/i }));
}

function setup(error) {
  useAuth.mockReturnValue({ login: vi.fn().mockRejectedValue(error) });
  render(
    <MemoryRouter>
      <LoginPage />
    </MemoryRouter>
  );
}

describe('LoginPage', () => {
  it('shows the backend message when the login fails', async () => {
    setup(Object.assign(new Error('Incorrect email or password'), { status: 401 }));
    await fillAndSubmit(userEvent.setup());
    expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect email or password');
  });

  it('shows a friendly message when rate limited', async () => {
    setup(Object.assign(new Error('Rate limit exceeded'), { status: 429 }));
    await fillAndSubmit(userEvent.setup());
    expect(await screen.findByRole('alert')).toHaveTextContent(/too many attempts/i);
  });
});