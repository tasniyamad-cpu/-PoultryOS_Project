-- Round 17: ค่าจัดส่งตามระยะทาง
-- ต้องมีพิกัดสาขา (ใช้เป็นจุดเริ่มคำนวณระยะทางไปหมุดลูกค้า)
ALTER TABLE branches ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION;
ALTER TABLE branches ADD COLUMN IF NOT EXISTS lng DOUBLE PRECISION;

-- ตั้งพิกัดร้าน (เปิด Google Maps > คลิกขวาที่ร้าน > คัดลอกตัวเลข lat, lng มาแทนค่าด้านล่าง)
-- UPDATE branches SET lat = 7.0086, lng = 100.4747 WHERE id = 1;
