import { authStateReducer, initialAuthState } from './auth-state';

const user = { id: '1', name: 'Student', email: 'student@example.com', role: 'USER', status: 'ACTIVE' } as any;

describe('auth state transitions', () => {
  it('moves from startup loading to authenticated after restoration', () => {
    expect(authStateReducer(initialAuthState, { type: 'RESTORE_SUCCESS', user })).toEqual({ status: 'authenticated', user, error: null });
  });

  it('returns to authentication when restoration fails', () => {
    expect(authStateReducer(initialAuthState, { type: 'RESTORE_FAILURE', error: 'Session expired' })).toEqual({ status: 'unauthenticated', user: null, error: 'Session expired' });
  });

  it('clears the authenticated session on logout', () => {
    const authenticated = authStateReducer(initialAuthState, { type: 'AUTH_SUCCESS', user });
    expect(authStateReducer(authenticated, { type: 'LOGOUT' })).toEqual({ status: 'unauthenticated', user: null, error: null });
  });
});
