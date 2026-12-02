import { Hono } from 'hono';
import type { AppEnv } from './types';
import { authMiddleware } from './middleware/auth';
import { authRoutes } from './routes/auth';
import { bootstrapRoutes } from './routes/bootstrap';
import { widgetRoutes } from './routes/widgets';
import { momentsRoutes } from './routes/moments';
import { galleryRoutes } from './routes/gallery';
import { timelineRoutes } from './routes/timeline';
import { bucketRoutes } from './routes/bucket';
import { settingsRoutes } from './routes/settings';

const app = new Hono<AppEnv>();

// 身份识别登录 / 登出 / 会话检查路由（无需前置登录态）
app.route('/api/auth', authRoutes);

// 其余 /api/* 路由强制校验签名后的身份会话 Cookie
app.use('/api/*', authMiddleware);

app.route('/api/bootstrap', bootstrapRoutes);
app.route('/api', widgetRoutes);
app.route('/api/moments', momentsRoutes);
app.route('/api/gallery', galleryRoutes);
app.route('/api/timeline', timelineRoutes);
app.route('/api/bucket', bucketRoutes);
app.route('/api/settings', settingsRoutes);

app.notFound((c) => {
  if (c.req.path.startsWith('/api/')) {
    return c.json({ error: 'API 路由不存在' }, 404);
  }
  return c.env.ASSETS.fetch(c.req.raw);
});

app.onError((err, c) => {
  console.error('[worker] unhandled error:', err);
  return c.json(
    {
      error: err instanceof Error ? err.message : '服务器内部错误'
    },
    500
  );
});

export default app;
