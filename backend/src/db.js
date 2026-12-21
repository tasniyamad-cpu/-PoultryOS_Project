const { PrismaClient } = require('@prisma/client');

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

const databaseUrl = poolerSafeUrl(process.env.DATABASE_URL);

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