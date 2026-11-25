-- ============================================================
-- 2026-11-25  版本迁移记录表 + 说课实训业务表
-- 适用：已存在或全新的 third_eye 数据库，可重复执行
-- ============================================================

USE third_eye;

-- 1. 数据库迁移版本记录表（解决 P0-4）
CREATE TABLE IF NOT EXISTS schema_migrations (
  version    VARCHAR(100) NOT NULL COMMENT '迁移脚本文件名',
  applied_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='数据库迁移版本记录';

-- 2. 说课实训提交表（解决 P0-1）
CREATE TABLE IF NOT EXISTS speaking_submissions (
  id               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id          BIGINT UNSIGNED NOT NULL,
  topic            VARCHAR(150)    NOT NULL COMMENT '说课主题',
  subject          VARCHAR(50)     NOT NULL COMMENT '学段学科',
  mentor           VARCHAR(60)     DEFAULT NULL COMMENT '指导教师',
  transcript_text  MEDIUMTEXT      DEFAULT NULL COMMENT '说课提纲或转写稿',
  video_name       VARCHAR(255)    DEFAULT NULL COMMENT '视频文件名',
  video_size_bytes BIGINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '视频文件大小（字节）',
  duration_seconds INT UNSIGNED    NOT NULL DEFAULT 0 COMMENT '视频时长（秒）',
  status           ENUM('pending','analyzing','completed','failed') NOT NULL DEFAULT 'completed',
  created_at       DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_speaking_user_time (user_id, created_at),
  CONSTRAINT fk_speaking_user FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='AI 说课实训提交记录';

-- 3. 说课五维评价报告表
CREATE TABLE IF NOT EXISTS speaking_reports (
  id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  submission_id  BIGINT UNSIGNED NOT NULL,
  rubric_version VARCHAR(20)     NOT NULL COMMENT '量表版本',
  total_score    DECIMAL(5,2)    DEFAULT NULL COMMENT '五维加权总分',
  level          VARCHAR(30)     DEFAULT NULL COMMENT '能力档位',
  dimensions     JSON            DEFAULT NULL COMMENT '五维得分与依据',
  suggestions    JSON            DEFAULT NULL COMMENT '改进建议',
  disclaimer     VARCHAR(255)    DEFAULT NULL COMMENT '评价口径说明',
  generated_at   DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_speaking_report_sub (submission_id),
  CONSTRAINT fk_speaking_report_sub FOREIGN KEY (submission_id)
    REFERENCES speaking_submissions (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='AI 说课五维评价报告';
