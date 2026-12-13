import BrandImage from "@/components/print/BrandImage";
import { BRAND } from "@/lib/brand";
import type { PrintJob } from "@/lib/types";
import { formatDate, translateProcedureType } from "@/lib/helpers";

// БЛАНК 1: Картка підзарядок АКБ
export default function ChargeSheetBlank({ printJob }: { printJob: PrintJob }) {
  return (
    <div
      style={{ fontFamily: "NouvelR, Arial, sans-serif" }}
      className="p-4 bg-white text-black max-w-[210mm] mx-auto text-xs"
    >
      <style
        dangerouslySetInnerHTML={{
          __html: `
                @media print {
                  @page { size: A4 portrait; margin: 8mm; }
                  body { background: white; color: black; font-size: 9pt; }
                  .no-print { display: none !important; }
                  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
                  th, td { border: 1px solid black !important; border-color: black !important; padding: 5px 6px; vertical-align: middle; }
                  th { background: #ffc000 !important; text-align: center; font-weight: bold; font-family: 'NouvelR', Arial, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                }
                table { width: 100%; border-collapse: collapse; margin-top: 8px; }
                th, td { border: 1px solid black; padding: 5px 6px; vertical-align: middle; }
                th { background: #ffc000; text-align: center; font-weight: bold; }
              `,
        }}
      />

      {/* ШАПКА: ЗАГОЛОВОК ПО ЦЕНТРУ */}
      <div className="flex justify-center items-center border-b-2 border-black pb-3 mb-3">
        <h1
          className="text-[16px] font-bold uppercase tracking-wide text-center"
          style={{ fontFamily: "NouvelR" }}
        >
          ЖУРНАЛ ПІДЗАРЯДОК АКБ
        </h1>
      </div>

      {/* РЯДОК 2: VIN, MADC ТА ЛОГОТИП СПРАВА */}
      <div className="flex justify-between items-center border-b-2 border-black pb-3 mb-3">
        <div className="space-y-1 w-[60%]">
          <div
            className="border border-black px-2.5 py-1 flex justify-between items-center"
            style={{ backgroundColor: "#ffc000" }}
          >
            <span
              className="text-[12px] uppercase font-bold"
              style={{ fontFamily: "NouvelR" }}
            >
              VIN НОМЕР:
            </span>
            <span
              className="font-mono text-[12px] font-bold"
              style={{ fontFamily: "NouvelR" }}
            >
              {printJob.car.vin}
            </span>
          </div>
          <div
            className="border border-black px-2.5 py-1 flex justify-between items-center"
            style={{ backgroundColor: "#ffc000" }}
          >
            <span
              className="text-[12px] uppercase font-bold"
              style={{ fontFamily: "NouvelR" }}
            >
              ДАТА ВИРОБНИЦТВА (MADC):
            </span>
            <span
              className="font-mono text-[12px] font-bold"
              style={{ fontFamily: "NouvelR" }}
            >
              {formatDate(printJob.car.production_date)}
            </span>
          </div>
        </div>
        <div>
          <BrandImage
            src={BRAND.logo}
            alt="Logo"
            style={{
              width: "120px",
              height: "auto",
              objectFit: "contain",
            }}
          />
        </div>
      </div>

      {/* ІНФОРМАЦІЙНИЙ БЛОК АВТОМОБІЛЯ (ЗМІНЕНО БЕКГРАУНД НА #ffc000) */}
      <div
        className="mb-4 text-xs p-1.5 border border-black font-semibold flex justify-between"
        style={{ fontFamily: "NouvelR", backgroundColor: "#ffc000" }}
      >
        <span>
          Модель авто:{" "}
          <span className="font-normal">{printJob.car.model_name}</span>
        </span>
        <span>
          Двигун:{" "}
          <span className="font-normal">{printJob.car.powertrain_type}</span>
        </span>
        <span>
          Прийнято на склад:{" "}
          <span className="font-normal">
            {formatDate(printJob.car.reception_date)}
          </span>
        </span>
      </div>

      <h2
        className="text-sm font-bold uppercase mb-1"
        style={{ fontFamily: "NouvelR", textAlign: "center" }}
      >
        ВИКОНАНІ ПРОЦЕДУРИ
      </h2>

      {/* ТАБЛИЦЯ ЖУРНАЛУ */}
      <table>
        <thead>
          <tr style={{ backgroundColor: "#ffc000" }}>
            <th
              style={{
                textAlign: "center",
                backgroundColor: "#ffc000",
                fontFamily: "NouvelR",
              }}
            >
              Тип обслуговування
            </th>
            <th
              style={{
                textAlign: "center",
                width: "110px",
                backgroundColor: "#ffc000",
                fontFamily: "NouvelR",
              }}
            >
              Дата виконання
            </th>
            <th
              style={{
                textAlign: "center",
                width: "110px",
                backgroundColor: "#ffc000",
                fontFamily: "NouvelR",
              }}
            >
              Локація
            </th>
            <th
              style={{
                textAlign: "center",
                width: "150px",
                backgroundColor: "#ffc000",
                fontFamily: "NouvelR",
              }}
            >
              Виконано (ПІБ)
            </th>
            <th
              style={{
                textAlign: "center",
                width: "90px",
                backgroundColor: "#ffc000",
                fontFamily: "NouvelR",
              }}
            >
              Підпис
            </th>
          </tr>
        </thead>
        <tbody>
          {Array.from({
            length: Math.max(20, printJob.logs.length),
          }).map((_, index) => {
            const log = printJob.logs[index];
            return (
              <tr key={index} style={{ height: "30px", fontFamily: "NouvelR" }}>
                {/* 1-й стовпчик (Тип) — вирівнювання по лівому краю */}
                <td style={{ textAlign: "left", paddingLeft: "8px" }}>
                  {log ? translateProcedureType(log.procedure_type) : ""}
                </td>

                {/* 2-й, 3-й, 4-й, 5-й стовпчики — чітко по центру */}
                <td
                  style={{
                    textAlign: "center",
                    fontFamily: "NouvelR, monospace",
                  }}
                >
                  {log ? formatDate(log.performed_at) : ""}
                </td>
                <td style={{ textAlign: "center" }}>
                  {log ? log.location_name : ""}
                </td>
                <td style={{ textAlign: "center" }}>
                  {log ? log.performed_by : ""}
                </td>
                <td style={{ textAlign: "center" }}></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
