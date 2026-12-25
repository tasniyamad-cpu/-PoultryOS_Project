// พิมพ์ตรงเข้าเครื่องพิมพ์ 58 มม. (ESC/POS) ผ่านพอร์ตอนุกรมบลูทูธ/USB ไม่ต้องใช้ไดรเวอร์
// ส่งเป็นตัวอักษร Cp874 ให้เครื่องพิมพ์ใช้ฟอนต์ของตัวเอง (Chrome/Edge บนคอมพิวเตอร์)
const COLS = 32
const COMBINING = /[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g // สระบน/ล่าง วรรณยุกต์ ไม่กินช่อง
const width = text => text.replace(COMBINING, '').length

const encode = text => [...text].map(ch => {
  const code = ch.charCodeAt(0)
  if (code >= 0x0e01 && code <= 0x0e5b) return code - 0x0e00 + 0xa0
  if (ch === '×') return 0x78
  return code >= 32 && code < 127 ? code : 0x3f
})

function toEscPos(html) {
  // ESC @ = รีเซ็ต, FS . = ปิดโหมดอักษรจีน (ไม่งั้นภาษาไทยจะกลายเป็นตัวจีน)
  const out = [0x1b, 0x40, 0x1c, 0x2e]
  const line = text => out.push(...encode(text), 0x0a)
  const text = node => node.textContent.replace(/\s+/g, ' ').trim()
  const root = new DOMParser().parseFromString(html, 'text/html').body

  for (const el of root.children) {
    const cls = el.classList
    const title = el.tagName === 'H2'
    out.push(0x1b, 0x61, title || cls.contains('c') ? 1 : 0) // จัดกลาง/ชิดซ้าย
    out.push(0x1b, 0x45, title || cls.contains('b') ? 1 : 0) // ตัวหนา
    out.push(0x1d, 0x21, title ? 0x11 : 0) // ขยาย 2 เท่า

    if (cls.contains('line')) line('-'.repeat(COLS))
    else if (cls.contains('row') && el.children.length === 2) {
      const left = text(el.children[0])
      const right = text(el.children[1])
      const gap = COLS - width(left) - width(right)
      if (gap > 0) line(left + ' '.repeat(gap) + right)
      else {
        line(left)
        line(' '.repeat(Math.max(0, COLS - width(right))) + right)
      }
    } else line(text(el))
  }
  out.push(0x1b, 0x64, 4) // ดันกระดาษ 4 บรรทัด
  return new Uint8Array(out)
}

// เปิดพอร์ตค้างไว้ ถ้าปิดทันทีข้อมูลที่ยังส่งไม่ถึงเครื่องจะหาย
let port = null
let busy = false

export async function printBluetooth(html) {
  if (!navigator.serial) {
    window.alert('เบราว์เซอร์นี้พิมพ์ตรงไม่ได้ ใช้ Chrome หรือ Edge บนคอมพิวเตอร์')
    return
  }
  if (busy) return
  busy = true
  try {
    if (!port) {
      const chosen = await navigator.serial.requestPort()
      await chosen.open({ baudRate: 9600 })
      port = chosen
    }
    const writer = port.writable.getWriter()
    try {
      // ส่งทีละส่วน และเว้นจังหวะให้เครื่องพิมพ์ทัน
      const data = toEscPos(html)
      for (let i = 0; i < data.length; i += 256) {
        await writer.write(data.slice(i, i + 256))
        await new Promise(done => setTimeout(done, 60))
      }
    } finally {
      writer.releaseLock()
    }
  } catch (e) {
    await port?.close().catch(() => {})
    port = null // ให้เลือกพอร์ตใหม่ครั้งหน้า
    if (e.name !== 'NotFoundError') window.alert(`พิมพ์ไม่สำเร็จ: ${e.message}`)
  } finally {
    busy = false
  }
}
