import { Hono } from 'hono';
import { type AppEnv, type UserId, buildUserProfile } from '../types';
import {
  R2_USAGE_SUMMARY_SQL,
  type R2UsageRawRow,
  buildAvatarUrl,
  formatR2UsageSummary,
  getBootstrapSettingKeys,
  getUnreadMomentsCount,
  parseBootstrapSettingsRows
} from '../services/settingsStore';
import { formatGalleryRow, type MediaRow } from './gallery';

interface MoodRow {
  user_id: UserId;
  emoji: string;
  label: string;
  updated_at: number;
}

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

interface FoodRow {
  id: string;
  name: string;
  created_by: UserId;
  created_at: number;
}

function safeParseStringArray(raw: string): UserId[] {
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

export const bootstrapRoutes = new Hono<AppEnv>();

bootstrapRoutes.get('/', async (c) => {
  const user = c.get('user');
  const isDevMock = c.get('isDevMock');
  const db = c.env.DB;
  const partnerId: UserId = user.id === 'A' ? 'B' : 'A';

  const settingKeys = getBootstrapSettingKeys(user.id);
  const settingPlaceholders = settingKeys.map(() => '?').join(',');

  // 通过 D1 batch 将原本 17 次串/并行独立查询收敛为 1 次数据库往返
  const [
    settingsRes,
    r2UsageRes,
    moodsRes,
    whispersRes,
    whispersCountRes,
    foodsRes,
    momentsCountRes,
    galleryCountRes,
    timelineCountRes,
    bucketStatsRes,
    recentPolaroidsRes
  ] = await db.batch([
    db
      .prepare(`SELECT key, value FROM app_settings WHERE key IN (${settingPlaceholders})`)
      .bind(...settingKeys),
    db.prepare(R2_USAGE_SUMMARY_SQL),
    db.prepare('SELECT user_id, emoji, label, updated_at FROM moods'),
    db.prepare(
      `SELECT id, author, content, sealed, opened, opened_at, received_by, created_at
       FROM whispers
       ORDER BY created_at DESC
       LIMIT 10`
    ),
    db.prepare('SELECT COUNT(*) AS count FROM whispers'),
    db.prepare('SELECT id, name, created_by, created_at FROM foods ORDER BY created_at ASC'),
    db.prepare('SELECT COUNT(*) AS count FROM moments'),
    db.prepare(
      "SELECT COUNT(*) AS count FROM media WHERE show_in_gallery = 1 AND visibility = 'shared'"
    ),
    db.prepare('SELECT COUNT(*) AS count FROM timeline'),
    db.prepare('SELECT COUNT(*) AS total, COALESCE(SUM(done), 0) AS done FROM bucket_items'),
    db.prepare(
      `SELECT id, author, media_type, title, location, taken_date,
              thumb_key, thumb_size_bytes, original_key, original_size_bytes,
              mime_type, duration_sec, favorite, show_in_gallery, visibility, created_at
       FROM media
       WHERE show_in_gallery = 1 AND visibility = 'shared' AND media_type = 'photo'
       ORDER BY created_at DESC
       LIMIT 3`
    )
  ]);

  const {
    anniversary,
    headerSlogans,
    moodPresets,
    pushConfig,
    avatarsConfig,
    nicknamesConfig,
    momentsWatermark
  } = parseBootstrapSettingsRows(
    (settingsRes.results || []) as Array<{ key: string; value: string }>,
    user.id
  );
  const r2Usage = formatR2UsageSummary(
    (r2UsageRes.results?.[0] as R2UsageRawRow | undefined) ?? null,
    c.env.R2_LIMIT_GB
  );
  const moodsRows = (moodsRes.results || []) as MoodRow[];
  const whispersRows = (whispersRes.results || []) as WhisperRow[];
  const whispersCountRow = whispersCountRes.results?.[0] as { count: number } | undefined;
  const foodsRows = (foodsRes.results || []) as FoodRow[];
  const momentsCountRow = momentsCountRes.results?.[0] as { count: number } | undefined;
  const galleryCountRow = galleryCountRes.results?.[0] as { count: number } | undefined;
  const timelineCountRow = timelineCountRes.results?.[0] as { count: number } | undefined;
  const bucketStatsRow = bucketStatsRes.results?.[0] as { total: number; done: number } | undefined;
  const recentPolaroidRows = (recentPolaroidsRes.results || []) as MediaRow[];

  const [momentsUnreadCount, recentPolaroids] = await Promise.all([
    getUnreadMomentsCount(db, user.id, momentsWatermark),
    Promise.all(recentPolaroidRows.map((row) => formatGalleryRow(c.env, row, isDevMock)))
  ]);

  const now = Date.now();
  const moods: Record<UserId, { emoji: string; label: string; updatedAt: number }> = {
    A: { emoji: '🍲', label: '想吃火锅', updatedAt: now },
    B: { emoji: '🐟', label: '摸鱼中', updatedAt: now }
  };

  for (const row of moodsRows) {
    if (row.user_id === 'A' || row.user_id === 'B') {
      moods[row.user_id] = {
        emoji: row.emoji,
        label: row.label,
        updatedAt: row.updated_at
      };
    }
  }

  const whispers = whispersRows.map((row) => ({
    id: row.id,
    author: row.author,
    content: row.content,
    sealed: row.sealed === 1,
    opened: row.opened === 1,
    openedAt: row.opened_at,
    receivedBy: safeParseStringArray(row.received_by),
    createdAt: row.created_at
  }));

  const foods = foodsRows.map((row) => ({
    id: row.id,
    name: row.name,
    createdBy: row.created_by,
    createdAt: row.created_at
  }));

  const userA = buildUserProfile(c.env, 'A', {
    sessionExp: user.id === 'A' ? user.sessionExp : undefined,
    avatarUrl: buildAvatarUrl('A', avatarsConfig.A),
    nicknames: nicknamesConfig
  });
  const userB = buildUserProfile(c.env, 'B', {
    sessionExp: user.id === 'B' ? user.sessionExp : undefined,
    avatarUrl: buildAvatarUrl('B', avatarsConfig.B),
    nicknames: nicknamesConfig
  });

  return c.json({
    user: user.id === 'A' ? userA : userB,
    partner: partnerId === 'A' ? userA : userB,
    users: { A: userA, B: userB },
    isDevMock,
    siteUrl: c.env.SITE_URL || '',
    r2BucketName: c.env.R2_BUCKET_NAME || 'sakura-os-media',
    anniversary,
    headerSlogans,
    moods,
    moodPresets,
    whispers,
    whispersTotal: Number(whispersCountRow?.count ?? whispers.length),
    foods,
    r2Usage,
    pushConfig,
    momentsCount: Number(momentsCountRow?.count ?? 0),
    momentsUnreadCount,
    momentsReadWatermark: momentsWatermark,
    galleryCount: Number(galleryCountRow?.count ?? 0),
    timelineCount: Number(timelineCountRow?.count ?? 0),
    bucketTotal: Number(bucketStatsRow?.total ?? 0),
    bucketDone: Number(bucketStatsRow?.done ?? 0),
    recentPolaroids
  });
});
