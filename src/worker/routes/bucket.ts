import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv, UserId } from '../types';
import { sendWechatPush } from '../services/wechatPush';

interface BucketRow {
  id: string;
  category: string;
  title: string;
  done: number;
  done_date: string | null;
  media_id: string | null;
  created_by: UserId;
  created_at: number;
}

const VALID_CATEGORIES = ['100件小事', '探店打卡', '旅行愿望'] as const;

const createBucketSchema = z.object({
  category: z.enum(VALID_CATEGORIES).default('100件小事'),
  title: z.string().trim().min(1, '请输入想一起做的事').max(120)
});

function mapRow(row: BucketRow) {
  return {
    id: row.id,
    category: row.category,
    title: row.title,
    done: row.done === 1,
    doneDate: row.done_date,
    mediaId: row.media_id,
    createdBy: row.created_by,
    createdAt: row.created_at
  };
}

export const bucketRoutes = new Hono<AppEnv>();

// GET /api/bucket - 获取全部情侣清单项
bucketRoutes.get('/', async (c) => {
  const res = await c.env.DB.prepare(
    `SELECT id, category, title, done, done_date, media_id, created_by, created_at
     FROM bucket_items
     ORDER BY created_at DESC`
  ).all<BucketRow>();

  return c.json({
    items: (res.results || []).map(mapRow)
  });
});

// POST /api/bucket - 新增情侣清单项
bucketRoutes.post('/', async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => null);
  const parsed = createBucketSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message || '清单内容格式不正确' }, 400);
  }

  const id = `b-${crypto.randomUUID()}`;
  const now = Date.now();

  await c.env.DB.prepare(
    `INSERT INTO bucket_items (id, category, title, done, done_date, media_id, created_by, created_at)
     VALUES (?, ?, ?, 0, NULL, NULL, ?, ?)`
  )
    .bind(id, parsed.data.category, parsed.data.title, user.id, now)
    .run();

  return c.json(
    mapRow({
      id,
      category: parsed.data.category,
      title: parsed.data.title,
      done: 0,
      done_date: null,
      media_id: null,
      created_by: user.id,
      created_at: now
    }),
    201
  );
});

// PATCH /api/bucket/:id/toggle - 勾选/取消打卡，打卡完成时异步微信推送
bucketRoutes.patch('/:id/toggle', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare(
    `SELECT id, category, title, done, done_date, media_id, created_by, created_at
     FROM bucket_items WHERE id = ?`
  )
    .bind(id)
    .first<BucketRow>();

  if (!existing) {
    return c.json({ error: '未找到该清单项' }, 404);
  }

  const nextDone = existing.done === 1 ? 0 : 1;
  const doneDate = nextDone === 1 ? new Date().toISOString().slice(0, 10) : null;

  await c.env.DB.prepare('UPDATE bucket_items SET done = ?, done_date = ? WHERE id = ?')
    .bind(nextDone, doneDate, id)
    .run();

  if (nextDone === 1) {
    c.executionCtx.waitUntil(
      sendWechatPush(c.env, {
        eventType: 'bucket',
        actorId: user.id,
        message: `打卡完成了情侣清单：「${existing.title}」 🎉`
      })
    );
  }

  return c.json(
    mapRow({
      ...existing,
      done: nextDone,
      done_date: doneDate
    })
  );
});

// DELETE /api/bucket/:id - 删除清单项
bucketRoutes.delete('/:id', async (c) => {
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare('SELECT id FROM bucket_items WHERE id = ?')
    .bind(id)
    .first<{ id: string }>();

  if (!existing) {
    return c.json({ error: '未找到该清单项' }, 404);
  }

  await c.env.DB.prepare('DELETE FROM bucket_items WHERE id = ?').bind(id).run();
  return c.json({ ok: true, id });
});
