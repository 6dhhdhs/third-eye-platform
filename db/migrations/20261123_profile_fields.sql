-- 2026-11-23 · 个人资料字段（性别 / 年龄 / 个人简介）
-- 适用于已存在的 third_eye 数据库；全新安装直接执行 db/init.sql 即可。
-- 脚本可重复执行：字段已存在时跳过。

SET @db = DATABASE();

SET @sql = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE users ADD COLUMN gender ENUM(''female'',''male'',''other'',''undisclosed'') NOT NULL DEFAULT ''undisclosed'' COMMENT ''性别'' AFTER nickname',
    'SELECT 1'
  )
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'users' AND COLUMN_NAME = 'gender'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE users ADD COLUMN age TINYINT UNSIGNED NULL COMMENT ''年龄'' AFTER gender',
    'SELECT 1'
  )
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'users' AND COLUMN_NAME = 'age'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE users ADD COLUMN bio VARCHAR(200) NULL COMMENT ''个人简介'' AFTER age',
    'SELECT 1'
  )
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @db AND TABLE_NAME = 'users' AND COLUMN_NAME = 'bio'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
