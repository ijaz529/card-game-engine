import { AuthUser } from '@card-game/core';

// ─── DTOs ───

export interface SignUpDto {
  email: string;
  username: string;
  password: string;
}

export interface SignInDto {
  email: string;
  password: string;
}

// ─── Auth Response ───

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse {
  user: AuthUser;
  tokens: TokenPair;
}
