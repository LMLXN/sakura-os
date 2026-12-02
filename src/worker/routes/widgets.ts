import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv, UserId } from '../types';
import { setMoodPresets } from '../services/settingsStore';
import { sendWechatPush } from '../services/wechatPush';

interface WhisperRow {
  id: string;
  author: UserId;
  content: string;
  sealed: number;
  opened: number;
  opened_at: number | null;
  received_by: string;
  created_at: number;
}

function parseUserArray(raw: string): UserId[] {
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((v): v is UserId => v === 'A' || v === 'B');
    }
    return [];
  } catch {
    return [];
  }
}

function mapWhisper(row: WhisperRow) {
  return {
    id: row.id,
    author: row.author,
    content: row.content,
    sealed: row.sealed === 1,
    opened: row.opened === 1,
    openedAt: row.opened_at,
    receivedBy: parseUserArray(row.received_by),
    createdAt: row.created_at
  };
}

const moodSchema = z.object({
  emoji: z.string().trim().min(1).max(16),
  label: z.string().trim().min(1).max(20)
});

const moodPresetsSchema = z.object({
  presets: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(40).optional(),
        emoji: z.string().trim().min(1, '表情不能为空').max(16),
        label: z.string().trim().min(1, '心情文字不能为空').max(12, '心情文字最多12字')
      })
    )
    .min(1, '至少保留 1 个候选心情')
    .max(16, '最多保留 16 个候选心情')
});

const createWhisperSchema = z.object({
  content: z.string().trim().min(1).max(1000),
  sealed: z.boolean().default(true)
});

const updateWhisperSchema = z.object({
  content: z.string().trim().min(1, '留言内容不能为空').max(1000)
});

const createFoodSchema = z.object({
  name: z.string().trim().min(1).max(40)
});

export const widgetRoutes = new Hono<AppEnv>();

// PUT /api/mood - 更新当前用户心情并异步微信推送
widgetRoutes.put('/mood', async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => null);
  const parsed = moodSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: '心情内容格式不正确' }, 400);
  }

  const { emoji, label } = parsed.data;
  const now = Date.now();

  await c.env.DB.prepare(
    `INSERT INTO moods (user_id, emoji, label, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       emoji = excluded.emoji,
       label = excluded.label,
       updated_at = excluded.updated_at`
  )
    .bind(user.id, emoji, label, now)
    .run();

  c.executionCtx.waitUntil(
    sendWechatPush(c.env, {
      eventType: 'mood',
      actorId: user.id,
      message: `更新了桌面心情：${label} ${emoji}`
    })
  );

  return c.json({
    userId: user.id,
    emoji,
    label,
    updatedAt: now
  });
});

// PUT /api/mood/presets - 保存自定义心情候选列表
widgetRoutes.put('/mood/presets', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = moodPresetsSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message || '候选心情格式不正确' }, 400);
  }

  const items = parsed.data.presets.map((item) => ({
    id: item.id || `mood-${crypto.randomUUID().slice(0, 8)}`,
    emoji: item.emoji,
    label: item.label
  }));

  const saved = await setMoodPresets(c.env.DB, items);
  return c.json({ presets: saved });
});

// GET /api/whispers - 获取往期「想对你说」
widgetRoutes.get('/whispers', async (c) => {
  const limitParam = Number(c.req.query('limit') || 50);
  const limit = Number.isFinite(limitParam) ? Math.min(100, Math.max(1, Math.floor(limitParam))) : 50;

  const [rows, countRow] = await Promise.all([
    c.env.DB.prepare(
      `SELECT id, author, content, sealed, opened, opened_at, received_by, created_at
       FROM whispers
       ORDER BY created_at DESC
       LIMIT ?`
    )
      .bind(limit)
      .all<WhisperRow>(),
    c.env.DB.prepare('SELECT COUNT(*) AS count FROM whispers').first<{ count: number }>()
  ]);

  return c.json({
    items: (rows.results || []).map(mapWhisper),
    total: Number(countRow?.count ?? 0)
  });
});

// POST /api/whispers - 发送新的「想对你说」并异步推送
widgetRoutes.post('/whispers', async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => null);
  const parsed = createWhisperSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: '请写下一句想说的话再发送' }, 400);
  }

  const { content, sealed } = parsed.data;
  const id = `w-${crypto.randomUUID()}`;
  const now = Date.now();
  const opened = sealed ? 0 : 1;
  const openedAt = sealed ? null : now;

  await c.env.DB.prepare(
    `INSERT INTO whispers (id, author, content, sealed, opened, opened_at, received_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, '[]', ?)`
  )
    .bind(id, user.id, content, sealed ? 1 : 0, opened, openedAt, now)
    .run();

  const pushMsg = sealed
    ? '在「想对你说」给你封存了一句新悄悄话，点击拆封 💌'
    : `在「想对你说」留了新话：「${content.slice(0, 20)}${content.length > 20 ? '…' : ''}」`;

  c.executionCtx.waitUntil(
    sendWechatPush(c.env, {
      eventType: 'whisper',
      actorId: user.id,
      message: pushMsg
    })
  );

  return c.json(
    {
      id,
      author: user.id,
      content,
      sealed,
      opened: !sealed,
      openedAt,
      receivedBy: [] as UserId[],
      createdAt: now
    },
    201
  );
});

// PATCH /api/whispers/:id - 修改未拆封悄悄话（仅发信方且对方未拆封时可修改）
widgetRoutes.patch('/whispers/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => null);
  const parsed = updateWhisperSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message || '留言内容不能为空' }, 400);
  }

  const result = await c.env.DB.prepare(
    'UPDATE whispers SET content = ? WHERE id = ? AND author = ? AND sealed = 1 AND opened = 0'
  )
    .bind(parsed.data.content, id, user.id)
    .run();

  if (Number(result.meta?.changes ?? 0) === 0) {
    const existing = await c.env.DB.prepare(
      'SELECT id, author, sealed, opened FROM whispers WHERE id = ?'
    )
      .bind(id)
      .first<Pick<WhisperRow, 'id' | 'author' | 'sealed' | 'opened'>>();

    if (!existing) {
      return c.json({ error: '未找到这条留言' }, 404);
    }
    if (existing.author !== user.id) {
      return c.json({ error: '只能修改自己发出的悄悄话' }, 403);
    }
    return c.json({ error: '对方已经拆封了，无法再修改哦' }, 409);
  }

  const updated = await c.env.DB.prepare(
    `SELECT id, author, content, sealed, opened, opened_at, received_by, created_at
     FROM whispers WHERE id = ?`
  )
    .bind(id)
    .first<WhisperRow>();

  if (!updated) {
    return c.json({ error: '未找到这条留言' }, 404);
  }

  return c.json(mapWhisper(updated));
});

// DELETE /api/whispers/:id - 撤回未拆封悄悄话（仅发信方且对方未拆封时可撤回）
widgetRoutes.delete('/whispers/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');

  const result = await c.env.DB.prepare(
    'DELETE FROM whispers WHERE id = ? AND author = ? AND sealed = 1 AND opened = 0'
  )
    .bind(id, user.id)
    .run();

  if (Number(result.meta?.changes ?? 0) === 0) {
    const existing = await c.env.DB.prepare(
      'SELECT id, author, sealed, opened FROM whispers WHERE id = ?'
    )
      .bind(id)
      .first<Pick<WhisperRow, 'id' | 'author' | 'sealed' | 'opened'>>();

    if (!existing) {
      return c.json({ error: '未找到这条留言' }, 404);
    }
    if (existing.author !== user.id) {
      return c.json({ error: '只能撤回自己发出的悄悄话' }, 403);
    }
    return c.json({ error: '对方已经拆封了，无法撤回哦' }, 409);
  }

  return c.json({ ok: true, id });
});

// POST /api/whispers/:id/unseal - 拆封悄悄话（仅收信方可拆封）
widgetRoutes.post('/whispers/:id/unseal', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare(
    `SELECT id, author, content, sealed, opened, opened_at, received_by, created_at
     FROM whispers WHERE id = ?`
  )
    .bind(id)
    .first<WhisperRow>();

  if (!existing) {
    return c.json({ error: '未找到这条留言' }, 404);
  }
  if (existing.author === user.id) {
    return c.json({ error: '悄悄话只能由对方拆封哦 💌' }, 403);
  }

  const openedAt = existing.opened_at ?? Date.now();
  if (existing.opened !== 1) {
    await c.env.DB.prepare('UPDATE whispers SET opened = 1, opened_at = ? WHERE id = ?')
      .bind(openedAt, id)
      .run();

    c.executionCtx.waitUntil(
      sendWechatPush(c.env, {
        eventType: 'whisper',
        actorId: user.id,
        message: '拆封了你封存的「想对你说」悄悄话 💌'
      })
    );
  }

  return c.json(
    mapWhisper({
      ...existing,
      opened: 1,
      opened_at: openedAt
    })
  );
});

// POST /api/whispers/:id/receive - 切换点亮「收到啦 ♥」（仅收信方可回应）
widgetRoutes.post('/whispers/:id/receive', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare(
    `SELECT id, author, content, sealed, opened, opened_at, received_by, created_at
     FROM whispers WHERE id = ?`
  )
    .bind(id)
    .first<WhisperRow>();

  if (!existing) {
    return c.json({ error: '未找到这条留言' }, 404);
  }
  if (existing.author === user.id) {
    return c.json({ error: '只能等对方点亮「收到啦 ♥」哦' }, 403);
  }
  if (existing.sealed === 1 && existing.opened !== 1) {
    return c.json({ error: '请先拆封后再点亮「收到啦 ♥」' }, 400);
  }

  const currentList = parseUserArray(existing.received_by);
  const alreadyReceived = currentList.includes(user.id);
  const nextList: UserId[] = alreadyReceived
    ? currentList.filter((u) => u !== user.id)
    : [...currentList, user.id];

  await c.env.DB.prepare('UPDATE whispers SET received_by = ? WHERE id = ?')
    .bind(JSON.stringify(nextList), id)
    .run();

  if (!alreadyReceived) {
    c.executionCtx.waitUntil(
      sendWechatPush(c.env, {
        eventType: 'whisper',
        actorId: user.id,
        message: '点亮了「收到啦 ♥」，回应了你的「想对你说」'
      })
    );
  }

  return c.json(
    mapWhisper({
      ...existing,
      received_by: JSON.stringify(nextList)
    })
  );
});

// POST /api/foods - 新增「今天吃什么」候选菜单
widgetRoutes.post('/foods', async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => null);
  const parsed = createFoodSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: '请输入有效的菜名或店名' }, 400);
  }

  const id = `food-${crypto.randomUUID()}`;
  const now = Date.now();
  await c.env.DB.prepare(
    'INSERT INTO foods (id, name, created_by, created_at) VALUES (?, ?, ?, ?)'
  )
    .bind(id, parsed.data.name, user.id, now)
    .run();

  return c.json(
    {
      id,
      name: parsed.data.name,
      createdBy: user.id,
      createdAt: now
    },
    201
  );
});

// DELETE /api/foods/:id - 删除「今天吃什么」候选菜单
widgetRoutes.delete('/foods/:id', async (c) => {
  const id = c.req.param('id');
  const countRow = await c.env.DB.prepare('SELECT COUNT(*) AS count FROM foods').first<{
    count: number;
  }>();
  if (Number(countRow?.count ?? 0) <= 1) {
    return c.json({ error: '至少保留一道候选美食吧' }, 400);
  }

  await c.env.DB.prepare('DELETE FROM foods WHERE id = ?').bind(id).run();
  return c.json({ ok: true, id });
});
