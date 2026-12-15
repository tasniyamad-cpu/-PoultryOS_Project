-- ตารางเพิ่มสำหรับขึ้น Vercel (รันหลัง schema_16_tables.sql) รันซ้ำได้ ไม่ทำข้อมูลเดิมเสีย
CREATE TABLE IF NOT EXISTS slip_files (
  name        TEXT PRIMARY KEY,
  mime        TEXT NOT NULL,
  data        BYTEA NOT NULL,
  created_at  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS app_settings (
  key         TEXT PRIMARY KEY,
  value       JSONB NOT NULL,
  updated_at  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
