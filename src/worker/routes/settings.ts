import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../types';
import { getPushConfig, setSettingJson } from '../services/settingsStore';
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

export const settingsRoutes = new Hono<AppEnv>();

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
  const config = await getPushConfig(c.env.DB);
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
    targetUser: user.name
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
  const registeredDeviceCount = await countUserDeviceTokens(c.env.DB, user.id);

  return c.json({
    userId: user.id,
    userName: user.name,
    ntfyServer,
    ntfyTopic,
    ntfyToken,
    hasFcmConfigured: isFcmConfigured(c.env),
    registeredDeviceCount
  });
});
