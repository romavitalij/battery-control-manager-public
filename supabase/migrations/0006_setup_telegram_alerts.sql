-- =========================================================================
-- 0006_setup_telegram_alerts.sql  (ОПЦІОНАЛЬНО)
-- Сповіщення в Telegram про авто, яким потрібне обслуговування.
-- Для роботи самого застосунку цей скрипт не потрібен. Виконуйте його лише після
-- налаштування бота за інструкцією docs/TELEGRAM.md.
--
-- Як це працює: pg_cron за розкладом викликає SQL-функції, які вибирають авто з
-- v_car_status і відправляють повідомлення через pg_net (HTTP-запит до Telegram Bot API).
--
-- ПЕРЕД ВИКОНАННЯМ у SQL Editor збережіть токен бота й ID чату в Supabase Vault
-- (значення підставте свої, у репозиторій їх не комітьте):
--   select vault.create_secret('ТОКЕН_БОТА', 'telegram_bot_token');
--   select vault.create_secret('ID_ЧАТУ',     'telegram_chat_id');
-- Тоді токен не потрапляє ні в код міграції, ні в текст запланованих задач.
--
-- Обмеження: Telegram приймає повідомлення до 4096 символів. Якщо одночасно
-- прострочено дуже багато авто, відправлення може завершитися помилкою 400
-- (результат дивіться в net._http_response).
-- =========================================================================

CREATE EXTENSION IF NOT EXISTS pg_net;
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Читання секрету з Vault. Функція не повинна бути доступною через Data API.
CREATE OR REPLACE FUNCTION public.telegram_secret(secret_name TEXT)
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $fn$
    SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = secret_name LIMIT 1;
$fn$;

-- =========================================================================
-- 1. ФУНКЦІЯ 1: Стандартні регламенти (ATEQ, шоурум, мікро-/м'які гібриди)
-- =========================================================================
CREATE OR REPLACE FUNCTION check_and_notify_standard_procedures(bot_token TEXT, chat_id TEXT)
RETURNS VOID AS $$
DECLARE
    policy TEXT;
    overdue_list TEXT := '';
    car_row RECORD;
    car_count INT := 0;
    task_desc TEXT;
    days_overdue INT;
    today_str TEXT := to_char(CURRENT_DATE, 'DD.MM.YYYY');
BEGIN
    SELECT value INTO policy FROM system_settings WHERE key = 'showroom_charge_policy';
    IF policy IS NULL THEN policy := 'weekly'; END IF;

    FOR car_row IN (
        SELECT * FROM v_car_status WHERE is_sold = FALSE 
    ) LOOP
        task_desc := '';
        
        -- Логіка ATEQ
        IF (car_row.powertrain_type = 'FULL_HYBRID' OR car_row.age_in_days <= 360 OR car_row.ateq_count < 4) THEN
            IF car_row.ateq_days_left = 0 THEN
                task_desc := task_desc || E'\n  • ⚠️ <b>Зарядка ATEQ (6г)</b> (Виконати сьогодні ' || today_str || ')';
            ELSIF car_row.ateq_days_left < 0 THEN
                days_overdue := ABS(car_row.ateq_days_left);
                task_desc := task_desc || E'\n  • ⚠️ <b>Зарядка ATEQ (6г)</b> (прострочено на ' || days_overdue || E' дн. від ПЛАНУ)';
            END IF;
        END IF;

        -- Логіка Салону
        IF car_row.storage_location_name = 'Салон' THEN
            IF policy = 'weekly' AND car_row.days_since_last_showroom_charger >= 7 THEN
                days_overdue := car_row.days_since_last_showroom_charger - 7;
                IF days_overdue = 0 THEN
                    task_desc := task_desc || E'\n  • 🔌 <b>Шоурум запуск 12А</b> (Виконати сьогодні ' || today_str || ')';
                ELSE
                    task_desc := task_desc || E'\n  • 🔌 <b>Шоурум запуск 12А</b> (прострочено на ' || days_overdue || E' дн.)';
                END IF;
            END IF;

            IF car_row.powertrain_type = 'MICRO_HYBRID' AND car_row.days_since_last_specific >= 7 THEN
                days_overdue := car_row.days_since_last_specific - 7;
                IF days_overdue = 0 THEN
                    task_desc := task_desc || E'\n  • 💻🛠️ <b>CLIP/ADT замикання + 3г зарядка</b> (Виконати сьогодні ' || today_str || ')';
                ELSE
                    task_desc := task_desc || E'\n  • 💻🛠️ <b>CLIP/ADT замикання + 3г зарядка</b> (прострочено на ' || days_overdue || E' дн.)';
                END IF;
            END IF;

            IF car_row.powertrain_type = 'MILD_HYBRID' AND car_row.days_since_last_specific >= 30 THEN
                days_overdue := car_row.days_since_last_specific - 30;
                IF days_overdue = 0 THEN
                    task_desc := task_desc || E'\n  • 🛻💻🔧 <b>Переміщення + CLIP Cotech + 40хв</b> (Виконати сьогодні ' || today_str || ')';
                ELSE
                    task_desc := task_desc || E'\n  • 🛻💻🔧 <b>Переміщення + CLIP Cotech + 40хв</b> (прострочено на ' || days_overdue || E' дн.)';
                END IF;
            END IF;
        END IF;

        IF task_desc <> '' THEN
            car_count := car_count + 1;
            overdue_list := overdue_list || E'\n🚗 <b>' || car_row.model_name || '</b> (' || car_row.vin || E') - ' || car_row.storage_location_name || task_desc || E'\n';
        END IF;
    END LOOP;

    IF car_count > 0 THEN
        overdue_list := E'🔔 <b>BATTERY CONTROL MANAGER</b>\n⚠️ Автомобілі, що потребують обслуговування:\n' || overdue_list || E'\n👉 Будь ласка, зафіксуйте роботу в додатку!';
        
        PERFORM net.http_post(
            url := 'https://api.telegram.org/bot' || bot_token || '/sendMessage',
            headers := '{"Content-Type": "application/json"}'::jsonb,
            body := json_build_object('chat_id', chat_id, 'text', overdue_list, 'parse_mode', 'HTML')::jsonb
        );
    END IF;
END;
$$ LANGUAGE plpgsql
SET search_path = public;


-- =========================================================================
-- 2. ФУНКЦІЯ 2: Сповіщення тільки про заміну 12В АКБ (Вік > 12 міс.)
-- Запуск: Обі 11:10 щодня
-- =========================================================================
CREATE OR REPLACE FUNCTION check_and_notify_battery_replacement(bot_token TEXT, chat_id TEXT)
RETURNS VOID AS $$
DECLARE
    overdue_list TEXT := '';
    car_row RECORD;
    car_count INT := 0;
BEGIN
    FOR car_row IN (
        SELECT * FROM v_car_status WHERE is_sold = FALSE AND ice_battery_replacement_needed = TRUE
    ) LOOP
        car_count := car_count + 1;
        overdue_list := overdue_list || E'\n🚗 <b>' || car_row.model_name || '</b> (' || car_row.vin || E') - ' || car_row.storage_location_name || E'\n  • 🪫 <b>Потрібна заміна 12В АКБ</b> (Вік авто > 12 міс.)\n';
    END LOOP;

    IF car_count > 0 THEN
        -- Спрощений, чистий та інформативний текст без пафосу
        overdue_list := E'🔔 <b>BATTERY CONTROL MANAGER</b>\nℹ️ Інформація по автомобілях (вік понад 12 міс.):\n' || overdue_list;
        
        PERFORM net.http_post(
            url := 'https://api.telegram.org/bot' || bot_token || '/sendMessage',
            headers := '{"Content-Type": "application/json"}'::jsonb,
            body := json_build_object('chat_id', chat_id, 'text', overdue_list, 'parse_mode', 'HTML')::jsonb
        );
    END IF;
END;
$$ LANGUAGE plpgsql
SET search_path = public;



-- Функції не мають бути доступними через Data API (/rest/v1/rpc/...): їх викликає лише pg_cron.
REVOKE ALL ON FUNCTION public.telegram_secret(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.check_and_notify_standard_procedures(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.check_and_notify_battery_replacement(TEXT, TEXT) FROM PUBLIC, anon, authenticated;

-- =========================================================================
-- 3. ПЛАНУВАЛЬНИК PG_CRON
-- pg_cron працює в UTC. Розклад нижче розрахований на київський літній час (UTC+3);
-- взимку (UTC+2) сповіщення приходитимуть на годину раніше. За потреби змініть години.
-- Формат cron: хв год день_місяця місяць день_тижня (1-6 = понеділок-субота)
-- =========================================================================
-- Прибираємо старі задачі, щоб уникнути дублів при повторному запуску
SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname LIKE 'battery-alert%';

-- ЗАДАЧА 1: стандартні регламенти (за Києвом улітку: 09:15, 11:15, 13:15, 15:15, 17:15)
SELECT cron.schedule(
    'battery-alert-standard',
    '15 6,8,10,12,14 * * 1-6',
    $$ SELECT public.check_and_notify_standard_procedures(
           public.telegram_secret('telegram_bot_token'),
           public.telegram_secret('telegram_chat_id')); $$
);

-- ЗАДАЧА 2: нагадування про заміну 12В АКБ (за Києвом улітку: 11:10)
SELECT cron.schedule(
    'battery-alert-replacement',
    '10 8 * * 1-6',
    $$ SELECT public.check_and_notify_battery_replacement(
           public.telegram_secret('telegram_bot_token'),
           public.telegram_secret('telegram_chat_id')); $$
);

-- Перевірка вручну (після збереження секретів у Vault), надсилає одне повідомлення:
--   select public.check_and_notify_standard_procedures(
--       public.telegram_secret('telegram_bot_token'), public.telegram_secret('telegram_chat_id'));
-- Результат HTTP-запитів:  select status_code, content, created from net._http_response order by created desc limit 5;
-- Історія запусків задач:  select jobid, status, return_message, start_time from cron.job_run_details order by start_time desc limit 10;