import { useState } from 'react'
import { shopApi } from './shopApi'
import { forgetOrder } from './myOrders'

export default function CancelOrderButton({ token, onDone }) {
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const cancel = async () => {
    setBusy(true)
    setError('')
    try {
      await shopApi.cancel(token)
      forgetOrder(token)
      onDone()
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  if (!asking) {
    return <button type="button" className="btn-outline" style={{ padding: '4px 10px' }} onClick={() => setAsking(true)}>ลบรายการ</button>
  }

  return (
    <div style={{ marginTop: 8 }}>
      <div>ยกเลิกและลบรายการนี้ใช่ไหม (ถ้าโอนเงินแล้ว อย่าลบ ให้แนบสลิป)</div>
      <button type="button" className="btn-outline" style={{ padding: '4px 10px' }} disabled={busy} onClick={cancel}>ใช่ ลบเลย</button>{' '}
      <button type="button" className="btn-outline" style={{ padding: '4px 10px' }} disabled={busy} onClick={() => setAsking(false)}>ไม่ลบ</button>
      {error && <div className="err">{error}</div>}
    </div>
  )
}
