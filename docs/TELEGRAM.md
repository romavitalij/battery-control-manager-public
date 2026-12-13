# Сповіщення в Telegram (необов'язково)

Застосунок працює без цього розділу. Сповіщення надсилає сама база даних Supabase: за розкладом
(`pg_cron`) вона вибирає з `v_car_status` авто з простроченими регламентами та відправляє
повідомлення через Telegram Bot API (`pg_net`). Код у `supabase/migrations/0004_setup_telegram_alerts.sql`.

Що надсилається:
- авто, у яких настав або прострочений цикл ATEQ (6-годинна зарядка);
- авто в салоні, яким потрібна щотижнева зарядка шоуруму (залежно від політики в налаштуваннях)
  та специфічні регламенти мікро- і м'яких гібридів;
- окреме щоденне нагадування про заміну 12В АКБ для авто старше 12 місяців.

## 1. Створіть бота й дізнайтеся ID чату

1. У Telegram відкрийте @BotFather, команда `/newbot`, збережіть **токен** (`123456:ABC...`).
   Токен це пароль до бота: не публікуйте його, не комітьте, не вставляйте в чати.
2. Створіть групу для сповіщень (або використайте особистий чат) і додайте туди бота.
3. Напишіть у групу будь-яке повідомлення, потім відкрийте в браузері
   `https://api.telegram.org/bot<ТОКЕН>/getUpdates` і знайдіть `"chat":{"id":-100...}`.
   Це **ID чату** (для груп число від'ємне).

## 2. Збережіть секрети в Supabase Vault

У Supabase, SQL Editor (підставте свої значення, цей запит у git не зберігайте):

```sql
select vault.create_secret('ТОКЕН_БОТА', 'telegram_bot_token');
select vault.create_secret('ID_ЧАТУ',     'telegram_chat_id');
```

## 3. Виконайте міграцію

Виконайте `0006_setup_telegram_alerts.sql` у SQL Editor. Вона вмикає розширення `pg_net` і `pg_cron`,
створює функції й додає дві заплановані задачі.

## 4. Перевірте вручну

```sql
-- Надішле одне повідомлення, якщо є авто, що потребують обслуговування
select public.check_and_notify_standard_procedures(
  public.telegram_secret('telegram_bot_token'),
  public.telegram_secret('telegram_chat_id'));

-- Відповіді Telegram (очікується status_code = 200)
select status_code, left(content, 200) as content, created
from net._http_response order by created desc limit 5;

-- Історія запусків за розкладом
select jobid, status, return_message, start_time
from cron.job_run_details order by start_time desc limit 10;
```

Якщо повідомлень немає: можливо, жодне авто зараз не потребує обслуговування (тоді функція
нічого не надсилає). Для перевірки можна тимчасово створити тестове авто з давньою датою виробництва.

## Розклад і часовий пояс

`pg_cron` працює в UTC. Розклад у міграції розрахований на київський літній час (UTC+3), тож
узимку повідомлення приходитимуть на годину раніше. Змінити розклад:

```sql
select cron.alter_job((select jobid from cron.job where jobname = 'battery-alert-standard'),
                      schedule := '15 7,9,11,13,15 * * 1-6');
```

## Відомі обмеження

- Telegram приймає повідомлення до 4096 символів. Якщо одночасно прострочено дуже багато авто,
  запит може повернути помилку 400 (видно в `net._http_response`), і сповіщення не прийде.
- Логіка прив'язана до назви локації `Салон` (шоурум). Якщо у вас інша назва, змініть її у функції.
- Щоб замінити токен, створіть новий секрет: `select vault.update_secret(id, 'НОВИЙ_ТОКЕН')`
  (id секрету дивіться в `select id, name from vault.secrets`) і перевипустіть старий у BotFather (`/revoke`).
- Вимкнути сповіщення: `select cron.unschedule('battery-alert-standard');` і
  `select cron.unschedule('battery-alert-replacement');`
