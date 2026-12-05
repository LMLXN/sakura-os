import { normalizeUserNicknamesConfig } from '../../shared/userNickname';
import type {
  AnniversaryConfig,
  BucketCategoryItem,
  HeaderSloganItem,
  MoodPresetItem,
  PushConfig,
  UserAvatarEntry,
  UserAvatarsConfig,
  UserId,
  UserNicknamesConfig
} from '../types';
import {
  type MomentsReadWatermark,
  clampWatermarkToServerLatest,
  mergeMomentsWatermark,
  normalizeMomentsWatermark
} from '../../shared/momentsUnread';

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

export const HEADER_SLOGANS_KEY = 'header_slogans';

export const DEFAULT_HEADER_SLOGANS: HeaderSloganItem[] = [
  { id: 'slogan-1', text: '有事好好说，情绪来了先抱抱再讲道理' },
  { id: 'slogan-2', text: '多看彼此的好，少计较一时的对错' },
  { id: 'slogan-3', text: '遇事站在一边，共同面对问题而不是彼此' },
  { id: 'slogan-4', text: '好好说话，就是给彼此最温柔的偏爱' },
  { id: 'slogan-5', text: '倾听比急着反驳更接近一颗心' },
  { id: 'slogan-6', text: '小事不较真，大事共商量，日子才长久' },
  { id: 'slogan-7', text: '别让一时的气话，伤了最爱你的人' },
  { id: 'slogan-8', text: '相爱是并肩同行，也是给彼此留一点温柔' },
  { id: 'slogan-9', text: '多一句谢谢和夸奖，爱意就会悄悄发芽' },
  { id: 'slogan-10', text: '吵架不过夜，委屈当面说，拥抱最解气' },
  { id: 'slogan-11', text: '懂比爱更难得，愿我们始终愿意了解彼此' },
  { id: 'slogan-12', text: '慢一点发脾气，快一点牵起对方的手' },
  { id: 'slogan-13', text: '凡事有交代，件件有着落，事事有回应' },
  { id: 'slogan-14', text: '最好的相处，是久处不厌，闲谈不烦' }
];

function cleanSloganText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const lines = raw
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean);
  if (lines.length === 0) return '';
  const joined = lines.length > 1 ? `${lines[0]}\n${lines.slice(1).join(' ')}` : lines[0];
  return joined.slice(0, 60).trim();
}

function normalizeHeaderSlogans(raw: unknown): HeaderSloganItem[] {
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const result: HeaderSloganItem[] = [];

  for (let idx = 0; idx < raw.length; idx++) {
    const entry = raw[idx];
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as { id?: unknown; text?: unknown; author?: unknown };
    const text = cleanSloganText(item.text);
    if (!text) continue;

    let id = typeof item.id === 'string' ? item.id.trim().slice(0, 48) : '';
    if (!id || seenIds.has(id)) {
      id = `slogan-${idx + 1}`;
      while (seenIds.has(id)) {
        id = `${id}-${result.length + 1}`;
      }
    }
    seenIds.add(id);

    const normalized: HeaderSloganItem = { id, text };
    if (item.author === 'A' || item.author === 'B') {
      normalized.author = item.author;
    }
    result.push(normalized);
    if (result.length >= 40) break;
  }

  return result;
}

export async function getHeaderSlogans(db: D1Database): Promise<HeaderSloganItem[]> {
  const row = await db
    .prepare('SELECT value FROM app_settings WHERE key = ?')
    .bind(HEADER_SLOGANS_KEY)
    .first<{ value: string }>();

  if (!row?.value) {
    return DEFAULT_HEADER_SLOGANS.map((item) => ({ ...item }));
  }

  try {
    const parsed = JSON.parse(row.value) as unknown;
    const normalized = normalizeHeaderSlogans(parsed);
    return normalized.length > 0 ? normalized : DEFAULT_HEADER_SLOGANS.map((item) => ({ ...item }));
  } catch {
    return DEFAULT_HEADER_SLOGANS.map((item) => ({ ...item }));
  }
}

export async function setHeaderSlogans(
  db: D1Database,
  slogans: HeaderSloganItem[]
): Promise<HeaderSloganItem[]> {
  const normalized = normalizeHeaderSlogans(slogans);
  const next = normalized.length > 0 ? normalized : DEFAULT_HEADER_SLOGANS.map((item) => ({ ...item }));
  await setSettingJson(db, HEADER_SLOGANS_KEY, next);
  return next;
}

export async function prependHeaderSlogan(
  db: D1Database,
  text: string,
  author: UserId
): Promise<{ item: HeaderSloganItem; slogans: HeaderSloganItem[] }> {
  const cleaned = cleanSloganText(text);
  const existing = await getHeaderSlogans(db);
  const item: HeaderSloganItem = {
    id: `slogan-${crypto.randomUUID().slice(0, 8)}`,
    text: cleaned,
    author
  };
  const next = normalizeHeaderSlogans([item, ...existing]);
  await setSettingJson(db, HEADER_SLOGANS_KEY, next);
  return { item, slogans: next };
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

export const USER_NICKNAMES_KEY = 'user_nicknames';

export async function getUserNicknamesConfig(db: D1Database): Promise<UserNicknamesConfig> {
  const raw = await getSettingJson<unknown>(db, USER_NICKNAMES_KEY, {});
  return normalizeUserNicknamesConfig(raw);
}

export async function setUserNicknamesConfig(
  db: D1Database,
  config: UserNicknamesConfig
): Promise<void> {
  await setSettingJson(db, USER_NICKNAMES_KEY, normalizeUserNicknamesConfig(config));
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

export const R2_USAGE_SUMMARY_SQL = `SELECT
         COALESCE(SUM(thumb_size_bytes), 0) AS thumb_bytes,
         COALESCE(SUM(CASE WHEN media_type = 'photo' THEN original_size_bytes ELSE 0 END), 0) AS original_photo_bytes,
         COALESCE(SUM(CASE WHEN media_type = 'video' THEN original_size_bytes ELSE 0 END), 0) AS video_bytes
       FROM media`;

export interface R2UsageRawRow {
  thumb_bytes: number;
  original_photo_bytes: number;
  video_bytes: number;
}

export function formatR2UsageSummary(
  row: R2UsageRawRow | null | undefined,
  limitGbStr?: string
): R2UsageSummary {
  const parsedLimit = Number(limitGbStr);
  const limitGb = Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : 10;

  return {
    thumbBytes: Number(row?.thumb_bytes ?? 0),
    originalPhotoBytes: Number(row?.original_photo_bytes ?? 0),
    videoBytes: Number(row?.video_bytes ?? 0),
    limitGb
  };
}

export async function getR2UsageSummary(db: D1Database, limitGbStr?: string): Promise<R2UsageSummary> {
  const row = await db.prepare(R2_USAGE_SUMMARY_SQL).first<R2UsageRawRow>();
  return formatR2UsageSummary(row, limitGbStr);
}

export interface BootstrapSettingsBundle {
  anniversary: AnniversaryConfig;
  headerSlogans: HeaderSloganItem[];
  moodPresets: MoodPresetItem[];
  pushConfig: PushConfig;
  avatarsConfig: UserAvatarsConfig;
  nicknamesConfig: UserNicknamesConfig;
  momentsWatermark: MomentsReadWatermark | null;
}

function safeParseJson(raw: string | undefined): unknown {
  if (!raw) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

export function getBootstrapSettingKeys(userId: UserId): string[] {
  return [
    'anniversary',
    HEADER_SLOGANS_KEY,
    MOOD_PRESETS_KEY,
    'push_config',
    USER_AVATARS_KEY,
    USER_NICKNAMES_KEY,
    getMomentsSeenKey(userId)
  ];
}

export function parseBootstrapSettingsRows(
  rows: Array<{ key: string; value: string }>,
  userId: UserId
): BootstrapSettingsBundle {
  const map = new Map<string, string>();
  for (const row of rows) {
    map.set(row.key, row.value);
  }

  const rawAnniv = (safeParseJson(map.get('anniversary')) ?? {}) as Partial<AnniversaryConfig>;
  const anniversary: AnniversaryConfig = {
    startDateTime: rawAnniv.startDateTime || DEFAULT_ANNIVERSARY.startDateTime,
    nextTitle: rawAnniv.nextTitle || DEFAULT_ANNIVERSARY.nextTitle,
    nextDate: rawAnniv.nextDate || DEFAULT_ANNIVERSARY.nextDate
  };

  const parsedSlogans = normalizeHeaderSlogans(safeParseJson(map.get(HEADER_SLOGANS_KEY)));
  const headerSlogans =
    parsedSlogans.length > 0 ? parsedSlogans : DEFAULT_HEADER_SLOGANS.map((item) => ({ ...item }));

  const parsedPresets = normalizeMoodPresets(safeParseJson(map.get(MOOD_PRESETS_KEY)));
  const moodPresets =
    parsedPresets.length > 0 ? parsedPresets : DEFAULT_MOOD_PRESETS.map((item) => ({ ...item }));

  const rawPush = (safeParseJson(map.get('push_config')) ?? {}) as Partial<PushConfig>;
  const pushConfig: PushConfig = {
    channel: rawPush.channel === 'wecom' ? 'wecom' : 'pushplus',
    wechatEnabled: rawPush.wechatEnabled ?? true,
    fcmEnabled: rawPush.fcmEnabled ?? true,
    ntfyEnabled: rawPush.ntfyEnabled ?? true,
    prefs: {
      whisper: rawPush.prefs?.whisper ?? true,
      mood: rawPush.prefs?.mood ?? true,
      journal: rawPush.prefs?.journal ?? true,
      gallery: rawPush.prefs?.gallery ?? true,
      bucket: rawPush.prefs?.bucket ?? true
    }
  };

  const rawAvatars = safeParseJson(map.get(USER_AVATARS_KEY)) as Record<string, unknown> | undefined;
  const avatarsConfig: UserAvatarsConfig = {};
  if (rawAvatars && typeof rawAvatars === 'object') {
    if (isValidAvatarEntry(rawAvatars.A)) {
      avatarsConfig.A = {
        key: rawAvatars.A.key.trim(),
        mimeType: rawAvatars.A.mimeType.trim(),
        updatedAt: rawAvatars.A.updatedAt
      };
    }
    if (isValidAvatarEntry(rawAvatars.B)) {
      avatarsConfig.B = {
        key: rawAvatars.B.key.trim(),
        mimeType: rawAvatars.B.mimeType.trim(),
        updatedAt: rawAvatars.B.updatedAt
      };
    }
  }

  const nicknamesConfig = normalizeUserNicknamesConfig(safeParseJson(map.get(USER_NICKNAMES_KEY)));

  const rawWatermark = safeParseJson(map.get(getMomentsSeenKey(userId)));
  const momentsWatermark = rawWatermark !== undefined ? normalizeMomentsWatermark(rawWatermark) : null;

  return {
    anniversary,
    headerSlogans,
    moodPresets,
    pushConfig,
    avatarsConfig,
    nicknamesConfig,
    momentsWatermark
  };
}

export function getMomentsSeenKey(userId: UserId): string {
  return `moments_seen_${userId}`;
}

export async function getMomentsReadWatermark(
  db: D1Database,
  userId: UserId
): Promise<MomentsReadWatermark | null> {
  const row = await db
    .prepare('SELECT value FROM app_settings WHERE key = ?')
    .bind(getMomentsSeenKey(userId))
    .first<{ value: string }>();

  if (!row?.value) return null;
  try {
    return normalizeMomentsWatermark(JSON.parse(row.value));
  } catch {
    return null;
  }
}

export async function getLatestPartnerMomentWatermark(
  db: D1Database,
  currentUser: UserId
): Promise<MomentsReadWatermark> {
  const maxRow = await db
    .prepare('SELECT MAX(created_at) AS max_created_at FROM moments WHERE author != ?')
    .bind(currentUser)
    .first<{ max_created_at: number | null }>();

  const rawMax = maxRow?.max_created_at;
  if (rawMax === null || rawMax === undefined || !Number.isFinite(Number(rawMax))) {
    return { lastSeenAt: 0, seenIdsAtTimestamp: [] };
  }

  const maxCreatedAt = Math.max(0, Math.floor(Number(rawMax)));
  const idRows = await db
    .prepare(
      'SELECT id FROM moments WHERE author != ? AND created_at = ? ORDER BY id ASC LIMIT 50'
    )
    .bind(currentUser, maxCreatedAt)
    .all<{ id: string }>();

  return normalizeMomentsWatermark({
    lastSeenAt: maxCreatedAt,
    seenIdsAtTimestamp: (idRows.results || []).map((r) => r.id)
  });
}

export async function getUnreadMomentsCount(
  db: D1Database,
  currentUser: UserId,
  watermark?: MomentsReadWatermark | null
): Promise<number> {
  const resolved =
    watermark === undefined ? await getMomentsReadWatermark(db, currentUser) : watermark;
  const w = normalizeMomentsWatermark(resolved);

  if (w.seenIdsAtTimestamp.length === 0) {
    const row = await db
      .prepare('SELECT COUNT(*) AS count FROM moments WHERE author != ? AND created_at >= ?')
      .bind(currentUser, w.lastSeenAt)
      .first<{ count: number }>();
    return Number(row?.count ?? 0);
  }

  const placeholders = w.seenIdsAtTimestamp.map(() => '?').join(',');
  const row = await db
    .prepare(
      `SELECT COUNT(*) AS count
       FROM moments
       WHERE author != ?
         AND (created_at > ? OR (created_at = ? AND id NOT IN (${placeholders})))`
    )
    .bind(currentUser, w.lastSeenAt, w.lastSeenAt, ...w.seenIdsAtTimestamp)
    .first<{ count: number }>();

  return Number(row?.count ?? 0);
}

export async function getMomentsUnreadState(
  db: D1Database,
  currentUser: UserId
): Promise<{ watermark: MomentsReadWatermark | null; unreadCount: number }> {
  const watermark = await getMomentsReadWatermark(db, currentUser);
  const unreadCount = await getUnreadMomentsCount(db, currentUser, watermark);
  return { watermark, unreadCount };
}

export async function advanceMomentsReadWatermark(
  db: D1Database,
  currentUser: UserId,
  incoming?: MomentsReadWatermark | null
): Promise<{ watermark: MomentsReadWatermark; unreadCount: number }> {
  const [existing, serverLatest] = await Promise.all([
    getMomentsReadWatermark(db, currentUser),
    getLatestPartnerMomentWatermark(db, currentUser)
  ]);

  const clamped = clampWatermarkToServerLatest(incoming, serverLatest);
  const next = mergeMomentsWatermark(existing, clamped);
  await setSettingJson(db, getMomentsSeenKey(currentUser), next);
  const unreadCount = await getUnreadMomentsCount(db, currentUser, next);
  return { watermark: next, unreadCount };
}
