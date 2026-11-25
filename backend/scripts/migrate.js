/**
 * 自动数据库迁移脚本（维护 schema_migrations 版本表）
 * 用法：cd backend && npm run migrate
 */
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import mysql from 'mysql2/promise'
import { config } from '../src/config.js'

const currentDir = path.dirname(fileURLToPath(import.meta.url))
const migrationsDir = path.resolve(currentDir, '../../db/migrations')

/** 拆分含 DELIMITER // 存储过程的 SQL 文件为可执行语句 */
function splitSqlStatements(sql) {
  const statements = []
  let delimiter = ';'
  let buffer = []

  for (const rawLine of sql.split(/\r?\n/)) {
    const trimmed = rawLine.trim()
    if (!trimmed || trimmed.startsWith('--')) continue

    const delimMatch = /^DELIMITER\s+(\S+)$/i.exec(trimmed)
    if (delimMatch) {
      delimiter = delimMatch[1]
      continue
    }

    buffer.push(rawLine)
    const joined = buffer.join('\n').trim()
    if (joined.endsWith(delimiter)) {
      const stmt = joined.slice(0, -delimiter.length).trim()
      if (stmt) statements.push(stmt)
      buffer = []
    }
  }

  const tail = buffer.join('\n').trim()
  if (tail) statements.push(tail)
  return statements
}

async function run() {
  const conn = await mysql.createConnection({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    database: config.db.database,
    charset: 'utf8mb4',
  })

  try {
    await conn.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version    VARCHAR(100) NOT NULL,
        applied_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (version)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `)

    const [appliedRows] = await conn.query('SELECT version FROM schema_migrations')
    const applied = new Set(appliedRows.map((r) => r.version))

    const files = (await fs.readdir(migrationsDir))
      .filter((name) => name.endsWith('.sql'))
      .sort()

    let executedCount = 0
    for (const file of files) {
      if (applied.has(file)) {
        console.log(`[skip] ${file} (已执行)`)
        continue
      }
      console.log(`[apply] ${file} ...`)
      const content = await fs.readFile(path.join(migrationsDir, file), 'utf8')
      const statements = splitSqlStatements(content)
      for (const stmt of statements) {
        await conn.query(stmt)
      }
      await conn.execute('INSERT INTO schema_migrations (version) VALUES (?)', [file])
      console.log(`[done] ${file}`)
      executedCount += 1
    }

    console.log(`迁移完成：本次执行 ${executedCount} 个脚本，共记录 ${applied.size + executedCount} 个版本。`)
  } finally {
    await conn.end()
  }
}

run().catch((error) => {
  console.error('[migrate-error]', error.message)
  process.exit(1)
})
