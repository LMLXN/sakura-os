import { resolveUserNicknameProfile } from '../../shared/userNickname';
import type { Env, PushConfig, PushEventType, UserId } from '../types';
import { getPushConfig, getUserNicknamesConfig } from './settingsStore';
import { sendFcmToUser } from './fcmPush';

export interface ChannelPushResult {
  channel: string;
  enabled: boolean;
  sent: boolean;
  skippedReason?: string;
}

export interface WechatPushResult {
  sent: boolean;
  channel: string;
  skippedReason?: string;
  results: ChannelPushResult[];
}

function getPartnerId(userId: UserId): UserId {
  return userId === 'A' ? 'B' : 'A';
}

async function resolveActorName(env: Env, userId: UserId): Promise<string> {
  const nicknames = await getUserNicknamesConfig(env.DB).catch(() => ({}));
  const envName = userId === 'A' ? env.USER_A_NAME : env.USER_B_NAME;
  return resolveUserNicknameProfile(userId, nicknames, envName).name;
}

function resolvePushPlusToken(env: Env, targetUserId: UserId): string | undefined {
  return targetUserId === 'A' ? env.PUSHPLUS_TOKEN_A : env.PUSHPLUS_TOKEN_B;
}

export function resolveNtfyTopic(env: Env, targetUserId: UserId): string | undefined {
  return targetUserId === 'A' ? env.NTFY_TOPIC_A : env.NTFY_TOPIC_B;
}

async function sendWechatChannel(
  env: Env,
  config: PushConfig,
  actorName: string,
  targetId: UserId,
  message: string
): Promise<ChannelPushResult> {
  if (!config.wechatEnabled) {
    return {
      channel: config.channel,
      enabled: false,
      sent: false,
      skippedReason: 'disabled_by_user'
    };
  }

  const siteUrl = (env.SITE_URL || '').trim();
  const linkSuffix = siteUrl ? `\n\n打开 SakuraOS：${siteUrl}` : '';

  try {
    if (config.channel === 'wecom') {
      const webhookUrl = env.WECOM_WEBHOOK_URL?.trim();
      if (!webhookUrl) {
        return {
          channel: 'wecom',
          enabled: true,
          sent: false,
          skippedReason: 'missing_wecom_webhook'
        };
      }

      const mdContent = `**SakuraOS 提醒**\n> **${actorName}** ${message}${
        siteUrl ? `\n\n[打开 SakuraOS](${siteUrl})` : ''
      }`;

      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          msgtype: 'markdown',
          markdown: { content: mdContent }
        })
      });

      if (!res.ok) {
        console.error('[push] wecom failed:', res.status);
        return { channel: 'wecom', enabled: true, sent: false, skippedReason: `http_${res.status}` };
      }

      return { channel: 'wecom', enabled: true, sent: true };
    }

    // PushPlus
    const token = resolvePushPlusToken(env, targetId)?.trim();
    if (!token) {
      return {
        channel: 'pushplus',
        enabled: true,
        sent: false,
        skippedReason: 'missing_pushplus_token'
      };
    }

    const body: Record<string, string> = {
      token,
      title: 'SakuraOS 提醒',
      content: `${actorName} ${message}${linkSuffix}`,
      template: 'txt'
    };

    if (env.PUSHPLUS_TOPIC?.trim()) {
      body.topic = env.PUSHPLUS_TOPIC.trim();
    }

    const res = await fetch('https://www.pushplus.plus/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    if (!res.ok) {
      console.error('[push] pushplus failed:', res.status);
      return {
        channel: 'pushplus',
        enabled: true,
        sent: false,
        skippedReason: `http_${res.status}`
      };
    }

    const resJson = (await res.json().catch(() => null)) as { code?: number; msg?: string } | null;
    if (resJson && typeof resJson.code === 'number' && resJson.code !== 200) {
      console.error('[push] pushplus api error:', resJson.code, resJson.msg);
      return {
        channel: 'pushplus',
        enabled: true,
        sent: false,
        skippedReason: `api_${resJson.code}`
      };
    }

    return { channel: 'pushplus', enabled: true, sent: true };
  } catch (err) {
    console.error('[push] wechat error:', err);
    return {
      channel: config.channel,
      enabled: true,
      sent: false,
      skippedReason: 'network_error'
    };
  }
}

async function sendNtfyChannel(
  env: Env,
  config: PushConfig,
  actorName: string,
  targetId: UserId,
  message: string
): Promise<ChannelPushResult> {
  if (!config.ntfyEnabled) {
    return {
      channel: 'ntfy',
      enabled: false,
      sent: false,
      skippedReason: 'disabled_by_user'
    };
  }

  const topic = resolveNtfyTopic(env, targetId)?.trim();
  if (!topic) {
    return {
      channel: 'ntfy',
      enabled: true,
      sent: false,
      skippedReason: 'missing_ntfy_topic'
    };
  }

  const server = (env.NTFY_SERVER || 'https://ntfy.sh').trim().replace(/\/+$/, '');
  const siteUrl = (env.SITE_URL || '').trim();

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json; charset=utf-8'
    };
    if (env.NTFY_TOKEN?.trim()) {
      headers.Authorization = `Bearer ${env.NTFY_TOKEN.trim()}`;
    }

    // 使用 ntfy JSON 发布接口，原生完整支持中文标题、Emoji、SakuraOS 图标与点击直达链接
    const cleanSiteUrl = siteUrl.replace(/\/+$/, '');
    const payload: Record<string, unknown> = {
      topic,
      title: 'SakuraOS 提醒',
      message: `${actorName} ${message}`,
      tags: ['cherry_blossom', 'heart'],
      priority: 4
    };
    if (cleanSiteUrl) {
      payload.click = cleanSiteUrl;
      payload.icon = `${cleanSiteUrl}/icons/icon-192.png`;
    }

    let res = await fetch(server, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload)
    });

    // 偶发 429 限流时短退避重试一次
    if (res.status === 429) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      res = await fetch(server, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });
    }

    if (!res.ok) {
      console.error('[push] ntfy failed:', res.status);
      return { channel: 'ntfy', enabled: true, sent: false, skippedReason: `http_${res.status}` };
    }

    return { channel: 'ntfy', enabled: true, sent: true };
  } catch (err) {
    console.error('[push] ntfy error:', err);
    return { channel: 'ntfy', enabled: true, sent: false, skippedReason: 'network_error' };
  }
}

async function sendFcmChannel(
  env: Env,
  config: PushConfig,
  actorName: string,
  targetId: UserId,
  eventType: PushEventType | 'test',
  message: string,
  msgId: string
): Promise<ChannelPushResult> {
  if (!config.fcmEnabled) {
    return {
      channel: 'fcm',
      enabled: false,
      sent: false,
      skippedReason: 'disabled_by_user'
    };
  }

  const cleanSiteUrl = (env.SITE_URL || '').trim().replace(/\/+$/, '');
  const outcome = await sendFcmToUser(env, {
    targetId,
    msgId,
    title: 'SakuraOS 提醒',
    body: `${actorName} ${message}`,
    eventType,
    clickUrl: cleanSiteUrl || 'https://weiwei-lm-space.de5.net'
  });

  return {
    channel: 'fcm',
    enabled: true,
    sent: outcome.sent,
    skippedReason: outcome.skippedReason
  };
}

/**
 * 异步触发三通道推送（支持微信 PushPlus/企业微信 + 原生 App FCM + 国内直连 ntfy 并行送达）
 * 内部吞掉所有异常，确保绝不影响主接口响应
 */
export async function sendWechatPush(
  env: Env,
  params: {
    eventType: PushEventType | 'test';
    actorId: UserId;
    message: string;
    configOverride?: PushConfig;
  }
): Promise<WechatPushResult> {
  if (env.LOCAL_PREVIEW === '1') {
    return { sent: false, channel: 'local', skippedReason: 'local_preview', results: [] };
  }

  try {
    const config = params.configOverride ?? (await getPushConfig(env.DB));

    if (params.eventType !== 'test' && !config.prefs[params.eventType]) {
      return {
        sent: false,
        channel: config.channel,
        skippedReason: 'disabled_by_user',
        results: []
      };
    }

    const actorName = await resolveActorName(env, params.actorId);
    // 业务操作推给伴侣，测试推送发给当前操作者本人
    const targetId = params.eventType === 'test' ? params.actorId : getPartnerId(params.actorId);
    const msgId = crypto.randomUUID();

    const results = await Promise.all([
      sendWechatChannel(env, config, actorName, targetId, params.message),
      sendFcmChannel(env, config, actorName, targetId, params.eventType, params.message, msgId),
      sendNtfyChannel(env, config, actorName, targetId, params.message)
    ]);

    const sentChannels = results.filter((r) => r.sent).map((r) => r.channel);
    const firstSkip = results.find((r) => r.enabled && !r.sent)?.skippedReason;

    return {
      sent: sentChannels.length > 0,
      channel: sentChannels.join('+') || config.channel,
      skippedReason: sentChannels.length > 0 ? undefined : firstSkip || 'all_disabled',
      results
    };
  } catch (err) {
    console.error('[push] unexpected error:', err);
    return { sent: false, channel: 'unknown', skippedReason: 'network_error', results: [] };
  }
}
