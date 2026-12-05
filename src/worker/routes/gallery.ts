import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv, MediaVisibility, UserId } from '../types';
import { hasR2S3Credentials, signR2GetUrl, signR2PutUrl } from '../services/r2Sign';
import { sendWechatPush } from '../services/wechatPush';
import { getR2UsageSummary } from '../services/settingsStore';

export interface MediaRow {
  id: string;
  author: UserId;
  media_type: 'photo' | 'video';
  title: string;
  location: string;
  taken_date: string;
  thumb_key: string | null;
  thumb_size_bytes: number;
  original_key: string;
  original_size_bytes: number;
  mime_type: string;
  duration_sec: number | null;
  favorite: number;
  show_in_gallery: number;
  visibility: MediaVisibility;
  created_at: number;
}

const presignSchema = z.object({
  mediaType: z.enum(['photo', 'video']),
  mimeType: z.string().trim().min(1).max(120),
  ext: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]{1,10}$/, '文件扩展名格式不合法'),
  hasThumb: z.boolean().default(true)
});

const confirmSchema = z.object({
  id: z.string().trim().min(1).max(80),
  mediaType: z.enum(['photo', 'video']),
  title: z.string().trim().max(120).default(''),
  location: z.string().trim().max(80).default(''),
  takenDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  thumbKey: z.string().trim().max(240).nullable().default(null),
  thumbSizeBytes: z.number().int().min(0).default(0),
  originalKey: z.string().trim().min(1).max(240),
  originalSizeBytes: z.number().int().min(0),
  mimeType: z.string().trim().min(1).max(120),
  durationSec: z.number().int().min(0).nullable().optional(),
  showInGallery: z.boolean().default(true),
  visibility: z.enum(['shared', 'private']).default('shared'),
  notifyPush: z.boolean().default(false)
});

const updateVisibilitySchema = z.object({
  visibility: z.enum(['shared', 'private'])
});

function isSafeR2Key(key: string): boolean {
  return /^(thumbs|originals|videos)\/[a-zA-Z0-9._-]+$/.test(key) && !key.includes('..');
}

function buildDownloadFilename(row: Pick<MediaRow, 'title' | 'original_key' | 'taken_date'>): string {
  const ext = row.original_key.split('.').pop() || 'bin';
  const cleanTitle = (row.title || `sakura-${row.taken_date}`)
    .replace(/[\\/:*?"<>|]/g, '_')
    .slice(0, 50);
  return `${cleanTitle}.${ext}`;
}

export async function formatGalleryRow(env: AppEnv['Bindings'], row: MediaRow, isDevMock: boolean) {
  const downloadFilename = buildDownloadFilename(row);
  const [originalUrl, downloadUrl, signedThumbUrl] = await Promise.all([
    signR2GetUrl(env, row.original_key, { isDevMock }),
    signR2GetUrl(env, row.original_key, { isDevMock, downloadFilename }),
    row.thumb_key ? signR2GetUrl(env, row.thumb_key, { isDevMock }) : Promise.resolve(null)
  ]);
  const thumbUrl = signedThumbUrl ?? (row.media_type === 'photo' ? originalUrl : null);

  return {
    id: row.id,
    author: row.author,
    mediaType: row.media_type,
    title: row.title,
    location: row.location,
    takenDate: row.taken_date,
    thumbUrl,
    originalUrl,
    downloadUrl,
    thumbSizeBytes: row.thumb_size_bytes,
    originalSizeBytes: row.original_size_bytes,
    mimeType: row.mime_type,
    durationSec: row.duration_sec,
    favorite: row.favorite === 1,
    showInGallery: row.show_in_gallery === 1,
    visibility: row.visibility,
    createdAt: row.created_at
  };
}

export const galleryRoutes = new Hono<AppEnv>();

// GET /api/gallery?scope=shared|private&tab=all|favorites|videos&limit=30&offset=0 - 分页拉取相册并返回短期签名 URL
galleryRoutes.get('/', async (c) => {
  const user = c.get('user');
  const isDevMock = c.get('isDevMock');
  const scope = c.req.query('scope') || 'shared';
  const tab = c.req.query('tab') || 'all';
  const limitParam = Number(c.req.query('limit') || 30);
  const offsetParam = Number(c.req.query('offset') || 0);
  const limit = Number.isFinite(limitParam) ? Math.min(60, Math.max(1, Math.floor(limitParam))) : 30;
  const offset = Number.isFinite(offsetParam) ? Math.max(0, Math.floor(offsetParam)) : 0;

  let whereClause = 'WHERE show_in_gallery = 1';
  const params: Array<string | number> = [];

  if (scope === 'private') {
    whereClause += " AND visibility = 'private' AND author = ?";
    params.push(user.id);
  } else if (scope === 'all') {
    whereClause += " AND (visibility = 'shared' OR author = ?)";
    params.push(user.id);
  } else {
    whereClause += " AND visibility = 'shared'";
  }

  if (tab === 'favorites') {
    whereClause += ' AND favorite = 1';
  } else if (tab === 'videos') {
    whereClause += " AND media_type = 'video'";
  }

  const [rowsRes, countRow] = await Promise.all([
    c.env.DB.prepare(
      `SELECT id, author, media_type, title, location, taken_date,
              thumb_key, thumb_size_bytes, original_key, original_size_bytes,
              mime_type, duration_sec, favorite, show_in_gallery, visibility, created_at
       FROM media
       ${whereClause}
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?`
    )
      .bind(...params, limit, offset)
      .all<MediaRow>(),
    c.env.DB.prepare(`SELECT COUNT(*) AS count FROM media ${whereClause}`)
      .bind(...params)
      .first<{ count: number }>()
  ]);

  const items = await Promise.all(
    (rowsRes.results || []).map((row) => formatGalleryRow(c.env, row, isDevMock))
  );
  const total = Number(countRow?.count ?? items.length);

  return c.json({
    items,
    total,
    hasMore: offset + items.length < total
  });
});

// POST /api/gallery/presign - 签发 R2 预签名 PUT URL（前端直传 WebP 缩略图/封面 + 无损原件/视频）
galleryRoutes.post('/presign', async (c) => {
  const isDevMock = c.get('isDevMock');
  const body = await c.req.json().catch(() => null);
  const parsed = presignSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message || '上传参数不合法' }, 400);
  }

  const { mediaType, mimeType, ext, hasThumb } = parsed.data;
  const mediaId = `media-${crypto.randomUUID()}`;
  const folder = mediaType === 'video' ? 'videos' : 'originals';
  const originalKey = `${folder}/${mediaId}.${ext}`;
  const thumbKey = hasThumb ? `thumbs/${mediaId}.webp` : null;

  const [originalUploadUrl, thumbUploadUrl] = await Promise.all([
    signR2PutUrl(c.env, originalKey, mimeType, { isDevMock, expiresInSec: 900 }),
    thumbKey
      ? signR2PutUrl(c.env, thumbKey, 'image/webp', { isDevMock, expiresInSec: 900 })
      : Promise.resolve(null)
  ]);

  return c.json({
    mediaId,
    thumbKey,
    thumbUploadUrl,
    originalKey,
    originalUploadUrl,
    expiresIn: 900
  });
});

// POST /api/gallery/confirm - 确认前端直传完成后写入 D1 media 表
galleryRoutes.post('/confirm', async (c) => {
  const user = c.get('user');
  const isDevMock = c.get('isDevMock');
  const body = await c.req.json().catch(() => null);
  const parsed = confirmSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message || '媒体入库参数不合法' }, 400);
  }

  const data = parsed.data;
  if (!isSafeR2Key(data.originalKey) || (data.thumbKey && !isSafeR2Key(data.thumbKey))) {
    return c.json({ error: 'R2 对象路径不合法' }, 400);
  }

  const now = Date.now();
  const takenDate = data.takenDate || new Date(now).toISOString().slice(0, 10);

  await c.env.DB.prepare(
    `INSERT INTO media (
      id, author, media_type, title, location, taken_date,
      thumb_key, thumb_size_bytes, original_key, original_size_bytes,
      mime_type, duration_sec, favorite, show_in_gallery, visibility, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`
  )
    .bind(
      data.id,
      user.id,
      data.mediaType,
      data.title,
      data.location,
      takenDate,
      data.thumbKey,
      data.thumbSizeBytes,
      data.originalKey,
      data.originalSizeBytes,
      data.mimeType,
      data.durationSec ?? null,
      data.showInGallery ? 1 : 0,
      data.visibility,
      now
    )
    .run();

  const row: MediaRow = {
    id: data.id,
    author: user.id,
    media_type: data.mediaType,
    title: data.title,
    location: data.location,
    taken_date: takenDate,
    thumb_key: data.thumbKey,
    thumb_size_bytes: data.thumbSizeBytes,
    original_key: data.originalKey,
    original_size_bytes: data.originalSizeBytes,
    mime_type: data.mimeType,
    duration_sec: data.durationSec ?? null,
    favorite: 0,
    show_in_gallery: data.showInGallery ? 1 : 0,
    visibility: data.visibility,
    created_at: now
  };

  const [media, r2Usage] = await Promise.all([
    formatGalleryRow(c.env, row, isDevMock),
    getR2UsageSummary(c.env.DB, c.env.R2_LIMIT_GB)
  ]);

  if (data.notifyPush && data.visibility === 'shared') {
    c.executionCtx.waitUntil(
      sendWechatPush(c.env, {
        eventType: 'gallery',
        actorId: user.id,
        message: `往私密相册上传了新${data.mediaType === 'video' ? '视频' : '照片'} 📸`
      })
    );
  }

  return c.json({ media, r2Usage }, 201);
});

// GET /api/gallery/:id/media?variant=thumb|original - 同源鉴权只读媒体直出（作为跨源 R2 预签名过期或网络抖动时的自动回退通道）
galleryRoutes.get('/:id/media', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const variant = c.req.query('variant') === 'original' ? 'original' : 'thumb';

  const row = await c.env.DB.prepare(
    `SELECT id, author, media_type, title, taken_date, thumb_key, original_key, mime_type, visibility
     FROM media
     WHERE id = ?`
  )
    .bind(id)
    .first<
      Pick<
        MediaRow,
        | 'id'
        | 'author'
        | 'media_type'
        | 'title'
        | 'taken_date'
        | 'thumb_key'
        | 'original_key'
        | 'mime_type'
        | 'visibility'
      >
    >();

  if (!row || (row.visibility === 'private' && row.author !== user.id)) {
    return c.json({ error: '未找到该媒体项' }, 404);
  }

  const key =
    variant === 'original'
      ? row.original_key
      : row.thumb_key || (row.media_type === 'photo' ? row.original_key : null);

  if (!key || !isSafeR2Key(key)) {
    return c.json({ error: '媒体资源不存在' }, 404);
  }

  const rangeHeader = c.req.header('Range');
  const isDownload = c.req.query('download') === '1';
  const hasConditional = Boolean(
    !rangeHeader && !isDownload && (c.req.header('If-None-Match') || c.req.header('If-Modified-Since'))
  );
  const obj = await c.env.MEDIA_BUCKET.get(
    key,
    rangeHeader
      ? { range: c.req.raw.headers }
      : hasConditional
        ? { onlyIf: c.req.raw.headers }
        : undefined
  );
  if (!obj) {
    return c.json({ error: 'Object not found' }, 404);
  }

  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  if (!headers.get('Content-Type')) {
    headers.set(
      'Content-Type',
      variant === 'thumb' && row.thumb_key ? 'image/webp' : row.mime_type || 'application/octet-stream'
    );
  }
  headers.set('Accept-Ranges', 'bytes');
  headers.set(
    'Cache-Control',
    isDownload ? 'private, max-age=3600' : 'private, max-age=86400, immutable'
  );
  if (obj.httpEtag) {
    headers.set('ETag', obj.httpEtag);
  }

  if (!('body' in obj) || !obj.body) {
    return new Response(null, { status: 304, headers });
  }

  if (isDownload) {
    headers.set(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(buildDownloadFilename(row))}`
    );
  }

  if (rangeHeader && obj.range && 'offset' in obj.range && 'length' in obj.range) {
    const start = obj.range.offset ?? 0;
    const length = obj.range.length ?? obj.size - start;
    const end = start + length - 1;
    headers.set('Content-Range', `bytes ${start}-${end}/${obj.size}`);
    headers.set('Content-Length', String(length));
    return new Response(obj.body, { status: 206, headers });
  }

  headers.set('Content-Length', String(obj.size));
  return new Response(obj.body, { status: 200, headers });
});

// PATCH /api/gallery/:id/favorite - 切换精选集收藏状态
galleryRoutes.patch('/:id/favorite', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare(
    'SELECT id, author, visibility, favorite FROM media WHERE id = ?'
  )
    .bind(id)
    .first<{ id: string; author: UserId; visibility: MediaVisibility; favorite: number }>();

  if (!existing || (existing.visibility === 'private' && existing.author !== user.id)) {
    return c.json({ error: '未找到该媒体项' }, 404);
  }

  const nextFavorite = existing.favorite === 1 ? 0 : 1;
  await c.env.DB.prepare('UPDATE media SET favorite = ? WHERE id = ?')
    .bind(nextFavorite, id)
    .run();

  return c.json({ id, favorite: nextFavorite === 1 });
});

// PATCH /api/gallery/:id/visibility - 切换媒体可见分区（仅上传者本人）
galleryRoutes.patch('/:id/visibility', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => null);
  const parsed = updateVisibilitySchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: '可见分区参数不合法' }, 400);
  }

  const existing = await c.env.DB.prepare(
    'SELECT id, author, visibility FROM media WHERE id = ?'
  )
    .bind(id)
    .first<{ id: string; author: UserId; visibility: MediaVisibility }>();

  if (!existing || (existing.visibility === 'private' && existing.author !== user.id)) {
    return c.json({ error: '未找到该媒体项' }, 404);
  }
  if (existing.author !== user.id) {
    return c.json({ error: '仅上传者本人可修改可见分区' }, 403);
  }

  await c.env.DB.prepare('UPDATE media SET visibility = ? WHERE id = ?')
    .bind(parsed.data.visibility, id)
    .run();

  return c.json({ id, visibility: parsed.data.visibility });
});

// DELETE /api/gallery/:id - 删除媒体（同步清理 R2 对象与 D1 记录并返回最新 R2 空间统计）
galleryRoutes.delete('/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare(
    'SELECT id, author, visibility, thumb_key, original_key FROM media WHERE id = ?'
  )
    .bind(id)
    .first<{
      id: string;
      author: UserId;
      visibility: MediaVisibility;
      thumb_key: string | null;
      original_key: string;
    }>();

  if (!existing || (existing.visibility === 'private' && existing.author !== user.id)) {
    return c.json({ error: '未找到该媒体项' }, 404);
  }

  const keysToDelete = [existing.original_key];
  if (existing.thumb_key) keysToDelete.push(existing.thumb_key);

  try {
    await c.env.MEDIA_BUCKET.delete(keysToDelete);
  } catch (err) {
    console.error('[gallery] R2 delete warning:', err);
  }

  await c.env.DB.prepare('DELETE FROM media WHERE id = ?').bind(id).run();
  const r2Usage = await getR2UsageSummary(c.env.DB, c.env.R2_LIMIT_GB);

  return c.json({ ok: true, id, r2Usage });
});

// 仅本地开发且未配置 R2 S3 Secret 时启用：使用 Wrangler 本地 R2 binding 模拟直传与 Range 读取
galleryRoutes.put('/dev-object/:key', async (c) => {
  if (!c.get('isDevMock') || hasR2S3Credentials(c.env)) {
    return c.json({ error: 'Not Found' }, 404);
  }
  const key = decodeURIComponent(c.req.param('key'));
  if (!isSafeR2Key(key)) {
    return c.json({ error: 'Invalid object key' }, 400);
  }

  const contentType = c.req.header('Content-Type') || 'application/octet-stream';
  const arrayBuf = await c.req.arrayBuffer();
  await c.env.MEDIA_BUCKET.put(key, arrayBuf, {
    httpMetadata: { contentType }
  });

  return c.json({ ok: true, key, size: arrayBuf.byteLength });
});

galleryRoutes.get('/dev-object/:key', async (c) => {
  if (!c.get('isDevMock') || hasR2S3Credentials(c.env)) {
    return c.json({ error: 'Not Found' }, 404);
  }
  const key = decodeURIComponent(c.req.param('key'));
  if (!isSafeR2Key(key)) {
    return c.json({ error: 'Invalid object key' }, 400);
  }

  const rangeHeader = c.req.header('Range');
  const downloadName = c.req.query('download');
  const hasConditional = Boolean(
    !rangeHeader && !downloadName && (c.req.header('If-None-Match') || c.req.header('If-Modified-Since'))
  );
  const obj = await c.env.MEDIA_BUCKET.get(
    key,
    rangeHeader
      ? { range: c.req.raw.headers }
      : hasConditional
        ? { onlyIf: c.req.raw.headers }
        : undefined
  );
  if (!obj) {
    return c.json({ error: 'Object not found' }, 404);
  }

  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('Accept-Ranges', 'bytes');
  headers.set(
    'Cache-Control',
    downloadName ? 'private, max-age=3600' : 'private, max-age=86400, immutable'
  );
  if (obj.httpEtag) {
    headers.set('ETag', obj.httpEtag);
  }

  if (!('body' in obj) || !obj.body) {
    return new Response(null, { status: 304, headers });
  }

  if (downloadName) {
    headers.set(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(downloadName)}`
    );
  }

  if (rangeHeader && obj.range && 'offset' in obj.range && 'length' in obj.range) {
    const start = obj.range.offset ?? 0;
    const length = obj.range.length ?? obj.size - start;
    const end = start + length - 1;
    headers.set('Content-Range', `bytes ${start}-${end}/${obj.size}`);
    headers.set('Content-Length', String(length));
    return new Response(obj.body, { status: 206, headers });
  }

  headers.set('Content-Length', String(obj.size));
  return new Response(obj.body, { status: 200, headers });
});
