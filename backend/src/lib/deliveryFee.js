// =====================================================
// ค่าจัดส่งตามระยะทาง (คำนวณที่เซิร์ฟเวอร์เสมอ ไม่เชื่อยอดจากหน้าเว็บ)
//
//   0–5 กม.      ฟรี (ค่าเริ่มต้น — แอดมินตั้งระยะส่งฟรีของแต่ละสาขาได้)
//   >5–8 กม.     20 บาท
//   >8–10 กม.    30 บาท
//   >10–15 กม.   40 บาท
//   เกิน 15 กม.  +10 บาท ทุก ๆ 3 กม. (16–18 = 50, 19–21 = 60, 22–24 = 70)
//   เกินระยะสูงสุด (24 กม.) = ไม่รับส่ง — เปลี่ยนได้ด้วย DELIVERY_MAX_KM ใน .env
//
//   - เศษกิโลเมตรปัดขึ้นเป็นกิโลเมตรถัดไป (5.1 กม. = 6 กม. = 20 บาท)
//   - ระยะส่งฟรี: branches.delivery_rules.freeKm (ตั้งในหน้าแอดมิน > สาขา)
//       ถ้าไม่ตั้ง ใช้ DELIVERY_FREE_KM ใน .env ถ้าไม่ตั้งอีก = 5 กม.
//       ตั้ง 0 = ไม่มีส่งฟรี (0–5 กม. คิด 20 บาท)
//
// ระยะทาง: ตามถนน (OSRM) จากพิกัดสาขา -> หมุดลูกค้า
//   ถ้าเรียกไม่ได้ ใช้ระยะเส้นตรงแทน — DELIVERY_DISTANCE_MODE=straight = ใช้เส้นตรงอย่างเดียว
// พิกัดร้าน: branches.lat / branches.lng -> SHOP_LAT / SHOP_LNG ใน .env -> ค่าเริ่มต้น 2CHX+FH (ท่าช้าง บางกล่ำ)
// =====================================================

const { HttpError } = require('./errors')

const DEFAULT_FREE_KM = 5
const DEFAULT_MAX_KM = 24

// [ระยะสูงสุด (กม.), ค่าส่ง (บาท)] ถึง 15 กม. — เกินจากนี้ใช้สูตร +10 บาท ทุก 3 กม.
const BASE_TIERS = [
  [8, 20],
  [10, 30],
  [15, 40],
]
const STEP_FROM_KM = 15
const STEP_KM = 3
const STEP_FEE = 10

const envNum = name => {
  const raw = String(process.env[name] ?? '').trim()
  if (raw === '') return null
  const v = Number(raw)
  return Number.isFinite(v) ? v : null
}

function maxKm() {
  const v = envNum('DELIVERY_MAX_KM')
  return v != null && v > 0 ? v : DEFAULT_MAX_KM
}

// ระยะส่งฟรีของสาขา: ตั้งในหลังบ้าน > .env > ค่าเริ่มต้น 5 กม.
function freeKmFor(branch) {
  const fromBranch = Number(branch?.deliveryRules?.freeKm)
  if (branch?.deliveryRules?.freeKm != null && Number.isFinite(fromBranch) && fromBranch >= 0) return fromBranch
  const fromEnv = envNum('DELIVERY_FREE_KM')
  if (fromEnv != null && fromEnv >= 0) return fromEnv
  return DEFAULT_FREE_KM
}

// ปัดเศษกิโลเมตรขึ้น (ปัดระดับเมตรก่อนกันทศนิยมคลาดเคลื่อน เช่น 5.0000001)
function roundUpKm(meters) {
  return Math.max(0, Math.ceil(Math.round(meters) / 1000))
}

// ค่าส่งตามตาราง (ไม่รวมส่งฟรี)
function tierFee(km) {
  const row = BASE_TIERS.find(([upTo]) => km <= upTo)
  if (row) return row[1]
  const last = BASE_TIERS[BASE_TIERS.length - 1][1]
  return last + Math.ceil((km - STEP_FROM_KM) / STEP_KM) * STEP_FEE
}

// ค่าส่งจากกิโลเมตรที่ปัดแล้ว — null = เกินระยะที่รับส่ง
function feeForKm(km, freeKm = DEFAULT_FREE_KM) {
  if (km > maxKm()) return null
  if (freeKm > 0 && km <= freeKm) return 0
  return tierFee(km)
}

// ตารางสำหรับแสดงหน้าลูกค้า: [{ fromKm, toKm, fee }]
function feeTable(freeKm = DEFAULT_FREE_KM) {
  const rows = []
  let from = 0
  let current = null
  for (let km = 1; km <= maxKm(); km += 1) {
    const fee = feeForKm(km, freeKm)
    if (current && current.fee === fee) {
      current.toKm = km
    } else {
      current = { fromKm: from, toKm: km, fee }
      rows.push(current)
    }
    from = km
  }
  return rows
}

function straightMeters(a, b) {
  const R = 6371000
  const rad = d => (d * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

async function roadMeters(a, b) {
  const url = `https://router.project-osrm.org/route/v1/driving/${a.lng},${a.lat};${b.lng},${b.lat}?overview=false`
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 5000)
  try {
    const res = await fetch(url, { signal: ctrl.signal })
    if (!res.ok) return null
    const data = await res.json()
    const m = data?.routes?.[0]?.distance
    return Number.isFinite(m) ? m : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

// จำผลไว้ 1 ชม. ให้ราคาตอนดูหน้าชำระเงินกับตอนกดสั่งตรงกัน
const cache = new Map()
const CACHE_MS = 60 * 60 * 1000

async function measure(origin, dest) {
  const key = [origin.lat, origin.lng, dest.lat, dest.lng].map(v => v.toFixed(5)).join(',')
  const hit = cache.get(key)
  if (hit && hit.at > Date.now() - CACHE_MS) return hit.value

  const mode = String(process.env.DELIVERY_DISTANCE_MODE || 'road').trim().toLowerCase()
  let meters = mode === 'straight' ? null : await roadMeters(origin, dest)
  let source = 'road'
  if (meters == null) {
    meters = straightMeters(origin, dest)
    source = 'straight'
  }

  const value = { meters, source }
  if (cache.size > 2000) cache.clear()
  cache.set(key, { at: Date.now(), value })
  return value
}

// พิกัดร้านหลัก: 2CHX+FH ท่าช้าง บางกล่ำ สงขลา (ใช้เมื่อสาขาและ .env ไม่ได้ตั้งพิกัด)
const DEFAULT_SHOP = { lat: 7.0286875, lng: 100.4489375 }

function branchOrigin(branch) {
  if (Number.isFinite(branch?.lat) && Number.isFinite(branch?.lng)) return { lat: branch.lat, lng: branch.lng }
  const lat = envNum('SHOP_LAT')
  const lng = envNum('SHOP_LNG')
  if (lat != null && lng != null) return { lat, lng }
  return DEFAULT_SHOP
}

// คืน { distanceKm, km, fee, free, deliverable, maxKm, freeKm, source }
async function quoteDelivery(branch, lat, lng) {
  const origin = branchOrigin(branch)
  if (!origin) {
    throw new HttpError(400, 'ร้านยังไม่ได้ตั้งพิกัดสาขา จึงคำนวณค่าส่งไม่ได้ กรุณาติดต่อร้าน')
  }
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    throw new HttpError(400, 'กรุณาปักหมุดจุดส่งบนแผนที่ เพื่อคำนวณค่าส่ง')
  }

  const free = freeKmFor(branch)
  const { meters, source } = await measure(origin, { lat, lng })
  const km = roundUpKm(meters)
  const fee = feeForKm(km, free)

  return {
    distanceKm: Math.round(meters / 10) / 100,
    km,
    fee: fee ?? 0,
    free: fee === 0,
    deliverable: fee != null,
    maxKm: maxKm(),
    freeKm: free,
    source,
  }
}

// ใช้ตอนสร้างออเดอร์/การจอง: เกินระยะ = ไม่รับ
async function deliveryFeeFor(branch, lat, lng) {
  const q = await quoteDelivery(branch, lat, lng)
  if (!q.deliverable) {
    throw new HttpError(400, `ระยะทาง ${q.km} กม. เกินระยะจัดส่ง (ไม่เกิน ${q.maxKm} กม.) กรุณาเลือกรับที่ร้าน`)
  }
  return q
}

module.exports = { quoteDelivery, deliveryFeeFor, feeForKm, roundUpKm, feeTable, freeKmFor, maxKm }
