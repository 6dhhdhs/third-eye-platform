import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildObservationReport,
  extractTimestamps,
  OBSERVATION_RUBRIC_VERSION,
} from '../src/rules/observation-rule.js'
import {
  buildLessonPlanReport,
  DIMENSIONS,
  LESSON_PLAN_RUBRIC_VERSION,
  PLAN_DISCLAIMER,
  scoreDimension,
} from '../src/rules/lesson-plan-rule.js'

// ---------------- 课堂观察三维规则 ----------------

test('extractTimestamps 去重并保留 mm:ss，兼容中文全角冒号', () => {
  const text = '在 01:20 提出问题，02：05 学生回应，01：20 再次追问。'
  assert.deepEqual(extractTimestamps(text), ['01:20', '02:05'])
})

test('证据不足时 noticing 为 null，不返回 0 分兜底', () => {
  const report = buildObservationReport({
    factText: '课堂上老师提出了一个问题。',
    analysisText: '这段描述比较笼统。',
    suggestionText: '建议补充具体时间点和事件类型。',
    annotationIds: [],
    annotations: [],
  })
  assert.equal(report.noticingScore, null)
  assert.equal(report.reasoningScore, null)
  assert.equal(report.simulated, true)
  assert.equal(report.rubricVersion, OBSERVATION_RUBRIC_VERSION)
})

test('标注数量与类型覆盖越多，noticing 分档越高', () => {
  const annotations = (count, types) =>
    Array.from({ length: count }, (_, index) => ({
      event_type: types[index % types.length],
    }))

  const single = buildObservationReport({
    factText: 'x',
    analysisText: 'y',
    suggestionText: 'z',
    annotationIds: [],
    annotations: annotations(1, ['教师提问']),
  })
  const triple = buildObservationReport({
    factText: 'x',
    analysisText: 'y',
    suggestionText: 'z',
    annotationIds: [],
    annotations: annotations(3, ['教师提问', '学生回应']),
  })
  const five = buildObservationReport({
    factText: 'x',
    analysisText: 'y',
    suggestionText: 'z',
    annotationIds: [],
    annotations: annotations(5, ['教师提问', '学生回应', '小组合作']),
  })

  assert.equal(single.noticingScore, 58)
  assert.equal(triple.noticingScore, 72)
  assert.equal(five.noticingScore, 88)
})

test('引用标注 + 多个时间戳 + 长解释会提高 reasoning', () => {
  const base = buildObservationReport({
    factText: '记录若干事实。',
    analysisText: '解释',
    suggestionText: '建议',
    annotationIds: [1],
    annotations: [{ event_type: '教师提问' }],
  })
  const rich = buildObservationReport({
    factText: '01:20 教师提问，02:05 学生回应。',
    analysisText: '从维果茨基最近发展区看，教师的问题正好落在学生潜在发展区内，' +
      '并且通过两次追问逐步搭建支架，02:05 学生的回应说明支架有效。',
    suggestionText: '建议后续把等待时间延长到 5 秒。',
    annotationIds: [1, 2, 3],
    annotations: [{ event_type: '教师提问' }, { event_type: '学生回应' }, { event_type: '小组合作' }],
  })
  assert.ok(rich.reasoningScore > base.reasoningScore)
  assert.ok(rich.reasoningScore <= 100)
})

test('三段字数决定 expressing 分档，全空时返回 null', () => {
  const long = '这是一段足够长的课堂事实描述，用来验证表述维度的分档规则是否稳定可靠并且可以复核。'
  const mid = '这一段写到了二十个字以上但还不足四十个字的门槛要求。'
  assert.ok([...long].length >= 40)
  assert.ok([...mid].length >= 20 && [...mid].length < 40)

  const build = (factText, analysisText, suggestionText) =>
    buildObservationReport({
      factText,
      analysisText,
      suggestionText,
      annotationIds: [1],
      annotations: [{ event_type: '教师提问' }],
    })

  assert.equal(build(long, long, long).expressingScore, 85)
  assert.equal(build(mid, mid, mid).expressingScore, 75)
  assert.equal(build(mid, '短', '短').expressingScore, 55)
  assert.equal(build('短', '短', '短').expressingScore, null)
})

// ---------------- 教案六维规则 ----------------

test('六维权重合计 100，两个关键维度', () => {
  const total = DIMENSIONS.reduce((sum, item) => sum + item.weight, 0)
  assert.equal(total, 100)
  assert.deepEqual(
    DIMENSIONS.filter((item) => item.core).map((item) => item.key),
    ['objectives', 'activities'],
  )
})

test('关键词命中数量决定维度得分', () => {
  const objectives = DIMENSIONS.find((item) => item.key === 'objectives')
  assert.equal(scoreDimension('没有提到相关内容。', objectives).score, null)
  assert.equal(scoreDimension('教学目标要清晰。', objectives).score, 60)
  assert.equal(scoreDimension('教学目标要可测量。', objectives).score, 80)
  assert.equal(scoreDimension('教学目标可测量，并对应课程标准。', objectives).score, 100)
})

test('关键维度缺证据时总分必须为 null', () => {
  const report = buildLessonPlanReport({
    text: '学情分析：学生已有知识有限。评价设计：课堂检测。资源：课件与分层材料。板书与反思。',
  })
  assert.equal(report.totalScore, null)
  assert.ok(report.missingItems.includes('教学目标'))
  assert.ok(report.missingItems.includes('教学活动'))
  assert.equal(report.simulated, true)
  assert.equal(report.rubricVersion, LESSON_PLAN_RUBRIC_VERSION)
  assert.equal(report.disclaimer, PLAN_DISCLAIMER)
})

test('维度齐全时给出加权总分与带依据的建议', () => {
  const text = [
    '学情分析：学生已有知识基础较弱，存在学习困难。',
    '教学目标：核心素养导向，可测量，写明行为动词，对应课程标准。',
    '教学活动：导入、环节、小组讨论、任务、时间分配都做了安排。',
    '评价设计：评价量规与课堂检测、作业反馈。',
    '资源与差异：课件、多媒体、分层与个别辅导、拓展材料。',
    '板书、设计意图、教学反思、作业设计规范。',
  ].join('\n')

  const report = buildLessonPlanReport({ text })
  assert.ok(report.totalScore > 0 && report.totalScore <= 100)
  assert.deepEqual(report.missingItems, [])
  assert.ok(report.textEvidence.length > 0)
  for (const suggestion of report.suggestions) {
    assert.ok(suggestion.evidence)
    assert.ok(suggestion.advice)
  }
})

test('每维得分不超过 100 且带 weight', () => {
  const text =
    '学情分析 已有知识 前测 认知特点 学习基础 学习困难 年级特点 ' +
    '教学目标 核心素养 可测量 行为动词 目标达成 课程标准 ' +
    '导入 环节 小组 讨论 练习 任务 活动 时间分配 ' +
    '评价 检测 作业 反馈 量规 达标 评价任务 ' +
    '资源 课件 多媒体 分层 差异化 个别辅导 拓展 ' +
    '板书 反思 设计意图 教学反思 作业设计 规范'
  const report = buildLessonPlanReport({ text })
  assert.equal(report.totalScore, 100)
  for (const dimension of report.dimensionResults) {
    assert.ok(dimension.score >= 0 && dimension.score <= 100)
    assert.equal(dimension.weight, DIMENSIONS.find((item) => item.key === dimension.key).weight)
  }
})
