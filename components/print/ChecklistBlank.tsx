import type { PrintJob } from "@/lib/types";
import {
  formatDate,
  RENAULT_STYLES,
  translateProcedureType,
} from "@/lib/helpers";
import BrandImage from "@/components/print/BrandImage";
import { BRAND } from "@/lib/brand";

// БЛАНК 2: Чек-лист Renault
export default function ChecklistBlank({ printJob }: { printJob: PrintJob }) {
  return (
    <div style={{ fontFamily: RENAULT_STYLES.fontFamily }}>
      {/* Шапка */}
      <div
        className="flex justify-between items-start pb-4 mb-4"
        style={{
          borderBottom: RENAULT_STYLES.border,
          backgroundColor: RENAULT_STYLES.bgDark,
          padding: "8px 12px",
          borderRadius: 4,
        }}
      >
        <div>
          <div className="flex items-center gap-2">
            <div>
              <h1 className="text-xl font-bold uppercase">
                ОПЕРАЦІЇ З ДОВГОТРИВАЛОГО
              </h1>
              <h1 className="text-xl font-bold uppercase">
                ЗБЕРІГАННЯ ТА ОБСЛУГОВУВАННЯ
              </h1>
            </div>
          </div>
          <p
            className="text-xl font-bold"
            style={{ color: RENAULT_STYLES.textMuted }}
          >
            Чек-лист дилера
          </p>
        </div>
        <div className="space-y-1">
          <div
            className="px-3 py-1.5 rounded"
            style={{
              border: RENAULT_STYLES.border,
              backgroundColor: RENAULT_STYLES.bgLight,
            }}
          >
            <span className="text-[10px] uppercase font-bold block">
              VIN номер:
            </span>
            <span className="font-mono text-sm font-bold">
              {printJob.car.vin}
            </span>
          </div>
          <div
            className="px-3 py-1.5 rounded"
            style={{
              border: RENAULT_STYLES.border,
              backgroundColor: RENAULT_STYLES.bgLight,
            }}
          >
            <span className="text-[10px] uppercase font-bold block">
              Дата виробництва (MADC):
            </span>
            <span className="font-mono text-sm font-bold">
              {formatDate(printJob.car.production_date)}
            </span>
          </div>
        </div>
      </div>

      {/* Інфоблок */}
      <div
        className="mb-3 text-xs p-1 rounded"
        style={{
          backgroundColor: RENAULT_STYLES.bgDark,
          border: RENAULT_STYLES.border,
        }}
      >
        <strong>Модель:</strong> {printJob.car.model_name} |{" "}
        <strong>Тип силової установки:</strong> {printJob.car.powertrain_type} |{" "}
        <strong>Прийнято на склад:</strong>{" "}
        {formatDate(printJob.car.reception_date)}
      </div>

      {/* Таблиця операцій */}
      <table style={{ borderCollapse: "collapse", width: "100%" }}>
        <tbody>
          <tr style={{ height: "1.3333334px" }}>
            <td
              style={{
                verticalAlign: "middle",
                backgroundColor: "#EFE7D9",
                border: "1pt solid #cccccc",
                padding: "4pt",
                width: "45%",
              }}
              colSpan={13}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  width: "100%",
                }}
              >
                <BrandImage
                  src={BRAND.icons.checklist}
                  width="18"
                  height="20"
                  alt="icon"
                  style={{ display: "block" }}
                />
                <span
                  style={{
                    fontFamily: "NouvelR",
                    fontSize: "11pt",
                    fontWeight: "bold",
                  }}
                >
                  Операції з обслуговування (кожні 90 днів)
                </span>
              </div>
            </td>
            <td
              style={{
                verticalAlign: "middle",
                backgroundColor: "#EFE7D9",
                border: "1pt solid #CCCCCC",
                padding: "2pt",
                textAlign: "center",
              }}
              colSpan={4}
              rowSpan={4}
            >
              <div style={{ fontFamily: "NouvelR", fontSize: "8pt", fontWeight: "bold" }}>
                Під час передпродажної підготовки до видачі
              </div>
              </td>
          </tr>

          <tr style={{ height: "1.3333334px" }}>
            <td
              style={{
                border: "1pt solid #CCCCCC",
                padding: "2pt",
                width: "30%",
              }}
            ></td>
            <td
              style={{
                border: "1pt solid #CCCCCC",
                padding: "2pt",
                width: "30%",
              }}
              colSpan={5}
            ></td>
            <td
              style={{
                verticalAlign: "middle",
                border: "1pt solid #CCCCCC",
                padding: "2pt",
                textAlign: "center",
              }}
            >
              <span style={{ fontFamily: "NouvelR", fontSize: "8pt" }}>
                3<br />
                місяці
              </span>
            </td>
            <td
              style={{
                verticalAlign: "middle",
                border: "1pt solid #CCCCCC",
                padding: "2pt",
                textAlign: "center",
              }}
            >
              <span style={{ fontFamily: "NouvelR", fontSize: "8pt" }}>
                6<br />
                місяців
              </span>
            </td>
            <td
              style={{
                verticalAlign: "middle",
                border: "1pt solid #CCCCCC",
                padding: "2pt",
                textAlign: "center",
              }}
              colSpan={4}
            >
              <span style={{ fontFamily: "NouvelR", fontSize: "8pt" }}>
                9<br />
                місяців
              </span>
            </td>
            <td
              style={{
                verticalAlign: "middle",
                border: "1pt solid #CCCCCC",
                padding: "2pt",
                textAlign: "center",
              }}
            >
              <span style={{ fontFamily: "NouvelR", fontSize: "8pt" }}>
                12
                <br />
                місяців
              </span>
            </td>
          </tr>

          {/* Рядок 1: Тиск у шинах */}

          <tr>
            <td
              style={{
                textAlign: "left",
                backgroundColor: "#F9F9F9",
                border: "1pt solid #CCCCCC",
                padding: "2pt"
              }}
            >
              <div className="flex items-start gap-2">
                <BrandImage src={BRAND.icons.tire} width="22" height="22" alt="tire" />
                <div>
                  <strong style={{ fontFamily: "NouvelR", fontSize: "8pt" }}>
                    Тиск у шинах
                  </strong>
                </div>
              </div>
            </td>
            <td
              style={{ border: "1pt solid #CCCCCC", padding: "3pt" }}
              colSpan={5}
            >
              <div style={{ fontFamily: "NouvelR", fontSize: "8pt" }}>
                Відрегулювати тиск у шинах до 3 бар / 5 бар (для Trafic та Master)
              </div>
            </td>
            <td
              style={{
                textAlign: "center",
                border: "1pt solid #CCCCCC",
              }}
            ></td>
            <td
              style={{
                textAlign: "center",
                border: "1pt solid #CCCCCC",
                fontWeight: "bold",
              }}
            >
              {printJob.logs.length >= 2 ? "☑" : "□"}
            </td>
            <td
              style={{
                textAlign: "center",
                border: "1pt solid #CCCCCC",
              }}
              colSpan={4}
            ></td>
            <td
              style={{
                textAlign: "center",
                border: "1pt solid #CCCCCC",
                fontWeight: "bold",
              }}
            >
              {printJob.logs.length >= 4 ? "☑" : "□"}
            </td>
          </tr>

          {/* Рядок 2: Батарея 12В */}
          <tr>
            <td
              style={{
                textAlign: "left",
                backgroundColor: "#F9F9F9",
                border: "1pt solid #CCCCCC",
                padding: "2pt"
              }}
            >
              <div className="flex items-start gap-2">
                <BrandImage src={BRAND.icons.battery} width="22" height="22" alt="battery" />
                <div>
                  <strong
                    style={{
                      fontFamily: "NouvelR",
                      fontSize: "8pt",
                      alignItems: "left",
                      borderBottom: "none",
                    }}
                  >
                    Батарея 12В
                  </strong>
                  <span
                    style={{
                      fontFamily: "NouvelR",
                      fontSize: "8pt",
                      alignItems: "left",
                    }}
                  >
                    {" "}
                    ДВЗ (ICE), гібрідні (HEV){" "}
                  </span>{" "}
                  <br />
                </div>
              </div>
            </td>
            <td
              style={{ border: "1pt solid #CCCCCC", padding: "3pt" }}
              colSpan={5}
            >
              <span
                style={{
                  fontFamily: "NouvelR",
                  fontSize: "8pt",
                  lineHeight: "1",
                }}
              >
                Зарядіть батарею 12 В протягом 6 годин
              </span>
            </td>
            <td
              style={{
                textAlign: "center",
                border: "1pt solid #CCCCCC",
                fontWeight: "bold",
              }}
            >
              {printJob.logs.some((l) => l.procedure_type === "COMMON_3M_ATEQ")
                ? "☑"
                : "□"}
            </td>
            <td
              style={{
                textAlign: "center",
                border: "1pt solid #CCCCCC",
                fontWeight: "bold",
              }}
            >
              {printJob.logs.filter(
                (l) => l.procedure_type === "COMMON_3M_ATEQ",
              ).length >= 2
                ? "☑"
                : "□"}
            </td>
            <td
              style={{
                textAlign: "center",
                border: "1pt solid #CCCCCC",
                fontWeight: "bold",
              }}
              colSpan={4}
            >
              {printJob.logs.filter(
                (l) => l.procedure_type === "COMMON_3M_ATEQ",
              ).length >= 3
                ? "☑"
                : "□"}
            </td>
            <td
              style={{
                textAlign: "center",
                border: "1pt solid #CCCCCC",
                fontWeight: "bold",
              }}
            >
              {printJob.logs.filter(
                (l) => l.procedure_type === "COMMON_3M_ATEQ",
              ).length >= 4
                ? "☑"
                : "□"}
            </td>
          </tr>

          {/* Рядок 3: Заміна батареї 12В */}
          <tr>
            <td
              style={{
                textAlign: "left",
                backgroundColor: "#F9F9F9",
                borderTop: "none",
                border: "1pt solid #CCCCCC",
                padding: "2pt"
              }}
            >
              <div style={{ fontFamily: "NouvelR", fontSize: "8pt" }}>
                <strong style={{ fontWeight: "bold" }}>Важливо:</strong>
                <br />
                - Не заряджайте батарею 12В під час зарядження високовольтної батареї
              </div>
            </td>
            <td
              style={{ border: "1pt solid #CCCCCC", padding: "3pt" }}
              colSpan={5}
            >
              <span style={{ fontFamily: "NouvelR", fontSize: "8pt" }}>
                Заміна батареї 12В:
              </span>
            </td>
            <td style={{ border: "1pt solid #CCCCCC" }} colSpan={7}></td>
            <td
              style={{
                textAlign: "left",
                border: "1pt solid #CCCCCC",
                fontWeight: "bold",
                backgroundColor: "#EFE7D9",
              }}
              colSpan={4}
            >
              <div style={{ fontFamily: "NouvelR", fontSize: "8pt", fontWeight: "bold" }}>
                Заміна, якщо автомобіль старше 1 року
              </div>
            </td>
          </tr>

          {/* Рядок 4: Високовольтна батарея */}
          <tr>
            <td
              style={{
                textAlign: "left",
                backgroundColor: "#F9F9F9",
                border: "1pt solid #CCCCCC",
                padding: "2pt"
              }}
            >
              <span style={{ fontFamily: "NouvelR", fontSize: "8pt" }}>
                <strong style={{ fontFamily: "NouvelR", fontSize: "8pt" }}>
                  Високовольтна батарея:{" "}
                </strong>
                гібрідні (HEV)
              </span>
            </td>
            <td
              style={{
                border: "1pt solid #CCCCCC",
                padding: "1pt 3pt",
                lineHeight: "1",
              }}
              colSpan={5}
            >
              <span
                style={{
                  fontFamily: "NouvelR",
                  fontSize: "8pt",
                  lineHeight: "1",
                }}
              >
                Перевірте рівень заряду: якщо світиться індикатор «низький заряд
                батареї», зарядіть в залежності від моделі до рівня, який
                вказаний в посібнику LTSM
              </span>
            </td>
            <td
              style={{
                textAlign: "center",
                border: "1pt solid #CCCCCC",
                fontWeight: "bold",
              }}
            >
              {printJob.car.powertrain_type === "FULL_HYBRID" &&
              printJob.logs.some((l) => l.procedure_type === "FULL_3M_TRACTION")
                ? "☑"
                : "□"}
            </td>
            <td
              style={{
                textAlign: "center",
                border: "1pt solid #CCCCCC",
                fontWeight: "bold",
              }}
            >
              {printJob.car.powertrain_type === "FULL_HYBRID" &&
              printJob.logs.filter(
                (l) => l.procedure_type === "FULL_3M_TRACTION",
              ).length >= 2
                ? "☑"
                : "□"}
            </td>
            <td
              style={{
                textAlign: "center",
                border: "1pt solid #CCCCCC",
                fontWeight: "bold",
              }}
              colSpan={4}
            >
              {printJob.car.powertrain_type === "FULL_HYBRID" &&
              printJob.logs.filter(
                (l) => l.procedure_type === "FULL_3M_TRACTION",
              ).length >= 3
                ? "☑"
                : "□"}
            </td>
            <td
              style={{
                textAlign: "center",
                border: "1pt solid #CCCCCC",
                fontWeight: "bold",
              }}
            >
              {printJob.car.powertrain_type === "FULL_HYBRID" &&
              printJob.logs.filter(
                (l) => l.procedure_type === "FULL_3M_TRACTION",
              ).length >= 4
                ? "☑"
                : "□"}
            </td>
            <td
              style={{
                textAlign: "center",
                border: "1pt solid #CCCCCC",
                fontWeight: "bold",
              }}
              colSpan={4}
            ></td>
          </tr>

          {/* Рядок 5: Обдув та кондиціонер */}
          <tr>
            <td
              style={{
                textAlign: "left",
                backgroundColor: "#F9F9F9",
                border: "1pt solid #CCCCCC",
                padding: "2pt"
              }}
            >
              <div className="flex items-start gap-2">
                <BrandImage src={BRAND.icons.fan} width="22" height="22" alt="tire" />
                <div>
                  <strong style={{ fontFamily: "NouvelR", fontSize: "8pt" }}>
                    Обдув та кондиціонер
                  </strong>
                </div>
              </div>
            </td>
            <td
              style={{ border: "1pt solid #CCCCCC", padding: "3pt" }}
              colSpan={5}
            >
              <div style={{ fontFamily: "NouvelR", fontSize: "8pt", lineHeight: "1"}}>
                  <ol
                    style={{
                      margin: 0,
                      paddingLeft: "10px",
                      listStyleType: "decimal",
                    }}
                  >
                    <li>Запустіть двигун</li>
                    <li>
                      Переконайтеся, що всі вентиляційні заслінки відкриті
                    </li>
                    <li>
                      Тільки авто з ДВЗ:
                      <br />
                      переконайтеся, що швидкість двигуна стабілізована = між
                      800 та 1100 об/хв
                    </li>
                    <li>
                      Увімкніть вентиляцію:
                      <ul
                        style={{
                          margin: "2px 0",
                          paddingLeft: "15px",
                          listStyleType: "disc",
                        }}
                      >
                        <li>На повній швидкості вентилятора</li>
                        <li>
                          Зі швидкістю вентиляції на рівні 2 з 4 (середній)
                        </li>
                        <li>За найнижчої температури</li>
                        <li>Без режиму рециркуляції</li>
                        <li>
                          З увімкненим кондиціонером (для авто з кондиціонером)
                        </li>
                        <li>Мінімум на 2 хвилини</li>
                      </ul>
                    </li>
                    <li>Вимкніть кондиціонер</li>
                    <li>Вимкніть вентиляцію</li>
                    <li>Зупиніть двигун</li>
                  </ol>
                  <div style={{ marginTop: "3px" }}>
                    Вентиляційні заслінки на приладовій панелі повинні бути
                    залишені відкритими
                  </div>
              </div>
            </td>
            <td
              style={{
                textAlign: "center",
                border: "1pt solid #CCCCCC",
                fontWeight: "bold",
              }}
            >
              {printJob.logs.length >= 1 ? "☑" : "□"}
            </td>
            <td
              style={{
                textAlign: "center",
                border: "1pt solid #CCCCCC",
                fontWeight: "bold",
              }}
            >
              {printJob.logs.length >= 2 ? "☑" : "□"}
            </td>
            <td
              style={{
                textAlign: "center",
                border: "1pt solid #CCCCCC",
                fontWeight: "bold",
              }}
              colSpan={4}
            >
              {printJob.logs.length >= 3 ? "☑" : "□"}
            </td>
            <td
              style={{
                textAlign: "center",
                border: "1pt solid #CCCCCC",
                fontWeight: "bold",
              }}
            >
              {printJob.logs.length >= 4 ? "☑" : "□"}
            </td>
            <td
              style={{
                textAlign: "center",
                border: "1pt solid #CCCCCC",
                fontWeight: "bold",
              }}
              colSpan={4}
            ></td>
          </tr>
        </tbody>
      </table>

      {/* Блок доказу зарядження */}
      <div
        className="mt-4 text-xs p-2 rounded flex flex-row items-center gap-4"
        style={{ border: RENAULT_STYLES.border }}
      >
        {/* Ліва колонка: Текст ATEQ і малюнок (одне під іншим) */}
        <div className="flex flex-col items-center flex-shrink-0 text-center">
          <strong className="font-bold text-xs mb-1">
            ATEQ BC 512 Синій/Сірий
          </strong>
          <BrandImage src={BRAND.icons.ateqProof} alt="" width={72} height={20} />
        </div>

        {/* Права колонка: Червоний текст (розташовується праворуч) */}
        <div style={{ color: "#CC0000", fontSize: "7pt", lineHeight: "1" }}>
          <span>
            Як доказ зарядження (під час кожної перевірки, а також під час
            передпродажної підготовки):
          </span>{" "}
          <br />
          <span>
            Синій пристрій: роздрукуйте квиток і прикріпити його до аркуша
            якості доставки нового автомобіля.
          </span>{" "}
          <br />
          <span>
            Сірий пристрій: впишіть «унікальний код» (13 символів) у відведеному
            місці на аркуші якості доставки нового автомобіля.
          </span>
        </div>
      </div>

      {/* Захисні матеріали — окрема таблиця з двома пунктами */}
      <table
        className="mt-3"
        style={{ borderCollapse: "collapse", width: "100%" }}
      >
        <thead>
          <tr style={{ backgroundColor: RENAULT_STYLES.bgDark }}>
            <th
              colSpan={5}
              style={{
                border: RENAULT_STYLES.border,
                padding: "4px",
                textAlign: "left",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  width: "100%",
                }}
              >
                <BrandImage src={BRAND.icons.protective} alt="" width={26} height={16} />
                Захисні матеріали
              </div>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td
              style={{
                border: "1pt solid #CCCCCC",
                padding: "2pt",
                width: "74%",
              }}
              colSpan={3}
            ></td>
            <td
              style={{
                border: "1pt solid #CCCCCC",
                padding: "2pt",
                width: "12%",
              }}
              colSpan={1}
            ></td>
            <td
              style={{
                verticalAlign: "middle",
                border: "1pt solid #CCCCCC",
                padding: "2pt",
                width: "13%",
                textAlign: "center",
              }}
            >
              <span style={{ fontSize: "8pt" }}>12 місяців</span>
            </td>
          </tr>
          {/* Рядок 1: Плівка кузова + об'єднані стовбчики 2, 3, 4, 5 */}
          <tr>
            <td
              style={{
                border: RENAULT_STYLES.border,
                padding: "4px",
                width: "30%",
              }}
            >
              <div style={{ fontFamily: "NouvelR", fontSize: "8pt" }}>
                Захисна плівка всього кузова
              </div>
            </td>
            <td
              style={{
                border: RENAULT_STYLES.border,
                padding: "4px",
                textAlign: "center",
                width: "30%",
              }}
              rowSpan={2}
            >
              <div style={{ fontFamily: "NouvelR", fontSize: "8pt" }}>
                Зняти
              </div>
            </td>
            <td
              style={{ border: RENAULT_STYLES.border, padding: "4px" }}
              rowSpan={2}
            >
              {/* Стовбчик 3 (порожній або з даними за потреби) */}
            </td>
            <td
              style={{
                border: RENAULT_STYLES.border,
                padding: "4px",
                textAlign: "center",
                width: "15%",
              }}
              rowSpan={2}
            >
              □
            </td>
            <td
              style={{
                border: RENAULT_STYLES.border,
                padding: "4px",
                textAlign: "center",
                width: "15%",
              }}
              rowSpan={2}
            >
              □
            </td>
          </tr>

          {/* Рядок 2: Тільки назва другого елемента (1-й стовбчик). Решта стовбчиків об'єднані через rowSpan вище */}
          <tr>
            <td style={{ border: RENAULT_STYLES.border, padding: "4px" }}>
              <div style={{ fontFamily: "NouvelR", fontSize: "8pt" }}>
                Полімерне покриття
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      {/* Виконавці */}

      <table
        className="mt-3"
        style={{ borderCollapse: "collapse", width: "100%" }}
      >
        <thead>
          <tr style={{ backgroundColor: RENAULT_STYLES.bgDark }}>
            <th
              colSpan={6}
              style={{
                border: RENAULT_STYLES.border,
                padding: "4px",
                textAlign: "left",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  width: "100%",
                }}
              >
                <BrandImage src={BRAND.icons.executor} alt="" width={26} height={16} />
                Виконавець
              </div>
            </th>
          </tr>
        </thead>

        <tbody>
          <tr
            style={{
              backgroundColor: "#fbfbfb",
              fontWeight: "bold",
              textAlign: "center",
              fontSize: "8pt",
            }}
          >
            <td style={{ border: "1pt solid #CCCCCC", padding: "3pt" }}>
              Тип обслуговування
            </td>
            <td style={{ border: "1pt solid #CCCCCC", padding: "3pt" }}>
              Дата виконання
            </td>
            <td style={{ border: "1pt solid #CCCCCC", padding: "3pt" }}>
              Локація
            </td>
            <td style={{ border: "1pt solid #CCCCCC", padding: "3pt" }}>
              Унікальний код ATEQ (13 знаків)
            </td>
            <td style={{ border: "1pt solid #CCCCCC", padding: "3pt" }}>
              Виконано (ПІБ)
            </td>
            <td style={{ border: "1pt solid #CCCCCC", padding: "3pt" }}>
              Підпис
            </td>
          </tr>
          {(() => {
            // 1. Беремо тільки зарядки ATEQ
            const executorLogs = printJob.logs.filter(
              (l) => 
                l.procedure_type === "COMMON_3M_ATEQ" ||
                l.procedure_type === "ICE_BATTERY_REPLACE"
            );

            // 2. Якщо автомобіль проданий — формуємо віртуальний лог продажу
            const saleLog = printJob.car.is_sold ? {
              id: 'sale-row',
              procedure_type: 'SALE_PROCEDURE', // унікальний тип
              performed_at: printJob.car.sale_date || new Date().toISOString(),
              location_name: printJob.car.storage_location_name || 'Склад',
              performed_by: (() => {
                const lastLog = executorLogs.length > 0 ? executorLogs[executorLogs.length - 1] : null;
                if (lastLog && lastLog.performed_by && lastLog.performed_by.trim() !== 'Автологістика') {
                  return lastLog.performed_by;
                }
                return '';
              })(), // унікальний виконавець
              ateq_code: '—',
              isSale: true
            } : null;

            // 3. Об'єднуємо зарядки і рядок продажу (якщо авто продане)
            const allPrintRows = saleLog ? [...executorLogs, saleLog] : executorLogs;

            return Array.from({
              length: Math.max(4, allPrintRows.length),
            }).map((_, index) => {
              const log: any = allPrintRows[index];
              
              // Визначаємо текст для типу обслуговування
              let procedureText = '';
              if (log) {
                if (log.isSale) {
                  procedureText = 'Зарядка і перевірка АКБ';
                } else {
                  procedureText = translateProcedureType(log.procedure_type);
                }
              }

              // Розрахунок значення для коду ATEQ
              const displayCode = log 
                ? (log.isSale
                  ? 'Продаж авто' 
                  : log.procedure_type === 'ICE_BATTERY_REPLACE'
                    ? '—'
                    : (log.performed_by?.trim() === 'Автологістика' ? '—' : (log.ateq_code && log.ateq_code !== '-' ? log.ateq_code : 'Фото')))  
                : '';
              
              const displaySignature =
                log && (log.performed_by?.trim() === 'Автологістика' ) ? "—" : "";

              return (
                <tr
                  key={index}
                  style={{
                    height: "16px",
                    fontFamily: "NouvelR",
                    fontSize: "8pt",
                    lineHeight: "1",
                  }}
                >
                  <td
                    style={{
                      border: "1pt solid #CCCCCC",
                      padding: "3pt",
                      fontFamily: "NouvelR",
                      fontSize: "8pt",
                      lineHeight: "1",
                    }}
                  >
                    {procedureText}
                  </td>
                  <td
                    style={{
                      border: "1pt solid #CCCCCC",
                      padding: "3pt",
                      textAlign: "center",
                      fontFamily: "NouvelR, monospace",
                      fontSize: "8pt",
                      lineHeight: "1",
                    }}
                  >
                    {log ? formatDate(log.performed_at) : ""}
                  </td>
                  <td
                    style={{
                      border: "1pt solid #CCCCCC",
                      padding: "3pt",
                      textAlign: "center",
                      fontFamily: "NouvelR",
                      fontSize: "8pt",
                      lineHeight: "1",
                    }}
                  >
                    {log ? log.location_name : ""}
                  </td>

                  {/* Колонка коду ATEQ: шрифт NouvelR, 8pt */}
                  <td
                    style={{
                      border: "1pt solid #CCCCCC",
                      padding: "3pt",
                      textAlign: "center",
                      fontFamily: "NouvelR, monospace",
                      fontSize: "8pt",
                      lineHeight: "1",
                    }}
                  >
                    {displayCode}
                  </td>
                  <td
                    style={{
                      border: "1pt solid #CCCCCC",
                      padding: "3pt",
                      textAlign: "center",
                      fontFamily: "NouvelR",
                      fontSize: "8pt",
                      lineHeight: "1",
                    }}
                  >
                    {log ? log.performed_by : ""}
                  </td>
                  <td
                    style={{
                      border: "1pt solid #CCCCCC",
                      padding: "3pt",
                      textAlign: "center",
                      fontFamily: "NouvelR",
                      fontSize: "8pt",
                      lineHeight: "1",
                    }}
                  >
                    {displaySignature}
                  </td>
                </tr>
              );
            });
          })()}
        </tbody>
      </table>
    </div>
  );
}