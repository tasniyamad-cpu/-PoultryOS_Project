import { useEffect, useState } from 'react'
import { api, baht } from '../api'

export const APPS = { lineman: 'LINE MAN', grab: 'Grab' }

export function ChannelSales({ channels }) {
  if (!channels) return null
  const rows = [['หน้าร้าน', channels.store], ['LINE MAN', channels.lineman], ['Grab', channels.grab]]
  return (
    <div className="card" style={{ background: '#fff', border: '1px solid #e5e5e5', marginBottom: 16 }}>
      <b>ยอดขายแยกช่องทาง</b>
      {rows.map(([name, value]) => (
        <div key={name} style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
          <span>{name}</span><b>{baht(value || 0)}</b>
        </div>
      ))}
    </div>
  )
}

export function useDeliveryPrices() {
  const [prices, setPrices] = useState({})
  useEffect(() => { api.getDeliveryPrices().then(setPrices).catch(() => {}) }, [])
  return [prices, setPrices]
}

const priceOf = (prices, product, size) => {
  const full = Number(prices[product.id] || product.price)
  return size === 'half' ? full / 2 : full
}

export function DeliveryButton({ product, onAdd }) {
  const [prices] = useDeliveryPrices()
  const sizes = product.hasHalfOption ? [['full', 'เต็ม'], ['half', 'ครึ่ง']] : [['full', '']]
  return (
    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: -6 }}>
      {sizes.map(([size, label]) => (
        <button key={size} type="button" className="btn-outline" style={{ width: 'auto', margin: 0 }}
          disabled={Number(product.stockQty) <= 0} onClick={() => onAdd(product, size)}>
          เดลิเวอรี่ {label} {baht(priceOf(prices, product, size))}
        </button>
      ))}
    </div>
  )
}

export function DeliveryBill({ items, setItems, branchId }) {
  const [prices] = useDeliveryPrices()
  const [app, setApp] = useState('')
  const [saving, setSaving] = useState(false)
  const [localId, setLocalId] = useState(() => crypto.randomUUID())
  if (!items.length) return null
  const total = items.reduce((s, i) => s + priceOf(prices, i.product, i.size) * i.qty, 0)

  const save = async () => {
    setSaving(true)
    try {
      await api.createOrder({
        branchId: Number(branchId), channel: app, localId,
        items: items.map(i => ({ menuId: i.product.id, size: i.size, qty: i.qty })),
      })
      alert(`บันทึกยอด ${APPS[app]} ${baht(total)} แล้ว`)
      setItems([])
      setLocalId(crypto.randomUUID())
      window.location.reload()
    } catch (e) {
      alert(e.message)
      setSaving(false)
    }
  }

  return (
    <div className="card" style={{ background: '#fff', border: '2px solid #f42a20', marginTop: 16 }}>
      <h3 style={{ marginTop: 0 }}>บิลเดลิเวอรี่</h3>
      {items.map((i, n) => (
        <div key={`${i.product.id}-${i.size}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <span>{i.product.name} {i.size === 'half' ? '(ครึ่งตัว)' : ''} × {i.qty}</span>
          <button type="button" className="btn-outline" style={{ width: 'auto', margin: 0 }}
            onClick={() => setItems(items.filter((_, x) => x !== n))}>ลบ</button>
        </div>
      ))}
      <div style={{ display: 'flex', gap: 8, margin: '10px 0' }}>
        {Object.entries(APPS).map(([key, name]) => (
          <button key={key} type="button" className={app === key ? 'btn-primary' : 'btn-outline'}
            style={{ flex: 1, margin: 0 }} onClick={() => setApp(key)}>{name}</button>
        ))}
      </div>
      <button type="button" className="btn-primary" disabled={!app || saving} onClick={save}>
        {app ? `บันทึกการขาย ${baht(total)}` : 'เลือก LINE MAN หรือ Grab'}
      </button>
    </div>
  )
}

export function DeliveryPriceEditor() {
  const [prices, setPrices] = useDeliveryPrices()
  const [menus, setMenus] = useState([])
  useEffect(() => { api.getMenus().then(setMenus).catch(() => {}) }, [])
  const save = () =>
    api.saveDeliveryPrices(prices).then(() => alert('บันทึกราคาแล้ว')).catch(e => alert(e.message))
  return (
    <div className="card" style={{ background: '#fff', border: '1px solid #e5e5e5', marginBottom: 16 }}>
      <b>ราคาเดลิเวอรี่ (เต็มตัว/ต่อชิ้น)</b>
      <div style={{ fontSize: 13, color: '#666' }}>เว้นว่าง = ใช้ราคาปกติ, ครึ่งตัวคิดครึ่งราคา</div>
      {menus.map(m => (
        <label key={m.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 8 }}>
          {m.name}
          <input type="number" min="0" inputMode="decimal" placeholder={Number(m.price)} value={prices[m.id] ?? ''}
            onChange={e => setPrices({ ...prices, [m.id]: e.target.value })} style={{ width: 110, margin: 0 }} />
        </label>
      ))}
      <button type="button" className="btn-primary" onClick={save}>บันทึกราคา</button>
    </div>
  )
}
