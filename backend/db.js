const { PrismaClient } = require('@prisma/client');

// ทำความสะอาดค่า DATABASE_URL ที่มักติดมาตอนก๊อปวางลง Vercel
// เช่น มี "..." ครอบ, มีช่องว่าง/ขึ้นบรรทัดใหม่ท้ายค่า, ติดชื่อ DATABASE_URL= หรือ psql มาด้วย
function cleanDatabaseUrl(raw) {
  if (!raw) return raw;
  let u = String(raw)
    .replace(/[\uFEFF\u200B]/g, '') // ตัวอักษรที่มองไม่เห็น
    .trim();
  u = u.replace(/^(export\s+)?DATABASE_URL\s*=\s*/i, ''); // ติดชื่อตัวแปรมา
  u = u.replace(/^psql\s+/i, ''); // ติดคำสั่ง psql มา
  u = u.replace(/^["'`]+|["'`]+$/g, '').trim(); // เครื่องหมายคำพูดครอบ
  return u;
}

// Supabase pooler (โดยเฉพาะพอร์ต 6543) ไม่รองรับ prepared statement แบบที่ Prisma ใช้
// ถ้าลิงก์ไม่มี pgbouncer=true จะเกิด error 42P05 / 08P01 แบบสุ่ม
// ฟังก์ชันนี้เติม pgbouncer=true และ connection_limit=1 ให้เองเมื่อเป็นลิงก์ pooler
function poolerSafeUrl(url) {
  if (!url || !/pooler\.supabase\.com/.test(url)) return url;

  const add = (u, key, value) =>
    new RegExp('[?&]' + key + '=').test(u)
      ? u
      : u + (u.includes('?') ? '&' : '?') + key + '=' + value;

  return add(add(url, 'pgbouncer', 'true'), 'connection_limit', '1');
}

// บอกสาเหตุที่ค่าผิดลงใน Vercel Logs โดยไม่พิมพ์รหัสผ่านออกมา
function diagnoseDatabaseUrl(raw, cleaned) {
  if (!raw) {
    console.error('[db] ไม่พบ DATABASE_URL ใน Environment Variables ของโปรเจกต์นี้');
    return;
  }
  if (/^postgres(ql)?:\/\//.test(cleaned)) {
    if (cleaned.includes('[') || cleaned.includes(']')) {
      console.error('[db] DATABASE_URL ยังมีวงเล็บ [ ] อยู่ ให้ใส่รหัสผ่านจริงแทน [YOUR-PASSWORD] และลบวงเล็บออก');
    }
    return;
  }
  const hints = [];
  if (/^\s/.test(raw)) hints.push('มีช่องว่างนำหน้า');
  if (/^["'`]/.test(raw.trim())) hints.push('มีเครื่องหมายคำพูดครอบ');
  if (/^(export\s+)?DATABASE_URL\s*=/i.test(raw.trim())) hints.push('ติดชื่อ DATABASE_URL= มาด้วย');
  if (/^https?:\/\//i.test(cleaned)) hints.push('เป็น URL แบบ https (ของ API) ไม่ใช่ของ database');
  console.error(
    '[db] DATABASE_URL ไม่ได้ขึ้นต้นด้วย postgresql:// ความยาวค่า=' +
      raw.length +
      (hints.length ? ' สาเหตุที่เป็นไปได้: ' + hints.join(', ') : '')
  );
}

const rawDatabaseUrl = process.env.DATABASE_URL;
const cleanedUrl = cleanDatabaseUrl(rawDatabaseUrl);
diagnoseDatabaseUrl(rawDatabaseUrl, cleanedUrl);
const databaseUrl = poolerSafeUrl(cleanedUrl);

// ตาราง staff ใหม่มี first_name / last_name  สร้างฟิลด์ name ให้โค้ดเดิมอ่านได้
const prisma = new PrismaClient(
  databaseUrl ? { datasources: { db: { url: databaseUrl } } } : undefined
).$extends({
  result: {
    staff: {
      name: {
        needs: { firstName: true, lastName: true },
        compute: (s) => [s.firstName, s.lastName].filter(Boolean).join(' '),
      },
    },
  },
});

module.exports = prisma;
