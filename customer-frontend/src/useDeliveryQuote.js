import { useEffect, useState } from 'react'
import { shopApi } from './shopApi'

// ค่าส่งตามระยะทาง (เซิร์ฟเวอร์คำนวณ) จากสาขาถึงหมุดลูกค้า
// คืน { loading, error, quote } — quote = { distanceKm, km, fee, free, deliverable, maxKm }
const memo = new Map()

export function useDeliveryQuote(branchId, lat, lng, enabled = true) {
  const ready = enabled && branchId != null && lat != null && lng != null
  const key = ready ? `${branchId}:${Number(lat).toFixed(5)},${Number(lng).toFixed(5)}` : ''
  const [state, setState] = useState({ key: '', loading: false, error: '', quote: null })

  useEffect(() => {
    if (!key) return undefined
    if (memo.has(key)) {
      setState({ key, loading: false, error: '', quote: memo.get(key) })
      return undefined
    }
    let alive = true
    setState({ key, loading: true, error: '', quote: null })
    shopApi
      .deliveryQuote(branchId, lat, lng)
      .then(q => {
        memo.set(key, q)
        if (alive) setState({ key, loading: false, error: '', quote: q })
      })
      .catch(e => alive && setState({ key, loading: false, error: e.message || 'คำนวณค่าส่งไม่สำเร็จ', quote: null }))
    return () => { alive = false }
  }, [key, branchId, lat, lng])

  if (!key) return { loading: false, error: '', quote: null }
  return state.key === key ? state : { loading: true, error: '', quote: null }
}

// ตารางค่าส่งของสาขา (รวมระยะส่งฟรีที่แอดมินตั้ง) — { freeKm, maxKm, table: [{ fromKm, toKm, fee }] }
const rulesMemo = new Map()

export function useDeliveryRules(branchId) {
  const [rules, setRules] = useState(() => rulesMemo.get(String(branchId)) || null)
  useEffect(() => {
    if (branchId == null) return undefined
    const k = String(branchId)
    if (rulesMemo.has(k)) {
      setRules(rulesMemo.get(k))
      return undefined
    }
    let alive = true
    shopApi
      .deliveryRules(branchId)
      .then(r => {
        rulesMemo.set(k, r)
        if (alive) setRules(r)
      })
      .catch(() => {})
    return () => { alive = false }
  }, [branchId])
  return rules
}

// ข้อความสรุปอัตราค่าส่ง เช่น "0–5 กม. ฟรี · 6–8 กม. 20฿ · ..."
export function feeTableText(table) {
  return (table || [])
    .map(r => `${r.fromKm === 0 ? 0 : r.fromKm + 1}–${r.toKm} กม. ${r.fee === 0 ? 'ฟรี' : `${r.fee}฿`}`)
    .join(' · ')
}
