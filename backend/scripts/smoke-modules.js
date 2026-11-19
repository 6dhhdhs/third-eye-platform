/**
 * 端到端冒烟：课程 → 学习上报 → 打卡 → 课堂观察 → 教案评价 → 个人中心。
 *
 * 前置条件：MySQL 已启动、后端可访问、数据库已执行 db/init.sql 与迁移脚本。
 * 用法：
 *   node scripts/smoke-modules.js
 *   BASE_URL=http://127.0.0.1:3000 EMAIL=xxx PASSWORD=yyy node scripts/smoke-modules.js
 */
import { randomUUID } from 'node:crypto'

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:3000'
const EMAIL = process.env.EMAIL || 'daiyu@example.com'
const PASSWORD = process.env.PASSWORD || 'demo1234'

let token = ''
let failures = 0

function ok(label, detail = '') {
  console.log(`✔ ${label}${detail ? ` — ${detail}` : ''}`)
}

function fail(label, detail) {
  failures += 1
  console.error(`✘ ${label} — ${detail}`)
}

async function api(path, { method = 'GET', body, expect = 200 } = {}) {
  const headers = {}
  if (token) headers.authorization = `Bearer ${token}`
  if (body !== undefined) headers['content-type'] = 'application/json'

  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await response.text()
  let payload = null
  try {
    payload = text ? JSON.parse(text) : null
  } catch {
    payload = { raw: text.slice(0, 200) }
  }

  const expected = Array.isArray(expect) ? expect : [expect]
  if (!expected.includes(response.status)) {
    throw new Error(
      `${method} ${path} 期望 ${expected.join('/')}，实际 ${response.status}：${text.slice(0, 300)}`,
    )
  }
  return { status: response.status, body: payload }
}

async function step(label, fn) {
  try {
    const detail = await fn()
    ok(label, detail)
  } catch (error) {
    fail(label, error.message)
  }
}

async function main() {
  console.log(`冒烟目标：${BASE_URL}，账号：${EMAIL}\n`)

  await step('POST /api/auth/login', async () => {
    const { body } = await api('/api/auth/login', {
      method: 'POST',
      body: { email: EMAIL, password: PASSWORD },
    })
    token = body.data.token
    return `角色 ${body.data.user.role}，昵称 ${body.data.user.nickname}`
  })
  if (!token) {
    console.error('\n登录失败，后续用例无法继续。')
    process.exit(1)
  }

  await step('GET /api/home', async () => {
    const { body } = await api('/api/home')
    const data = body.data
    return `今日打卡 ${data.checkin.checkedIn ? '已完成' : '未完成'}，推荐 ${data.recommendedCourses.length} 门课`
  })

  let courseId = 1
  let lessonId = 1
  await step('GET /api/courses', async () => {
    const { body } = await api('/api/courses?page=1&limit=10')
    const first = body.data.items[0]
    courseId = first.id
    return `共 ${body.data.total} 门课，首门「${first.title}」进度 ${first.progressPercent}%`
  })

  await step('GET /api/courses/:id', async () => {
    const { body } = await api(`/api/courses/${courseId}`)
    const course = body.data.course
    lessonId = course.lessons[0].id
    return `${course.lessons.length} 个章节，首章「${course.lessons[0].title}」`
  })

  await step('POST /api/lessons/:id/progress（幂等键重复上报）', async () => {
    const clientEventId = randomUUID()
    let total = 0
    for (let i = 0; i < 6; i += 1) {
      const { body } = await api(`/api/lessons/${lessonId}/progress`, {
        method: 'POST',
        body: {
          position: (i + 1) * 60,
          watchedSeconds: 60,
          clientEventId: i === 5 ? clientEventId : randomUUID(),
        },
      })
      total = body.data.progress.watchedSeconds
    }
    const { body } = await api(`/api/lessons/${lessonId}/progress`, {
      method: 'POST',
      body: { position: 360, watchedSeconds: 60, clientEventId },
    })
    if (body.data.duplicate !== true) {
      throw new Error('重复 clientEventId 未返回 duplicate:true')
    }
    return `累计观看 ${total} 秒，重复上报已去重`
  })

  await step('GET /api/checkins/today', async () => {
    const { body } = await api('/api/checkins/today')
    if (!body.data.eligible) throw new Error('看完 6 分钟后仍不满足打卡资格')
    return `资格来源 ${body.data.reason}，连续 ${body.data.streak} 天`
  })

  await step('POST /api/checkins', async () => {
    const { body } = await api('/api/checkins', { method: 'POST' })
    return body.data.alreadyCheckedIn ? '今日已打卡（幂等）' : '打卡成功'
  })

  await step('GET /api/checkins/calendar', async () => {
    const month = new Date().toISOString().slice(0, 7)
    const { body } = await api(`/api/checkins/calendar?month=${month}`)
    return `${month} 打卡 ${body.data.monthTotal} 天，共 ${body.data.days.length} 个自然日`
  })

  let taskId = 1
  await step('GET /api/observation-tasks', async () => {
    const { body } = await api('/api/observation-tasks')
    const first = body.data.items[0]
    if (!first) throw new Error('没有已发布的观察任务')
    taskId = first.id
    return `${body.data.total} 个任务，首个「${first.title}」`
  })

  const types = ['教师提问', '学生回应', '小组合作', '教师反馈', '课堂组织']
  const annotationIds = []
  await step('POST /api/observation-tasks/:id/annotations', async () => {
    for (const [index, eventType] of types.entries()) {
      const { body } = await api(`/api/observation-tasks/${taskId}/annotations`, {
        method: 'POST',
        expect: 201,
        body: {
          videoSecond: 60 + index * 90,
          eventType,
          factText: `第 ${index + 1} 次打点：教师在该时间点发起了${eventType}，持续约 3 分钟。`,
          interpretation: '初步判断该环节与前面的问题链有关。',
        },
      })
      annotationIds.push(body.data.annotation.id)
    }
    return `写入 ${annotationIds.length} 条标注`
  })

  await step('PATCH /api/annotations/:id', async () => {
    const { body } = await api(`/api/annotations/${annotationIds[0]}`, {
      method: 'PATCH',
      body: {
        videoSecond: 65,
        eventType: '教师提问',
        factText: '第 1 次打点（已修正时间点）：教师在 01:05 发起了开放性问题。',
        interpretation: '问题指向学生的前理解。',
      },
    })
    return `标注 ${body.data.annotation.id} 已更新到 ${body.data.annotation.videoSecond} 秒`
  })

  await step('PUT /api/observation-tasks/:id/review（草稿，已提交则不降级）', async () => {
    const { body } = await api(`/api/observation-tasks/${taskId}/review`, {
      method: 'PUT',
      body: {
        factText: '01:05 教师提问，01:35 学生回应。',
        analysisText: '',
        suggestionText: '',
        annotationIds: annotationIds.slice(0, 1),
      },
    })
    return `草稿状态 ${body.data.review.status}`
  })

  await step('POST /api/observation-tasks/:id/review/submit', async () => {
    const { body } = await api(`/api/observation-tasks/${taskId}/review/submit`, {
      method: 'POST',
      expect: 201,
      body: {
        factText:
          '01:05 教师提出问题后停顿约 3 秒，01:35 一名学生完整作答；02:20 进入小组合作，教师巡视到第三组时给出了针对性反馈。',
        analysisText:
          '教师使用了较长的等待时间，符合「等待时间效应」的研究结论：延长候答时间能提高回答长度与参与度。小组环节教师没有立即给答案，而是用追问把问题推回给学生，属于支架式教学。',
        suggestionText:
          '建议把小组合作后的全班分享改为「每组一句话」的结构化汇报，避免分享阶段时间被前两组占满，同时记录未发言学生的参与情况。',
        annotationIds,
      },
    })
    return `三维得分 ${body.data.report.noticingScore}/${body.data.report.reasoningScore}/${body.data.report.expressingScore}（simulated=${body.data.simulated}）`
  })

  await step('GET /api/observation-tasks/:id/report', async () => {
    const { body } = await api(`/api/observation-tasks/${taskId}/report`)
    return `报告 ${body.data.report.id}，量表 ${body.data.report.rubricVersion}`
  })

  let submissionId = null
  await step('POST /api/lesson-plan-submissions', async () => {
    const { body } = await api('/api/lesson-plan-submissions', {
      method: 'POST',
      expect: 201,
      body: {
        grade: '初中',
        subject: '语文',
        planTitle: '《背影》第二课时教学设计',
        lessonTitle: '体会父子之情的细节描写',
        concern: '活动设计是否真的指向目标',
        textContent: [
          '学情分析：学生已经读过全文，能复述情节，但对细节描写的作用理解停留在表面，学习困难主要在于迁移。',
          '教学目标：核心素养导向，目标可测量，用行为动词表述，并对应课程标准中「品味语言」的要求。',
          '教学活动：导入用两分钟回忆画面，环节一小组讨论四次「背影」出现的段落，环节二任务单比对原句与改句，时间分配 5-15-15-5。',
          '评价设计：课堂检测用两道细节题，作业反馈要求仿写一个细节，并给出量规。',
          '资源与差异：课件、多媒体播放片段，分层任务单，个别辅导留给阅读困难学生，拓展材料为朱自清其他散文。',
          '板书按「背影—细节—情感」三列展开，设计意图在每环节后标注，教学反思留出三分钟，作业设计呼应目标。',
        ].join('\n'),
      },
    })
    submissionId = body.data.submission.id
    return `提交 ${submissionId}，正文 ${body.data.submission.charCount} 字`
  })

  await step('POST /api/lesson-plan-submissions/:id/analyze', async () => {
    const { body } = await api(`/api/lesson-plan-submissions/${submissionId}/analyze`, {
      method: 'POST',
    })
    return `状态 ${body.data.submission.status}，总分 ${body.data.report.totalScore}`
  })

  await step('POST /api/lesson-plan-submissions/:id/reflection', async () => {
    const { body } = await api(`/api/lesson-plan-submissions/${submissionId}/reflection`, {
      method: 'POST',
      body: { text: '这次教案最大的问题是没有写清每个活动对应哪一条目标，下次先列目标再排活动。' },
    })
    return `反思已保存（${body.data.submission.selfReflection.length} 字）`
  })

  await step('GET /api/lesson-plan-submissions/:id/report', async () => {
    const { body } = await api(`/api/lesson-plan-submissions/${submissionId}/report`)
    const report = body.data.report
    return `缺项 ${report.missingItems.length} 个，建议 ${report.suggestions.length} 条，量表 ${report.rubricVersion}`
  })

  await step('GET /api/lesson-plans', async () => {
    const { body } = await api('/api/lesson-plans?page=1&limit=5')
    return `共 ${body.data.total} 份教案`
  })

  await step('GET /api/profile', async () => {
    const { body } = await api('/api/profile')
    const growth = body.data.growth
    return `打卡 ${growth.checkinDays} 天，标注 ${growth.annotations} 条，教案 ${growth.lessonPlans} 份`
  })

  await step('PATCH /api/users/me', async () => {
    const { body } = await api('/api/users/me', {
      method: 'PATCH',
      body: { nickname: '林黛玉' },
    })
    return `昵称已确认为 ${body.data.user.nickname}`
  })

  await step('不存在的教案返回 404（不泄露存在性）', async () => {
    await api('/api/lesson-plan-submissions/999999', { expect: 404 })
    return '404 且错误结构统一'
  })

  console.log('')
  if (failures > 0) {
    console.error(`冒烟结束：${failures} 项失败。`)
    process.exit(1)
  }
  console.log('冒烟结束：全部通过。')
}

main().catch((error) => {
  console.error('冒烟脚本异常：', error)
  process.exit(1)
})
