/**
 * 通过文件头魔数（Magic Bytes）识别图片真实格式，
 * 防止攻击者伪造 HTTP Content-Type 上传非图片文件。
 */
export function detectAvatarExtension(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return '.jpg'
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return '.png'
  }
  // WebP: RIFF....WEBP
  if (
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return '.webp'
  }
  return null
}

/**
 * 通过文件头魔数识别视频真实格式（MP4 / WebM），防止伪造扩展名或 MIME。
 */
export function detectVideoExtension(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null
  // ISO Base Media File Format (MP4 / M4V / MOV): bytes 4..7 == 'ftyp'
  if (buffer.toString('ascii', 4, 8) === 'ftyp') {
    return '.mp4'
  }
  // WebM / Matroska EBML header: 1A 45 DF A3
  if (
    buffer[0] === 0x1a &&
    buffer[1] === 0x45 &&
    buffer[2] === 0xdf &&
    buffer[3] === 0xa3
  ) {
    return '.webm'
  }
  return null
}
