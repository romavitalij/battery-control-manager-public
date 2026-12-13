import type { PrintJob } from "@/lib/types";
import { translateProcedureType } from "@/lib/helpers";

// БЛАНК 3: Заявка на технічне обслуговування
export default function ServiceRequestBlank({
  printJob,
}: {
  printJob: PrintJob;
}) {
  return (
    <div
      className="font-sans text-sm text-black bg-white max-w-[210mm] mx-auto"
      style={{
        paddingLeft: "2cm",
        paddingRight: "2cm",
        paddingTop: "2cm",
        paddingBottom: "2cm",
      }}
    >
      <div className="text-center font-bold text-lg uppercase mb-8 tracking-wide pb-3">
        {`ЗАЯВКА НА ТЕХНІЧНЕ ОБСЛУГОВУВАННЯ № ${printJob.customData?.requestNumber || "___"}`}
      </div>

      <div className="space-y-3 my-6 text-sm">
        <div className="flex pb-2">
          <span className="w-64 font-semibold">Найменування підприємства:</span>
          <span className="font-bold">
            {printJob.customData?.dealerName || "______________________________"}
          </span>
        </div>
        <div className="flex pb-2">
          <span className="w-64 font-semibold">Вид транспорту:</span>
          <span>
            {printJob.customData?.transportType || "легковий автомобіль"}
          </span>
        </div>
        <div className="flex pb-2">
          <span className="w-64 font-semibold">Марка:</span>
          <span className="font-bold text-base">
            Renault {printJob.car.model_name}
          </span>
        </div>
        <div className="flex pb-2">
          <span className="w-64 font-semibold">VIN:</span>
          <span className="font-mono font-bold text-base">
            {printJob.car.vin}
          </span>
        </div>
        <div className="flex pb-2">
          <span className="w-64 font-semibold">Тип двигуна:</span>
          <span className="font-mono font-semibold">
            {printJob.car.powertrain_type}
          </span>
        </div>
      </div>

      <div className="mt-8">
        <div className="font-bold mb-2">Перелік робіт:</div>
        <div className="p-4 font-medium">
          -{" "}
          {printJob.customData?.workText ||
            translateProcedureType(printJob.car.powertrain_type)}
        </div>
      </div>

      {/* ПІДПИСИ: Посада зліва, ПІБ справа */}
      <div className="mt-20 flex justify-between items-end text-sm">
        {/* Ліва колонка: Посада і підпис під нею */}
        <div className="w-56">
          <div className="mb-1 text-xs">
            Заявка на проведення робіт складена:
          </div>
          <div className="font-semibold mt-4">
            {printJob.customData?.signerPosition || "менеджер відділу продаж"}
          </div>
          <div className="text-[10px] text-gray-500 mt-1">(посада)</div>
        </div>

        {/* Права колонка: ПІБ з підкресленням і підпис під ним */}
        <div className="w-56 text-right">
          <div className="font-semibold mt-4">
            {printJob.customData?.signerName || "____________________"}
          </div>
          <div className="text-[10px] text-gray-500 mt-1">(ПІБ)</div>
        </div>
      </div>
      {/*  ДАТА */}
      <div className="text-left pb-1 mt-4">
        <div className="font-medium">
          Дата: {printJob.customData?.dateStr || "«____» ____________ 2026 р."}
        </div>
      </div>
    </div>
  );
}
