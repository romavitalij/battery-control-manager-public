-- =========================================================================
-- 0004_rls_security.sql
-- Увімкнення захисту рядків (Row Level Security) та обмеження доступу 
-- виключно для авторизованих співробітників дилерського центру.
-- =========================================================================

-- 1. Увімкнення RLS для всіх таблиць проєкту
ALTER TABLE cars ENABLE ROW LEVEL SECURITY;
ALTER TABLE maintenance_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE executors ENABLE ROW LEVEL SECURITY;
ALTER TABLE car_models ENABLE ROW LEVEL SECURITY;
ALTER TABLE locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE allowed_powertrains ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_settings ENABLE ROW LEVEL SECURITY;

-- 2. Створення політик безпеки: доступ дозволено ТІЛЬКИ залогіненим користувачам (authenticated)

DROP POLICY IF EXISTS "Enable all actions for authenticated users only" ON cars;
CREATE POLICY "Enable all actions for authenticated users only" ON cars
    FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Enable all actions for authenticated users only" ON maintenance_logs;
CREATE POLICY "Enable all actions for authenticated users only" ON maintenance_logs
    FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Enable all actions for authenticated users only" ON executors;
CREATE POLICY "Enable all actions for authenticated users only" ON executors
    FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Enable all actions for authenticated users only" ON car_models;
CREATE POLICY "Enable all actions for authenticated users only" ON car_models
    FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Enable all actions for authenticated users only" ON locations;
CREATE POLICY "Enable all actions for authenticated users only" ON locations
    FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Enable all actions for authenticated users only" ON allowed_powertrains;
CREATE POLICY "Enable all actions for authenticated users only" ON allowed_powertrains
    FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Enable all actions for authenticated users only" ON system_settings;
CREATE POLICY "Enable all actions for authenticated users only" ON system_settings
    FOR ALL TO authenticated USING (true) WITH CHECK (true);