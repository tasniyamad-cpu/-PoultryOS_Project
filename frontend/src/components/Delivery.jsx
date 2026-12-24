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

export const deliveryPrice = (prices, item, size) => {
  const id = item.menuId || item.id
  const normal = Number(item.price)
  return Number(prices[`${id}-${size}`]) || (size === 'half' ? normal / 2 : normal)
}

export function ChannelPicker({ value, onChange }) {
  const options = [['', 'หน้าร้าน'], ...Object.entries(APPS)]
  return (
    <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
      {options.map(([key, name]) => (
        <button key={key} type="button" className={value === key ? 'btn-primary' : 'btn-outline'}
          style={{ flex: 1, margin: 0 }} onClick={() => onChange(key)}>{name}</button>
      ))}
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
      <b>ราคาเดลิเวอรี่ </b>
      <div style={{ fontSize: 13, color: '#666' }}>เว้นว่าง = กลับไปใช้ราคาตั้งต้น</div>
      {menus.flatMap(m => (m.hasHalfOption ? ['full', 'half'] : ['full']).map(size => {
        const key = `${m.id}-${size}`
        return (
          <label key={key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 8 }}>
            {m.name} {m.hasHalfOption ? (size === 'half' ? '(ครึ่งตัว)' : '(ทั้งตัว)') : ''}
            <input type="number" min="0" inputMode="decimal" value={prices[key] ?? ''}
              onChange={e => setPrices({ ...prices, [key]: e.target.value })} style={{ width: 110, margin: 0 }} />
          </label>
        )
      }))}
      <button type="button" className="btn-primary" style={{ marginTop: 16, marginBottom: 0 }} onClick={save}>บันทึกราคา</button>
    </div>
  )
}
