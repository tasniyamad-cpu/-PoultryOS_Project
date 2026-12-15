// รูปสินค้าที่แอดมินอัปโหลด: เก็บในตาราง slip_files (ชื่อ menu-<id>) ใช้ได้ทั้งในเครื่องและบน Vercel
// GET    /api/menu-image/:id               ทุกหน้าเรียกใช้ (ไม่มีรูป = 404 แล้วหน้าเว็บใช้รูปเดิมของระบบ)
// POST   /api/admin/menus/:id/image        แอดมินอัปโหลด (body = ไฟล์ JPEG)
// DELETE /api/admin/menus/:id/image        ลบรูปที่อัปโหลด กลับไปใช้รูปเดิม
const express = require('express')
const { requireAuth, requireAdmin } = require('../middleware/auth')
const prisma = require('../db')

const router = express.Router()
const nameOf = id => `menu-${id}`
const idOf = req => (/^\d+$/.test(req.params.id) ? Number(req.params.id) : null)

router.get('/menu-image/:id', async (req, res) => {
  const id = idOf(req)
  const row = id ? await prisma.slipFile.findUnique({ where: { name: nameOf(id) } }) : null
  if (!row) return res.status(404).end()
  res.set('Cache-Control', 'no-cache') // ตรวจกับเซิร์ฟเวอร์ทุกครั้ง เปลี่ยนรูปแล้วทุกฝั่งเห็นทันที
  res.type(row.mime).send(Buffer.from(row.data))
})

const body = express.raw({ type: 'image/jpeg', limit: '4mb' })

router.post('/admin/menus/:id/image', requireAuth, requireAdmin, body, async (req, res) => {
  const id = idOf(req)
  const buf = req.body
  if (!id) return res.status(400).json({ error: 'รหัสสินค้าไม่ถูกต้อง' })
  if (!Buffer.isBuffer(buf) || buf.length < 100 || buf[0] !== 0xff || buf[1] !== 0xd8) {
    return res.status(400).json({ error: 'ไฟล์ต้องเป็นรูป JPEG' })
  }
  if (!(await prisma.menu.findUnique({ where: { id } }))) {
    return res.status(404).json({ error: 'ไม่พบสินค้า' })
  }
  await prisma.slipFile.upsert({
    where: { name: nameOf(id) },
    create: { name: nameOf(id), mime: 'image/jpeg', data: buf },
    update: { mime: 'image/jpeg', data: buf },
  })
  res.json({ ok: true })
})

router.delete('/admin/menus/:id/image', requireAuth, requireAdmin, async (req, res) => {
  const id = idOf(req)
  if (id) await prisma.slipFile.deleteMany({ where: { name: nameOf(id) } })
  res.json({ ok: true })
})

module.exports = router
