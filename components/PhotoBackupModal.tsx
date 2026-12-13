"use client";

import { useEffect, useRef, useState } from "react";
import {
  collectPhotoTasks,
  isFolderBackupSupported,
  pickBackupFolder,
  runPhotoBackup,
  type BackupProgress,
  type BackupResult,
} from "@/lib/photo-backup";

// Рекомендована папка. Браузер не може сам записати файли за текстовим шляхом,
// тому шлях лише підказка: його можна скопіювати й вставити в адресний рядок вікна вибору папки.
// Можна задати власну підказку через NEXT_PUBLIC_BACKUP_PATH_HINT (наприклад, мережевий диск відділу).
const RECOMMENDED_PATH =
  process.env.NEXT_PUBLIC_BACKUP_PATH_HINT?.trim() || "D:\\Фото перевірки АКБ";

type Phase = "idle" | "collecting" | "running" | "finished";

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function PhotoBackupModal({ open, onClose }: Props) {
  const [folder, setFolder] = useState<FileSystemDirectoryHandle | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState<BackupProgress | null>(null);
  const [result, setResult] = useState<BackupResult | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  // Якщо модалку закрили під час копіювання — зупиняємо процес
  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  if (!open) return null;

  const supported = isFolderBackupSupported();
  const busy = phase === "collecting" || phase === "running";

  const handleCopyPath = async () => {
    try {
      await navigator.clipboard.writeText(RECOMMENDED_PATH);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Не вдалося скопіювати шлях. Виділіть його вручну.");
    }
  };

  const handlePickFolder = async () => {
    setError("");
    try {
      const handle = await pickBackupFolder();
      setFolder(handle);
      setPhase("idle");
      setResult(null);
      setProgress(null);
    } catch (e) {
      // AbortError — користувач закрив вікно вибору папки, це не помилка
      if (e instanceof DOMException && e.name === "AbortError") return;
      setError(
        e instanceof Error
          ? `Не вдалося відкрити папку: ${e.message}`
          : "Не вдалося відкрити папку",
      );
    }
  };

  const handleStart = async () => {
    if (!folder) return;
    setError("");
    setResult(null);
    setProgress(null);
    setWarnings([]);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      setPhase("collecting");
      const { tasks, warnings: collectWarnings } = await collectPhotoTasks();
      setWarnings(collectWarnings);

      setPhase("running");
      const res = await runPhotoBackup(
        folder,
        tasks,
        setProgress,
        controller.signal,
      );
      setResult(res);
      setPhase("finished");
    } catch (e) {
      setError(
        e instanceof Error
          ? `Помилка копіювання: ${e.message}`
          : "Помилка копіювання",
      );
      setPhase("idle");
    } finally {
      abortRef.current = null;
    }
  };

  const handleCancel = () => abortRef.current?.abort();

  const handleClose = () => {
    abortRef.current?.abort();
    onClose();
  };

  const done = progress
    ? progress.saved + progress.skipped + progress.failed
    : 0;
  const percent =
    progress && progress.total > 0
      ? Math.round((done / progress.total) * 100)
      : 0;

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex justify-center items-center p-4 z-50">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto shadow-2xl space-y-4">
        <div className="flex justify-between items-start">
          <div>
            <h2 className="text-xl font-bold text-white">
              Резервна копія фото
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Завантаження всіх фото обслуговування на цей комп&apos;ютер
            </p>
          </div>
          <button
            onClick={handleClose}
            className="text-slate-400 hover:text-white transition text-lg"
          >
            ✕
          </button>
        </div>

        {!supported && (
          <div className="bg-red-950/40 border border-red-500/30 text-red-400 p-3 rounded-lg text-xs">
            Цей браузер не дозволяє записувати файли в папку. Відкрийте
            застосунок у Google Chrome або Microsoft Edge на комп&apos;ютері.
          </div>
        )}

        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 text-xs space-y-2">
          <div className="text-slate-400">
            Фото складаються у структуру:{" "}
            <span className="font-mono text-slate-300">
              Модель VIN / РРРР-ММ-ДД / файли
            </span>
          </div>
          <div className="text-slate-400">
            Рекомендована папка (скопіюйте та вставте в адресний рядок вікна
            вибору):
          </div>
          <div className="font-mono text-[11px] text-yellow-500 break-all">
            {RECOMMENDED_PATH}
          </div>
          <button
            onClick={handleCopyPath}
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-1.5 rounded-lg border border-slate-700 transition"
          >
            {copied ? "✓ Скопійовано" : "📋 Копіювати шлях"}
          </button>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handlePickFolder}
            disabled={!supported || busy}
            className="bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 font-semibold px-4 py-2 rounded-lg text-xs border border-slate-700 transition"
          >
            📁 Обрати папку…
          </button>
          <span className="text-xs text-slate-400 truncate">
            {folder ? (
              <>
                Обрано:{" "}
                <span className="text-white font-semibold">{folder.name}</span>
              </>
            ) : (
              "Папку ще не обрано"
            )}
          </span>
        </div>

        {error && (
          <div className="bg-red-950/40 border border-red-500/30 text-red-400 p-3 rounded-lg text-xs">
            {error}
          </div>
        )}

        {phase === "collecting" && (
          <div className="text-xs text-slate-300">
            Збираю список фото з бази…
          </div>
        )}

        {(phase === "running" || phase === "finished") && progress && (
          <div className="space-y-2">
            <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-yellow-500 transition-all"
                style={{ width: `${percent}%` }}
              />
            </div>
            <div className="text-xs text-slate-300">
              {done} з {progress.total} ({percent}%) · нових: {progress.saved} ·
              вже були: {progress.skipped} · помилок: {progress.failed}
            </div>
            {phase === "running" && progress.current && (
              <div className="text-[11px] font-mono text-slate-500 truncate">
                {progress.current}
              </div>
            )}
          </div>
        )}

        {result && (
          <div
            className={`p-3 rounded-lg text-xs border ${
              result.failed > 0 || result.cancelled
                ? "bg-yellow-950/30 border-yellow-500/30 text-yellow-400"
                : "bg-emerald-950/30 border-emerald-500/30 text-emerald-400"
            }`}
          >
            {result.cancelled
              ? "Копіювання зупинено. Наступний запуск продовжить з того місця."
              : result.total === 0
                ? "Фото для копіювання не знайдено."
                : `Готово. Нових файлів: ${result.saved}, вже були на диску: ${result.skipped}, помилок: ${result.failed}.`}
          </div>
        )}

        {result && result.errors.length > 0 && (
          <div className="text-[11px] font-mono text-red-400 space-y-1 max-h-32 overflow-y-auto">
            {result.errors.slice(0, 10).map((e, i) => (
              <div key={i}>{e}</div>
            ))}
            {result.errors.length > 10 && (
              <div>…і ще {result.errors.length - 10}</div>
            )}
          </div>
        )}

        {warnings.length > 0 && (
          <div className="text-[11px] text-slate-500">
            Пропущено записів: {warnings.length} (немає автомобіля або
            нестандартне посилання).
          </div>
        )}

        <div className="flex gap-3 border-t border-slate-800 pt-4">
          <button
            onClick={handleClose}
            className="flex-1 bg-slate-800 hover:bg-slate-700 text-white font-semibold py-2 rounded-lg text-xs"
          >
            Закрити
          </button>
          {phase === "running" ? (
            <button
              onClick={handleCancel}
              className="flex-1 bg-red-950/40 hover:bg-red-900/40 text-red-400 font-bold py-2 rounded-lg text-xs border border-red-900/50"
            >
              Зупинити
            </button>
          ) : (
            <button
              onClick={handleStart}
              disabled={!supported || !folder || busy}
              className="flex-1 bg-yellow-500 hover:bg-yellow-600 disabled:opacity-50 text-slate-950 font-bold py-2 rounded-lg text-xs"
            >
              ⬇️ Почати копіювання
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
