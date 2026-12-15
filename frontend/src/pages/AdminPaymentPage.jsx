import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { adminPaymentApi } from '../api'
import { shopQrPayload } from '../payment/promptpay'
import { qrSvgPath } from '../payment/qr'

const RED = '#e8281f'
const MODES = [
  ['ai', 'AI ตรวจสลิป', 'ใช้ QR พร้อมเพย์เดิม และ EasySlip ตรวจสลิป'],
  ['thungngern', 'ถุงเงิน', 'ใช้ QR ถุงเงิน พนักงานฟังเสียงเงินเข้าแล้วกดยืนยัน'],
]

const css = `
.pay-page { max-width: 520px; margin: 0 auto; padding: 20px 16px 48px; color: #222; }
.pay-back { display: inline-flex; align-items: center; gap: 6px; color: ${RED}; text-decoration: none; font-weight: 600; font-size: 14px; padding: 6px 12px 6px 8px; border-radius: 999px; background: #fff; border: 1px solid #f0c9c7; }
.pay-title { font-size: 26px; margin: 18px 0 4px; }
.pay-sub { margin: 0 0 18px; color: #666; font-size: 14px; }
.pay-status { min-height: 22px; margin: 0 0 12px; font-size: 13px; color: #666; }
.pay-status.ok { color: #218838; }
.pay-status.err { color: #b91c1c; }
.pay-section { font-size: 13px; font-weight: 700; color: #777; letter-spacing: .02em; margin: 22px 0 10px; }
.pay-card { background: #fff; border-radius: 16px; border: 2px solid #e6e6e6; padding: 16px; margin-bottom: 12px; box-shadow: 0 1px 3px rgba(0,0,0,.04); }
.pay-mode { display: flex; align-items: flex-start; gap: 14px; width: 100%; text-align: left; cursor: pointer; font: inherit; color: inherit; transition: border-color .15s, background .15s; }
.pay-mode:hover { border-color: #f1b5b2; }
.pay-mode.on { border-color: ${RED}; background: #fff5f4; }
.pay-radio { flex: 0 0 22px; height: 22px; margin-top: 2px; border-radius: 50%; border: 2px solid #c8c8c8; display: grid; place-items: center; background: #fff; }
.pay-mode.on .pay-radio { border-color: ${RED}; }
.pay-mode.on .pay-radio::after { content: ''; width: 10px; height: 10px; border-radius: 50%; background: ${RED}; }
.pay-mode-body { flex: 1; min-width: 0; }
.pay-mode-title { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; font-size: 16px; font-weight: 700; }
.pay-badge { font-size: 12px; font-weight: 700; color: #fff; background: ${RED}; border-radius: 999px; padding: 2px 10px; }
.pay-mode-detail { margin-top: 4px; font-size: 14px; line-height: 1.5; color: #555; }
.pay-switch-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; cursor: pointer; }
.pay-switch-text b { display: block; font-size: 15px; }
.pay-switch-text span { display: block; margin-top: 2px; font-size: 13px; color: #666; }
.pay-switch { position: relative; flex: 0 0 auto; width: 48px; height: 28px; margin: 0; }
.pay-switch input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; z-index: 1; }
.pay-switch i { position: absolute; inset: 0; border-radius: 999px; background: #cfcfcf; transition: background .15s; }
.pay-switch i::after { content: ''; position: absolute; top: 3px; left: 3px; width: 22px; height: 22px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.3); transition: transform .15s; }
.pay-switch input:checked + i { background: ${RED}; }
.pay-switch input:checked + i::after { transform: translateX(20px); }
.pay-switch input:focus-visible + i { outline: 3px solid #f6b3b0; outline-offset: 2px; }
.pay-qr { text-align: center; }
.pay-qr h2 { margin: 0 0 4px; font-size: 18px; }
.pay-qr-account { margin: 0; font-size: 15px; font-weight: 600; }
.pay-qr-note { margin: 4px 0 14px; font-size: 13px; color: #666; }
.pay-qr svg { display: block; margin: 0 auto; width: min(100%, 260px); height: auto; background: #fff; padding: 10px; border: 1px solid #e6e6e6; border-radius: 12px; }
`

export default function AdminPaymentPage() {
  const [cfg, setCfg] = useState(null)
  const [msg, setMsg] = useState('')
  const [msgType, setMsgType] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    adminPaymentApi.get().then(setCfg).catch(e => {
      setMsg(e.message)
      setMsgType('err')
    })
  }, [])

  const save = async change => {
    if (busy) return
    const next = { ...cfg, ...change }
    setBusy(true)
    setMsgType('')
    setMsg('กำลังบันทึก...')
    try {
      setCfg(await adminPaymentApi.save({ mode: next.mode, embedAmount: next.embedAmount }))
      setMsg('บันทึกแล้ว')
      setMsgType('ok')
    } catch (e) {
      setMsg(e.message)
      setMsgType('err')
    } finally {
      setBusy(false)
    }
  }

  const test = cfg && qrSvgPath(shopQrPayload({ payment: { ...cfg, mode: 'thungngern' } }, 1))

  return (
    <div className="pay-page">
      <style>{css}</style>

      <Link to="/admin/branches" className="pay-back">‹ กลับหน้าจัดการสาขา</Link>

      <h1 className="pay-title">ระบบรับชำระเงิน</h1>
      <p className="pay-sub">เลือกวิธีรับเงินที่ร้านใช้กับหน้าชำระเงินของพนักงาน</p>
      <p role="status" className={`pay-status ${msgType}`}>{msg}</p>

      {cfg && (
        <>
          <div className="pay-section">วิธีรับชำระ</div>

          {MODES.map(([value, title, detail]) => {
            const on = cfg.mode === value
            return (
              <button
                key={value}
                type="button"
                aria-pressed={on}
                disabled={busy}
                onClick={() => save({ mode: value })}
                className={`pay-card pay-mode${on ? ' on' : ''}`}
              >
                <span className="pay-radio" aria-hidden="true" />
                <span className="pay-mode-body">
                  <span className="pay-mode-title">
                    {title}
                    {on && <span className="pay-badge">ใช้อยู่</span>}
                  </span>
                  <span className="pay-mode-detail" style={{ display: 'block' }}>{detail}</span>
                </span>
              </button>
            )
          })}

          <div className="pay-section">การตั้งค่า QR</div>

          <label className="pay-card pay-switch-row">
            <span className="pay-switch-text">
              <b>ใส่ยอดเงินใน QR ถุงเงินอัตโนมัติ</b>
              <span>ลูกค้าสแกนแล้วยอดขึ้นเอง ไม่ต้องกรอก</span>
            </span>
            <span className="pay-switch">
              <input
                type="checkbox"
                checked={!!cfg.embedAmount}
                disabled={busy}
                onChange={e => save({ embedAmount: e.target.checked })}
              />
              <i />
            </span>
          </label>

          <div className="pay-card pay-qr">
            <h2>QR ทดสอบ</h2>
            <p className="pay-qr-account">บัญชี {String(cfg.merchantName || '').replace(/\.$/, '')}</p>
            <p className="pay-qr-note">
              {cfg.embedAmount ? 'สแกนแล้วต้องขึ้นยอด 1 บาท' : 'ลูกค้าต้องกรอกยอดเอง'}
            </p>
            <svg
              viewBox={`0 0 ${test.size} ${test.size}`}
              shapeRendering="crispEdges"
              role="img"
              aria-label="QR ทดสอบถุงเงิน"
            >
              <path d={test.d} fill="#000" />
            </svg>
          </div>
        </>
      )}
    </div>
  )
}
