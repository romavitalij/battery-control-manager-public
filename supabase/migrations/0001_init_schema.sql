-- Увімкнення необхідних розширень (за потреби)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Створюємо перелік типів двигунів
CREATE TYPE powertrain_enum AS ENUM ('ICE', 'MICRO_HYBRID', 'MILD_HYBRID', 'FULL_HYBRID');

-- 2. Створюємо Таблицю-довідник моделей автомобілів
CREATE TABLE car_models (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. Створюємо Таблицю-довідник локацій
CREATE TABLE locations (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 4. Створюємо таблицю зв'язку дозволених типів двигунів для моделей
CREATE TABLE allowed_powertrains (
    model_id UUID REFERENCES car_models(id) ON DELETE CASCADE,
    powertrain_type powertrain_enum NOT NULL,
    PRIMARY KEY (model_id, powertrain_type)
);

-- 5. Створюємо основну таблицю автомобілів
CREATE TABLE cars (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    vin VARCHAR(17) UNIQUE NOT NULL,
    model_id UUID NOT NULL,
    powertrain_type powertrain_enum NOT NULL,
    production_date DATE NOT NULL,
    reception_date DATE NOT NULL,
    sale_date DATE,
    storage_location_id UUID REFERENCES locations(id) ON DELETE RESTRICT NOT NULL,
    client VARCHAR(150),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    
    FOREIGN KEY (model_id) REFERENCES car_models(id) ON DELETE RESTRICT,
    FOREIGN KEY (model_id, powertrain_type) REFERENCES allowed_powertrains(model_id, powertrain_type) ON DELETE RESTRICT
);

-- 6. Створюємо таблицю журналу робіт (обслуговування)
CREATE TABLE maintenance_logs (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    car_id UUID REFERENCES cars(id) ON DELETE CASCADE NOT NULL,
    procedure_type VARCHAR(50) NOT NULL,
    performed_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    performed_by VARCHAR(150) NOT NULL,
    location_id UUID REFERENCES locations(id) ON DELETE RESTRICT NOT NULL,
    photo_url TEXT,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 7. Створюємо таблицю-довідник виконавців
CREATE TABLE IF NOT EXISTS executors (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name VARCHAR(150) UNIQUE NOT NULL,
    position VARCHAR(150),
    phone VARCHAR(20),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 8. Створюємо системні налаштування (наприклад, політика зарядки шоуруму)
CREATE TABLE IF NOT EXISTS system_settings (
    key VARCHAR(50) PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 9. Створення бакета у сховищі Supabase Storage для фотозвітів акумуляторів
INSERT INTO storage.buckets (id, name, public)
VALUES ('battery-photos', 'battery-photos', true)
ON CONFLICT (id) DO NOTHING;

-- Політики сховища фото. Бакет публічний, тобто посилання на файл відкривається без входу,
-- проте завантажувати, переглядати список і видаляти файли можуть лише авторизовані
-- співробітники (роль authenticated). Публічні INSERT/DELETE дозволили б будь-кому
-- з публічним ключем anon заливати й видаляти файли.
DROP POLICY IF EXISTS "Allow public uploads" ON storage.objects;
DROP POLICY IF EXISTS "Allow public select" ON storage.objects;
DROP POLICY IF EXISTS "Allow public deletes" ON storage.objects;
DROP POLICY IF EXISTS "battery-photos insert for authenticated" ON storage.objects;
DROP POLICY IF EXISTS "battery-photos select for authenticated" ON storage.objects;
DROP POLICY IF EXISTS "battery-photos delete for authenticated" ON storage.objects;

CREATE POLICY "battery-photos insert for authenticated"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'battery-photos');

CREATE POLICY "battery-photos select for authenticated"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'battery-photos');

CREATE POLICY "battery-photos delete for authenticated"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'battery-photos');
