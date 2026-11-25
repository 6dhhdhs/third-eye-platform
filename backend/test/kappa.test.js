import test from 'node:test'
import assert from 'node:assert/strict'
import {
  compareObservers,
  computeCohensKappa,
  evaluateObserverConsistency,
  kappaLevel,
} from '../src/rules/kappa.js'

test('computeCohensKappa：完全一致时 κ = 1 且为几乎完全一致', () => {
  const a = ['教师提问', '学生回应', '师生互动', '教师反馈']
  const b = ['教师提问', '学生回应', '师生互动', '教师反馈']
  const res = computeCohensKappa(a, b)
  assert.equal(res.kappa, 1)
  assert.equal(res.observedAgreement, 1)
  assert.equal(res.level, '几乎完全一致')
})

test('computeCohensKappa：经典混淆矩阵数值精确', () => {
  // Po = 0.75, Pe = (0.5*0.5 + 0.5*0.5) = 0.5 => kappa = (0.75 - 0.5) / 0.5 = 0.5
  const a = ['教师提问', '教师提问', '学生回应', '学生回应']
  const b = ['教师提问', '学生回应', '学生回应', '学生回应']
  // a: 2/4, 2/4; b: 1/4, 3/4 -> Po = 3/4 = 0.75, Pe = 0.5*0.25 + 0.5*0.75 = 0.5 -> kappa = 0.5
  const res = computeCohensKappa(a, b)
  assert.equal(res.observedAgreement, 0.75)
  assert.equal(res.expectedAgreement, 0.5)
  assert.equal(res.kappa, 0.5)
  assert.equal(res.level, '中等一致')
})

test('computeCohensKappa：空输入返回 null 与样本不足', () => {
  const res = computeCohensKappa([], [])
  assert.equal(res.kappa, null)
  assert.equal(res.level, '样本不足')
})

test('compareObservers：按 15 秒时间窗对齐并输出分歧点', () => {
  const mine = [
    { videoSecond: 10, eventType: '教师提问' },
    { videoSecond: 32, eventType: '学生回应' },
    { videoSecond: 50, eventType: '师生互动' },
  ]
  const peer = [
    { videoSecond: 12, eventType: '教师提问' }, // 同 slot 0 一致
    { videoSecond: 35, eventType: '教师反馈' }, // 同 slot 2 分歧
    { videoSecond: 55, eventType: '师生互动' }, // 同 slot 3 一致
  ]
  const res = compareObservers(mine, peer, { windowSeconds: 15 })
  assert.equal(res.totalWindows, 3)
  assert.equal(res.matchedWindows, 2)
  assert.equal(res.disagreements.length, 1)
  assert.equal(res.disagreements[0].mine, '学生回应')
  assert.equal(res.disagreements[0].peer, '教师反馈')
})

test('evaluateObserverConsistency：无同伴时提示待多人协作，有同伴时算平均 κ', () => {
  const mine = [
    { videoSecond: 5, eventType: '教师提问' },
    { videoSecond: 20, eventType: '学生回应' },
  ]
  const solo = evaluateObserverConsistency({ userAnnotations: mine, peerGroups: [] })
  assert.equal(solo.available, false)
  assert.equal(solo.peerCount, 0)
  assert.equal(solo.level, '待多人协作')

  const multi = evaluateObserverConsistency({
    userAnnotations: mine,
    peerGroups: [{ annotations: mine }],
  })
  assert.equal(multi.available, true)
  assert.equal(multi.peerCount, 1)
  assert.equal(multi.averageKappa, 1)
  assert.equal(kappaLevel(multi.averageKappa), '几乎完全一致')
})
