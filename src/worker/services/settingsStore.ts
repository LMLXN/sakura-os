import type {
  AnniversaryConfig,
  BucketCategoryItem,
  PushConfig,
  UserAvatarEntry,
  UserAvatarsConfig,
  UserId
} from '../types';

export const DEFAULT_ANNIVERSARY: AnniversaryConfig = {
  startDateTime: '2025-04-18T20:00:00',
  nextTitle: '在一起两周年',
  nextDate: '2027-04-18'
};

export const BUCKET_CATEGORIES_KEY = 'bucket_categories';

export const DEFAULT_BUCKET_CATEGORIES: BucketCategoryItem[] = [
  { id: 'cat-100-things', name: '100件小事' },
  { id: 'cat-food-spots', name: '探店打卡' },
  { id: 'cat-travel', name: '旅行愿望' }
];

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

export function buildSetBucketCategoriesStmt(
  db: D1Database,
  categories: BucketCategoryItem[]
): D1PreparedStatement {
  const now = Date.now();
  return db
    .prepare(
      `INSERT INTO app_settings (key, value, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
    )
    .bind(BUCKET_CATEGORIES_KEY, JSON.stringify(categories), now);
}

function normalizeBucketCategories(raw: unknown): BucketCategoryItem[] {
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  const result: BucketCategoryItem[] = [];

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as { id?: unknown; name?: unknown };
    const id = typeof item.id === 'string' ? item.id.trim() : '';
    const name = typeof item.name === 'string' ? item.name.trim() : '';
    if (!id || !name || name === '全部') continue;
    if (seenIds.has(id) || seenNames.has(name)) continue;
    seenIds.add(id);
    seenNames.add(name);
    result.push({ id, name });
  }

  return result;
}

export async function getBucketCategories(db: D1Database): Promise<BucketCategoryItem[]> {
  const row = await db
    .prepare('SELECT value FROM app_settings WHERE key = ?')
    .bind(BUCKET_CATEGORIES_KEY)
    .first<{ value: string }>();

  if (!row) {
    return DEFAULT_BUCKET_CATEGORIES.map((c) => ({ ...c }));
  }

  try {
    const parsed = JSON.parse(row.value) as unknown;
    return normalizeBucketCategories(parsed);
  } catch {
    return DEFAULT_BUCKET_CATEGORIES.map((c) => ({ ...c }));
  }
}

export async function setBucketCategories(
  db: D1Database,
  categories: BucketCategoryItem[]
): Promise<void> {
  await setSettingJson(db, BUCKET_CATEGORIES_KEY, categories);
}

export const USER_AVATARS_KEY = 'user_avatars';

function isValidAvatarEntry(raw: unknown): raw is UserAvatarEntry {
  if (!raw || typeof raw !== 'object') return false;
  const entry = raw as Partial<UserAvatarEntry>;
  return (
    typeof entry.key === 'string' &&
    entry.key.trim().length > 0 &&
    typeof entry.mimeType === 'string' &&
    entry.mimeType.trim().length > 0 &&
    typeof entry.updatedAt === 'number' &&
    Number.isFinite(entry.updatedAt)
  );
}

export async function getUserAvatarsConfig(db: D1Database): Promise<UserAvatarsConfig> {
  const raw = await getSettingJson<Record<string, unknown>>(db, USER_AVATARS_KEY, {});
  const config: UserAvatarsConfig = {};
  if (raw && typeof raw === 'object') {
    if (isValidAvatarEntry(raw.A)) {
      config.A = {
        key: raw.A.key.trim(),
        mimeType: raw.A.mimeType.trim(),
        updatedAt: raw.A.updatedAt
      };
    }
    if (isValidAvatarEntry(raw.B)) {
      config.B = {
        key: raw.B.key.trim(),
        mimeType: raw.B.mimeType.trim(),
        updatedAt: raw.B.updatedAt
      };
    }
  }
  return config;
}

export async function setUserAvatarsConfig(
  db: D1Database,
  config: UserAvatarsConfig
): Promise<void> {
  await setSettingJson(db, USER_AVATARS_KEY, config);
}

export function buildAvatarUrl(userId: UserId, entry?: UserAvatarEntry | null): string | null {
  return entry?.key ? `/api/settings/avatar/${userId}?v=${entry.updatedAt}` : null;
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
