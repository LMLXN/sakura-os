import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv, UserId } from '../types';
import { signR2GetUrl } from '../services/r2Sign';
import {
  advanceMomentsReadWatermark,
  getLatestPartnerMomentWatermark
} from '../services/settingsStore';
import { sendWechatPush } from '../services/wechatPush';

interface MomentRow {
  id: string;
  author: UserId;
  content: string;
  location: string;
  media_ids: string;
  likes: string;
  created_at: number;
}

interface CommentRow {
  id: string;
  moment_id: string;
  author: UserId;
  content: string;
  created_at: number;
}

interface MediaRow {
  id: string;
  media_type: 'photo' | 'video';
  title: string;
  thumb_key: string | null;
  thumb_size_bytes: number;
  original_key: string;
  original_size_bytes: number;
  mime_type: string;
}

function parseJsonArray<T>(raw: string): T[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

const createMomentSchema = z
  .object({
    content: z.string().trim().max(3000).default(''),
    location: z.string().trim().max(80).default(''),
    mediaIds: z.array(z.string().trim().min(1)).max(9).default([])
  })
  .refine((data) => data.content.length > 0 || data.mediaIds.length > 0, {
    message: '请输入内容或选择至少一张照片'
  });

const createCommentSchema = z.object({
  content: z.string().trim().min(1).max(1000)
});

const markMomentsReadSchema = z
  .object({
    lastSeenAt: z.number().int().min(0),
    seenIdsAtTimestamp: z.array(z.string().trim().min(1).max(80)).max(50).default([])
  })
  .optional();

export const momentsRoutes = new Hono<AppEnv>();

// GET /api/moments - 获取碎碎念流（附带签名后的媒体链接、评论及当前对方动态已读游标）
momentsRoutes.get('/', async (c) => {
  const user = c.get('user');
  const isDevMock = c.get('isDevMock');
  const limitParam = Number(c.req.query('limit') || 30);
  const limit = Number.isFinite(limitParam) ? Math.min(100, Math.max(1, Math.floor(limitParam))) : 30;

  const [momentsRes, countRow, readCursor] = await Promise.all([
    c.env.DB.prepare(
      `SELECT id, author, content, location, media_ids, likes, created_at
       FROM moments
       ORDER BY created_at DESC
       LIMIT ?`
    )
      .bind(limit)
      .all<MomentRow>(),
    c.env.DB.prepare('SELECT COUNT(*) AS count FROM moments').first<{ count: number }>(),
    getLatestPartnerMomentWatermark(c.env.DB, user.id)
  ]);

  const rows = momentsRes.results || [];
  const totalCount = Number(countRow?.count ?? rows.length);
  if (rows.length === 0) {
    return c.json({ items: [], totalCount, readCursor });
  }

  const momentIds = rows.map((r) => r.id);
  const allMediaIds = Array.from(
    new Set(rows.flatMap((r) => parseJsonArray<string>(r.media_ids)))
  );

  // 查询关联评论
  const commentPlaceholders = momentIds.map(() => '?').join(',');
  const commentsRes = await c.env.DB.prepare(
    `SELECT id, moment_id, author, content, created_at
     FROM moment_comments
     WHERE moment_id IN (${commentPlaceholders})
     ORDER BY created_at ASC`
  )
    .bind(...momentIds)
    .all<CommentRow>();

  const commentsByMoment = new Map<
    string,
    Array<{ id: string; author: UserId; content: string; createdAt: number }>
  >();
  for (const comment of commentsRes.results || []) {
    const list = commentsByMoment.get(comment.moment_id) ?? [];
    list.push({
      id: comment.id,
      author: comment.author,
      content: comment.content,
      createdAt: comment.created_at
    });
    commentsByMoment.set(comment.moment_id, list);
  }

  // 查询并签发关联媒体 URL
  const mediaById = new Map<
    string,
    {
      id: string;
      mediaType: 'photo' | 'video';
      title: string;
      thumbUrl: string;
      originalUrl: string;
      thumbSizeBytes: number;
      originalSizeBytes: number;
      mimeType: string;
    }
  >();

  if (allMediaIds.length > 0) {
    const mediaPlaceholders = allMediaIds.map(() => '?').join(',');
    const mediaRes = await c.env.DB.prepare(
      `SELECT id, media_type, title, thumb_key, thumb_size_bytes, original_key, original_size_bytes, mime_type
       FROM media
       WHERE id IN (${mediaPlaceholders}) AND visibility = 'shared'`
    )
      .bind(...allMediaIds)
      .all<MediaRow>();

    await Promise.all(
      (mediaRes.results || []).map(async (m) => {
        const originalUrl = await signR2GetUrl(c.env, m.original_key, { isDevMock });
        const thumbUrl = m.thumb_key
          ? await signR2GetUrl(c.env, m.thumb_key, { isDevMock })
          : originalUrl;
        mediaById.set(m.id, {
          id: m.id,
          mediaType: m.media_type,
          title: m.title,
          thumbUrl,
          originalUrl,
          thumbSizeBytes: m.thumb_size_bytes,
          originalSizeBytes: m.original_size_bytes,
          mimeType: m.mime_type
        });
      })
    );
  }

  const items = rows.map((row) => {
    const mediaIds = parseJsonArray<string>(row.media_ids);
    const likes = parseJsonArray<UserId>(row.likes).filter((u) => u === 'A' || u === 'B');
    return {
      id: row.id,
      author: row.author,
      content: row.content,
      location: row.location,
      media: mediaIds
        .map((id) => mediaById.get(id))
        .filter((item): item is NonNullable<typeof item> => Boolean(item)),
      likes,
      comments: commentsByMoment.get(row.id) ?? [],
      createdAt: row.created_at
    };
  });

  return c.json({ items, totalCount, readCursor });
});

// POST /api/moments/read - 推进并持久化当前用户的碎碎念已读水位
momentsRoutes.post('/read', async (c) => {
  const user = c.get('user');
  const rawBody = await c.req.json().catch(() => undefined);
  const parsed = markMomentsReadSchema.safeParse(rawBody ?? undefined);
  if (!parsed.success) {
    return c.json({ error: '已读水位参数格式不正确' }, 400);
  }

  const result = await advanceMomentsReadWatermark(c.env.DB, user.id, parsed.data);
  return c.json({
    ok: true,
    watermark: result.watermark,
    unreadCount: result.unreadCount
  });
});

// POST /api/moments - 发布新碎碎念并异步推送
momentsRoutes.post('/', async (c) => {
  const user = c.get('user');
  const isDevMock = c.get('isDevMock');
  const body = await c.req.json().catch(() => null);
  const parsed = createMomentSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message || '碎碎念内容格式不正确' }, 400);
  }

  const id = `m-${crypto.randomUUID()}`;
  const now = Date.now();
  const content = parsed.data.content || '分享了新的日常照片';
  const location = parsed.data.location || '';
  const mediaIds = parsed.data.mediaIds;

  await c.env.DB.prepare(
    `INSERT INTO moments (id, author, content, location, media_ids, likes, created_at)
     VALUES (?, ?, ?, ?, ?, '[]', ?)`
  )
    .bind(id, user.id, content, location, JSON.stringify(mediaIds), now)
    .run();

  // 返回已签名的媒体信息
  const mediaList = [];
  if (mediaIds.length > 0) {
    const placeholders = mediaIds.map(() => '?').join(',');
    const mediaRes = await c.env.DB.prepare(
      `SELECT id, media_type, title, thumb_key, thumb_size_bytes, original_key, original_size_bytes, mime_type
       FROM media
       WHERE id IN (${placeholders}) AND visibility = 'shared'`
    )
      .bind(...mediaIds)
      .all<MediaRow>();

    const map = new Map<string, MediaRow>();
    for (const m of mediaRes.results || []) map.set(m.id, m);

    for (const mid of mediaIds) {
      const m = map.get(mid);
      if (!m) continue;
      const originalUrl = await signR2GetUrl(c.env, m.original_key, { isDevMock });
      const thumbUrl = m.thumb_key
        ? await signR2GetUrl(c.env, m.thumb_key, { isDevMock })
        : originalUrl;
      mediaList.push({
        id: m.id,
        mediaType: m.media_type,
        title: m.title,
        thumbUrl,
        originalUrl,
        thumbSizeBytes: m.thumb_size_bytes,
        originalSizeBytes: m.original_size_bytes,
        mimeType: m.mime_type
      });
    }
  }

  c.executionCtx.waitUntil(
    sendWechatPush(c.env, {
      eventType: 'journal',
      actorId: user.id,
      message: `发了一条新碎碎念：「${content.slice(0, 20)}${content.length > 20 ? '…' : ''}」`
    })
  );

  return c.json(
    {
      id,
      author: user.id,
      content,
      location,
      media: mediaList,
      likes: [] as UserId[],
      comments: [],
      createdAt: now
    },
    201
  );
});

// POST /api/moments/:id/like - 切换点赞
momentsRoutes.post('/:id/like', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');

  const row = await c.env.DB.prepare('SELECT id, likes FROM moments WHERE id = ?')
    .bind(id)
    .first<{ id: string; likes: string }>();

  if (!row) {
    return c.json({ error: '未找到该条碎碎念' }, 404);
  }

  const likes = parseJsonArray<UserId>(row.likes).filter((u) => u === 'A' || u === 'B');
  const hasLiked = likes.includes(user.id);
  const nextLikes: UserId[] = hasLiked
    ? likes.filter((u) => u !== user.id)
    : [...likes, user.id];

  await c.env.DB.prepare('UPDATE moments SET likes = ? WHERE id = ?')
    .bind(JSON.stringify(nextLikes), id)
    .run();

  return c.json({ id, likes: nextLikes });
});

// POST /api/moments/:id/comments - 添加评论并异步推送
momentsRoutes.post('/:id/comments', async (c) => {
  const user = c.get('user');
  const momentId = c.req.param('id');
  const body = await c.req.json().catch(() => null);
  const parsed = createCommentSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: '回复内容不能为空' }, 400);
  }

  const exists = await c.env.DB.prepare('SELECT id FROM moments WHERE id = ?')
    .bind(momentId)
    .first<{ id: string }>();
  if (!exists) {
    return c.json({ error: '未找到该条碎碎念' }, 404);
  }

  const commentId = `c-${crypto.randomUUID()}`;
  const now = Date.now();
  await c.env.DB.prepare(
    `INSERT INTO moment_comments (id, moment_id, author, content, created_at)
     VALUES (?, ?, ?, ?, ?)`
  )
    .bind(commentId, momentId, user.id, parsed.data.content, now)
    .run();

  c.executionCtx.waitUntil(
    sendWechatPush(c.env, {
      eventType: 'journal',
      actorId: user.id,
      message: `回复了碎碎念：「${parsed.data.content.slice(0, 20)}${
        parsed.data.content.length > 20 ? '…' : ''
      }」`
    })
  );

  return c.json(
    {
      id: commentId,
      momentId,
      author: user.id,
      content: parsed.data.content,
      createdAt: now
    },
    201
  );
});

// DELETE /api/moments/:id - 删除碎碎念（仅作者本人）
momentsRoutes.delete('/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const row = await c.env.DB.prepare('SELECT id, author FROM moments WHERE id = ?')
    .bind(id)
    .first<{ id: string; author: UserId }>();

  if (!row) {
    return c.json({ error: '未找到该条碎碎念' }, 404);
  }
  if (row.author !== user.id) {
    return c.json({ error: '仅作者本人可删除这条碎碎念' }, 403);
  }

  await c.env.DB.prepare('DELETE FROM moments WHERE id = ?').bind(id).run();
  return c.json({ ok: true, id });
});
