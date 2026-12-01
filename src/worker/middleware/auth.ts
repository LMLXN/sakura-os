import { createMiddleware } from 'hono/factory';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { type AppEnv, type UserId, buildUserProfile } from '../types';

const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

function getJwks(teamDomain: string) {
  const normalized = teamDomain.replace(/\/+$/, '');
  let jwks = jwksCache.get(normalized);
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(`${normalized}/cdn-cgi/access/certs`));
    jwksCache.set(normalized, jwks);
  }
  return jwks;
}

function getCookie(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

function isLocalhostRequest(urlStr: string): boolean {
  try {
    const { hostname } = new URL(urlStr);
    return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
  } catch {
    return false;
  }
}

export const authMiddleware = createMiddleware<AppEnv>(async (c, next) => {
  const env = c.env;

  // 本地开发 Mock 模式：仅当 DEV_MOCK_USER 存在且请求来自 localhost / 127.0.0.1 时放行
  if (env.DEV_MOCK_USER && isLocalhostRequest(c.req.url)) {
    const headerUser = c.req.header('X-Dev-User')?.toUpperCase();
    const fallbackUser = env.DEV_MOCK_USER.toUpperCase();
    const resolvedId: UserId =
      headerUser === 'A' || headerUser === 'B'
        ? headerUser
        : fallbackUser === 'B'
          ? 'B'
          : 'A';

    // 模拟 30 天免登剩余时间
    const mockExp = Math.floor(Date.now() / 1000) + 27 * 86400 + 14 * 3600;
    c.set('user', buildUserProfile(env, resolvedId, mockExp));
    c.set('isDevMock', true);
    await next();
    return;
  }

  // 生产环境：严格校验 Cloudflare Zero Trust Access JWT
  const token =
    c.req.header('Cf-Access-Jwt-Assertion') ||
    getCookie(c.req.header('Cookie'), 'CF_Authorization');

  if (!token) {
    return c.json(
      { error: '未检测到 Cloudflare Access 登录凭证', code: 'ACCESS_UNAUTHORIZED' },
      401
    );
  }

  if (
    !env.CF_ACCESS_TEAM_DOMAIN ||
    !env.CF_ACCESS_AUD ||
    env.CF_ACCESS_TEAM_DOMAIN.includes('<your-team>') ||
    env.CF_ACCESS_AUD.includes('<REPLACE')
  ) {
    return c.json(
      { error: '服务端未正确配置 CF_ACCESS_TEAM_DOMAIN 或 CF_ACCESS_AUD', code: 'ACCESS_MISCONFIGURED' },
      500
    );
  }

  try {
    const jwks = getJwks(env.CF_ACCESS_TEAM_DOMAIN);
    const { payload } = await jwtVerify(token, jwks, {
      audience: env.CF_ACCESS_AUD
    });

    const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
    const emailA = (env.USER_A_EMAIL || '').trim().toLowerCase();
    const emailB = (env.USER_B_EMAIL || '').trim().toLowerCase();

    let userId: UserId | null = null;
    if (email && email === emailA) {
      userId = 'A';
    } else if (email && email === emailB) {
      userId = 'B';
    }

    if (!userId) {
      return c.json(
        { error: '当前邮箱不在双人白名单中，拒绝访问', code: 'ACCESS_FORBIDDEN' },
        403
      );
    }

    const sessionExp = typeof payload.exp === 'number' ? payload.exp : undefined;
    c.set('user', buildUserProfile(env, userId, sessionExp));
    c.set('isDevMock', false);
    await next();
  } catch (err) {
    console.error('[auth] CF Access JWT verify failed:', err);
    return c.json(
      { error: 'Cloudflare Access 登录态已过期或无效', code: 'ACCESS_UNAUTHORIZED' },
      401
    );
  }
});
