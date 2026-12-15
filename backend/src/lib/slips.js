const crypto = require('crypto')
const prisma = require('../db')
const { HttpError } = require('./errors')

// =====================================================
// เก็บรูปสลิปโอนเงินของลูกค้า
//   - เก็บในตาราง slip_files ของฐานข้อมูล (Vercel เขียนไฟล์ลงดิสก์ถาวรไม่ได้) ไม่เสิร์ฟเป็นสาธารณะ
//   - พนักงาน/แอดมินดูได้ผ่าน API ที่ตรวจสิทธิ์เท่านั้น
//   - ตรวจประเภทไฟล์จากเนื้อไฟล์จริง (JPEG / PNG / WebP) ไม่เชื่อนามสกุลที่ลูกค้าส่งมา
// =====================================================

const MAX_BYTES = 6 * 1024 * 1024

function detectType(buf) {
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' }
  }

  if (buf.length > 8 && buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { ext: 'png', mime: 'image/png' }
  }

  if (
    buf.length > 12 &&
    buf.slice(0, 4).toString('ascii') === 'RIFF' &&
    buf.slice(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' }
  }

  return null
}

async function saveSlip(buf) {
  if (!Buffer.isBuffer(buf) || buf.length === 0) {
    throw new HttpError(400, 'ไม่พบรูปสลิป กรุณาเลือกรูปแล้วลองใหม่')
  }

  if (buf.length > MAX_BYTES) {
    throw new HttpError(413, 'รูปสลิปใหญ่เกินไป (ไม่เกิน 6 MB)')
  }

  const type = detectType(buf)

  if (!type) {
    throw new HttpError(400, 'รองรับเฉพาะรูปภาพ JPG, PNG หรือ WebP')
  }

  const name = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}.${type.ext}`

  await prisma.slipFile.create({ data: { name, mime: type.mime, data: buf } })

  return name
}

// คืน { buf, mime } หรือ null ถ้าไม่มีรูป (ตรวจรูปแบบชื่อก่อน กันค่าแปลก ๆ)
async function slipFile(name) {
  const safe = String(name || '')

  if (!/^[0-9]+-[0-9a-f]{16}\.(jpg|png|webp)$/.test(safe)) return null

  const row = await prisma.slipFile.findUnique({ where: { name: safe } })

  return row ? { buf: Buffer.from(row.data), mime: row.mime } : null
}

async function removeSlip(name) {
  try {
    await prisma.slipFile.deleteMany({ where: { name: String(name || '') } })
  } catch {
    // ลบไม่ได้ก็ไม่เป็นไร
  }
}

const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex')

const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }
const mimeOf = name => MIME[String(name || '').split('.').pop().toLowerCase()] || null

module.exports = { saveSlip, slipFile, removeSlip, sha256, mimeOf, MAX_BYTES }
