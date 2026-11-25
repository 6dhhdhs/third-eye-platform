import { config } from '../config.js'
import { buildObservationReport } from '../rules/observation-rule.js'
import { buildLessonPlanReport, DIMENSIONS } from '../rules/lesson-plan-rule.js'

function isAiConfigured() {
  return Boolean(config.ai?.apiBase && config.ai?.apiKey && config.ai?.model)
}

function clampNullableScore(value) {
  if (value === null || value === undefined || value === '') return null
  const num = Number(value)
  if (!Number.isFinite(num)) return null
  return Math.max(0, Math.min(100, Math.round(num)))
}

/** 调用 OpenAI 兼容 Chat Completions 接口，带严格超时与 JSON 解析 */
async function callChatJson({ systemPrompt, userPrompt, fetchImpl = fetch }) {
  const endpoint = `${config.ai.apiBase.replace(/\/$/, '')}/chat/completions`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), config.ai.timeoutMs)

  try {
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.ai.apiKey}`,
      },
      body: JSON.stringify({
        model: config.ai.model,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
      signal: controller.signal,
    })

    if (!response.ok) {
      throw new Error(`AI API 返回状态 ${response.status}`)
    }
    const data = await response.json()
    const rawContent = data?.choices?.[0]?.message?.content
    if (!rawContent || typeof rawContent !== 'string') {
      throw new Error('AI 响应内容为空')
    }
    const cleaned = rawContent.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim()
    return JSON.parse(cleaned)
  } finally {
    clearTimeout(timer)
  }
}

/**
 * 课堂观察三维评估：配置 AI 时优先调用模型，失败自动无感降级回规则引擎。
 */
export async function evaluateObservation(input, options = {}) {
  const baseline = buildObservationReport(input)
  if (!isAiConfigured() && !options.forceAi) {
    return baseline
  }

  try {
    const parsed = await callChatJson({
      fetchImpl: options.fetchImpl,
      systemPrompt:
        '你是教师教育领域的课堂观察评估专家（Professional Vision 理论）。' +
        '请仅返回 JSON 对象，字段：noticingScore(0-100或null), reasoningScore(0-100或null), ' +
        'expressingScore(0-100或null), strengths(字符串数组), improvements(字符串数组)。证据不足时分数必须给 null。',
      userPrompt: JSON.stringify({
        annotationsCount: (input.annotations || []).length,
        referencedCount: (input.annotationIds || []).length,
        factText: input.factText,
        analysisText: input.analysisText,
        suggestionText: input.suggestionText,
      }),
    })

    return {
      ...baseline,
      noticingScore: clampNullableScore(parsed.noticingScore),
      reasoningScore: clampNullableScore(parsed.reasoningScore),
      expressingScore: clampNullableScore(parsed.expressingScore),
      strengths:
        Array.isArray(parsed.strengths) && parsed.strengths.length > 0
          ? parsed.strengths.map(String).slice(0, 6)
          : baseline.strengths,
      improvements:
        Array.isArray(parsed.improvements) && parsed.improvements.length > 0
          ? parsed.improvements.map(String).slice(0, 6)
          : baseline.improvements,
      generatedFrom: 'ai',
      rubricVersion: `ai-${String(config.ai.model || 'llm').slice(0, 16)}`,
      simulated: false,
    }
  } catch (error) {
    console.warn('[ai-fallback][observation]', error.message)
    return baseline
  }
}

/**
 * 教案六维评估：配置 AI 时优先调用模型，失败自动无感降级回规则引擎。
 */
export async function evaluateLessonPlan(input, options = {}) {
  const baseline = buildLessonPlanReport(input)
  if (!isAiConfigured() && !options.forceAi) {
    return baseline
  }

  try {
    const parsed = await callChatJson({
      fetchImpl: options.fetchImpl,
      systemPrompt:
        '你是师范生教案诊断专家。按六个维度评估教案：studentAnalysis(学情分析15%), objectives(教学目标20%), ' +
        'activities(教学活动25%), assessment(评价设计15%), resources(资源与差异15%), reflection(规范与反思10%)。' +
        '请仅返回 JSON：dimensionScores(对象，键为6个维度key，值为0-100或null), suggestions(数组，每项含dimension, priority(P0/P1/P2), advice, evidence)。',
      userPrompt: String(input.text || '').slice(0, 8000),
    })

    const scoreMap = parsed.dimensionScores || {}
    const dimensions = baseline.dimensionResults.map((dim) => {
      const aiScore =
        Object.prototype.hasOwnProperty.call(scoreMap, dim.key)
          ? clampNullableScore(scoreMap[dim.key])
          : dim.score
      return { ...dim, score: aiScore }
    })

    const coreMissing = DIMENSIONS.filter((d) => d.core).some((d) => {
      const hit = dimensions.find((item) => item.key === d.key)
      return hit.score === null
    })
    let totalScore = null
    if (!coreMissing) {
      const weighted = dimensions.reduce((sum, item) => sum + (item.score ?? 0) * item.weight, 0)
      totalScore = Math.round((weighted / 100) * 10) / 10
    }

    const suggestions =
      Array.isArray(parsed.suggestions) && parsed.suggestions.length > 0
        ? parsed.suggestions.slice(0, 8).map((item) => ({
            dimension: String(item.dimension || '综合'),
            priority: ['P0', 'P1', 'P2'].includes(item.priority) ? item.priority : 'P1',
            advice: String(item.advice || ''),
            evidence: String(item.evidence || '结合教案原文综合诊断'),
          }))
        : baseline.suggestions

    return {
      ...baseline,
      totalScore,
      dimensionResults: dimensions,
      missingItems: dimensions.filter((d) => d.score === null).map((d) => d.label),
      suggestions,
      disclaimer: `本报告由 AI 模型（${config.ai.model}）辅助生成，仅作形成性教学练习参考，不替代指导教师人工评定。`,
      rubricVersion: `ai-${String(config.ai.model || 'llm').slice(0, 16)}`,
      simulated: false,
    }
  } catch (error) {
    console.warn('[ai-fallback][lesson-plan]', error.message)
    return baseline
  }
}
