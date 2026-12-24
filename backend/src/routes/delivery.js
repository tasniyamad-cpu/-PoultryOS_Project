const express = require('express')
const prisma = require('../db')
const { requireAuth, requireAdmin } = require('../middleware/auth')

// ราคาเดลิเวอรี่ (เต็มตัว) เก็บใน app_settings: { menuId: price }
const KEY = 'delivery_prices'
const readPrices = async (db = prisma) =>
  (await db.appSetting.findUnique({ where: { key: KEY } }))?.value || {}

const router = express.Router()
router.get('/prices', requireAuth, async (req, res) => res.json(await readPrices()))
router.put('/prices', requireAuth, requireAdmin, async (req, res) => {
  const value = {}
  for (const [id, p] of Object.entries(req.body || {})) {
    if (Number(p) > 0) value[id] = Number(p)
  }
  await prisma.appSetting.upsert({ where: { key: KEY }, update: { value }, create: { key: KEY, value } })
  res.json(value)
})

module.exports = router
module.exports.readPrices = readPrices
