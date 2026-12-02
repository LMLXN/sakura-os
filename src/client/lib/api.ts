import type { UserProfile } from '../types';

let onAuthRequiredHandler: ((message?: string) => void) | null = null;

export function registerAuthRequiredHandler(handler: (message?: string) => void) {
  onAuthRequiredHandler = handler;
}

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export interface ApiFetchInit extends RequestInit {
  skipAuthHandler?: boolean;
}

/**
 * 统一 API 请求封装：
 * 1. 自动携带同域 HttpOnly 会话 Cookie
 * 2. 业务请求遇到 401 / AUTH_REQUIRED 时通知应用层切换回身份验证界面
 */
export async function apiFetch<T>(path: string, init: ApiFetchInit = {}): Promise<T> {
  const { skipAuthHandler = false, ...fetchInit } = init;
  const headers = new Headers(fetchInit.headers);
  if (fetchInit.body && !(fetchInit.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(path, {
    ...fetchInit,
    headers,
    credentials: 'same-origin'
  });

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new ApiError(`服务返回异常响应 (${res.status})`, res.status);
  }

  const data = (await res.json()) as Record<string, unknown>;

  if (res.status === 401 || data.code === 'AUTH_REQUIRED') {
    const message =
      typeof data.error === 'string' ? data.error : '请先输入邮箱或用户名验证身份';
    const code = typeof data.code === 'string' ? data.code : 'AUTH_REQUIRED';

    if (!skipAuthHandler && !path.startsWith('/api/auth/')) {
      onAuthRequiredHandler?.(message);
    }

    throw new ApiError(message, res.status || 401, code);
  }

  if (!res.ok) {
    throw new ApiError(
      typeof data.error === 'string' ? data.error : `请求失败 (${res.status})`,
      res.status,
      typeof data.code === 'string' ? data.code : undefined
    );
  }

  return data as T;
}

export async function loginWithIdentifier(
  identifier: string
): Promise<{ ok: boolean; user: UserProfile }> {
  return apiFetch<{ ok: boolean; user: UserProfile }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier }),
    skipAuthHandler: true
  });
}

export async function logoutSession(): Promise<void> {
  await apiFetch<{ ok: boolean }>('/api/auth/logout', {
    method: 'POST',
    skipAuthHandler: true
  });
}
