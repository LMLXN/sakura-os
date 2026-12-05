import { Hono } from 'hono';
import { type AppEnv, type UserId, buildUserProfile } from '../types';
import {
  buildAvatarUrl,
  getAnniversaryConfig,
  getHeaderSlogans,
  getMomentsUnreadState,
  getMoodPresets,
  getPushConfig,
  getR2UsageSummary,
  getUserAvatarsConfig,
  getUserNicknamesConfig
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

  const [
    anniversary,
    headerSlogans,
    moodPresets,
    pushConfig,
    r2Usage,
    avatarsConfig,
    nicknamesConfig,
    moodsResult,
    whispersResult,
    whispersCountRow,
    foodsResult,
    momentsCountRow,
    momentsUnreadState,
    galleryCountRow,
    timelineCountRow,
    bucketStatsRow,
    recentPolaroidsResult
  ] = await Promise.all([
    getAnniversaryConfig(db),
    getHeaderSlogans(db),
    getMoodPresets(db),
    getPushConfig(db),
    getR2UsageSummary(db, c.env.R2_LIMIT_GB),
    getUserAvatarsConfig(db),
    getUserNicknamesConfig(db),
    db.prepare('SELECT user_id, emoji, label, updated_at FROM moods').all<MoodRow>(),
    db
      .prepare(
        `SELECT id, author, content, sealed, opened, opened_at, received_by, created_at
         FROM whispers
         ORDER BY created_at DESC
         LIMIT 10`
      )
      .all<WhisperRow>(),
    db.prepare('SELECT COUNT(*) AS count FROM whispers').first<{ count: number }>(),
    db
      .prepare('SELECT id, name, created_by, created_at FROM foods ORDER BY created_at ASC')
      .all<FoodRow>(),
    db.prepare('SELECT COUNT(*) AS count FROM moments').first<{ count: number }>(),
    getMomentsUnreadState(db, user.id),
    db
      .prepare(
        "SELECT COUNT(*) AS count FROM media WHERE show_in_gallery = 1 AND visibility = 'shared'"
      )
      .first<{ count: number }>(),
    db.prepare('SELECT COUNT(*) AS count FROM timeline').first<{ count: number }>(),
    db
      .prepare(
        'SELECT COUNT(*) AS total, COALESCE(SUM(done), 0) AS done FROM bucket_items'
      )
      .first<{ total: number; done: number }>(),
    db
      .prepare(
        `SELECT id, author, media_type, title, location, taken_date,
                thumb_key, thumb_size_bytes, original_key, original_size_bytes,
                mime_type, duration_sec, favorite, show_in_gallery, visibility, created_at
         FROM media
         WHERE show_in_gallery = 1 AND visibility = 'shared' AND media_type = 'photo'
         ORDER BY created_at DESC
         LIMIT 3`
      )
      .all<MediaRow>()
  ]);

  const now = Date.now();
  const moods: Record<UserId, { emoji: string; label: string; updatedAt: number }> = {
    A: { emoji: '🍲', label: '想吃火锅', updatedAt: now },
    B: { emoji: '🐟', label: '摸鱼中', updatedAt: now }
  };

  for (const row of moodsResult.results || []) {
    if (row.user_id === 'A' || row.user_id === 'B') {
      moods[row.user_id] = {
        emoji: row.emoji,
        label: row.label,
        updatedAt: row.updated_at
      };
    }
  }

  const whispers = (whispersResult.results || []).map((row) => ({
    id: row.id,
    author: row.author,
    content: row.content,
    sealed: row.sealed === 1,
    opened: row.opened === 1,
    openedAt: row.opened_at,
    receivedBy: safeParseStringArray(row.received_by),
    createdAt: row.created_at
  }));

  const foods = (foodsResult.results || []).map((row) => ({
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

  const recentPolaroids = await Promise.all(
    (recentPolaroidsResult.results || []).map((row) => formatGalleryRow(c.env, row, isDevMock))
  );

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
    momentsUnreadCount: momentsUnreadState.unreadCount,
    momentsReadWatermark: momentsUnreadState.watermark,
    galleryCount: Number(galleryCountRow?.count ?? 0),
    timelineCount: Number(timelineCountRow?.count ?? 0),
    bucketTotal: Number(bucketStatsRow?.total ?? 0),
    bucketDone: Number(bucketStatsRow?.done ?? 0),
    recentPolaroids
  });
});
