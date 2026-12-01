import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv, UserId } from '../types';

interface TimelineRow {
  id: string;
  author: UserId;
  event_date: string;
  title: string;
  description: string;
  tag: string;
  media_id: string | null;
  created_at: number;
}

const createTimelineSchema = z.object({
  eventDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, '日期格式应为 YYYY-MM-DD'),
  title: z.string().trim().min(1, '请输入节点标题').max(80),
  description: z.string().trim().max(1000).default(''),
  tag: z.string().trim().max(24).default('特别时刻'),
  mediaId: z.string().trim().max(80).nullable().optional()
});

function formatMonthGroup(eventDate: string): string {
  const [y, m] = eventDate.split('-');
  return `${y}年 ${parseInt(m || '1', 10)}月`;
}

function mapRow(row: TimelineRow) {
  return {
    id: row.id,
    author: row.author,
    eventDate: row.event_date,
    monthGroup: formatMonthGroup(row.event_date),
    title: row.title,
    description: row.description,
    tag: row.tag || '特别时刻',
    mediaId: row.media_id,
    createdAt: row.created_at
  };
}

export const timelineRoutes = new Hono<AppEnv>();

// GET /api/timeline - 按日期倒序获取全部恋爱时间轴节点
timelineRoutes.get('/', async (c) => {
  const res = await c.env.DB.prepare(
    `SELECT id, author, event_date, title, description, tag, media_id, created_at
     FROM timeline
     ORDER BY event_date DESC, created_at DESC`
  ).all<TimelineRow>();

  return c.json({
    items: (res.results || []).map(mapRow)
  });
});

// POST /api/timeline - 新增时间轴里程碑
timelineRoutes.post('/', async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => null);
  const parsed = createTimelineSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message || '时间轴内容格式不正确' }, 400);
  }

  const id = `t-${crypto.randomUUID()}`;
  const now = Date.now();
  const description = parsed.data.description || '记下这一天的点滴回忆。';
  const tag = parsed.data.tag || '特别时刻';

  await c.env.DB.prepare(
    `INSERT INTO timeline (id, author, event_date, title, description, tag, media_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      user.id,
      parsed.data.eventDate,
      parsed.data.title,
      description,
      tag,
      parsed.data.mediaId ?? null,
      now
    )
    .run();

  return c.json(
    mapRow({
      id,
      author: user.id,
      event_date: parsed.data.eventDate,
      title: parsed.data.title,
      description,
      tag,
      media_id: parsed.data.mediaId ?? null,
      created_at: now
    }),
    201
  );
});

// DELETE /api/timeline/:id - 删除时间轴节点
timelineRoutes.delete('/:id', async (c) => {
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare('SELECT id FROM timeline WHERE id = ?')
    .bind(id)
    .first<{ id: string }>();

  if (!existing) {
    return c.json({ error: '未找到该时间轴节点' }, 404);
  }

  await c.env.DB.prepare('DELETE FROM timeline WHERE id = ?').bind(id).run();
  return c.json({ ok: true, id });
});
