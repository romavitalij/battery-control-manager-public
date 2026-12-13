-- 1. Заповнюємо довідник моделей автомобілів
INSERT INTO car_models (name) VALUES 
('Taliant'),
('Kardian'),
('Duster'),
('Express'),
('Express VAN'),
('Trafic'),
('Trafic VAN'),
('Master'),
('Master Chassis'),
('Symbioz'),
('Boreal')
ON CONFLICT (name) DO NOTHING;

-- 2. Заповнюємо довідник локацій зберігання
INSERT INTO locations (name) VALUES 
('Салон'), 
('Склад'), 
('Автологістика') 
ON CONFLICT (name) DO NOTHING;

-- 3. Заповнюємо правила сумісності: дозволені типи двигунів для кожної моделі
INSERT INTO allowed_powertrains (model_id, powertrain_type) VALUES
((SELECT id FROM car_models WHERE name = 'Taliant'), 'ICE'),
((SELECT id FROM car_models WHERE name = 'Kardian'), 'ICE'),
((SELECT id FROM car_models WHERE name = 'Duster'), 'ICE'),
((SELECT id FROM car_models WHERE name = 'Duster'), 'MILD_HYBRID'),
((SELECT id FROM car_models WHERE name = 'Express'), 'ICE'),
((SELECT id FROM car_models WHERE name = 'Express VAN'), 'ICE'),
((SELECT id FROM car_models WHERE name = 'Trafic'), 'ICE'),
((SELECT id FROM car_models WHERE name = 'Trafic VAN'), 'ICE'),
((SELECT id FROM car_models WHERE name = 'Master'), 'ICE'),
((SELECT id FROM car_models WHERE name = 'Master Chassis'), 'ICE'),
((SELECT id FROM car_models WHERE name = 'Symbioz'), 'ICE'),
((SELECT id FROM car_models WHERE name = 'Symbioz'), 'MICRO_HYBRID'),
((SELECT id FROM car_models WHERE name = 'Symbioz'), 'FULL_HYBRID'),
((SELECT id FROM car_models WHERE name = 'Boreal'), 'ICE')
ON CONFLICT DO NOTHING;

-- 4. Виконавців (співробітників) не додаємо: кожен дилер заводить своїх у застосунку
--    (Налаштування, Співробітники).

-- 5. Встановлюємо дефолтну глобальну політику зарядки шоуруму
INSERT INTO system_settings (key, value) VALUES 
('showroom_charge_policy', 'weekly')
ON CONFLICT (key) DO NOTHING;