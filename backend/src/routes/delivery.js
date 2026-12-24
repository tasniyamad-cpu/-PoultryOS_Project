const express = require('express')
const prisma = require('../db')
const { requireAuth, requireAdmin } = require('../middleware/auth')

// ราคาเดลิเวอรี่เก็บใน app_settings: { 'menuId-size': price }
const KEY = 'delivery_prices'
const DEFAULTS = [
  ['เป็ดย่าง', 490, 260],
  ['ไก่หมุน', 280, 170],
  ['ข้าวเหนียว', 15],
]

async function readPrices(db = prisma) {
  const prices = {}
  for (const menu of await db.menu.findMany({ select: { id: true, name: true } })) {
    const found = DEFAULTS.find(([name]) => menu.name.includes(name))
    if (!found) continue
    prices[`${menu.id}-full`] = found[1]
    if (found[2]) prices[`${menu.id}-half`] = found[2]
  }
  const saved = (await db.appSetting.findUnique({ where: { key: KEY } }))?.value || {}
  return { ...prices, ...saved }
}

const router = express.Router()
router.get('/prices', requireAuth, async (req, res) => res.json(await readPrices()))
router.put('/prices', requireAuth, requireAdmin, async (req, res) => {
  const value = {}
  for (const [id, p] of Object.entries(req.body || {})) {
    if (Number(p) > 0) value[id] = Number(p)
  }
  await prisma.appSetting.upsert({ where: { key: KEY }, update: { value }, create: { key: KEY, value } })
  res.json(await readPrices())
})

module.exports = router
module.exports.readPrices = readPrices
