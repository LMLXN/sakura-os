import type {
  AnniversaryConfig,
  BucketCategoryItem,
  MoodPresetItem,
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

export const MOOD_PRESETS_KEY = 'mood_presets';

export const DEFAULT_MOOD_PRESETS: MoodPresetItem[] = [
  { id: 'mood-moyu', emoji: '🐟', label: '摸鱼中' },
  { id: 'mood-hotpot', emoji: '🍲', label: '想吃火锅' },
  { id: 'mood-cuddle', emoji: '🧸', label: '求贴贴' },
  { id: 'mood-energy', emoji: '✨', label: '元气满满' },
  { id: 'mood-miss', emoji: '💭', label: '想你啦' },
  { id: 'mood-music', emoji: '🎧', label: '在听歌' },
  { id: 'mood-sleep', emoji: '🌙', label: '准备睡了' }
];

function normalizeMoodPresets(raw: unknown): MoodPresetItem[] {
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const result: MoodPresetItem[] = [];

  for (let idx = 0; idx < raw.length; idx++) {
    const entry = raw[idx];
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as { id?: unknown; emoji?: unknown; label?: unknown };
    const emoji = typeof item.emoji === 'string' ? item.emoji.trim().slice(0, 16) : '';
    const label = typeof item.label === 'string' ? item.label.trim().slice(0, 12) : '';
    if (!emoji || !label) continue;

    let id = typeof item.id === 'string' ? item.id.trim().slice(0, 40) : '';
    if (!id || seenIds.has(id)) {
      id = `mood-${idx + 1}`;
      while (seenIds.has(id)) {
        id = `${id}-${result.length + 1}`;
      }
    }
    seenIds.add(id);
    result.push({ id, emoji, label });
    if (result.length >= 16) break;
  }

  return result;
}

export async function getMoodPresets(db: D1Database): Promise<MoodPresetItem[]> {
  const row = await db
    .prepare('SELECT value FROM app_settings WHERE key = ?')
    .bind(MOOD_PRESETS_KEY)
    .first<{ value: string }>();

  if (!row?.value) {
    return DEFAULT_MOOD_PRESETS.map((item) => ({ ...item }));
  }

  try {
    const parsed = JSON.parse(row.value) as unknown;
    const normalized = normalizeMoodPresets(parsed);
    return normalized.length > 0 ? normalized : DEFAULT_MOOD_PRESETS.map((item) => ({ ...item }));
  } catch {
    return DEFAULT_MOOD_PRESETS.map((item) => ({ ...item }));
  }
}

export async function setMoodPresets(
  db: D1Database,
  presets: MoodPresetItem[]
): Promise<MoodPresetItem[]> {
  const normalized = normalizeMoodPresets(presets);
  await setSettingJson(db, MOOD_PRESETS_KEY, normalized);
  return normalized;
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
