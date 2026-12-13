"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import * as ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import Auth from "@/components/Auth";
import PrintArea from "@/components/print/PrintArea";
import type { CarStatus, MaintenanceLog, PrintJob } from "@/lib/types";
import {
  addDaysToDate,
  formatDate,
  formatDateTime,
  translateProcedureType,
} from "@/lib/helpers";
import { StandardFonts } from "pdf-lib";
import SettingsModal from "@/components/SettingsModal";
import PhotoBackupModal from "@/components/PhotoBackupModal";
import DealerSettingsModal from "@/components/DealerSettingsModal";
import { DEALER_NAME_KEY } from "@/lib/dealer-config";
import { BRAND } from "@/lib/brand";

interface LookupItem {
  id: string;
  name: string;
  position?: string | null;
  phone?: string | null;
}

interface AllowedPowertrain {
  model_id: string;
  powertrain_type: string;
}

export default function Dashboard() {
  // Стан для збереження статусу авторизації
  const [session, setSession] = useState<any>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [cars, setCars] = useState<CarStatus[]>([]);
  const [loading, setLoading] = useState(true);

  // ГЛОБАЛЬНА ПОЛІТИКА ЗАРЯДКИ ШОУРУМУ
  const [showroomChargePolicy, setShowroomChargePolicy] = useState<
    "constant" | "weekly"
  >("weekly");

  // Фільтри
  const [statusFilter, setStatusFilter] = useState<"in-stock" | "sold" | "all">(
    "in-stock",
  );
  const [locationFilter, setLocationFilter] = useState<string>("all");
  const [powertrainFilter, setPowertrainFilter] = useState<string>("all");
  const [modelFilter, setModelFilter] = useState<string>("all");
  const [vinSearch, setVinSearch] = useState<string>("");
  const [problemFilter, setProblemFilter] = useState<"all" | "problem">("all");

  // Режим відображення списку авто: плитка (grid) або список (list)
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  // Календар подій: перегляд заплановних дат обслуговування, фільтр по обраній даті
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() => new Date());
  const [calendarSelectedDate, setCalendarSelectedDate] = useState<
    string | null
  >(null); // yyyy-mm-dd

  // Формування журналу LTSM (Excel)
  const [isLtsmExporting, setIsLtsmExporting] = useState(false);

  // Допоміжна функція для визначення типу транспортного засобу на основі назви моделі (для заявки на ТО)
  const getTransportType = (modelName: string) => {
    const name = modelName.toLowerCase();
    if (
      name.includes("van") ||
      name.includes("master") ||
      name.includes("chassis")
    ) {
      return "вантажний автомобіль";
    }
    return "легковий автомобіль";
  };

  // Часові фільтри
  const [dateFilterTarget, setDateFilterTarget] = useState<
    "production" | "reception"
  >("production");
  const [datePreset, setDatePreset] = useState<
    "all" | "month" | "year" | "custom"
  >("all");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");

  // Довідники
  const [models, setModels] = useState<LookupItem[]>([]);
  const [locations, setLocations] = useState<LookupItem[]>([]);
  const [allowedPowertrains, setAllowedPowertrains] = useState<
    AllowedPowertrain[]
  >([]);
  const [executors, setExecutors] = useState<LookupItem[]>([]);

  // Модальні вікна авто
  const [isCarModalOpen, setIsCarModalOpen] = useState(false);
  const [carModalMode, setCarModalMode] = useState<"add" | "edit">("add");
  const [editingCarId, setEditingCarId] = useState<string | null>(null);

  // Модальні вікна обслуговування
  const [isMaintModalOpen, setIsMaintModalOpen] = useState(false);
  const [selectedCar, setSelectedCar] = useState<CarStatus | null>(null);

  // Модальні вікна історії
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [historyCar, setHistoryCar] = useState<CarStatus | null>(null);
  const [historyLogs, setHistoryLogs] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Модальне вікно довідника виконавців (співробітників)
  const [isExecutorsModalOpen, setIsExecutorsModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [isDealerModalOpen, setIsDealerModalOpen] = useState(false);
  // Назва підприємства для бланків (system_settings, ключ dealer_name)
  const [dealerName, setDealerName] = useState("");
  const [newExecName, setNewExecName] = useState("");
  const [newExecPosition, setNewExecPosition] = useState("");
  const [newExecPhone, setNewExecPhone] = useState("");
  const [execSubmitting, setExecSubmitting] = useState(false);
  const [execFormError, setExecFormError] = useState("");

  // Модальне вікно РЕДАГУВАННЯ ЗАПИСУ В ІСТОРІЇ
  const [isEditLogModalOpen, setIsEditLogModalOpen] = useState(false);
  const [editingLog, setEditingLog] = useState<any | null>(null);
  const [editLogDate, setEditLogDate] = useState("");
  const [editLogLocationId, setEditLogLocationId] = useState("");
  const [editLogExecutor, setEditLogExecutor] = useState("");
  const [isEditLogExecutorDropdownOpen, setIsEditLogExecutorDropdownOpen] =
    useState(false);
  const [editLogNotes, setEditLogNotes] = useState("");
  const [editLogAteqCode, setEditLogAteqCode] = useState("");

  // Модальне вікно налаштування Бланка 4 (Передпродажна перевірка / PDI)
  const [isPdiModalOpen, setIsPdiModalOpen] = useState(false);
  const [pdiCar, setPdiCar] = useState<CarStatus | null>(null);
  const [pdiAccessoryType, setPdiAccessoryType] = useState<
    "Доукомплектація" | "Оплата окремо"
  >("Доукомплектація");
  const [pdiOrderNumber, setPdiOrderNumber] = useState("");
  const [pdiItemsList, setPdiItemsList] = useState(
    "Килимки, бризговики, металевий захист двигуна",
  );

  // Стан модального вікна попереднього налаштування Заявки на ТО
  const [isServiceModalOpen, setIsServiceModalOpen] = useState(false);
  const [serviceCar, setServiceCar] = useState<CarStatus | null>(null);
  const [serviceWorkText, setServiceWorkText] = useState("");
  const [serviceDate, setServiceDate] = useState("");
  const [serviceSignerName, setServiceSignerName] = useState("");
  const [serviceSignerPosition, setServiceSignerPosition] = useState("");
  const [serviceRequestNumber, setServiceRequestNumber] = useState("");

  // Управління фото в режимі редагування історії
  const [editLogPhotos, setEditLogPhotos] = useState<string[]>([]);
  const [editLogNewFiles, setEditLogNewFiles] = useState<File[]>([]);
  const [editLogNewPreviews, setEditLogNewPreviews] = useState<string[]>([]);

  const [editLogSubmitting, setEditLogSubmitting] = useState(false);
  const [editLogFormError, setEditLogFormError] = useState("");

  // СТАН ДЛЯ ВЕЛИКОГО ПЕРЕГЛЯДУ ФОТО (LIGHTBOX) З ПІДТРИМКОЮ ГАЛЕРЕЇ
  const [lightboxPhotos, setLightboxPhotos] = useState<string[]>([]);
  const [lightboxActiveIndex, setLightboxActiveIndex] = useState<number>(-1);

  // Друк (PDF бланки)
  const [printJob, setPrintJob] = useState<PrintJob | null>(null);

  // Прапорець "потрібно згенерувати PDF" + ім'я файлу для поточної генерації
  const [pendingPdfGeneration, setPendingPdfGeneration] = useState(false);
  const [pendingFilename, setPendingFilename] = useState("");

  // Логіка визначення переліку робіт залежно від типу двигуна для Заявки на ТО
  const getServiceWorkDescription = (powertrain: string) => {
    switch (powertrain) {
      case "MILD_HYBRID":
        return "Перевірка АКБ: CLIP/ADT Cotech + 40хв";
      case "MICRO_HYBRID":
        return "Перевірка АКБ: CLIP/ADT замикання реле";
      case "FULL_HYBRID":
        return "Перевірка АКБ: Зарядка ATEQ + перевірка рівня заряду тягової батареї";
      default:
        return "Перевірка / зарядка АКБ";
    }
  };

  // Поля форми авто
  const [vin, setVin] = useState("");
  const [selectedModelId, setSelectedModelId] = useState("");
  const [selectedPowertrain, setSelectedPowertrain] = useState("");
  const [productionDate, setProductionDate] = useState("");
  const [receptionDate, setReceptionDate] = useState("");
  const [selectedLocationId, setSelectedLocationId] = useState("");
  const [client, setClient] = useState("");
  const [saleDate, setSaleDate] = useState("");
  const [carSubmitting, setCarSubmitting] = useState(false);
  const [carFormError, setCarFormError] = useState("");

  // Поля форми обслуговування
  const [maintType, setMaintType] = useState("");
  const [maintNotes, setMaintNotes] = useState("");
  const [photoFiles, setPhotoFiles] = useState<File[]>([]);
  const [photoPreviews, setPhotoPreviews] = useState<string[]>([]);
  const [maintLocationId, setMaintLocationId] = useState("");
  const [maintExecutor, setMaintExecutor] = useState("");
  const [isExecutorDropdownOpen, setIsExecutorDropdownOpen] = useState(false);
  const [maintDate, setMaintDate] = useState("");
  const [ateqCode, setAteqCode] = useState("");
  const [maintSubmitting, setMaintSubmitting] = useState(false);
  const [maintError, setMaintError] = useState("");

  // Перевірка авторизації
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setCheckingAuth(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Завантаження даних
  const fetchCars = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("v_car_status")
        .select("*")
        .order("reception_date", { ascending: false });

      if (error) throw error;
      setCars(data || []);
    } catch (error) {
      console.error("Помилка завантаження авто:", error);
    } finally {
      setLoading(false);
    }
  };

  // 1. Відкриваємо модальне вікно перед генерацією PDF для Бланка 4
  const handleOpenPdiModal = (car: CarStatus) => {
    setPdiCar(car);
    setPdiAccessoryType("Доукомплектація");
    setPdiOrderNumber("");
    setPdiItemsList(
      'Килимки, бризговики, метал. захист картера двигуна, захисна решітка пер. бампера, антена "акулячий плавець", дефлектори вікон',
    );
    setIsPdiModalOpen(true);
  };

  // 2. Генерація та скачування/друк готового PDF з накладеним шаром
  const handleGeneratePdiPdf = async () => {
    if (!pdiCar) return;

    try {
      const { PDFDocument, rgb } = await import("pdf-lib");
      // Імпортуємо fontkit для підтримки кастомних шрифтів (.ttf)
      const fontkit = (await import("@pdf-lib/fontkit")).default;

      // 1. Завантажуємо PDF-шаблон бланка. Його (як і шрифт) дилер кладе в public/brand/ сам:
      //    в репозиторії їх немає, бо це матеріали бренду (див. public/brand/README.md).
      const formRes = await fetch(BRAND.pdiTemplate);
      const fontRes = await fetch(BRAND.fontBold);
      if (!formRes.ok || !fontRes.ok) {
        const missing = [
          !formRes.ok ? BRAND.pdiTemplate : null,
          !fontRes.ok ? BRAND.fontBold : null,
        ]
          .filter(Boolean)
          .join(" та ");
        alert(
          `Не вистачає файлів для цього бланка: ${missing}.\n` +
            "Додайте їх у папку public/brand/ (інструкція в public/brand/README.md).",
        );
        return;
      }
      const formPdfBytes = await formRes.arrayBuffer();

      const pdfDoc = await PDFDocument.load(formPdfBytes);

      // 2. Реєструємо fontkit у документі (ОБОВ'ЯЗКОВО для .ttf)
      pdfDoc.registerFontkit(fontkit);

      // 3. Шрифт із кирилицею (будь-який .ttf під назвою NouvelR-Bold.ttf у public/brand/fonts/)
      const boldFontBytes = await fontRes.arrayBuffer();

      const boldFont = await pdfDoc.embedFont(boldFontBytes);

      // Підключаємо вбудований моноширинний шрифт Courier
      const courierBold = await pdfDoc.embedStandardFont(
        StandardFonts.CourierBold,
      );

      const pages = pdfDoc.getPages();
      const firstPage = pages[0];
      const secondPage = pages[1];
      const { height } = firstPage.getSize();

      const itemsTrimmed = pdiItemsList.trim();
      const orderTrimmed = pdiOrderNumber.trim();

      // Якщо перелік аксесуарів не пустий — формуємо і малюємо рядок
      if (itemsTrimmed) {
        const orderPart = orderTrimmed ? `(Заявка №${orderTrimmed}) ` : "";
        const accessoriesLine = `${pdiAccessoryType}: ${orderPart}${itemsTrimmed}`;

        // ----------------------------------------------------
        // КООРДИНАТИ НАКЛАДАННЯ ШАРУ ДАНИХ
        // ----------------------------------------------------

        // 1. Рядок аксесуарів у верху сторінки
        firstPage.drawText(accessoriesLine, {
          x: 320,
          y: height - 92,
          size: 8,
          font: boldFont,
          color: rgb(0, 0, 1), // Синій колір
          maxWidth: 260, // Максимальна ширина в пунктах
          lineHeight: 7, // Відстань між рядками при перенесенні
        });
      }

      // 2. VIN та Модель (перше місце)
      firstPage.drawText(`${pdiCar.model_name}`, {
        x: 350,
        y: height - 33,
        size: 14,
        font: boldFont,
        color: rgb(0, 0, 0),
      });

      // Виводимо VIN із залізобетонним попаданням у клітинки бланка
      drawCellAlignedVin(firstPage, pdiCar.vin, {
        startX: 346.5, // Координата початку першої клітинки
        endX: 561, // Координата кінця останньої клітинки (підлаштуй один раз під свій бланчок)
        y: height - 60, // Висота розташування
        size: 14, // Розмір шрифту
        font: courierBold,
        color: rgb(0, 0, 0),
      });

      // 3. VIN та Модель (друге місце)
      secondPage.drawText(`${pdiCar.model_name}`, {
        x: 350,
        y: height - 33,
        size: 14,
        font: boldFont,
        color: rgb(0, 0, 0),
      });

      drawCellAlignedVin(secondPage, pdiCar.vin, {
        startX: 346.5,
        endX: 561,
        y: height - 60,
        size: 14,
        font: courierBold,
        color: rgb(0, 0, 0),
      });

      // Генерація та відкриття діалогу друку в новому вікні
      const pdfBytes = await pdfDoc.save();
      const blob = new Blob([pdfBytes.buffer as ArrayBuffer], {
        type: "application/pdf",
      });
      const blobUrl = URL.createObjectURL(blob);

      window.open(blobUrl, "_blank");

      setIsPdiModalOpen(false);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    } catch (e) {
      console.error("Помилка генерації PDI PDF:", e);
      alert(
        "Не вдалося згенерувати PDF-файл. Перевірте файли в папці public/brand/ (шаблон бланка та шрифт).",
      );
    }
  };

  // Завантажуємо поточну політику зарядки
  const fetchShowroomPolicy = async () => {
    try {
      const { data, error } = await supabase
        .from("system_settings")
        .select("value")
        .eq("key", "showroom_charge_policy")
        .single();

      if (error && error.code !== "PGRST116") throw error;
      if (data && (data.value === "constant" || data.value === "weekly")) {
        setShowroomChargePolicy(data.value as "constant" | "weekly");
      }
    } catch (e) {
      console.error("Помилка завантаження політики з БД:", e);
    }
  };

  const fetchLookups = async () => {
    try {
      const [modelsRes, locationsRes, allowedRes, executorsRes, dealerRes] =
        await Promise.all([
          supabase.from("car_models").select("id, name").order("name"),
          supabase.from("locations").select("id, name").order("name"),
          supabase
            .from("allowed_powertrains")
            .select("model_id, powertrain_type"),
          supabase
            .from("executors")
            .select("id, name, position, phone")
            .order("name"),
          supabase
            .from("system_settings")
            .select("value")
            .eq("key", DEALER_NAME_KEY)
            .maybeSingle(),
        ]);

      if (modelsRes.error) throw modelsRes.error;
      if (locationsRes.error) throw locationsRes.error;
      if (allowedRes.error) throw allowedRes.error;
      if (executorsRes.error) throw executorsRes.error;

      setModels(modelsRes.data || []);
      setLocations(locationsRes.data || []);
      setAllowedPowertrains(allowedRes.data || []);
      setExecutors(executorsRes.data || []);
      setDealerName(dealerRes.data?.value ?? "");
    } catch (error) {
      console.error("Помилка завантаження довідників:", error);
    }
  };

  useEffect(() => {
    if (session) {
      fetchCars();
      fetchLookups();
      fetchShowroomPolicy();
    }
  }, [session]);

  // Спеціальний перехоплювач клавіш-стрілочок для гортання фото на ноутбуці
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (lightboxActiveIndex === -1 || lightboxPhotos.length === 0) return;

      if (e.key === "ArrowLeft" && lightboxActiveIndex > 0) {
        setLightboxActiveIndex((prev) => prev - 1);
      } else if (
        e.key === "ArrowRight" &&
        lightboxActiveIndex < lightboxPhotos.length - 1
      ) {
        setLightboxActiveIndex((prev) => prev + 1);
      } else if (e.key === "Escape") {
        handleCloseLightbox();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lightboxActiveIndex, lightboxPhotos]);

  // Зміна глобальної політики зарядки
  const handlePolicyChange = async (policy: "constant" | "weekly") => {
    setShowroomChargePolicy(policy);
    localStorage.setItem("showroom_charge_policy", policy);

    try {
      const { error } = await supabase
        .from("system_settings")
        .upsert({ key: "showroom_charge_policy", value: policy });

      if (error) throw error;
      fetchCars();
    } catch (e) {
      console.error("Помилка збереження політики в БД:", e);
    }
  };

  // Автоматичне налаштування виконавця "Автологістика" для форми створення
  useEffect(() => {
    const loc = locations.find((l) => l.id === maintLocationId);
    if (loc && loc.name === "Автологістика") {
      setMaintExecutor("Автологістика");
    } else {
      if (maintExecutor === "Автологістика" || maintExecutor === "") {
        setMaintExecutor(executors[0]?.name || "");
      }
    }
  }, [maintLocationId, locations, executors]);

  // Автоматичне налаштування виконавця "Автологістика" для форми редагування
  useEffect(() => {
    const loc = locations.find((l) => l.id === editLogLocationId);
    if (loc && loc.name === "Автологістика") {
      setEditLogExecutor("Автологістика");
    } else {
      if (editLogExecutor === "Автологістика" || editLogExecutor === "") {
        setEditLogExecutor(executors[0]?.name || "");
      }
    }
  }, [editLogLocationId, locations, executors]);

  // Функція відкриття модального вікна заявки на ТО з попереднім налаштуванням полів
  const handleOpenServiceModal = (car: CarStatus) => {
    setServiceCar(car);
    // Дефолтний перелік робіт
    setServiceWorkText(getServiceWorkDescription(car.powertrain_type));
    // Поточна дата
    setServiceDate(new Date().toISOString().slice(0, 10));
        // Номер заявки за замовчуванням порожній
    setServiceRequestNumber("");

    // Дефолтний підписант: перший виконавець із довідника (редагується в модалці)
    const defaultExecutor = executors[0] || { name: "", position: "" };
    setServiceSignerName(defaultExecutor.name);
    setServiceSignerPosition(
      defaultExecutor.position || "менеджер відділу продаж",
    );

    setIsServiceModalOpen(true);
  };

  const handleModelChange = (modelId: string) => {
    setSelectedModelId(modelId);
    if (carModalMode === "add") {
      setSelectedPowertrain("");
    }
  };

  const availablePowertrains = allowedPowertrains
    .filter((ap) => ap.model_id === selectedModelId)
    .map((ap) => ap.powertrain_type);

  const handleOpenAddModal = () => {
    setCarModalMode("add");
    setEditingCarId(null);
    setVin("");
    setSelectedModelId("");
    setSelectedPowertrain("");
    setProductionDate("");
    setReceptionDate("");
    setSelectedLocationId("");
    setClient("");
    setSaleDate("");
    setCarFormError("");
    setIsCarModalOpen(true);
  };

  const handleOpenEditModal = (car: CarStatus) => {
    setCarModalMode("edit");
    setEditingCarId(car.id);
    setVin(car.vin);
    setSelectedModelId(car.model_id);
    setSelectedPowertrain(car.powertrain_type);
    setProductionDate(car.production_date);
    setReceptionDate(car.reception_date);
    setSelectedLocationId(car.storage_location_id);
    setClient(car.client || "");
    setSaleDate(car.sale_date || "");
    setCarFormError("");
    setIsCarModalOpen(true);
  };

  const handleOpenMaintModal = (car: CarStatus) => {
    setSelectedCar(car);
    setMaintType("");
    setMaintNotes("");
    setPhotoFiles([]);
    setPhotoPreviews([]);
    setMaintLocationId(car.storage_location_id);

    const loc = locations.find((l) => l.id === car.storage_location_id);
    if (loc && loc.name === "Автологістика") {
      setMaintExecutor("Автологістика");
    } else {
      setMaintExecutor(executors[0]?.name || "");
    }

    setAteqCode("");
    setMaintError("");

    const todayStr = new Date().toISOString().slice(0, 10);
    setMaintDate(todayStr);
    setIsMaintModalOpen(true);
  };

  const handleCloseMaintModal = () => {
    photoPreviews.forEach((url) => URL.revokeObjectURL(url));
    setPhotoFiles([]);
    setPhotoPreviews([]);
    setIsMaintModalOpen(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (photoFiles.length >= 8) {
        setMaintError("Максимальна кількість фотознімків — 8.");
        return;
      }
      setPhotoFiles((prev) => [...prev, file]);
      const previewUrl = URL.createObjectURL(file);
      setPhotoPreviews((prev) => [...prev, previewUrl]);
      e.target.value = "";
    }
  };

  const handleGalleryMultipleChange = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    if (e.target.files) {
      const filesArray = Array.from(e.target.files);
      if (photoFiles.length + filesArray.length > 8) {
        setMaintError("Максимальна кількість фотознімків — 8.");
        return;
      }
      setPhotoFiles((prev) => [...prev, ...filesArray]);
      const newPreviews = filesArray.map((file) => URL.createObjectURL(file));
      setPhotoPreviews((prev) => [...prev, ...newPreviews]);
      e.target.value = "";
    }
  };

  const handleRemovePhoto = (index: number) => {
    setPhotoFiles((prev) => prev.filter((_, i) => i !== index));
    URL.revokeObjectURL(photoPreviews[index]);
    setPhotoPreviews((prev) => prev.filter((_, i) => i !== index));
  };

  // Завантаження історії робіт
  const fetchHistoryLogs = async (carId: string) => {
    try {
      setLoadingHistory(true);
      const { data, error } = await supabase
        .from("maintenance_logs")
        .select(
          `
          id, 
          procedure_type, 
          performed_at, 
          performed_by, 
          photo_url, 
          notes,
          location_id,
          locations(name)
        `,
        )
        .eq("car_id", carId)
        .order("performed_at", { ascending: true });

      if (error) throw error;

      const formattedLogs =
        data?.map((log: any) => {
          let code = "-";
          let cleanNotes = log.notes || "";

          if (cleanNotes.startsWith("ATEQ_CODE:")) {
            const parts = cleanNotes.split(" | ");
            code = parts[0].replace("ATEQ_CODE:", "");
            cleanNotes = parts[1] ? parts[1].replace("NOTES:", "") : "";
          }

          return {
            id: log.id,
            procedure_type: log.procedure_type,
            performed_at: log.performed_at,
            performed_by: log.performed_by,
            photo_url: log.photo_url,
            notes: cleanNotes,
            location_id: log.location_id,
            location_name: log.locations?.name || "-",
            ateq_code: code,
          };
        }) || [];

      setHistoryLogs(formattedLogs);
    } catch (error) {
      console.error("Помилка завантаження історії:", error);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleOpenHistoryModal = (car: CarStatus) => {
    setHistoryCar(car);
    setHistoryLogs([]);
    setIsHistoryModalOpen(true);
    fetchHistoryLogs(car.id);
  };

  const handleDeleteLog = async (logId: string) => {
    const confirmed = window.confirm(
      "Ви впевнені, що хочете видалити цей запис про обслуговування?\nПов’язані лічильники дедлайнів буде автоматично перераховано назад.",
    );
    if (!confirmed) return;

    try {
      const { error } = await supabase
        .from("maintenance_logs")
        .delete()
        .eq("id", logId);
      if (error) throw error;
      if (historyCar) fetchHistoryLogs(historyCar.id);
      fetchCars();
    } catch (error) {
      console.error("Помилка видалення запису:", error);
    }
  };

  const handleDeletePhotoFromLog = async (
    logId: string,
    photoUrlToDelete: string,
  ) => {
    const confirmed = window.confirm(
      "Ви впевнені, що хочете видалити це фото з архіву обслуговування?",
    );
    if (!confirmed) return;

    try {
      const log = historyLogs.find((l) => l.id === logId);
      if (!log || !log.photo_url) return;

      let updatedUrls: string[] = [];
      if (log.photo_url.startsWith("[")) {
        const urls = JSON.parse(log.photo_url) as string[];
        updatedUrls = urls.filter((url) => url !== photoUrlToDelete);
      } else {
        if (log.photo_url !== photoUrlToDelete) {
          updatedUrls = [log.photo_url];
        }
      }

      const newPhotoUrlValue =
        updatedUrls.length > 0 ? JSON.stringify(updatedUrls) : null;

      const { error: dbError } = await supabase
        .from("maintenance_logs")
        .update({ photo_url: newPhotoUrlValue })
        .eq("id", logId);

      if (dbError) throw dbError;

      const storagePrefix = "battery-photos/";
      const index = photoUrlToDelete.indexOf(storagePrefix);
      if (index !== -1) {
        const storagePath = photoUrlToDelete.substring(
          index + storagePrefix.length,
        );
        await supabase.storage.from("battery-photos").remove([storagePath]);
      }

      if (historyCar) fetchHistoryLogs(historyCar.id);
    } catch (error) {
      console.error("Помилка видалення фото:", error);
    }
  };

  const handleAddPhotoToLog = async (
    logId: string,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    if (!e.target.files || !e.target.files[0] || !historyCar) return;
    const file = e.target.files[0];

    try {
      const log = historyLogs.find((l) => l.id === logId);
      if (!log) return;

      let currentUrls: string[] = [];
      if (log.photo_url) {
        if (log.photo_url.startsWith("[")) {
          currentUrls = JSON.parse(log.photo_url) as string[];
        } else {
          currentUrls = [log.photo_url];
        }
      }

      if (currentUrls.length >= 8) {
        alert("Максимальна кількість фото для одного запису — 8.");
        return;
      }

      const fileExt = file.name.split(".").pop();
      const uniqueId = Math.random().toString(36).substring(2, 7);
      const fileName = `${historyCar.id}/${Date.now()}_${uniqueId}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("battery-photos")
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from("battery-photos")
        .getPublicUrl(fileName);

      currentUrls.push(urlData.publicUrl);

      const { error: dbError } = await supabase
        .from("maintenance_logs")
        .update({ photo_url: JSON.stringify(currentUrls) })
        .eq("id", logId);

      if (dbError) throw dbError;

      fetchHistoryLogs(historyCar.id);
    } catch (error) {
      console.error("Помилка додавання фото:", error);
    } finally {
      e.target.value = "";
    }
  };

  // ФУНКЦІЯ ВИДАЛЕННЯ АВТОМОБІЛЯ
  const handleDeleteCar = async (id: string, vin: string) => {
    const confirmed = window.confirm(
      `Ви впевнені, що хочете видалити автомобіль з VIN: ${vin}?\nЦю дію неможливо скасувати.`,
    );
    if (!confirmed) return;

    try {
      const { error } = await supabase.from("cars").delete().eq("id", id);

      if (error) throw error;
      fetchCars();
    } catch (error) {
      console.error("Помилка видалення авто:", error);
    }
  };

  const handleSaveCar = async (e: React.FormEvent) => {
    e.preventDefault();
    setCarFormError("");

    if (vin.length !== 17) {
      setCarFormError("VIN-код повинен містити рівно 17 символів.");
      return;
    }

    // ВАЛІДАЦІЯ ДАТ ВИРОБНИЦТВА ТА НАДХОДЖЕННЯ
    const todayStr = new Date().toLocaleDateString("en-CA"); // Отримує поточну дату у форматі YYYY-MM-DD за місцевим часом комп'ютера

    const prodDateObj = new Date(productionDate);
    const recepDateObj = new Date(receptionDate);

    // Перевірка на валідність дат
    if (isNaN(prodDateObj.getTime())) {
      setCarFormError("Будь ласка, вкажіть коректну дату виробництва.");
      return;
    }

    if (isNaN(recepDateObj.getTime())) {
      setCarFormError(
        "Будь ласка, вкажіть коректну дату надходження на склад.",
      );
      return;
    }

    // 1. Дата виробництва не може бути раніше 2024 року та не може бути в майбутньому
    const minValidYear = 2024;
    const prodYear = parseInt(productionDate.split("-")[0], 10);

    if (
      isNaN(prodYear) ||
      prodYear < minValidYear ||
      productionDate > todayStr
    ) {
      setCarFormError(
        `Дата виробництва має бути не раніше 2024 року і не може бути в майбутньому.`,
      );
      return;
    }

    // 2. Дата надходження на склад не може бути в майбутньому
    if (receptionDate > todayStr) {
      setCarFormError(`Дата надходження на склад не може бути в майбутньому.`);
      return;
    }

    // 3. Логічна перевірка: склад не може прийняти машину раніше, ніж вона була виготовлена
    if (receptionDate < productionDate) {
      setCarFormError(
        `Дата надходження на склад не може бути раніше дати виробництва автомобіля.`,
      );
      return;
    }

    try {
      setCarSubmitting(true);

      const carPayload = {
        vin: vin.toUpperCase().trim(),
        model_id: selectedModelId,
        powertrain_type: selectedPowertrain,
        production_date: productionDate,
        reception_date: receptionDate,
        storage_location_id: selectedLocationId,
        client: client.trim() || null,
        sale_date: saleDate || null,
      };

      if (carModalMode === "add") {
        const { error } = await supabase.from("cars").insert([carPayload]);
        if (error) throw error;
      } else if (carModalMode === "edit" && editingCarId) {
        const { error } = await supabase
          .from("cars")
          .update(carPayload)
          .eq("id", editingCarId);
        if (error) throw error;
      }

      setIsCarModalOpen(false);
      fetchCars();
    } catch (error: any) {
      setCarFormError(error.message || "Помилка збереження.");
    } finally {
      setCarSubmitting(false);
    }
  };

  // Додавання нового виконавця в базу даних
  const handleAddExecutor = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setExecFormError("");

    if (!newExecName.trim()) {
      setExecFormError("Будь ласка, введіть ПІБ співробітника.");
      return;
    }

    if (newExecPhone && newExecPhone.length < 10) {
      setExecFormError(
        "Номер телефону повинен містити рівно 10 цифр (наприклад, 0971234567).",
      );
      return;
    }

    try {
      setExecSubmitting(true);
      const { error } = await supabase.from("executors").insert([
        {
          name: newExecName.trim(),
          position: newExecPosition.trim() || null,
          phone: newExecPhone.trim() || null,
        },
      ]);

      if (error) throw error;

      setNewExecName("");
      setNewExecPosition("");
      setNewExecPhone("");
      fetchLookups();
    } catch (error: any) {
      setExecFormError(
        error.message ||
          "Помилка додавання співробітника (можливо, таке ПІБ вже існує).",
      );
    } finally {
      setExecSubmitting(false);
    }
  };

  // Видалення співробітника
  const handleDeleteExecutor = async (id: string, name: string) => {
    const confirmed = window.confirm(
      `Видалити співробітника ${name} із довідника?`,
    );
    if (!confirmed) return;

    try {
      const { error } = await supabase.from("executors").delete().eq("id", id);
      if (error) throw error;
      fetchLookups();
    } catch (error) {
      console.error("Помилка видалення співробітника:", error);
      alert("Не вдалося видалити співробітника.");
    }
  };

  // Фіксація обслуговування
  const handleSaveMaintenance = async (e: React.FormEvent) => {
    e.preventDefault();
    setMaintError("");

    if (!selectedCar || !maintType || !maintLocationId || !maintDate) {
      setMaintError(
        "Будь ласка, оберіть тип роботи, локацію та дату проведення.",
      );
      return;
    }

    const selectedLoc = locations.find((l) => l.id === maintLocationId);
    const isAutologistika = selectedLoc?.name === "Автологістика";
    const hasAteqCode = ateqCode.trim().length === 13;

    if (
      maintType === "COMMON_3M_ATEQ" &&
      photoFiles.length === 0 &&
      !isAutologistika &&
      !hasAteqCode
    ) {
      setMaintError(
        "Фотофіксація приладу обов’язкова за регламентом при перевірці синім приладом в ДЦ! (Вкажіть 13-значний код сірого приладу або прикріпіть фото)",
      );
      return;
    }

    try {
      setMaintSubmitting(true);
      const uploadedUrls: string[] = [];

      if (photoFiles.length > 0) {
        for (const file of photoFiles) {
          const fileExt = file.name.split(".").pop();
          const uniqueId = Math.random().toString(36).substring(2, 7);
          const fileName = `${selectedCar.id}/${Date.now()}_${uniqueId}.${fileExt}`;

          const { error: uploadError } = await supabase.storage
            .from("battery-photos")
            .upload(fileName, file);

          if (uploadError) throw uploadError;

          const { data: urlData } = supabase.storage
            .from("battery-photos")
            .getPublicUrl(fileName);

          uploadedUrls.push(urlData.publicUrl);
        }
      }

      const photoUrlValue =
        uploadedUrls.length > 0 ? JSON.stringify(uploadedUrls) : null;

      let finalNotes = maintNotes.trim();
      const cleanAteqCode = ateqCode.toUpperCase().trim();

      if (maintType === "COMMON_3M_ATEQ") {
        finalNotes = `ATEQ_CODE:${cleanAteqCode || "-"} | NOTES:${finalNotes}`;
      }

      const performedAtISO = new Date(maintDate + "T00:00:00").toISOString();

      const { error: insertError } = await supabase
        .from("maintenance_logs")
        .insert([
          {
            car_id: selectedCar.id,
            procedure_type: maintType,
            performed_by:
              maintExecutor.trim() || session?.user?.email || "—",
            location_id: maintLocationId,
            photo_url: photoUrlValue,
            notes: finalNotes || null,
            performed_at: performedAtISO,
          },
        ]);

      if (insertError) throw insertError;

      handleCloseMaintModal();
      fetchCars();
    } catch (error: any) {
      console.error(error);
      setMaintError(
        error.message || "Виникла помилка під час фіксації роботи.",
      );
    } finally {
      setMaintSubmitting(false);
    }
  };

  // Розумна функція для рівномірного розподілу символів VIN по клітинках таблиці
  const drawCellAlignedVin = (
    page: any,
    vin: string,
    options: {
      startX: number;
      endX: number;
      y: number;
      size: number;
      font: any;
      color: any;
    },
  ) => {
    const { startX, endX, y, size, font, color } = options;
    const length = vin.length;
    if (length === 0) return;

    // Загальна ширина всієї зони клітинок для VIN
    const totalAvailableWidth = endX - startX;

    // Ширина однієї клітинки
    const cellWidth = totalAvailableWidth / length;

    for (let i = 0; i < length; i++) {
      const char = vin[i];
      // Ширина самого символу у шрифті
      const charWidth = font.widthOfTextAtSize(char, size);

      // Центруємо символ усередині його власної клітинки
      const charX = startX + i * cellWidth + (cellWidth - charWidth) / 2;

      page.drawText(char, {
        x: charX,
        y,
        size,
        font,
        color,
      });
    }
  };

  // ==========================================================
  // НОВА ФУНКЦІЯ: генерація PDF з DOM-елемента (html2canvas-pro jspdf)
  // Замінює window.print() — повертає готовий PDF і відкриває його в новій вкладці
  // ==========================================================
  const generateAndOpenPdfFromElement = async (
    elementId: string,
    filename: string,
  ) => {
    const element = document.getElementById(elementId);
    if (!element) {
      console.error(`Елемент #${elementId} не знайдено в DOM`);
      return;
    }

    const html2canvas = (await import("html2canvas-pro")).default;
    const { jsPDF } = await import("jspdf");

    // Знімаємо DOM-елемент у canvas (растрове зображення високої чіткості)
    const canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      backgroundColor: "#ffffff",
    });

    const imgData = canvas.toDataURL("image/jpeg", 0.98);

    const pdf = new jsPDF({
      unit: "mm",
      format: "a4",
      orientation: "portrait",
    });
    pdf.setProperties({ title: filename }); // назва файлу хоча б у метаданих PDF

    // Розраховуємо висоту зображення пропорційно ширині сторінки A4,
    // і розбиваємо на кілька сторінок, якщо контент довший за одну
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const imgWidth = pageWidth;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;

    let heightLeft = imgHeight;
    let position = 0;

    pdf.addImage(imgData, "JPEG", 0, position, imgWidth, imgHeight);
    heightLeft -= pageHeight;

    while (heightLeft > 0) {
      position = heightLeft - imgHeight;
      pdf.addPage();
      pdf.addImage(imgData, "JPEG", 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
    }

    const blob = pdf.output("blob");
    const blobUrl = URL.createObjectURL(blob);
    window.open(blobUrl, "_blank");
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
  };

  // Реагує на зміну printJob: коли DOM для друку відрендерився — генеруємо PDF
  useEffect(() => {
    if (printJob && pendingPdfGeneration) {
      generateAndOpenPdfFromElement("print-area", pendingFilename).then(() => {
        setPrintJob(null);
        setPendingPdfGeneration(false);
      });
    }
  }, [printJob, pendingPdfGeneration]);

  // ДРУК ПРЯМО З КАРТКИ АВТОМОБІЛЯ (уніфіковано для Бланків 1, 2, 3)
  const handlePrintFromCard = async (
    type: "checklist" | "charge_sheet" | "service_request" | "pdi_check",
    car: CarStatus,
  ) => {
    try {
      const { data, error } = await supabase
        .from("maintenance_logs")
        .select(
          `
          id, 
          procedure_type, 
          performed_at, 
          performed_by, 
          photo_url, 
          notes,
          location_id,
          locations(name)
        `,
        )
        .eq("car_id", car.id)
        .order("performed_at", { ascending: true });

      if (error) throw error;

      const formattedLogs =
        data?.map((log: any) => {
          let code = "-";
          let cleanNotes = log.notes || "";
          if (cleanNotes.startsWith("ATEQ_CODE:")) {
            const parts = cleanNotes.split(" | ");
            code = parts[0].replace("ATEQ_CODE:", "");
            cleanNotes = parts[1] ? parts[1].replace("NOTES:", "") : "";
          }
          return {
            id: log.id,
            procedure_type: log.procedure_type,
            performed_at: log.performed_at,
            performed_by: log.performed_by,
            photo_url: log.photo_url,
            notes: cleanNotes,
            location_id: log.location_id,
            location_name: log.locations?.name || "-",
            ateq_code: code,
          };
        }) || [];

      let customData: any = undefined;
      if (type === "service_request") {
        const d = serviceDate ? new Date(serviceDate) : new Date();
        const day = d.getDate();
        const monthNames = [
          "січня",
          "лютого",
          "березня",
          "квітня",
          "травня",
          "червня",
          "липня",
          "серпня",
          "вересня",
          "жовтня",
          "листопада",
          "грудня",
        ];
        const formattedDateStr = `«${day}» ${monthNames[d.getMonth()]} ${d.getFullYear()} р.`;

        customData = {
          workText: serviceWorkText,
          dateStr: formattedDateStr,
          requestNumber: serviceRequestNumber.trim(),
          dealerName: dealerName.trim(),
          signerName: serviceSignerName,
          signerPosition: serviceSignerPosition,
          transportType: getTransportType(car.model_name),
        };
      }

      const filenameMap: Record<string, string> = {
        charge_sheet: `battery-charge-log-${car.vin}.pdf`,
        checklist: `renault-checklist-${car.vin}.pdf`,
        service_request: `service-request-${car.vin}.pdf`,
        pdi_check: `pdi-check-${car.vin}.pdf`,
      };

      setPendingFilename(filenameMap[type]);
      setPrintJob({ type, car, logs: formattedLogs, customData });
      setPendingPdfGeneration(true);
    } catch (e) {
      console.error("Помилка генерації друку:", e);
      alert("Не вдалося сформувати бланк для друку.");
    }
  };

  // ВІДКРИТТЯ ФОРМИ РЕДАГУВАННЯ ІСНУЮЧОГО ЗАПИСУ ОБСЛУГОВУВАННЯ
  const handleOpenEditLogModal = (log: any) => {
    setEditingLog(log);

    const cleanDate = log.performed_at ? log.performed_at.slice(0, 10) : "";
    setEditLogDate(cleanDate);

    setEditLogLocationId(log.location_id);
    setEditLogExecutor(log.performed_by);
    setEditLogNotes(log.notes || "");
    setEditLogAteqCode(log.ateq_code === "-" ? "" : log.ateq_code);

    let urls: string[] = [];
    if (log.photo_url) {
      try {
        if (log.photo_url.startsWith("[")) {
          urls = JSON.parse(log.photo_url) as string[];
        } else {
          urls = [log.photo_url];
        }
      } catch (e) {
        urls = [log.photo_url];
      }
    }
    setEditLogPhotos(urls);
    setEditLogNewFiles([]);
    setEditLogNewPreviews([]);

    setEditLogFormError("");
    setIsEditLogModalOpen(true);
  };

  const handleFileChangeEditLog = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (editLogPhotos.length + editLogNewFiles.length >= 8) {
        alert("Максимальна кількість фотознімків — 8.");
        return;
      }
      setEditLogNewFiles((prev) => [...prev, file]);
      const previewUrl = URL.createObjectURL(file);
      setEditLogNewPreviews((prev) => [...prev, previewUrl]);
      e.target.value = "";
    }
  };

  const handleGalleryMultipleChangeEditLog = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    if (e.target.files) {
      const filesArray = Array.from(e.target.files);
      if (
        editLogPhotos.length + editLogNewFiles.length + filesArray.length >
        8
      ) {
        alert("Максимальна кількість фотознімків — 8.");
        return;
      }
      setEditLogNewFiles((prev) => [...prev, ...filesArray]);
      const newPreviews = filesArray.map((file) => URL.createObjectURL(file));
      setEditLogNewPreviews((prev) => [...prev, ...newPreviews]);
      e.target.value = "";
    }
  };

  const handleRemoveExistingPhotoFromEdit = (urlToRemove: string) => {
    setEditLogPhotos((prev) => prev.filter((url) => url !== urlToRemove));
  };

  const handleRemoveNewPhotoFromEdit = (index: number) => {
    setEditLogNewFiles((prev) => prev.filter((_, i) => i !== index));
    URL.revokeObjectURL(editLogNewPreviews[index]);
    setEditLogNewPreviews((prev) =>
      editLogNewPreviews.filter((_, i) => i !== index),
    );
  };

  // ЗБЕРЕЖЕННЯ ВІДРЕДАГОВАНОГО ЗАПИСУ ІСТОРИЧНОГО ОБСЛУГОВУВАННЯ
  const handleSaveEditedLog = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditLogFormError("");

    if (!editingLog || !editLogLocationId || !editLogDate || !editLogExecutor) {
      setEditLogFormError("Будь ласка, заповніть усі обов’язкові поля.");
      return;
    }

    try {
      setEditLogSubmitting(true);
      const uploadedUrls: string[] = [...editLogPhotos];

      if (editLogNewFiles.length > 0) {
        for (const file of editLogNewFiles) {
          const fileExt = file.name.split(".").pop();
          const uniqueId = Math.random().toString(36).substring(2, 7);
          const fileName = `${historyCar?.id}/${Date.now()}_${uniqueId}.${fileExt}`;

          const { error: uploadError } = await supabase.storage
            .from("battery-photos")
            .upload(fileName, file);

          if (uploadError) throw uploadError;

          const { data: urlData } = supabase.storage
            .from("battery-photos")
            .getPublicUrl(fileName);

          uploadedUrls.push(urlData.publicUrl);
        }
      }

      let finalNotes = editLogNotes.trim();
      const cleanAteqCode = editLogAteqCode.toUpperCase().trim();

      if (editingLog.procedure_type === "COMMON_3M_ATEQ") {
        finalNotes = `ATEQ_CODE:${cleanAteqCode || "-"} | NOTES:${finalNotes}`;
      }

      const performedAtISO = new Date(editLogDate + "T00:00:00").toISOString();
      const photoUrlValue =
        uploadedUrls.length > 0 ? JSON.stringify(uploadedUrls) : null;

      const { error } = await supabase
        .from("maintenance_logs")
        .update({
          performed_at: performedAtISO,
          location_id: editLogLocationId,
          performed_by: editLogExecutor.trim(),
          photo_url: photoUrlValue,
          notes: finalNotes || null,
        })
        .eq("id", editingLog.id);

      if (error) throw error;

      setIsEditLogModalOpen(false);

      if (historyCar) {
        fetchHistoryLogs(historyCar.id);
      }
      fetchCars();
    } catch (error: any) {
      console.error("Помилка оновлення запису історії:", error);
      setEditLogFormError(error.message || "Не вдалося зберегти зміни.");
    } finally {
      setEditLogSubmitting(false);
    }
  };

  const renderHistoryPhotosList = (logId: string, photoUrl: string | null) => {
    let urls: string[] = [];

    if (photoUrl) {
      try {
        if (photoUrl.startsWith("[")) {
          urls = JSON.parse(photoUrl) as string[];
        } else {
          urls = [photoUrl];
        }
      } catch (e) {
        urls = [photoUrl];
      }
    }

    if (urls.length === 0) {
      return (
        <span className="text-slate-650 text-xs italic">Без фотозвітів</span>
      );
    }

    return (
      <div className="flex flex-wrap gap-2 mt-1.5 items-center">
        {urls.map((url, i) => (
          <div
            key={url}
            onClick={() => {
              setLightboxPhotos(urls);
              setLightboxActiveIndex(i);
            }}
            className="w-14 h-14 rounded-lg overflow-hidden border border-slate-850 hover:border-yellow-500/80 cursor-zoom-in transition flex-shrink-0"
            title="Натисніть для перегляду у повному розмірі"
          >
            <img
              src={url}
              alt={`maint-photo-${i}`}
              className="w-full h-full object-cover"
            />
          </div>
        ))}
      </div>
    );
  };

  // Допоміжна функція: рахує календарну дату "сьогодні + daysLeft"
  const getFutureDate = (daysLeft: number): string => {
    const d = new Date();
    d.setDate(d.getDate() + daysLeft);
    return formatDate(d.toISOString());
  };

  // Розрахунок жорсткої дати ATEQ від дати виробництва
  const getAteqDeadlineInfo = (car: CarStatus) => {
    const completedCycles = car.ateq_count || 0;
    const nextCycle = completedCycles + 1;
    const targetDaysFromProduction = nextCycle * 90;

    const targetDate = new Date(car.production_date);
    targetDate.setDate(targetDate.getDate() + targetDaysFromProduction + 1);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    targetDate.setHours(0, 0, 0, 0);

    const diffTime = targetDate.getTime() - today.getTime();
    const daysLeft = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    return {
      daysLeft,
      dateIso: targetDate.toISOString().slice(0, 10),
      cycleName: `LTSM ${targetDaysFromProduction}`,
    };
  };

  const isAteqRegulationActive = (car: CarStatus): boolean => {
    if (car.powertrain_type === "FULL_HYBRID") return true;
    return (car.ateq_count || 0) < 4;
  };

  const isProblemCar = (car: CarStatus): boolean => {
    if (car.is_sold) return false;
    if (car.ice_battery_replacement_needed) return true;

    if (isAteqRegulationActive(car)) {
      const ateqInfo = getAteqDeadlineInfo(car);
      if (ateqInfo.daysLeft < 2) return true;
    }

    if (car.storage_location_name !== "Склад") {
      if (showroomChargePolicy === "weekly") {
        const showroomDaysLeft = 7 - car.days_since_last_showroom_charger;
        if (showroomDaysLeft <= 1) return true;
      }

      let specificLimit = 7;
      let hasSpecificTask = false;
      if (car.powertrain_type === "MICRO_HYBRID") {
        hasSpecificTask = true;
        specificLimit = 7;
      } else if (car.powertrain_type === "MILD_HYBRID") {
        hasSpecificTask = true;
        specificLimit = 30;
      }
      if (hasSpecificTask) {
        const specificDaysLeft = specificLimit - car.days_since_last_specific;
        if (specificDaysLeft <= 1) return true;
      }
    }

    return false;
  };

  const getFutureDateIso = (daysLeft: number): string => {
    const d = new Date();
    d.setDate(d.getDate() + daysLeft);
    return d.toISOString().slice(0, 10);
  };

  const computeCarEvents = (
    car: CarStatus,
  ): { dateIso: string; label: string }[] => {
    if (car.is_sold) return [];
    const events: { dateIso: string; label: string }[] = [];

    if (isAteqRegulationActive(car)) {
      const ateqInfo = getAteqDeadlineInfo(car);
      const ateqLabel =
        car.powertrain_type === "FULL_HYBRID"
          ? `Зарядка ATEQ (${ateqInfo.cycleName}) + Тягова батарея`
          : `Зарядка ATEQ (${ateqInfo.cycleName})`;
      events.push({ dateIso: ateqInfo.dateIso, label: ateqLabel });
    }

    if (car.storage_location_name !== "Склад") {
      if (showroomChargePolicy === "weekly") {
        const showroomDaysLeft = 7 - car.days_since_last_showroom_charger;
        events.push({
          dateIso: getFutureDateIso(showroomDaysLeft),
          label: "Зарядка 12А (Шоурум)",
        });
      }

      let specificLimit = 7;
      let specificTaskName = "";
      let hasSpecificTask = false;
      if (car.powertrain_type === "MICRO_HYBRID") {
        hasSpecificTask = true;
        specificLimit = 7;
        specificTaskName = "CLIP/ADT замикання реле + 3г зарядки";
      } else if (car.powertrain_type === "MILD_HYBRID") {
        hasSpecificTask = true;
        specificLimit = 30;
        specificTaskName = "Переміщення + CLIP Cotech + 40хв двигун";
      }
      if (hasSpecificTask) {
        const specificDaysLeft = specificLimit - car.days_since_last_specific;
        events.push({
          dateIso: getFutureDateIso(specificDaysLeft),
          label: specificTaskName,
        });
      }
    }

    return events;
  };

  const carHasEventOnDate = (car: CarStatus, dateIso: string): boolean => {
    return computeCarEvents(car).some((ev) => ev.dateIso === dateIso);
  };

  const getRegimeStatus = (car: CarStatus) => {
    if (car.is_sold) return null;

    const ateqRegulationActive = isAteqRegulationActive(car);
    let ateqStatusColor = "text-emerald-400";
    let ateqText = "";

    if (ateqRegulationActive) {
      const ateqInfo = getAteqDeadlineInfo(car);
      const ateqLabel =
        car.powertrain_type === "FULL_HYBRID"
          ? `ATEQ (${ateqInfo.cycleName}) + Тягова АКБ`
          : `Зарядка ATEQ (${ateqInfo.cycleName})`;

      ateqText = `${ateqLabel}: залишилось ${ateqInfo.daysLeft} дн. (${formatDate(ateqInfo.dateIso)})`;

      if (ateqInfo.daysLeft <= 0) {
        ateqStatusColor = "text-red-500 font-bold animate-pulse";
        ateqText = `${ateqLabel}: ПРОСТРОЧЕНО на ${Math.abs(ateqInfo.daysLeft)} дн.! (з ${formatDate(ateqInfo.dateIso)})`;
      } else if (ateqInfo.daysLeft < 14) {
        ateqStatusColor = "text-yellow-500 font-semibold";
        ateqText = `${ateqLabel}: залишилось ${ateqInfo.daysLeft} дн. (Терміново, до ${formatDate(ateqInfo.dateIso)})`;
      }
    }

    if (car.storage_location_name === "Склад") {
      return (
        <div className="mt-4 pt-3 border-t border-slate-900 space-y-2 text-xs">
          {ateqRegulationActive && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-2">
              <span className="text-slate-500 sm:w-32 sm:flex-shrink-0">
                Регламент ATEQ:
              </span>
              <span className={ateqStatusColor}>{ateqText}</span>
            </div>
          )}
        </div>
      );
    }

    let specificLimit = 7;
    let specificTaskName = "";
    let hasSpecificTask = false;

    if (car.powertrain_type === "MICRO_HYBRID") {
      hasSpecificTask = true;
      specificLimit = 7;
      specificTaskName = "CLIP/ADT замикання реле + 3г зарядки";
    } else if (car.powertrain_type === "MILD_HYBRID") {
      hasSpecificTask = true;
      specificLimit = 30;
      specificTaskName = "Переміщення + CLIP Cotech + 40хв двигун";
    }

    let showroomWidget = null;
    if (showroomChargePolicy === "weekly") {
      const showroomDaysLeft = 7 - car.days_since_last_showroom_charger;
      let showroomStatusColor = "text-emerald-400";
      let showroomText = `Зарядка 12А (Шоурум): залишилось ${showroomDaysLeft} дн. (${getFutureDate(showroomDaysLeft)})`;

      if (showroomDaysLeft <= 0) {
        showroomStatusColor = "text-red-500 font-bold animate-pulse";
        showroomText = `Зарядка 12А (Шоурум): ПРОСТРОЧЕНО на ${Math.abs(showroomDaysLeft)} дн.! (з ${getFutureDate(showroomDaysLeft)})`;
      } else if (showroomDaysLeft < 2) {
        showroomStatusColor = "text-yellow-500 font-semibold";
        showroomText = `Зарядка 12А (Шоурум): залишилось ${showroomDaysLeft} дн. (Терміново, до ${getFutureDate(showroomDaysLeft)})`;
      }

      showroomWidget = (
        <div className="flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-2">
          <span className="text-slate-500 sm:w-32 sm:flex-shrink-0">
            Шоурум запуск:
          </span>
          <span className={showroomStatusColor}>{showroomText}</span>
        </div>
      );
    }

    let specificWidget = null;
    if (hasSpecificTask) {
      const specificDaysLeft = specificLimit - car.days_since_last_specific;
      let specStatusColor = "text-emerald-400";
      let specText = `${specificTaskName}: залишилось ${specificDaysLeft} дн. (${getFutureDate(specificDaysLeft)})`;

      if (specificDaysLeft <= 0) {
        specStatusColor = "text-red-500 font-bold animate-pulse";
        specText = `${specificTaskName}: ПРОСТРОЧЕНО на ${Math.abs(specificDaysLeft)} дн.! (з ${getFutureDate(specificDaysLeft)})`;
      } else if (specificDaysLeft < 3) {
        specStatusColor = "text-yellow-500 font-semibold";
        specText = `${specificTaskName}: залишилось ${specificDaysLeft} дн. (Терміново, до ${getFutureDate(specificDaysLeft)})`;
      }

      specificWidget = (
        <div className="flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-2">
          <span className="text-slate-500 sm:w-32 sm:flex-shrink-0">
            Спец. регламент:
          </span>
          <span className={specStatusColor}>{specText}</span>
        </div>
      );
    }

    return (
      <div className="mt-4 pt-3 border-t border-slate-900 space-y-2 text-xs">
        {ateqRegulationActive && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-2">
            <span className="text-slate-500 sm:w-32 sm:flex-shrink-0">
              Регламент ATEQ:
            </span>
            <span className={ateqStatusColor}>{ateqText}</span>
          </div>
        )}
        {showroomWidget}
        {specificWidget}
      </div>
    );
  };

  const handleExportLtsmJournal = async () => {
    try {
      setIsLtsmExporting(true);

      const carIds = cars.map((c) => c.id);
      if (carIds.length === 0) {
        alert("Немає авто в базі даних для формування журналу.");
        return;
      }

      const { data, error } = await supabase
        .from("maintenance_logs")
        .select(
          `
          id,
          car_id,
          procedure_type,
          performed_at,
          performed_by,
          location_id,
          locations(name)
        `,
        )
        .in("car_id", carIds)
        .in("procedure_type", ["COMMON_3M_ATEQ", "FULL_3M_TRACTION"])
        .order("performed_at", { ascending: true });

      if (error) throw error;

      const logsByCarId: Record<string, MaintenanceLog[]> = {};
      (data || []).forEach((log: any) => {
        const formatted: MaintenanceLog = {
          id: log.id,
          procedure_type: log.procedure_type,
          performed_at: log.performed_at,
          performed_by: log.performed_by,
          photo_url: null,
          notes: null,
          location_id: log.location_id,
          location_name: log.locations?.name || "-",
        };
        if (!logsByCarId[log.car_id]) logsByCarId[log.car_id] = [];
        logsByCarId[log.car_id].push(formatted);
      });

      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet("LTSM", {
        pageSetup: {
          orientation: "landscape",
          fitToPage: true,
          fitToWidth: 1,
          fitToHeight: 0,
        },
      });

      const rows = cars.map((car) => {
        const ateqLogs = logsByCarId[car.id] || [];
        const storageLocation = car.is_sold
          ? "Продано"
          : car.storage_location_name;

        const getDoneValueForIndex = (idx: number) => {
          const log = ateqLogs[idx];
          if (!log) return "";
          const dateFormatted = formatDate(log.performed_at);
          if (log.location_name === "Автологістика") {
            return `${dateFormatted} (А)`;
          }
          return dateFormatted;
        };

        return {
          vin: car.vin,
          model: car.model_name,
          prodDate: formatDate(car.production_date),
          age: Number(car.age_in_days) || 0,
          receptionDate: formatDate(car.reception_date),
          location: storageLocation,
          p90: formatDate(addDaysToDate(car.production_date, 90)),
          d90: getDoneValueForIndex(0),
          p180: formatDate(addDaysToDate(car.production_date, 180)),
          d180: getDoneValueForIndex(1),
          p270: formatDate(addDaysToDate(car.production_date, 270)),
          d270: getDoneValueForIndex(2),
          p360: formatDate(addDaysToDate(car.production_date, 360)),
          d360: getDoneValueForIndex(3),
          saleDate:
            car.is_sold && car.sale_date ? formatDate(car.sale_date) : "",
        };
      });

      worksheet.addRow([
        "VIN",
        "МОДЕЛЬ",
        "ДАТА ВИРОБНИЦТВА",
        "ВІК АВТО (днів)",
        "ПРИЙНЯТО НА СКЛАД",
        "МІСЦЕ ЗБЕРІГАННЯ",
        "90 план",
        "90 факт",
        "180 план",
        "180 факт",
        "270 план",
        "270 факт",
        "360 план",
        "360 факт",
        "АВТО ПРОДАНО",
      ]);

      rows.forEach((r) => {
        worksheet.addRow([
          r.vin,
          r.model,
          r.prodDate,
          r.age,
          r.receptionDate,
          r.location,
          r.p90,
          r.d90,
          r.p180,
          r.d180,
          r.p270,
          r.d270,
          r.p360,
          r.d360,
          r.saleDate,
        ]);
      });

      const headerRow = worksheet.getRow(1);
      headerRow.height = 28;
      headerRow.eachCell((cell) => {
        cell.font = {
          name: "Calibri",
          size: 11,
          bold: true,
          color: { argb: "000000" },
        };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFC000" },
        };
        cell.alignment = {
          vertical: "middle",
          horizontal: "center",
          wrapText: true,
        };
        cell.border = {
          top: { style: "thin", color: { argb: "BFBFBF" } },
          left: { style: "thin", color: { argb: "BFBFBF" } },
          bottom: { style: "thin", color: { argb: "BFBFBF" } },
          right: { style: "thin", color: { argb: "BFBFBF" } },
        };
      });

      worksheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;

        row.height = 22;
        row.eachCell((cell, colNumber) => {
          cell.font = { name: "Calibri", size: 10 };
          cell.alignment = { vertical: "middle", horizontal: "center" };

          if (colNumber === 1 || colNumber === 2 || colNumber === 6) {
            cell.alignment = {
              vertical: "middle",
              horizontal: "left",
              wrapText: false,
            };
          }

          cell.border = {
            top: { style: "thin", color: { argb: "D9D9D9" } },
            left: { style: "thin", color: { argb: "D9D9D9" } },
            bottom: { style: "thin", color: { argb: "D9D9D9" } },
            right: { style: "thin", color: { argb: "D9D9D9" } },
          };

          const isDoneColumn = [8, 10, 12, 14].includes(colNumber);
          if (isDoneColumn && cell.value && String(cell.value).trim() !== "") {
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "C6EFCE" },
            };
            cell.font = {
              name: "Calibri",
              size: 10,
              color: { argb: "006100" },
              bold: true,
            };
          }

          const locationCell = row.getCell(6).value;
          if (locationCell === "Продано" && colNumber === 6) {
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "D9D9D9" },
            };
          }
        });
      });

      worksheet.columns.forEach((column) => {
        let maxLength = 10;
        column.eachCell?.({ includeEmpty: true }, (cell) => {
          const columnValue = cell.value ? String(cell.value) : "";
          if (columnValue.length > maxLength) {
            maxLength = columnValue.length;
          }
        });
        column.width = Math.max(maxLength + 3, 12);
      });

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });

      const todayStr = new Date().toISOString().slice(0, 10);
      saveAs(blob, `Журнал_LTSM_${todayStr}.xlsx`);
    } catch (e) {
      console.error("Помилка формування журналу LTSM:", e);
      alert("Не вдалося сформувати журнал LTSM.");
    } finally {
      setIsLtsmExporting(false);
    }
  };

  const filteredCars = cars.filter((car) => {
    if (statusFilter === "in-stock" && car.is_sold) return false;
    if (statusFilter === "sold" && !car.is_sold) return false;
    if (
      statusFilter !== "sold" &&
      locationFilter !== "all" &&
      car.storage_location_name !== locationFilter
    )
      return false;
    if (
      vinSearch.trim() !== "" &&
      !car.vin.toUpperCase().includes(vinSearch.toUpperCase().trim())
    )
      return false;
    if (powertrainFilter !== "all" && car.powertrain_type !== powertrainFilter)
      return false;
    if (modelFilter !== "all" && car.model_id !== modelFilter) return false;
    if (problemFilter === "problem" && !isProblemCar(car)) return false;
    if (calendarSelectedDate && !carHasEventOnDate(car, calendarSelectedDate))
      return false;

    const targetDateStr =
      dateFilterTarget === "production"
        ? car.production_date
        : car.reception_date;
    if (targetDateStr && datePreset !== "all") {
      const targetDate = new Date(targetDateStr);
      const today = new Date();

      if (datePreset === "month") {
        const oneMonthAgo = new Date();
        oneMonthAgo.setMonth(today.getMonth() - 1);
        if (targetDate < oneMonthAgo) return false;
      } else if (datePreset === "year") {
        const oneYearAgo = new Date();
        oneYearAgo.setFullYear(today.getFullYear() - 1);
        if (targetDate < oneYearAgo) return false;
      } else if (datePreset === "custom") {
        if (startDate) {
          const start = new Date(startDate);
          if (targetDate < start) return false;
        }
        if (endDate) {
          const end = new Date(endDate);
          if (targetDate > end) return false;
        }
      }
    }

    return true;
  });

  const handleResetAllFilters = () => {
    setStatusFilter("in-stock");
    setLocationFilter("all");
    setPowertrainFilter("all");
    setModelFilter("all");
    setVinSearch("");
    setProblemFilter("all");
    setCalendarSelectedDate(null);
    setDatePreset("all");
    setStartDate("");
    setEndDate("");
  };

  const handleCloseLightbox = () => {
    setLightboxActiveIndex(-1);
    setLightboxPhotos([]);
  };

  const calendarEventsMap: Record<string, number> = {};
  cars.forEach((car) => {
    computeCarEvents(car).forEach((ev) => {
      calendarEventsMap[ev.dateIso] = (calendarEventsMap[ev.dateIso] || 0) + 1;
    });
  });

  const getCalendarGrid = (monthDate: Date): (Date | null)[] => {
    const year = monthDate.getFullYear();
    const month = monthDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startOffset = (firstDay.getDay() + 6) % 7;

    const days: (Date | null)[] = [];
    for (let i = 0; i < startOffset; i++) days.push(null);
    for (let d = 1; d <= lastDay.getDate(); d++)
      days.push(new Date(year, month, d));
    return days;
  };

  const toIsoDate = (d: Date): string => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };

  // Перевірка стану авторизації перед рендерингом дашборду
  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-slate-900 text-slate-400 flex items-center justify-center">
        Перевірка авторизації...
      </div>
    );
  }

  if (!session) {
    return <Auth />;
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 p-4 md:p-6 print:bg-white print:text-black">
      {/* СТИЛЬНИЙ ТЕМНИЙ SCROLLBAR */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
        ::-webkit-scrollbar {
          width: 8px;
          height: 8px;
        }
        ::-webkit-scrollbar-track {
          background: #090d16; 
          border-radius: 8px;
        }
        ::-webkit-scrollbar-thumb {
          background: #1e293b; 
          border-radius: 8px;
          border: 2px solid #090d16;
        }
        ::-webkit-scrollbar-thumb:hover {
          background: #eab308; 
        }
      `,
        }}
      />

      {/* ПАНЕЛЬ ДЛЯ ГЕНЕРАЦІЇ PDF (Бланки 1–3, рендериться поза екраном) */}
      <PrintArea printJob={printJob} />

      {/* ОСНОВНИЙ ДОДАТОК (no-print) */}
      <div className="no-print">
        <header className="max-w-7xl mx-auto mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-800 pb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-yellow-500">
              Battery Control Manager (Public)
            </h1>
            <p className="text-slate-400 text-sm mt-1">
              Контроль стану акумуляторів автомобілів на складі
            </p>
          </div>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 w-full sm:w-auto items-center">
            <button
              onClick={handleOpenAddModal}
              className="bg-yellow-500 hover:bg-yellow-600 text-slate-950 font-bold px-4 py-2.5 rounded-lg text-sm transition active:scale-95 text-center flex-shrink-0"
            >
              + Додати авто
            </button>

            {/* КНОПКА НАЛАШТУВАНЬ */}
            <button
              onClick={() => setIsSettingsModalOpen(true)}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold px-4 py-2.5 rounded-lg text-sm border border-slate-700 transition active:scale-95 text-center flex-shrink-0"
            >
              ⚙️ Налаштування
            </button>

            <button
              onClick={fetchCars}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold px-4 py-2.5 rounded-lg text-sm border border-slate-700 transition active:scale-95 text-center flex-shrink-0"
            >
              🔄 Оновити дані
            </button>

            {/* Кнопка виходу з аккаунту */}
            <button
              onClick={() => supabase.auth.signOut()}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold px-4 py-2.5 rounded-lg text-sm border border-slate-700 transition active:scale-95 text-center flex-shrink-0"
              title="Вийти з системи"
            >
              🚪 Вийти
            </button>
          </div>
        </header>

        {/* НОВИЙ ГЛОБАЛЬНИЙ ПЕРЕМИКАЧ ПОЛІТИКИ ЗАРЯДКИ ШОУРУМУ */}
        <div className="flex flex-col md:flex-row md:items-center gap-3 bg-slate-950 p-4 rounded-xl border border-slate-800 mb-6 max-w-7xl mx-auto">
          <span className="text-xs font-bold text-yellow-500 uppercase tracking-wider">
            Тип зарядки авто у салоні:
          </span>
          <div className="inline-flex rounded-lg bg-slate-900 p-1 border border-slate-850">
            <button
              onClick={() => handlePolicyChange("constant")}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${
                showroomChargePolicy === "constant"
                  ? "bg-yellow-500 text-slate-950 shadow font-semibold"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              🔌 Постійне підключення до Showroom Charger 12A
            </button>
            <button
              onClick={() => handlePolicyChange("weekly")}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${
                showroomChargePolicy === "weekly"
                  ? "bg-yellow-500 text-slate-950 shadow font-semibold"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              📅 Один раз на тиждень
            </button>
          </div>
          <p className="text-[10px] text-slate-500 md:ml-auto">
            {showroomChargePolicy === "constant"
              ? "При постійному підключенні щотижневий контроль 12В АКБ в салоні вимкнено."
              : "Ввімкнено обов’язковий щотижневий контроль та нагадування для всіх авто в салоні."}
          </p>
        </div>

        {/* Складна панель розширеної фільтрації */}
        <section className="max-w-7xl mx-auto mb-8 bg-slate-950 p-5 rounded-xl border border-slate-800 flex flex-col gap-5">
          {/* Рядок 1: Наявність, Локації та Пошук за VIN */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
            {/* Наявність */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">
                Наявність:
              </span>
              <div className="flex w-full max-w-xl rounded-lg bg-slate-900 p-1 border border-slate-850 h-[38px] items-center">
                {[
                  ["in-stock", "В наявності"],
                  ["sold", "Продано"],
                  ["all", "Всі"],
                ].map(([val, label]) => (
                  <button
                    key={val}
                    onClick={() => {
                      setStatusFilter(val as any);
                      setLocationFilter("all");
                    }}
                    className={`flex-1 px-1 py-1 rounded-md text-[10px] sm:text-xs font-medium transition text-center whitespace-nowrap truncate ${
                      statusFilter === val
                        ? "bg-yellow-500 text-slate-950 shadow font-semibold"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Місце зберігання */}
            {statusFilter !== "sold" && (
              <div className="flex flex-col gap-1.5">
                <span className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">
                  Місце зберігання:
                </span>
                <div className="flex w-full max-w-xl rounded-lg bg-slate-900 p-1 border border-slate-850 h-[38px] items-center">
                  {["all", "Салон", "Склад", "Автологістика"].map((loc) => (
                    <button
                      key={loc}
                      onClick={() => setLocationFilter(loc)}
                      className={`flex-1 px-1 py-1 rounded-md text-[10px] sm:text-xs font-medium transition text-center whitespace-nowrap truncate ${
                        locationFilter === loc
                          ? "bg-yellow-500 text-slate-950 shadow font-semibold"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      {loc === "all" ? "Всі локації" : loc}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Fuzzy пошук по VIN */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">
                Пошук за VIN-кодом (частковий збіг):
              </span>
              <input
                type="text"
                value={vinSearch}
                onChange={(e) => setVinSearch(e.target.value)}
                placeholder="Введіть частину VIN (наприклад, 88)..."
                className="w-full bg-slate-900 border border-slate-850 rounded-lg px-3 h-[38px] text-sm text-slate-200 placeholder-slate-650 focus:border-yellow-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Рядок 2: Фільтр по типу двигуна та Моделям */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-slate-900/50 pt-4 items-end">
            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">
                Тип двигуна:
              </span>
              <div className="flex w-full rounded-lg bg-slate-900 p-1 border border-slate-850 h-[38px] items-center">
                {[
                  ["all", "Всі"],
                  ["ICE", "ICE"],
                  ["MICRO_HYBRID", "Micro Hybrid"],
                  ["MILD_HYBRID", "Mild Hybrid"],
                  ["FULL_HYBRID", "Full Hybrid"],
                ].map(([val, label]) => (
                  <button
                    key={val}
                    onClick={() => setPowertrainFilter(val)}
                    className={`flex-1 px-1 py-1 rounded-md text-[9px] sm:text-xs font-medium transition text-center whitespace-nowrap truncate ${
                      powertrainFilter === val
                        ? "bg-yellow-500 text-slate-950 shadow font-semibold"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">
                Модель автомобіля:
              </span>
              <select
                value={modelFilter}
                onChange={(e) => setModelFilter(e.target.value)}
                className="bg-slate-900 border border-slate-850 text-slate-300 text-xs rounded-lg px-3 h-[38px] w-full focus:border-yellow-500 focus:outline-none"
              >
                <option value="all">Всі моделі авто</option>
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">
                Стан обслуговування:
              </span>
              <div className="flex w-full rounded-lg bg-slate-900 p-1 border border-slate-850 h-[38px] items-center">
                {[
                  ["all", "Всі авто"],
                  ["problem", "🔴 Вимагають уваги"],
                ].map(([val, label]) => (
                  <button
                    key={val}
                    onClick={() => setProblemFilter(val as "all" | "problem")}
                    className={`flex-1 px-1 py-1 rounded-md text-[9px] sm:text-xs font-medium transition text-center whitespace-nowrap truncate ${
                      problemFilter === val
                        ? "bg-yellow-500 text-slate-950 shadow font-semibold"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* КОНТЕЙНЕР ДЛЯ ЧАСОВОГО ФІЛЬТРА + КАЛЕНДАРЯ */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-end border-t border-slate-900/50 pt-4">
            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">
                Шукати по даті:
              </span>
              <div className="inline-flex rounded-lg bg-slate-900 p-1 border border-slate-850 self-start h-10 items-center w-full">
                <button
                  onClick={() => setDateFilterTarget("production")}
                  className={`flex-1 px-3 py-1.5 rounded-md text-xs font-medium transition text-center ${
                    dateFilterTarget === "production"
                      ? "bg-slate-800 text-yellow-500 shadow font-semibold"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Виробництва
                </button>
                <button
                  onClick={() => setDateFilterTarget("reception")}
                  className={`flex-1 px-3 py-1.5 rounded-md text-xs font-medium transition text-center ${
                    dateFilterTarget === "reception"
                      ? "bg-slate-800 text-yellow-500 shadow font-semibold"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Надходження
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">
                Період:
              </span>
              <div className="flex w-full rounded-lg bg-slate-900 p-1 border border-slate-850 h-10 items-center">
                {[
                  ["all", "Весь час"],
                  ["month", "Ост. місяць"],
                  ["year", "Ост. рік"],
                  ["custom", "Свій період"],
                ].map(([val, label]) => (
                  <button
                    key={val}
                    onClick={() => setDatePreset(val as any)}
                    className={`flex-1 px-1 py-1 rounded-md text-[10px] sm:text-xs font-medium transition text-center whitespace-nowrap truncate ${
                      datePreset === val
                        ? "bg-slate-800 text-yellow-500 shadow font-semibold"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">
                Календар подій:
              </span>
              <div className="relative h-10 flex items-center">
                <button
                  onClick={() => setIsCalendarOpen((prev) => !prev)}
                  className={`w-full h-10 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 border ${
                    calendarSelectedDate
                      ? "bg-yellow-500 text-slate-950 border-yellow-500 font-bold shadow"
                      : "bg-slate-900 text-slate-300 hover:text-yellow-500 border-slate-850"
                  }`}
                >
                  📅 Календар подій
                  {calendarSelectedDate
                    ? ` (${formatDate(calendarSelectedDate)})`
                    : ""}
                </button>

                {isCalendarOpen && (
                  <div className="absolute z-40 bottom-12 left-0 bg-slate-900 border border-slate-800 rounded-xl shadow-2xl p-4 w-[300px]">
                    <div className="flex justify-between items-center mb-3">
                      <button
                        onClick={() =>
                          setCalendarMonth(
                            new Date(
                              calendarMonth.getFullYear(),
                              calendarMonth.getMonth() - 1,
                              1,
                            ),
                          )
                        }
                        className="text-slate-400 hover:text-yellow-500 px-2 py-1 rounded transition"
                      >
                        ◀
                      </button>
                      <span className="text-sm font-bold text-white">
                        {calendarMonth.toLocaleDateString("uk-UA", {
                          month: "long",
                          year: "numeric",
                        })}
                      </span>
                      <button
                        onClick={() =>
                          setCalendarMonth(
                            new Date(
                              calendarMonth.getFullYear(),
                              calendarMonth.getMonth() + 1,
                              1,
                            ),
                          )
                        }
                        className="text-slate-400 hover:text-yellow-500 px-2 py-1 rounded transition"
                      >
                        ▶
                      </button>
                    </div>

                    <div className="grid grid-cols-7 gap-1 text-[10px] text-slate-500 font-bold uppercase mb-1 text-center">
                      {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Нд"].map((d) => (
                        <div key={d}>{d}</div>
                      ))}
                    </div>

                    <div className="grid grid-cols-7 gap-1">
                      {getCalendarGrid(calendarMonth).map((day, idx) => {
                        if (!day) return <div key={`empty-${idx}`} />;
                        const iso = toIsoDate(day);
                        const eventCount = calendarEventsMap[iso] || 0;
                        const isSelected = calendarSelectedDate === iso;
                        const isToday = toIsoDate(new Date()) === iso;

                        return (
                          <button
                            key={iso}
                            onClick={() => {
                              setCalendarSelectedDate(isSelected ? null : iso);
                              setIsCalendarOpen(false);
                            }}
                            className={`relative aspect-square rounded-md text-xs flex items-center justify-center transition ${
                              isSelected
                                ? "bg-yellow-500 text-slate-950 font-bold"
                                : eventCount > 0
                                  ? "bg-red-950/40 text-red-400 font-semibold hover:bg-red-950/60"
                                  : "text-slate-400 hover:bg-slate-800"
                            } ${isToday && !isSelected ? "ring-1 ring-yellow-500/60" : ""}`}
                          >
                            {day.getDate()}
                            {eventCount > 0 && !isSelected && (
                              <span className="absolute bottom-0.5 right-0.5 bg-red-500 text-white text-[8px] rounded-full w-3.5 h-3.5 flex items-center justify-center leading-none">
                                {eventCount > 9 ? "9+" : eventCount}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {calendarSelectedDate && (
                      <button
                        onClick={() => {
                          setCalendarSelectedDate(null);
                          setIsCalendarOpen(false);
                        }}
                        className="mt-3 w-full text-center text-xs text-slate-400 hover:text-yellow-500 transition py-1.5 border-t border-slate-800"
                      >
                        ✕ Скинути вибір дати
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              {datePreset === "custom" ? (
                <div className="grid grid-cols-2 gap-2 w-full animate-fade-in h-10 items-end">
                  <div className="flex flex-col gap-1">
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="bg-slate-900 border border-slate-850 text-slate-300 text-xs rounded-lg px-2.5 h-10 font-mono focus:border-yellow-500 focus:outline-none"
                      placeholder="З дати"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="bg-slate-900 border border-slate-850 text-slate-300 text-xs rounded-lg px-2.5 h-10 font-mono focus:border-yellow-500 focus:outline-none"
                      placeholder="По дату"
                    />
                  </div>
                </div>
              ) : (
                <div className="hidden lg:block h-10" />
              )}
            </div>
          </div>

          <div className="border-t border-slate-900/50 pt-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <span className="text-xs text-slate-500">
              Знайдено автомобілів за фільтрами:{" "}
              <span className="text-yellow-500 font-bold font-mono">
                {filteredCars.length}
              </span>
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={handleExportLtsmJournal}
                disabled={isLtsmExporting}
                className="px-4 h-10 rounded-lg text-xs font-semibold bg-slate-900 text-slate-300 hover:text-yellow-500 border border-slate-850 transition flex items-center justify-center gap-1.5 disabled:opacity-50 active:scale-95 shadow-md"
              >
                {isLtsmExporting ? "⏳ Формування..." : "📊 Журнал LTSM"}
              </button>

              <div className="inline-flex rounded-lg bg-slate-900 p-1 border border-slate-850 h-10 items-center">
                <button
                  onClick={() => setViewMode("grid")}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition flex items-center gap-1 ${
                    viewMode === "grid"
                      ? "bg-yellow-500 text-slate-950 shadow font-semibold"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  ⊞ Плитка
                </button>
                <button
                  onClick={() => setViewMode("list")}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition flex items-center gap-1 ${
                    viewMode === "list"
                      ? "bg-yellow-500 text-slate-950 shadow font-semibold"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  ☰ Список
                </button>
              </div>

              <button
                onClick={handleResetAllFilters}
                className="h-10 px-4 rounded-lg text-xs font-semibold text-slate-400 hover:text-yellow-500 transition duration-150 flex items-center justify-center gap-1.5 active:scale-95 border border-slate-850 bg-slate-900/40"
              >
                🔄 Скинути всі фільтри
              </button>
            </div>
          </div>
        </section>

        {/* Список машин */}
        <main className="max-w-7xl mx-auto">
          {loading ? (
            <div className="text-center py-20 text-slate-400">
              Завантаження даних...
            </div>
          ) : filteredCars.length === 0 ? (
            <div className="text-center py-20 text-slate-400 bg-slate-950 rounded-xl border border-slate-800">
              Автомобілів із вибраними фільтрами не знайдено. Спробуйте скинути
              фільтри.
            </div>
          ) : (
            <div
              className={
                viewMode === "grid"
                  ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
                  : "flex flex-col gap-4"
              }
            >
              {filteredCars.map((car) => (
                <div
                  key={car.id}
                  className={`rounded-xl border p-5 transition relative flex flex-col justify-between ${
                    car.is_sold
                      ? "border-slate-850 bg-slate-950/40 opacity-70"
                      : car.ice_battery_replacement_needed
                        ? "border-red-500 bg-slate-950 shadow-lg shadow-red-500/5"
                        : "border-slate-800 bg-slate-950 hover:border-slate-750"
                  }`}
                >
                  <div>
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h2 className="text-xl font-bold text-white flex items-center gap-2 flex-wrap">
                          {car.model_name}
                          {car.is_sold && (
                            <span className="text-[10px] bg-slate-800 text-slate-400 px-2 py-0.5 rounded font-mono uppercase tracking-wider">
                              Продано
                            </span>
                          )}
                        </h2>
                        <p className="text-xs text-slate-500 font-mono mt-0.5">
                          {car.vin}
                        </p>
                      </div>
                      <span className="bg-slate-900 text-yellow-500 text-xs px-2.5 py-1 rounded-md font-semibold border border-yellow-500/10">
                        {car.powertrain_type}
                      </span>
                    </div>

                    {viewMode === "list" ? (
                      <div className="grid grid-cols-1 sm:grid-cols-none sm:grid-flow-col sm:grid-rows-2 sm:auto-cols-fr gap-x-4 gap-y-1.5 sm:gap-y-1 text-sm border-t border-slate-900 pt-2 mt-1">
                        <div className="flex items-baseline gap-1.5 sm:whitespace-nowrap">
                          <span className="text-slate-500 font-semibold text-xs uppercase tracking-wider">
                            Дата виробництва:
                          </span>
                          <span className="font-medium text-slate-300 font-mono">
                            {formatDate(car.production_date)}
                          </span>
                        </div>
                        <div className="flex items-baseline gap-1.5 sm:whitespace-nowrap">
                          <span className="text-slate-500 font-semibold text-xs uppercase tracking-wider">
                            Прийнято на склад:
                          </span>
                          <span className="font-medium text-slate-300 font-mono">
                            {formatDate(car.reception_date)}
                          </span>
                        </div>

                        {!car.is_sold ? (
                          <>
                            <div className="flex items-baseline gap-1.5 sm:whitespace-nowrap">
                              <span className="text-slate-500 font-semibold text-xs uppercase tracking-wider">
                                Вік авто (днів):
                              </span>
                              <span className="font-medium text-slate-300">
                                {car.age_in_days} дн.
                              </span>
                            </div>
                            <div className="flex items-baseline gap-1.5 sm:whitespace-nowrap">
                              <span className="text-slate-500 font-semibold text-xs uppercase tracking-wider">
                                На складі (днів):
                              </span>
                              <span className="font-medium text-slate-300">
                                {car.days_on_warehouse} дн.
                              </span>
                            </div>
                            <div className="flex items-baseline gap-1.5 sm:whitespace-nowrap">
                              <span className="text-slate-500 font-semibold text-xs uppercase tracking-wider">
                                Поточна локація:
                              </span>
                              <span className="font-medium text-slate-300">
                                {car.storage_location_name}
                              </span>
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="flex items-baseline gap-1.5 sm:whitespace-nowrap">
                              <span className="text-slate-500 font-semibold text-xs uppercase tracking-wider">
                                Дата продажу:
                              </span>
                              <span className="font-medium text-emerald-500 font-mono">
                                {formatDate(car.sale_date)}
                              </span>
                            </div>
                            <div className="flex items-baseline gap-1.5 sm:whitespace-nowrap">
                              <span className="text-slate-500 font-semibold text-xs uppercase tracking-wider">
                                Вік на момент продажу:
                              </span>
                              <span className="font-medium text-slate-300">
                                {car.age_in_days} дн.
                              </span>
                            </div>
                          </>
                        )}

                        {car.client && (
                          <div className="flex items-baseline gap-1.5 sm:whitespace-nowrap">
                            <span className="text-slate-500 font-semibold text-xs uppercase tracking-wider">
                              Клієнт:
                            </span>
                            <span className="font-semibold text-yellow-600 uppercase tracking-wider">
                              {car.client}
                            </span>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2 text-sm border-t border-slate-900 pt-3">
                        <div className="flex justify-between">
                          <span className="text-slate-500">
                            Дата виробництва:
                          </span>
                          <span className="font-medium text-slate-300 font-mono">
                            {formatDate(car.production_date)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">
                            Прийнято на склад:
                          </span>
                          <span className="font-medium text-slate-300 font-mono">
                            {formatDate(car.reception_date)}
                          </span>
                        </div>

                        {!car.is_sold ? (
                          <>
                            <div className="flex justify-between">
                              <span className="text-slate-500">
                                Вік авто (днів):
                              </span>
                              <span className="font-medium text-slate-300">
                                {car.age_in_days} дн.
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-500">
                                На складі (днів):
                              </span>
                              <span className="font-medium text-slate-300">
                                {car.days_on_warehouse} дн.
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-500">
                                Поточна локація:
                              </span>
                              <span className="font-medium text-slate-300">
                                {car.storage_location_name}
                              </span>
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="flex justify-between">
                              <span className="text-slate-500">
                                Дата продажу:
                              </span>
                              <span className="font-medium text-emerald-500 font-mono">
                                {formatDate(car.sale_date)}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-500">
                                Вік на момент продажу:
                              </span>
                              <span className="font-medium text-slate-300">
                                {car.age_in_days} дн.
                              </span>
                            </div>
                          </>
                        )}

                        {car.client && (
                          <div className="flex justify-between border-t border-slate-900/50 pt-2 mt-2">
                            <span className="text-slate-500">Клієнт:</span>
                            <span className="font-semibold text-yellow-600 text-xs uppercase tracking-wider">
                              {car.client}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {getRegimeStatus(car)}
                  </div>

                  {car.ice_battery_replacement_needed && !car.is_sold && (
                    <div className="mt-4 bg-red-950/40 border border-red-500/30 text-red-400 p-3 rounded-lg text-xs font-semibold flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
                      УВАГА: Необхідна заміна АКБ! (Вік авто &gt; 12 міс.)
                    </div>
                  )}

                  {/* МАТРИЦЯ КНОПОК ДІЙ НА КАРТЦІ */}
                  <div
                    className={
                      viewMode === "grid"
                        ? "grid grid-cols-2 gap-2 border-t border-slate-900/40 pt-3 mt-4"
                        : "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-8 gap-2 border-t border-slate-900/40 pt-3 mt-4"
                    }
                  >
                    {/* Обслуговування / Архівний запис */}
                    {!car.is_sold ? (
                      <button
                        onClick={() => handleOpenMaintModal(car)}
                        className="flex-1 sm:flex-none bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold py-2 rounded-md transition flex items-center justify-center gap-1.5 border border-emerald-700 active:scale-95 h-9"
                      >
                        ⚡ Обслуговування
                      </button>
                    ) : (
                      <div className="bg-slate-900 text-slate-500 text-xs rounded-md flex items-center justify-center font-medium border border-slate-850 h-9">
                        Архівний запис
                      </div>
                    )}

                    <button
                      onClick={() => handleOpenHistoryModal(car)}
                      className="text-slate-400 hover:text-yellow-500 text-xs font-semibold bg-slate-900 hover:bg-slate-850 py-2 rounded-md transition flex items-center justify-center gap-1.5 border border-slate-800 active:scale-95 h-9"
                    >
                      📜 Історія
                    </button>

                    {/* Старі бланки */}
                    <button
                      onClick={() => handlePrintFromCard("checklist", car)}
                      className="text-slate-400 hover:text-yellow-500 text-xs font-semibold bg-slate-900 hover:bg-slate-850 py-2 rounded-md transition flex items-center justify-center gap-1.5 border border-slate-800 active:scale-95 h-9"
                    >
                      📄 Чек-лист
                    </button>
                    <button
                      onClick={() => handlePrintFromCard("charge_sheet", car)}
                      className="text-slate-400 hover:text-yellow-500 text-xs font-semibold bg-slate-900 hover:bg-slate-850 py-2 rounded-md transition flex items-center justify-center gap-1.5 border border-slate-800 active:scale-95 h-9"
                    >
                      📋 Картка зарядок
                    </button>

                    {/* НОВІ КНОПКИ: Заявка на ТО та Передпродажна перевірка */}
                    <button
                      onClick={() =>
                        handleOpenServiceModal(car)
                      } /* handlePrintFromCard('service_request', car)} */
                      className="text-slate-400 hover:text-yellow-500 text-xs font-semibold bg-slate-900 hover:bg-slate-850 py-2 rounded-md transition flex items-center justify-center gap-1.5 border border-slate-800 active:scale-95 h-9"
                    >
                      🔧 Заявка на ТО
                    </button>
                    <button
                      onClick={() => handleOpenPdiModal(car)}
                      className="text-slate-400 hover:text-yellow-500 text-xs font-semibold bg-slate-900 hover:bg-slate-850 py-2 rounded-md transition flex items-center justify-center gap-1.5 border border-slate-800 active:scale-95 h-9"
                    >
                      🔍 Передпродажна
                    </button>

                    {/* Редагування та Видалення авто */}
                    <button
                      onClick={() => handleOpenEditModal(car)}
                      className="text-slate-400 hover:text-yellow-500 text-xs font-semibold bg-slate-900 hover:bg-slate-850 py-2 rounded-md transition flex items-center justify-center gap-1.5 border border-slate-800 active:scale-95 h-9"
                    >
                      ✏️ Редагувати
                    </button>
                    <button
                      onClick={() => handleDeleteCar(car.id, car.vin)}
                      className="text-slate-500 hover:text-red-400 text-xs font-semibold bg-slate-900 hover:bg-slate-850 py-2 rounded-md transition flex items-center justify-center gap-1.5 border border-slate-800 active:scale-95 h-9"
                    >
                      🗑️ Видалити
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>

        <SettingsModal
          open={isSettingsModalOpen}
          onClose={() => setIsSettingsModalOpen(false)}
          onOpenExecutors={() => {
            setIsSettingsModalOpen(false);
            setIsExecutorsModalOpen(true);
          }}
          onOpenBackup={() => {
            setIsSettingsModalOpen(false);
            setIsBackupModalOpen(true);
          }}
          onOpenDealer={() => {
            setIsSettingsModalOpen(false);
            setIsDealerModalOpen(true);
          }}
        />
        <DealerSettingsModal
          open={isDealerModalOpen}
          initialName={dealerName}
          onClose={() => setIsDealerModalOpen(false)}
          onSaved={(name) => setDealerName(name)}
        />
        <PhotoBackupModal
          open={isBackupModalOpen}
          onClose={() => setIsBackupModalOpen(false)}
        />

        {/* МОДАЛЬНЕ ВІКНО: КЕРУВАННЯ СПІВРОБІТНИКАМИ */}
        {isExecutorsModalOpen && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex justify-center items-center p-4 z-50">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto shadow-2xl">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h2 className="text-xl font-bold text-white">
                    Керування співробітниками
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Додавання та перегляд списку виконавців робіт
                  </p>
                </div>
                <button
                  onClick={() => setIsExecutorsModalOpen(false)}
                  className="text-slate-400 hover:text-white transition text-lg"
                >
                  ✕
                </button>
              </div>

              {execFormError && (
                <div className="bg-red-950/40 border border-red-500/30 text-red-400 p-3 rounded-lg text-sm mb-4">
                  {execFormError}
                </div>
              )}

              <form
                onSubmit={handleAddExecutor}
                className="space-y-4 bg-slate-950 p-4 rounded-xl border border-slate-800 mb-6"
              >
                <h3 className="text-xs font-bold uppercase text-yellow-500 tracking-wider">
                  Додати нового співробітника
                </h3>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    ПІБ співробітника*
                  </label>
                  <input
                    type="text"
                    value={newExecName}
                    onChange={(e) => setNewExecName(e.target.value)}
                    placeholder="Наприклад: Іванов І.І."
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-white text-xs focus:border-yellow-500 focus:outline-none"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                      Посада
                    </label>
                    <input
                      type="text"
                      value={newExecPosition}
                      onChange={(e) => setNewExecPosition(e.target.value)}
                      placeholder="Менеджер / Механік"
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-white text-xs focus:border-yellow-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                      Телефон (10 цифр)
                    </label>
                    <input
                      type="text"
                      value={newExecPhone}
                      onChange={(e) => {
                        const numericOnly = e.target.value
                          .replace(/\D/g, "")
                          .slice(0, 10);
                        setNewExecPhone(numericOnly);
                      }}
                      placeholder="0970000000"
                      maxLength={10}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-white text-xs font-mono focus:border-yellow-500 focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={execSubmitting}
                  className="w-full bg-yellow-500 hover:bg-yellow-600 text-slate-950 font-bold py-2 rounded-lg text-xs transition disabled:opacity-50 mt-2"
                >
                  {execSubmitting ? "Додавання..." : "+ Зберегти співробітника"}
                </button>
              </form>

              <div>
                <h3 className="text-xs font-bold uppercase text-slate-400 tracking-wider mb-3">
                  Діючий список співробітників ({executors.length})
                </h3>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {executors.map((exec: any) => (
                    <div
                      key={exec.id}
                      className="bg-slate-950 p-3 rounded-lg border border-slate-800 flex justify-between items-center"
                    >
                      <div>
                        <div className="text-xs font-bold text-white">
                          {exec.name}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {exec.position || "Посада не вказана"}{" "}
                          {exec.phone ? `• ${exec.phone}` : ""}
                        </div>
                      </div>
                      <button
                        onClick={() => handleDeleteExecutor(exec.id, exec.name)}
                        className="text-slate-500 hover:text-red-400 text-xs px-2 py-1 rounded transition"
                        title="Видалити"
                      >
                        🗑️
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-t border-slate-800 pt-4 mt-6 flex justify-end">
                <button
                  onClick={() => setIsExecutorsModalOpen(false)}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-5 py-2 rounded-lg text-xs font-semibold transition"
                >
                  Закрити вікно
                </button>
              </div>
            </div>
          </div>
        )}

        {/* МОДАЛЬНЕ ВІКНО: Налаштування Заявки на ТО перед друком */}
        {isServiceModalOpen && serviceCar && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex justify-center items-center p-4 z-50">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4">
              <div className="flex justify-between items-center mb-2">
                <h2 className="text-xl font-bold text-white">
                  Параметри заявки на ТО
                </h2>
                <button
                  onClick={() => setIsServiceModalOpen(false)}
                  className="text-slate-400 hover:text-white"
                >
                  ✕
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1">
                  Перелік робіт
                </label>
                <select
                  value={serviceWorkText}
                  onChange={(e) => setServiceWorkText(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white text-xs focus:border-yellow-500 focus:outline-none"
                >
                  {/* Динамічний варіант під конкретний двигун авто */}
                  <option
                    value={getServiceWorkDescription(
                      serviceCar.powertrain_type,
                    )}
                  >
                    {getServiceWorkDescription(serviceCar.powertrain_type)}
                  </option>

                  {/* Додаткові важливі процедури */}
                  <option value="Перевірка АКБ: Зарядка ATEQ BC 512 (6 годин)">
                    Зарядка ATEQ BC 512 (6 годин)
                  </option>
                  <option value="Перевірка АКБ: Щотижнева зарядка в Шоурумі (Showroom Charger 12A)">
                    Щотижнева зарядка в Шоурумі (Showroom Charger 12A)
                  </option>
                  <option value="Перевірка АКБ: Заміна акумулятора на новий (12 міс.)">
                    Заміна акумулятора на новий (12 міс.)
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1">
                  Дата заявки
                </label>
                <input
                  type="date"
                  value={serviceDate}
                  onChange={(e) => setServiceDate(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white font-mono text-xs focus:border-yellow-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1">
                  Номер заявки (опціонально)
                </label>
                <input
                  type="text"
                  value={serviceRequestNumber}
                  onChange={(e) => setServiceRequestNumber(e.target.value)}
                  placeholder="наприклад, 253"
                  maxLength={20}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white font-mono text-xs focus:border-yellow-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1">
                  Підписант (ПІБ з довідника)
                </label>
                <select
                  value={serviceSignerName}
                  onChange={(e) => {
                    const selectedName = e.target.value;
                    setServiceSignerName(selectedName);
                    const found = executors.find(
                      (ex) => ex.name === selectedName,
                    );
                    if (found && found.position) {
                      setServiceSignerPosition(found.position);
                    }
                  }}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white text-xs focus:border-yellow-500 focus:outline-none"
                >
                  {executors.map((ex) => (
                    <option key={ex.id} value={ex.name}>
                      {ex.name} ({ex.position || "Без посади"})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex gap-3 border-t border-slate-800 pt-4 mt-4">
                <button
                  onClick={() => setIsServiceModalOpen(false)}
                  className="flex-1 bg-slate-800 hover:bg-slate-700 text-white font-semibold py-2 rounded-lg text-xs"
                >
                  Скасувати
                </button>
                <button
                  onClick={() => {
                    if (serviceCar) {
                      setIsServiceModalOpen(false);
                      void handlePrintFromCard("service_request", serviceCar);
                    }
                  }}
                  className="flex-1 bg-yellow-500 hover:bg-yellow-600 text-slate-950 font-bold py-2 rounded-lg text-xs"
                >
                  🖨️ Друкувати заявку
                </button>
              </div>
            </div>
          </div>
        )}

        {/* МОДАЛЬНЕ ВІКНО: Параметри передпродажної перевірки (Бланк 4) */}
        {isPdiModalOpen && pdiCar && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex justify-center items-center p-4 z-50">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4">
              <div className="flex justify-between items-center mb-2">
                <h2 className="text-xl font-bold text-white">
                  Параметри передпродажної перевірки
                </h2>
                <button
                  onClick={() => setIsPdiModalOpen(false)}
                  className="text-slate-400 hover:text-white"
                >
                  ✕
                </button>
              </div>

              {/* VIN (незмінний) */}
              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1">
                  VIN-код автомобіля
                </label>
                <input
                  type="text"
                  value={pdiCar.vin}
                  disabled
                  className="w-full bg-slate-950 border border-slate-850 rounded-lg px-3 py-2 text-yellow-500 font-mono text-xs opacity-80 cursor-not-allowed"
                />
              </div>

              {/* Radiobutton "Аксесуари" */}
              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">
                  Тип комплектації аксесуарів
                </label>
                <div className="flex gap-6 bg-slate-950 p-3 rounded-lg border border-slate-850">
                  <label className="flex items-center gap-2 cursor-pointer text-xs text-white">
                    <input
                      type="radio"
                      name="accessoryType"
                      checked={pdiAccessoryType === "Доукомплектація"}
                      onChange={() => setPdiAccessoryType("Доукомплектація")}
                      className="w-4 h-4 appearance-none rounded-full border border-slate-700 bg-slate-900 checked:bg-yellow-500 checked:border-yellow-500 ring-offset-slate-950 focus:outline-none cursor-pointer transition"
                    />
                    Доукомплектація
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-xs text-white">
                    <input
                      type="radio"
                      name="accessoryType"
                      checked={pdiAccessoryType === "Оплата окремо"}
                      onChange={() => setPdiAccessoryType("Оплата окремо")}
                      className="w-4 h-4 appearance-none rounded-full border border-slate-700 bg-slate-900 checked:bg-yellow-500 checked:border-yellow-500 ring-offset-slate-950 focus:outline-none cursor-pointer transition"
                    />
                    Оплата окремо
                  </label>
                </div>
              </div>

              {/* Поле № заявки (числове) */}
              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1">
                  Номер заявки
                </label>
                <input
                  type="number"
                  value={pdiOrderNumber}
                  onChange={(e) => setPdiOrderNumber(e.target.value)}
                  placeholder="1342"
                  className="w-full bg-slate-950 border border-slate-850 rounded-lg px-3 py-2 text-white font-mono text-xs focus:border-yellow-500 focus:outline-none"
                />
              </div>

              {/* Поле з переліком аксесуарів */}
              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1">
                  Перелік аксесуарів
                </label>
                <input
                  type="text"
                  value={pdiItemsList}
                  onChange={(e) => setPdiItemsList(e.target.value)}
                  placeholder="Килимки, бризговики, металевий захист двигуна..."
                  className="w-full bg-slate-950 border border-slate-850 rounded-lg px-3 py-2 text-white text-xs focus:border-yellow-500 focus:outline-none"
                />
              </div>

              {/* Попередній перегляд сформованого рядка */}
              {(() => {
                const itemsTrimmed = pdiItemsList.trim();
                const orderTrimmed = pdiOrderNumber.trim();

                // Якщо перелік аксесуарів пустий — нічого не виводимо
                let previewLine = "";
                if (itemsTrimmed) {
                  const orderPart = orderTrimmed
                    ? `(Заявка №${orderTrimmed}) `
                    : "";
                  previewLine = `${pdiAccessoryType}: ${orderPart}${itemsTrimmed}`;
                }

                return (
                  <div className="bg-slate-950 p-3 rounded-lg border border-slate-850 text-[11px] text-slate-300">
                    <span className="text-slate-500 block mb-0.5 uppercase font-bold">
                      Рядок, що буде додано у PDF:
                    </span>
                    <span className="font-mono text-yellow-500">
                      {previewLine || (
                        <span className="text-slate-600 italic">
                          Рядок буде пустим
                        </span>
                      )}
                    </span>
                  </div>
                );
              })()}

              <div className="flex gap-3 border-t border-slate-800 pt-4 mt-4">
                <button
                  onClick={() => setIsPdiModalOpen(false)}
                  className="flex-1 bg-slate-800 hover:bg-slate-700 text-white font-semibold py-2 rounded-lg text-xs"
                >
                  Скасувати
                </button>
                <button
                  onClick={handleGeneratePdiPdf}
                  className="flex-1 bg-yellow-500 hover:bg-yellow-600 text-slate-950 font-bold py-2 rounded-lg text-xs flex items-center justify-center gap-1.5"
                >
                  📥 Згенерувати PDF
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Модальне вікно авто */}
        {isCarModalOpen && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex justify-center items-center p-4 z-50">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto shadow-2xl">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold text-white">
                  {carModalMode === "add"
                    ? "Новий автомобіль"
                    : "Редагування автомобіля"}
                </h2>
                <button
                  onClick={() => setIsCarModalOpen(false)}
                  className="text-slate-400 hover:text-white transition text-lg"
                >
                  ✕
                </button>
              </div>

              {carFormError && (
                <div className="bg-red-950/40 border border-red-500/30 text-red-400 p-3 rounded-lg text-sm mb-4">
                  {carFormError}
                </div>
              )}

              <form onSubmit={handleSaveCar} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-400 mb-1">
                    VIN-код (17 символів)*
                  </label>
                  <input
                    type="text"
                    value={vin}
                    onChange={(e) => {
                      // 1. Переводимо у верхній регістр і залишаємо ТІЛЬКИ латиницю і цифри
                      let cleaned = e.target.value
                        .toUpperCase()
                        .replace(/[^A-Z0-9]/g, "");

                      // 2. Вирізаємо заборонені міжнародним стандартом літери I, O, Q
                      cleaned = cleaned.replace(/[IOQ]/g, "");

                      // 3. Обмежуємо довжину до 17 символів
                      setVin(cleaned.slice(0, 17));
                    }}
                    placeholder="VF1..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white font-mono uppercase focus:border-yellow-500 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-slate-400 mb-1">
                    Модель*
                  </label>
                  <select
                    value={selectedModelId}
                    onChange={(e) => handleModelChange(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white focus:border-yellow-500 focus:outline-none"
                    required
                  >
                    <option value="">Оберіть модель</option>
                    {models.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-slate-400 mb-1">
                    Тип силової установки*
                  </label>
                  <select
                    value={selectedPowertrain}
                    onChange={(e) => setSelectedPowertrain(e.target.value)}
                    disabled={!selectedModelId}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white focus:border-yellow-500 focus:outline-none disabled:opacity-50"
                    required
                  >
                    <option value="">
                      {!selectedModelId
                        ? "Спочатку оберіть модель"
                        : "Оберіть тип двигуна"}
                    </option>
                    {availablePowertrains.map((pt) => (
                      <option key={pt} value={pt}>
                        {pt}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-400 mb-1">
                      Дата виробництва*
                    </label>
                    <input
                      type="date"
                      value={productionDate}
                      onChange={(e) => {
                        const val = e.target.value;
                        const parts = val.split("-");
                        if (parts[0] && parts[0].length > 4) {
                          parts[0] = parts[0].slice(0, 4);
                          e.target.value = parts.join("-");
                        }
                        setProductionDate(e.target.value);
                      }}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white font-mono focus:border-yellow-500 focus:outline-none"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-400 mb-1">
                      Прийнято на склад*
                    </label>
                    <input
                      type="date"
                      value={receptionDate}
                      onChange={(e) => {
                        const val = e.target.value;
                        const parts = val.split("-");
                        if (parts[0] && parts[0].length > 4) {
                          parts[0] = parts[0].slice(0, 4);
                          e.target.value = parts.join("-");
                        }
                        setReceptionDate(e.target.value);
                      }}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white font-mono focus:border-yellow-500 focus:outline-none"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-slate-400 mb-1">
                    Місце зберігання*
                  </label>
                  <select
                    value={selectedLocationId}
                    onChange={(e) => setSelectedLocationId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white focus:border-yellow-500 focus:outline-none"
                    required
                  >
                    <option value="">Оберіть локацію</option>
                    {locations.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-slate-400 mb-1">
                    Клієнт (необов'язково)
                  </label>
                  <input
                    type="text"
                    value={client}
                    onChange={(e) => setClient(e.target.value)}
                    placeholder="Вкажіть назву компанії або ПІБ"
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white focus:border-yellow-500 focus:outline-none"
                  />
                </div>

                {carModalMode === "edit" && (
                  <div className="border-t border-slate-800 pt-3">
                    <label className="block text-xs font-bold uppercase text-emerald-500 mb-1">
                      Дата продажу (якщо продано)
                    </label>
                    <input
                      type="date"
                      value={saleDate}
                      onChange={(e) => {
                        const val = e.target.value;
                        const parts = val.split("-");
                        if (parts[0] && parts[0].length > 4) {
                          parts[0] = parts[0].slice(0, 4);
                          e.target.value = parts.join("-");
                        }
                        setSaleDate(e.target.value);
                      }}
                      className="w-full bg-slate-950 border border-emerald-500/30 rounded-lg px-3 py-2 text-emerald-400 font-mono focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                )}

                <div className="flex gap-3 border-t border-slate-800 pt-5 mt-6">
                  <button
                    type="button"
                    onClick={() => setIsCarModalOpen(false)}
                    className="flex-1 bg-slate-800 hover:bg-slate-700 text-white font-semibold py-2 rounded-lg text-sm transition"
                  >
                    Скасувати
                  </button>
                  <button
                    type="submit"
                    disabled={carSubmitting}
                    className="flex-1 bg-yellow-500 hover:bg-yellow-600 text-slate-950 font-bold py-2 rounded-lg text-sm transition disabled:opacity-50"
                  >
                    {carSubmitting ? "Збереження..." : "Зберегти зміни"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Модальне вікно обслуговування */}
        {isMaintModalOpen && selectedCar && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex justify-center items-center p-4 z-50">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto shadow-2xl">
              <div className="flex justify-between items-center mb-4">
                <div>
                  <h2 className="text-xl font-bold text-white">
                    Реєстрація обслуговування
                  </h2>
                  <p className="text-xs text-yellow-500 mt-1">
                    {selectedCar.model_name} (VIN: {selectedCar.vin})
                  </p>
                </div>
                <button
                  onClick={handleCloseMaintModal}
                  className="text-slate-400 hover:text-white transition text-lg"
                >
                  ✕
                </button>
              </div>

              {maintError && (
                <div className="bg-red-950/40 border border-red-500/30 text-red-400 p-3 rounded-lg text-sm mb-4">
                  {maintError}
                </div>
              )}

              <form onSubmit={handleSaveMaintenance} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-400 mb-1">
                    Оберіть процедуру*
                  </label>
                  <select
                    value={maintType}
                    onChange={(e) => setMaintType(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white focus:border-yellow-500 focus:outline-none"
                    required
                  >
                    <option value="">Оберіть роботу</option>
                    <option value="COMMON_3M_ATEQ">
                      Зарядка ATEQ BC 512 (6 годин) - Потребує фото*
                    </option>

                    {selectedCar.storage_location_name === "Салон" && (
                      <option value="SHOWROOM_WEEKLY_CHARGER">
                        Щотижнева зарядка в Шоурумі (Showroom Charger 12A)
                      </option>
                    )}

                    {selectedCar.powertrain_type === "ICE" &&
                      selectedCar.storage_location_name === "Салон" && (
                        <option value="ICE_WEEKLY">
                          Щотижнева зарядка 12В АКБ
                        </option>
                      )}

                    {selectedCar.ice_battery_replacement_needed && (
                      <option value="ICE_BATTERY_REPLACE">
                        Заміна акумулятора на новий за регламентом 12 міс.
                      </option>
                    )}

                    {selectedCar.powertrain_type === "MICRO_HYBRID" &&
                      selectedCar.storage_location_name === "Салон" && (
                        <option value="MICRO_WEEKLY_CLIP">
                          Підключення CLIP/ADT для замикання реле + 3г зарядки
                        </option>
                      )}
                    {selectedCar.powertrain_type === "MILD_HYBRID" &&
                      selectedCar.storage_location_name === "Салон" && (
                        <option value="MILD_MONTHLY_COTECH">
                          Робота двигуна 40 хв із підключеним CLIP/ADT (Cotech)
                        </option>
                      )}
                    {selectedCar.powertrain_type === "FULL_HYBRID" && (
                      <option value="FULL_3M_TRACTION">
                        Перевірка рівня заряду тягової батареї (із зарядкою)
                      </option>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-slate-400 mb-1">
                    Дата виконання*
                  </label>
                  <input
                    type="date"
                    value={maintDate}
                    onChange={(e) => setMaintDate(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white font-mono focus:border-yellow-500 focus:outline-none"
                    required
                  />
                  <p className="text-[10px] text-slate-500 mt-1">
                    За замовчуванням встановлено поточний час. Ви можете обрати
                    минулу дату, якщо вносите історичні дані.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-slate-400 mb-1">
                    Місце проведення процедури*
                  </label>
                  <select
                    value={maintLocationId}
                    onChange={(e) => setMaintLocationId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white focus:border-yellow-500 focus:outline-none"
                    required
                  >
                    <option value="">Оберіть локацію</option>
                    {locations.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="relative">
                  <label className="block text-xs font-bold uppercase text-slate-400 mb-1">
                    Ким виконано (ПІБ)*
                  </label>
                  {locations.find((l) => l.id === maintLocationId)?.name ===
                  "Автологістика" ? (
                    <input
                      type="text"
                      value="Автологістика"
                      disabled
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white opacity-50 font-medium"
                    />
                  ) : (
                    <>
                      <input
                        type="text"
                        value={maintExecutor}
                        onChange={(e) => {
                          setMaintExecutor(e.target.value);
                          setIsExecutorDropdownOpen(true);
                        }}
                        onFocus={() => setIsExecutorDropdownOpen(true)}
                        onBlur={() =>
                          setTimeout(
                            () => setIsExecutorDropdownOpen(false),
                            200,
                          )
                        }
                        placeholder="Вкажіть ПІБ або перші літери для пошуку..."
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white focus:border-yellow-500 focus:outline-none"
                        required
                      />

                      {isExecutorDropdownOpen && (
                        <ul className="absolute z-50 left-0 right-0 mt-1 max-h-48 overflow-y-auto bg-slate-950 border border-slate-800 rounded-lg shadow-xl divide-y divide-slate-900">
                          {executors
                            .filter((e) =>
                              e.name
                                .toLowerCase()
                                .includes(maintExecutor.toLowerCase()),
                            )
                            .map((e) => (
                              <li
                                key={e.id}
                                onClick={() => {
                                  setMaintExecutor(e.name);
                                  setIsExecutorDropdownOpen(false);
                                }}
                                className="px-3 py-2 text-xs text-slate-300 hover:bg-slate-900 hover:text-white cursor-pointer transition font-medium"
                              >
                                {e.name}
                              </li>
                            ))}
                          {executors.filter((e) =>
                            e.name
                              .toLowerCase()
                              .includes(maintExecutor.toLowerCase()),
                          ).length === 0 && (
                            <li className="px-3 py-2 text-xs text-slate-500 italic">
                              Співробітника не знайдено
                            </li>
                          )}
                        </ul>
                      )}
                    </>
                  )}
                </div>

                {maintType === "COMMON_3M_ATEQ" && (
                  <div>
                    <label className="block text-xs font-bold uppercase text-yellow-500 mb-1">
                      Унікальний код ATEQ BC 512 Сірий (13 символів, за
                      наявності)
                    </label>
                    <input
                      type="text"
                      value={ateqCode}
                      onChange={(e) =>
                        setAteqCode(e.target.value.toUpperCase().slice(0, 13))
                      }
                      placeholder="Впишіть 13-значний код (необов'язково)"
                      className="w-full bg-slate-950 border border-yellow-500/30 rounded-lg px-3 py-2 text-yellow-400 font-mono uppercase focus:border-yellow-500 focus:outline-none"
                    />
                  </div>
                )}

                {maintType === "COMMON_3M_ATEQ" && (
                  <div className="bg-slate-950 p-4 rounded-xl border border-yellow-500/20">
                    <label className="block text-xs font-bold uppercase text-yellow-500 mb-1">
                      Додати підтверджуюче фото
                    </label>
                    <p className="text-[10px] text-slate-500 mb-2">
                      Ви можете зробити нове фото на камеру або завантажити
                      раніше зроблене з галереї. Дозволено до 8-ми знімків по
                      черзі.
                    </p>

                    <input
                      id="camera-input"
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <input
                      id="gallery-input"
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleGalleryMultipleChange}
                      className="hidden"
                    />

                    <div className="grid grid-cols-2 gap-3 mt-3">
                      <button
                        type="button"
                        onClick={() =>
                          document.getElementById("camera-input")?.click()
                        }
                        className="bg-slate-900 hover:bg-slate-850 text-slate-200 border border-slate-800 rounded-lg py-2.5 text-xs font-semibold flex items-center justify-center gap-2 active:scale-95"
                      >
                        📸 Зробити знімок
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          document.getElementById("gallery-input")?.click()
                        }
                        className="bg-slate-900 hover:bg-slate-850 text-slate-200 border border-slate-800 rounded-lg py-2.5 text-xs font-semibold flex items-center justify-center gap-2 active:scale-95"
                      >
                        📁 З галереї
                      </button>
                    </div>

                    {photoPreviews.length > 0 && (
                      <div className="grid grid-cols-4 gap-2 mt-4">
                        {photoPreviews.map((url, index) => (
                          <div
                            key={url}
                            className="relative aspect-square bg-slate-900 rounded-lg overflow-hidden border border-slate-800"
                          >
                            <img
                              src={url}
                              alt={`preview-${index}`}
                              className="w-full h-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemovePhoto(index)}
                              className="absolute top-1 right-1 bg-red-600 hover:bg-red-700 text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px] font-bold shadow"
                            >
                              ✕
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold uppercase text-slate-400 mb-1">
                    Примітки / Коментарі
                  </label>
                  <textarea
                    value={maintNotes}
                    onChange={(e) => setMaintNotes(e.target.value)}
                    placeholder="Вкажіть коментар за потреби..."
                    rows={3}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white focus:border-yellow-500 focus:outline-none text-sm resize-none"
                  />
                </div>

                <div className="flex gap-3 border-t border-slate-800 pt-5 mt-6">
                  <button
                    type="button"
                    onClick={handleCloseMaintModal}
                    className="flex-1 bg-slate-800 hover:bg-slate-700 text-white font-semibold py-2 rounded-lg text-sm transition"
                  >
                    Скасувати
                  </button>
                  <button
                    type="submit"
                    disabled={maintSubmitting}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2 rounded-lg text-sm transition disabled:opacity-50"
                  >
                    {maintSubmitting ? "Збереження..." : "Зафіксувати роботу"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* МОДАЛЬНЕ ВІКНО: ІСТОРІЯ ОБСЛУГОВУВАННЯ */}
        {isHistoryModalOpen && historyCar && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex justify-center items-center p-4 z-50">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl p-6 max-h-[90vh] overflow-y-auto shadow-2xl flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-start mb-6 border-b border-slate-800 pb-4">
                  <div>
                    <h2 className="text-xl font-bold text-white flex items-center gap-2">
                      Історія обслуговування
                    </h2>
                    <p className="text-xs text-yellow-500 mt-1">
                      {historyCar.model_name} | VIN:{" "}
                      <span className="font-mono text-slate-300">
                        {historyCar.vin}
                      </span>
                    </p>
                  </div>
                  <button
                    onClick={() => setIsHistoryModalOpen(false)}
                    className="text-slate-400 hover:text-white transition text-lg"
                  >
                    ✕
                  </button>
                </div>

                {loadingHistory ? (
                  <div className="text-center py-10 text-slate-400 text-sm">
                    Завантаження журналу робіт...
                  </div>
                ) : historyLogs.length === 0 ? (
                  <div className="text-center py-12 text-slate-500 text-sm bg-slate-950/40 rounded-xl border border-slate-850">
                    Жодних процедур для цього авто ще не проводилось.
                  </div>
                ) : (
                  <div className="space-y-4 max-h-[50vh] overflow-y-auto pr-1">
                    <div className="flex gap-3 mb-4 bg-slate-950 p-3.5 rounded-xl border border-slate-850">
                      <button
                        onClick={() =>
                          handlePrintFromCard("checklist", historyCar)
                        }
                        className="flex-1 text-slate-400 hover:text-yellow-500 text-xs font-semibold bg-slate-900 hover:bg-slate-850 py-2 rounded-md transition flex items-center justify-center gap-1.5 border border-slate-800 active:scale-95 h-9"
                      >
                        📄 Друк: Чек-лист дилера (А4)
                      </button>
                      <button
                        onClick={() =>
                          handlePrintFromCard("charge_sheet", historyCar)
                        }
                        className="flex-1 text-slate-400 hover:text-yellow-500 text-xs font-semibold bg-slate-900 hover:bg-slate-850 py-2 rounded-md transition flex items-center justify-center gap-1.5 border border-slate-800 active:scale-95 h-9"
                      >
                        📋 Друк: Картка зарядок (А4)
                      </button>
                    </div>

                    {historyLogs.map((log) => (
                      <div
                        key={log.id}
                        className="bg-slate-950 p-4 rounded-xl border border-slate-850 flex flex-col justify-between md:flex-row md:items-start gap-4 hover:border-slate-750 transition"
                      >
                        <div className="space-y-1.5 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-bold text-slate-200">
                              {translateProcedureType(log.procedure_type)}
                            </span>
                          </div>

                          <div className="text-[11px] text-slate-500 flex flex-wrap gap-x-4 gap-y-1">
                            <span>
                              Виконано:{" "}
                              <span className="text-slate-400 font-mono">
                                {formatDateTime(log.performed_at)}
                              </span>
                            </span>
                            <span>
                              Місце проведення:{" "}
                              <span className="text-yellow-600 font-semibold">
                                {log.location_name}
                              </span>
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            <span>
                              Виконавець (ПІБ):{" "}
                              <span className="text-slate-400">
                                {log.performed_by}
                              </span>
                            </span>
                            {log.ateq_code !== "-" && (
                              <span className="ml-4">
                                Код ATEQ:{" "}
                                <span className="text-yellow-500 font-mono font-bold">
                                  {log.ateq_code}
                                </span>
                              </span>
                            )}
                          </div>

                          {log.notes && (
                            <p className="text-xs text-slate-300 bg-slate-900/50 p-2.5 rounded-lg border border-slate-900 mt-2 italic">
                              Коментар: "{log.notes}"
                            </p>
                          )}

                          <div className="mt-2">
                            <span className="text-xs text-slate-500 block mb-1">
                              Архівні фотозвіти (натисніть на фото для
                              збільшення):
                            </span>
                            {renderHistoryPhotosList(log.id, log.photo_url)}
                          </div>
                        </div>

                        <div className="flex flex-col gap-2 self-end md:self-start">
                          <button
                            onClick={() => handleOpenEditLogModal(log)}
                            className="text-slate-300 hover:text-yellow-500 text-xs font-semibold bg-slate-900 hover:bg-slate-850 px-3 py-1.5 rounded-md border border-slate-800 transition flex items-center justify-center gap-1 active:scale-95"
                          >
                            ✏️ Редагувати запис
                          </button>
                          <button
                            onClick={() => handleDeleteLog(log.id)}
                            className="text-red-500 hover:text-red-400 text-xs font-semibold bg-red-950/20 hover:bg-red-950/40 px-3 py-1.5 rounded-md border border-red-900/30 transition flex items-center justify-center gap-1 active:scale-95"
                          >
                            🗑️ Видалити запис
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="border-t border-slate-800 pt-4 mt-6 flex justify-end">
                <button
                  onClick={() => setIsHistoryModalOpen(false)}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-5 py-2 rounded-lg text-sm transition"
                >
                  Закрити вікно
                </button>
              </div>
            </div>
          </div>
        )}

        {/* МОДАЛЬНЕ ВІКНО: РЕДАГУВАННЯ ЗАПИСУ ІСТОРІЇ */}
        {isEditLogModalOpen && editingLog && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex justify-center items-center p-4 z-50">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto shadow-2xl">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h2 className="text-xl font-bold text-white">
                    Редагування запису історії
                  </h2>
                  <p className="text-xs text-yellow-500 mt-1">
                    {historyCar?.model_name} | VIN:{" "}
                    <span className="font-mono text-slate-300">
                      {historyCar?.vin}
                    </span>
                  </p>
                  <p className="text-xs text-yellow-500 mt-1">
                    {translateProcedureType(editingLog.procedure_type)}
                  </p>
                </div>
                <button
                  onClick={() => setIsEditLogModalOpen(false)}
                  className="text-slate-400 hover:text-white transition text-lg"
                >
                  ✕
                </button>
              </div>

              {editLogFormError && (
                <div className="bg-red-950/40 border border-red-500/30 text-red-400 p-3 rounded-lg text-sm mb-4">
                  {editLogFormError}
                </div>
              )}

              <form onSubmit={handleSaveEditedLog} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-400 mb-1">
                    Дата виконання*
                  </label>
                  <input
                    type="date"
                    value={editLogDate}
                    onChange={(e) => setEditLogDate(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white font-mono focus:border-yellow-500 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-slate-400 mb-1">
                    Місце проведення*
                  </label>
                  <select
                    value={editLogLocationId}
                    onChange={(e) => setEditLogLocationId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white focus:border-yellow-500 focus:outline-none"
                    required
                  >
                    {locations.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="relative">
                  <label className="block text-xs font-bold uppercase text-slate-400 mb-1">
                    Ким виконано (ПІБ)*
                  </label>
                  {locations.find((l) => l.id === editLogLocationId)?.name ===
                  "Автологістика" ? (
                    <input
                      type="text"
                      value="Автологістика"
                      disabled
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white opacity-50 font-medium"
                    />
                  ) : (
                    <>
                      <input
                        type="text"
                        value={editLogExecutor}
                        onChange={(e) => {
                          setEditLogExecutor(e.target.value);
                          setIsEditLogExecutorDropdownOpen(true);
                        }}
                        onFocus={() => setIsEditLogExecutorDropdownOpen(true)}
                        onBlur={() =>
                          setTimeout(
                            () => setIsEditLogExecutorDropdownOpen(false),
                            200,
                          )
                        }
                        placeholder="Введіть ПІБ або перші літери для пошуку..."
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white focus:border-yellow-500 focus:outline-none"
                        required
                      />

                      {isEditLogExecutorDropdownOpen && (
                        <ul className="absolute z-50 left-0 right-0 mt-1 max-h-40 overflow-y-auto bg-slate-950 border border-slate-800 rounded-lg shadow-xl divide-y divide-slate-900">
                          {executors
                            .filter((e) =>
                              e.name
                                .toLowerCase()
                                .includes(editLogExecutor.toLowerCase()),
                            )
                            .map((e) => (
                              <li
                                key={e.id}
                                onClick={() => {
                                  setEditLogExecutor(e.name);
                                  setIsEditLogExecutorDropdownOpen(false);
                                }}
                                className="px-3 py-2 text-xs text-slate-300 hover:bg-slate-900 hover:text-white cursor-pointer transition font-medium"
                              >
                                {e.name}
                              </li>
                            ))}
                          {executors.filter((e) =>
                            e.name
                              .toLowerCase()
                              .includes(editLogExecutor.toLowerCase()),
                          ).length === 0 && (
                            <li className="px-3 py-2 text-xs text-slate-500 italic">
                              Співробітника не знайдено
                            </li>
                          )}
                        </ul>
                      )}
                    </>
                  )}
                </div>

                {editingLog.procedure_type === "COMMON_3M_ATEQ" && (
                  <div>
                    <label className="block text-xs font-bold uppercase text-yellow-500 mb-1">
                      Унікальний код ATEQ BC 512 (13 знаків)
                    </label>
                    <input
                      type="text"
                      value={editLogAteqCode}
                      onChange={(e) =>
                        setEditLogAteqCode(
                          e.target.value.toUpperCase().slice(0, 13),
                        )
                      }
                      placeholder="Впишіть 13-значний код"
                      className="w-full bg-slate-950 border border-yellow-500/30 rounded-lg px-3 py-2 text-yellow-400 font-mono uppercase focus:border-yellow-500 focus:outline-none"
                    />
                  </div>
                )}

                {editingLog.procedure_type === "COMMON_3M_ATEQ" && (
                  <div className="bg-slate-950 p-4 rounded-xl border border-yellow-500/20">
                    <label className="block text-xs font-bold uppercase text-yellow-500 mb-1">
                      Управління архівними фото (до 8 знімків)
                    </label>

                    <input
                      id="camera-input-edit"
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handleFileChangeEditLog}
                      className="hidden"
                    />
                    <input
                      id="gallery-input-edit"
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleGalleryMultipleChangeEditLog}
                      className="hidden"
                    />

                    <div className="grid grid-cols-2 gap-3 mt-3 mb-4">
                      <button
                        type="button"
                        onClick={() =>
                          document.getElementById("camera-input-edit")?.click()
                        }
                        className="bg-slate-900 hover:bg-slate-850 text-slate-200 border border-slate-800 rounded-lg py-2 text-xs font-semibold flex items-center justify-center gap-2 active:scale-95"
                      >
                        📸 Зробити знімок
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          document.getElementById("gallery-input-edit")?.click()
                        }
                        className="bg-slate-900 hover:bg-slate-850 text-slate-200 border border-slate-800 rounded-lg py-2 text-xs font-semibold flex items-center justify-center gap-2 active:scale-95"
                      >
                        📁 З галереї
                      </button>
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                      {editLogPhotos.map((url) => (
                        <div
                          key={url}
                          className="v relative aspect-square bg-slate-900 rounded-lg overflow-hidden border border-slate-800"
                        >
                          <img
                            src={url}
                            alt="existing"
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleRemoveExistingPhotoFromEdit(url)
                            }
                            className="absolute top-1 right-1 bg-red-600 hover:bg-red-700 text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px] font-bold shadow"
                          >
                            ✕
                          </button>
                        </div>
                      ))}

                      {editLogNewPreviews.map((url, index) => (
                        <div
                          key={url}
                          className="relative aspect-square bg-slate-900 rounded-lg overflow-hidden border border-yellow-500/30"
                        >
                          <img
                            src={url}
                            alt="new-preview"
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveNewPhotoFromEdit(index)}
                            className="absolute top-1 right-1 bg-red-600 hover:bg-red-700 text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px] font-bold shadow"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold uppercase text-slate-400 mb-1">
                    Примітки / Коментарі
                  </label>
                  <textarea
                    value={editLogNotes}
                    onChange={(e) => setEditLogNotes(e.target.value)}
                    placeholder="Вкажіть новий коментар за потреби..."
                    rows={3}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white focus:border-yellow-500 focus:outline-none text-sm resize-none"
                  />
                </div>

                <div className="flex gap-3 border-t border-slate-800 pt-5 mt-6">
                  <button
                    type="button"
                    onClick={() => setIsEditLogModalOpen(false)}
                    className="flex-1 bg-slate-800 hover:bg-slate-700 text-white font-semibold py-2 rounded-lg text-sm transition"
                  >
                    Скасувати
                  </button>
                  <button
                    type="submit"
                    disabled={editLogSubmitting}
                    className="flex-1 bg-yellow-500 hover:bg-yellow-600 text-slate-950 font-bold py-2 rounded-lg text-sm transition disabled:opacity-50"
                  >
                    {editLogSubmitting ? "Збереження..." : "Зберегти зміни"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* LIGHTBOX */}
        {lightboxActiveIndex !== -1 && lightboxPhotos.length > 0 && (
          <div
            onClick={handleCloseLightbox}
            className="fixed inset-0 bg-slate-950/95 backdrop-blur-md flex flex-col justify-center items-center z-[100] p-4 animate-fade-in"
          >
            <div
              className="relative max-w-4xl max-h-[80vh] w-full flex items-center justify-center"
              onClick={(e) => e.stopPropagation()}
            >
              {lightboxActiveIndex > 0 && (
                <button
                  onClick={() => setLightboxActiveIndex((prev) => prev - 1)}
                  className="absolute left-2 md:left-4 bg-slate-900/80 hover:bg-slate-800 hover:text-yellow-500 text-white rounded-full w-12 h-12 flex items-center justify-center text-xl font-bold shadow-lg border border-slate-800 transition active:scale-90 z-10"
                >
                  ◀
                </button>
              )}

              <div className="rounded-2xl overflow-hidden border border-slate-800 shadow-2xl bg-slate-950 flex justify-center items-center max-w-[85%]">
                <img
                  src={lightboxPhotos[lightboxActiveIndex]}
                  alt="Повний розмір"
                  className="max-w-full max-h-[75vh] object-contain"
                />
              </div>

              {lightboxActiveIndex < lightboxPhotos.length - 1 && (
                <button
                  onClick={() => setLightboxActiveIndex((prev) => prev + 1)}
                  className="absolute right-2 md:right-4 bg-slate-900/80 hover:bg-slate-800 hover:text-yellow-500 text-white rounded-full w-12 h-12 flex items-center justify-center text-xl font-bold shadow-lg border border-slate-800 transition active:scale-90 z-10"
                >
                  ▶
                </button>
              )}
            </div>

            <div className="mt-4 bg-slate-900 border border-slate-800 text-slate-400 font-mono text-xs px-3 py-1 rounded-full shadow">
              {lightboxActiveIndex + 1} / {lightboxPhotos.length}
            </div>

            <button
              onClick={handleCloseLightbox}
              className="mt-4 bg-slate-900 hover:bg-slate-850 text-yellow-500 font-bold px-6 py-2.5 rounded-lg text-xs border border-slate-800 tracking-wide uppercase transition active:scale-95 shadow"
            >
              Закрити перегляд (✕)
            </button>
          </div>
        )}
      </div>
    </div>
  );
}