import { auth } from './firebase';
import type { ApiErrorPayload } from '../types';

const BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export interface RequestOptions {
  method?: string;
  body?: unknown;
  formData?: FormData;
  publicCall?: boolean;
}

export class ApiError extends Error {
  status: number;
  code: string;
  details: unknown;

  constructor(status: number, code: string, message?: string, details: unknown = null) {
    super(message || 'Request failed');
    this.name = 'ApiError';
    this.status = status;
    this.code = code || 'INTERNAL_ERROR';
    this.details = details || null;
  }
}

async function authHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  const current = auth.currentUser;
  if (current) {
    const token = await current.getIdToken();
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function request<T = any>(path: string, { method = 'GET', body, formData, publicCall = false }: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = publicCall ? {} : await authHeaders();
  let payload: BodyInit | undefined;
  if (formData) {
    payload = formData;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, { method, headers, body: payload });
  } catch {
    throw new ApiError(0, 'NETWORK', 'Cannot reach the server');
  }
  const contentType = response.headers.get('content-type') || '';
  let data: any = null;
  if (contentType.includes('application/json')) {
    data = await response.json().catch(() => null);
  }
  if (!response.ok) {
    const error: ApiErrorPayload = data?.error || {};
    throw new ApiError(response.status, error.code || 'INTERNAL_ERROR', error.message, error.details);
  }
  return data as T;
}

export const api = {
  get<T = any>(path: string, options: RequestOptions = {}): Promise<T> {
    return request<T>(path, { method: 'GET', ...options });
  },
  post<T = any>(path: string, body?: unknown, options: RequestOptions = {}): Promise<T> {
    return request<T>(path, { method: 'POST', body: body ?? {}, ...options });
  },
  put<T = any>(path: string, body?: unknown, options: RequestOptions = {}): Promise<T> {
    return request<T>(path, { method: 'PUT', body, ...options });
  },
  patch<T = any>(path: string, body?: unknown, options: RequestOptions = {}): Promise<T> {
    return request<T>(path, { method: 'PATCH', body, ...options });
  },
  delete<T = any>(path: string, options: RequestOptions = {}): Promise<T> {
    return request<T>(path, { method: 'DELETE', ...options });
  },
  postForm<T = any>(path: string, formData: FormData, options: RequestOptions = {}): Promise<T> {
    return request<T>(path, { method: 'POST', formData, ...options });
  },
  putForm<T = any>(path: string, formData: FormData, options: RequestOptions = {}): Promise<T> {
    return request<T>(path, { method: 'PUT', formData, ...options });
  },
  async blob(path: string): Promise<Blob> {
    const headers = await authHeaders();
    let response: Response;
    try {
      response = await fetch(`${BASE_URL}${path}`, { headers });
    } catch {
      throw new ApiError(0, 'NETWORK', 'Cannot reach the server');
    }
    if (!response.ok) {
      let data: any = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }
      const error: ApiErrorPayload = data?.error || {};
      throw new ApiError(response.status, error.code || 'INTERNAL_ERROR', error.message);
    }
    return response.blob();
  }
};

export function errorMessageKey(error: any): string {
  if (!error) {
    return 'errors.generic';
  }
  if (error.code === 'VALIDATION_ERROR' && error.details && typeof error.details === 'object') {
    const firstField = Object.keys(error.details)[0];
    if (firstField && firstField !== 'form') {
      return `errors.fields.${firstField}`;
    }
  }
  return `errors.${error.code || 'generic'}`;
}
