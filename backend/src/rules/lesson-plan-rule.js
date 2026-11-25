/**
 * 教案六维评价 · 规则引擎（P0）
 *
 * 权重：学情 15 / 目标 20 / 活动 25 / 评价 15 / 资源与差异 15 / 规范与反思 10。
 * 规则：关键维度（教学目标、教学活动）缺证据时总分必须为 null；
 *       每条建议都要带原文 evidence，找不到就如实说明，不得编造。
 */

export const LESSON_PLAN_RUBRIC_VERSION = 'rule-v0'

export const PLAN_DISCLAIMER = '本报告由规则引擎生成，用于教学练习参考，不代表真实 AI 评价结论。'

export const DIMENSIONS = Object.freeze([
  {
    key: 'studentAnalysis',
    label: '学情分析',
    weight: 15,
    keywords: ['学情', '已有知识', '前测', '认知特点', '学习基础', '学习困难', '年级特点'],
  },
  {
    key: 'objectives',
    label: '教学目标',
    weight: 20,
    core: true,
    keywords: ['教学目标', '核心素养', '可测量', '行为动词', '目标达成', '课程标准'],
  },
  {
    key: 'activities',
    label: '教学活动',
    weight: 25,
    core: true,
    keywords: ['导入', '环节', '小组', '讨论', '练习', '任务', '活动', '时间分配'],
  },
  {
    key: 'assessment',
    label: '评价设计',
    weight: 15,
    keywords: ['评价', '检测', '作业', '反馈', '量规', '达标', '评价任务'],
  },
  {
    key: 'resources',
    label: '资源与差异',
    weight: 15,
    keywords: ['资源', '课件', '多媒体', '分层', '差异化', '个别辅导', '拓展'],
  },
  {
    key: 'reflection',
    label: '规范与反思',
    weight: 10,
    keywords: ['板书', '反思', '设计意图', '教学反思', '作业设计', '规范'],
  },
])

function sentencesOf(text) {
  return String(text || '')
    .split(/[。！？；\n]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

const NEGATION_PREFIX = /(?:没有|缺乏|缺少|缺失|未体现|未写|未涉及|忽略|尚未|无|并未|不做|不含|欠缺|漏写)\s*$/

function hasPositiveMatch(sentence, keyword) {
  let index = sentence.indexOf(keyword)
  while (index !== -1) {
    const before = sentence.slice(Math.max(0, index - 8), index)
    if (!NEGATION_PREFIX.test(before)) {
      return true
    }
    index = sentence.indexOf(keyword, index + keyword.length)
  }
  return false
}

/** 找到正向包含关键词的第一句原文，作为 evidence（过滤否定语境，防止写反话套分） */
export function findEvidence(text, keywords) {
  const sentences = sentencesOf(text)
  for (const sentence of sentences) {
    if (keywords.some((keyword) => hasPositiveMatch(sentence, keyword))) {
      return sentence.slice(0, 120)
    }
  }
  return null
}

export function scoreDimension(text, dimension) {
  const sentences = sentencesOf(text)
  const hitKeywords = dimension.keywords.filter((keyword) =>
    sentences.some((sentence) => hasPositiveMatch(sentence, keyword)),
  )
  const hits = hitKeywords.length
  let score = null
  if (hits >= 3) score = 100
  else if (hits === 2) score = 80
  else if (hits === 1) score = 60
  return {
    key: dimension.key,
    label: dimension.label,
    weight: dimension.weight,
    score,
    hitKeywords,
    evidence: findEvidence(text, dimension.keywords),
  }
}

export function buildLessonPlanReport({ text }) {
  const dimensions = DIMENSIONS.map((dimension) => scoreDimension(text, dimension))
  const coreMissing = DIMENSIONS.filter((dimension) => dimension.core).some((dimension) => {
    const found = dimensions.find((item) => item.key === dimension.key)
    return found.score === null
  })

  let totalScore = null
  if (!coreMissing) {
    const weighted = dimensions.reduce(
      (sum, item) => sum + (item.score ?? 0) * item.weight,
      0,
    )
    totalScore = Math.round((weighted / 100) * 10) / 10
  }

  const missingItems = dimensions
    .filter((item) => item.score === null)
    .map((item) => item.label)

  const suggestions = []
    .concat(
      dimensions
        .filter((item) => item.score === null)
        .map((item) => ({
          dimension: item.label,
          priority: item.weight >= 20 ? 'P0' : 'P1',
          advice: `补充「${item.label}」相关段落，写清具体做法而不是只写口号。`,
          evidence: '未在正文中找到对应关键词所在的句子。',
        })),
    )
    .concat(
      dimensions
        .filter((item) => item.score !== null && item.score < 100)
        .map((item) => ({
          dimension: item.label,
          priority: item.weight >= 20 ? 'P1' : 'P2',
          advice: `「${item.label}」目前只有 ${item.hitKeywords.length} 个要点，建议补充到 3 个以上。`,
          evidence: item.evidence,
        })),
    )
    .sort((a, b) => a.priority.localeCompare(b.priority))
    .slice(0, 8)

  return {
    totalScore,
    dimensionResults: dimensions,
    textEvidence: dimensions
      .filter((item) => item.evidence)
      .map((item) => ({ dimension: item.label, quote: item.evidence })),
    missingItems,
    suggestions,
    disclaimer: PLAN_DISCLAIMER,
    rubricVersion: LESSON_PLAN_RUBRIC_VERSION,
    simulated: true,
  }
}
