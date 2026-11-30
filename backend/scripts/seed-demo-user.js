/**
 * 创建平台演示账号（可重复执行，已存在时跳过）：
 *   1. 师范生账号：linsiqi@example.com / demo1234
 *   2. 管理员账号：admin@thirdeye.edu.cn / admin1234
 */
import { closePool, pingDatabase, pool } from '../src/db.js'
import {
  findPublicUserByEmail,
  register,
} from '../src/services/auth.service.js'
import { hashPassword } from '../src/utils/password.js'

const DEMO_STUDENT = {
  nickname: '林思琪',
  email: 'linsiqi@example.com',
  password: 'demo1234',
}

const DEMO_TEACHER = {
  username: 'teacher',
  nickname: '张明远老师',
  email: 'teacher@thirdeye.edu.cn',
  password: 'teacher1234',
}

const DEMO_ADMIN = {
  username: 'admin',
  nickname: '系统管理员',
  email: 'admin@thirdeye.edu.cn',
  password: 'admin1234',
}

async function seedStudent() {
  const existing = await findPublicUserByEmail(DEMO_STUDENT.email)
  if (existing) {
    console.log(`师范生演示账号已存在，跳过：${DEMO_STUDENT.email}（id=${existing.id}）`)
    return
  }
  const user = await register(DEMO_STUDENT)
  console.log(`师范生演示账号创建成功：${DEMO_STUDENT.email} / ${DEMO_STUDENT.password}（id=${user.id}）`)
}

async function seedAdmin() {
  const existing = await findPublicUserByEmail(DEMO_ADMIN.email)
  if (existing) {
    if (existing.role !== 'admin') {
      await pool.execute("UPDATE users SET role = 'admin', status = 'active' WHERE id = ?", [
        existing.id,
      ])
      console.log(`已将账号提升为管理员：${DEMO_ADMIN.email}（id=${existing.id}）`)
    } else {
      console.log(`管理员演示账号已存在，跳过：${DEMO_ADMIN.email}（id=${existing.id}）`)
    }
    return
  }

  const hash = await hashPassword(DEMO_ADMIN.password)
  const [res] = await pool.execute(
    `INSERT INTO users
       (username, password_hash, nickname, email, role, status, timezone)
     VALUES (?, ?, ?, ?, 'admin', 'active', 'Asia/Shanghai')`,
    [DEMO_ADMIN.username, hash, DEMO_ADMIN.nickname, DEMO_ADMIN.email],
  )
  console.log(`管理员演示账号创建成功：${DEMO_ADMIN.email} / ${DEMO_ADMIN.password}（id=${res.insertId}）`)
}

async function seedTeacher() {
  const existing = await findPublicUserByEmail(DEMO_TEACHER.email)
  if (existing) {
    if (existing.role !== 'teacher') {
      await pool.execute("UPDATE users SET role = 'teacher', status = 'active' WHERE id = ?", [
        existing.id,
      ])
      console.log(`已将账号设置为指导教师：${DEMO_TEACHER.email}（id=${existing.id}）`)
    } else {
      console.log(`指导教师演示账号已存在，跳过：${DEMO_TEACHER.email}（id=${existing.id}）`)
    }
    return
  }

  const hash = await hashPassword(DEMO_TEACHER.password)
  const [res] = await pool.execute(
    `INSERT INTO users
       (username, password_hash, nickname, email, role, status, timezone)
     VALUES (?, ?, ?, ?, 'teacher', 'active', 'Asia/Shanghai')`,
    [DEMO_TEACHER.username, hash, DEMO_TEACHER.nickname, DEMO_TEACHER.email],
  )
  console.log(`指导教师演示账号创建成功：${DEMO_TEACHER.email} / ${DEMO_TEACHER.password}（id=${res.insertId}）`)
}

async function seedInitialNotification() {
  const student = await findPublicUserByEmail(DEMO_STUDENT.email)
  if (!student) return
  const [[cnt]] = await pool.execute('SELECT COUNT(*) AS c FROM notifications WHERE user_id = ?', [
    student.id,
  ])
  if (Number(cnt?.c || 0) > 0) return
  await pool.execute(
    `INSERT INTO notifications (user_id, kind, title, body, link_url)
     VALUES (?, 'system', '欢迎进入第三只眼教学实训平台',
             '已为你更新 7 部真实教学视频课例与 Word/PDF 教案解析能力，开始今天的课堂观察训练吧！',
             'courses.html')`,
    [student.id],
  )
}

async function main() {
  try {
    await pingDatabase()
  } catch (error) {
    console.error('数据库连接失败：', error.message)
    console.error('请先启动 MySQL（docker compose up -d），并检查 backend/.env。')
    process.exitCode = 1
    return
  }

  await seedStudent()
  await seedTeacher()
  await seedAdmin()
  await seedInitialNotification()
}

main()
  .catch((error) => {
    console.error('创建演示账号失败：', error)
    process.exitCode = 1
  })
  .finally(async () => {
    await closePool()
  })
