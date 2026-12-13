// Спільні типи застосунку (використовуються і сторінкою, і друкованими бланками)

export interface CarStatus {
  id: string;
  vin: string;
  model_id: string;
  model_name: string;
  powertrain_type: string;
  production_date: string;
  reception_date: string;
  sale_date: string | null;
  storage_location_id: string;
  storage_location_name: string;
  client: string | null;
  age_in_days: number;
  days_on_warehouse: number;
  is_sold: boolean;
  last_ateq_date: string | null;
  ateq_count: number; // Кількість виконаних зарядок
  days_since_last_ateq: number;
  last_specific_date: string | null;
  days_since_last_specific: number;
  last_showroom_charger_date: string | null;
  days_since_last_showroom_charger: number;
  ice_battery_replacement_needed: boolean;
}

export interface MaintenanceLog {
  id: string;
  procedure_type: string;
  performed_at: string;
  performed_by: string;
  photo_url: string | null;
  notes: string | null;
  location_id: string;
  location_name?: string;
  ateq_code?: string;
}

export type PrintJobType =
  "checklist" | "charge_sheet" | "service_request" | "pdi_check";

// Дані, які користувач вводить у модалці Бланку 3 (Заявка на ТО)
export interface ServiceRequestCustomData {
  workText?: string;
  dateStr?: string;
  requestNumber?: string;
  dealerName?: string;
  signerName?: string;
  signerPosition?: string;
  transportType?: string;
}

// "Завдання на друк": що саме друкуємо, для якого авто і з якими записами
export interface PrintJob {
  type: PrintJobType;
  car: CarStatus;
  logs: MaintenanceLog[];
  customData?: ServiceRequestCustomData;
}
