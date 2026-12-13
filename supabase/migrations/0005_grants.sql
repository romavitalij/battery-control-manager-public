-- 0006_grants.sql
-- Явні права для Data API (Supabase припиняє автоматичні гранти з 30.10.2026)
-- та звуження прав до того, що реально потрібно застосунку.
-- Операція ідемпотентна: можна виконувати повторно.

-- 1. Знімаємо всі поточні права з клієнтських ролей
revoke all on
  public.cars,
  public.maintenance_logs,
  public.executors,
  public.system_settings,
  public.car_models,
  public.locations,
  public.allowed_powertrains,
  public.v_car_status
from anon, authenticated, service_role;

-- 2. authenticated (співробітники, що увійшли в систему)
--    Рядки далі обмежують RLS-політики, GRANT лише відкриває доступ до таблиці.
grant select, insert, update, delete on public.cars             to authenticated;
grant select, insert, update, delete on public.maintenance_logs to authenticated;
grant select, insert, delete         on public.executors        to authenticated;
grant select, insert, update         on public.system_settings  to authenticated;

-- довідники та представлення: тільки читання
grant select on public.car_models          to authenticated;
grant select on public.locations           to authenticated;
grant select on public.allowed_powertrains to authenticated;
grant select on public.v_car_status        to authenticated;

-- 3. service_role (тільки серверні скрипти / Edge Functions, застосунок його не використовує)
grant select, insert, update, delete on
  public.cars,
  public.maintenance_logs,
  public.executors,
  public.system_settings,
  public.car_models,
  public.locations,
  public.allowed_powertrains
to service_role;
grant select on public.v_car_status to service_role;

-- 4. anon: навмисно нічого. Застосунок вимагає вхід (components/Auth.tsx),
--    усі запити виконуються від імені authenticated.

-- 5. Представлення виконується з правами того, хто його викликає, тож поважає RLS таблиць.
--    Потрібен PostgreSQL 15+ (у Supabase це так).
alter view public.v_car_status set (security_invoker = true);   -- потрібен PostgreSQL 15+