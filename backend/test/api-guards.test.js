process.env.NODE_ENV = 'test'
process.env.JWT_SECRET =
  'test-secret-0123456789abcdef0123456789abcdef0123456789abcdef'
process.env.BCRYPT_ROUNDS = '4'
process.env.RATE_LIMIT_LOGIN_MAX = '1000'
process.env.RATE_LIMIT_REGISTER_MAX = '1000'

import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'

const { createApp } = await import('../src/app.js')

let server
let baseUrl

before(async () => {
  server = createApp().listen(0)
  await once(server, 'listening')
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  await new Promise((resolve) => server.close(resolve))
})

async function request(path, { method = 'GET', body, token } = {}) {
  const headers = {}
  if (body !== undefined) headers['content-type'] = 'application/json'
  if (token) headers.authorization = `Bearer ${token}`

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await response.text()
  return { status: response.status, body: text ? JSON.parse(text) : null }
}

// 清单 §8 中所有需要登录的接口：未带 token 一律 401，且不触达数据库
const PROTECTED_ROUTES = [
  ['GET', '/api/home'],
  ['GET', '/api/courses'],
  ['GET', '/api/courses/1'],
  ['POST', '/api/lessons/1/progress'],
  ['POST', '/api/lessons/1/complete'],
  ['GET', '/api/checkins/today'],
  ['POST', '/api/checkins'],
  ['GET', '/api/checkins/calendar'],
  ['GET', '/api/observation-tasks'],
  ['GET', '/api/observation-tasks/1'],
  ['POST', '/api/observation-tasks/1/annotations'],
  ['PATCH', '/api/annotations/1'],
  ['DELETE', '/api/annotations/1'],
  ['PUT', '/api/observation-tasks/1/review'],
  ['POST', '/api/observation-tasks/1/review/submit'],
  ['GET', '/api/observation-tasks/1/report'],
  ['GET', '/api/lesson-plans'],
  ['POST', '/api/lesson-plan-submissions'],
  ['POST', '/api/lesson-plan-submissions/1/file'],
  ['POST', '/api/lesson-plan-submissions/1/analyze'],
  ['POST', '/api/lesson-plan-submissions/1/reflection'],
  ['GET', '/api/lesson-plan-submissions/1'],
  ['GET', '/api/lesson-plan-submissions/1/report'],
  ['GET', '/api/profile'],
  ['PATCH', '/api/users/me'],
  ['PUT', '/api/users/me/password'],
  ['POST', '/api/users/me/avatar'],
  ['DELETE', '/api/users/me/avatar'],
]

for (const [method, path] of PROTECTED_ROUTES) {
  test(`${method} ${path} 未登录返回 401`, async () => {
    const { status, body } = await request(path, {
      method,
      body: method === 'GET' ? undefined : {},
    })
    assert.equal(status, 401)
    assert.equal(body.ok, false)
    assert.equal(body.error.code, 'UNAUTHORIZED')
  })
}

test('伪造 token 返回 401', async () => {
  const { status, body } = await request('/api/home', { token: 'not-a-jwt' })
  assert.equal(status, 401)
  assert.equal(body.ok, false)
})

test('未知接口返回统一 404 结构', async () => {
  const { status, body } = await request('/api/does-not-exist')
  assert.equal(status, 404)
  assert.equal(body.ok, false)
  assert.equal(body.error.code, 'NOT_FOUND')
})

test('不存在的上传文件走统一 404，而不是 500', async () => {
  const { status, body } = await request('/uploads/avatars/nope.png')
  assert.equal(status, 404)
  assert.equal(body.ok, false)
})

test('首页聚合接口与个人中心接口在未登录时不会泄露数据', async () => {
  const home = await request('/api/home')
  const profile = await request('/api/profile')
  assert.equal(home.body.data, undefined)
  assert.equal(profile.body.data, undefined)
})
