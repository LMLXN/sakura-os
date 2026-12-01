import type { UserId } from '../types';

const DEV_USER_KEY = 'sakuraos_dev_user';

let onAuthExpiredHandler: ((message: string) => void) | null = null;
let reloadScheduled = false;

export function registerAuthExpiredHandler(handler: (message: string) => void) {
  onAuthExpiredHandler = handler;
}

export function getStoredDevUser(): UserId | null {
  try {
    const val = localStorage.getItem(DEV_USER_KEY);
    return val === 'A' || val === 'B' ? val : null;
  } catch {
    return null;
  }
}

export function setStoredDevUser(user: UserId) {
  try {
    localStorage.setItem(DEV_USER_KEY, user);
  } catch {
    // ignore storage errors
  }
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

function triggerSessionReload() {
  if (reloadScheduled) return;
  reloadScheduled = true;
  onAuthExpiredHandler?.('登录态已过期，正在重新验证…');
  setTimeout(() => {
    window.location.reload();
  }, 1200);
}

/**
 * 统一 API 请求封装：
 * 1. 自动拦截 401 / Access 登录页 HTML 重定向 / opaqueredirect，防止 PWA 30天过期后卡死
 * 2. 本地开发时自动携带 X-Dev-User 切换双人身份
 */
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const devUser = getStoredDevUser();
  if (devUser) {
    headers.set('X-Dev-User', devUser);
  }

  const res = await fetch(path, {
    ...init,
    headers,
    credentials: 'same-origin',
    redirect: 'manual'
  });

  // Cloudflare Access 30 天免登过期时会返回 302 -> opaqueredirect 或登录页 HTML
  if (res.type === 'opaqueredirect' || (res.status >= 300 && res.status < 400)) {
    triggerSessionReload();
    throw new ApiError('登录态已过期，正在重新验证', 401, 'ACCESS_REDIRECT');
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (res.status === 401 || res.status === 403 || contentType.includes('text/html')) {
      triggerSessionReload();
      throw new ApiError('登录态已过期，正在重新验证', res.status || 401, 'ACCESS_HTML_RESPONSE');
    }
    throw new ApiError(`服务返回异常响应 (${res.status})`, res.status);
  }

  const data = (await res.json()) as Record<string, unknown>;

  if (res.status === 401 || (res.status === 403 && data.code === 'ACCESS_UNAUTHORIZED')) {
    triggerSessionReload();
    throw new ApiError(
      typeof data.error === 'string' ? data.error : '登录态已过期，正在重新验证',
      res.status,
      typeof data.code === 'string' ? data.code : undefined
    );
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
