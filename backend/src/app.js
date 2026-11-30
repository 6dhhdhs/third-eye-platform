import path from 'node:path'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { config } from './config.js'
import { pingDatabase } from './db.js'
import authRouter from './routes/auth.routes.js'
import homeRouter from './routes/home.routes.js'
import courseRouter from './routes/course.routes.js'
import lessonRouter from './routes/lesson.routes.js'
import checkinRouter from './routes/checkin.routes.js'
import observationRouter from './routes/observation.routes.js'
import annotationRouter from './routes/annotation.routes.js'
import lessonPlanRouter from './routes/lesson-plan.routes.js'
import lessonPlanSubmissionRouter from './routes/lesson-plan-submission.routes.js'
import userRouter from './routes/user.routes.js'
import profileRouter from './routes/profile.routes.js'
import recommendationRouter from './routes/recommendation.routes.js'
import speakingRouter from './routes/speaking.routes.js'
import videoRouter from './routes/video.routes.js'
import notificationRouter from './routes/notification.routes.js'
import teacherRouter from './routes/teacher.routes.js'
import adminRouter from './routes/admin.routes.js'
import {
  errorHandler,
  notFoundHandler,
} from './middleware/error-handler.js'
import { requestLogger } from './middleware/request-logger.js'
import { ErrorCodes } from './utils/AppError.js'

function corsOrigin(origin, callback) {
  // 同源请求、curl、服务端调用没有 Origin 头，直接放行
  if (!origin) return callback(null, true)
  if (
    config.corsOrigins.includes('*') ||
    config.corsOrigins.includes(origin)
  ) {
    return callback(null, true)
  }
  // 不抛错，只是不下发 CORS 头，由浏览器拦截
  return callback(null, false)
}

export function createApp() {
  const app = express()

  app.disable('x-powered-by')
  if (config.trustProxy) app.set('trust proxy', 1)

  app.use(helmet())
  app.use(
    cors({
      origin: corsOrigin,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 86400,
    }),
  )
  app.use(express.json({ limit: '256kb' }))
  app.use(requestLogger)

  app.get('/api/health', (req, res) => {
    res.json({
      ok: true,
      data: {
        status: 'ok',
        service: 'third-eye-backend',
        time: new Date().toISOString(),
      },
    })
  })

  app.get('/api/health/db', async (req, res, next) => {
    try {
      await pingDatabase()
      res.json({ ok: true, data: { status: 'ok', database: config.db.database } })
    } catch (error) {
      console.error('[db-health]', error.message)
      res.status(503).json({
        ok: false,
        error: {
          code: ErrorCodes.DATABASE_UNAVAILABLE,
          message: '数据库暂时不可用，请确认 MySQL 已启动。',
        },
      })
    }
  })

  app.use('/api/auth', authRouter)
  app.use('/api/home', homeRouter)
  app.use('/api/courses', courseRouter)
  app.use('/api/lessons', lessonRouter)
  app.use('/api/checkins', checkinRouter)
  app.use('/api/observation-tasks', observationRouter)
  app.use('/api/annotations', annotationRouter)
  app.use('/api/lesson-plans', lessonPlanRouter)
  app.use('/api/lesson-plan-submissions', lessonPlanSubmissionRouter)
  app.use('/api/users', userRouter)
  app.use('/api/profile', profileRouter)
  app.use('/api/recommendations', recommendationRouter)
  app.use('/api/speaking-submissions', speakingRouter)
  app.use('/api/videos', videoRouter)
  app.use('/api/notifications', notificationRouter)
  app.use('/api/teacher', teacherRouter)
  app.use('/api/admin', adminRouter)

  // 仅公开头像目录（uploads/avatars）与教学视频素材目录（uploads/videos），
  // 私密教案目录（uploads/plans）严禁静态暴露。
  // 去掉 helmet 默认的 same-origin 资源策略，否则前端在别的端口/域名下加载媒体会被拦截。
  app.use(
    '/uploads/avatars',
    express.static(path.join(config.uploadsDir, 'avatars'), {
      index: false,
      maxAge: '7d',
      setHeaders(res) {
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin')
      },
    }),
  )
  app.use(
    '/uploads/videos',
    express.static(path.join(config.uploadsDir, 'videos'), {
      index: false,
      acceptRanges: true,
      maxAge: '7d',
      setHeaders(res) {
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin')
      },
    }),
  )

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
