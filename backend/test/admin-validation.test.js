import test from 'node:test'
import assert from 'node:assert/strict'
import {
  validateAdminCourse,
  validateAdminCreateUser,
  validateAdminLesson,
  validateAdminObservationTask,
  validateAdminResetPassword,
  validateAdminUpdateUser,
  validateExternalVideoAsset,
  validateVideoAssetMeta,
} from '../src/utils/admin-validation.js'
import { detectVideoExtension } from '../src/utils/file-signature.js'
import { extractLessonPlanText } from '../src/utils/document-parser.js'

process.env.JWT_SECRET ||= 'test-secret-key-at-least-32-characters-long-0000'
const { requireRole } = await import('../src/middleware/auth.js')

test('requireRole：拦截非管理员并返回 403 FORBIDDEN，放行管理员', () => {
  const guard = requireRole('admin')

  let capturedError = null
  guard({ auth: { userId: 1, role: 'student' } }, {}, (err) => {
    capturedError = err
  })
  assert.ok(capturedError)
  assert.equal(capturedError.status, 403)
  assert.equal(capturedError.code, 'FORBIDDEN')

  let passed = false
  guard({ auth: { userId: 2, role: 'admin' } }, {}, (err) => {
    assert.equal(err, undefined)
    passed = true
  })
  assert.equal(passed, true)
})

test('validateAdminCreateUser：校验邮箱、角色与密码长度', () => {
  const ok = validateAdminCreateUser({
    nickname: '王老师',
    email: 'Teacher@Example.com',
    password: 'password123',
    role: 'teacher',
  })
  assert.equal(ok.ok, true)
  assert.equal(ok.value.email, 'teacher@example.com')
  assert.equal(ok.value.role, 'teacher')

  const bad = validateAdminCreateUser({
    nickname: 'a',
    email: 'bad-email',
    password: '123',
    role: 'superman',
  })
  assert.equal(bad.ok, false)
  assert.ok(bad.errors.nickname)
  assert.ok(bad.errors.email)
  assert.ok(bad.errors.password)
  assert.ok(bad.errors.role)
})

test('validateAdminUpdateUser：拒绝空更新和非法状态', () => {
  assert.equal(validateAdminUpdateUser({}).ok, false)
  assert.equal(validateAdminUpdateUser({ status: 'deleted' }).ok, false)
  assert.equal(validateAdminUpdateUser({ role: 'admin', status: 'active' }).ok, true)
})

test('validateAdminResetPassword：要求至少 8 位密码', () => {
  assert.equal(validateAdminResetPassword({ newPassword: '1234567' }).ok, false)
  assert.equal(validateAdminResetPassword({ newPassword: 'newpass123' }).ok, true)
})

test('validateAdminCourse / Lesson / ObservationTask：校验必填字段与状态枚举', () => {
  assert.equal(
    validateAdminCourse({
      title: '中学语文课堂观察',
      subject: '语文',
      category: '必修',
      status: 'published',
    }).ok,
    true,
  )
  assert.equal(validateAdminCourse({ title: '', subject: '' }).ok, false)

  assert.equal(
    validateAdminLesson({ title: '第一章', durationSeconds: 900, sortOrder: 1 }).ok,
    true,
  )
  assert.equal(
    validateAdminLesson({ title: '第一章', durationSeconds: -10, sortOrder: 1 }).ok,
    false,
  )

  assert.equal(
    validateAdminObservationTask({
      lessonId: 1,
      title: '《背影》观察训练',
      durationSeconds: 1800,
      status: 'published',
    }).ok,
    true,
  )
  assert.equal(validateAdminObservationTask({ lessonId: 0, title: '' }).ok, false)
})

test('validateVideoAssetMeta / validateExternalVideoAsset：校验素材元数据与外链协议', () => {
  assert.equal(
    validateVideoAssetMeta({
      title: '翻转课堂教学实录',
      subject: '语文',
      gradeLevel: '中学',
      category: '课堂实录',
      status: 'published',
    }).ok,
    true,
  )
  assert.equal(
    validateVideoAssetMeta({ title: '测试', category: '非法分类' }).ok,
    false,
  )
  assert.equal(
    validateExternalVideoAsset({
      title: '公开课',
      videoUrl: 'https://example.edu/video.mp4',
      category: '学科示范课',
    }).ok,
    true,
  )
  assert.equal(
    validateExternalVideoAsset({
      title: '非法协议',
      videoUrl: 'javascript:alert(1)',
      category: '课堂实录',
    }).ok,
    false,
  )
})

test('detectVideoExtension：通过文件头魔数识别 MP4 与 WebM 并拒绝伪造文件', () => {
  const mp4Buf = Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d])
  assert.equal(detectVideoExtension(mp4Buf), '.mp4')

  const webmBuf = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01, 0x42, 0xf7, 0x81])
  assert.equal(detectVideoExtension(webmBuf), '.webm')

  const fakeBuf = Buffer.from('<html>not a video file</html>')
  assert.equal(detectVideoExtension(fakeBuf), null)
})

test('extractLessonPlanText：支持 txt/md 正文提取并拦截非法格式与过短文本', async () => {
  const sample = Buffer.from('一、教学目标\n本节课通过文本细读帮助学生理解《背影》的叙事结构与情感线索。', 'utf8')
  const ok = await extractLessonPlanText(sample, '背影教案.md')
  assert.equal(ok.ext, '.md')
  assert.ok(ok.textContent.includes('《背影》'))

  await assert.rejects(
    () => extractLessonPlanText(sample, '恶意脚本.exe'),
    (err) => err.status === 415,
  )

  await assert.rejects(
    () => extractLessonPlanText(Buffer.from('太短', 'utf8'), 'short.txt'),
    (err) => err.status === 422,
  )
})
