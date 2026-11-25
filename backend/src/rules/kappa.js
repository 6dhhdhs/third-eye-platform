/**
 * 多观察者一致性分析 · Cohen's Kappa（κ）
 *
 * 理论依据：将不同观察者在课堂录像时间轴上的事件打点映射到等长时间窗（默认 15 秒），
 * 仅在至少一方有观察标注的活跃时间窗上计算观测一致率 Po、随机期望一致率 Pe 与 κ 系数，
 * 避免大量空白时间窗导致一致率虚高。
 */

const NONE_LABEL = '未标注'

/** Landis & Koch (1977) 一致性解释标准 */
export function kappaLevel(kappa) {
  if (kappa == null || Number.isNaN(kappa)) return '样本不足'
  if (kappa >= 0.81) return '几乎完全一致'
  if (kappa >= 0.61) return '高度一致'
  if (kappa >= 0.41) return '中等一致'
  if (kappa >= 0.21) return '一般一致'
  if (kappa >= 0) return '较弱一致'
  return '低于随机一致'
}

/**
 * 标准 Cohen's Kappa 计算
 * @param {string[]} labelsA
 * @param {string[]} labelsB
 */
export function computeCohensKappa(labelsA, labelsB) {
  const n = Math.min(labelsA.length, labelsB.length)
  if (n === 0) {
    return {
      kappa: null,
      observedAgreement: null,
      expectedAgreement: null,
      matchedWindows: 0,
      totalWindows: 0,
      level: '样本不足',
    }
  }

  let matched = 0
  const countA = new Map()
  const countB = new Map()
  const categories = new Set()

  for (let i = 0; i < n; i += 1) {
    const a = labelsA[i]
    const b = labelsB[i]
    if (a === b) matched += 1
    countA.set(a, (countA.get(a) || 0) + 1)
    countB.set(b, (countB.get(b) || 0) + 1)
    categories.add(a)
    categories.add(b)
  }

  const po = matched / n
  let pe = 0
  for (const cat of categories) {
    pe += ((countA.get(cat) || 0) / n) * ((countB.get(cat) || 0) / n)
  }

  let kappa
  if (Math.abs(1 - pe) < 1e-12) {
    kappa = po === 1 ? 1 : 0
  } else {
    kappa = (po - pe) / (1 - pe)
  }

  const round3 = (v) => Math.round(v * 1000) / 1000
  const roundedKappa = round3(kappa)

  return {
    kappa: roundedKappa,
    observedAgreement: round3(po),
    expectedAgreement: round3(pe),
    matchedWindows: matched,
    totalWindows: n,
    level: kappaLevel(roundedKappa),
  }
}

/** 将标注数组按时间窗聚合：同一时间窗取最后一条标注的事件类型 */
function toWindowMap(annotations, windowSeconds) {
  const map = new Map()
  for (const item of annotations || []) {
    const sec = Number(item.videoSecond ?? item.video_second ?? 0)
    const type = item.eventType ?? item.event_type ?? '其他'
    const slot = Math.max(0, Math.floor(sec / windowSeconds))
    map.set(slot, type)
  }
  return map
}

function formatSlot(slot, windowSeconds) {
  const start = slot * windowSeconds
  const m = Math.floor(start / 60)
  const s = start % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

/** 比较两位观察者在活跃时间窗上的一致性与分歧点 */
export function compareObservers(annotationsA, annotationsB, { windowSeconds = 15 } = {}) {
  const mapA = toWindowMap(annotationsA, windowSeconds)
  const mapB = toWindowMap(annotationsB, windowSeconds)
  const activeSlots = [...new Set([...mapA.keys(), ...mapB.keys()])].sort((a, b) => a - b)

  if (activeSlots.length === 0) {
    return {
      ...computeCohensKappa([], []),
      disagreements: [],
    }
  }

  const labelsA = []
  const labelsB = []
  const disagreements = []

  for (const slot of activeSlots) {
    const a = mapA.get(slot) || NONE_LABEL
    const b = mapB.get(slot) || NONE_LABEL
    labelsA.push(a)
    labelsB.push(b)
    if (a !== b && disagreements.length < 5) {
      disagreements.push({
        time: formatSlot(slot, windowSeconds),
        mine: a,
        peer: b,
      })
    }
  }

  return {
    ...computeCohensKappa(labelsA, labelsB),
    disagreements,
  }
}

/**
 * 汇总当前用户与同课例多名同伴观察者的多观察者一致性分析
 */
export function evaluateObserverConsistency({
  userAnnotations = [],
  peerGroups = [],
  windowSeconds = 15,
}) {
  if (!Array.isArray(userAnnotations) || userAnnotations.length === 0) {
    return {
      available: false,
      windowSeconds,
      peerCount: peerGroups.length,
      averageKappa: null,
      averageObservedAgreement: null,
      averageExpectedAgreement: null,
      level: '样本不足',
      pairs: [],
      summary: '当前尚未记录观察标注，无法计算多观察者一致性。',
    }
  }

  if (!Array.isArray(peerGroups) || peerGroups.length === 0) {
    return {
      available: false,
      windowSeconds,
      peerCount: 0,
      averageKappa: null,
      averageObservedAgreement: null,
      averageExpectedAgreement: null,
      level: '待多人协作',
      pairs: [],
      summary: '同课例目前仅有你一人的标注记录；同组其他成员完成本课例打点后，将自动计算多观察者 Cohen’s Kappa 一致性系数。',
    }
  }

  const pairs = peerGroups.map((peer, index) => {
    const result = compareObservers(userAnnotations, peer.annotations, { windowSeconds })
    return {
      label: `同伴观察者 #${index + 1}`,
      peerAnnotationCount: (peer.annotations || []).length,
      ...result,
    }
  })

  const valid = pairs.filter((item) => item.kappa != null)
  const avg = (getter) => {
    if (valid.length === 0) return null
    const sum = valid.reduce((acc, item) => acc + getter(item), 0)
    return Math.round((sum / valid.length) * 1000) / 1000
  }

  const averageKappa = avg((p) => p.kappa)
  const averageObservedAgreement = avg((p) => p.observedAgreement)
  const averageExpectedAgreement = avg((p) => p.expectedAgreement)
  const level = kappaLevel(averageKappa)

  return {
    available: valid.length > 0,
    windowSeconds,
    peerCount: peerGroups.length,
    averageKappa,
    averageObservedAgreement,
    averageExpectedAgreement,
    level,
    pairs,
    summary:
      valid.length > 0
        ? `已与同课例 ${peerGroups.length} 位同伴的标注按 ${windowSeconds} 秒时间窗对齐，平均 Cohen's Kappa = ${averageKappa}（${level}），观测一致率 ${Math.round(averageObservedAgreement * 100)}%。`
        : '同伴标注样本不足，暂无法计算一致性。',
  }
}
