// โหมดรับเงิน: 'ai' = พร้อมเพย์เดิม + ตรวจสลิป | 'thungngern' = QR ถุงเงิน พนักงานฟังเสียงแล้วยืนยัน
// เก็บในตาราง app_settings (คีย์ payment) ใช้ค่าเดียวกันทุกสาขา
// read() ยังเป็นฟังก์ชันปกติ (อ่านจากแคช) — middleware load() โหลดค่าจากฐานข้อมูลก่อนทุกคำขอ (แคชสั้น ๆ)
const prisma = require('../db')

const KEY = 'payment'
const TTL_MS = 10 * 1000

const DEFAULTS = {
  mode: 'ai',
  embedAmount: true,
  merchantName: 'ฟาด้า สารพัดยำ (ฟาริด้า หมัดอาด้ำ)',
  qrPayload: '00020101021130720016A0000006770101120115010753700088205021919390110570946639210306FARIDA53037645802TH6208070400006304A418',
}

let cache = { ...DEFAULTS }
let loadedAt = 0

function read() {
  return { ...cache }
}

async function load() {
  if (Date.now() - loadedAt < TTL_MS) return

  try {
    const row = await prisma.appSetting.findUnique({ where: { key: KEY } })
    cache = { ...DEFAULTS, ...(row?.value || {}) }
    loadedAt = Date.now()
  } catch (err) {
    // ฐานข้อมูลสะดุด: ใช้ค่าที่แคชไว้ต่อ (ไม่ทำให้ทั้งระบบล่ม)
    console.error('[paymentSettings]', err.message)
  }
}

async function save({ mode, embedAmount }) {
  const next = { ...cache, mode, embedAmount }

  await prisma.appSetting.upsert({
    where: { key: KEY },
    create: { key: KEY, value: next },
    update: { value: next },
  })

  cache = next
  loadedAt = Date.now()

  return read()
}

const middleware = async (req, res, next) => {
  await load()
  next()
}

module.exports = { read, save, load, middleware }
