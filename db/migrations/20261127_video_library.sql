-- 第三只眼 · 教学视频素材库表
-- 执行方式：cd backend && npm run migrate

CREATE TABLE IF NOT EXISTS video_assets (
  id               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  title            VARCHAR(200)    NOT NULL,
  subject          VARCHAR(50)     NOT NULL DEFAULT '教育通识',
  grade_level      VARCHAR(50)     NOT NULL DEFAULT '中学',
  category         VARCHAR(50)     NOT NULL DEFAULT '教学法微课',
  description      TEXT            NULL,
  video_url        VARCHAR(500)    NOT NULL,
  poster_url       VARCHAR(500)    NULL,
  duration_seconds INT UNSIGNED    NOT NULL DEFAULT 0,
  file_size_bytes  BIGINT UNSIGNED NOT NULL DEFAULT 0,
  source_type      ENUM('builtin','upload','external') NOT NULL DEFAULT 'builtin',
  source_credit    VARCHAR(255)    NULL,
  status           ENUM('draft','published','archived') NOT NULL DEFAULT 'published',
  uploaded_by      BIGINT UNSIGNED NULL,
  created_at       DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_video_assets_status_subject (status, subject, category),
  KEY idx_video_assets_uploaded_by (uploaded_by),
  CONSTRAINT fk_video_assets_user FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
