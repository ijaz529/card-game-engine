import axios, { AxiosInstance, InternalAxiosRequestConfig } from 'axios';

let apiInstance: AxiosInstance | null = null;
let getToken: (() => Promise<string | null>) | null = null;
let refreshTokenFn: (() => Promise<string | null>) | null = null;
let onAuthFailure: (() => void) | null = null;
let isRefreshing = false;
let failedQueue: { resolve: Function; reject: Function }[] = [];

function processQueue(error: any, token: string | null = null) {
  for (const { resolve, reject } of failedQueue) {
    error ? reject(error) : resolve(token);
  }
  failedQueue = [];
}

/**
 * Initialize the API client.
 */
export function initApi(options: {
  baseUrl: string;
  getToken: () => Promise<string | null>;
  refreshToken: () => Promise<string | null>;
  onAuthFailure: () => void;
}): AxiosInstance {
  getToken = options.getToken;
  refreshTokenFn = options.refreshToken;
  onAuthFailure = options.onAuthFailure;

  apiInstance = axios.create({
    baseURL: options.baseUrl,
    timeout: 15000,
    headers: { 'Content-Type': 'application/json' },
  });

  // Request interceptor — attach token
  apiInstance.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
    const token = await getToken!();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });

  // Response interceptor — handle 401 with token refresh
  apiInstance.interceptors.response.use(
    (response) => response,
    async (error) => {
      const originalRequest = error.config;

      if (error.response?.status === 401 && !originalRequest._retry) {
        if (isRefreshing) {
          return new Promise((resolve, reject) => {
            failedQueue.push({ resolve, reject });
          }).then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return apiInstance!.request(originalRequest);
          });
        }

        originalRequest._retry = true;
        isRefreshing = true;

        try {
          const newToken = await refreshTokenFn!();
          if (newToken) {
            processQueue(null, newToken);
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
            return apiInstance!.request(originalRequest);
          }
          processQueue(new Error('Refresh failed'));
          onAuthFailure!();
        } catch (refreshError) {
          processQueue(refreshError);
          onAuthFailure!();
        } finally {
          isRefreshing = false;
        }
      }

      return Promise.reject(error);
    },
  );

  return apiInstance;
}

/**
 * Get the API client instance.
 */
export function getApi(): AxiosInstance {
  if (!apiInstance) throw new Error('API not initialized. Call initApi() first.');
  return apiInstance;
}
