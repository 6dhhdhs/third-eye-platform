/**
 * 信师通 · 信息技术教资面试（10 分钟无生试讲 / 结构化问答）五维评价引擎
 *
 * 权重：导入与目标呈现 20 / 学科知识准确性 25 / 任务驱动与互动 25 /
 *       板书与时间控制 15 / 教态表达与总结 15
 * 关键规则：10 分钟无生试讲黄金区间 420–600 秒（7–10 分钟）；> 600 秒触发考场超时红线预警！
 */

export const SPEAKING_RUBRIC_VERSION = 'it-interview-v1'
export const SPEAKING_DISCLAIMER =
  '本报告基于试讲逐字稿与视频时长（7–10 分钟面试标准）生成，供教资面试演练参考，暂不含语音转写。'

export const SPEAKING_DIMENSIONS = Object.freeze([
  {
    key: 'openingAndGoals',
    label: '导入与目标呈现',
    weight: 20,
    keywords: ['导入', '同学们', '目标', '情境', '问题', '核心素养', '计算思维', '评委'],
  },
  {
    key: 'subjectAccuracy',
    label: '学科知识准确性',
    weight: 25,
    keywords: ['语法', '算法', '循环', '缩进', '变量', '函数', 'IP', '加密', '数据库', '流程图', 'range', '网络'],
  },
  {
    key: 'taskAndInteraction',
    label: '任务驱动与互动设计',
    weight: 25,
    keywords: ['上机', '任务', '分层', '小组', '巡视', '提问', '同学', '调试', '报错', '练习'],
  },
  {
    key: 'boardAndTiming',
    label: '板书与时间控制',
    weight: 15,
    keywords: ['板书', '黑板', '大屏幕', '流程图', '分钟', '节奏', '步骤'],
  },
  {
    key: 'deliveryAndClosure',
    label: '教态表达与总结',
    weight: 15,
    keywords: ['总结', '回顾', '互评', '作业', '课后', '试讲', '谢谢', '思考'],
  },
])

function levelOf(score) {
  if (score == null) return '证据不足'
  if (score >= 88) return '高分通过档'
  if (score >= 76) return '稳妥合格档'
  if (score >= 64) return '边缘待提升'
  return '建议重练'
}

export function buildSpeakingReport({
  topic = '',
  transcriptText = '',
  durationSeconds = 0,
  mode = 'trial',
}) {
  const fullText = `${topic}\n${transcriptText}`.trim()
  const duration = Math.max(0, Number(durationSeconds) || 0)

  let timingStatus = 'no_video'
  if (duration > 0) {
    if (mode === 'structured') {
      timingStatus = duration <= 300 && duration >= 60 ? 'optimal' : duration > 300 ? 'overtime' : 'short'
    } else {
      if (duration >= 420 && duration <= 600) timingStatus = 'optimal'
      else if (duration > 600) timingStatus = 'overtime'
      else if (duration < 360) timingStatus = 'short'
      else timingStatus = 'acceptable'
    }
  }

  const dimensions = SPEAKING_DIMENSIONS.map((dim) => {
    const hits = dim.keywords.filter((kw) => fullText.includes(kw))
    let score = 62
    if (hits.length >= 3) score = 92
    else if (hits.length === 2) score = 82
    else if (hits.length === 1) score = 72
    else if ([...String(transcriptText || '')].length < 20) score = 60

    let extraNote = ''
    if (dim.key === 'boardAndTiming' && duration > 0) {
      if (timingStatus === 'optimal') {
        score = Math.min(100, score + 8)
        extraNote = '；时长落在教资面试黄金区间，节奏精准。'
      } else if (timingStatus === 'overtime') {
        score = Math.max(48, score - 12)
        extraNote = '；【超时预警】超出 10 分钟考场红线，真实面试易被考官打断！'
      } else if (timingStatus === 'short') {
        score = Math.max(52, score - 10)
        extraNote = '；时长偏短，建议补充机房上机任务演示与巩固小结。'
      }
    }

    return {
      key: dim.key,
      label: dim.label,
      weight: dim.weight,
      score,
      hitKeywords: hits,
      note:
        (hits.length > 0
          ? `识别到面试亮点词：${hits.join('、')}`
          : '讲稿中该维度显式要点较少，建议补充口语化指令与教学过渡') + extraNote,
    }
  })

  const weighted = dimensions.reduce((sum, item) => sum + item.score * item.weight, 0)
  const totalScore = Math.round((weighted / 100) * 10) / 10
  const level = levelOf(totalScore)

  const suggestions = dimensions
    .filter((d) => d.score < 85)
    .sort((a, b) => a.score - b.score)
    .slice(0, 4)
    .map((d) => ({
      dimension: d.label,
      priority: d.score < 70 ? 'P0' : 'P1',
      advice: `优化「${d.label}」表现：建议在无生试讲中模拟真实师生对话并突出信息技术上机操作环节。`,
    }))

  if (timingStatus === 'overtime') {
    suggestions.unshift({
      dimension: '板书与时间控制',
      priority: 'P0',
      advice: `当前试讲时长 ${Math.round((duration / 60) * 10) / 10} 分钟，已超过教资面试 10 分钟红线！考场超时会被考官直接叫停，建议压缩导入至 1.5 分钟、精讲核心代码。`,
    })
  } else if (timingStatus === 'short') {
    suggestions.unshift({
      dimension: '板书与时间控制',
      priority: 'P1',
      advice: `当前试讲时长仅 ${Math.round((duration / 60) * 10) / 10} 分钟（建议 7–10 分钟），建议充实分层上机任务指令与学生作品互评模拟环节。`,
    })
  }

  return {
    totalScore,
    level,
    timingStatus,
    dimensions,
    suggestions,
    rubricVersion: SPEAKING_RUBRIC_VERSION,
    disclaimer: SPEAKING_DISCLAIMER,
    simulated: true,
  }
}
