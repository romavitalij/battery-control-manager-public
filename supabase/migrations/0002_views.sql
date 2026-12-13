-- Видаляємо старий варіант, якщо він існував
DROP VIEW IF EXISTS v_car_status;

-- Створення фінального інтелектуального представлення з урахуванням історії робіт і лічильників
CREATE VIEW v_car_status AS
WITH last_logs AS (
    SELECT 
        car_id,
        -- Дата останньої зарядки ATEQ (3-місячна)
        MAX(CASE WHEN procedure_type = 'COMMON_3M_ATEQ' THEN performed_at END) AS last_ateq_date,
        -- Загальна кількість виконаних циклів ATEQ
        COUNT(CASE WHEN procedure_type = 'COMMON_3M_ATEQ' THEN 1 END) AS ateq_count,
        -- Остання дата специфічної роботи за типами двигунів
        MAX(CASE WHEN procedure_type IN ('ICE_WEEKLY', 'MICRO_WEEKLY_CLIP', 'MILD_MONTHLY_COTECH', 'FULL_3M_TRACTION') THEN performed_at END) AS last_specific_date,
        -- Остання дата зарядки в шоурумі
        MAX(CASE WHEN procedure_type = 'SHOWROOM_WEEKLY_CHARGER' THEN performed_at END) AS last_showroom_charger_date
    FROM maintenance_logs
    GROUP BY car_id
)
SELECT 
    c.id,
    c.vin,
    c.model_id,
    m.name AS model_name,
    c.powertrain_type,
    c.production_date,
    c.reception_date,
    c.sale_date,
    c.storage_location_id,
    l.name AS storage_location_name,
    c.client,
    
    -- Вік та термін перебування на складі
    (COALESCE(c.sale_date, CURRENT_DATE) - c.production_date) AS age_in_days,
    (COALESCE(c.sale_date, CURRENT_DATE) - c.reception_date) AS days_on_warehouse,
    (c.sale_date IS NOT NULL) AS is_sold,
    
    -- Параметри ATEQ
    ll.last_ateq_date,
    COALESCE(ll.ateq_count, 0) AS ateq_count,
    (CURRENT_DATE - COALESCE(ll.last_ateq_date::date, c.production_date)) AS days_since_last_ateq,
    
    -- Жорсткий розрахунок планової дати ATEQ від дати виробництва (MADC)
    (c.production_date + ((COALESCE(ll.ateq_count, 0) + 1) * 90)::integer) AS next_ateq_target_date,
    ((c.production_date + ((COALESCE(ll.ateq_count, 0) + 1) * 90)::integer) - CURRENT_DATE) AS ateq_days_left,

    -- Специфічні регламенти та Шоурум
    ll.last_specific_date,
    (CURRENT_DATE - COALESCE(ll.last_specific_date::date, c.production_date)) AS days_since_last_specific,

    ll.last_showroom_charger_date,
    (CURRENT_DATE - COALESCE(ll.last_showroom_charger_date::date, c.production_date)) AS days_since_last_showroom_charger,

    -- Статус необхідності заміни 12В АКБ (для ДВС та Гібридів за віком > 1 року)
    (
        c.powertrain_type != 'FULL_HYBRID' 
        AND (COALESCE(c.sale_date, CURRENT_DATE) - c.production_date) > 365 
        AND NOT EXISTS (
            SELECT 1 FROM maintenance_logs ml 
            WHERE ml.car_id = c.id AND ml.procedure_type = 'ICE_BATTERY_REPLACE'
        )
    ) AS ice_battery_replacement_needed
FROM cars c
JOIN car_models m ON c.model_id = m.id
JOIN locations l ON c.storage_location_id = l.id
LEFT JOIN last_logs ll ON c.id = ll.car_id;