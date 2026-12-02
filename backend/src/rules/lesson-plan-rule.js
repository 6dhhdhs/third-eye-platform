/**
 * 信师通 · 信息技术教资 35 分教案六维评价规则引擎
 *
 * 权重：核心素养与教学目标 25（核心）/ 教材与学情分析 15 / 教学过程与上机任务 25（核心）/
 *       教学重难点与突破策略 15 / 学习评价与作业设计 10 / 板书设计与规范反思 10
 */

export const LESSON_PLAN_RUBRIC_VERSION = 'it-ntce-v1'

export const PLAN_DISCLAIMER =
  '本报告由信师通规则引擎按中学《信息技术》教资 35 分教学设计量表估算，供备考修改参考，不替代官方评定。'

export const DIMENSIONS = Object.freeze([
  {
    key: 'objectives',
    label: '核心素养与教学目标',
    weight: 25,
    core: true,
    keywords: ['核心素养', '信息意识', '计算思维', '数字化学习与创新', '信息社会责任', '教学目标', '编写', '调试'],
  },
  {
    key: 'studentAnalysis',
    label: '教材与学情分析',
    weight: 15,
    keywords: ['学情', '教材', '已有基础', '认知困难', '必修', '年级', '基础差异'],
  },
  {
    key: 'activities',
    label: '教学过程与上机任务',
    weight: 25,
    core: true,
    keywords: ['导入', '上机', '任务驱动', '分层', '巡视', '演示', '实践', '环节', '分钟'],
  },
  {
    key: 'keyPoints',
    label: '教学重难点与突破策略',
    weight: 15,
    keywords: ['教学重点', '教学难点', '重难点', '突破', '追踪表', '对比', '支架', '示例'],
  },
  {
    key: 'assessment',
    label: '学习评价与作业设计',
    weight: 10,
    keywords: ['评价', '量规', '互评', '自评', '检测', '作业', '展示', '投屏'],
  },
  {
    key: 'reflection',
    label: '板书设计与规范反思',
    weight: 10,
    keywords: ['板书', '反思', '教学反思', '总结', '流程图', '小结'],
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
    if (!NEGATION_PREFIX.test(before)) return true
    index = sentence.indexOf(keyword, index + keyword.length)
  }
  return false
}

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
  if (hits >= 3) score = 96
  else if (hits === 2) score = 82
  else if (hits === 1) score = 64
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
    const weighted = dimensions.reduce((sum, item) => sum + (item.score ?? 0) * item.weight, 0)
    totalScore = Math.round((weighted / 100) * 10) / 10
  }

  const missingItems = dimensions.filter((item) => item.score === null).map((item) => item.label)

  const suggestions = []
    .concat(
      dimensions
        .filter((item) => item.score === null)
        .map((item) => ({
          dimension: item.label,
          priority: item.weight >= 20 ? 'P0' : 'P1',
          advice: `教案缺少「${item.label}」关键段落，请对照普通高中信息技术课标与科三 35 分评分标准补充具体设计。`,
          evidence: '未在正文中检索到该维度的显式表述。',
        })),
    )
    .concat(
      dimensions
        .filter((item) => item.score !== null && item.score < 90)
        .map((item) => ({
          dimension: item.label,
          priority: item.weight >= 20 ? 'P1' : 'P2',
          advice: `「${item.label}」目前覆盖 ${item.hitKeywords.length} 项要点（${item.hitKeywords.join('、')}），建议进一步细化操作步骤或核心素养落点。`,
          evidence: item.evidence,
        })),
    )
    .sort((a, b) => a.priority.localeCompare(b.priority))
    .slice(0, 8)

  return {
    totalScore,
    ntceScore35: totalScore == null ? null : Math.round((totalScore * 35) / 100 * 10) / 10,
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
