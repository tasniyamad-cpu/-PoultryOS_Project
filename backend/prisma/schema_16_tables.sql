-- PoultryOS : โครงสร้างใหม่ 16 ตาราง (PostgreSQL)
-- คอลัมน์ที่มี [+] = เพิ่มจากภาพ ERD เพราะฟีเจอร์ในระบบยังต้องใช้
-- ฐานข้อมูลใหม่เปล่า: รันไฟล์นี้ไฟล์เดียว
-- ฐานข้อมูลเดิมมีข้อมูล: รัน 00 -> 01 -> 02 (สำรองข้อมูลก่อน)
BEGIN;

CREATE TABLE branches (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT UNIQUE,
  address TEXT,
  province TEXT,
  phone TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  lat DOUBLE PRECISION,          -- [+] ค่าส่งตามระยะทาง
  lng DOUBLE PRECISION,          -- [+]
  delivery_rules JSONB,          -- [+] ย้ายจาก shop_settings
  shop_name TEXT,                -- [+] หัวใบเสร็จ
  tax_id TEXT                    -- [+]
);

CREATE TABLE staff (
  id SERIAL PRIMARY KEY,
  branch_id INT NOT NULL REFERENCES branches(id),
  first_name TEXT NOT NULL,
  last_name TEXT,
  phone TEXT UNIQUE,
  position TEXT NOT NULL,
  pin_hash TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  line_id TEXT,                          -- [+] หน้าลงทะเบียน
  daily_wage NUMERIC(10,2) DEFAULT 0,    -- [+]
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP  -- [+]
);

CREATE TABLE menus (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT,
  unit TEXT NOT NULL,
  price NUMERIC(10,2) NOT NULL,
  has_half_option BOOLEAN NOT NULL DEFAULT true,
  cost NUMERIC(10,2) NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT true,
  weight_grams INT NOT NULL DEFAULT 0    -- [+] ค่าส่งตามน้ำหนัก
);

CREATE TABLE promotions (
  id SERIAL PRIMARY KEY,
  branch_id INT REFERENCES branches(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT,
  value NUMERIC(10,2),
  buy_qty INT,
  get_qty INT,
  min_order_amount NUMERIC(10,2) DEFAULT 0,
  menu_ids JSONB NOT NULL DEFAULT '[]',
  start_date DATE,
  end_date DATE,
  active BOOLEAN NOT NULL DEFAULT true,
  details JSONB NOT NULL DEFAULT '{}'    -- [+] ข้อมูลจากหน้าแอดมิน (เดิม shop_promotions.data)
);

CREATE TABLE shop_closures (
  id SERIAL PRIMARY KEY,
  branch_id INT REFERENCES branches(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'range',
  start_date DATE,
  end_date DATE,
  weekday SMALLINT,
  reason TEXT,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP  -- [+]
);

CREATE TABLE orders (
  id SERIAL PRIMARY KEY,
  branch_id INT NOT NULL REFERENCES branches(id),
  staff_id INT REFERENCES staff(id) ON DELETE SET NULL,
  promotion_id INT REFERENCES promotions(id) ON DELETE SET NULL,
  receipt_no TEXT,
  receipt_token TEXT UNIQUE,
  order_type TEXT NOT NULL DEFAULT 'store' CHECK (order_type IN ('store','online','reservation')),  -- store=ขายหน้าร้าน
  status TEXT NOT NULL DEFAULT 'completed',
  fulfillment_status TEXT,
  delivery_method TEXT DEFAULT 'pickup',
  delivery_address TEXT,
  delivery_lat DOUBLE PRECISION,
  delivery_lng DOUBLE PRECISION,
  delivery_fee NUMERIC(10,2) NOT NULL DEFAULT 0,
  pickup_at TIMESTAMP(3),
  subtotal NUMERIC(10,2) NOT NULL DEFAULT 0,
  discount NUMERIC(10,2) NOT NULL DEFAULT 0,
  total NUMERIC(10,2) NOT NULL,
  deposit_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  customer_name TEXT,
  customer_phone TEXT,
  rating SMALLINT CHECK (rating BETWEEN 1 AND 5),
  review_comment TEXT,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TIMESTAMP(3),      -- [+]
  completed_at TIMESTAMP(3),     -- [+]
  note TEXT,                     -- [+] หมายเหตุการจอง
  cancel_reason TEXT,            -- [+]
  cancelled_by INT REFERENCES staff(id) ON DELETE SET NULL,  -- [+]
  cancelled_at TIMESTAMP(3),     -- [+]
  cash_received NUMERIC(10,2),   -- [+]
  change_given NUMERIC(10,2),    -- [+]
  local_id TEXT,                 -- [+] คิวออฟไลน์
  device_id TEXT                 -- [+]
);
CREATE UNIQUE INDEX uq_orders_local_id ON orders(local_id) WHERE local_id IS NOT NULL;  -- กันสั่งซ้ำ (กดซ้ำ/เน็ตหลุด)
CREATE INDEX idx_orders_branch_date ON orders(branch_id, created_at);
CREATE INDEX idx_orders_type_status ON orders(branch_id, order_type, status);

CREATE TABLE order_items (
  id SERIAL PRIMARY KEY,
  order_id INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_id INT NOT NULL REFERENCES menus(id),
  size TEXT NOT NULL DEFAULT 'full',
  qty INT NOT NULL,
  unit_price NUMERIC(10,2) NOT NULL,
  note TEXT,
  discount_amount NUMERIC(10,2) NOT NULL DEFAULT 0   -- [+]
);

-- paid_at ว่าง = ลูกค้าแนบสลิปแล้ว/รอตรวจ ยังไม่นับเป็นเงินรับ
CREATE TABLE payments (
  id SERIAL PRIMARY KEY,
  order_id INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  method TEXT,
  kind TEXT NOT NULL DEFAULT 'full' CHECK (kind IN ('deposit','balance','full','refund')),  -- [+] refund = คืนมัดจำ
  amount NUMERIC(10,2) NOT NULL,
  ref_no TEXT,
  slip_url TEXT,
  slip_hash TEXT,
  slip_check JSONB,
  paid_at TIMESTAMP(3),
  slip_uploaded_at TIMESTAMP(3),   -- [+]
  slip_checked_at TIMESTAMP(3)     -- [+]
);
CREATE INDEX idx_payments_order ON payments(order_id);
CREATE INDEX idx_payments_slip_hash ON payments(slip_hash);

CREATE TABLE other_expenses (
  id SERIAL PRIMARY KEY,
  branch_id INT NOT NULL REFERENCES branches(id),
  staff_id INT REFERENCES staff(id) ON DELETE SET NULL,
  label TEXT NOT NULL,
  amount NUMERIC(10,2) NOT NULL,
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  paid_from_drawer BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP  -- [+]
);

CREATE TABLE shifts (
  id SERIAL PRIMARY KEY,
  branch_id INT NOT NULL REFERENCES branches(id),
  staff_id INT REFERENCES staff(id),
  opened_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  opening_cash NUMERIC(10,2) NOT NULL DEFAULT 0,
  closed_at TIMESTAMP(3),
  counted_cash NUMERIC(10,2),
  expected_cash NUMERIC(10,2),
  difference NUMERIC(10,2),
  note TEXT
);

CREATE TABLE raw_materials (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'raw' CHECK (kind IN ('raw','prepared')),
  unit TEXT NOT NULL,
  cost_per_unit NUMERIC(10,2) NOT NULL DEFAULT 0,
  category TEXT,
  default_storage TEXT NOT NULL DEFAULT 'ambient',
  shelf_life_chilled_days INT,
  shelf_life_frozen_days INT,
  shelf_life_thawed_days INT,
  shelf_life_hours INT,          -- [+] ของเตรียม (เดิม prep_items)
  updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP  -- [+]
);

CREATE TABLE recipes (
  id SERIAL PRIMARY KEY,
  menu_id INT REFERENCES menus(id) ON DELETE CASCADE,
  output_material_id INT REFERENCES raw_materials(id) ON DELETE CASCADE,
  ingredient_id INT NOT NULL REFERENCES raw_materials(id),
  qty_per_unit NUMERIC(10,3) NOT NULL,
  CHECK ((menu_id IS NULL) <> (output_material_id IS NULL)),
  UNIQUE (menu_id, ingredient_id),
  UNIQUE (output_material_id, ingredient_id)
);

CREATE TABLE raw_material_lots (
  id SERIAL PRIMARY KEY,
  branch_id INT NOT NULL REFERENCES branches(id),
  material_id INT NOT NULL REFERENCES raw_materials(id),
  staff_id INT REFERENCES staff(id) ON DELETE SET NULL,
  lot_no TEXT NOT NULL,
  qty_received NUMERIC(10,3) NOT NULL,
  qty_remaining NUMERIC(10,3) NOT NULL,
  unit_cost NUMERIC(10,2),
  supplier TEXT,
  received_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP(3),
  status TEXT NOT NULL DEFAULT 'active',
  storage TEXT NOT NULL DEFAULT 'ambient',
  note TEXT,                                   -- [+]
  frozen_at TIMESTAMP(3),                      -- [+]
  thawed_at TIMESTAMP(3),                      -- [+]
  expiry_source TEXT NOT NULL DEFAULT 'none',  -- [+]
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,  -- [+]
  UNIQUE (branch_id, material_id, lot_no)
);
CREATE INDEX idx_raw_lots_pick ON raw_material_lots(branch_id, material_id, status, expires_at, received_at);

CREATE TABLE branch_stock (
  id SERIAL PRIMARY KEY,
  branch_id INT NOT NULL REFERENCES branches(id),
  menu_id INT NOT NULL REFERENCES menus(id),
  qty INT NOT NULL DEFAULT 0,
  reorder_point INT NOT NULL DEFAULT 5,
  UNIQUE (branch_id, menu_id)
);

CREATE TABLE branch_stock_raw (
  id SERIAL PRIMARY KEY,
  branch_id INT NOT NULL REFERENCES branches(id),
  material_id INT NOT NULL REFERENCES raw_materials(id),
  qty NUMERIC(10,3) NOT NULL DEFAULT 0,
  reorder_point NUMERIC(10,3) DEFAULT 0,
  UNIQUE (branch_id, material_id)
);

-- qty มีเครื่องหมาย: + เข้า, - ออก
CREATE TABLE stock_movements (
  id SERIAL PRIMARY KEY,
  branch_id INT NOT NULL REFERENCES branches(id),
  staff_id INT REFERENCES staff(id) ON DELETE SET NULL,
  order_id INT REFERENCES orders(id) ON DELETE SET NULL,
  menu_id INT REFERENCES menus(id),
  material_id INT REFERENCES raw_materials(id),
  lot_id INT REFERENCES raw_material_lots(id),
  movement_type TEXT NOT NULL CHECK (movement_type IN
    ('sale','adjust','produce','receive','waste','prep','freeze','thaw')),  -- [+] freeze, thaw
  qty NUMERIC(12,3) NOT NULL,
  note TEXT,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  local_id TEXT,
  CHECK ((menu_id IS NULL) <> (material_id IS NULL))
);
CREATE INDEX idx_movements_branch_date ON stock_movements(branch_id, created_at);

COMMIT;
