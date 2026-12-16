import axios, { AxiosError, type AxiosRequestConfig } from 'axios';
import type { Me } from '../types';

export const API_URL: string = import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api/v1';
export const API_ORIGIN = new URL(API_URL, window.location.origin).origin;
export const assetUrl = (url?: string | null) => (url?.startsWith('/uploads') ? API_ORIGIN + url : url ?? undefined);

// The access token lives only in memory; the refresh token is an HttpOnly cookie.
let accessToken = '';
let onSessionLost = () => {};
export const getToken = () => accessToken;
export const setToken = (t: string) => { accessToken = t; };
export const setSessionLostHandler = (fn: () => void) => { onSessionLost = fn; };

export const api = axios.create({ baseURL: API_URL, withCredentials: true, headers: { 'X-Requested-With': 'thinknest' }, timeout: 20000 });
api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

let refreshing: Promise<Me> | null = null;
/** Single-flight so parallel requests share one token rotation. */
export function refreshSession(): Promise<Me> {
  refreshing ??= api.post('/auth/refresh', undefined, { headers: { Authorization: '' } })
    .then((res) => { accessToken = res.data.data.accessToken; return res.data.data.user as Me; })
    .finally(() => { refreshing = null; });
  return refreshing;
}

api.interceptors.response.use(undefined, async (error: AxiosError) => {
  const config = error.config as (AxiosRequestConfig & { retried?: boolean }) | undefined;
  const isAuthCall = /\/auth\/(login|register|refresh|logout)/.test(config?.url ?? '');
  if (error.response?.status === 401 && config && !config.retried && !isAuthCall && accessToken) {
    config.retried = true;
    try { await refreshSession(); }
    catch (refreshError) {
      if ((refreshError as AxiosError).response?.status === 401) { accessToken = ''; onSessionLost(); }
      throw error;
    }
    return api(config);
  }
  throw error;
});

export const get = async <T>(url: string, params?: object) => (await api.get(url, { params })).data.data as T;
type Envelope<T> = { message: string; data: T };
export const send = async <T = null>(method: 'post' | 'patch' | 'delete', url: string, body?: unknown) =>
  ((await api.request({ method, url, data: body })).data || { message: 'Done', data: null }) as Envelope<T>;

export function errorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    if (!error.response) return 'Cannot reach the ThinkNest server. Check your connection and try again.';
    const data = error.response.data as { message?: string; errors?: { message: string }[] };
    return data?.errors?.[0]?.message ?? data?.message ?? 'Request failed';
  }
  return 'Something went wrong';
}
export const fieldErrors = (error: unknown): { field: string; message: string }[] =>
  (axios.isAxiosError(error) ? (error.response?.data as { errors?: { field: string; message: string }[] })?.errors : undefined) ?? [];
export const isNotFound = (e: unknown) => axios.isAxiosError(e) && e.response?.status === 404;

export async function download(url: string, fallbackName: string) {
  const res = await api.get(url, { responseType: 'blob' });
  const name = /filename="?([^";]+)"?/.exec(res.headers['content-disposition'] ?? '')?.[1] ?? fallbackName;
  const link = document.createElement('a');
  link.href = URL.createObjectURL(res.data);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
