/**
 * 幂等初始化真实教学视频素材库，并将真实视频绑定到现有课程章节与课堂观察任务
 * 用法：cd backend && node scripts/seed-video-library.js
 */
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { pool } from '../src/db.js'

const currentDir = path.dirname(fileURLToPath(import.meta.url))
const manifestPath = path.join(currentDir, 'video-library-manifest.json')

async function run() {
  const raw = await fs.readFile(manifestPath, 'utf8')
  const items = JSON.parse(raw)

  const [adminRows] = await pool.execute(
    "SELECT id FROM users WHERE role = 'admin' ORDER BY id ASC LIMIT 1",
  )
  const adminId = adminRows[0]?.id ?? null

  const bySlug = new Map()

  for (const item of items) {
    const [existing] = await pool.execute(
      'SELECT id FROM video_assets WHERE video_url = ? LIMIT 1',
      [item.videoUrl],
    )
    if (existing.length > 0) {
      await pool.execute(
        `UPDATE video_assets
            SET title = ?, subject = ?, grade_level = ?, category = ?,
                description = ?, poster_url = ?, duration_seconds = ?,
                file_size_bytes = ?, source_credit = ?, status = 'published'
          WHERE id = ?`,
        [
          item.title,
          item.subject,
          item.gradeLevel,
          item.category,
          item.description,
          item.posterUrl,
          item.durationSeconds,
          item.fileSizeBytes,
          item.credit,
          existing[0].id,
        ],
      )
      bySlug.set(item.slug, { ...item, id: Number(existing[0].id) })
      console.log(`[update] video_assets #${existing[0].id} ${item.title}`)
    } else {
      const [res] = await pool.execute(
        `INSERT INTO video_assets
          (title, subject, grade_level, category, description, video_url, poster_url,
           duration_seconds, file_size_bytes, source_type, source_credit, status, uploaded_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'builtin', ?, 'published', ?)`,
        [
          item.title,
          item.subject,
          item.gradeLevel,
          item.category,
          item.description,
          item.videoUrl,
          item.posterUrl,
          item.durationSeconds,
          item.fileSizeBytes,
          item.credit,
          adminId,
        ],
      )
      bySlug.set(item.slug, { ...item, id: Number(res.insertId) })
      console.log(`[insert] video_assets #${res.insertId} ${item.title}`)
    }
  }

  // 1. 把现有课程的 4 个章节全部绑定为真实视频与真实时长
  const lessonBindings = [
    { lessonId: 1, slug: 'active-learning-method' },
    { lessonId: 2, slug: 'metacognition-dunning-kruger' },
    { lessonId: 3, slug: 'language-classroom-interaction' },
    { lessonId: 4, slug: 'elementary-digital-classroom' },
  ]

  for (const b of lessonBindings) {
    const v = bySlug.get(b.slug)
    if (!v) continue
    await pool.execute(
      'UPDATE lessons SET video_url = ?, duration_seconds = ? WHERE id = ?',
      [v.videoUrl, v.durationSeconds, b.lessonId],
    )
    console.log(`[bind] lesson #${b.lessonId} -> ${v.videoUrl} (${v.durationSeconds}s)`)
  }

  // 为课程 1 补充一节学科微课示范（幂等）
  const chem = bySlug.get('chemistry-micro-lesson-fuseschool')
  const flipped = bySlug.get('flipped-high-school-classroom')
  if (flipped) {
    const [lCheck] = await pool.execute(
      'SELECT id FROM lessons WHERE course_id = 1 AND video_url = ? LIMIT 1',
      [flipped.videoUrl],
    )
    let flippedLessonId = lCheck[0]?.id
    if (!flippedLessonId) {
      const [ins] = await pool.execute(
        `INSERT INTO lessons (course_id, title, video_url, duration_seconds, sort_order)
         VALUES (1, '第三章 翻转课堂实录与师生提问节奏分析', ?, ?, 3)`,
        [flipped.videoUrl, flipped.durationSeconds],
      )
      flippedLessonId = ins.insertId
      console.log(`[insert] lesson #${flippedLessonId} (翻转课堂实录)`)
    }

    // 把观察任务 1 更新为真实翻转课堂实录（或保留原标题但绑定真实实录章节）
    const [t1] = await pool.execute('SELECT id FROM observation_tasks WHERE id = 1 LIMIT 1')
    if (t1.length > 0) {
      await pool.execute(
        `UPDATE observation_tasks
            SET lesson_id = ?,
                title = '中学翻转课堂实录：师生互动与个别化指导观察',
                instructions = '观看一线中学翻转课堂真实录像，按时间戳标注教师提问、候答巡视与学生自主探究行为，并结合事实证据撰写评课报告。',
                duration_seconds = ?
          WHERE id = 1`,
        [flippedLessonId, flipped.durationSeconds],
      )
      console.log('[update] observation_task #1 -> 翻转课堂实录')
    }
  }

  // 补充第 2 个观察任务：语言课堂互动观察（绑定 lesson #3）
  const lang = bySlug.get('language-classroom-interaction')
  if (lang) {
    const [t2] = await pool.execute(
      'SELECT id FROM observation_tasks WHERE lesson_id = 3 LIMIT 1',
    )
    if (t2.length === 0) {
      await pool.execute(
        `INSERT INTO observation_tasks (lesson_id, title, instructions, duration_seconds, status)
         VALUES (3, '语言课堂师生言语互动观察训练（FIAS 实战）',
                 '观察语言示范课中的情景导入与高频追问环节，使用 FIAS 视角记录教师提问、学生回应与反馈时机，练习用客观行为替代主观评价。',
                 ?, 'published')`,
        [lang.durationSeconds],
      )
      console.log('[insert] observation_task (语言课堂 FIAS 实战)')
    }
  }

  // 补充第 3 个观察任务：小学数字化课堂探究观察（绑定 lesson #4）
  const elem = bySlug.get('elementary-digital-classroom')
  if (elem) {
    const [t3] = await pool.execute(
      'SELECT id FROM observation_tasks WHERE lesson_id = 4 LIMIT 1',
    )
    if (t3.length === 0) {
      await pool.execute(
        `INSERT INTO observation_tasks (lesson_id, title, instructions, duration_seconds, status)
         VALUES (4, '小学数字化探究课堂观察：技术支架与小组协作',
                 '聚焦小学信息化融合课堂中的任务发布、数字工具脚手架与小组协作行为，记录关键时间点并提出可落地的教学改进建议。',
                 ?, 'published')`,
        [elem.durationSeconds],
      )
      console.log('[insert] observation_task (小学数字化探究课堂)')
    }
  }

  // 为课程 3 补充理科微课示范章节（幂等）
  if (chem) {
    const [c3Check] = await pool.execute(
      'SELECT id FROM lessons WHERE course_id = 3 AND video_url = ? LIMIT 1',
      [chem.videoUrl],
    )
    if (c3Check.length === 0) {
      await pool.execute(
        `INSERT INTO lessons (course_id, title, video_url, duration_seconds, sort_order)
         VALUES (3, '第二章 学科概念可视化微课结构拆解', ?, ?, 2)`,
        [chem.videoUrl, chem.durationSeconds],
      )
      console.log('[insert] lesson (课程3 第2章 学科概念可视化微课)')
    }
  }

  // 为课程 2 补充蒙台梭利自主探究章节（幂等），确保全部 7 部视频均关联到课程体系
  const mont = bySlug.get('montessori-inquiry-method')
  if (mont) {
    const [c2Check] = await pool.execute(
      'SELECT id FROM lessons WHERE course_id = 2 AND video_url = ? LIMIT 1',
      [mont.videoUrl],
    )
    if (c2Check.length === 0) {
      await pool.execute(
        `INSERT INTO lessons (course_id, title, video_url, duration_seconds, sort_order)
         VALUES (2, '第二章 蒙台梭利自主探究与课堂观察视角', ?, ?, 2)`,
        [mont.videoUrl, mont.durationSeconds],
      )
      console.log('[insert] lesson (课程2 第2章 蒙台梭利自主探究)')
    }
  }

  // 更新 3 门课程封面为各自对应真实教学视频的高清封面图
  const courseCovers = [
    { courseId: 1, slug: 'active-learning-method' },
    { courseId: 2, slug: 'language-classroom-interaction' },
    { courseId: 3, slug: 'elementary-digital-classroom' },
  ]
  for (const cc of courseCovers) {
    const v = bySlug.get(cc.slug)
    if (!v || !v.posterUrl) continue
    await pool.execute('UPDATE courses SET cover_url = ? WHERE id = ?', [v.posterUrl, cc.courseId])
    console.log(`[cover] course #${cc.courseId} -> ${v.posterUrl}`)
  }

  console.log('真实教学视频素材库初始化与课节绑定完成。')
}

run()
  .catch((err) => {
    console.error('[seed-video-library] failed:', err)
    process.exitCode = 1
  })
  .finally(() => pool.end())
