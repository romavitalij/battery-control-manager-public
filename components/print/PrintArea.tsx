import type { PrintJob } from "@/lib/types";
import ChargeSheetBlank from "./ChargeSheetBlank";
import ChecklistBlank from "./ChecklistBlank";
import ServiceRequestBlank from "./ServiceRequestBlank";

// Прихований (поза екраном) контейнер, який знімає generateAndOpenPdfFromElement("print-area", ...).
// id="print-area" МАЄ залишатися саме таким.
export default function PrintArea({ printJob }: { printJob: PrintJob | null }) {
  if (!printJob) return null;

  return (
    <div
      id="print-area"
      style={{ position: "fixed", top: 0, left: "-9999px", width: "210mm" }}
      className="p-8 bg-white text-black font-sans text-sm"
    >
      {printJob.type === "charge_sheet" && (
        <ChargeSheetBlank printJob={printJob} />
      )}
      {printJob.type === "checklist" && <ChecklistBlank printJob={printJob} />}
      {printJob.type === "service_request" && (
        <ServiceRequestBlank printJob={printJob} />
      )}
    </div>
  );
}
