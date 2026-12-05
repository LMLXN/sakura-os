import { Hono } from 'hono';
import { z } from 'zod';
import {
  mergeUserNicknameUpdate,
  resolveDefaultNickname,
  resolveUserNicknameProfile,
  validateNickname
} from '../../shared/userNickname';
import type { AppEnv, UserId } from '../types';
import {
  buildAvatarUrl,
  getHeaderSlogans,
  getPushConfig,
  getUserAvatarsConfig,
  getUserNicknamesConfig,
  prependHeaderSlogan,
  setHeaderSlogans,
  setSettingJson,
  setUserAvatarsConfig,
  setUserNicknamesConfig
} from '../services/settingsStore';
import { resolveNtfyTopic, sendWechatPush } from '../services/wechatPush';
import { countUserDeviceTokens, isFcmConfigured, upsertDeviceToken } from '../services/fcmPush';

const anniversarySchema = z.object({
  startDateTime: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/, '时间格式应为 YYYY-MM-DDTHH:mm:ss'),
  nextTitle: z.string().trim().min(1).max(40),
  nextDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, '日期格式应为 YYYY-MM-DD')
});

const pushConfigSchema = z.object({
  channel: z.enum(['pushplus', 'wecom']),
  wechatEnabled: z.boolean().default(true),
  fcmEnabled: z.boolean().default(true),
  ntfyEnabled: z.boolean().default(true),
  prefs: z.object({
    whisper: z.boolean(),
    mood: z.boolean(),
    journal: z.boolean(),
    gallery: z.boolean(),
    bucket: z.boolean()
  })
});

const fcmTokenSchema = z.object({
  token: z.string().trim().min(20).max(512),
  platform: z.enum(['android', 'ios']).default('android'),
  deviceName: z.string().trim().max(80).optional()
});

const headerSloganItemSchema = z.object({
  id: z.string().trim().max(48).optional(),
  text: z.string().trim().min(1, '句子不能为空').max(60, '单条句子最多 60 个字'),
  author: z.enum(['A', 'B']).optional()
});

const headerSlogansUpdateSchema = z.object({
  slogans: z
    .array(headerSloganItemSchema)
    .min(1, '至少保留 1 条句子')
    .max(40, '最多保存 40 条句子')
});

const addHeaderSloganSchema = z.object({
  text: z.string().trim().min(1, '请输入想写的句子').max(60, '单条句子最多 60 个字')
});

const MAX_AVATAR_BYTES = 4 * 1024 * 1024;

const AVATAR_MIME_TO_EXT: Record<string, string> = {
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/avif': 'avif'
};

function parseTargetUserId(raw: string): UserId | null {
  return raw === 'A' || raw === 'B' ? raw : null;
}

export const settingsRoutes = new Hono<AppEnv>();

// GET /api/settings/avatar/:userId - 读取指定用户自定义头像
settingsRoutes.get('/avatar/:userId', async (c) => {
  const targetId = parseTargetUserId(c.req.param('userId'));
  if (!targetId) {
    return c.json({ error: '无效的用户标识' }, 400);
  }

  const avatarsConfig = await getUserAvatarsConfig(c.env.DB);
  const entry = avatarsConfig[targetId];
  if (!entry) {
    return c.json({ error: '尚未设置自定义头像' }, 404);
  }

  const obj = await c.env.MEDIA_BUCKET.get(entry.key);
  if (!obj) {
    return c.json({ error: '头像资源不存在' }, 404);
  }

  return new Response(obj.body, {
    status: 200,
    headers: {
      'Content-Type': entry.mimeType || 'image/webp',
      'Cache-Control': 'private, max-age=31536000, immutable'
    }
  });
});

// POST /api/settings/avatar/:userId - 上传或替换指定用户头像（存入 R2 与 app_settings）
settingsRoutes.post('/avatar/:userId', async (c) => {
  const targetId = parseTargetUserId(c.req.param('userId'));
  if (!targetId) {
    return c.json({ error: '无效的用户标识' }, 400);
  }

  const formData = await c.req.formData().catch(() => null);
  const file = formData?.get('file');
  if (!(file instanceof File) || file.size <= 0) {
    return c.json({ error: '请选择要上传的头像图片' }, 400);
  }
  if (file.size > MAX_AVATAR_BYTES) {
    return c.json({ error: '头像图片不能超过 4MB' }, 400);
  }

  const normalizedMime = file.type.toLowerCase().split(';')[0]?.trim() || '';
  const ext = AVATAR_MIME_TO_EXT[normalizedMime];
  if (!ext) {
    return c.json({ error: '仅支持 WebP / JPG / PNG / GIF / AVIF 图片' }, 400);
  }

  const now = Date.now();
  const key = `avatars/${targetId}-${now}.${ext}`;
  const contentType = normalizedMime === 'image/jpg' ? 'image/jpeg' : normalizedMime;

  await c.env.MEDIA_BUCKET.put(key, await file.arrayBuffer(), {
    httpMetadata: { contentType }
  });

  const avatarsConfig = await getUserAvatarsConfig(c.env.DB);
  const prevKey = avatarsConfig[targetId]?.key;
  const nextEntry = { key, mimeType: contentType, updatedAt: now };
  const nextConfig = {
    ...avatarsConfig,
    [targetId]: nextEntry
  };

  await setUserAvatarsConfig(c.env.DB, nextConfig);

  if (prevKey && prevKey !== key) {
    try {
      await c.env.MEDIA_BUCKET.delete(prevKey);
    } catch (err) {
      console.error('[settings] failed to delete previous avatar:', err);
    }
  }

  return c.json({
    userId: targetId,
    avatarUrl: buildAvatarUrl(targetId, nextEntry)
  });
});

// DELETE /api/settings/avatar/:userId - 恢复指定用户默认头像
settingsRoutes.delete('/avatar/:userId', async (c) => {
  const targetId = parseTargetUserId(c.req.param('userId'));
  if (!targetId) {
    return c.json({ error: '无效的用户标识' }, 400);
  }

  const avatarsConfig = await getUserAvatarsConfig(c.env.DB);
  const prevKey = avatarsConfig[targetId]?.key;
  if (prevKey) {
    try {
      await c.env.MEDIA_BUCKET.delete(prevKey);
    } catch (err) {
      console.error('[settings] failed to delete avatar on reset:', err);
    }
  }

  const nextConfig = { ...avatarsConfig };
  delete nextConfig[targetId];
  await setUserAvatarsConfig(c.env.DB, nextConfig);

  return c.json({
    userId: targetId,
    avatarUrl: null
  });
});

// PUT /api/settings/nickname - 更新当前登录用户自己的自定义昵称（严禁越权修改伴侣昵称）
settingsRoutes.put('/nickname', async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return c.json({ error: '请输入有效的昵称' }, 400);
  }

  const payload = body as { userId?: unknown; nickname?: unknown };
  if (payload.userId !== undefined && payload.userId !== user.id) {
    return c.json({ error: '仅支持修改当前登录账号自己的昵称', code: 'FORBIDDEN' }, 403);
  }

  const check = validateNickname(payload.nickname);
  if (!check.ok) {
    return c.json({ error: check.error }, 400);
  }

  const envName = user.id === 'A' ? c.env.USER_A_NAME : c.env.USER_B_NAME;
  const defaultName = resolveDefaultNickname(user.id, envName);
  const current = await getUserNicknamesConfig(c.env.DB);
  const nextConfig = mergeUserNicknameUpdate(current, user.id, check.value, defaultName);
  await setUserNicknamesConfig(c.env.DB, nextConfig);

  const resolved = resolveUserNicknameProfile(user.id, nextConfig, envName);
  return c.json({
    userId: user.id,
    ...resolved
  });
});

// DELETE /api/settings/nickname - 恢复当前登录用户自己的默认昵称
settingsRoutes.delete('/nickname', async (c) => {
  const user = c.get('user');
  const queryTarget = c.req.query('userId');
  const body = await c.req.json().catch(() => null);
  const bodyTarget =
    body && typeof body === 'object' ? (body as { userId?: unknown }).userId : undefined;
  if (
    (queryTarget !== undefined && queryTarget !== user.id) ||
    (bodyTarget !== undefined && bodyTarget !== user.id)
  ) {
    return c.json({ error: '仅支持恢复当前登录账号自己的昵称', code: 'FORBIDDEN' }, 403);
  }

  const envName = user.id === 'A' ? c.env.USER_A_NAME : c.env.USER_B_NAME;
  const current = await getUserNicknamesConfig(c.env.DB);
  const nextConfig = mergeUserNicknameUpdate(current, user.id, null);
  await setUserNicknamesConfig(c.env.DB, nextConfig);

  const resolved = resolveUserNicknameProfile(user.id, nextConfig, envName);
  return c.json({
    userId: user.id,
    ...resolved
  });
});

// PUT /api/settings/anniversary - 更新恋爱时钟与下一纪念日
settingsRoutes.put('/anniversary', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = anniversarySchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message || '纪念日参数不合法' }, 400);
  }

  const startDateTime =
    parsed.data.startDateTime.length === 16
      ? `${parsed.data.startDateTime}:00`
      : parsed.data.startDateTime;

  const value = {
    startDateTime,
    nextTitle: parsed.data.nextTitle,
    nextDate: parsed.data.nextDate
  };

  await setSettingJson(c.env.DB, 'anniversary', value);
  return c.json(value);
});

// GET /api/settings/slogans - 读取顶部开头展示的自定义/精选句子列表
settingsRoutes.get('/slogans', async (c) => {
  const slogans = await getHeaderSlogans(c.env.DB);
  return c.json({ slogans });
});

// POST /api/settings/slogans - 随时新增一条顶部自定义句子（置顶展示，避免覆盖对方新增内容）
settingsRoutes.post('/slogans', async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => null);
  const parsed = addHeaderSloganSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message || '句子格式不合法' }, 400);
  }

  const result = await prependHeaderSlogan(c.env.DB, parsed.data.text, user.id);
  return c.json(result, 201);
});

// PUT /api/settings/slogans - 批量保存顶部句子列表（支持编辑、删除、排序与恢复默认）
settingsRoutes.put('/slogans', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = headerSlogansUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message || '句子列表格式不合法' }, 400);
  }

  const slogans = await setHeaderSlogans(
    c.env.DB,
    parsed.data.slogans.map((item, idx) => ({
      id: item.id || `slogan-${idx + 1}`,
      text: item.text,
      author: item.author
    }))
  );
  return c.json({ slogans });
});

// PUT /api/settings/push - 保存微信推送通道与事件开关
settingsRoutes.put('/push', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = pushConfigSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: '推送配置格式不正确' }, 400);
  }

  await setSettingJson(c.env.DB, 'push_config', parsed.data);
  return c.json(parsed.data);
});

// POST /api/settings/test-push - 向当前操作者本人发送测试推送
settingsRoutes.post('/test-push', async (c) => {
  const user = c.get('user');
  const [config, nicknames] = await Promise.all([
    getPushConfig(c.env.DB),
    getUserNicknamesConfig(c.env.DB).catch(() => ({}))
  ]);
  const envName = user.id === 'A' ? c.env.USER_A_NAME : c.env.USER_B_NAME;
  const resolvedName = resolveUserNicknameProfile(user.id, nicknames, envName).name;
  const result = await sendWechatPush(c.env, {
    eventType: 'test',
    actorId: user.id,
    message: '测试推送正常：SakuraOS 提醒已连通 💌',
    configOverride: config
  });

  return c.json({
    ok: result.sent,
    channel: result.channel,
    skippedReason: result.skippedReason ?? null,
    results: result.results,
    targetUser: resolvedName
  });
});

// POST /api/settings/push/fcm-token - 原生 App 自动登记当前用户的 FCM Token
settingsRoutes.post('/push/fcm-token', async (c) => {
  const user = c.get('user');
  const body = await c.req.json().catch(() => null);
  const parsed = fcmTokenSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'FCM Token 格式无效' }, 400);
  }

  await upsertDeviceToken(c.env.DB, {
    userId: user.id,
    token: parsed.data.token,
    platform: parsed.data.platform,
    deviceName: parsed.data.deviceName
  });

  const registeredDeviceCount = await countUserDeviceTokens(c.env.DB, user.id);
  return c.json({
    ok: true,
    userId: user.id,
    registeredDeviceCount
  });
});

// GET /api/settings/push/native-config - 为已鉴权的原生 App 返回专属推送保活配置
settingsRoutes.get('/push/native-config', async (c) => {
  const user = c.get('user');
  const ntfyServer = (c.env.NTFY_SERVER || 'https://ntfy.sh').trim().replace(/\/+$/, '');
  const ntfyTopic = resolveNtfyTopic(c.env, user.id)?.trim() || '';
  const ntfyToken = c.env.NTFY_TOKEN?.trim() || '';
  const [registeredDeviceCount, nicknames] = await Promise.all([
    countUserDeviceTokens(c.env.DB, user.id),
    getUserNicknamesConfig(c.env.DB).catch(() => ({}))
  ]);
  const envName = user.id === 'A' ? c.env.USER_A_NAME : c.env.USER_B_NAME;
  const resolvedName = resolveUserNicknameProfile(user.id, nicknames, envName).name;

  return c.json({
    userId: user.id,
    userName: resolvedName,
    ntfyServer,
    ntfyTopic,
    ntfyToken,
    hasFcmConfigured: isFcmConfigured(c.env),
    registeredDeviceCount
  });
});
