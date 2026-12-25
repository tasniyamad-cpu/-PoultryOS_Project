// พิมพ์ตรงเข้าเครื่องพิมพ์ 58 มม. (ESC/POS) ผ่านพอร์ตอนุกรมบลูทูธ/USB ไม่ต้องใช้ไดรเวอร์
// ส่งเป็นภาพ เพื่อให้ภาษาไทยไม่เพี้ยน (Chrome/Edge บนคอมพิวเตอร์)
const W = 384 // ความกว้างหัวพิมพ์ (จุด)

function drawReceipt(html) {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = 3000
  const g = canvas.getContext('2d')
  g.fillStyle = '#fff'
  g.fillRect(0, 0, W, canvas.height)
  g.fillStyle = '#000'
  g.textBaseline = 'top'
  let y = 8

  const setFont = (size, bold) => {
    g.font = `bold ${bold ? size + 2 : size}px Tahoma, 'Noto Sans Thai', sans-serif`
  }
  const wrap = (text, max) => {
    const lines = ['']
    for (const ch of text) {
      if (g.measureText(lines[lines.length - 1] + ch).width > max && !/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/.test(ch)) lines.push('')
      lines[lines.length - 1] += ch
    }
    return lines
  }

  const root = new DOMParser().parseFromString(html, 'text/html').body
  for (const el of root.children) {
    const cls = el.classList
    const size = el.tagName === 'H2' ? 34 : cls.contains('sm') ? 22 : 26
    setFont(size, el.tagName === 'H2' || cls.contains('b'))
    const step = Math.round(size * 1.45)

    if (cls.contains('line')) {
      for (let x = 0; x < W; x += 12) g.fillRect(x, y + 6, 7, 3)
      y += 16
      continue
    }

    const text = node => node.textContent.replace(/\s+/g, ' ').trim()
    if (cls.contains('row') && el.children.length === 2) {
      const right = text(el.children[1])
      const rightWidth = g.measureText(right).width
      g.textAlign = 'right'
      g.fillText(right, W, y)
      g.textAlign = 'left'
      for (const line of wrap(text(el.children[0]), W - rightWidth - 12)) {
        g.fillText(line, 0, y)
        y += step
      }
      continue
    }

    const center = el.tagName === 'H2' || cls.contains('c')
    g.textAlign = center ? 'center' : 'left'
    for (const line of wrap(text(el), W)) {
      g.fillText(line, center ? W / 2 : 0, y)
      y += step
    }
  }
  return g.getImageData(0, 0, W, Math.min(y + 8, canvas.height))
}

// แปลงภาพเป็นคำสั่ง GS v 0 ทีละแถบ
function toEscPos({ data, height }) {
  const out = [0x1b, 0x40]
  const rowBytes = W / 8
  for (let top = 0; top < height; top += 128) {
    const h = Math.min(128, height - top)
    out.push(0x1d, 0x76, 0x30, 0, rowBytes, 0, h, 0)
    for (let y = top; y < top + h; y++) {
      for (let b = 0; b < rowBytes; b++) {
        let byte = 0
        for (let bit = 0; bit < 8; bit++) {
          if (data[(y * W + b * 8 + bit) * 4] < 200) byte |= 0x80 >> bit
        }
        out.push(byte)
      }
    }
  }
  out.push(0x1b, 0x64, 4) // ดันกระดาษ 4 บรรทัด
  return new Uint8Array(out)
}

let port = null

export async function printBluetooth(html) {
  if (!navigator.serial) {
    window.alert('เบราว์เซอร์นี้พิมพ์ตรงไม่ได้ ใช้ Chrome หรือ Edge บนคอมพิวเตอร์')
    return
  }
  try {
    if (!port) port = await navigator.serial.requestPort()
    await port.open({ baudRate: 9600 })
    const writer = port.writable.getWriter()
    try {
      const data = toEscPos(drawReceipt(html))
      for (let i = 0; i < data.length; i += 512) {
        await writer.write(data.slice(i, i + 512))
        await new Promise(done => setTimeout(done, 30))
      }
      await writer.close()
    } finally {
      writer.releaseLock()
      await port.close()
    }
  } catch (e) {
    port = null // ให้เลือกพอร์ตใหม่ครั้งหน้า
    if (e.name !== 'NotFoundError') window.alert(`พิมพ์ไม่สำเร็จ: ${e.message}`)
  }
}
