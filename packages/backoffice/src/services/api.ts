import axios, { AxiosInstance } from 'axios';

/**
 * Admin API client for the card game backoffice.
 *
 * Base URL is read from the VITE_API_BASE_URL environment variable
 * and defaults to '/api/admin' during local development.
 */

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api/admin';

const client: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

// ─── Auth interceptor ───

client.interceptors.request.use((config) => {
  const token = localStorage.getItem('admin_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

client.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('admin_token');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  },
);

// ─── Types ───

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface DashboardStats {
  cards: {
    total: number;
    byCategory: Record<string, number>;
    byMetadata: Record<string, Record<string, number>>;
  };
  users: {
    total: number;
    registered: number;
    guests: number;
    today: number;
  };
  matches: {
    total: number;
    byType: Record<string, number>;
    byStatus: Record<string, number>;
  };
}

export interface QueryParams {
  page?: number;
  pageSize?: number;
  search?: string;
  [key: string]: string | number | boolean | undefined;
}

// ─── Auth ───

export async function login(email: string, password: string) {
  const { data } = await client.post<{ token: string }>('/auth/login', {
    email,
    password,
  });
  return data;
}

// ─── Dashboard ───

export async function getStats() {
  const { data } = await client.get<DashboardStats>('/stats');
  return data;
}

// ─── Cards ───

export async function getCards(params: QueryParams = {}) {
  const { data } = await client.get<PaginatedResponse<any>>('/cards', {
    params,
  });
  return data;
}

export async function getCard(cardId: string) {
  const { data } = await client.get(`/cards/${cardId}`);
  return data;
}

export async function createCard(payload: Record<string, any>) {
  const { data } = await client.post('/cards', payload);
  return data;
}

export async function updateCard(cardId: string, payload: Record<string, any>) {
  const { data } = await client.put(`/cards/${cardId}`, payload);
  return data;
}

export async function deleteCard(cardId: string) {
  const { data } = await client.delete(`/cards/${cardId}`);
  return data;
}

// ─── Users ───

export async function getUsers(params: QueryParams = {}) {
  const { data } = await client.get<PaginatedResponse<any>>('/users', {
    params,
  });
  return data;
}

export async function getUser(userId: string) {
  const { data } = await client.get(`/users/${userId}`);
  return data;
}

export async function updateUser(userId: string, payload: Record<string, any>) {
  const { data } = await client.put(`/users/${userId}`, payload);
  return data;
}

export async function deleteUser(userId: string) {
  const { data } = await client.delete(`/users/${userId}`);
  return data;
}

// ─── Matches ───

export async function getMatches(params: QueryParams = {}) {
  const { data } = await client.get<PaginatedResponse<any>>('/matches', {
    params,
  });
  return data;
}

export async function getMatch(matchId: string) {
  const { data } = await client.get(`/matches/${matchId}`);
  return data;
}

export default client;
