// Резервне копіювання фото обслуговування на локальний диск.
//
// Структура на диску:
//   <обрана папка>/
//     Duster VF1RJF01576929042/        ← "Модель VIN"
//       2026-06-29/                    ← дата обслуговування (за київським часом)
//         1730000000000_ab12c.jpg      ← оригінальна назва файлу зі сховища
//     _manifest.json                   ← індекс усіх фото (для відновлення)
//
// Запис на диск іде через File System Access API (Chrome / Edge, потрібен https або localhost):
// користувач сам обирає папку у стандартному вікні ОС, а браузер пише туди файли по одному.

import { supabase } from "@/lib/supabase";

const BUCKET = "battery-photos";
const PAGE_SIZE = 1000; // PostgREST віддає максимум 1000 рядків за запит
const TIME_ZONE = "Europe/Kiev";
const MANIFEST_NAME = "_manifest.json";

export interface PhotoTask {
  logId: string;
  procedureType: string;
  vin: string;
  modelName: string;
  carFolder: string;
  dateFolder: string;
  fileName: string;
  storagePath: string;
}

export interface CollectResult {
  tasks: PhotoTask[];
  warnings: string[];
}

export interface BackupProgress {
  total: number;
  saved: number;
  skipped: number;
  failed: number;
  current: string;
}

export interface BackupResult {
  total: number;
  saved: number;
  skipped: number;
  failed: number;
  errors: string[];
  cancelled: boolean;
}

interface CarRow {
  id: string;
  vin: string;
  model_name: string;
}

interface LogRow {
  id: string;
  car_id: string;
  procedure_type: string;
  performed_at: string;
  photo_url: string | null;
}

type DirectoryPicker = (options?: {
  id?: string;
  mode?: "read" | "readwrite";
}) => Promise<FileSystemDirectoryHandle>;

// ---------- Підтримка браузером та вибір папки ----------

export function isFolderBackupSupported(): boolean {
  return typeof window !== "undefined" && "showDirectoryPicker" in window;
}

// Метод треба викликати саме як window.showDirectoryPicker(...), інакше буде "Illegal invocation".
// Параметр id змушує Chrome пам'ятати останню обрану папку й відкривати вікно одразу в ній.
export async function pickBackupFolder(): Promise<FileSystemDirectoryHandle> {
  const w = window as unknown as { showDirectoryPicker: DirectoryPicker };
  return w.showDirectoryPicker({ id: "ltsm-photo-backup", mode: "readwrite" });
}

// ---------- Допоміжні функції ----------

// Прибираємо символи, заборонені в іменах папок Windows
export function sanitizeName(name: string): string {
  const cleaned = name
    // eslint-disable-next-line no-control-regex
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[. ]+$/, "");
  return cleaned.slice(0, 100) || "_";
}

// Дата у форматі РРРР-ММ-ДД за київським часом.
// Не можна брати iso.slice(0, 10): у базі лежить опівніч за Києвом у UTC (21:00/22:00 попереднього дня).
export function formatLocalDate(iso: string): string {
  return new Date(iso).toLocaleDateString("sv-SE", { timeZone: TIME_ZONE });
}

// photo_url у базі: або JSON-масив рядків, або один звичайний URL (старі записи)
export function parsePhotoUrls(value: string | null): string[] {
  if (!value) return [];
  if (value.startsWith("[")) {
    try {
      const parsed: unknown = JSON.parse(value);
      return Array.isArray(parsed)
        ? parsed.filter((u): u is string => typeof u === "string")
        : [];
    } catch {
      return [];
    }
  }
  return [value];
}

// Читає таблицю сторінками по 1000 рядків
async function fetchAll<T>(
  page: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) break;
    rows.push(...data);
    if (data.length < PAGE_SIZE) break;
  }
  return rows;
}

// ---------- Крок 1: зібрати список усіх фото з бази ----------

export async function collectPhotoTasks(): Promise<CollectResult> {
  const cars = await fetchAll<CarRow>((from, to) =>
    supabase
      .from("v_car_status")
      .select("id, vin, model_name")
      .order("id")
      .range(from, to),
  );
  const carById = new Map(cars.map((c) => [c.id, c]));

  const logs = await fetchAll<LogRow>((from, to) =>
    supabase
      .from("maintenance_logs")
      .select("id, car_id, procedure_type, performed_at, photo_url")
      .not("photo_url", "is", null)
      .order("id")
      .range(from, to),
  );

  const tasks: PhotoTask[] = [];
  const warnings: string[] = [];

  for (const log of logs) {
    const car = carById.get(log.car_id);
    if (!car) {
      warnings.push(`Запис ${log.id}: автомобіль не знайдено, фото пропущено`);
      continue;
    }

    for (const url of parsePhotoUrls(log.photo_url)) {
      const idx = url.indexOf(`${BUCKET}/`);
      if (idx === -1) {
        warnings.push(
          `Запис ${log.id}: нестандартне посилання, фото пропущено`,
        );
        continue;
      }
      const storagePath = decodeURIComponent(
        url.substring(idx + BUCKET.length + 1),
      );
      tasks.push({
        logId: log.id,
        procedureType: log.procedure_type,
        vin: car.vin,
        modelName: car.model_name,
        carFolder: sanitizeName(`${car.model_name} ${car.vin}`),
        dateFolder: formatLocalDate(log.performed_at),
        fileName: sanitizeName(storagePath.split("/").pop() || storagePath),
        storagePath,
      });
    }
  }

  tasks.sort(
    (a, b) =>
      a.carFolder.localeCompare(b.carFolder) ||
      a.dateFolder.localeCompare(b.dateFolder) ||
      a.fileName.localeCompare(b.fileName),
  );

  return { tasks, warnings };
}

// ---------- Крок 2: завантажити фото в обрану папку ----------

async function fileExists(
  dir: FileSystemDirectoryHandle,
  name: string,
): Promise<boolean> {
  try {
    await dir.getFileHandle(name);
    return true;
  } catch (e) {
    if (e instanceof DOMException && e.name === "NotFoundError") return false;
    throw e;
  }
}

export async function runPhotoBackup(
  root: FileSystemDirectoryHandle,
  tasks: PhotoTask[],
  onProgress: (p: BackupProgress) => void,
  signal: AbortSignal,
): Promise<BackupResult> {
  const result: BackupResult = {
    total: tasks.length,
    saved: 0,
    skipped: 0,
    failed: 0,
    errors: [],
    cancelled: false,
  };

  const dirCache = new Map<string, FileSystemDirectoryHandle>();
  const getDir = async (carFolder: string, dateFolder: string) => {
    const key = `${carFolder}/${dateFolder}`;
    let dir = dirCache.get(key);
    if (!dir) {
      const carDir = await root.getDirectoryHandle(carFolder, { create: true });
      dir = await carDir.getDirectoryHandle(dateFolder, { create: true });
      dirCache.set(key, dir);
    }
    return dir;
  };

  const report = (current: string) =>
    onProgress({
      total: result.total,
      saved: result.saved,
      skipped: result.skipped,
      failed: result.failed,
      current,
    });

  for (const task of tasks) {
    if (signal.aborted) {
      result.cancelled = true;
      break;
    }
    const relativePath = `${task.carFolder}/${task.dateFolder}/${task.fileName}`;
    report(relativePath);

    try {
      const dir = await getDir(task.carFolder, task.dateFolder);

      // Інкрементальність: файл, який уже є на диску, не завантажуємо повторно
      if (await fileExists(dir, task.fileName)) {
        result.skipped++;
        continue;
      }

      const { data, error } = await supabase.storage
        .from(BUCKET)
        .download(task.storagePath);
      if (error || !data) {
        throw new Error(error?.message || "порожня відповідь сховища");
      }

      const handle = await dir.getFileHandle(task.fileName, { create: true });
      const writable = await handle.createWritable();
      try {
        await writable.write(data);
        await writable.close();
      } catch (e) {
        await writable.abort().catch(() => undefined);
        throw e;
      }
      result.saved++;
    } catch (e) {
      result.failed++;
      result.errors.push(
        `${relativePath}: ${e instanceof Error ? e.message : String(e)}`,
      );
    }
  }

  report("");

  // Індекс фото: за ним можна відновити зв'язок "запис журналу ↔ файл"
  if (!result.cancelled) {
    const manifest = tasks.map((t) => ({
      logId: t.logId,
      vin: t.vin,
      model: t.modelName,
      date: t.dateFolder,
      procedureType: t.procedureType,
      storagePath: t.storagePath,
      relativePath: `${t.carFolder}/${t.dateFolder}/${t.fileName}`,
    }));
    const handle = await root.getFileHandle(MANIFEST_NAME, { create: true });
    const writable = await handle.createWritable();
    await writable.write(JSON.stringify(manifest, null, 2));
    await writable.close();
  }

  return result;
}
