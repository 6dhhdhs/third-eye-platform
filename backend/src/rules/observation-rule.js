/**
 * 课堂观察三维报告 · 规则引擎（P0）
 *
 * 明确边界：这是规则打分，不是智能诊断。所有出口都带 simulated:true，
 * 前端必须显示「演示结果」。证据不足时返回 null，不得用 0 分或高分兜底。
 */

export const OBSERVATION_RUBRIC_VERSION = 'rule-v0'

/** 从评课正文中提取 mm:ss 形式的时间戳（兼容中文全角冒号） */
export function extractTimestamps(text) {
  const matches = String(text || '').match(/\b(\d{1,2})[:：]([0-5]\d)\b/g) || []
  return [...new Set(matches.map((item) => item.replace('：', ':')))]
}

function clampScore(value) {
  return Math.max(0, Math.min(100, Math.round(value)))
}

export function buildObservationReport({ factText, analysisText, suggestionText, annotationIds, annotations }) {
  const list = Array.isArray(annotations) ? annotations : []
  const annotationCount = list.length
  const typeCount = new Set(list.map((item) => item.eventType ?? item.event_type)).size
  const referencedCount = Array.isArray(annotationIds) ? annotationIds.length : 0

  // 注意 Noticing：标注数量 + 类型覆盖度
  let noticing = null
  if (annotationCount >= 5 && typeCount >= 3) noticing = 88
  else if (annotationCount >= 5) noticing = 80
  else if (annotationCount >= 3 && typeCount >= 2) noticing = 72
  else if (annotationCount >= 1) noticing = 58

  // 推理 Reasoning：是否用标注/时间戳支撑解释
  let reasoning = null
  if (referencedCount >= 1) {
    reasoning = referencedCount >= 3 ? 78 : 66
    const timestamps = extractTimestamps(`${factText}\n${analysisText}`)
    if (timestamps.length >= 2) reasoning += 8
    if ([...String(analysisText || '')].length >= 60) reasoning += 5
    reasoning = clampScore(reasoning)
  }

  // 表述 Expressing：三段结构与字数（提交时已强制 ≥20 字）
  const lengths = [factText, analysisText, suggestionText].map(
    (value) => [...String(value || '')].length,
  )
  let expressing = null
  if (lengths.every((length) => length >= 40)) expressing = 85
  else if (lengths.every((length) => length >= 20)) expressing = 75
  else if (lengths.some((length) => length >= 20)) expressing = 55

  const strengths = []
  const improvements = []

  if (annotationCount >= 3) strengths.push(`记录了 ${annotationCount} 条标注，覆盖 ${typeCount} 类教学事件。`)
  else improvements.push('标注数量偏少，建议至少记录 5 条不同类型的事件，便于形成证据链。')

  if (typeCount >= 3) strengths.push(`事件类型覆盖 ${typeCount} 类，观察视角较完整。`)
  else improvements.push('事件类型较单一，可补充师生互动、小组合作等类型。')

  if (referencedCount >= 1) strengths.push(`评课引用了 ${referencedCount} 条标注，结论有据可查。`)
  else improvements.push('评课未引用标注，建议把判断落实到具体时间点的课堂事实。')

  if (extractTimestamps(`${factText}\n${analysisText}`).length >= 2) {
    strengths.push('正文使用了时间戳定位，便于他人复核。')
  } else {
    improvements.push('正文可加入 mm:ss 时间戳，提高证据的可复核性。')
  }

  if (lengths.every((length) => length >= 40)) strengths.push('三段结构完整，表述充分。')
  else improvements.push('建议补足「事实—解释—建议」三段，每段不少于 40 字。')

  return {
    noticingScore: noticing,
    reasoningScore: reasoning,
    expressingScore: expressing,
    strengths,
    improvements,
    evidence: {
      annotationCount,
      typeCount,
      referencedCount,
      timestamps: extractTimestamps(`${factText}\n${analysisText}`),
      annotationIds: Array.isArray(annotationIds) ? annotationIds : [],
    },
    generatedFrom: 'rule',
    rubricVersion: OBSERVATION_RUBRIC_VERSION,
    simulated: true,
  }
}
