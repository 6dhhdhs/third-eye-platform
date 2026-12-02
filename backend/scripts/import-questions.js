/**
 * 信师通（InfoTeach）· 全科真题批量导入脚本
 * 用法：
 *   node scripts/import-questions.js <json文件路径>
 *
 * JSON 文件格式示例（数组）：
 * [
 *   {
 *     "subject": "科二",
 *     "module": "中学生学习心理",
 *     "qType": "single",
 *     "stem": "题干内容...",
 *     "options": ["A. 选项1", "B. 选项2", "C. 选项3", "D. 选项4"],
 *     "answer": "B",
 *     "analysis": "解析内容...",
 *     "difficulty": 2
 *   }
 * ]
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { batchImportQuestions } from '../src/services/quiz.service.js'
import { pool } from '../src/db.js'

async function main() {
  const fileArg = process.argv[2]
  if (!fileArg) {
    console.error('用法：node scripts/import-questions.js <题目JSON文件路径>')
    process.exit(1)
  }
  const absPath = path.resolve(process.cwd(), fileArg)
  const rawText = await fs.readFile(absPath, 'utf8')
  const parsed = JSON.parse(rawText)
  const items = Array.isArray(parsed) ? parsed : Array.isArray(parsed.items) ? parsed.items : []

  const result = await batchImportQuestions(items)
  console.log('[import-questions] 导入完成：', JSON.stringify(result, null, 2))
}

main()
  .catch((err) => {
    console.error('[import-questions-error]', err)
    process.exitCode = 1
  })
  .finally(async () => {
    await pool.end()
  })
