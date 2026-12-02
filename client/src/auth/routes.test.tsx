import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthStatus } from './auth-context';
import { ProtectedRoute, PublicOnlyRoute } from './routes';

function renderAt(path: string, status: AuthStatus) {
  render(
    <AuthContext.Provider
      value={{ user: null, status, login: vi.fn(), signup: vi.fn(), logout: vi.fn() }}
    >
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<p>Login page</p>} />
          </Route>
          <Route element={<ProtectedRoute />}>
            <Route path="/chat" element={<p>Chat page</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('route guards', () => {
  it('sends anonymous users from /chat to /login', () => {
    renderAt('/chat', 'anonymous');
    expect(screen.getByText('Login page')).toBeInTheDocument();
  });

  it('sends signed-in users away from /login', () => {
    renderAt('/login', 'authenticated');
    expect(screen.getByText('Chat page')).toBeInTheDocument();
  });

  it('waits for the session check instead of redirecting', () => {
    renderAt('/chat', 'loading');
    expect(screen.queryByText('Login page')).not.toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
  });
});
