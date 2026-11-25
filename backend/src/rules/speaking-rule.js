/**
 * AI 说课实训 · 五维规则评价引擎
 *
 * 权重：教材与学情分析 25 / 教学目标与重难点 25 / 教学过程与方法 20 /
 *       学习评价与反思 15 / 语言表达与呈现 15。
 */

export const SPEAKING_RUBRIC_VERSION = 'speaking-rule-v1'
export const SPEAKING_DISCLAIMER =
  '本报告由规则引擎基于说课提纲与视频时长元数据生成，供形成性练习参考，不替代学科教师人工评定。'

export const SPEAKING_DIMENSIONS = Object.freeze([
  {
    key: 'materialAndStudents',
    label: '教材与学情分析',
    weight: 25,
    keywords: ['教材', '单元', '地位', '学情', '认知', '基础', '已有经验'],
  },
  {
    key: 'objectives',
    label: '教学目标与重难点',
    weight: 25,
    keywords: ['教学目标', '核心素养', '重点', '难点', '突破', '课标'],
  },
  {
    key: 'processAndMethods',
    label: '教学过程与方法',
    weight: 20,
    keywords: ['导入', '环节', '教法', '学法', '小组', '探究', '支架', '互动'],
  },
  {
    key: 'assessment',
    label: '学习评价与反思',
    weight: 15,
    keywords: ['评价', '作业', '检测', '量规', '反思', '板书', '反馈'],
  },
  {
    key: 'delivery',
    label: '语言表达与呈现',
    weight: 15,
    keywords: ['说课', '过渡', '节奏', '板书', '演示', '总结', '时间'],
  },
])

function levelOf(score) {
  if (score == null) return '证据不足'
  if (score >= 88) return '优秀示范档'
  if (score >= 76) return '良好进阶档'
  if (score >= 60) return '合格达标档'
  return '待加强档'
}

export function buildSpeakingReport({ topic = '', transcriptText = '', durationSeconds = 0 }) {
  const fullText = `${topic}\n${transcriptText}`.trim()
  const duration = Math.max(0, Number(durationSeconds) || 0)

  const dimensions = SPEAKING_DIMENSIONS.map((dim) => {
    const hits = dim.keywords.filter((kw) => fullText.includes(kw))
    let score = 60
    if (hits.length >= 3) score = 92
    else if (hits.length === 2) score = 82
    else if (hits.length === 1) score = 70
    else if ([...String(transcriptText || '')].length < 20) score = 62

    // 语言表达与呈现结合说课时长（5-20 分钟为标准说课区间）微调
    if (dim.key === 'delivery' && duration > 0) {
      if (duration >= 300 && duration <= 1200) score = Math.min(100, score + 8)
      else if (duration < 180) score = Math.max(50, score - 10)
    }

    return {
      key: dim.key,
      label: dim.label,
      weight: dim.weight,
      score,
      hitKeywords: hits,
      note:
        hits.length > 0
          ? `识别到要点：${hits.join('、')}`
          : '提纲中较少显式覆盖该维度关键词，建议口头说课时补充阐述。',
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
      advice: `加强「${d.label}」部分的说理深度，结合具体课例说明“为什么这样设计”。`,
    }))

  if (duration > 0 && duration < 300) {
    suggestions.unshift({
      dimension: '语言表达与呈现',
      priority: 'P1',
      advice: `当前视频时长 ${Math.round(duration / 60 * 10) / 10} 分钟，略短于 5–20 分钟的标准说课时长，建议充实教学过程说理。`,
    })
  }

  return {
    totalScore,
    level,
    dimensions,
    suggestions,
    rubricVersion: SPEAKING_RUBRIC_VERSION,
    disclaimer: SPEAKING_DISCLAIMER,
    simulated: true,
  }
}
