export const SCHEMA = `
CREATE TABLE IF NOT EXISTS settings (key text PRIMARY KEY, value text NOT NULL);
CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  login text UNIQUE NOT NULL,
  password_hash text NOT NULL,
  role text NOT NULL CHECK (role IN ('ADMIN','WASHER')),
  full_name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS washer_profiles (
  user_id text PRIMARY KEY REFERENCES users(id),
  salary_type text NOT NULL CHECK (salary_type IN ('PERCENT','FIXED')),
  salary_value int NOT NULL CHECK (salary_value >= 0)
);
CREATE TABLE IF NOT EXISTS services (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  price int NOT NULL CHECK (price >= 0),
  duration_minutes int NOT NULL CHECK (duration_minutes BETWEEN 5 AND 780),
  is_active boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 100
);
CREATE TABLE IF NOT EXISTS site_content (key text PRIMARY KEY, value text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS promotions (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  title text NOT NULL, description text NOT NULL DEFAULT '', image_url text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true, sort_order int NOT NULL DEFAULT 100
);
CREATE TABLE IF NOT EXISTS gallery (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  title text NOT NULL, before_url text NOT NULL DEFAULT '', after_url text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true, sort_order int NOT NULL DEFAULT 100
);
CREATE TABLE IF NOT EXISTS reviews (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  author text NOT NULL, car text NOT NULL DEFAULT '', text text NOT NULL,
  is_active boolean NOT NULL DEFAULT true, sort_order int NOT NULL DEFAULT 100
);
CREATE TABLE IF NOT EXISTS photos (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  mime text NOT NULL, data bytea NOT NULL, is_public boolean NOT NULL DEFAULT false,
  uploaded_by text REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS boxes (id int PRIMARY KEY, name text NOT NULL);
CREATE TABLE IF NOT EXISTS orders (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  customer_name text NOT NULL,
  customer_phone text NOT NULL DEFAULT '',
  car_photo_url text,
  box_id int REFERENCES boxes(id),
  washer_id text REFERENCES users(id),
  scheduled_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  status text NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW','IN_PROGRESS','COMPLETED','CANCELLED')),
  source text NOT NULL CHECK (source IN ('WEBSITE','WEB_CHAT','TELEGRAM','WALK_IN')),
  client_location text CHECK (client_location IN ('WAITING_IN_CAR','LEFT_KEYS')),
  total_price int NOT NULL DEFAULT 0,
  duration_minutes int NOT NULL DEFAULT 0,
  washer_earnings int,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- Один бокс — одна машина, один мойщик — одна машина. Это гарантирует сама база.
CREATE UNIQUE INDEX IF NOT EXISTS one_order_per_box ON orders(box_id) WHERE status = 'IN_PROGRESS';
CREATE UNIQUE INDEX IF NOT EXISTS one_order_per_washer ON orders(washer_id) WHERE status = 'IN_PROGRESS';
CREATE INDEX IF NOT EXISTS orders_scheduled ON orders(scheduled_at);
CREATE INDEX IF NOT EXISTS orders_completed ON orders(completed_at);
CREATE TABLE IF NOT EXISTS order_services (
  order_id text NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  service_id text REFERENCES services(id) ON DELETE SET NULL,
  name_at_time text NOT NULL,
  price_at_time int NOT NULL,
  duration_at_time int NOT NULL,
  UNIQUE (order_id, service_id)
);
CREATE TABLE IF NOT EXISTS escalations (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  channel text NOT NULL CHECK (channel IN ('TELEGRAM','WEB_CHAT')),
  session_id text NOT NULL,
  user_contact text NOT NULL DEFAULT '',
  question_text text NOT NULL,
  answer_text text,
  status text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','RESOLVED')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS chat_messages (
  id serial PRIMARY KEY,
  session_id text NOT NULL,
  role text NOT NULL CHECK (role IN ('user','assistant','owner')),
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS chat_session ON chat_messages(session_id, id);
`;
