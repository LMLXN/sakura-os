-- 相册媒体可见性分区：shared（双方都可见，默认） / private（仅上传者本人可见）

ALTER TABLE media
  ADD COLUMN visibility TEXT NOT NULL DEFAULT 'shared'
  CHECK (visibility IN ('shared', 'private'));

CREATE INDEX IF NOT EXISTS idx_media_visibility_author
  ON media(visibility, author, created_at DESC);
