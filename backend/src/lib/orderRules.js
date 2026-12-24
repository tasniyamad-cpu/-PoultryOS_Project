const { HttpError } = require('./errors')

// =====================================================
// กฎการสั่งล่วงหน้า (ปรับตัวเลขได้ที่ backend/.env ไม่ต้องแก้โค้ด)
//
//   ORDER_BIG_LEAD_DAYS  ต้องสั่งล่วงหน้ากี่วัน                         (ค่าเริ่มต้น 1)
//   ORDER_BIG_QTY        สั่งเกินกี่ตัว ถึงต้องสั่งล่วงหน้า              (ค่าเริ่มต้น 20 = ตั้งแต่ 21 ตัวขึ้นไป)
//   DELIVERY_ADVANCE_QTY จัดส่งตั้งแต่กี่ตัว ถึงต้องสั่งล่วงหน้า         (ค่าเริ่มต้น 15 = ตั้งแต่ 15 ตัวขึ้นไป)
//
// นับเฉพาะเป็ดและไก่ (หน่วยเป็น "ตัว") ครึ่งตัวนับเป็น 0.5 ข้าวเหนียวไม่นับ
// "ล่วงหน้า 1 วัน" = วันรับ/ส่งต้องเป็นวันถัดไปเป็นต้นไป (นับตามวันที่ในเวลาไทย)
// =====================================================

const positive = (value, fallback) => {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? n : fallback
}

function rules() {
  return {
    bigOrderQty: positive(process.env.ORDER_BIG_QTY, 20),
    bigOrderLeadDays: positive(process.env.ORDER_BIG_LEAD_DAYS, 1),
    deliveryAdvanceQty: positive(process.env.DELIVERY_ADVANCE_QTY, 15),
  }
}

const bangkokDay = date =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(date)

const daysBetween = (fromDay, toDay) =>
  Math.round((Date.parse(`${toDay}T00:00:00Z`) - Date.parse(`${fromDay}T00:00:00Z`)) / 86400000)

// จำนวน "ตัวเต็ม" ของเป็ด/ไก่ในออเดอร์ (ครึ่งตัว = 0.5)
async function countWholeBirds(tx, lines) {
  const ids = [...new Set(lines.map(line => line.menuId))]

  if (ids.length === 0) return 0

  const menus = await tx.menu.findMany({
    where: { id: { in: ids } },
    select: { id: true, category: true },
  })

  const byId = new Map(menus.map(menu => [menu.id, menu]))

  let birds = 0

  for (const line of lines) {
    const menu = byId.get(line.menuId)

    if (!menu || (menu.category !== 'duck' && menu.category !== 'chicken')) continue

    birds += line.size === 'half' ? Number(line.qty) / 2 : Number(line.qty)
  }

  return birds
}

// ตรวจกฎสั่งล่วงหน้า
//   lines          ผลจาก buildLines
//   deliveryMethod 'pickup' | 'delivery'
//   pickupAt       Date วันรับ/ส่งที่ลูกค้าเลือก (null = ไม่ได้ระบุ = สั่งซื้อเลย)
async function assertAdvanceNotice(tx, { lines, deliveryMethod, pickupAt, now = new Date() }) {
  const r = rules()
  const birds = await countWholeBirds(tx, lines)

  const bigOrder = birds > r.bigOrderQty
  const bigDelivery = deliveryMethod === 'delivery' && birds >= r.deliveryAdvanceQty

  if (!bigOrder && !bigDelivery) return { birds }

  const days = r.bigOrderLeadDays
  const enoughNotice =
    pickupAt instanceof Date &&
    !Number.isNaN(pickupAt.getTime()) &&
    daysBetween(bangkokDay(now), bangkokDay(pickupAt)) >= days

  if (enoughNotice) return { birds }

  const reason = bigOrder
    ? `สั่งเกิน ${r.bigOrderQty} ตัว`
    : `จัดส่งตั้งแต่ ${r.deliveryAdvanceQty} ตัวขึ้นไป`

  const dayWord = deliveryMethod === 'delivery' ? 'จัดส่ง' : 'รับสินค้า'
  const from = days === 1 ? 'พรุ่งนี้เป็นต้นไป' : `อีก ${days} วันนับจากวันนี้เป็นต้นไป`

  throw new HttpError(
    400,
    `${reason} (ตอนนี้ ${birds} ตัว) ต้องสั่งล่วงหน้าอย่างน้อย ${days} วัน เพื่อให้ร้านมีเวลาเตรียมของและวัตถุดิบ ` +
      `กรุณาเลือก "จองล่วงหน้า" และเลือกวัน${dayWord}เป็น${from}`
  )
}

module.exports = { rules, countWholeBirds, assertAdvanceNotice }
