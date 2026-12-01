import { Hono } from 'hono';
import type { AppEnv } from './types';
import { authMiddleware } from './middleware/auth';
import { bootstrapRoutes } from './routes/bootstrap';
import { widgetRoutes } from './routes/widgets';
import { momentsRoutes } from './routes/moments';
import { galleryRoutes } from './routes/gallery';
import { timelineRoutes } from './routes/timeline';
import { bucketRoutes } from './routes/bucket';
import { settingsRoutes } from './routes/settings';

const app = new Hono<AppEnv>();

// 所有 /api/* 路由强制经过 Cloudflare Access JWT 鉴权（或本地 Dev Mock）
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
