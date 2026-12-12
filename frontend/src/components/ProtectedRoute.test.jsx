import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute.jsx';
import { useAuth } from '../AuthContext.jsx';

vi.mock('../AuthContext.jsx', () => ({ useAuth: vi.fn() }));

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<p>Home page</p>} />
        <Route path="/login" element={<p>Login page</p>} />
        <Route element={<ProtectedRoute role="restaurant_admin" />}>
          <Route path="/admin" element={<p>Admin page</p>} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}

describe('ProtectedRoute', () => {
  it('sends a logged-out visitor to the login page', () => {
    useAuth.mockReturnValue({ user: null, loading: false });
    renderAt('/admin');
    expect(screen.getByText('Login page')).toBeInTheDocument();
  });

  it('sends a customer away from the admin page', () => {
    useAuth.mockReturnValue({ user: { role: 'customer' }, loading: false });
    renderAt('/admin');
    expect(screen.getByText('Home page')).toBeInTheDocument();
  });

  it('lets a restaurant admin in', () => {
    useAuth.mockReturnValue({ user: { role: 'restaurant_admin' }, loading: false });
    renderAt('/admin');
    expect(screen.getByText('Admin page')).toBeInTheDocument();
  });

  it('waits while the session is being checked', () => {
    useAuth.mockReturnValue({ user: null, loading: true });
    renderAt('/admin');
    expect(screen.getByText(/loading/i)).toBeInTheDocument();
  });
});