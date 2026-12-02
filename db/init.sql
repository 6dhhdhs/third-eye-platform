-- ============================================================
-- 信师通（InfoTeach）· 大学生信息技术教资智能备考平台
-- 数据库初始化脚本（MySQL 8.0+ / utf8mb4 / 15 张核心表）
-- ============================================================

CREATE DATABASE IF NOT EXISTS infoteach
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE infoteach;

SET NAMES utf8mb4;

-- 1. 用户（含备考学段与目标考期）
CREATE TABLE IF NOT EXISTS users (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  username      VARCHAR(50)     NOT NULL,
  password_hash VARCHAR(255)    NOT NULL,
  nickname      VARCHAR(50)     NOT NULL,
  gender        ENUM('female','male','other','undisclosed') NOT NULL DEFAULT 'undisclosed',
  age           TINYINT UNSIGNED DEFAULT NULL,
  bio           VARCHAR(200)    DEFAULT NULL,
  email         VARCHAR(120)    NOT NULL,
  role          ENUM('student','teacher','admin') NOT NULL DEFAULT 'student',
  exam_stage    VARCHAR(20)     NOT NULL DEFAULT '高中' COMMENT '报考学段：固定为高中信息技术教资',
  exam_date     DATE            DEFAULT NULL            COMMENT '目标考试日期',
  timezone      VARCHAR(50)     NOT NULL DEFAULT 'Asia/Shanghai',
  avatar_url    VARCHAR(255)    DEFAULT NULL,
  status        ENUM('active','disabled') NOT NULL DEFAULT 'active',
  created_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_users_username (username),
  UNIQUE KEY uk_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户表';

-- 2. 考点微课
CREATE TABLE IF NOT EXISTS courses (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  title      VARCHAR(150)    NOT NULL,
  subject    VARCHAR(40)     NOT NULL COMMENT '分类：科一·综合素质 / 科二·教育知识与能力 / 科三·学科知识 / 科三·教学设计与案例 / 面试·无生试讲与结构化',
  category   VARCHAR(20)     NOT NULL DEFAULT '必修' COMMENT '必修 / 专项 / 示范课',
  summary    TEXT            DEFAULT NULL,
  cover_url  VARCHAR(255)    DEFAULT NULL,
  status     ENUM('draft','published','archived') NOT NULL DEFAULT 'published',
  created_at DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_courses_subject (subject)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='考点微课';

-- 3. 微课章节
CREATE TABLE IF NOT EXISTS lessons (
  id               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  course_id        BIGINT UNSIGNED NOT NULL,
  title            VARCHAR(150)    NOT NULL,
  video_url        VARCHAR(500)    DEFAULT NULL,
  duration_seconds INT UNSIGNED    NOT NULL DEFAULT 0,
  sort_order       INT             NOT NULL DEFAULT 0,
  created_at       DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_lessons_course (course_id, sort_order),
  CONSTRAINT fk_lessons_course FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='微课章节';

-- 4. 微课学习进度
CREATE TABLE IF NOT EXISTS learning_progress (
  user_id               BIGINT UNSIGNED NOT NULL,
  lesson_id             BIGINT UNSIGNED NOT NULL,
  watched_seconds       INT UNSIGNED    NOT NULL DEFAULT 0,
  last_position_seconds INT UNSIGNED    NOT NULL DEFAULT 0,
  status                ENUM('not_started','in_progress','completed') NOT NULL DEFAULT 'not_started',
  updated_at            DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, lesson_id),
  CONSTRAINT fk_progress_user   FOREIGN KEY (user_id)   REFERENCES users (id)   ON DELETE CASCADE,
  CONSTRAINT fk_progress_lesson FOREIGN KEY (lesson_id) REFERENCES lessons (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='微课学习进度';

-- 5. 有效学习事件（支撑四选一每日打卡）
CREATE TABLE IF NOT EXISTS learning_events (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id         BIGINT UNSIGNED NOT NULL,
  kind            ENUM('course_watch','quiz_submit','plan_review_submit','speaking_submit') NOT NULL,
  ref_type        VARCHAR(30)     DEFAULT NULL,
  ref_id          BIGINT UNSIGNED DEFAULT NULL,
  detail          JSON            DEFAULT NULL,
  client_event_id CHAR(36)        DEFAULT NULL,
  occurred_at     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_events_user_client (user_id, client_event_id),
  KEY idx_events_user_time (user_id, occurred_at),
  KEY idx_events_kind (kind),
  CONSTRAINT fk_events_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='有效学习行为';

-- 6. 每日备考打卡
CREATE TABLE IF NOT EXISTS daily_checkins (
  id                  BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id             BIGINT UNSIGNED NOT NULL,
  local_date          DATE            NOT NULL,
  qualifying_event_id BIGINT UNSIGNED DEFAULT NULL,
  checked_at          DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_checkins_user_date (user_id, local_date),
  CONSTRAINT fk_checkins_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='每日打卡';

-- 7. 全科真题题库（科一/科二/科三）
CREATE TABLE IF NOT EXISTS quiz_questions (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  subject      VARCHAR(30)     NOT NULL DEFAULT '科三' COMMENT '科目：科一 / 科二 / 科三',
  stage        VARCHAR(20)     NOT NULL DEFAULT '高中' COMMENT '固定学段：高中',
  module       VARCHAR(40)     NOT NULL COMMENT '所属考纲模块',
  q_type       ENUM('single','judge','short','case','essay') NOT NULL DEFAULT 'single' COMMENT 'single单选/judge辨析/short简答/case材料案例/essay写作',
  stem         TEXT            NOT NULL COMMENT '题干',
  options_json JSON            DEFAULT NULL COMMENT '单选题选项数组 ["A. ...","B. ..."]',
  answer       TEXT            NOT NULL COMMENT '标准答案（单选为A/B/C/D，主观为得分要点）',
  analysis     TEXT            NOT NULL COMMENT '考点解析',
  difficulty   TINYINT UNSIGNED NOT NULL DEFAULT 2 COMMENT '1基础 2中等 3拔高',
  status       ENUM('published','draft') NOT NULL DEFAULT 'published',
  created_at   DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_quiz_q_filter (stage, module, q_type, status),
  KEY idx_quiz_q_subject (subject, module, q_type, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='全科真题题库';

-- 8. 刷题作答记录
CREATE TABLE IF NOT EXISTS quiz_attempts (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id       BIGINT UNSIGNED NOT NULL,
  subject       VARCHAR(30)     NOT NULL DEFAULT '科三' COMMENT '科目：科一 / 科二 / 科三 / 全部',
  stage         VARCHAR(20)     NOT NULL DEFAULT '高中',
  module        VARCHAR(40)     NOT NULL DEFAULT '全部',
  total_count   INT UNSIGNED    NOT NULL DEFAULT 0,
  correct_count INT UNSIGNED    NOT NULL DEFAULT 0,
  accuracy      DECIMAL(5,2)    NOT NULL DEFAULT 0,
  answers_json  JSON            DEFAULT NULL,
  created_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_quiz_attempts_user (user_id, created_at),
  CONSTRAINT fk_quiz_attempts_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='刷题作答记录';

-- 9. 自动错题本（核心新增）
CREATE TABLE IF NOT EXISTS quiz_wrong_books (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     BIGINT UNSIGNED NOT NULL,
  question_id BIGINT UNSIGNED NOT NULL,
  wrong_count INT UNSIGNED    NOT NULL DEFAULT 1,
  last_answer VARCHAR(500)    DEFAULT NULL,
  is_mastered TINYINT(1)      NOT NULL DEFAULT 0,
  updated_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_wrong_user_q (user_id, question_id),
  CONSTRAINT fk_wrong_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_wrong_q    FOREIGN KEY (question_id) REFERENCES quiz_questions (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='自动错题本';

-- 10. 教案提交（多版本）
CREATE TABLE IF NOT EXISTS lesson_plan_submissions (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id            BIGINT UNSIGNED NOT NULL,
  prev_submission_id BIGINT UNSIGNED DEFAULT NULL,
  version            INT UNSIGNED    NOT NULL DEFAULT 1,
  grade           VARCHAR(30)     NOT NULL DEFAULT '高中',
  subject         VARCHAR(50)     NOT NULL DEFAULT '信息技术',
  plan_title      VARCHAR(150)    NOT NULL,
  lesson_title    VARCHAR(150)    NOT NULL,
  concern         TEXT            DEFAULT NULL,
  input_mode      ENUM('paste','upload') NOT NULL DEFAULT 'paste',
  text_content    MEDIUMTEXT      DEFAULT NULL,
  file_name       VARCHAR(255)    DEFAULT NULL,
  file_path       VARCHAR(500)    DEFAULT NULL,
  file_size_bytes INT UNSIGNED    DEFAULT NULL,
  char_count      INT UNSIGNED    NOT NULL DEFAULT 0,
  self_reflection TEXT            DEFAULT NULL,
  status          ENUM('pending','analyzing','completed','failed') NOT NULL DEFAULT 'pending',
  error_message   VARCHAR(255)    DEFAULT NULL,
  created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_plan_user (user_id, created_at),
  CONSTRAINT fk_plan_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='教案提交';

-- 11. 教案六维批改报告
CREATE TABLE IF NOT EXISTS lesson_plan_reports (
  id                BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  submission_id     BIGINT UNSIGNED NOT NULL,
  status            VARCHAR(20)     NOT NULL DEFAULT 'completed',
  rubric_version    VARCHAR(40)     NOT NULL DEFAULT 'it-ntce-v1',
  total_score       DECIMAL(5,2)    DEFAULT NULL,
  dimension_results JSON            NOT NULL,
  text_evidence     JSON            DEFAULT NULL,
  missing_items     JSON            DEFAULT NULL,
  suggestions       JSON            DEFAULT NULL,
  disclaimer        VARCHAR(255)    NOT NULL,
  generated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_plan_report_sub (submission_id),
  CONSTRAINT fk_plan_report_sub FOREIGN KEY (submission_id) REFERENCES lesson_plan_submissions (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='教案六维报告';

-- 12. 模拟试讲提交（无生试讲 / 结构化问答）
CREATE TABLE IF NOT EXISTS speaking_submissions (
  id               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id          BIGINT UNSIGNED NOT NULL,
  mode             ENUM('trial','structured') NOT NULL DEFAULT 'trial',
  topic            VARCHAR(150)    NOT NULL,
  subject          VARCHAR(50)     NOT NULL DEFAULT '高中信息技术',
  mentor           VARCHAR(60)     DEFAULT NULL,
  transcript_text  MEDIUMTEXT      DEFAULT NULL,
  video_name       VARCHAR(255)    DEFAULT NULL,
  video_size_bytes BIGINT UNSIGNED NOT NULL DEFAULT 0,
  video_url        VARCHAR(500)    DEFAULT NULL,
  duration_seconds INT UNSIGNED    NOT NULL DEFAULT 0,
  status           ENUM('pending','analyzing','completed','failed') NOT NULL DEFAULT 'completed',
  created_at       DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_speaking_user (user_id, created_at),
  CONSTRAINT fk_speaking_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='模拟试讲提交';

-- 13. 模拟试讲五维面试报告
CREATE TABLE IF NOT EXISTS speaking_reports (
  id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  submission_id  BIGINT UNSIGNED NOT NULL,
  rubric_version VARCHAR(40)     NOT NULL DEFAULT 'it-interview-v1',
  total_score    DECIMAL(5,2)    DEFAULT NULL,
  level          VARCHAR(30)     DEFAULT NULL,
  dimensions     JSON            NOT NULL,
  suggestions    JSON            DEFAULT NULL,
  disclaimer     VARCHAR(255)    NOT NULL,
  generated_at   DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_speaking_report_sub (submission_id),
  CONSTRAINT fk_speaking_report_sub FOREIGN KEY (submission_id) REFERENCES speaking_submissions (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='模拟试讲五维报告';

-- 14. 指导教师 / 模拟考官人工复核
CREATE TABLE IF NOT EXISTS teacher_feedbacks (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  teacher_id  BIGINT UNSIGNED NOT NULL,
  student_id  BIGINT UNSIGNED NOT NULL,
  target_type ENUM('lesson_plan','speaking') NOT NULL,
  target_id   BIGINT UNSIGNED NOT NULL,
  score       TINYINT UNSIGNED DEFAULT NULL,
  comment     TEXT            NOT NULL,
  created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_tf_target (target_type, target_id),
  KEY idx_tf_student (student_id),
  CONSTRAINT fk_tf_teacher FOREIGN KEY (teacher_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_tf_student FOREIGN KEY (student_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='指导教师人工复核';

-- 15. 站内消息通知
CREATE TABLE IF NOT EXISTS notifications (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id    BIGINT UNSIGNED NOT NULL,
  kind       VARCHAR(30)     NOT NULL DEFAULT 'system',
  title      VARCHAR(150)    NOT NULL,
  body       TEXT            NOT NULL,
  link_url   VARCHAR(255)    DEFAULT NULL,
  is_read    TINYINT(1)      NOT NULL DEFAULT 0,
  created_at DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_notif_user_read (user_id, is_read, created_at),
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='站内消息通知';

-- 迁移版本记录表
CREATE TABLE IF NOT EXISTS schema_migrations (
  version    VARCHAR(100) NOT NULL,
  applied_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='数据库迁移记录';
