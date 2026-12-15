const express = require('express')
const { requireAuth, requireAdmin } = require('../middleware/auth')
const settings = require('../lib/paymentSettings')

const router = express.Router()

router.get('/payment-settings', requireAuth, requireAdmin, (req, res) => res.json(settings.read()))

router.put('/payment-settings', requireAuth, requireAdmin, async (req, res) => {
  const { mode, embedAmount } = req.body || {}
  if (!['ai', 'thungngern'].includes(mode) || typeof embedAmount !== 'boolean') {
    return res.status(400).json({ error: 'ค่าที่ส่งมาไม่ถูกต้อง' })
  }
  res.json(await settings.save({ mode, embedAmount }))
})

module.exports = router
