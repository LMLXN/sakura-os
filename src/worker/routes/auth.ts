import { Hono } from 'hono';
import { z } from 'zod';
import {
  type AppEnv,
  type UserAvatarsConfig,
  type UserNicknamesConfig,
  buildUserProfile
} from '../types';
import {
  buildAvatarUrl,
  getUserAvatarsConfig,
  getUserNicknamesConfig
} from '../services/settingsStore';
import {
  SESSION_COOKIE_NAME,
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  createSessionToken,
  getCookie,
  isHttpsRequest,
  resolveUserByIdentifier,
  verifySessionToken
} from '../services/session';

const loginSchema = z.object({
  identifier: z.string().trim().min(1, '请输入邮箱或用户名').max(120, '输入内容过长')
});

export const authRoutes = new Hono<AppEnv>();

// POST /api/auth/login - 通过邮箱或用户名鉴别双人身份并签发 HttpOnly Cookie
authRoutes.post('/login', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: parsed.error.issues[0]?.message || '请输入邮箱或用户名', code: 'INVALID_IDENTIFIER' },
      400
    );
  }

  const [nicknames, avatarsConfig] = await Promise.all([
    getUserNicknamesConfig(c.env.DB).catch((): UserNicknamesConfig => ({})),
    getUserAvatarsConfig(c.env.DB).catch((): UserAvatarsConfig => ({}))
  ]);

  const userId = resolveUserByIdentifier(c.env, parsed.data.identifier, nicknames);
  if (!userId) {
    return c.json(
      { error: '未识别到该邮箱或用户名，请确认后重试', code: 'IDENTITY_NOT_FOUND' },
      401
    );
  }

  const { token } = await createSessionToken(c.env, userId);
  c.header('Set-Cookie', buildSessionCookieHeader(token, isHttpsRequest(c.req.raw)));

  return c.json({
    ok: true,
    user: buildUserProfile(c.env, userId, {
      avatarUrl: buildAvatarUrl(userId, avatarsConfig[userId]),
      nicknames
    })
  });
});

// POST /api/auth/logout - 清除身份会话 Cookie
authRoutes.post('/logout', (c) => {
  c.header('Set-Cookie', buildClearSessionCookieHeader(isHttpsRequest(c.req.raw)));
  return c.json({ ok: true });
});

// GET /api/auth/me - 检查当前登录态并滑动续期 Cookie（不触发 401）
authRoutes.get('/me', async (c) => {
  const token = getCookie(c.req.header('Cookie'), SESSION_COOKIE_NAME);
  if (!token) {
    return c.json({ authenticated: false });
  }

  const session = await verifySessionToken(c.env, token);
  if (!session) {
    return c.json({ authenticated: false });
  }

  const [nicknames, avatarsConfig] = await Promise.all([
    getUserNicknamesConfig(c.env.DB).catch((): UserNicknamesConfig => ({})),
    getUserAvatarsConfig(c.env.DB).catch((): UserAvatarsConfig => ({}))
  ]);

  c.header('Set-Cookie', buildSessionCookieHeader(token, isHttpsRequest(c.req.raw)));

  return c.json({
    authenticated: true,
    user: buildUserProfile(c.env, session.userId, {
      avatarUrl: buildAvatarUrl(session.userId, avatarsConfig[session.userId]),
      nicknames
    })
  });
});
