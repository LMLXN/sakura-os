import type { AnniversaryConfig, PushConfig } from '../types';

export const DEFAULT_ANNIVERSARY: AnniversaryConfig = {
  startDateTime: '2025-04-18T20:00:00',
  nextTitle: '在一起两周年',
  nextDate: '2027-04-18'
};

export const DEFAULT_PUSH_CONFIG: PushConfig = {
  channel: 'pushplus',
  wechatEnabled: true,
  fcmEnabled: true,
  ntfyEnabled: true,
  prefs: {
    whisper: true,
    mood: true,
    journal: true,
    gallery: true,
    bucket: true
  }
};

export async function getSettingJson<T>(db: D1Database, key: string, fallback: T): Promise<T> {
  const row = await db
    .prepare('SELECT value FROM app_settings WHERE key = ?')
    .bind(key)
    .first<{ value: string }>();

  if (!row?.value) return fallback;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return fallback;
  }
}

export async function setSettingJson(db: D1Database, key: string, value: unknown): Promise<void> {
  const now = Date.now();
  await db
    .prepare(
      `INSERT INTO app_settings (key, value, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
    )
    .bind(key, JSON.stringify(value), now)
    .run();
}

export async function getAnniversaryConfig(db: D1Database): Promise<AnniversaryConfig> {
  const raw = await getSettingJson<Partial<AnniversaryConfig>>(
    db,
    'anniversary',
    DEFAULT_ANNIVERSARY
  );
  return {
    startDateTime: raw.startDateTime || DEFAULT_ANNIVERSARY.startDateTime,
    nextTitle: raw.nextTitle || DEFAULT_ANNIVERSARY.nextTitle,
    nextDate: raw.nextDate || DEFAULT_ANNIVERSARY.nextDate
  };
}

export async function getPushConfig(db: D1Database): Promise<PushConfig> {
  const raw = await getSettingJson<Partial<PushConfig>>(db, 'push_config', DEFAULT_PUSH_CONFIG);
  return {
    channel: raw.channel === 'wecom' ? 'wecom' : 'pushplus',
    wechatEnabled: raw.wechatEnabled ?? true,
    fcmEnabled: raw.fcmEnabled ?? true,
    ntfyEnabled: raw.ntfyEnabled ?? true,
    prefs: {
      whisper: raw.prefs?.whisper ?? true,
      mood: raw.prefs?.mood ?? true,
      journal: raw.prefs?.journal ?? true,
      gallery: raw.prefs?.gallery ?? true,
      bucket: raw.prefs?.bucket ?? true
    }
  };
}

export interface R2UsageSummary {
  thumbBytes: number;
  originalPhotoBytes: number;
  videoBytes: number;
  limitGb: number;
}

export async function getR2UsageSummary(db: D1Database, limitGbStr?: string): Promise<R2UsageSummary> {
  const row = await db
    .prepare(
      `SELECT
         COALESCE(SUM(thumb_size_bytes), 0) AS thumb_bytes,
         COALESCE(SUM(CASE WHEN media_type = 'photo' THEN original_size_bytes ELSE 0 END), 0) AS original_photo_bytes,
         COALESCE(SUM(CASE WHEN media_type = 'video' THEN original_size_bytes ELSE 0 END), 0) AS video_bytes
       FROM media`
    )
    .first<{
      thumb_bytes: number;
      original_photo_bytes: number;
      video_bytes: number;
    }>();

  const parsedLimit = Number(limitGbStr);
  const limitGb = Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : 10;

  return {
    thumbBytes: Number(row?.thumb_bytes ?? 0),
    originalPhotoBytes: Number(row?.original_photo_bytes ?? 0),
    videoBytes: Number(row?.video_bytes ?? 0),
    limitGb
  };
}
