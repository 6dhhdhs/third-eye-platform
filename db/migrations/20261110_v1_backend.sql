-- ============================================================
-- 2026-11-10  后端 V1（P0 业务模块）数据库迁移
-- 适用：已经用旧版 db/init.sql 初始化过的 third_eye 库
-- 说明：MySQL 8.0 的 ADD COLUMN 不支持 IF NOT EXISTS，
--       这里用存储过程先查 information_schema，可重复执行。
-- 执行：docker exec -i third-eye-mysql mysql -uroot -proot third_eye < db/migrations/20261110_v1_backend.sql
-- ============================================================

USE third_eye;

DROP PROCEDURE IF EXISTS te_add_column;
DROP PROCEDURE IF EXISTS te_add_index;

DELIMITER //

CREATE PROCEDURE te_add_column(IN p_table VARCHAR(64), IN p_column VARCHAR(64), IN p_definition TEXT)
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = p_table
       AND COLUMN_NAME = p_column
  ) THEN
    SET @ddl = CONCAT('ALTER TABLE `', p_table, '` ADD COLUMN `', p_column, '` ', p_definition);
    PREPARE stmt FROM @ddl;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
  END IF;
END //

CREATE PROCEDURE te_add_index(IN p_table VARCHAR(64), IN p_index VARCHAR(64), IN p_definition TEXT)
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = p_table
       AND INDEX_NAME = p_index
  ) THEN
    SET @ddl = CONCAT('ALTER TABLE `', p_table, '` ADD ', p_definition);
    PREPARE stmt FROM @ddl;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
  END IF;
END //

DELIMITER ;

-- 1. 用户状态（P2 禁用账号）
CALL te_add_column('users', 'status',
  "ENUM('active','disabled') NOT NULL DEFAULT 'active' COMMENT '账号状态'");

-- 2. 学习事件幂等键
CALL te_add_column('learning_events', 'client_event_id',
  "CHAR(36) DEFAULT NULL COMMENT '前端上报的幂等键'");
CALL te_add_index('learning_events', 'uk_events_user_client',
  'UNIQUE KEY `uk_events_user_client` (`user_id`, `client_event_id`)');

-- 3. 评课稿引用标注
CALL te_add_column('observation_reviews', 'annotation_ids',
  "JSON DEFAULT NULL COMMENT '评课引用的标注 ID 数组'");

-- 4. 观察报告来源与量表版本
CALL te_add_column('observation_reports', 'generated_from',
  "ENUM('rule','ai') NOT NULL DEFAULT 'rule' COMMENT '生成方式'");
CALL te_add_column('observation_reports', 'rubric_version',
  "VARCHAR(20) DEFAULT NULL COMMENT '评价规则版本'");

-- 5. 教案自我反思与失败原因
CALL te_add_column('lesson_plan_submissions', 'self_reflection',
  "TEXT DEFAULT NULL COMMENT '提交后的自我反思'");
CALL te_add_column('lesson_plan_submissions', 'error_message',
  "VARCHAR(500) DEFAULT NULL COMMENT '分析失败原因'");

-- 6. 教案报告免责说明
CALL te_add_column('lesson_plan_reports', 'disclaimer',
  "VARCHAR(255) DEFAULT NULL COMMENT 'AI 辅助评价免责说明'");

DROP PROCEDURE IF EXISTS te_add_column;
DROP PROCEDURE IF EXISTS te_add_index;

SELECT 'migration 20261110_v1_backend done' AS result;
