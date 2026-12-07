-- ============================================================================
-- DBSYS32 Final Project — Milestone 3: Relational Build (MySQL)
-- Group Name : QuickCart
-- Scenario   : E-Commerce System
-- Members    : Francis Elly U. Damos, Andrew Jomuad, Earl Abella,
--              Brielle Pasaje, John Paul Tayao
-- File       : /database/QuickCart_M3_Database.sql
-- Tag        : m3
--
-- Notes:
--   * Designed for MySQL 8.0+ (runs cleanly from top to bottom on an empty server).
--   * Implements all 10 normalized 3NF tables from Milestone 2.
--   * Enforces Business Rules BR-1 through BR-8 using PKs, FKs, UNIQUE, CHECK,
--     stored generated columns, 3 Functions, 3 Triggers, and 3 Stored Procedures.
--   * Active positive tests execute top-to-bottom; negative SIGNAL/constraint
--     tests are provided immediately after each object (commented so top-to-bottom
--     batch execution succeeds without aborting; highlight and run individually
--     in MySQL Workbench to capture SIGNAL error screenshots for M3_Tests.pdf).
-- ============================================================================

DROP DATABASE IF EXISTS quickcart_db;
CREATE DATABASE quickcart_db
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE quickcart_db;

-- ============================================================================
-- SECTION 1: TABLES & CONSTRAINTS (10 TABLES IN STRICT 3NF)
-- ============================================================================

-- 1. USERS (Enforces BR-1: unique username & email, valid role)
CREATE TABLE users (
    user_id       INT           AUTO_INCREMENT PRIMARY KEY,
    username      VARCHAR(50)   NOT NULL,
    email         VARCHAR(255)  NOT NULL,
    password_hash VARCHAR(255)  NOT NULL,
    full_name     VARCHAR(150)  NOT NULL,
    phone         VARCHAR(20)   NULL,
    role          ENUM('Customer', 'Admin') NOT NULL DEFAULT 'Customer',
    created_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_users_username UNIQUE (username),
    CONSTRAINT uq_users_email    UNIQUE (email)
) ENGINE=InnoDB;

-- 2. ADDRESSES (Enforces BR-2: at most one default shipping address per customer)
CREATE TABLE addresses (
    address_id        INT          AUTO_INCREMENT PRIMARY KEY,
    user_id           INT          NOT NULL,
    recipient_name    VARCHAR(150) NOT NULL,
    contact_number    VARCHAR(20)  NOT NULL,
    address_line      VARCHAR(255) NOT NULL,
    barangay          VARCHAR(100) NOT NULL,
    city              VARCHAR(100) NOT NULL,
    province          VARCHAR(100) NOT NULL,
    postal_code       VARCHAR(10)  NOT NULL,
    is_default        TINYINT(1)   NOT NULL DEFAULT 0,
    default_user_slot INT          GENERATED ALWAYS AS (IF(is_default = 1, user_id, NULL)) STORED,
    CONSTRAINT fk_addresses_user        FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE RESTRICT,
    CONSTRAINT ck_addresses_is_default  CHECK (is_default IN (0, 1)),
    CONSTRAINT uq_addresses_one_default UNIQUE (default_user_slot)
) ENGINE=InnoDB;

-- 3. CATEGORIES (Enforces BR-8: unique category names, protected by ON DELETE RESTRICT)
CREATE TABLE categories (
    category_id INT          AUTO_INCREMENT PRIMARY KEY,
    name        VARCHAR(150) NOT NULL,
    CONSTRAINT uq_categories_name UNIQUE (name)
) ENGINE=InnoDB;

-- 4. PRODUCTS (Enforces BR-4: non-negative price & stock; BR-8: category FK RESTRICT)
CREATE TABLE products (
    product_id     INT            AUTO_INCREMENT PRIMARY KEY,
    category_id    INT            NOT NULL,
    name           VARCHAR(150)   NOT NULL,
    description    VARCHAR(1000)  NULL,
    price          DECIMAL(10, 2) NOT NULL,
    stock_quantity INT            NOT NULL DEFAULT 0,
    is_featured    TINYINT(1)     NOT NULL DEFAULT 0,
    archived_at    DATETIME       NULL,
    created_at     DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories(category_id) ON DELETE RESTRICT,
    CONSTRAINT ck_products_price    CHECK (price >= 0.00),
    CONSTRAINT ck_products_stock    CHECK (stock_quantity >= 0),
    CONSTRAINT ck_products_featured CHECK (is_featured IN (0, 1))
) ENGINE=InnoDB;

-- 5. PRODUCT_IMAGES (Enforces BR-8: at most one default display image per product)
CREATE TABLE product_images (
    image_id             INT          AUTO_INCREMENT PRIMARY KEY,
    product_id           INT          NOT NULL,
    image_url            VARCHAR(600) NOT NULL,
    is_default           TINYINT(1)   NOT NULL DEFAULT 0,
    default_product_slot INT          GENERATED ALWAYS AS (IF(is_default = 1, product_id, NULL)) STORED,
    CONSTRAINT fk_product_images_product     FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE RESTRICT,
    CONSTRAINT ck_product_images_is_default  CHECK (is_default IN (0, 1)),
    CONSTRAINT uq_product_images_one_default UNIQUE (default_product_slot)
) ENGINE=InnoDB;

-- 6. CART_ITEMS (Enforces BR-3: no duplicate product rows per user; quantity >= 1)
CREATE TABLE cart_items (
    cart_item_id INT      AUTO_INCREMENT PRIMARY KEY,
    user_id      INT      NOT NULL,
    product_id   INT      NOT NULL,
    quantity     INT      NOT NULL DEFAULT 1,
    added_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_cart_items_user        FOREIGN KEY (user_id)    REFERENCES users(user_id)       ON DELETE CASCADE,
    CONSTRAINT fk_cart_items_product     FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE CASCADE,
    CONSTRAINT uq_cart_items_user_prod   UNIQUE (user_id, product_id),
    CONSTRAINT ck_cart_items_quantity    CHECK (quantity >= 1)
) ENGINE=InnoDB;

-- 7. VOUCHERS (Enforces BR-6: unique code, valid window, strict redemption cap)
CREATE TABLE vouchers (
    voucher_id     INT            AUTO_INCREMENT PRIMARY KEY,
    code           VARCHAR(20)    NOT NULL,
    title          VARCHAR(80)    NOT NULL,
    discount_type  ENUM('Percent', 'Amount') NOT NULL,
    discount_value DECIMAL(10, 2) NOT NULL,
    min_spend      DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    max_discount   DECIMAL(10, 2) NULL,
    usage_limit    INT            NULL,
    used_count     INT            NOT NULL DEFAULT 0,
    per_user_limit INT            NOT NULL DEFAULT 1,
    starts_at      DATETIME       NOT NULL,
    ends_at        DATETIME       NOT NULL,
    is_active      TINYINT(1)     NOT NULL DEFAULT 1,
    CONSTRAINT uq_vouchers_code       UNIQUE (code),
    CONSTRAINT ck_vouchers_value      CHECK (discount_value > 0.00),
    CONSTRAINT ck_vouchers_pct_bounds CHECK (discount_type <> 'Percent' OR (discount_value >= 1.00 AND discount_value <= 90.00)),
    CONSTRAINT ck_vouchers_min_spend  CHECK (min_spend >= 0.00),
    CONSTRAINT ck_vouchers_max_disc   CHECK (max_discount IS NULL OR max_discount > 0.00),
    CONSTRAINT ck_vouchers_usage_lim  CHECK (usage_limit IS NULL OR usage_limit >= 1),
    CONSTRAINT ck_vouchers_used_count CHECK (used_count >= 0 AND (usage_limit IS NULL OR used_count <= usage_limit)),
    CONSTRAINT ck_vouchers_per_user   CHECK (per_user_limit >= 1),
    CONSTRAINT ck_vouchers_dates      CHECK (ends_at > starts_at),
    CONSTRAINT ck_vouchers_active     CHECK (is_active IN (0, 1))
) ENGINE=InnoDB;

-- 8. ORDERS (Enforces BR-5, BR-7, BR-8: unique order_number, RESTRICT historical FKs)
CREATE TABLE orders (
    order_id          INT            AUTO_INCREMENT PRIMARY KEY,
    user_id           INT            NOT NULL,
    address_id        INT            NOT NULL,
    voucher_id        INT            NULL,
    order_number      VARCHAR(30)    NOT NULL,
    subtotal          DECIMAL(10, 2) NOT NULL,
    discount_amount   DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    shipping_fee      DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    shipping_discount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    total_amount      DECIMAL(10, 2) NOT NULL,
    status            ENUM('Pending', 'Confirmed', 'Processing', 'Completed', 'Cancelled') NOT NULL DEFAULT 'Pending',
    order_date        DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_orders_number    UNIQUE (order_number),
    CONSTRAINT fk_orders_user      FOREIGN KEY (user_id)    REFERENCES users(user_id)       ON DELETE RESTRICT,
    CONSTRAINT fk_orders_address   FOREIGN KEY (address_id) REFERENCES addresses(address_id) ON DELETE RESTRICT,
    CONSTRAINT fk_orders_voucher   FOREIGN KEY (voucher_id) REFERENCES vouchers(voucher_id)  ON DELETE RESTRICT,
    CONSTRAINT ck_orders_subtotal  CHECK (subtotal >= 0.00),
    CONSTRAINT ck_orders_discount  CHECK (discount_amount >= 0.00),
    CONSTRAINT ck_orders_ship_fee  CHECK (shipping_fee >= 0.00),
    CONSTRAINT ck_orders_ship_disc CHECK (shipping_discount >= 0.00),
    CONSTRAINT ck_orders_total     CHECK (total_amount >= 0.00)
) ENGINE=InnoDB;

-- 9. ORDER_ITEMS (Enforces BR-3, BR-4, BR-8: positive quantity, RESTRICT product deletion)
CREATE TABLE order_items (
    order_item_id INT            AUTO_INCREMENT PRIMARY KEY,
    order_id      INT            NOT NULL,
    product_id    INT            NOT NULL,
    unit_price    DECIMAL(10, 2) NOT NULL,
    quantity      INT            NOT NULL,
    line_subtotal DECIMAL(10, 2) NOT NULL,
    CONSTRAINT fk_order_items_order      FOREIGN KEY (order_id)   REFERENCES orders(order_id)     ON DELETE CASCADE,
    CONSTRAINT fk_order_items_product    FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE RESTRICT,
    CONSTRAINT uq_order_items_order_prod UNIQUE (order_id, product_id),
    CONSTRAINT ck_order_items_price      CHECK (unit_price >= 0.00),
    CONSTRAINT ck_order_items_qty        CHECK (quantity >= 1),
    CONSTRAINT ck_order_items_subtotal   CHECK (line_subtotal >= 0.00)
) ENGINE=InnoDB;

-- 10. TRANSACTIONS (Enforces BR-5: 1:1 unique order_id, unique reference, non-negative amount)
CREATE TABLE transactions (
    transaction_id        INT            AUTO_INCREMENT PRIMARY KEY,
    order_id              INT            NOT NULL,
    transaction_reference VARCHAR(50)    NOT NULL,
    amount                DECIMAL(10, 2) NOT NULL,
    payment_method        VARCHAR(20)    NOT NULL,
    payment_status        ENUM('Pending', 'Paid', 'Failed') NOT NULL DEFAULT 'Pending',
    transaction_date      DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_transactions_order FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE,
    CONSTRAINT uq_transactions_order UNIQUE (order_id),
    CONSTRAINT uq_transactions_ref   UNIQUE (transaction_reference),
    CONSTRAINT ck_transactions_amt   CHECK (amount >= 0.00)
) ENGINE=InnoDB;


-- ============================================================================
-- SECTION 2: SAMPLE DATA (>= 10 ROWS PER MAIN TABLE)
-- ============================================================================

-- 12 Users (2 Admins + 10 Customers)
INSERT INTO users (username, email, password_hash, full_name, phone, role) VALUES
('admin_andrew',   'andrew.jomuad@quickcart.ph',  '$2a$11$HashPlaceholderAdmin01', 'Andrew Jomuad',         '09171001001', 'Admin'),
('admin_francis',  'francis.damos@quickcart.ph',  '$2a$11$HashPlaceholderAdmin02', 'Francis Elly U. Damos', '09171001002', 'Admin'),
('maria_santos',   'maria.santos@email.ph',       '$2a$11$HashPlaceholderCust03',  'Maria Santos',          '09172002001', 'Customer'),
('earl_abella',    'earl.abella@email.ph',        '$2a$11$HashPlaceholderCust04',  'Earl Abella',           '09172002002', 'Customer'),
('brielle_pasaje', 'brielle.pasaje@email.ph',     '$2a$11$HashPlaceholderCust05',  'Brielle Pasaje',        '09172002003', 'Customer'),
('jp_tayao',       'johnpaul.tayao@email.ph',     '$2a$11$HashPlaceholderCust06',  'John Paul Tayao',       '09172002004', 'Customer'),
('carlo_reyes',    'carlo.reyes@email.ph',        '$2a$11$HashPlaceholderCust07',  'Carlo Reyes',           '09172002005', 'Customer'),
('angela_lim',     'angela.lim@email.ph',         '$2a$11$HashPlaceholderCust08',  'Angela Lim',            '09172002006', 'Customer'),
('paolo_tan',      'paolo.tan@email.ph',          '$2a$11$HashPlaceholderCust09',  'Paolo Tan',             '09172002007', 'Customer'),
('claire_mendoza', 'claire.mendoza@email.ph',     '$2a$11$HashPlaceholderCust10',  'Claire Mendoza',        '09172002008', 'Customer'),
('kevin_villanueva','kevin.v@email.ph',           '$2a$11$HashPlaceholderCust11',  'Kevin Villanueva',      '09172002009', 'Customer'),
('trisha_gomez',   'trisha.gomez@email.ph',       '$2a$11$HashPlaceholderCust12',  'Trisha Gomez',          '09172002010', 'Customer');

-- 12 Addresses (All Philippine zones: Mandaue, Metro Cebu, Cebu Province, Visayas, Mindanao, Luzon)
INSERT INTO addresses (user_id, recipient_name, contact_number, address_line, barangay, city, province, postal_code, is_default) VALUES
(3,  'Maria Santos',     '09172002001', '142 A.S. Fortuna St.',        'Banilad',       'Mandaue City',   'Cebu',              '6014', 1),
(3,  'Maria Santos',     '09172002001', 'Unit 5B IT Park Tower',       'Apas',          'Cebu City',      'Cebu',              '6000', 0),
(4,  'Earl Abella',      '09172002002', '88 Gorordo Avenue',           'Lahug',         'Cebu City',      'Cebu',              '6000', 1),
(5,  'Brielle Pasaje',   '09172002003', '24 Poblacion East Road',      'Poblacion',     'Consolacion',    'Cebu',              '6001', 1),
(6,  'John Paul Tayao',  '09172002004', '19 National Highway',         'Perrelos',      'Carcar City',    'Cebu',              '6019', 1),
(7,  'Carlo Reyes',      '09172002005', '56 Lacson Street',            'Mandalagan',    'Bacolod City',   'Negros Occidental', '6100', 1),
(8,  'Angela Lim',       '09172002006', '310 J.P. Laurel Ave.',        'Bajada',        'Davao City',     'Davao del Sur',     '8000', 1),
(9,  'Paolo Tan',        '09172002007', '712 Ayala Avenue',            'Bel-Air',       'Makati City',    'Metro Manila',      '1209', 1),
(10, 'Claire Mendoza',   '09172002008', '45 Colon Street',             'Kalubihan',     'Cebu City',      'Cebu',              '6000', 1),
(11, 'Kevin Villanueva', '09172002009', '11 General Luna St.',         'City Proper',   'Iloilo City',    'Iloilo',            '5000', 1),
(12, 'Trisha Gomez',     '09172002010', '90 Katipunan Ave.',           'Loyola Heights','Quezon City',    'Metro Manila',      '1108', 1),
(4,  'Earl Abella',      '09172002002', '12 M.L. Quezon Hwy',          'Pusok',         'Lapu-Lapu City', 'Cebu',              '6015', 0);

-- 10 Categories
INSERT INTO categories (name) VALUES
('Smartphones & Tablets'),
('Laptops & Computers'),
('Audio & Headphones'),
('Computer Peripherals'),
('Smartwatches & Wearables'),
('Home Appliances'),
('Gaming Gear'),
('Mobile Accessories'),
('Cameras & Photography'),
('Office & Productivity');

-- 15 Products
INSERT INTO products (category_id, name, description, price, stock_quantity, is_featured, archived_at) VALUES
(1,  'AeroPhone X14 5G (128GB)',       '6.5-inch AMOLED 120Hz display, 50MP OIS camera, 5000mAh fast-charge battery.', 18999.00, 25, 1, NULL),
(2,  'NovaBook Pro 14 Laptop',         '14-inch FHD IPS laptop with 16GB RAM, 512GB NVMe SSD, aluminum chassis.',       36500.00, 12, 1, NULL),
(3,  'PulseBuds ANC Wireless',         'Active noise-cancelling earbuds with 30-hour battery case and USB-C charging.',  2499.00, 40, 1, NULL),
(4,  'KeyCraft Mechanical Keyboard',   '75% hot-swappable RGB mechanical keyboard with tactile brown switches.',         2890.00, 30, 1, NULL),
(4,  'GlidePro Wireless Mouse',        'Ergonomic dual-mode Bluetooth/2.4GHz mouse with 16000 DPI sensor.',              1450.00, 45, 0, NULL),
(5,  'FitTrack Smart Band 8',          'AMOLED fitness tracker with heart rate, SpO2, and 14-day battery life.',         1799.00, 35, 1, NULL),
(6,  'BreezeAir Smart Desk Fan',       'Whisper-quiet rechargeable oscillating fan with 4 speed modes.',                 1250.00, 28, 0, NULL),
(7,  'StrikeForce Gaming Headset',     '7.1 surround sound over-ear headset with detachable noise-cancelling mic.',      2190.00, 20, 0, NULL),
(8,  'VoltMax 65W GaN Charger',        '3-port USB-C PD + USB-A compact GaN fast wall charger.',                         1199.00, 60, 1, NULL),
(8,  'PowerBrick 20000mAh Powerbank',  '22.5W fast-charging portable powerbank with LED percentage display.',            1350.00, 50, 0, NULL),
(9,  'ClearView 1080p Webcam',         'Full HD autofocus webcam with privacy shutter and dual stereo mics.',            1690.00, 22, 0, NULL),
(10, 'ErgoStand Aluminum Laptop Riser','Foldable 6-angle aluminum laptop stand supporting up to 17-inch laptops.',        799.00, 55, 0, NULL),
(3,  'BassBox Portable BT Speaker',    'IPX7 waterproof Bluetooth 5.3 speaker with deep bass radiator.',                 1890.00, 18, 0, NULL),
(7,  'ProPad XL Extended Mousemat',    '900x400mm stitched-edge waterproof micro-weave desk mat.',                        499.00, 75, 0, NULL),
(1,  'LegacyPhone S9 (Archived)',      'Discontinued model retained for historical order integrity.',                    8500.00,  0, 0, '2026-10-01 00:00:00');

-- 15 Product Images (1 default image per product)
INSERT INTO product_images (product_id, image_url, is_default) VALUES
(1,  '/uploads/products/aerophone_x14_main.jpg',  1),
(1,  '/uploads/products/aerophone_x14_back.jpg',  0),
(2,  '/uploads/products/novabook_pro14_main.jpg', 1),
(3,  '/uploads/products/pulsebuds_anc_main.jpg',  1),
(4,  '/uploads/products/keycraft_kb_main.jpg',    1),
(5,  '/uploads/products/glidepro_mouse_main.jpg', 1),
(6,  '/uploads/products/fittrack_band8_main.jpg', 1),
(7,  '/uploads/products/breezeair_fan_main.jpg',  1),
(8,  '/uploads/products/strikeforce_hs_main.jpg', 1),
(9,  '/uploads/products/voltmax_65w_main.jpg',    1),
(10, '/uploads/products/powerbrick_20k_main.jpg', 1),
(11, '/uploads/products/clearview_cam_main.jpg',  1),
(12, '/uploads/products/ergostand_main.jpg',      1),
(13, '/uploads/products/bassbox_bt_main.jpg',     1),
(14, '/uploads/products/propad_xl_main.jpg',      1);

-- 10 Vouchers (Active, Percent, Fixed Amount, Expired, Disabled, Capped)
INSERT INTO vouchers (code, title, discount_type, discount_value, min_spend, max_discount, usage_limit, used_count, per_user_limit, starts_at, ends_at, is_active) VALUES
('WELCOME10',  '10% Off Welcome Voucher',       'Percent',  10.00,  500.00,  500.00, 100,  2, 1, '2026-01-01 00:00:00', '2027-12-31 23:59:59', 1),
('SAVE200',    'PHP 200 Off Orders 1500+',      'Amount',  200.00, 1500.00,    NULL,  50,  1, 2, '2026-01-01 00:00:00', '2027-12-31 23:59:59', 1),
('CEBU15',     '15% Off Cebu Holiday Sale',     'Percent',  15.00, 1000.00, 1000.00,  30,  2, 1, '2026-11-01 00:00:00', '2027-01-31 23:59:59', 1),
('MEGA500',    'PHP 500 Off Tech Bundles',      'Amount',  500.00, 5000.00,    NULL,  20,  1, 1, '2026-06-01 00:00:00', '2027-06-30 23:59:59', 1),
('FLASH20',    '20% Off Flash Promo',           'Percent',  20.00, 2000.00,  800.00,  15,  0, 1, '2026-12-01 00:00:00', '2027-03-31 23:59:59', 1),
('LIMIT1TEST', 'Single-Use Cap Test Voucher',   'Amount',  100.00,  500.00,    NULL,   1,  1, 1, '2026-01-01 00:00:00', '2027-12-31 23:59:59', 1),
('VIP25',      '25% Off VIP Members',           'Percent',  25.00, 3000.00, 1500.00,  10,  0, 1, '2026-11-01 00:00:00', '2027-12-31 23:59:59', 1),
('SUMMER100',  'Expired Summer Voucher',        'Amount',  100.00,  500.00,    NULL,  50,  5, 1, '2026-03-01 00:00:00', '2026-05-31 23:59:59', 1),
('DISABLED50', 'Disabled Promo Code',           'Amount',   50.00,  300.00,    NULL,  25,  0, 1, '2026-01-01 00:00:00', '2027-12-31 23:59:59', 0),
('FREEDOM12',  '12% Off Payday Deal',           'Percent',  12.00,  800.00,  600.00,  NULL, 0, 2, '2026-01-01 00:00:00', '2027-12-31 23:59:59', 1);

-- 12 Cart Items (Leaves 10 rows even after sp_place_order test clears User 3's 2 items)
INSERT INTO cart_items (user_id, product_id, quantity) VALUES
(3,  4,  1),
(3,  9,  2),
(4,  3,  1),
(4,  14, 2),
(5,  6,  1),
(6,  5,  1),
(7,  10, 2),
(8,  11, 1),
(9,  12, 2),
(10, 7,  1),
(11, 8,  1),
(12, 13, 1);

-- 10 Historical Orders
INSERT INTO orders (user_id, address_id, voucher_id, order_number, subtotal, discount_amount, shipping_fee, shipping_discount, total_amount, status, order_date) VALUES
(3,  1,  1,    'QC-20261115-0001',  2499.00, 249.90,  35.00,   0.00,  2284.10, 'Completed',  '2026-11-15 10:15:00'),
(4,  3,  NULL, 'QC-20261118-0002',  4340.00,   0.00,  50.00,   0.00,  4390.00, 'Completed',  '2026-11-18 14:22:00'),
(5,  4,  2,    'QC-20261120-0003',  2998.00, 200.00,  50.00,   0.00,  2848.00, 'Completed',  '2026-11-20 09:40:00'),
(6,  5,  4,    'QC-20261122-0004', 18999.00, 500.00,  80.00,  80.00, 18499.00, 'Completed',  '2026-11-22 16:05:00'),
(7,  6,  3,    'QC-20261125-0005',  3880.00, 582.00, 110.00,   0.00,  3408.00, 'Processing', '2026-11-25 11:30:00'),
(8,  7,  NULL, 'QC-20261127-0006', 36500.00,   0.00, 150.00, 150.00, 36500.00, 'Confirmed',  '2026-11-27 18:10:00'),
(9,  8,  1,    'QC-20261129-0007',  2549.00, 254.90, 160.00,   0.00,  2454.10, 'Pending',    '2026-11-29 13:50:00'),
(10, 9,  NULL, 'QC-20261201-0008',  1690.00,   0.00,  50.00,   0.00,  1740.00, 'Pending',    '2026-12-01 08:20:00'),
(11, 10, 3,    'QC-20261202-0009',  2389.00, 358.35, 110.00,   0.00,  2140.65, 'Pending',    '2026-12-02 15:45:00'),
(12, 11, NULL, 'QC-20261203-0010',  1298.00,   0.00, 160.00,   0.00,  1458.00, 'Cancelled',  '2026-12-03 19:05:00');

-- 14 Order Items
INSERT INTO order_items (order_id, product_id, unit_price, quantity, line_subtotal) VALUES
(1,  3,  2499.00, 1,  2499.00),
(2,  4,  2890.00, 1,  2890.00),
(2,  5,  1450.00, 1,  1450.00),
(3,  6,  1799.00, 1,  1799.00),
(3,  9,  1199.00, 1,  1199.00),
(4,  1, 18999.00, 1, 18999.00),
(5,  8,  2190.00, 1,  2190.00),
(5,  11, 1690.00, 1,  1690.00),
(6,  2, 36500.00, 1, 36500.00),
(7,  9,  1199.00, 1,  1199.00),
(7,  10, 1350.00, 1,  1350.00),
(8,  11, 1690.00, 1,  1690.00),
(9,  13, 1890.00, 1,  1890.00),
(9,  14,  499.00, 1,   499.00),
(10, 12,  799.00, 1,   799.00),
(10, 14,  499.00, 1,   499.00);

-- 10 Transactions (1:1 with Orders)
INSERT INTO transactions (order_id, transaction_reference, amount, payment_method, payment_status, transaction_date) VALUES
(1,  'QC-TRN-20261115A1',  2284.10, 'GCash', 'Paid',    '2026-11-15 10:16:00'),
(2,  'QC-TRN-20261118B2',  4390.00, 'COD',   'Paid',    '2026-11-20 15:00:00'),
(3,  'QC-TRN-20261120C3',  2848.00, 'GCash', 'Paid',    '2026-11-20 09:42:00'),
(4,  'QC-TRN-20261122D4', 18499.00, 'Card',  'Paid',    '2026-11-22 16:06:00'),
(5,  'QC-TRN-20261125E5',  3408.00, 'GCash', 'Paid',    '2026-11-25 11:32:00'),
(6,  'QC-TRN-20261127F6', 36500.00, 'Card',  'Paid',    '2026-11-27 18:11:00'),
(7,  'QC-TRN-20261129G7',  2454.10, 'COD',   'Pending', '2026-11-29 13:50:00'),
(8,  'QC-TRN-20261201H8',  1740.00, 'GCash', 'Paid',    '2026-12-01 08:25:00'),
(9,  'QC-TRN-20261202I9',  2140.65, 'COD',   'Pending', '2026-12-02 15:45:00'),
(10, 'QC-TRN-20261203J0',  1458.00, 'COD',   'Failed',  '2026-12-03 19:06:00');


-- ============================================================================
-- SECTION 3: STORED FUNCTIONS (3 FUNCTIONS — USED INSIDE SELECT)
-- ============================================================================

DELIMITER $$

-- FUNCTION 1: fn_calculate_voucher_discount
-- Enforces BR-6 pricing logic: computes percent (capped at max_discount) or fixed
-- amount discount only when subtotal >= min_spend, never exceeding subtotal.
CREATE FUNCTION fn_calculate_voucher_discount(
    p_voucher_id INT,
    p_subtotal   DECIMAL(10, 2)
)
RETURNS DECIMAL(10, 2)
DETERMINISTIC
READS SQL DATA
BEGIN
    DECLARE v_type      VARCHAR(20);
    DECLARE v_value     DECIMAL(10, 2);
    DECLARE v_min_spend DECIMAL(10, 2);
    DECLARE v_max_disc  DECIMAL(10, 2);
    DECLARE v_discount  DECIMAL(10, 2) DEFAULT 0.00;

    IF p_voucher_id IS NULL OR p_subtotal <= 0.00 THEN
        RETURN 0.00;
    END IF;

    SELECT discount_type, discount_value, min_spend, max_discount
      INTO v_type, v_value, v_min_spend, v_max_disc
      FROM vouchers
     WHERE voucher_id = p_voucher_id;

    IF v_type IS NULL OR p_subtotal < v_min_spend THEN
        RETURN 0.00;
    END IF;

    IF v_type = 'Percent' THEN
        SET v_discount = ROUND(p_subtotal * (v_value / 100.00), 2);
        IF v_max_disc IS NOT NULL AND v_discount > v_max_disc THEN
            SET v_discount = v_max_disc;
        END IF;
    ELSE
        SET v_discount = v_value;
    END IF;

    IF v_discount > p_subtotal THEN
        SET v_discount = p_subtotal;
    END IF;

    RETURN v_discount;
END$$

DELIMITER ;

-- TEST FOR FUNCTION 1 (BR-6: Voucher discount calculation & max_discount cap inside SELECT)
SELECT
    voucher_id,
    code,
    discount_type,
    discount_value,
    min_spend,
    max_discount,
    fn_calculate_voucher_discount(voucher_id, 6000.00) AS discount_on_6000_php,
    fn_calculate_voucher_discount(voucher_id,  400.00) AS discount_below_min_spend
FROM vouchers
WHERE voucher_id IN (1, 2, 3, 4);


DELIMITER $$

-- FUNCTION 2: fn_calculate_shipping_fee
-- Implements QuickCart's Philippine regional shipping table (Free shipping >= PHP 5,000).
CREATE FUNCTION fn_calculate_shipping_fee(
    p_province VARCHAR(100),
    p_city     VARCHAR(100),
    p_subtotal DECIMAL(10, 2)
)
RETURNS DECIMAL(10, 2)
DETERMINISTIC
NO SQL
BEGIN
    DECLARE v_prov VARCHAR(100);
    DECLARE v_city VARCHAR(100);
    DECLARE v_base DECIMAL(10, 2);

    IF p_subtotal >= 5000.00 THEN
        RETURN 0.00;
    END IF;

    SET v_prov = LOWER(TRIM(COALESCE(p_province, '')));
    SET v_city = LOWER(TRIM(COALESCE(p_city, '')));

    IF v_city LIKE '%mandaue%' THEN
        SET v_base = 35.00;
    ELSEIF v_prov = 'cebu' AND (v_city LIKE '%cebu city%' OR v_city LIKE '%lapu-lapu%' OR v_city LIKE '%talisay%' OR v_city LIKE '%consolacion%') THEN
        SET v_base = 50.00;
    ELSEIF v_prov = 'cebu' THEN
        SET v_base = 80.00;
    ELSEIF v_prov IN ('bohol', 'negros occidental', 'negros oriental', 'iloilo', 'leyte', 'samar', 'aklan', 'capiz', 'siquijor') THEN
        SET v_base = 110.00;
    ELSEIF v_prov IN ('davao del sur', 'misamis oriental', 'zamboanga del sur', 'south cotabato', 'bukidnon') THEN
        SET v_base = 150.00;
    ELSE
        SET v_base = 160.00;
    END IF;

    RETURN v_base;
END$$

DELIMITER ;

-- TEST FOR FUNCTION 2 (Regional shipping quotes & free-shipping threshold inside SELECT)
SELECT
    address_id,
    city,
    province,
    fn_calculate_shipping_fee(province, city, 2000.00) AS fee_under_5000,
    fn_calculate_shipping_fee(province, city, 5500.00) AS fee_free_shipping
FROM addresses
WHERE address_id IN (1, 3, 5, 6, 7, 8);


DELIMITER $$

-- FUNCTION 3: fn_get_customer_total_spent
-- Computes total paid spend per customer across non-cancelled Paid orders.
CREATE FUNCTION fn_get_customer_total_spent(
    p_user_id INT
)
RETURNS DECIMAL(10, 2)
DETERMINISTIC
READS SQL DATA
BEGIN
    DECLARE v_total DECIMAL(10, 2) DEFAULT 0.00;

    SELECT COALESCE(SUM(o.total_amount), 0.00)
      INTO v_total
      FROM orders o
      JOIN transactions t ON t.order_id = o.order_id
     WHERE o.user_id = p_user_id
       AND o.status <> 'Cancelled'
       AND t.payment_status = 'Paid';

    RETURN v_total;
END$$

DELIMITER ;

-- TEST FOR FUNCTION 3 (Customer total paid spend analytics inside SELECT)
SELECT
    u.user_id,
    u.full_name,
    u.role,
    fn_get_customer_total_spent(u.user_id) AS total_paid_spend
FROM users u
WHERE u.role = 'Customer'
ORDER BY total_paid_spend DESC;


-- ============================================================================
-- SECTION 4: TRIGGERS (3 TRIGGERS — 2 BEFORE, 1 AFTER)
-- ============================================================================

DELIMITER $$

-- TRIGGER 1 (BEFORE INSERT ON order_items)
-- Enforces BR-3 & BR-4: blocks archived products, enforces positive quantity,
-- prevents overselling with SIGNAL SQLSTATE '45000', and guarantees accurate line_subtotal.
CREATE TRIGGER trg_before_order_item_insert
BEFORE INSERT ON order_items
FOR EACH ROW
BEGIN
    DECLARE v_stock       INT;
    DECLARE v_archived    DATETIME;
    DECLARE v_prod_name   VARCHAR(150);
    DECLARE v_err_msg     VARCHAR(255);

    IF NEW.quantity < 1 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'BR-3 Violation: Order item quantity must be at least 1.';
    END IF;

    SELECT stock_quantity, archived_at, name
      INTO v_stock, v_archived, v_prod_name
      FROM products
     WHERE product_id = NEW.product_id;

    IF v_archived IS NOT NULL THEN
        SET v_err_msg = CONCAT('BR-4 Violation: Product "', v_prod_name, '" is archived and cannot be ordered.');
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_err_msg;
    END IF;

    IF v_stock < NEW.quantity THEN
        SET v_err_msg = CONCAT('BR-4 Violation: Insufficient stock for "', v_prod_name, '". Available: ', v_stock, ', Requested: ', NEW.quantity);
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_err_msg;
    END IF;

    SET NEW.line_subtotal = ROUND(NEW.unit_price * NEW.quantity, 2);
END$$

-- TRIGGER 2 (AFTER INSERT ON order_items)
-- Enforces BR-4: automatically deducts ordered quantity from products.stock_quantity.
CREATE TRIGGER trg_after_order_item_insert
AFTER INSERT ON order_items
FOR EACH ROW
BEGIN
    UPDATE products
       SET stock_quantity = stock_quantity - NEW.quantity
     WHERE product_id = NEW.product_id;
END$$

-- TRIGGER 3 (BEFORE UPDATE ON vouchers)
-- Enforces BR-6: blocks voucher redemption over usage_limit and invalid date windows.
CREATE TRIGGER trg_before_voucher_update
BEFORE UPDATE ON vouchers
FOR EACH ROW
BEGIN
    IF NEW.ends_at <= NEW.starts_at THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'BR-6 Violation: Voucher end date must be strictly after its start date.';
    END IF;

    IF NEW.used_count < 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'BR-6 Violation: Voucher used_count cannot be negative.';
    END IF;

    IF NEW.usage_limit IS NOT NULL AND NEW.used_count > NEW.usage_limit THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'BR-6 Violation: Voucher redemption limit has been reached.';
    END IF;
END$$

DELIMITER ;

-- TEST FOR TRIGGERS 1 & 2 (BR-4: Check stock before & after inserting an order item)
-- Positive test runs via sp_place_order below.
-- NEGATIVE TEST FOR BR-4 (Highlight & run individually in Workbench to capture SIGNAL error):
-- INSERT INTO order_items (order_id, product_id, unit_price, quantity, line_subtotal)
-- VALUES (9, 2, 36500.00, 999, 0.00);
-- Expected Error 1644: BR-4 Violation: Insufficient stock for "NovaBook Pro 14 Laptop"...

-- NEGATIVE TEST FOR BR-4 ARCHIVED PRODUCT (Highlight & run individually):
-- INSERT INTO order_items (order_id, product_id, unit_price, quantity, line_subtotal)
-- VALUES (9, 15, 8500.00, 1, 8500.00);
-- Expected Error 1644: BR-4 Violation: Product "LegacyPhone S9 (Archived)" is archived...

-- NEGATIVE TEST FOR TRIGGER 3 / BR-6 (Highlight & run individually to capture SIGNAL error):
-- UPDATE vouchers SET used_count = 2 WHERE code = 'LIMIT1TEST';
-- Expected Error 1644: BR-6 Violation: Voucher redemption limit has been reached.


-- ============================================================================
-- SECTION 5: STORED PROCEDURES (3 PROCEDURES — IN & OUT PARAMETERS)
-- ============================================================================

DELIMITER $$

-- PROCEDURE 1: sp_place_order
-- Enforces BR-3, BR-4, BR-5, BR-6 atomically inside a transaction:
--   * Validates customer address ownership and non-empty shopping cart
--   * Validates optional voucher (active, date window, min_spend, usage_limit, per_user_limit)
--   * Computes voucher discount & shipping fee via stored functions
--   * Inserts order, copies cart_items -> order_items (fires BEFORE & AFTER stock triggers),
--     creates 1:1 payment transaction, increments voucher used_count, and clears cart
--   * Returns OUT p_order_id, p_order_number, p_total_amount
CREATE PROCEDURE sp_place_order(
    IN  p_user_id        INT,
    IN  p_address_id     INT,
    IN  p_payment_method VARCHAR(20),
    IN  p_voucher_code   VARCHAR(20),
    OUT p_order_id       INT,
    OUT p_order_number   VARCHAR(30),
    OUT p_total_amount   DECIMAL(10, 2)
)
BEGIN
    DECLARE v_addr_city        VARCHAR(100);
    DECLARE v_addr_prov        VARCHAR(100);
    DECLARE v_cart_count       INT DEFAULT 0;
    DECLARE v_subtotal         DECIMAL(10, 2) DEFAULT 0.00;
    DECLARE v_voucher_id       INT DEFAULT NULL;
    DECLARE v_v_active         TINYINT(1);
    DECLARE v_v_starts         DATETIME;
    DECLARE v_v_ends           DATETIME;
    DECLARE v_v_min_spend      DECIMAL(10, 2);
    DECLARE v_v_usage_limit    INT;
    DECLARE v_v_used_count     INT;
    DECLARE v_v_per_user_limit INT;
    DECLARE v_user_voucher_cnt INT DEFAULT 0;
    DECLARE v_discount         DECIMAL(10, 2) DEFAULT 0.00;
    DECLARE v_base_ship        DECIMAL(10, 2) DEFAULT 0.00;
    DECLARE v_ship_discount    DECIMAL(10, 2) DEFAULT 0.00;
    DECLARE v_payable_ship     DECIMAL(10, 2) DEFAULT 0.00;
    DECLARE v_seq              INT DEFAULT 0;
    DECLARE v_done             INT DEFAULT 0;
    DECLARE v_item_prod_id     INT;
    DECLARE v_item_price       DECIMAL(10, 2);
    DECLARE v_item_qty         INT;

    -- Cursor snapshots cart lines so INSERT INTO order_items uses scalar values,
    -- allowing trg_after_order_item_insert to update products.stock_quantity cleanly.
    DECLARE cur_cart CURSOR FOR
        SELECT c.product_id, p.price, c.quantity
          FROM cart_items c
          JOIN products p ON p.product_id = c.product_id
         WHERE c.user_id = p_user_id
         ORDER BY c.product_id;

    DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_done = 1;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    START TRANSACTION;

    -- 1. Validate delivery address belongs to user
    SELECT city, province
      INTO v_addr_city, v_addr_prov
      FROM addresses
     WHERE address_id = p_address_id
       AND user_id = p_user_id;

    IF v_addr_city IS NULL THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Order Error: Selected delivery address does not belong to this customer.';
    END IF;

    -- 2. Validate cart is not empty and calculate subtotal
    SELECT COUNT(*), COALESCE(SUM(p.price * c.quantity), 0.00)
      INTO v_cart_count, v_subtotal
      FROM cart_items c
      JOIN products p ON p.product_id = c.product_id
     WHERE c.user_id = p_user_id;

    IF v_cart_count = 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'BR-3 Violation: Cannot place an order with an empty shopping cart.';
    END IF;

    -- 3. Validate and apply optional voucher (BR-6)
    IF p_voucher_code IS NOT NULL AND TRIM(p_voucher_code) <> '' THEN
        SELECT voucher_id, is_active, starts_at, ends_at, min_spend, usage_limit, used_count, per_user_limit
          INTO v_voucher_id, v_v_active, v_v_starts, v_v_ends, v_v_min_spend, v_v_usage_limit, v_v_used_count, v_v_per_user_limit
          FROM vouchers
         WHERE code = UPPER(TRIM(p_voucher_code))
         FOR UPDATE;

        IF v_voucher_id IS NULL THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'BR-6 Violation: Voucher code does not exist.';
        END IF;

        IF v_v_active = 0 THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'BR-6 Violation: Voucher is currently disabled.';
        END IF;

        IF NOW() < v_v_starts OR NOW() > v_v_ends THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'BR-6 Violation: Voucher is expired or not yet active.';
        END IF;

        IF v_subtotal < v_v_min_spend THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'BR-6 Violation: Order subtotal does not meet the voucher minimum spend.';
        END IF;

        IF v_v_usage_limit IS NOT NULL AND v_v_used_count >= v_v_usage_limit THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'BR-6 Violation: Voucher global usage limit has been exhausted.';
        END IF;

        SELECT COUNT(*)
          INTO v_user_voucher_cnt
          FROM orders
         WHERE user_id = p_user_id
           AND voucher_id = v_voucher_id
           AND status <> 'Cancelled';

        IF v_user_voucher_cnt >= v_v_per_user_limit THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'BR-6 Violation: Customer has reached the per-user redemption limit for this voucher.';
        END IF;

        SET v_discount = fn_calculate_voucher_discount(v_voucher_id, v_subtotal);

        UPDATE vouchers
           SET used_count = used_count + 1
         WHERE voucher_id = v_voucher_id;
    END IF;

    -- 4. Calculate regional shipping fee via stored function
    SET v_payable_ship = fn_calculate_shipping_fee(v_addr_prov, v_addr_city, v_subtotal);
    SET v_base_ship = fn_calculate_shipping_fee(v_addr_prov, v_addr_city, 1.00);
    SET v_ship_discount = GREATEST(0.00, v_base_ship - v_payable_ship);
    SET p_total_amount = ROUND(v_subtotal - v_discount + v_payable_ship, 2);

    -- 5. Generate unique order number (BR-5)
    SELECT COALESCE(MAX(order_id), 0) + 1 INTO v_seq FROM orders;
    SET p_order_number = CONCAT('QC-', DATE_FORMAT(NOW(), '%Y%m%d'), '-', LPAD(v_seq, 4, '0'));

    -- 6. Insert order header
    INSERT INTO orders (
        user_id, address_id, voucher_id, order_number,
        subtotal, discount_amount, shipping_fee, shipping_discount, total_amount, status
    ) VALUES (
        p_user_id, p_address_id, v_voucher_id, p_order_number,
        v_subtotal, v_discount, v_base_ship, v_ship_discount, p_total_amount, 'Pending'
    );

    SET p_order_id = LAST_INSERT_ID();

    -- 7. Copy cart items into order_items via cursor (fires BEFORE stock check & AFTER stock deduct triggers!)
    OPEN cur_cart;
    cart_loop: LOOP
        FETCH cur_cart INTO v_item_prod_id, v_item_price, v_item_qty;
        IF v_done = 1 THEN
            LEAVE cart_loop;
        END IF;

        INSERT INTO order_items (order_id, product_id, unit_price, quantity, line_subtotal)
        VALUES (p_order_id, v_item_prod_id, v_item_price, v_item_qty, ROUND(v_item_price * v_item_qty, 2));
    END LOOP;
    CLOSE cur_cart;

    -- 8. Insert 1:1 payment transaction (BR-5)
    INSERT INTO transactions (order_id, transaction_reference, amount, payment_method, payment_status)
    VALUES (
        p_order_id,
        CONCAT('QC-TRN-', UPPER(LEFT(REPLACE(UUID(), '-', ''), 10))),
        p_total_amount,
        p_payment_method,
        'Pending'
    );

    -- 9. Clear customer cart
    DELETE FROM cart_items WHERE user_id = p_user_id;

    COMMIT;
END$$

DELIMITER ;

-- TEST FOR PROCEDURE 1 (BR-3, BR-4, BR-5, BR-6: Place order for User 3 with voucher SAVE200)
-- Observe stock BEFORE order placement:
SELECT product_id, name, stock_quantity FROM products WHERE product_id IN (4, 9);

CALL sp_place_order(3, 1, 'GCash', 'SAVE200', @new_order_id, @new_order_num, @new_total);
SELECT @new_order_id AS created_order_id, @new_order_num AS order_number, @new_total AS total_php;

-- Verify stock was automatically deducted by trg_after_order_item_insert & voucher used_count incremented:
SELECT product_id, name, stock_quantity FROM products WHERE product_id IN (4, 9);
SELECT code, used_count, usage_limit FROM vouchers WHERE code = 'SAVE200';
SELECT order_id, order_number, subtotal, discount_amount, shipping_fee, total_amount, status
  FROM orders WHERE order_id = @new_order_id;

-- NEGATIVE TEST FOR PROCEDURE 1 / BR-6 EXPIRED VOUCHER (Highlight & run individually):
-- CALL sp_place_order(4, 3, 'COD', 'SUMMER100', @o_id, @o_num, @o_tot);
-- Expected Error 1644: BR-6 Violation: Voucher is expired or not yet active.

-- NEGATIVE TEST FOR PROCEDURE 1 / BR-6 EXHAUSTED VOUCHER (Highlight & run individually):
-- CALL sp_place_order(4, 3, 'COD', 'LIMIT1TEST', @o_id, @o_num, @o_tot);
-- Expected Error 1644: BR-6 Violation: Voucher global usage limit has been exhausted.


DELIMITER $$

-- PROCEDURE 2: sp_cancel_order
-- Enforces BR-7: Only Pending, unpaid orders may be cancelled by the owning customer.
-- Atomically sets status = 'Cancelled', restores ordered stock quantities, and
-- refunds any claimed voucher redemption.
CREATE PROCEDURE sp_cancel_order(
    IN  p_user_id        INT,
    IN  p_order_id       INT,
    OUT p_result_message VARCHAR(150)
)
BEGIN
    DECLARE v_owner_id   INT;
    DECLARE v_status     VARCHAR(20);
    DECLARE v_pay_status VARCHAR(20);
    DECLARE v_voucher_id INT;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    START TRANSACTION;

    SELECT o.user_id, o.status, o.voucher_id, t.payment_status
      INTO v_owner_id, v_status, v_voucher_id, v_pay_status
      FROM orders o
      LEFT JOIN transactions t ON t.order_id = o.order_id
     WHERE o.order_id = p_order_id
     FOR UPDATE;

    IF v_owner_id IS NULL THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'BR-7 Violation: Order not found.';
    END IF;

    IF v_owner_id <> p_user_id THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'BR-7 Violation: You are not authorized to cancel another customer''s order.';
    END IF;

    IF v_status <> 'Pending' OR v_pay_status = 'Paid' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'BR-7 Violation: Only Pending, unpaid orders can be cancelled.';
    END IF;

    -- 1. Cancel order
    UPDATE orders
       SET status = 'Cancelled'
     WHERE order_id = p_order_id;

    -- 2. Restore stock quantities for all items in the cancelled order
    UPDATE products p
      JOIN order_items oi ON oi.product_id = p.product_id
       SET p.stock_quantity = p.stock_quantity + oi.quantity
     WHERE oi.order_id = p_order_id;

    -- 3. Refund claimed voucher redemption if used
    IF v_voucher_id IS NOT NULL THEN
        UPDATE vouchers
           SET used_count = GREATEST(0, used_count - 1)
         WHERE voucher_id = v_voucher_id;
    END IF;

    SET p_result_message = CONCAT('Order #', p_order_id, ' cancelled; inventory restocked and voucher released.');

    COMMIT;
END$$

DELIMITER ;

-- TEST FOR PROCEDURE 2 (BR-7: Cancel newly placed Pending unpaid order & verify restock + voucher refund)
CALL sp_cancel_order(3, @new_order_id, @cancel_msg);
SELECT @cancel_msg AS cancellation_result;

-- Verify stock returned to original counts (30 and 60) and SAVE200 used_count returned to 1:
SELECT product_id, name, stock_quantity FROM products WHERE product_id IN (4, 9);
SELECT code, used_count, usage_limit FROM vouchers WHERE code = 'SAVE200';
SELECT order_id, order_number, status FROM orders WHERE order_id = @new_order_id;

-- NEGATIVE TEST FOR PROCEDURE 2 / BR-7 PAID ORDER (Highlight & run individually):
-- CALL sp_cancel_order(10, 8, @err_msg);
-- Expected Error 1644: BR-7 Violation: Only Pending, unpaid orders can be cancelled.


DELIMITER $$

-- PROCEDURE 3: sp_update_order_status
-- Enforces QuickCart's Admin order & payment status state machine (BR-5 & BR-7):
--   Order:   Pending -> Confirmed/Cancelled; Confirmed -> Processing/Cancelled;
--            Processing -> Completed/Cancelled; Completed & Cancelled are terminal.
--   Payment: Pending -> Paid/Failed; Failed -> Pending/Paid; Paid is terminal;
--            Cancelled orders cannot be marked Paid.
CREATE PROCEDURE sp_update_order_status(
    IN  p_order_id           INT,
    IN  p_new_status         VARCHAR(20),
    IN  p_new_payment_status VARCHAR(20),
    OUT p_result_message     VARCHAR(150)
)
BEGIN
    DECLARE v_cur_status  VARCHAR(20);
    DECLARE v_cur_pay     VARCHAR(20);
    DECLARE v_voucher_id  INT;
    DECLARE v_final_state VARCHAR(20);

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    IF p_new_status IS NULL AND p_new_payment_status IS NULL THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Validation Error: Provide a new order status or payment status.';
    END IF;

    START TRANSACTION;

    SELECT o.status, o.voucher_id, t.payment_status
      INTO v_cur_status, v_voucher_id, v_cur_pay
      FROM orders o
      LEFT JOIN transactions t ON t.order_id = o.order_id
     WHERE o.order_id = p_order_id
     FOR UPDATE;

    IF v_cur_status IS NULL THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Order Error: Order not found.';
    END IF;

    SET v_final_state = v_cur_status;

    -- Validate order status transition
    IF p_new_status IS NOT NULL AND p_new_status <> v_cur_status THEN
        IF (v_cur_status = 'Pending'    AND p_new_status IN ('Confirmed', 'Cancelled'))
        OR (v_cur_status = 'Confirmed'  AND p_new_status IN ('Processing', 'Cancelled'))
        OR (v_cur_status = 'Processing' AND p_new_status IN ('Completed', 'Cancelled')) THEN
            UPDATE orders SET status = p_new_status WHERE order_id = p_order_id;
            SET v_final_state = p_new_status;

            -- If admin cancels, restore stock and voucher use
            IF p_new_status = 'Cancelled' THEN
                UPDATE products p
                  JOIN order_items oi ON oi.product_id = p.product_id
                   SET p.stock_quantity = p.stock_quantity + oi.quantity
                 WHERE oi.order_id = p_order_id;

                IF v_voucher_id IS NOT NULL THEN
                    UPDATE vouchers
                       SET used_count = GREATEST(0, used_count - 1)
                     WHERE voucher_id = v_voucher_id;
                END IF;
            END IF;
        ELSE
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'BR-7 Violation: Invalid order status transition.';
        END IF;
    END IF;

    -- Validate payment status transition
    IF p_new_payment_status IS NOT NULL AND p_new_payment_status <> v_cur_pay THEN
        IF v_final_state = 'Cancelled' AND p_new_payment_status = 'Paid' THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'BR-5 Violation: A cancelled order cannot be marked as Paid.';
        END IF;

        IF (v_cur_pay = 'Pending' AND p_new_payment_status IN ('Paid', 'Failed'))
        OR (v_cur_pay = 'Failed'  AND p_new_payment_status IN ('Pending', 'Paid')) THEN
            UPDATE transactions
               SET payment_status = p_new_payment_status
             WHERE order_id = p_order_id;
        ELSE
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'BR-5 Violation: Invalid payment status transition (Paid transactions are final).';
        END IF;
    END IF;

    SET p_result_message = CONCAT('Order #', p_order_id, ' updated to status=', v_final_state,
                                  ', payment_status=', COALESCE(p_new_payment_status, v_cur_pay));

    COMMIT;
END$$

DELIMITER ;

-- TEST FOR PROCEDURE 3 (BR-5 & BR-7: Valid admin update on Order #9: Pending -> Confirmed & Paid)
CALL sp_update_order_status(9, 'Confirmed', 'Paid', @admin_update_msg);
SELECT @admin_update_msg AS admin_status_update;
SELECT o.order_id, o.order_number, o.status, t.payment_status
  FROM orders o
  JOIN transactions t ON t.order_id = o.order_id
 WHERE o.order_id = 9;

-- NEGATIVE TEST FOR PROCEDURE 3 / BR-7 INVALID TRANSITION (Highlight & run individually):
-- CALL sp_update_order_status(1, 'Pending', NULL, @err_msg);
-- Expected Error 1644: BR-7 Violation: Invalid order status transition.

-- NEGATIVE TEST FOR PROCEDURE 3 / BR-5 CANCELLED ORDER PAID (Highlight & run individually):
-- CALL sp_update_order_status(10, NULL, 'Paid', @err_msg);
-- Expected Error 1644: BR-5 Violation: A cancelled order cannot be marked as Paid.


-- ============================================================================
-- SECTION 6: CONSTRAINT VERIFICATION TESTS (BR-1, BR-2, BR-3, BR-8)
-- Highlight and execute each statement individually in MySQL Workbench to
-- capture error screenshots for QuickCart_M3_Tests.pdf.
-- ============================================================================

-- NEGATIVE TEST FOR BR-1 (Duplicate email):
-- INSERT INTO users (username, email, password_hash, full_name, role)
-- VALUES ('duplicate_maria', 'maria.santos@email.ph', '$2a$11$Hash', 'Maria Duplicate', 'Customer');
-- Expected Error 1062: Duplicate entry 'maria.santos@email.ph' for key 'users.uq_users_email'

-- NEGATIVE TEST FOR BR-2 (Second default address for same user_id=3):
-- INSERT INTO addresses (user_id, recipient_name, contact_number, address_line, barangay, city, province, postal_code, is_default)
-- VALUES (3, 'Maria Office', '09172002001', '99 Fuente Osmena', 'Capitol Site', 'Cebu City', 'Cebu', '6000', 1);
-- Expected Error 1062: Duplicate entry '3' for key 'addresses.uq_addresses_one_default'

-- NEGATIVE TEST FOR BR-3 (Duplicate product in same user's cart):
-- INSERT INTO cart_items (user_id, product_id, quantity) VALUES (4, 3, 2);
-- Expected Error 1062: Duplicate entry '4-3' for key 'cart_items.uq_cart_items_user_prod'

-- NEGATIVE TEST FOR BR-8 (Deleting a product referenced by existing orders):
-- DELETE FROM products WHERE product_id = 1;
-- Expected Error 1451: Cannot delete or update a parent row: a foreign key constraint fails

-- SUMMARY CHECK: Verify all 10 tables have >= 10 rows
SELECT 'users'          AS table_name, COUNT(*) AS row_count FROM users
UNION ALL SELECT 'addresses',      COUNT(*) FROM addresses
UNION ALL SELECT 'categories',     COUNT(*) FROM categories
UNION ALL SELECT 'products',       COUNT(*) FROM products
UNION ALL SELECT 'product_images', COUNT(*) FROM product_images
UNION ALL SELECT 'cart_items',     COUNT(*) FROM cart_items
UNION ALL SELECT 'vouchers',       COUNT(*) FROM vouchers
UNION ALL SELECT 'orders',         COUNT(*) FROM orders
UNION ALL SELECT 'order_items',    COUNT(*) FROM order_items
UNION ALL SELECT 'transactions',   COUNT(*) FROM transactions;
