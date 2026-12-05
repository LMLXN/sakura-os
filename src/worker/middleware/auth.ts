import { createMiddleware } from 'hono/factory';
import { type AppEnv, buildUserProfile } from '../types';
import { getUserNicknamesConfig } from '../services/settingsStore';
import {
  SESSION_COOKIE_NAME,
  buildSessionCookieHeader,
  getCookie,
  isHttpsRequest,
  isLocalhostRequest,
  verifySessionToken
} from '../services/session';

export const authMiddleware = createMiddleware<AppEnv>(async (c, next) => {
  if (c.req.path.startsWith('/api/auth/')) {
    await next();
    return;
  }

  const token = getCookie(c.req.header('Cookie'), SESSION_COOKIE_NAME);
  if (!token) {
    return c.json(
      { error: '请先输入邮箱或用户名验证身份', code: 'AUTH_REQUIRED' },
      401
    );
  }

  const session = await verifySessionToken(c.env, token);
  if (!session) {
    return c.json(
      { error: '身份验证已过期或无效，请重新输入邮箱或用户名', code: 'AUTH_REQUIRED' },
      401
    );
  }

  const nicknames = await getUserNicknamesConfig(c.env.DB).catch(() => ({}));
  c.set('user', buildUserProfile(c.env, session.userId, { nicknames }));
  c.set('isDevMock', isLocalhostRequest(c.req.url));

  // 打开首屏时滑动续期浏览器 Cookie（Max-Age=400天），配合无过期服务端 token 实现永久有效
  if (c.req.path === '/api/bootstrap') {
    c.header('Set-Cookie', buildSessionCookieHeader(token, isHttpsRequest(c.req.raw)));
  }

  await next();
});
