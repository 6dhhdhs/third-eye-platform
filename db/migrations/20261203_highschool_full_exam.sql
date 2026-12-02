-- ============================================================
-- 信师通（InfoTeach）· 高中信息技术教资全流程（科一/科二/科三+面试）升级迁移
-- ============================================================

-- 1. 统一用户报考学段为「高中」
UPDATE users SET exam_stage = '高中' WHERE exam_stage IS NULL OR exam_stage <> '高中';

-- 2. quiz_questions 增加 subject（科一/科二/科三）并扩展题型（支持辨析 judge / 写作 essay）
SET @col_exists := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'quiz_questions' AND COLUMN_NAME = 'subject'
);
SET @sql := IF(@col_exists = 0,
  "ALTER TABLE quiz_questions ADD COLUMN subject VARCHAR(30) NOT NULL DEFAULT '科三' COMMENT '科目：科一 / 科二 / 科三' AFTER id",
  "SELECT 1"
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

ALTER TABLE quiz_questions
  MODIFY COLUMN stage VARCHAR(20) NOT NULL DEFAULT '高中' COMMENT '固定学段：高中',
  MODIFY COLUMN module VARCHAR(40) NOT NULL COMMENT '所属考纲模块',
  MODIFY COLUMN q_type ENUM('single','judge','short','case','essay') NOT NULL DEFAULT 'single' COMMENT 'single单选/judge辨析/short简答/case材料案例/essay写作';

SET @idx_exists := (
  SELECT COUNT(*) FROM information_schema.STATISTICS
   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'quiz_questions' AND INDEX_NAME = 'idx_quiz_q_subject'
);
SET @sql_idx := IF(@idx_exists = 0,
  "CREATE INDEX idx_quiz_q_subject ON quiz_questions (subject, module, q_type, status)",
  "SELECT 1"
);
PREPARE stmt_idx FROM @sql_idx; EXECUTE stmt_idx; DEALLOCATE PREPARE stmt_idx;

-- 3. quiz_attempts 增加 subject 字段，支持按科一/科二/科三统计掌握度
SET @att_col := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'quiz_attempts' AND COLUMN_NAME = 'subject'
);
SET @sql_att := IF(@att_col = 0,
  "ALTER TABLE quiz_attempts ADD COLUMN subject VARCHAR(30) NOT NULL DEFAULT '科三' COMMENT '科目：科一 / 科二 / 科三 / 全部' AFTER user_id",
  "SELECT 1"
);
PREPARE stmt_att FROM @sql_att; EXECUTE stmt_att; DEALLOCATE PREPARE stmt_att;

ALTER TABLE quiz_attempts
  MODIFY COLUMN stage VARCHAR(20) NOT NULL DEFAULT '高中',
  MODIFY COLUMN module VARCHAR(40) NOT NULL DEFAULT '全部';

-- 4. 更新教案与试讲默认学段为高中
UPDATE lesson_plan_submissions SET grade = '高中' WHERE grade IS NULL OR grade = '初中';
UPDATE speaking_submissions SET subject = '高中信息技术' WHERE subject IS NULL OR subject LIKE '%初中%';
