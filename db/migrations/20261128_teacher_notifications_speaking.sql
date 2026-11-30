-- 第三只眼 · 指导教师评阅 + 真实站内通知 + 说课视频回放字段
-- 执行方式：cd backend && npm run migrate

-- 1. 说课提交表补充真实视频回放地址（幂等）
DROP PROCEDURE IF EXISTS add_speaking_video_url_col;
DELIMITER //
CREATE PROCEDURE add_speaking_video_url_col()
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = DATABASE()
       AND table_name = 'speaking_submissions'
       AND column_name = 'video_url'
  ) THEN
    ALTER TABLE speaking_submissions
      ADD COLUMN video_url VARCHAR(500) NULL AFTER video_size_bytes;
  END IF;
END //
DELIMITER ;
CALL add_speaking_video_url_col();
DROP PROCEDURE IF EXISTS add_speaking_video_url_col;

-- 2. 指导教师人工复核评语表（覆盖课堂评课 / 教案评价 / 说课实训）
CREATE TABLE IF NOT EXISTS teacher_feedbacks (
  id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  teacher_id     BIGINT UNSIGNED NOT NULL,
  student_id     BIGINT UNSIGNED NOT NULL,
  target_type    ENUM('observation_review','lesson_plan','speaking') NOT NULL,
  target_id      BIGINT UNSIGNED NOT NULL,
  score          TINYINT UNSIGNED NULL,
  comment        TEXT            NOT NULL,
  created_at     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_teacher_target (teacher_id, target_type, target_id),
  KEY idx_tf_target (target_type, target_id),
  KEY idx_tf_student (student_id, created_at),
  CONSTRAINT fk_tf_teacher FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_tf_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. 真实站内消息通知表
CREATE TABLE IF NOT EXISTS notifications (
  id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id        BIGINT UNSIGNED NOT NULL,
  kind           ENUM('teacher_feedback','report_ready','system','checkin') NOT NULL DEFAULT 'system',
  title          VARCHAR(150)    NOT NULL,
  body           VARCHAR(500)    NOT NULL,
  link_url       VARCHAR(255)    NULL,
  is_read        TINYINT(1)      NOT NULL DEFAULT 0,
  created_at     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_notif_user_read (user_id, is_read, created_at),
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
