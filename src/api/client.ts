import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// In-memory token cache for synchronous and instant access in interceptors
let cachedToken: string | null = null;

// Secure token storage helpers
const SECURE_TOKEN_KEY = 'kharcha_access_token';

// Determine appropriate default base URL
const getBaseUrl = (): string => {
  if (process.env.EXPO_PUBLIC_API_BASE_URL) {
    return process.env.EXPO_PUBLIC_API_BASE_URL;
  }
  if (typeof process !== 'undefined' && process.env?.REACT_APP_API_BASE_URL) {
    return process.env.REACT_APP_API_BASE_URL;
  }
  return 'https://kharcha-backend-node.vercel.app/api/v1';
};

const api = axios.create({
  baseURL: getBaseUrl(),
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Initialize cached token on app start
export const initToken = async (): Promise<string | null> => {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        const webToken = window.localStorage.getItem(SECURE_TOKEN_KEY);
        if (webToken) {
          cachedToken = webToken;
          return webToken;
        }
      }
    } else {
      const secureToken = await SecureStore.getItemAsync(SECURE_TOKEN_KEY);
      if (secureToken) {
        cachedToken = secureToken;
        return secureToken;
      }
    }

    // Fallback to AsyncStorage for migration from previous app versions
    const legacyToken = await AsyncStorage.getItem('accessToken');
    if (legacyToken) {
      cachedToken = legacyToken;
      // Migrate to secure storage
      await setAccessToken(legacyToken);
      await AsyncStorage.removeItem('accessToken').catch(() => {});
      return legacyToken;
    }
  } catch (e) {
    console.warn('Error reading token from secure storage:', e);
  }
  return null;
};

// Set token in storage and cache
export const setAccessToken = async (token: string): Promise<void> => {
  cachedToken = token;
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(SECURE_TOKEN_KEY, token);
      }
    } else {
      await SecureStore.setItemAsync(SECURE_TOKEN_KEY, token);
    }
  } catch (e) {
    console.error('Error saving access token to secure store:', e);
    // Fallback to AsyncStorage if SecureStore fails
    try {
      await AsyncStorage.setItem('accessToken', token);
    } catch {}
  }
};

// Get current access token
export const getAccessToken = async (): Promise<string | null> => {
  if (cachedToken) return cachedToken;
  return await initToken();
};

// Clear token on logout
export const clearAccessToken = async (): Promise<void> => {
  cachedToken = null;
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(SECURE_TOKEN_KEY);
      }
    } else {
      await SecureStore.deleteItemAsync(SECURE_TOKEN_KEY);
    }
    await AsyncStorage.removeItem('accessToken');
  } catch (e) {
    console.error('Error removing access token from storage:', e);
  }
};

// Extend AxiosRequestConfig to track request start time for duration logging
declare module 'axios' {
  export interface InternalAxiosRequestConfig {
    metadata?: { startTime: number };
  }
}

const SENSITIVE_KEYS = new Set(['password', 'token', 'accessToken', 'refreshToken', 'otp', 'pin']);

const sanitizeData = (data: unknown): unknown => {
  if (!data || typeof data !== 'object') return data;
  if (Array.isArray(data)) return data.map(sanitizeData);
  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    sanitized[key] = SENSITIVE_KEYS.has(key) ? '[REDACTED]' : sanitizeData(value);
  }
  return sanitized;
};

const getFullUrl = (baseURL?: string, url?: string): string => {
  if (!url) return baseURL || '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const base = (baseURL || '').replace(/\/+$/, '');
  const path = url.replace(/^\/+/, '');
  return base ? `${base}/${path}` : path;
};

// Automatically attach Bearer token to every request and log request details
api.interceptors.request.use(
  async (config) => {
    config.metadata = { startTime: Date.now() };

    // Check cached token first, then fall back to SecureStore / AsyncStorage via getAccessToken()
    const token = cachedToken || (await getAccessToken());

    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }

    const method = (config.method || 'GET').toUpperCase();
    const fullUrl = getFullUrl(config.baseURL, config.url);

    console.log(`[API REQ] ${method} ${fullUrl}`, {
      token: token || null,
      ...(config.params ? { params: config.params } : {}),
      ...(config.data !== undefined ? { body: sanitizeData(config.data) } : {}),
      headers: {
        ...config.headers,
        ...(config.headers?.Authorization ? { Authorization: 'Bearer [REDACTED]' } : {}),
      },
    });

    return config;
  },
  (error) => {
    console.error('[API REQ ERR]', error?.message || error);
    return Promise.reject(error);
  }
);

// Response interceptor for logging responses, handling 401 unauthorized, and server errors
api.interceptors.response.use(
  (response) => {
    const duration = response.config.metadata?.startTime
      ? Date.now() - response.config.metadata.startTime
      : null;
    const method = (response.config.method || 'GET').toUpperCase();
    const fullUrl = getFullUrl(response.config.baseURL, response.config.url);

    console.log(
      `[API RES] ${response.status} ${method} ${fullUrl}${duration !== null ? ` (${duration}ms)` : ''}`,
      { data: response.data }
    );

    return response;
  },
  async (error) => {
    const config = error.config;
    const duration = config?.metadata?.startTime
      ? Date.now() - config.metadata.startTime
      : null;
    const method = (config?.method || 'GET').toUpperCase();
    const fullUrl = getFullUrl(config?.baseURL, config?.url);
    const status = error.response?.status ?? 'NETWORK_ERR';

    console.error(
      `[API ERR] ${status} ${method} ${fullUrl}${duration !== null ? ` (${duration}ms)` : ''}`,
      {
        message: error.message,
        ...(error.response?.data !== undefined ? { data: error.response.data } : {}),
      }
    );

    if (error.response?.status === 401) {
      console.warn('Unauthorized request - session expired or invalid token');
      // Could trigger logout or event listener here
    }
    return Promise.reject(error);
  }
);

export default api;
