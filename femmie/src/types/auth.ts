export interface AuthSession {
  userId: string;
  email?: string;
  accessToken: string;
  refreshToken: string;
}

export interface AuthState {
  session: AuthSession | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}
