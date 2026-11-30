import path from 'node:path'
import mammoth from 'mammoth'
import { PDFParse } from 'pdf-parse'
import { AppError, ErrorCodes } from './AppError.js'

export const SUPPORTED_PLAN_EXTENSIONS = Object.freeze(['.txt', '.md', '.docx', '.pdf'])

/**
 * 统一解析教案文档正文，支持 .txt / .md / .docx / .pdf。
 */
export async function extractLessonPlanText(buffer, originalName = 'lesson-plan.txt') {
  const ext = path.extname(String(originalName || '')).toLowerCase()
  if (!SUPPORTED_PLAN_EXTENSIONS.includes(ext)) {
    throw new AppError(
      415,
      ErrorCodes.UNSUPPORTED_FILE,
      '教案文档仅支持 .docx、.pdf、.txt、.md 格式。',
    )
  }

  let rawText = ''
  try {
    if (ext === '.txt' || ext === '.md') {
      rawText = buffer.toString('utf8')
    } else if (ext === '.docx') {
      const res = await mammoth.extractRawText({ buffer })
      rawText = res?.value || ''
    } else if (ext === '.pdf') {
      const parser = new PDFParse({ data: buffer })
      try {
        const res = await parser.getText()
        rawText = res?.text || ''
      } finally {
        if (typeof parser.destroy === 'function') {
          await parser.destroy().catch(() => {})
        }
      }
    }
  } catch (error) {
    throw new AppError(
      422,
      ErrorCodes.PARSE_FAILED,
      `解析 ${ext} 文档失败（请确认文件未损坏且非纯图片扫描件），也可直接粘贴教案正文。`,
    )
  }

  const normalized = String(rawText)
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

  if ([...normalized].length < 10) {
    throw new AppError(
      422,
      ErrorCodes.PARSE_FAILED,
      '提取到的教案文字过短（可能是纯图片 PDF），请检查文件或直接粘贴正文。',
    )
  }
  if ([...normalized].length > 50000) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, '教案正文不能超过 50000 个字符。')
  }

  return { ext, textContent: normalized }
}
