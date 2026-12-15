-- Round 18: ค่าจัดส่งตามระยะทาง (ตารางใหม่) + ระยะส่งฟรีรายสาขา
ALTER TABLE branches ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION;
ALTER TABLE branches ADD COLUMN IF NOT EXISTS lng DOUBLE PRECISION;
ALTER TABLE branches ADD COLUMN IF NOT EXISTS delivery_rules JSONB;

-- ตั้งค่าได้จากหน้าแอดมิน > สาขา > แก้ไข (พิกัดสาขา / ระยะส่งฟรี)
-- หรือตั้งตรงนี้:
-- UPDATE branches SET lat = 7.0086, lng = 100.4747 WHERE id = 1;
-- UPDATE branches SET delivery_rules = jsonb_set(COALESCE(delivery_rules, '{}'::jsonb), '{freeKm}', '5') WHERE id = 1;
