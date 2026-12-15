// สลิปโอนเงินเก็บอยู่ที่ตาราง payments (slip_url, slip_hash, slip_check ...)
//   รายการจ่ายที่ paid_at ว่าง = ลูกค้าแนบสลิปแล้วแต่ยังรอพนักงานตรวจ (ยังไม่นับเป็นเงินรับ)
// ไฟล์นี้ช่วยให้โค้ดส่วนอื่นอ่าน/เขียนสลิปได้เหมือนเดิมโดยไม่ต้องรู้โครงสร้างตาราง

// สลิปล่าสุดของออเดอร์ (order ต้อง include payments)
function slipOf(order) {
  const p = (order?.payments || [])
    .filter(x => x.slipUrl)
    .sort((a, b) => b.id - a.id)[0]

  return {
    slipPayment: p || null,
    slipUrl: p?.slipUrl || null,
    slipUploadedAt: p?.slipUploadedAt || null,
    slipHash: p?.slipHash || null,
    slipAi: p?.slipCheck || null,
    slipAiAt: p?.slipCheckedAt || null,
  }
}

// ใส่ฟิลด์สลิปรูปแบบเดิมให้ออเดอร์ (ใช้ตอนส่งข้อมูลให้หน้าเว็บ)
function withSlip(order) {
  if (!order) return order
  const { slipPayment, ...s } = slipOf(order)
  return { ...order, ...s }
}

// ใส่ lineTotal ให้รายการสินค้า (ตาราง order_items ไม่เก็บ ใช้ราคา x จำนวน)
function withLineTotals(order) {
  if (!order?.items) return order
  return {
    ...order,
    items: order.items.map(i => ({
      ...i,
      lineTotal: Number(i.unitPrice) * Number(i.qty),
    })),
  }
}

// แปลงออเดอร์เป็นรูปแบบเดิมที่หน้าเว็บคาดหวัง (สลิป + lineTotal)
const present = order => withLineTotals(withSlip(order))

// บันทึกสลิปลงรายการจ่าย  คืนชื่อไฟล์เก่า (ให้ผู้เรียกลบทิ้ง)
//   toPaid = true  -> แนบกับรายการที่จ่ายแล้ว (สลิปจากพนักงานหน้าร้าน)
//   toPaid = false -> ใช้รายการรอตรวจ (paid_at ว่าง) ถ้าไม่มีสร้างใหม่
async function attachSlip(tx, orderId, { slipUrl, slipHash, kind = 'full', amount = 0, toPaid = false }) {
  const payments = await tx.payment.findMany({ where: { orderId }, orderBy: { id: 'asc' } })

  let target
  if (toPaid) {
    const paid = payments.filter(p => p.paidAt !== null)
    target = paid.find(p => p.method === 'qr' || p.method === 'transfer') || paid[0]
  } else {
    target = payments.find(p => p.paidAt === null && p.kind === kind)
  }

  const data = {
    slipUrl,
    slipHash,
    slipUploadedAt: new Date(),
    slipCheck: null,
    slipCheckedAt: null,
  }

  if (target) {
    await tx.payment.update({ where: { id: target.id }, data })
    return { oldUrl: target.slipUrl || null }
  }

  await tx.payment.create({
    data: { orderId, method: 'transfer', kind, amount, paidAt: null, ...data },
  })
  return { oldUrl: null }
}

module.exports = { slipOf, withSlip, withLineTotals, present, attachSlip }
