-- ตั้งพิกัดร้าน 2CHX+FH ท่าช้าง บางกล่ำ สงขลา ให้สาขาที่ยังไม่มีพิกัด
ALTER TABLE branches ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION;
ALTER TABLE branches ADD COLUMN IF NOT EXISTS lng DOUBLE PRECISION;
UPDATE branches SET lat = 7.0286875, lng = 100.4489375 WHERE lat IS NULL OR lng IS NULL;
