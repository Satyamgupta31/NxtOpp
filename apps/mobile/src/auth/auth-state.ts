import { UserDto } from '@nxtopp/shared';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

export interface AuthState {
  status: AuthStatus;
  user: UserDto | null;
  error: string | null;
}

export type AuthAction =
  | { type: 'RESTORE_SUCCESS'; user: UserDto }
  | { type: 'RESTORE_FAILURE'; error?: string }
  | { type: 'AUTH_SUCCESS'; user: UserDto }
  | { type: 'LOGOUT' }
  | { type: 'CLEAR_ERROR' };

export const initialAuthState: AuthState = { status: 'loading', user: null, error: null };

export function authStateReducer(state: AuthState, action: AuthAction): AuthState {
  switch (action.type) {
    case 'RESTORE_SUCCESS':
    case 'AUTH_SUCCESS':
      return { status: 'authenticated', user: action.user, error: null };
    case 'RESTORE_FAILURE':
      return { status: 'unauthenticated', user: null, error: action.error || null };
    case 'LOGOUT':
      return { status: 'unauthenticated', user: null, error: null };
    case 'CLEAR_ERROR':
      return { ...state, error: null };
  }
}
