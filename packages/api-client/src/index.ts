export interface ApiErrorDetail {
  field?: string;
  message: string;
  code?: string;
}

export interface ApiClientErrorShape {
  status: number;
  code: string;
  message: string;
  details: ApiErrorDetail[];
  requestId?: string;
}

export class ApiClientError extends Error implements ApiClientErrorShape {
  public readonly status: number;
  public readonly code: string;
  public readonly details: ApiErrorDetail[];
  public readonly requestId?: string;

  constructor(params: ApiClientErrorShape) {
    super(params.message);
    this.name = 'ApiClientError';
    this.status = params.status;
    this.code = params.code;
    this.details = params.details;
    this.requestId = params.requestId;
  }
}

export interface ApiClientConfig {
  baseUrl: string;
  getAccessToken?: () => string | null;
  getCsrfToken?: () => string | null;
  getActiveOrganizationId?: () => string | null;
  onUnauthorized?: () => void;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiResultWithMeta<T> {
  data: T;
  meta: {
    requestId?: string;
    pagination?: PaginationMeta;
  };
}

export function createApiClient(config: ApiClientConfig) {
  const normalizedBase = config.baseUrl.replace(/\/+$/, '');

  async function requestRaw<T>(path: string, options: RequestOptions = {}): Promise<ApiResultWithMeta<T>> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...options.headers,
    };

    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    const token = config.getAccessToken?.();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const orgId = config.getActiveOrganizationId?.();
    if (orgId) {
      headers['x-organization-id'] = orgId;
    }

    const method = options.method ?? 'GET';
    if (method !== 'GET') {
      const csrf = config.getCsrfToken?.();
      if (csrf) {
        headers['x-csrf-token'] = csrf;
      }
    }

    const response = await fetch(`${normalizedBase}${path}`, {
      method,
      headers,
      credentials: 'include',
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });

    const json = (await response.json().catch(() => null)) as
      | {
          success?: boolean;
          data?: T;
          error?: { code?: string; message?: string; details?: ApiErrorDetail[] };
          meta?: { requestId?: string; pagination?: PaginationMeta };
        }
      | null;

    if (!response.ok || !json || json.success === false) {
      if (response.status === 401) {
        config.onUnauthorized?.();
      }
      throw new ApiClientError({
        status: response.status,
        code: json?.error?.code ?? 'INTERNAL_ERROR',
        message: json?.error?.message ?? `Request failed with status ${response.status}`,
        details: json?.error?.details ?? [],
        requestId: json?.meta?.requestId,
      });
    }

    return {
      data: json.data as T,
      meta: json.meta ?? {},
    };
  }

  async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const res = await requestRaw<T>(path, options);
    return res.data;
  }

  return {
    get: <T>(path: string, signal?: AbortSignal) => request<T>(path, { method: 'GET', signal }),
    getWithMeta: <T>(path: string, signal?: AbortSignal) =>
      requestRaw<T>(path, { method: 'GET', signal }),
    post: <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body }),
    patch: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PATCH', body }),
    delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
  };
}

export type CyberShieldApiClient = ReturnType<typeof createApiClient>;

