-- SakuraOS D1 初始化迁移脚本

-- 1. 全局键值对设置（恋爱时钟配置、微信推送通道与各事件开关）
CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

-- 2. 双人实时心情（固定 2 行：user_id = 'A' | 'B'）
CREATE TABLE IF NOT EXISTS moods (
  user_id TEXT PRIMARY KEY CHECK (user_id IN ('A', 'B')),
  emoji TEXT NOT NULL,
  label TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

-- 3. 「想对你说」留言表（支持悄悄封存、拆封状态与「收到啦 ♥」回应）
CREATE TABLE IF NOT EXISTS whispers (
  id TEXT PRIMARY KEY,
  author TEXT NOT NULL CHECK (author IN ('A', 'B')),
  content TEXT NOT NULL,
  sealed INTEGER NOT NULL DEFAULT 1,        -- 1=发送时封存，0=直接展示
  opened INTEGER NOT NULL DEFAULT 0,        -- 1=已拆封
  opened_at INTEGER,
  received_by TEXT NOT NULL DEFAULT '[]',   -- JSON 数组，如 '["B"]'
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_whispers_created ON whispers(created_at DESC);

-- 4. 「今天吃什么」候选池
CREATE TABLE IF NOT EXISTS foods (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_by TEXT NOT NULL CHECK (created_by IN ('A', 'B')),
  created_at INTEGER NOT NULL
);

-- 5. 媒体元数据表（R2 双轨存储核心：同时支撑相册、碎碎念配图、R2 空间精确统计）
CREATE TABLE IF NOT EXISTS media (
  id TEXT PRIMARY KEY,
  author TEXT NOT NULL CHECK (author IN ('A', 'B')),
  media_type TEXT NOT NULL CHECK (media_type IN ('photo', 'video')),
  title TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  taken_date TEXT NOT NULL,                 -- YYYY-MM-DD
  thumb_key TEXT,                           -- R2 key: thumbs/xxxx.webp（图片展示图或视频封面）
  thumb_size_bytes INTEGER NOT NULL DEFAULT 0,
  original_key TEXT NOT NULL,               -- R2 key: originals/xxxx.heic 或 videos/xxxx.mp4
  original_size_bytes INTEGER NOT NULL DEFAULT 0,
  mime_type TEXT NOT NULL,
  duration_sec INTEGER,                     -- 视频时长（秒）
  favorite INTEGER NOT NULL DEFAULT 0,      -- 是否加入精选集
  show_in_gallery INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_media_created ON media(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_media_type ON media(media_type);

-- 6. 碎碎念 / 共同日记
CREATE TABLE IF NOT EXISTS moments (
  id TEXT PRIMARY KEY,
  author TEXT NOT NULL CHECK (author IN ('A', 'B')),
  content TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  media_ids TEXT NOT NULL DEFAULT '[]',     -- JSON 数组，关联 media.id
  likes TEXT NOT NULL DEFAULT '[]',         -- JSON 数组，如 '["A","B"]'
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_moments_created ON moments(created_at DESC);

-- 7. 碎碎念评论
CREATE TABLE IF NOT EXISTS moment_comments (
  id TEXT PRIMARY KEY,
  moment_id TEXT NOT NULL,
  author TEXT NOT NULL CHECK (author IN ('A', 'B')),
  content TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (moment_id) REFERENCES moments(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_comments_moment ON moment_comments(moment_id, created_at ASC);

-- 8. 恋爱时间轴
CREATE TABLE IF NOT EXISTS timeline (
  id TEXT PRIMARY KEY,
  author TEXT NOT NULL CHECK (author IN ('A', 'B')),
  event_date TEXT NOT NULL,                 -- YYYY-MM-DD
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  tag TEXT NOT NULL DEFAULT '特别时刻',
  media_id TEXT,                            -- 可选关联封面媒体
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_timeline_date ON timeline(event_date DESC);

-- 9. 情侣清单（100件小事 / 探店打卡 / 旅行愿望）
CREATE TABLE IF NOT EXISTS bucket_items (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,                   -- '100件小事' | '探店打卡' | '旅行愿望'
  title TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  done_date TEXT,                           -- YYYY-MM-DD
  media_id TEXT,                            -- 可选打卡照片
  created_by TEXT NOT NULL CHECK (created_by IN ('A', 'B')),
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_bucket_created ON bucket_items(created_at DESC);

-- 初始化基础默认配置（幂等写入）
INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES
  ('anniversary', '{"startDateTime":"2025-04-18T20:00:00","nextTitle":"在一起两周年","nextDate":"2027-04-18"}', strftime('%s','now') * 1000),
  ('push_config', '{"channel":"pushplus","prefs":{"whisper":true,"mood":true,"journal":true,"gallery":true,"bucket":true}}', strftime('%s','now') * 1000);

INSERT OR IGNORE INTO moods (user_id, emoji, label, updated_at) VALUES
  ('A', '🍲', '想吃火锅', strftime('%s','now') * 1000),
  ('B', '🐟', '摸鱼中', strftime('%s','now') * 1000);

INSERT OR IGNORE INTO foods (id, name, created_by, created_at) VALUES
  ('food-1', '潮汕牛肉火锅', 'A', strftime('%s','now') * 1000),
  ('food-2', '日式豚骨拉面', 'B', strftime('%s','now') * 1000),
  ('food-3', '寿喜烧放题', 'A', strftime('%s','now') * 1000),
  ('food-4', '炭火厚切烤肉', 'B', strftime('%s','now') * 1000),
  ('food-5', '麻辣香锅', 'A', strftime('%s','now') * 1000),
  ('food-6', '泰式冬阴功', 'B', strftime('%s','now') * 1000),
  ('food-7', '在家煮番茄肥牛面', 'A', strftime('%s','now') * 1000),
  ('food-8', '顺德粥底火锅', 'B', strftime('%s','now') * 1000);
