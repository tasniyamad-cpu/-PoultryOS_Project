// รูปสินค้าที่แอดมินอัปโหลด: เก็บเป็นไฟล์ backend/data/menu-images/<menuId>.jpg (ไม่ต้องแก้ฐานข้อมูล)
// GET    /api/menu-image/:id               ทุกหน้าเรียกใช้ (ไม่มีรูป = 404 แล้วหน้าเว็บใช้รูปเดิมของระบบ)
// POST   /api/admin/menus/:id/image        แอดมินอัปโหลด (body = ไฟล์ JPEG)
// DELETE /api/admin/menus/:id/image        ลบรูปที่อัปโหลด กลับไปใช้รูปเดิม
const express = require('express')
const fs = require('fs')
const path = require('path')
const { requireAuth, requireAdmin } = require('../middleware/auth')
const prisma = require('../db')

const router = express.Router()
const DIR = path.join(__dirname, '../../data/menu-images')
const fileOf = id => path.join(DIR, `${id}.jpg`)
const idOf = req => (/^\d+$/.test(req.params.id) ? Number(req.params.id) : null)

router.get('/menu-image/:id', (req, res) => {
  const id = idOf(req)
  if (!id || !fs.existsSync(fileOf(id))) return res.status(404).end()
  res.set('Cache-Control', 'no-cache') // ตรวจกับเซิร์ฟเวอร์ทุกครั้ง เปลี่ยนรูปแล้วทุกฝั่งเห็นทันที
  res.type('jpeg').sendFile(fileOf(id))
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
  fs.mkdirSync(DIR, { recursive: true })
  fs.writeFileSync(fileOf(id), buf)
  res.json({ ok: true })
})

router.delete('/admin/menus/:id/image', requireAuth, requireAdmin, (req, res) => {
  const id = idOf(req)
  if (id && fs.existsSync(fileOf(id))) fs.unlinkSync(fileOf(id))
  res.json({ ok: true })
})

module.exports = router
