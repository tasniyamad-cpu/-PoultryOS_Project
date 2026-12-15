-- ปรับค่า order_type ให้ตรงกับที่โค้ดใช้ (store / online / reservation)
-- รันครั้งเดียวในฐาน poultry16 ที่สร้างไปแล้ว (ฐานใหม่ที่รัน 01 ฉบับล่าสุดไม่ต้องรัน)
BEGIN;
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_order_type_check;
ALTER TABLE orders ALTER COLUMN order_type SET DEFAULT 'store';
UPDATE orders SET order_type = 'store' WHERE order_type = 'walk_in';
UPDATE orders SET order_type = 'reservation' WHERE order_type = 'reserve';
ALTER TABLE orders ADD CONSTRAINT orders_order_type_check CHECK (order_type IN ('store','online','reservation'));
CREATE UNIQUE INDEX IF NOT EXISTS uq_orders_local_id ON orders(local_id) WHERE local_id IS NOT NULL;
COMMIT;
