-- Users: teachers and cafeteria workers
CREATE TABLE users (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,              -- "pbkdf2$<iterations>$<salt b64>$<hash b64>"
  role          TEXT NOT NULL CHECK (role IN ('teacher', 'worker')),
  name          TEXT NOT NULL,
  created_at    INTEGER NOT NULL            -- unix ms
);

-- Menu: one row per dish per day per week
CREATE TABLE menu_items (
  id           TEXT PRIMARY KEY,
  week_start   TEXT NOT NULL,               -- Monday, YYYY-MM-DD
  day_of_week  INTEGER NOT NULL CHECK (day_of_week BETWEEN 1 AND 5),
  name         TEXT NOT NULL,
  description  TEXT,
  price_cents  INTEGER NOT NULL CHECK (price_cents >= 0),
  category     TEXT CHECK (category IN ('main', 'vegetarian', 'salad', 'dessert')),
  is_available INTEGER NOT NULL DEFAULT 1,
  sort_order   INTEGER NOT NULL DEFAULT 0
);

-- Orders: one row per teacher per dish.
-- Cancelling sets status = 'cancelled'; ordering again reactivates the same row.
CREATE TABLE orders (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL REFERENCES users(id),
  menu_item_id TEXT NOT NULL REFERENCES menu_items(id),
  order_date   TEXT NOT NULL,               -- date the meal is for, YYYY-MM-DD
  created_at   INTEGER NOT NULL,
  status       TEXT NOT NULL DEFAULT 'pending'
               CHECK (status IN ('pending', 'served', 'cancelled')),
  UNIQUE (user_id, menu_item_id)
);

CREATE INDEX idx_orders_date ON orders(order_date, status);
CREATE INDEX idx_orders_user ON orders(user_id, order_date);
CREATE INDEX idx_menu_week   ON menu_items(week_start, day_of_week);
