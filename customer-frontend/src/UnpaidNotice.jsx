import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { shopApi } from './shopApi'
import { getMyTokens } from './myOrders'

export default function UnpaidNotice() {
  const { pathname } = useLocation()
  const [unpaid, setUnpaid] = useState([])

  useEffect(() => {
    const load = () => {
      const tokens = getMyTokens()
      if (!tokens.length) return setUnpaid([])
      shopApi
        .track(tokens)
        .then(rows => setUnpaid(rows.filter(o => o.status === 'pending_payment' && !o.slipUploaded)))
        .catch(() => {})
    }
    load()
    const t = setInterval(load, 30000)
    return () => clearInterval(t)
  }, [pathname])

  if (!unpaid.length || pathname.startsWith('/pay/')) return null

  return (
    <div role="alert" style={{ background: '#fff1d6', color: '#6b4400', border: '1px solid #f0c36d', borderRadius: 12, padding: 12, marginBottom: 12 }}>
      <b>คุณมี {unpaid.length} รายการที่ยังไม่ชำระเงิน</b>
      <div>ชำระเงินและแนบสลิปในระบบได้เลยตอนนี้</div>
      <Link to={`/pay/${unpaid[0].token}`} style={{ color: 'var(--red)', fontWeight: 'bold' }}>ชำระเงินรายการ {unpaid[0].no}</Link>
    </div>
  )
}
