import test from 'node:test'
import assert from 'node:assert/strict'
import { DIMENSIONS, scoreDimension } from '../src/rules/lesson-plan-rule.js'
import {
  buildSpeakingReport,
  SPEAKING_DIMENSIONS,
} from '../src/rules/speaking-rule.js'

// 注入测试用占位秘钥以便加载 ai-evaluator.service（不触发外部网络）
process.env.JWT_SECRET ||= 'test-secret-key-at-least-32-characters-long-0000'
const { evaluateObservation, evaluateLessonPlan } = await import(
  '../src/services/ai-evaluator.service.js'
)

test('教案规则反套词：否定语境不应被误计为正向得分', () => {
  const studentDim = DIMENSIONS.find((d) => d.key === 'studentAnalysis')
  const negText = '本教案缺少学情分析，没有前测，缺乏已有知识说明，也未体现学习困难。'
  const res = scoreDimension(negText, studentDim)
  assert.equal(res.score, null)
  assert.deepEqual(res.hitKeywords, [])
})

test('教案规则：正向描述正常命中并摘录原文', () => {
  const studentDim = DIMENSIONS.find((d) => d.key === 'studentAnalysis')
  const posText = '学情分析：通过前测发现学生已有知识较扎实。'
  const res = scoreDimension(posText, studentDim)
  assert.equal(res.score, 100)
  assert.ok(res.evidence.includes('学情'))
})

test('说课五维规则：权重合计 100 且结合时长生成合理档位', () => {
  const totalWeight = SPEAKING_DIMENSIONS.reduce((s, d) => s + d.weight, 0)
  assert.equal(totalWeight, 100)

  const report = buildSpeakingReport({
    topic: '高中语文《赤壁赋》说课',
    transcriptText:
      '教材单元地位与学情认知基础分析；教学目标落实课标核心素养与重点难点突破；' +
      '采用情境导入、小组探究互动环节教法学法；设计课堂评价量规、作业检测与板书反思；' +
      '说课过渡节奏清晰，演示与时间安排合理。',
    durationSeconds: 540,
  })
  assert.ok(report.totalScore >= 85 && report.totalScore <= 100)
  assert.equal(report.dimensions.length, 5)
  assert.equal(report.simulated, true)
})

test('AI 评估器：未配置模型时自动走规则引擎，异常时无感降级', async () => {
  const obsInput = {
    factText: '01:20 教师提问，02:05 学生回应，课堂节奏清晰并且进行了追问。',
    analysisText: '教师问题层次分明，有效搭建了学习支架并促进学生思考与表达。',
    suggestionText: '建议后续延长提问后的等待时间，让更多学生有机会参与讨论。',
    annotationIds: [1],
    annotations: [{ event_type: '教师提问' }],
  }

  const ruleFallback = await evaluateObservation(obsInput)
  assert.equal(ruleFallback.generatedFrom, 'rule')
  assert.equal(ruleFallback.simulated, true)

  // 强制走 AI 分支但模拟接口失败，应自动降级为规则结果而不抛异常
  const degraded = await evaluateObservation(obsInput, {
    forceAi: true,
    fetchImpl: async () => {
      throw new Error('network timeout')
    },
  })
  assert.equal(degraded.generatedFrom, 'rule')
  assert.equal(degraded.simulated, true)

  // 模拟正常返回结构化 JSON 的 AI 模型
  const aiResult = await evaluateLessonPlan(
    { text: '教学目标：可测量。教学活动：导入与小组讨论。' },
    {
      forceAi: true,
      fetchImpl: async () => ({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  dimensionScores: {
                    studentAnalysis: 75,
                    objectives: 85,
                    activities: 88,
                    assessment: 70,
                    resources: 72,
                    reflection: 80,
                  },
                  suggestions: [
                    {
                      dimension: '评价设计',
                      priority: 'P1',
                      advice: '补充课堂即时检测量规。',
                      evidence: '正文中尚未出现量规描述',
                    },
                  ],
                }),
              },
            },
          ],
        }),
      }),
    },
  )
  assert.equal(aiResult.simulated, false)
  assert.ok(aiResult.totalScore > 70)
  assert.equal(aiResult.suggestions[0].dimension, '评价设计')
})
