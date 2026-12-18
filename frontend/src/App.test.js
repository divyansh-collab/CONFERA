import { render, screen } from '@testing-library/react';
import App from './App';

jest.mock('./contexts/AuthContext', () => {
  const React = require('react');
  const AuthContext = React.createContext({});
  return {
    AuthContext,
    AuthProvider: ({ children }) => (
      <AuthContext.Provider
        value={{
          userData: null,
          authLoading: false,
          handleLogout: jest.fn(),
          handleLogin: jest.fn(),
          handleRegister: jest.fn(),
          getHistoryOfUser: jest.fn().mockResolvedValue([]),
          addToUserHistory: jest.fn(),
          createMeetingRoom: jest.fn(),
          getMeetingRoomInfo: jest.fn()
        }}
      >
        {children}
      </AuthContext.Provider>
    )
  };
});

test('renders CONFERA landing page with tagline and guest join CTA', () => {
  window.history.pushState({}, '', '/');
  render(<App />);
  expect(screen.getByRole('heading', { name: /CONFERA/i })).toBeInTheDocument();
  expect(screen.getAllByText(/Conferencing made effortless\./i).length).toBeGreaterThan(0);
  expect(screen.getByRole('button', { name: /Join as Guest/i })).toBeInTheDocument();
});

test('redirects unauthenticated users from protected /home route to Sign In', () => {
  window.history.pushState({}, '', '/home');
  render(<App />);
  expect(screen.getByRole('heading', { name: /Sign In/i })).toBeInTheDocument();
});

test('redirects unauthenticated users from protected /history route to Sign In', () => {
  window.history.pushState({}, '', '/history');
  render(<App />);
  expect(screen.getByRole('heading', { name: /Sign In/i })).toBeInTheDocument();
});
