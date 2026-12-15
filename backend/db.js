const { PrismaClient } = require('@prisma/client');

// ตาราง staff ใหม่มี first_name / last_name — สร้างฟิลด์ name ให้โค้ดเดิมอ่านได้
const prisma = new PrismaClient().$extends({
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
