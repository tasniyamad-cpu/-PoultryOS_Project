// เขียนประวัติเข้า-ออกสต็อกลงตาราง stock_movements ตารางเดียว
// qty มีเครื่องหมาย: + = เข้า, - = ออก
// movement_type: sale | adjust | produce | receive | waste | prep | freeze | thaw

const SIGN_OUT = new Set(['out', 'sale', 'waste', 'prep'])

// แปลงชนิดเดิมของโค้ด (in/out/adjust/waste/freeze/thaw) เป็นชนิดใหม่ + เครื่องหมายของจำนวน
function normalize(type, qty, hint) {
  const n = Math.abs(Number(qty))
  if (type === 'waste') return { movementType: 'waste', qty: -n }
  if (type === 'freeze' || type === 'thaw') return { movementType: type, qty: n }
  if (type === 'in') return { movementType: hint || 'receive', qty: n }
  if (type === 'out') return { movementType: hint || 'sale', qty: -n }
  if (type === 'adjust') return { movementType: 'adjust', qty: Number(qty) }
  return { movementType: type, qty: SIGN_OUT.has(type) ? -n : n }
}

// สินค้าพร้อมขาย (เมนู)  type: in | out | adjust | waste
// hint = ชนิดใหม่ที่ต้องการเมื่อ type เป็น in/out เช่น 'produce', 'sale'
function logMenu(tx, p) {
  const { movementType, qty } = normalize(p.type, p.qty, p.hint)
  return tx.stockMovement.create({
    data: {
      branchId: p.branchId,
      menuId: p.menuId,
      orderId: p.orderId || null,
      staffId: p.staffId || null,
      movementType,
      qty,
      note: p.note || null,
      localId: p.localId || null,
    },
  })
}

// วัตถุดิบ / ของหมัก  type: in | out | adjust | waste | freeze | thaw
function logRaw(tx, p) {
  const { movementType, qty } = normalize(p.type, p.qty, p.hint || (p.type === 'out' ? 'prep' : 'receive'))
  return tx.stockMovement.create({
    data: {
      branchId: p.branchId,
      materialId: p.materialId,
      lotId: p.lotId || null,
      staffId: p.staffId || null,
      movementType,
      qty,
      note: p.note || null,
      localId: p.localId || null,
    },
  })
}

module.exports = { logMenu, logRaw }
