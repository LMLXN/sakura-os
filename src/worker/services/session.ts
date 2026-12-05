import {
  normalizeNicknameInput,
  normalizeUserNicknamesConfig,
  resolveDefaultNickname
} from '../../shared/userNickname';
import { type Env, type UserId, type UserNicknamesConfig } from '../types';

export const SESSION_COOKIE_NAME = 'sakura_session';
// RFC 6265bis / Chrome 上限为 400 天；每次访问 /api/bootstrap 或 /api/auth/me 时自动滑动续期以实现永久有效
export const SESSION_COOKIE_MAX_AGE_SECONDS = 400 * 24 * 60 * 60;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array | null {
  try {
    const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

export function isLocalhostRequest(urlStr: string): boolean {
  try {
    const { hostname } = new URL(urlStr);
    return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
  } catch {
    return false;
  }
}

export function isHttpsRequest(req: Request): boolean {
  try {
    if (new URL(req.url).protocol === 'https:') {
      return true;
    }
  } catch {
    // ignore URL parse error
  }
  const forwardedProto = req.headers.get('X-Forwarded-Proto');
  return forwardedProto?.split(',')[0]?.trim().toLowerCase() === 'https';
}

export function getCookie(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return part.slice(idx + 1).trim();
      }
    }
  }
  return null;
}

export function resolveUserByIdentifier(
  env: Env,
  rawIdentifier: string,
  nicknames?: UserNicknamesConfig
): UserId | null {
  const normalized = normalizeNicknameInput(rawIdentifier).toLowerCase();
  if (!normalized) return null;

  const candidatesA = [env.USER_A_EMAIL, resolveDefaultNickname('A', env.USER_A_NAME)]
    .map((v) => (v || '').trim().toLowerCase())
    .filter(Boolean);
  if (candidatesA.includes(normalized)) {
    return 'A';
  }

  const candidatesB = [env.USER_B_EMAIL, resolveDefaultNickname('B', env.USER_B_NAME)]
    .map((v) => (v || '').trim().toLowerCase())
    .filter(Boolean);
  if (candidatesB.includes(normalized)) {
    return 'B';
  }

  // Fallback to unambiguous custom nicknames so users can also log in with their own updated nickname.
  const sanitized = normalizeUserNicknamesConfig(nicknames);
  const customA = sanitized.A?.toLowerCase();
  const customB = sanitized.B?.toLowerCase();
  if (customA && customA === normalized && customA !== customB) {
    return 'A';
  }
  if (customB && customB === normalized && customA !== customB) {
    return 'B';
  }

  return null;
}

function getSigningSecret(env: Env): string {
  const explicit = env.SESSION_SECRET?.trim();
  if (explicit) return explicit;
  return `sakuraos-session-v1|${env.USER_A_EMAIL || ''}|${env.USER_B_EMAIL || ''}|${env.USER_A_NAME || ''}|${env.USER_B_NAME || ''}|${env.R2_ACCOUNT_ID || ''}`;
}

async function getHmacKey(env: Env): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    textEncoder.encode(getSigningSecret(env)),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

interface SessionPayload {
  uid: UserId;
  iat: number;
}

export async function createSessionToken(
  env: Env,
  userId: UserId
): Promise<{ token: string }> {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = { uid: userId, iat: nowSec };
  const payloadB64 = toBase64Url(textEncoder.encode(JSON.stringify(payload)));
  const key = await getHmacKey(env);
  const sigBuf = await crypto.subtle.sign('HMAC', key, textEncoder.encode(payloadB64));
  const sigB64 = toBase64Url(new Uint8Array(sigBuf));
  return { token: `${payloadB64}.${sigB64}` };
}

export async function verifySessionToken(
  env: Env,
  token: string
): Promise<{ userId: UserId } | null> {
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0 || dotIdx === token.length - 1) return null;

  const payloadB64 = token.slice(0, dotIdx);
  const sigB64 = token.slice(dotIdx + 1);
  if (sigB64.includes('.')) return null;

  const sigBytes = fromBase64Url(sigB64);
  if (!sigBytes) return null;

  try {
    const key = await getHmacKey(env);
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes,
      textEncoder.encode(payloadB64)
    );
    if (!valid) return null;

    const payloadBytes = fromBase64Url(payloadB64);
    if (!payloadBytes) return null;
    const parsed = JSON.parse(textDecoder.decode(payloadBytes)) as Partial<SessionPayload>;

    if (parsed.uid !== 'A' && parsed.uid !== 'B') return null;

    return { userId: parsed.uid };
  } catch {
    return null;
  }
}

export function buildSessionCookieHeader(token: string, isSecure: boolean): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_COOKIE_MAX_AGE_SECONDS}`
  ];
  if (isSecure) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function buildClearSessionCookieHeader(isSecure: boolean): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0'
  ];
  if (isSecure) {
    parts.push('Secure');
  }
  return parts.join('; ');
}
