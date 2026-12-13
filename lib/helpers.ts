// 1. Допоміжна функція форматування дат
export const formatDate = (dateStr: string | null) => {
  if (!dateStr) return "-";
  const date = new Date(dateStr);
  return date.toLocaleDateString("uk-UA", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
};

export const formatDateTime = (dateStr: string | null) => {
  if (!dateStr) return "-";
  const date = new Date(dateStr);
  return date.toLocaleDateString("uk-UA", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

// 2. Допоміжна функція стилей шрифту Renault
export const RENAULT_STYLES = {
  fontFamily: "var(--font-nouvel-r), Arial, sans-serif",
  bgDark: "#EFE7D9",
  bgLight: "#FFF6E8",
  border: "1px solid #CCCCCC",
  textMuted: "#666666",
};

// Функція додавання днів до дати
export const addDaysToDate = (dateStr: string, days: number): string => {
  const date = new Date(dateStr);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
};

// Функція визначення текстового опису типу процедури
export const translateProcedureType = (type: string) => {
  switch (type) {
    case "COMMON_3M_ATEQ":
      return "Зарядка ATEQ BC 512 (6 годин)";
    case "SHOWROOM_WEEKLY_CHARGER":
      return "Щотижнева зарядка в Шоурумі (Showroom Charger 12A)";
    case "ICE_WEEKLY":
      return "Щотижнева зарядка 12В АКБ";
    case "MICRO_WEEKLY_CLIP":
      return "CLIP/ADT замикання + зарядка 3г";
    case "MILD_MONTHLY_COTECH":
      return "CLIP/ADT Cotech + 40хв двигун";
    case "FULL_3M_TRACTION":
      return "Перевірка тягової батареї";
    case "ICE_BATTERY_REPLACE":
      return "Заміна акумулятора на новий (12 міс.)";
    default:
      return type;
  }
};
