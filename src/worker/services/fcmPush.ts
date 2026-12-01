import type { Env, UserId } from '../types';

interface ServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
  token_uri?: string;
}

interface CachedAccessToken {
  token: string;
  expiresAt: number;
  clientEmail: string;
}

let cachedToken: CachedAccessToken | null = null;

function parseServiceAccount(raw?: string): ServiceAccount | null {
  if (!raw?.trim()) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ServiceAccount>;
    if (!parsed.project_id || !parsed.client_email || !parsed.private_key) {
      return null;
    }
    return {
      project_id: parsed.project_id,
      client_email: parsed.client_email,
      private_key: parsed.private_key,
      token_uri: parsed.token_uri || 'https://oauth2.googleapis.com/token'
    };
  } catch {
    return null;
  }
}

export function isFcmConfigured(env: Env): boolean {
  return parseServiceAccount(env.FCM_SERVICE_ACCOUNT_JSON) !== null;
}

function base64UrlEncode(input: Uint8Array | string): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const normalized = pem
    .replace(/\\n/g, '\n')
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '');
  const binary = atob(normalized);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

async function getGoogleAccessToken(sa: ServiceAccount): Promise<string> {
  const nowSec = Math.floor(Date.now() / 1000);
  if (cachedToken && cachedToken.clientEmail === sa.client_email && cachedToken.expiresAt > nowSec + 120) {
    return cachedToken.token;
  }

  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: sa.token_uri || 'https://oauth2.googleapis.com/token',
      iat: nowSec,
      exp: nowSec + 3600
    })
  );
  const unsignedJwt = `${header}.${payload}`;

  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(sa.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(unsignedJwt)
  );
  const assertion = `${unsignedJwt}.${base64UrlEncode(new Uint8Array(signature))}`;

  const tokenRes = await fetch(sa.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion
    }).toString()
  });

  if (!tokenRes.ok) {
    throw new Error(`oauth_${tokenRes.status}`);
  }

  const tokenJson = (await tokenRes.json()) as { access_token?: string; expires_in?: number };
  if (!tokenJson.access_token) {
    throw new Error('oauth_missing_token');
  }

  cachedToken = {
    token: tokenJson.access_token,
    expiresAt: nowSec + (tokenJson.expires_in ?? 3500),
    clientEmail: sa.client_email
  };

  return tokenJson.access_token;
}

export async function upsertDeviceToken(
  db: D1Database,
  params: { userId: UserId; token: string; platform?: string; deviceName?: string }
): Promise<void> {
  const now = Date.now();
  const id = crypto.randomUUID();
  await db
    .prepare(
      `INSERT INTO device_tokens (id, user_id, token, platform, device_name, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(token) DO UPDATE SET
         user_id = excluded.user_id,
         platform = excluded.platform,
         device_name = excluded.device_name,
         updated_at = excluded.updated_at`
    )
    .bind(
      id,
      params.userId,
      params.token.trim(),
      params.platform || 'android',
      (params.deviceName || '').slice(0, 80),
      now
    )
    .run();
}

export async function countUserDeviceTokens(db: D1Database, userId: UserId): Promise<number> {
  try {
    const row = await db
      .prepare('SELECT COUNT(*) AS cnt FROM device_tokens WHERE user_id = ?')
      .bind(userId)
      .first<{ cnt: number }>();
    return Number(row?.cnt ?? 0);
  } catch {
    return 0;
  }
}

export interface FcmSendOutcome {
  sent: boolean;
  skippedReason?: string;
}

/**
 * 向目标用户在 D1 中登记的所有原生 App 设备发送高优先级 FCM data 消息
 * - data-only + priority=HIGH：即使 App 完全被划掉，也能唤醒 SakuraFirebaseMessagingService 弹原生通知并做去重
 */
export async function sendFcmToUser(
  env: Env,
  params: {
    targetId: UserId;
    msgId: string;
    title: string;
    body: string;
    eventType: string;
    clickUrl: string;
  }
): Promise<FcmSendOutcome> {
  const sa = parseServiceAccount(env.FCM_SERVICE_ACCOUNT_JSON);
  if (!sa) {
    return { sent: false, skippedReason: 'missing_fcm_secret' };
  }

  let tokens: string[] = [];
  try {
    const rows = await env.DB.prepare(
      'SELECT token FROM device_tokens WHERE user_id = ? ORDER BY updated_at DESC LIMIT 5'
    )
      .bind(params.targetId)
      .all<{ token: string }>();
    tokens = (rows.results || []).map((r) => r.token).filter(Boolean);
  } catch (err) {
    console.error('[push] fcm db query failed:', err);
    return { sent: false, skippedReason: 'db_not_migrated' };
  }

  if (tokens.length === 0) {
    return { sent: false, skippedReason: 'missing_device_token' };
  }

  let accessToken: string;
  try {
    accessToken = await getGoogleAccessToken(sa);
  } catch (err) {
    console.error('[push] fcm oauth error:', err);
    return {
      sent: false,
      skippedReason: err instanceof Error ? err.message : 'oauth_error'
    };
  }

  const endpoint = `https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`;
  let successCount = 0;
  let lastError = '';
  const invalidTokens: string[] = [];

  await Promise.all(
    tokens.map(async (token) => {
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            Authorization: `Bearer ${accessToken}`
          },
          body: JSON.stringify({
            message: {
              token,
              android: {
                priority: 'HIGH',
                ttl: '86400s'
              },
              data: {
                msgId: params.msgId,
                title: params.title,
                body: params.body,
                eventType: params.eventType,
                url: params.clickUrl
              }
            }
          })
        });

        if (res.ok) {
          successCount += 1;
          return;
        }

        const errText = await res.text().catch(() => '');
        lastError = `http_${res.status}`;
        if (
          res.status === 404 ||
          errText.includes('UNREGISTERED') ||
          errText.includes('registration-token-not-registered')
        ) {
          invalidTokens.push(token);
        }
        console.error('[push] fcm send failed:', res.status, errText.slice(0, 200));
      } catch (err) {
        lastError = 'network_error';
        console.error('[push] fcm network error:', err);
      }
    })
  );

  // 自动清理已失效的设备 Token
  if (invalidTokens.length > 0) {
    await Promise.all(
      invalidTokens.map((t) =>
        env.DB.prepare('DELETE FROM device_tokens WHERE token = ?').bind(t).run().catch(() => null)
      )
    );
  }

  if (successCount > 0) {
    return { sent: true };
  }
  return { sent: false, skippedReason: lastError || 'fcm_failed' };
}
